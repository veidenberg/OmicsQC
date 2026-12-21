MAX_ASSAY_BYTES <- 500 * 1024^2
MAX_RULE_BYTES <- 1024^2

app_auth_settings <- function() {
  mode <- tolower(trimws(Sys.getenv("OMICSQC_STANDALONE", unset = "false")))
  if (!(mode %in% c("true", "false"))) {
    stop("OMICSQC_STANDALONE must be true or false.", call. = FALSE)
  }
  standalone <- identical(mode, "true")
  auth_url <- trimws(Sys.getenv("OMICSQC_AUTH_URL", unset = ""))
  if (standalone && nzchar(auth_url)) {
    stop("Unset OMICSQC_AUTH_URL when using standalone mode.", call. = FALSE)
  }
  if (!standalone && !nzchar(auth_url)) {
    stop("OMICSQC_AUTH_URL must be configured unless standalone mode is enabled.", call. = FALSE)
  }
  list(standalone = standalone, auth_url = auth_url)
}

is_loopback_request <- function(request) {
  address <- request$REMOTE_ADDR
  is.character(address) && length(address) == 1L && !is.na(address) &&
    address %in% c("127.0.0.1", "::1", "::ffff:127.0.0.1")
}

qc_option_defaults <- function() {
  names <- c(
    "sample_max_missing_fraction", "sample_max_zero_fraction",
    "sample_min_detected_features", "sample_min_total_signal",
    "feature_max_missing_fraction", "feature_max_zero_fraction",
    "feature_max_outlier_fraction", "enforce_normal_distribution",
    "normality_alpha", "remove_pca_outliers", "pca_variance_target",
    "pca_cutoff_probability", "pca_cutoff_method", "pca_cutoff_sd",
    "include_default_rules"
  )
  defaults <- formals(OmicsQC::run_qc_pipeline)
  lapply(defaults[names], eval)
}

qc_option_ui_defaults <- function() {
  defaults <- qc_option_defaults()
  percentages <- c(
    "sample_max_missing_fraction", "sample_max_zero_fraction",
    "feature_max_missing_fraction", "feature_max_zero_fraction",
    "feature_max_outlier_fraction", "normality_alpha",
    "pca_variance_target", "pca_cutoff_probability"
  )
  defaults[percentages] <- lapply(defaults[percentages], function(value) value * 100)
  defaults
}

validate_qc_options <- function(values) {
  defaults <- qc_option_defaults()
  validate_boolean <- function(name, label) {
    value <- values[[name]]
    if (!is.logical(value) || length(value) != 1L || is.na(value)) {
      stop(label, " must be selected or cleared.", call. = FALSE)
    }
    value
  }
  validate_number <- function(name, label, min, max, exclusive_min = FALSE, exclusive_max = FALSE, integer = FALSE) {
    value <- values[[name]]
    if (!is.numeric(value) || length(value) != 1L || !is.finite(value) ||
        (if (exclusive_min) value <= min else value < min) ||
        (if (exclusive_max) value >= max else value > max) ||
        (integer && value != floor(value))) {
      interval <- if (is.infinite(min) && is.infinite(max)) {
        "a finite number"
      } else if (is.infinite(max)) {
        paste0(if (exclusive_min) "greater than " else "at least ", min)
      } else if (exclusive_min || exclusive_max) {
        paste0(if (exclusive_min) ">" else ">=", min, " and ", if (exclusive_max) "<" else "<=", max)
      } else {
        paste0("between ", min, " and ", max)
      }
      stop(label, " must be ", if (integer) "a whole number " else "", interval, ".", call. = FALSE)
    }
    value
  }
  percentages <- c(
    sample_max_missing_fraction = "Sample missing values",
    sample_max_zero_fraction = "Sample zeros",
    feature_max_missing_fraction = "Feature missing values",
    feature_max_zero_fraction = "Feature zeros",
    feature_max_outlier_fraction = "Feature outliers"
  )
  result <- defaults
  for (name in names(percentages)) {
    result[[name]] <- validate_number(name, percentages[[name]], 0, 100) / 100
  }
  result$sample_min_detected_features <- validate_number(
    "sample_min_detected_features", "Minimum detected features", 0, .Machine$integer.max, integer = TRUE
  )
  result$sample_min_total_signal <- validate_number(
    "sample_min_total_signal", "Minimum total signal", -Inf, Inf
  )
  result$include_default_rules <- validate_boolean("include_default_rules", "Default validation rules")
  result$enforce_normal_distribution <- validate_boolean("enforce_normal_distribution", "Normality filter")
  if (result$enforce_normal_distribution) {
    result$normality_alpha <- validate_number("normality_alpha", "Normality significance", 0, 100,
                                               exclusive_min = TRUE, exclusive_max = TRUE) / 100
  }
  result$remove_pca_outliers <- validate_boolean("remove_pca_outliers", "PCA outlier removal")
  if (result$remove_pca_outliers) {
    result$pca_variance_target <- validate_number("pca_variance_target", "PCA variance", 0, 100,
                                                  exclusive_min = TRUE, exclusive_max = TRUE) / 100
    method <- values[["pca_cutoff_method"]]
    if (!is.character(method) || length(method) != 1L || is.na(method) || !(method %in% c("sd", "percentile"))) {
      stop("Select a PCA cutoff method.", call. = FALSE)
    }
    result$pca_cutoff_method <- method
    if (identical(method, "sd")) {
      result$pca_cutoff_sd <- validate_number("pca_cutoff_sd", "PCA SD cutoff", 0, Inf, exclusive_min = TRUE)
    } else {
      result$pca_cutoff_probability <- validate_number("pca_cutoff_probability", "PCA percentile", 0, 100,
                                                       exclusive_min = TRUE, exclusive_max = TRUE) / 100
    }
  }
  result
}

