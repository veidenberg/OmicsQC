library(testthat)
library(shiny)
library(OmicsQC)

root <- normalizePath(Sys.getenv("OMICSQC_SOURCE"), mustWork = TRUE)
source(file.path(root, "shiny", "helpers.R"))
source(file.path(root, "shiny", "app-server.R"))
source(file.path(root, "shiny", "worker.R"))

fixture <- function(name) file.path(root, "tests", "testthat", "fixtures", name)
test_downloads <- new.env(parent = emptyenv())
register_test_download <- function(session, name, filter) {
  test_downloads[[name]] <- filter
  paste0("session/test/dataobj/", name)
}
uploaded_file <- function(path) {
  data.frame(
    name = basename(path),
    size = file.info(path)$size,
    type = "text/tab-separated-values",
    datapath = path,
    stringsAsFactors = FALSE
  )
}

wait_for_worker <- function(session, state) {
  for (attempt in seq_len(100)) {
    Sys.sleep(0.1)
    session$elapse(500)
    if (is.null(state$worker)) {
      return(invisible())
    }
  }
  stop("The QC worker did not finish during the test.")
}

test_that("the Shiny app directory serves the OmicsQC UI", {
  previous <- Sys.getenv("OMICSQC_AUTH_URL", unset = NA_character_)
  previous_standalone <- Sys.getenv("OMICSQC_STANDALONE", unset = NA_character_)
  on.exit(if (is.na(previous)) Sys.unsetenv("OMICSQC_AUTH_URL") else Sys.setenv(OMICSQC_AUTH_URL = previous))
  on.exit(if (is.na(previous_standalone)) Sys.unsetenv("OMICSQC_STANDALONE") else
    Sys.setenv(OMICSQC_STANDALONE = previous_standalone), add = TRUE)
  Sys.setenv(OMICSQC_AUTH_URL = "http://127.0.0.1:12345/api/v1/auth/me", OMICSQC_STANDALONE = "false")
  app <- shiny::shinyAppDir(file.path(root, "shiny"))
  response <- app$httpHandler(list(PATH_INFO = "/", REQUEST_METHOD = "GET"))
  expect_equal(response$status, 200)
  expect_match(response$content, "<title>OmicsQC</title>", fixed = TRUE)
  expect_false(grepl("integration test", response$content, ignore.case = TRUE))
  expect_match(response$content, 'href="omicsqc.css"', fixed = TRUE)
  expect_match(response$content, 'src="upload-limit.js"', fixed = TRUE)
  expect_false(grepl("CVDLINK|/external-tools", response$content, ignore.case = TRUE))
  for (id in c("assay", "feature_links", "clear_feature_links", "feature_links_status",
               "custom_rules", "clear_custom_rules", "custom_rules_status",
               "run", "upload_status", "run_status", "example_link", "result_ui",
               names(qc_option_defaults()))) {
    expect_match(response$content, paste0('id="', id, '"'), fixed = TRUE)
  }
  expect_match(response$content, 'aria-describedby="sample_max_missing_fraction_help"', fixed = TRUE)
  expect_match(response$content, "source_feature_id and target_feature_id", fixed = TRUE)
  expect_match(response$content, "Custom rule format", fixed = TRUE)
  expect_match(response$content, "Test data only", fixed = TRUE)
  expect_false(grepl("Results are not clinical decisions", response$content, fixed = TRUE))
  expect_false(grepl("No UI defined", response$content, fixed = TRUE))
})

