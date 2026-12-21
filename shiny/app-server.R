make_omicsqc_server <- function(
    auth_url, worker_script, manager, authenticate = check_auth,
    register_download = function(session, name, filter) session$registerDataObj(name, NULL, filter),
    standalone = FALSE) {
  function(input, output, session) {
    if (standalone && !is_loopback_request(session$request)) {
      output$run_status <- shiny::renderText("Standalone mode only accepts local connections.")
      return(invisible())
    }
    if (!standalone && !authenticate(session$request$HTTP_COOKIE, auth_url)) {
      session$sendCustomMessage("omicsqc-redirect", "/login")
      return(invisible())
    }

    session_dir <- tempfile("omicsqc-session-", tmpdir = tempdir())
    if (!dir.create(session_dir, mode = "0700")) {
      stop("Could not create temporary session storage.", call. = FALSE)
    }
    state <- shiny::reactiveValues(
      upload_ready = FALSE,
      upload_nonce = NULL,
      upload_message = "Select an assay.",
      links_selected = FALSE,
      links_ready = TRUE,
      links_nonce = NULL,
      links_message = "",
      rules_selected = FALSE,
      rules_ready = TRUE,
      rules_nonce = NULL,
      rules_message = "",
      worker = NULL,
      run_dir = NULL,
      result = NULL,
      error = NULL
    )
    cookie_name <- paste0("omicsqc_", session$token)
    cookie_secret <- paste(sprintf("%02x", as.integer(openssl::rand_bytes(32))), collapse = "")
    session$sendCustomMessage("omicsqc-session-cookie", list(name = cookie_name, value = cookie_secret))

    clear_result <- function() {
      state$result <- NULL
      state$error <- NULL
      if (!is.null(state$run_dir)) {
        remove_session_files(state$run_dir)
        state$run_dir <- NULL
      }
    }

    shiny::observeEvent(input$assay_selection, {
      if (!is.null(state$worker)) {
        return()
      }
      clear_result()
      state$upload_ready <- FALSE
      state$upload_nonce <- input$assay_selection$nonce
      if (isTRUE(input$assay_selection$oversize)) {
        state$upload_message <- "The assay exceeds the 500 MiB upload limit."
      } else {
        state$upload_message <- "Uploading. If it fails, select the file again."
      }
    }, ignoreInit = TRUE)

    shiny::observeEvent(input$assay, {
      if (!is.null(state$worker)) {
        return()
      }
      clear_result()
      tryCatch(
        {
          check_assay_upload(input$assay)
          state$upload_ready <- TRUE
          state$upload_nonce <- input$assay_selection$nonce
          state$upload_message <- "Assay uploaded. Ready to run QC."
        },
        error = function(error) {
          state$upload_ready <- FALSE
          state$upload_message <- conditionMessage(error)
        }
      )
    }, ignoreNULL = TRUE)

    observe_optional_upload <- function(id, key, label, limit, check) {
      selection_id <- paste0(id, "_selection")
      selected_key <- paste0(key, "_selected")
      ready_key <- paste0(key, "_ready")
      nonce_key <- paste0(key, "_nonce")
      message_key <- paste0(key, "_message")
      shiny::observeEvent(input[[selection_id]], {
        if (!is.null(state$worker)) {
          return()
        }
        clear_result()
        selection <- input[[selection_id]]
        state[[selected_key]] <- isTRUE(selection$selected)
        state[[ready_key]] <- !state[[selected_key]]
        state[[nonce_key]] <- selection$nonce
        state[[message_key]] <- if (!state[[selected_key]]) {
          ""
        } else if (isTRUE(selection$oversize)) {
          paste0("The ", label, " file exceeds the ", limit, " MiB upload limit.")
        } else {
          paste0("Uploading ", label, " file.")
        }
      }, ignoreInit = TRUE)

      shiny::observeEvent(input[[id]], {
        if (!is.null(state$worker) || !state[[selected_key]]) {
          return()
        }
        clear_result()
        tryCatch(
          {
            check(input[[id]])
            state[[ready_key]] <- TRUE
            state[[nonce_key]] <- input[[selection_id]]$nonce
            state[[message_key]] <- paste0("The ", label, " file was uploaded.")
          },
          error = function(error) {
            state[[ready_key]] <- FALSE
            state[[message_key]] <- conditionMessage(error)
          }
        )
      }, ignoreNULL = TRUE)
    }
    observe_optional_upload("feature_links", "links", "linking", MAX_ASSAY_BYTES / 1024^2, check_feature_links_upload)
    observe_optional_upload("custom_rules", "rules", "validation rules", MAX_RULE_BYTES / 1024^2, check_rules_upload)

    shiny::observeEvent(input$run, {
      if (!is.null(state$worker)) {
        return()
      }
      clear_result()
      if (!state$upload_ready) {
        state$error <- "Select and upload an assay before running QC."
        return()
      }
      if (!state$links_ready) {
        state$error <- "Upload a valid linking file or remove it before running QC."
        return()
      }
      if (!state$rules_ready) {
        state$error <- "Upload a valid validation rules file or remove it before running QC."
        return()
      }
      if (!is.null(manager$owner)) {
        state$error <- "Another QC job is running. Please retry when it finishes."
        return()
      }

      upload_path <- tryCatch(
        check_assay_upload(input$assay),
        error = function(error) {
          state$error <- conditionMessage(error)
          NULL
        }
      )
      if (is.null(upload_path)) {
        return()
      }
      links_path <- NULL
      if (state$links_selected) {
        links_path <- tryCatch(
          check_feature_links_upload(input$feature_links),
          error = function(error) {
            state$error <- conditionMessage(error)
            NULL
          }
        )
        if (is.null(links_path)) {
          return()
        }
      }
      rules_path <- NULL
      if (state$rules_selected) {
        rules_path <- tryCatch(
          check_rules_upload(input$custom_rules),
          error = function(error) {
            state$error <- conditionMessage(error)
            NULL
          }
        )
        if (is.null(rules_path)) {
          return()
        }
      }
      option_values <- lapply(names(qc_option_defaults()), function(name) input[[name]])
      names(option_values) <- names(qc_option_defaults())
      settings <- tryCatch(
        validate_qc_options(option_values),
        error = function(error) {
          state$error <- conditionMessage(error)
          NULL
        }
      )
      if (is.null(settings)) {
        return()
      }
      run_dir <- tempfile("run-", tmpdir = session_dir)
      if (!dir.create(run_dir, mode = "0700")) {
        state$error <- "Could not create temporary storage for this run."
        return()
      }
      state$run_dir <- run_dir
      if (!is.null(links_path)) {
        links_copy <- file.path(run_dir, "feature-links.tsv")
        if (!file.copy(links_path, links_copy)) {
          state$error <- "Could not save the linking file for this run."
          return()
        }
        settings$feature_linking_paths <- links_copy
      }
      if (!is.null(rules_path)) {
        rules_copy <- file.path(run_dir, "uploaded-rules.yaml")
        if (!file.copy(rules_path, rules_copy)) {
          state$error <- "Could not save the validation rules file for this run."
          return()
        }
        settings$rule_files <- rules_copy
      }
      settings_path <- file.path(run_dir, "qc-options.rds")
      saved <- tryCatch(
        {
          saveRDS(settings, settings_path)
          TRUE
        },
        error = function(error) {
          message("Could not save QC options: ", conditionMessage(error))
          state$error <- "Could not save QC options."
          FALSE
        }
      )
      if (!saved) {
        return()
      }
      manager$owner <- session$token
      worker <- tryCatch(
        processx::process$new(
          file.path(R.home("bin"), "Rscript"),
          c("--vanilla", worker_script, upload_path, run_dir, settings_path),
          stdout = nullfile(),
          stderr = nullfile(),
          cleanup = TRUE
        ),
        error = function(error) {
          message("Could not start the OmicsQC worker: ", conditionMessage(error))
          NULL
        }
      )
      if (is.null(worker)) {
        manager$owner <- NULL
        state$error <- "Could not start the QC worker."
        return()
      }
      state$worker <- worker
      state$upload_message <- "QC is running."
      session$sendCustomMessage("omicsqc-disable-upload", TRUE)
    })

    shiny::observe({
      shiny::invalidateLater(500, session)
      worker <- state$worker
      if (is.null(worker) || worker$is_alive()) {
        return()
      }
      exit_status <- worker$get_exit_status()
      manifest_path <- file.path(state$run_dir, "manifest.rds")
      manifest <- tryCatch(
        if (file.exists(manifest_path)) readRDS(manifest_path) else NULL,
        error = function(error) {
          message("Could not read the QC worker result: ", conditionMessage(error))
          NULL
        }
      )
      state$worker <- NULL
      if (identical(manager$owner, session$token)) {
        manager$owner <- NULL
      }
      session$sendCustomMessage("omicsqc-disable-upload", FALSE)
      state$upload_message <- "Assay uploaded. Ready to run QC."
      if (is.null(manifest)) {
        state$error <- paste0("The QC worker exited without a result (exit status ", exit_status, ").")
      } else if (identical(manifest$state, "error")) {
        state$error <- paste("QC could not be completed:", manifest$message)
      } else if (!identical(exit_status, 0L) ||
                 !identical(manifest$state, "completed") ||
                 !(manifest$status %in% c("pass", "fail"))) {
        state$error <- "The QC worker returned an invalid result."
      } else {
        state$result <- manifest
      }
    })

    shiny::observe({
      session$sendCustomMessage(
        "omicsqc-run-button",
        list(
          enabled = state$upload_ready && state$links_ready && state$rules_ready && is.null(state$worker),
          nonce = state$upload_nonce,
          links_nonce = state$links_nonce,
          rules_nonce = state$rules_nonce
        )
      )
    })
    output$upload_status <- shiny::renderText(state$upload_message)
    output$feature_links_status <- shiny::renderText(state$links_message)
    output$custom_rules_status <- shiny::renderText(state$rules_message)
    output$run_status <- shiny::renderText({
      if (!is.null(state$error)) {
        state$error
      } else if (!is.null(state$result)) {
        paste("QC status:", toupper(state$result$status))
      } else if (!is.null(state$worker)) {
        "Running QC. Keep this page open."
      } else {
        ""
      }
    })

    output$result_ui <- shiny::renderUI({
      result <- state$result
      shiny::req(result)
      result_section <- function(title, output_id) {
        shiny::tags$section(
          class = "omics-card omics-result-card",
          shiny::tags$h3(title),
          shiny::tags$div(
            class = "omics-table-scroll", role = "region", tabindex = "0",
            `aria-label` = title, shiny::tableOutput(output_id)
          )
        )
      }
      shiny::tags$section(
        class = "omics-results", `aria-labelledby` = "results-heading",
        shiny::tags$div(
          class = "omics-results-header",
          shiny::tags$div(
            shiny::tags$p(class = "omics-eyebrow", "QUALITY CONTROL"),
            shiny::tags$h2(id = "results-heading", "QC results"),
            shiny::tags$p(paste(
              "Tables show up to 100 rows. Scroll to see all columns.",
              "Full diagnostics and QC options are in the ZIP."
            ))
          ),
          shiny::tags$div(
            class = "omics-downloads",
            download_link(report_url, "Download HTML report", "qc_report.html"),
            if ("assay_qc_harmonized.tsv" %in% result$files) {
              download_link(assay_url, "Download QCed assay", "assay_qc_harmonized.tsv")
            },
            download_link(archive_url, "Download ZIP", "omicsqc_outputs.zip")
          )
        ),
        shiny::tags$section(
          class = "omics-card omics-result-card omics-pca-card",
          shiny::tags$h3("PCA outlier analysis"),
          if ("pca_plot.svg" %in% result$files) {
            shiny::tags$div(
              class = "omics-pca-plot",
              shiny::HTML(paste(readLines(output_file("pca_plot.svg"), warn = FALSE), collapse = "\n"))
            )
          } else if (identical(result$pca_status, "disabled")) {
            shiny::tags$p("PCA outlier removal is off.")
          } else {
            shiny::tags$p(paste("PCA was skipped:", result$pca_reason))
          }
        ),
        shiny::tags$div(
          class = "omics-results-grid",
          result_section("QC options used (fractions)", "qc_settings"),
          result_section("Dataset summary", "dataset_qc"),
          result_section("Built-in checks and warnings", "built_in_checks"),
          result_section("Validation results", "validate_results"),
          if (!nrow(result$validate_results) && !nrow(result$validate_errors)) {
            shiny::tags$p("No validation rules were run.")
          },
          if (nrow(result$validate_errors)) {
            result_section("Validation configuration errors", "validate_errors")
          },
          result_section(paste("Removed samples:", nrow(result$removed_samples)), "removed_samples"),
          result_section(paste("Removed features:", nrow(result$removed_features)), "removed_features")
        )
      )
    })
    output$qc_settings <- shiny::renderTable(state$result$settings)
    output$dataset_qc <- shiny::renderTable(utils::head(state$result$dataset_qc, 100))
    output$built_in_checks <- shiny::renderTable(utils::head(state$result$built_in_checks, 100))
    output$validate_results <- shiny::renderTable(utils::head(state$result$validate_results, 100))
    output$validate_errors <- shiny::renderTable(utils::head(state$result$validate_errors, 100))
    output$removed_samples <- shiny::renderTable(utils::head(state$result$removed_samples, 100))
    output$removed_features <- shiny::renderTable(utils::head(state$result$removed_features, 100))

    output_file <- function(name) {
      if (is.null(state$result) || !(name %in% state$result$files)) {
        stop("The requested output is not available.", call. = FALSE)
      }
      path <- file.path(state$run_dir, "outputs", name)
      if (!file.exists(path)) {
        stop("The requested output is no longer available.", call. = FALSE)
      }
      path
    }
    download_link <- function(url, label, filename) {
      shiny::tags$a(
        href = url, class = "btn btn-default", role = "button",
        download = filename, label
      )
    }
    make_download <- function(name, filename, content_type) {
      register_download(session, name, function(data, request) {
        if (!session_cookie_matches(request$HTTP_COOKIE, cookie_name, cookie_secret)) {
          return(shiny::httpResponse(403L, "text/plain", "This download belongs to another session."))
        }
        if (standalone && !is_loopback_request(request)) {
          return(shiny::httpResponse(403L, "text/plain", "Standalone mode only accepts local connections."))
        }
        if (!standalone && !authenticate(request$HTTP_COOKIE, auth_url)) {
          return(shiny::httpResponse(401L, "text/plain", "Authentication is required."))
        }
        tryCatch(
          shiny::isolate({
            owned <- FALSE
            if (identical(name, "example")) {
              path <- system.file("extdata", "example_assay.tsv", package = "OmicsQC")
              if (!nzchar(path) || !file.exists(path)) {
                stop("The synthetic example is unavailable.", call. = FALSE)
              }
            } else if (identical(name, "archive")) {
              if (is.null(state$result)) {
                stop("The requested outputs are not available.", call. = FALSE)
              }
              path <- file.path(state$run_dir, "omicsqc_outputs.zip")
              if (!file.exists(path)) {
                stop("The output archive is no longer available.", call. = FALSE)
              }
            } else {
              path <- output_file(filename)
            }
            shiny::httpResponse(
              200L, content_type, list(file = path, owned = owned),
              headers = list(
                "Content-Disposition" = paste0('attachment; filename="', filename, '"'),
                "Cache-Control" = "no-store"
              )
            )
          }),
          error = function(error) {
            message(
              "OmicsQC download failed: ",
              gsub(session_dir, "[temporary directory]", conditionMessage(error), fixed = TRUE)
            )
            shiny::httpResponse(500L, "text/plain", "The requested download could not be created.")
          }
        )
      })
    }
    example_url <- make_download("example", "example_assay.tsv", "text/tab-separated-values")
    report_url <- make_download("report", "qc_report.html", "text/html")
    assay_url <- make_download("assay", "assay_qc_harmonized.tsv", "text/tab-separated-values")
    archive_url <- make_download("archive", "omicsqc_outputs.zip", "application/zip")
    output$example_link <- shiny::renderUI(download_link(example_url, "Download example", "example_assay.tsv"))

    session$onSessionEnded(function() {
      worker <- shiny::isolate(state$worker)
      if (!is.null(worker) && worker$is_alive()) {
        worker$kill()
        worker$wait(5000)
        if (worker$is_alive()) {
          message("Could not stop the OmicsQC worker; temporary files were retained.")
          return()
        }
      }
      if (identical(manager$owner, session$token)) {
        manager$owner <- NULL
      }
      remove_session_files(session_dir)
    })
  }
}