check_auth <- function(cookie, auth_url) {
  if (is.null(cookie) || !nzchar(cookie)) {
    return(FALSE)
  }

  response <- tryCatch(
    httr2::request(auth_url) |>
      httr2::req_headers(Cookie = cookie) |>
      httr2::req_error(is_error = function(response) FALSE) |>
      httr2::req_timeout(5) |>
      httr2::req_perform(),
    error = function(error) {
      message("Authentication service unavailable: ", conditionMessage(error))
      NULL
    }
  )
  if (is.null(response)) {
    return(FALSE)
  }
  if (httr2::resp_status(response) != 200L) {
    message("Authentication rejected with HTTP ", httr2::resp_status(response))
    return(FALSE)
  }
  TRUE
}

new_job_manager <- function() {
  manager <- new.env(parent = emptyenv())
  manager$owner <- NULL
  manager
}

session_cookie_matches <- function(header, name, secret) {
  if (is.null(header) || !nzchar(header)) {
    return(FALSE)
  }
  cookies <- trimws(strsplit(header, ";", fixed = TRUE)[[1]])
  prefix <- paste0(name, "=")
  matches <- cookies[startsWith(cookies, prefix)]
  length(matches) == 1L && identical(substring(matches[[1]], nchar(prefix) + 1L), secret)
}

check_upload <- function(upload, label, max_bytes = MAX_ASSAY_BYTES) {
  if (is.null(upload) || nrow(upload) != 1L || !file.exists(upload$datapath[[1]])) {
    stop("Select a ", label, " file before running QC.", call. = FALSE)
  }
  size <- file.info(upload$datapath[[1]])$size
  if (is.na(size)) {
    stop("The uploaded ", label, " file could not be read.", call. = FALSE)
  }
  if (size > max_bytes) {
    stop("The ", label, " file exceeds the ", max_bytes / 1024^2, " MiB upload limit.", call. = FALSE)
  }
  invisible(upload$datapath[[1]])
}

check_assay_upload <- function(upload) {
  check_upload(upload, "assay")
}

check_feature_links_upload <- function(upload) {
  check_upload(upload, "linking")
}

check_rules_upload <- function(upload) {
  check_upload(upload, "validation rules", MAX_RULE_BYTES)
}

remove_session_files <- function(path) {
  if (dir.exists(path)) {
    unlink(path, recursive = TRUE)
    if (dir.exists(path)) {
      message("Could not remove temporary OmicsQC session files.")
    }
  }
}