test_that("standalone mode requires explicit configuration and local requests", {
  previous_url <- Sys.getenv("OMICSQC_AUTH_URL", unset = NA_character_)
  previous_mode <- Sys.getenv("OMICSQC_STANDALONE", unset = NA_character_)
  on.exit(if (is.na(previous_url)) Sys.unsetenv("OMICSQC_AUTH_URL") else
    Sys.setenv(OMICSQC_AUTH_URL = previous_url))
  on.exit(if (is.na(previous_mode)) Sys.unsetenv("OMICSQC_STANDALONE") else
    Sys.setenv(OMICSQC_STANDALONE = previous_mode), add = TRUE)
  Sys.unsetenv(c("OMICSQC_AUTH_URL", "OMICSQC_STANDALONE"))
  expect_error(app_auth_settings(), "OMICSQC_AUTH_URL must be configured")
  Sys.setenv(OMICSQC_STANDALONE = "invalid")
  expect_error(app_auth_settings(), "must be true or false")
  Sys.setenv(OMICSQC_STANDALONE = "true")
  expect_true(app_auth_settings()$standalone)
  Sys.setenv(OMICSQC_AUTH_URL = "http://auth.example")
  expect_error(app_auth_settings(), "Unset OMICSQC_AUTH_URL")
  Sys.setenv(OMICSQC_STANDALONE = "false")
  expect_false(app_auth_settings()$standalone)

  for (address in c("127.0.0.1", "::1", "::ffff:127.0.0.1")) {
    expect_true(is_loopback_request(list(REMOTE_ADDR = address)))
  }
  expect_false(is_loopback_request(list()))
  expect_false(is_loopback_request(list(REMOTE_ADDR = "192.0.2.1",
                                        HTTP_X_FORWARDED_FOR = "127.0.0.1")))

  server <- make_omicsqc_server(
    "", file.path(root, "shiny", "worker.R"), new_job_manager(), standalone = TRUE
  )
  expect_warning(
    testServer(server, {
      session$flushReact()
      expect_match(output$run_status, "only accepts local connections")
    }),
    "doesn't currently simulate a realistic request"
  )
})

test_that("QC options validate boundaries and retain pipeline defaults", {
  defaults <- qc_option_ui_defaults()
  expect_equal(validate_qc_options(defaults), qc_option_defaults())
  for (name in c("sample_max_missing_fraction", "sample_max_zero_fraction",
                 "feature_max_missing_fraction", "feature_max_zero_fraction",
                 "feature_max_outlier_fraction")) {
    for (boundary in c(0, 100)) {
      values <- defaults
      values[[name]] <- boundary
      expect_equal(validate_qc_options(values)[[name]], boundary / 100)
    }
    for (invalid in list(-1, 101, NA_real_, Inf, "20", numeric(0))) {
      values <- defaults
      values[[name]] <- invalid
      expect_error(validate_qc_options(values), "must be")
    }
  }
  values <- defaults
  values$sample_min_detected_features <- 1.5
  expect_error(validate_qc_options(values), "whole number")
  values <- defaults
  values$sample_min_total_signal <- Inf
  expect_error(validate_qc_options(values), "Minimum total signal")
  values <- defaults
  values$enforce_normal_distribution <- TRUE
  values$normality_alpha <- 0
  expect_error(validate_qc_options(values), "Normality significance")
  values$normality_alpha <- 100
  expect_error(validate_qc_options(values), "Normality significance")
  values <- defaults
  values$remove_pca_outliers <- TRUE
  values$pca_variance_target <- 100
  expect_error(validate_qc_options(values), "PCA variance")
  values$pca_variance_target <- 80
  values$pca_cutoff_sd <- 0
  expect_error(validate_qc_options(values), "PCA SD cutoff")
  values$pca_cutoff_method <- "percentile"
  values$pca_cutoff_probability <- 100
  expect_error(validate_qc_options(values), "PCA percentile")
  values$pca_cutoff_probability <- 95
  expect_equal(validate_qc_options(values)$pca_cutoff_probability, 0.95)
  values$pca_cutoff_method <- "invalid"
  expect_error(validate_qc_options(values), "cutoff method")
  values$remove_pca_outliers <- FALSE
  expect_equal(validate_qc_options(values)$pca_cutoff_method, "sd")
})

test_that("authentication forwards cookies and fails closed", {
  port <- httpuv::randomPort()
  script <- paste0(
    "require('http').createServer((req,res)=>{",
    "res.statusCode=req.headers.cookie==='token=valid'?200:401;",
    "res.end('{}');}).listen(", port, ", '127.0.0.1',()=>console.log('ready'));"
  )
  backend <- processx::process$new("node", c("-e", script), stdout = "|", stderr = "|", cleanup = TRUE)
  on.exit(backend$kill())
  for (attempt in seq_len(100)) {
    if (length(backend$read_output_lines())) break
    Sys.sleep(0.05)
  }
  expect_true(backend$is_alive())
  url <- paste0("http://127.0.0.1:", port, "/api/v1/auth/me")
  expect_true(check_auth("token=valid", url))
  expect_false(check_auth("token=invalid", url))
  expect_false(check_auth(NULL, url))
  backend$kill()
  expect_false(check_auth("token=valid", url))
})

