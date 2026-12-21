write_manifest <- function(manifest, run_dir) {
  temporary <- file.path(run_dir, "manifest.tmp")
  destination <- file.path(run_dir, "manifest.rds")
  saveRDS(manifest, temporary)
  if (!file.rename(temporary, destination)) {
    stop("Could not save the QC result.", call. = FALSE)
  }
}

run_worker <- function(matrix_path, run_dir, settings = list()) {
  tryCatch(
    {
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
          "rule_files", "include_default_rules", "feature_linking_paths")
      )
      option_values <- result$settings[option_names]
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
