write_manifest <- function(manifest, run_dir) {
  temporary <- file.path(run_dir, "manifest.tmp")
  destination <- file.path(run_dir, "manifest.rds")
  saveRDS(manifest, temporary)
  if (!file.rename(temporary, destination)) {
    stop("Could not save the QC result.", call. = FALSE)
  }
}

prepare_custom_rules <- function(path, run_dir) {
  document <- yaml::read_yaml(path, eval.expr = FALSE)
  if (!is.list(document) || !identical(names(document), "rules") ||
      !is.list(document$rules) || !length(document$rules) || length(document$rules) > 100L) {
    stop("Custom rules must contain a 'rules' list with 1 to 100 rules.", call. = FALSE)
  }

  metrics <- c("sample_id", "total_signal", "detected_features", "missing_fraction",
               "zero_fraction", "mean_signal", "median_signal")
  unary <- c("(", "!", "is.na", "is.finite", "abs")
  binary <- c("==", "!=", "<", "<=", ">", ">=", "&", "|", "*", "/", "^", "%%", "%/%", "%in%")
  validate_expression <- function(expression) {
    nodes <- 0L
    visit <- function(node, depth = 0L) {
      nodes <<- nodes + 1L
      if (nodes > 200L || depth > 50L) {
        stop("Custom rule expression is too complex.", call. = FALSE)
      }
      if (is.symbol(node)) {
        if (!(as.character(node) %in% metrics)) {
          stop("Custom rules may only refer to sample metrics.", call. = FALSE)
        }
      } else if (is.call(node)) {
        parts <- as.list(node)
        operation <- parts[[1]]
        args <- parts[-1]
        if (!is.symbol(operation) || !is.null(names(args))) {
          stop("Custom rule contains an unsupported expression.", call. = FALSE)
        }
        name <- as.character(operation)
        valid <- (name %in% unary && length(args) == 1L) ||
          (name %in% binary && length(args) == 2L) ||
          (name %in% c("+", "-") && length(args) %in% 1:2) ||
          (identical(name, "c") && length(args) >= 1L)
        if (!valid) {
          stop("Custom rule contains an unsupported function or operator: ", name, ".", call. = FALSE)
        }
        for (arg in args) visit(arg, depth + 1L)
      } else if (!is.atomic(node) || length(node) != 1L || !is.null(attributes(node))) {
        stop("Custom rule contains an unsupported value.", call. = FALSE)
      }
    }
    parsed <- tryCatch(parse(text = expression, keep.source = FALSE), error = function(error) {
      stop("Could not parse a custom rule expression: ", conditionMessage(error), call. = FALSE)
    })
    if (length(parsed) != 1L) {
      stop("Each custom rule must contain one expression.", call. = FALSE)
    }
    visit(parsed[[1]])
  }

  for (rule in document$rules) {
    if (!is.list(rule) || is.null(names(rule)) || anyDuplicated(names(rule)) ||
        !all(names(rule) %in% c("expr", "name", "label", "description", "meta")) ||
        !is.character(rule$expr) || length(rule$expr) != 1L || is.na(rule$expr) || !nzchar(rule$expr)) {
      stop("Each custom rule must have an expression and supported YAML fields.", call. = FALSE)
    }
    for (field in intersect(names(rule), c("name", "label", "description"))) {
      if (!is.character(rule[[field]]) || length(rule[[field]]) != 1L || is.na(rule[[field]])) {
        stop("Custom rule ", field, " must be text.", call. = FALSE)
      }
    }
    if ("meta" %in% names(rule) &&
        (!is.list(rule$meta) || is.null(names(rule$meta)) || anyDuplicated(names(rule$meta)) ||
         !all(vapply(rule$meta, function(value) is.character(value) && length(value) == 1L &&
                       !is.na(value), logical(1))))) {
      stop("Custom rule metadata must contain named text values.", call. = FALSE)
    }
    validate_expression(rule$expr)
  }

  safe_path <- file.path(run_dir, "custom-rules.yaml")
  writeLines(yaml::as.yaml(document), safe_path, useBytes = TRUE)
  safe_path
}

run_worker <- function(matrix_path, run_dir, settings = list()) {
  tryCatch(
    {
      has_custom_rules <- length(settings$rule_files) > 0L
      if (has_custom_rules) {
        if (length(settings$rule_files) != 1L) {
          stop("Only one custom rules file is supported.", call. = FALSE)
        }
        settings$rule_files <- prepare_custom_rules(settings$rule_files, run_dir)
      }
      result <- do.call(OmicsQC::run_qc_pipeline, c(list(matrix_path = matrix_path), settings))
      result$inputs$matrix <- "uploaded-assay.tsv"
      result$validate$results$source <- basename(result$validate$results$source)
      result$validate$config_errors$source <- basename(result$validate$config_errors$source)

      output_dir <- file.path(run_dir, "outputs")
      outputs <- OmicsQC::write_qc_outputs(result, output_dir)
      output_files <- unlist(outputs[names(outputs) != "output_dir"], use.names = FALSE)
      output_files <- basename(output_files[!is.na(output_files)])
      option_names <- setdiff(
        names(formals(OmicsQC::run_qc_pipeline)),
        c("matrix_path", "metadata_path", "sample_id_col", "feature_id_col", "matrix_sep",
          "rule_files", "feature_linking_paths")
      )
      option_values <- result$settings[option_names]
      option_values$custom_rules <- has_custom_rules
      settings_table <- data.frame(
        option = names(option_values),
        value = unname(vapply(option_values, as.character, character(1))),
        stringsAsFactors = FALSE
      )
      utils::write.table(settings_table, file.path(output_dir, "qc_settings.tsv"),
                         sep = "\t", quote = FALSE, row.names = FALSE)
      output_files <- c(output_files, "qc_settings.tsv")
      archive_path <- file.path(run_dir, "omicsqc_outputs.zip")
      zip::zipr(archive_path, output_files, root = output_dir)
      if (!file.exists(archive_path)) {
        stop("The output archive could not be created.", call. = FALSE)
      }

      write_manifest(
        list(
          state = "completed",
          status = result$status,
          settings = settings_table,
          dataset_qc = result$dataset_qc,
          built_in_checks = result$built_in_checks,
          validate_results = result$validate$results,
          validate_errors = result$validate$config_errors,
          pca_status = result$pca$status,
          pca_reason = result$pca$reason,
          removed_samples = result$removed$samples,
          removed_features = result$removed$features,
          files = output_files
        ),
        run_dir
      )
      0L
    },
    error = function(error) {
      message <- conditionMessage(error)
      for (path in c(matrix_path, run_dir)) {
        message <- gsub(path, "[temporary file]", message, fixed = TRUE)
      }
      write_manifest(list(state = "error", message = message), run_dir)
      1L
    }
  )
}

if (sys.nframe() == 0L) {
  args <- commandArgs(trailingOnly = TRUE)
  if (length(args) != 3L) {
    stop("Expected an uploaded assay path, run directory and QC options path.", call. = FALSE)
  }
  quit(status = run_worker(args[[1]], args[[2]], readRDS(args[[3]])))
}