test_that("the worker distinguishes QC failure from execution error", {
  run_dir <- tempfile("worker-test-")
  dir.create(run_dir)
  on.exit(unlink(run_dir, recursive = TRUE))

  expect_identical(run_worker(fixture("duplicate_sample_assay.tsv"), run_dir), 0L)
  result <- readRDS(file.path(run_dir, "manifest.rds"))
  expect_identical(result$state, "completed")
  expect_identical(result$status, "fail")
  expect_true("built_in_checks.tsv" %in% result$files)
  expect_false("assay_qc_harmonized.tsv" %in% result$files)

  bad_input <- file.path(run_dir, "invalid.tsv")
  writeLines("sample_id", bad_input)
  expect_identical(run_worker(bad_input, run_dir), 1L)
  error <- readRDS(file.path(run_dir, "manifest.rds"))
  expect_identical(error$state, "error")
  expect_match(error$message, "at least one feature")
  expect_false(grepl(run_dir, error$message, fixed = TRUE))
})

test_that("the exact 500 MiB server-side file limit is enforced", {
  path <- tempfile("upload-size-")
  on.exit(unlink(path))
  connection <- file(path, "wb")
  seek(connection, where = MAX_ASSAY_BYTES - 1, origin = "start")
  writeBin(as.raw(0), connection)
  close(connection)

  expect_equal(file.info(path)$size, MAX_ASSAY_BYTES)
  expect_invisible(check_assay_upload(uploaded_file(path)))
  expect_invisible(check_feature_links_upload(uploaded_file(path)))
  connection <- file(path, "ab")
  writeBin(as.raw(0), connection)
  close(connection)
  expect_equal(file.info(path)$size, MAX_ASSAY_BYTES + 1)
  expect_error(check_assay_upload(uploaded_file(path)), "500 MiB")
  expect_error(check_feature_links_upload(uploaded_file(path)), "500 MiB")
})

test_that("the rules upload limit is enforced", {
  path <- tempfile("rules-size-")
  on.exit(unlink(path))
  connection <- file(path, "wb")
  seek(connection, where = MAX_RULE_BYTES - 1, origin = "start")
  writeBin(as.raw(0), connection)
  close(connection)
  expect_invisible(check_rules_upload(uploaded_file(path)))
  connection <- file(path, "ab")
  writeBin(as.raw(0), connection)
  close(connection)
  expect_error(check_rules_upload(uploaded_file(path)), "1 MiB")
})

test_that("custom rules reject unsafe expressions and invalid YAML", {
  run_dir <- tempfile("rules-safety-")
  dir.create(run_dir)
  on.exit(unlink(run_dir, recursive = TRUE))
  path <- file.path(run_dir, "input.yaml")
  marker <- file.path(run_dir, "executed")
  expressions <- c(
    sprintf('total_signal > file.create("%s")', marker),
    'total_signal > base::system("true")',
    'total_signal > get("total_signal")',
    'total_signal > 0; total_signal < 10',
    'unknown_metric > 0',
    '{ total_signal > 0 }'
  )
  for (expression in expressions) {
    yaml::write_yaml(list(rules = list(list(expr = expression, name = "bad"))), path)
    expect_error(prepare_custom_rules(path, run_dir), "Custom rule|custom rule")
    expect_false(file.exists(marker))
  }
  writeLines(c("rules:", "  - expr: ["), path)
  expect_error(prepare_custom_rules(path, run_dir))
  writeLines(c("rules:", sprintf("  - expr: !expr 'file.create(\"%s\")'", marker)), path)
  expect_error(prepare_custom_rules(path, run_dir))
  expect_false(file.exists(marker))
  yaml::write_yaml(list(rules = list(list(expr = "total_signal > 0", other = "bad"))), path)
  expect_error(prepare_custom_rules(path, run_dir), "supported YAML fields")

  yaml::write_yaml(list(rules = list(
    list(expr = "!is.na(total_signal) & (total_signal / 2 >= 0)", name = "combined"),
    list(expr = 'sample_id %in% c("sample_1", "sample_2", "sample_3", "sample_4")', name = "ids")
  )), path)
  expect_identical(run_worker(fixture("clean_assay.tsv"), run_dir,
                              list(include_default_rules = FALSE, rule_files = path)), 0L)
  result <- readRDS(file.path(run_dir, "manifest.rds"))
  expect_identical(result$status, "pass")
  expect_equal(result$validate_results$rule, c("combined", "ids"))
})

test_that("custom rules and default rules are independently selectable", {
  manager <- new_job_manager()
  server <- make_omicsqc_server(
    "http://unused", file.path(root, "shiny", "worker.R"), manager,
    authenticate = function(cookie, auth_url) TRUE,
    register_download = register_test_download
  )
  testServer(server, {
    do.call(session$setInputs, qc_option_ui_defaults())
    session$setInputs(assay = uploaded_file(fixture("clean_assay.tsv")))
    session$setInputs(include_default_rules = FALSE, run = 1)
    wait_for_worker(session, state)
    expect_equal(nrow(state$result$validate_results), 0)
    expect_match(output$result_ui$html, "No validation rules were run.", fixed = TRUE)
    expect_equal(state$result$settings$value[state$result$settings$option == "include_default_rules"], "FALSE")
    expect_equal(state$result$settings$value[state$result$settings$option == "custom_rules"], "FALSE")

    session$setInputs(custom_rules_selection = list(selected = TRUE, oversize = FALSE, nonce = "1"))
    expect_false(state$rules_ready)
    session$setInputs(run = 2)
    expect_null(state$worker)
    expect_match(state$error, "validation rules")
    session$setInputs(custom_rules = uploaded_file(fixture("strict_rules.yaml")), run = 3)
    wait_for_worker(session, state)
    expect_identical(state$result$status, "fail")
    expect_equal(state$result$validate_results$rule, "detected_features_floor")
    expect_equal(state$result$settings$value[state$result$settings$option == "custom_rules"], "TRUE")
    expect_equal(state$result$validate_results$source, "custom-rules.yaml")
    settings <- utils::read.delim(file.path(state$run_dir, "outputs", "qc_settings.tsv"),
                                 colClasses = "character")
    expect_equal(settings, state$result$settings)
    archive <- test_downloads$archive(
      NULL, list(HTTP_COOKIE = paste0(cookie_name, "=", cookie_secret))
    )$content$file
    expect_false(any(c("uploaded-rules.yaml", "custom-rules.yaml") %in% zip::zip_list(archive)$filename))

    session$setInputs(include_default_rules = TRUE, run = 4)
    wait_for_worker(session, state)
    expect_true(all(c("detected_features_floor", "total_signal_positive") %in%
                      state$result$validate_results$rule))

    invalid <- tempfile("unsafe-rule-", fileext = ".yaml")
    writeLines(c("rules:", "  - expr: 'system(\"true\")'"), invalid)
    on.exit(unlink(invalid), add = TRUE)
    session$setInputs(custom_rules_selection = list(selected = TRUE, oversize = FALSE, nonce = "2"))
    session$setInputs(custom_rules = uploaded_file(invalid), run = 5)
    wait_for_worker(session, state)
    expect_null(state$result)
    expect_match(state$error, "unsupported function or operator: system")
    expect_false(grepl(state$run_dir, state$error, fixed = TRUE))

    session$setInputs(custom_rules_selection = list(selected = TRUE, oversize = TRUE, nonce = "3"))
    expect_false(state$rules_ready)
    expect_match(state$rules_message, "1 MiB")
    session$setInputs(custom_rules_selection = list(selected = FALSE, oversize = FALSE, nonce = "4"),
                      custom_rules = NULL, run = 6)
    wait_for_worker(session, state)
    expect_false("detected_features_floor" %in% state$result$validate_results$rule)
    expect_true("total_signal_positive" %in% state$result$validate_results$rule)
  })
})

test_that("a linking file is applied, validated and can be removed", {
  manager <- new_job_manager()
  server <- make_omicsqc_server(
    "http://unused", file.path(root, "shiny", "worker.R"), manager,
    authenticate = function(cookie, auth_url) TRUE,
    register_download = register_test_download
  )
  testServer(server, {
    do.call(session$setInputs, qc_option_ui_defaults())
    session$setInputs(assay = uploaded_file(fixture("clean_assay.tsv")))
    session$setInputs(feature_links_selection = list(selected = TRUE, oversize = FALSE, nonce = "1"))
    expect_false(state$links_ready)
    session$setInputs(run = 1)
    expect_null(state$worker)
    expect_match(state$error, "linking file")

    session$setInputs(feature_links = uploaded_file(fixture("feature_links.tsv")))
    expect_true(state$links_ready)
    session$setInputs(run = 2)
    wait_for_worker(session, state)
    expect_identical(state$result$status, "pass")
    assay <- utils::read.delim(file.path(state$run_dir, "outputs", "assay_qc_harmonized.tsv"),
                              check.names = FALSE)
    expect_true("GENE:B" %in% names(assay))
    audit <- utils::read.delim(file.path(state$run_dir, "outputs", "harmonization.tsv"))
    expect_equal(audit$harmonized_feature_id[audit$original_feature_id == "gene_b"], "GENE:B")
    archive <- test_downloads$archive(
      NULL, list(HTTP_COOKIE = paste0(cookie_name, "=", cookie_secret))
    )$content$file
    expect_true("harmonization.tsv" %in% zip::zip_list(archive)$filename)
    expect_false("feature-links.tsv" %in% zip::zip_list(archive)$filename)

    session$setInputs(feature_links_selection = list(selected = TRUE, oversize = TRUE, nonce = "2"))
    expect_null(state$result)
    expect_false(state$links_ready)
    session$setInputs(run = 3)
    expect_null(state$worker)
    expect_match(state$error, "linking file")

    session$setInputs(feature_links_selection = list(selected = FALSE, oversize = FALSE, nonce = "3"),
                      feature_links = NULL)
    expect_true(state$links_ready)
    expect_false(state$links_selected)
    session$setInputs(run = 4)
    wait_for_worker(session, state)
    assay <- utils::read.delim(file.path(state$run_dir, "outputs", "assay_qc_harmonized.tsv"),
                              check.names = FALSE)
    expect_true("gene_b" %in% names(assay))
    expect_false("GENE:B" %in% names(assay))

    invalid <- tempfile("invalid-links-", fileext = ".tsv")
    writeLines("wrong\theader\nA\tB", invalid)
    on.exit(unlink(invalid), add = TRUE)
    session$setInputs(feature_links_selection = list(selected = TRUE, oversize = FALSE, nonce = "4"))
    session$setInputs(feature_links = uploaded_file(invalid), run = 5)
    wait_for_worker(session, state)
    expect_null(state$result)
    expect_match(state$error, "source_feature_id and target_feature_id")
    expect_false(grepl(state$run_dir, state$error, fixed = TRUE))
  })
})

test_that("download cookies must match the current session exactly", {
  expect_true(session_cookie_matches("token=valid; omicsqc_id=secret", "omicsqc_id", "secret"))
  expect_false(session_cookie_matches("omicsqc_id=wrong", "omicsqc_id", "secret"))
  expect_false(session_cookie_matches("omicsqc_id=secret; omicsqc_id=secret", "omicsqc_id", "secret"))
  expect_false(session_cookie_matches(NULL, "omicsqc_id", "secret"))
})

test_that("a Shiny session runs QC, downloads results and clears stale state", {
  manager <- new_job_manager()
  auth_state <- new.env()
  auth_state$ok <- TRUE
  server <- make_omicsqc_server(
    "http://unused",
    file.path(root, "shiny", "worker.R"),
    manager,
    authenticate = function(cookie, auth_url) auth_state$ok,
    register_download = register_test_download
  )
  testServer(server, {
    do.call(session$setInputs, qc_option_ui_defaults())
    session$setInputs(assay = uploaded_file(fixture("clean_assay.tsv")))
    expect_true(state$upload_ready)
    session$setInputs(run = 1)
    expect_false(is.null(state$worker))
    wait_for_worker(session, state)
    expect_identical(state$result$status, "pass")
    expect_null(state$error)
    expect_null(manager$owner)
    pass_ui <- output$result_ui$html
    expect_match(pass_ui, "omics-table-scroll", fixed = TRUE)
    expect_match(pass_ui, 'id="dataset_qc"', fixed = TRUE)
    expect_match(pass_ui, 'id="qc_settings"', fixed = TRUE)
    expect_match(pass_ui, "Download QCed assay", fixed = TRUE)
    expect_match(pass_ui, "PCA outlier removal is off.", fixed = TRUE)

    cookie <- paste0(cookie_name, "=", cookie_secret)
    request <- list(HTTP_COOKIE = cookie)
    expect_equal(test_downloads$report(NULL, list(HTTP_COOKIE = NULL))$status, 403)
    auth_state$ok <- FALSE
    expect_equal(test_downloads$report(NULL, request)$status, 401)
    auth_state$ok <- TRUE
    report_response <- test_downloads$report(NULL, request)
    expect_equal(report_response$status, 200)
    report <- report_response$content$file
    expect_true(file.exists(report))
    expect_match(paste(readLines(report, warn = FALSE), collapse = "\n"), "OmicsQC Report")
    archive_response <- test_downloads$archive(NULL, request)
    expect_equal(archive_response$status, 200)
    archive <- archive_response$content$file
    expect_true(file.exists(archive))
    archive_files <- zip::zip_list(archive)$filename
    expect_true(all(c("qc_report.html", "assay_qc_harmonized.tsv", "validate_config_errors.tsv", "qc_settings.tsv") %in% archive_files))

    session$setInputs(assay_selection = list(oversize = TRUE, nonce = 1))
    expect_null(state$result)
    expect_false(state$upload_ready)
    expect_match(state$upload_message, "500 MiB")

    session$setInputs(assay = uploaded_file(fixture("duplicate_sample_assay.tsv")))
    session$setInputs(run = 2)
    wait_for_worker(session, state)
    expect_identical(state$result$status, "fail")
    expect_false("assay_qc_harmonized.tsv" %in% state$result$files)
    expect_match(output$result_ui$html, "Download ZIP", fixed = TRUE)
    expect_false(grepl("Download QCed assay", output$result_ui$html, fixed = TRUE))
    archive <- test_downloads$archive(NULL, request)$content$file
    expect_true("built_in_checks.tsv" %in% zip::zip_list(archive)$filename)

    invalid <- tempfile("invalid-assay-")
    writeLines("sample_id", invalid)
    on.exit(unlink(invalid), add = TRUE)
    session$setInputs(assay = uploaded_file(invalid))
    session$setInputs(run = 3)
    wait_for_worker(session, state)
    expect_null(state$result)
    expect_match(state$error, "at least one feature")
  })
})

test_that("QC settings are validated, applied and saved with the run", {
  manager <- new_job_manager()
  server <- make_omicsqc_server(
    "http://unused", file.path(root, "shiny", "worker.R"), manager,
    authenticate = function(cookie, auth_url) TRUE,
    register_download = register_test_download
  )
  testServer(server, {
    do.call(session$setInputs, qc_option_ui_defaults())
    session$setInputs(assay = uploaded_file(fixture("clean_assay.tsv")))
    session$setInputs(sample_max_missing_fraction = 101, run = 1)
    expect_null(state$worker)
    expect_null(manager$owner)
    expect_match(state$error, "Sample missing values")

    session$setInputs(sample_max_missing_fraction = 0, feature_max_zero_fraction = 100,
                      enforce_normal_distribution = TRUE, normality_alpha = 10, run = 2)
    expect_false(is.null(state$worker))
    session$setInputs(sample_max_missing_fraction = 100)
    wait_for_worker(session, state)
    expect_true("sample_4" %in% state$result$removed_samples$sample_id)
    expect_false("gene_e" %in% state$result$removed_features$feature_id)
    settings <- state$result$settings
    expect_equal(settings$value[settings$option == "sample_max_missing_fraction"], "0")
    expect_equal(settings$value[settings$option == "feature_max_zero_fraction"], "1")
    expect_equal(settings$value[settings$option == "normality_alpha"], "0.1")
    expect_equal(settings$value[settings$option == "enforce_normal_distribution"], "TRUE")
    saved <- utils::read.delim(file.path(state$run_dir, "outputs", "qc_settings.tsv"),
                               colClasses = "character")
    expect_equal(saved, settings)
    expect_true("qc_settings.tsv" %in% zip::zip_list(test_downloads$archive(
      NULL, list(HTTP_COOKIE = paste0(cookie_name, "=", cookie_secret))
    )$content$file)$filename)

    session$setInputs(assay = uploaded_file(fixture("pca_outlier_assay.tsv")))
    do.call(session$setInputs, qc_option_ui_defaults())
    session$setInputs(remove_pca_outliers = TRUE, pca_cutoff_method = "percentile",
                      pca_cutoff_probability = 99, run = 3)
    wait_for_worker(session, state)
    expect_true("outlier_sample" %in% state$result$removed_samples$sample_id)
    expect_true("pca_plot.svg" %in% state$result$files)
    expect_match(output$result_ui$html, "outlier_sample: removed", fixed = TRUE)
    expect_match(output$result_ui$html, "class='pca-cutoff'", fixed = TRUE)
    archive <- test_downloads$archive(
      NULL, list(HTTP_COOKIE = paste0(cookie_name, "=", cookie_secret))
    )$content$file
    expect_true("pca_plot.svg" %in% zip::zip_list(archive)$filename)
    expect_equal(state$result$settings$value[state$result$settings$option == "pca_cutoff_method"], "percentile")
    expect_equal(state$result$settings$value[state$result$settings$option == "pca_cutoff_probability"], "0.99")

    session$setInputs(sample_min_detected_features = 999999, run = 4)
    wait_for_worker(session, state)
    expect_identical(state$result$pca_status, "skipped")
    expect_false("pca_plot.svg" %in% state$result$files)
    expect_match(output$result_ui$html, "PCA was skipped: PCA requires at least three complete samples.", fixed = TRUE)
  })
})

test_that("busy and unauthenticated sessions cannot start a job", {
  manager <- new_job_manager()
  manager$owner <- "another-session"
  server <- make_omicsqc_server(
    "http://unused", file.path(root, "shiny", "worker.R"), manager,
    authenticate = function(cookie, auth_url) TRUE,
    register_download = register_test_download
  )
  testServer(server, {
    do.call(session$setInputs, qc_option_ui_defaults())
    session$setInputs(assay = uploaded_file(fixture("clean_assay.tsv")), run = 1)
    expect_null(state$worker)
    expect_match(state$error, "Another QC job")
    expect_identical(manager$owner, "another-session")
  })

  manager <- new_job_manager()
  server <- make_omicsqc_server(
    "http://unused", file.path(root, "shiny", "worker.R"), manager,
    authenticate = function(cookie, auth_url) FALSE,
    register_download = register_test_download
  )
  testServer(server, {
    do.call(session$setInputs, qc_option_ui_defaults())
    session$setInputs(assay = uploaded_file(fixture("clean_assay.tsv")), run = 1)
    expect_null(manager$owner)
  })
})

test_that("disconnect cancels the worker and removes session files", {
  script <- tempfile("slow-worker-", fileext = ".R")
  writeLines("Sys.sleep(30)", script)
  on.exit(unlink(script))
  manager <- new_job_manager()
  server <- make_omicsqc_server(
    "http://unused", script, manager,
    authenticate = function(cookie, auth_url) TRUE,
    register_download = register_test_download
  )
  testServer(server, {
    do.call(session$setInputs, qc_option_ui_defaults())
    session$setInputs(assay = uploaded_file(fixture("clean_assay.tsv")), run = 1)
    worker <- state$worker
    path <- session_dir
    expect_true(worker$is_alive())
    expect_true(dir.exists(path))
    session$close()
    expect_false(worker$is_alive())
    expect_false(dir.exists(path))
    expect_null(manager$owner)
  })
})
