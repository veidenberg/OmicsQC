html_escape <- function(text) {
  escaped <- gsub("&", "&amp;", as.character(text), fixed = TRUE)
  escaped <- gsub("<", "&lt;", escaped, fixed = TRUE)
  escaped <- gsub(">", "&gt;", escaped, fixed = TRUE)
  escaped
}

render_html_table <- function(data) {
  if (is.null(data) || !nrow(data)) {
    return("<p>None</p>")
  }

  header <- paste0(
    "<tr>",
    paste(sprintf("<th>%s</th>", html_escape(names(data))), collapse = ""),
    "</tr>"
  )
  rows <- vapply(seq_len(nrow(data)), function(index) {
    paste0(
      "<tr>",
      paste(sprintf("<td>%s</td>", html_escape(data[index, , drop = TRUE])), collapse = ""),
      "</tr>"
    )
  }, character(1))

  paste0(
    "<div class='table-scroll' role='region' aria-label='Scrollable data table' tabindex='0'>",
    "<table>", header, paste(rows, collapse = ""), "</table>",
    "</div>"
  )
}

render_pca_plot <- function(pca) {
  if (!identical(pca$status, "completed")) {
    return(NULL)
  }

  points <- pca$plot_scores
  diagnostics <- pca$scores[match(points$sample_id, pca$scores$sample_id), , drop = FALSE]
  distances <- diagnostics$robust_distance_squared
  cutoff <- pca$cutoff
  has_pc2 <- all(is.finite(points$PC2))
  if (!nrow(points) || any(!is.finite(points$PC1)) ||
      any(!is.finite(distances)) || length(cutoff) != 1L || !is.finite(cutoff) ||
      any(distances < 0) || cutoff < 0 || anyNA(diagnostics$outlier)) {
    stop("Cannot plot PCA results: scores or distances are unavailable.", call. = FALSE)
  }

  padded_range <- function(values) {
    limits <- range(values)
    span <- diff(limits)
    if (span == 0) span <- max(abs(limits[[1]]) * 0.1, 1)
    limits + c(-1, 1) * span * 0.06
  }
  x_limits <- padded_range(points$PC1)
  y_values <- if (has_pc2) points$PC2 else rep(0, nrow(points))
  y_limits <- padded_range(y_values)
  max_distance <- max(log1p(c(distances, cutoff)))
  distance_limits <- c(0, if (max_distance > 0) min(max_distance * 1.06, log(.Machine$double.xmax)) else 1)

  left <- list(x = 75, y = 55, width = 375, height = 265)
  right <- list(x = 75, y = 405, width = 375, height = 265)
  scale_x <- function(value, limits, panel) {
    panel$x + (value - limits[[1]]) / diff(limits) * panel$width
  }
  scale_y <- function(value, limits, panel) {
    panel$y + panel$height - (value - limits[[1]]) / diff(limits) * panel$height
  }
  tick_label <- function(value) {
    vapply(value, function(item) {
      scientific <- abs(item) >= 1e5 || (abs(item) < 0.001 && item != 0)
      format(item, digits = 3, trim = TRUE, scientific = scientific)
    }, character(1))
  }
  axis_ticks <- function(limits, panel, horizontal, labels = identity) {
    ticks <- pretty(limits, n = 4)
    ticks <- ticks[ticks >= limits[[1]] & ticks <= limits[[2]]]
    if (horizontal) {
      coords <- scale_x(ticks, limits, panel)
      paste(sprintf(
        "<line x1='%.2f' y1='%.2f' x2='%.2f' y2='%.2f' class='pca-tick'/><text x='%.2f' y='%.2f' text-anchor='middle'>%s</text>",
        coords, panel$y + panel$height, coords, panel$y + panel$height + 5,
        coords, panel$y + panel$height + 20, html_escape(tick_label(labels(ticks)))
      ), collapse = "\n")
    } else {
      coords <- scale_y(ticks, limits, panel)
      paste(sprintf(
        "<line x1='%.2f' y1='%.2f' x2='%.2f' y2='%.2f' class='pca-tick'/><text x='%.2f' y='%.2f' text-anchor='end'>%s</text>",
        panel$x - 5, coords, panel$x, coords, panel$x - 9, coords + 4,
        html_escape(tick_label(labels(ticks)))
      ), collapse = "\n")
    }
  }
  point_markup <- function(x, y, index) {
    status <- if (diagnostics$outlier[[index]]) "removed" else "retained"
    title <- html_escape(sprintf(
      "%s: %s; squared distance %s",
      points$sample_id[[index]], status, tick_label(distances[[index]])
    ))
    if (diagnostics$outlier[[index]]) {
      sprintf(
        "<path class='pca-removed' data-distance='%.17g' d='M %.2f %.2f l -5 9 h 10 z'><title>%s</title></path>",
        distances[[index]], x, y - 5, title
      )
    } else {
      sprintf(
        "<circle class='pca-retained' data-distance='%.17g' cx='%.2f' cy='%.2f' r='4'><title>%s</title></circle>",
        distances[[index]], x, y, title
      )
    }
  }
  scatter_points <- vapply(seq_len(nrow(points)), function(index) {
    point_markup(scale_x(points$PC1[[index]], x_limits, left),
                 scale_y(y_values[[index]], y_limits, left), index)
  }, character(1))
  order_by_distance <- order(distances, seq_along(distances))
  distance_points <- vapply(seq_along(order_by_distance), function(rank) {
    index <- order_by_distance[[rank]]
    x <- right$x + (rank - 0.5) / length(order_by_distance) * right$width
    point_markup(x, scale_y(log1p(distances[[index]]), distance_limits, right), index)
  }, character(1))
  cutoff_y <- scale_y(log1p(cutoff), distance_limits, right)
  pc_label <- function(name) {
    row <- match(name, pca$variance$component)
    if (is.na(row)) return(paste(name, "unavailable"))
    sprintf("%s (%.1f%% variance)", name, 100 * pca$variance$explained_variance[[row]])
  }
  description <- paste(
    "PC1 and PC2 show a projection of analyzed samples.",
    "The second panel shows squared robust distances across all usable retained components.",
    "Its vertical axis uses a log(1 + distance) scale, with original distances as tick labels.",
    "Samples above the cutoff are removed. Hover over points for sample IDs."
  )

  paste(c(
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 510 790' role='img' aria-labelledby='pca-plot-title pca-plot-description'>",
    "<title id='pca-plot-title'>PCA sample scores and outlier cutoff</title>",
    sprintf("<desc id='pca-plot-description'>%s</desc>", html_escape(description)),
    "<style>.pca-axis,.pca-tick{stroke:#65756c;stroke-width:1}.pca-retained{fill:#287961;opacity:.8}.pca-removed{fill:#b63832;stroke:#84241f}.pca-cutoff{stroke:#b63832;stroke-width:2;stroke-dasharray:6 4}.pca-chart-text{font:13px sans-serif;fill:#253b30}.pca-chart-title{font-weight:bold;font-size:15px}</style>",
    "<rect width='510' height='790' fill='white'/>",
    "<g class='pca-chart-text'>",
    "<text x='75' y='30' class='pca-chart-title'>PCA scores</text>",
    "<text x='75' y='380' class='pca-chart-title'>Outlier cutoff</text>",
    sprintf("<rect x='%d' y='%d' width='%d' height='%d' fill='none' class='pca-axis'/>",
            left$x, left$y, left$width, left$height),
    sprintf("<rect x='%d' y='%d' width='%d' height='%d' fill='none' class='pca-axis'/>",
            right$x, right$y, right$width, right$height),
    axis_ticks(x_limits, left, TRUE),
    if (has_pc2) axis_ticks(y_limits, left, FALSE) else "",
    axis_ticks(distance_limits, right, FALSE, labels = expm1),
    sprintf("<text x='262.5' y='365' text-anchor='middle'>%s</text>", html_escape(pc_label("PC1"))),
    sprintf("<text transform='translate(18 187.5) rotate(-90)' text-anchor='middle'>%s</text>",
            html_escape(pc_label("PC2"))),
    "<text x='262.5' y='715' text-anchor='middle'>Samples ordered by squared distance</text>",
    "<text transform='translate(18 537.5) rotate(-90)' text-anchor='middle'>Squared robust distance (log1p scale)</text>",
    sprintf("<line class='pca-cutoff' data-cutoff='%.17g' x1='%d' y1='%.2f' x2='%d' y2='%.2f'/>",
            cutoff, right$x, cutoff_y, right$x + right$width, cutoff_y),
    sprintf("<text x='%d' y='%.2f' text-anchor='end' fill='#84241f'>Cutoff: %s</text>",
            right$x + right$width - 4, max(right$y + 14, cutoff_y - 5), html_escape(tick_label(cutoff))),
    scatter_points,
    distance_points,
    "<circle class='pca-retained' cx='75' cy='743' r='4'/><text x='85' y='747'>Retained</text>",
    "<path class='pca-removed' d='M 170 738 l -5 9 h 10 z'/><text x='180' y='747'>Removed</text>",
    "<text x='75' y='767'>Hover over points for sample IDs.</text>",
    "<text x='75' y='783'>The cutoff uses all usable retained components.</text>",
    "</g></svg>"
  ), collapse = "\n")
}

print.OmicsQCResult <- function(x, ...) {
  built_in_failures <- sum(x$built_in_checks$status == "fail")
  validate_failures <- if (nrow(x$validate$results)) {
    sum(x$validate$results$status == "fail")
  } else {
    0L
  }

  cat("OmicsQC result:", toupper(x$status), "\n")
  cat("Assay file:", x$inputs$matrix, "\n")
  cat("Built-in checks:", nrow(x$built_in_checks), "total,", built_in_failures, "failing\n")
  cat("Validate checks:", nrow(x$validate$results), "total,", validate_failures, "failing\n")
  cat("Validate config errors:", nrow(x$validate$config_errors), "\n")
  cat("Dataset metrics:", nrow(x$dataset_qc), "\n")

  if (!is.null(x$sample_qc)) {
    cat("Sample summaries:", nrow(x$sample_qc), "samples\n")
  }

  if (!is.null(x$feature_qc)) {
    cat("Feature summaries:", nrow(x$feature_qc), "features\n")
  }

  if (!is.null(x$filtered$assay)) {
    cat("Filtered assay dimensions:", nrow(x$filtered$assay), "samples x", ncol(x$filtered$assay), "features\n")
  }

  cat("PCA outlier analysis:", x$pca$status)
  if (nzchar(x$pca$reason)) {
    cat("-", x$pca$reason)
  }
  cat("\n")

  if (identical(x$pca$status, "completed")) {
    cat("PCA outliers:", sum(x$pca$scores$outlier), "\n")
  }

  if (nrow(x$removed$samples)) {
    cat("Removed samples:", nrow(x$removed$samples), "\n")
  }

  if (nrow(x$removed$features)) {
    cat("Removed features:", nrow(x$removed$features), "\n")
  }

  if (built_in_failures) {
    cat("\nFailing built-in checks:\n")
    print(x$built_in_checks[x$built_in_checks$status == "fail", , drop = FALSE], row.names = FALSE)
  }

  if (validate_failures) {
    cat("\nFailing validate checks:\n")
    print(x$validate$results[x$validate$results$status == "fail", , drop = FALSE], row.names = FALSE)
  }

  if (nrow(x$validate$config_errors)) {
    cat("\nValidate configuration errors:\n")
    print(x$validate$config_errors, row.names = FALSE)
  }

  invisible(x)
}

write_tsv <- function(data, path) {
  utils::write.table(
    data,
    file = path,
    sep = "\t",
    quote = FALSE,
    row.names = FALSE,
    col.names = TRUE
  )
}

write_qc_outputs <- function(result, output_dir) {
  if (!inherits(result, "OmicsQCResult")) {
    stop("result must inherit from 'OmicsQCResult'.", call. = FALSE)
  }

  dir.create(output_dir, recursive = TRUE, showWarnings = FALSE)

  built_in_checks_path <- file.path(output_dir, "built_in_checks.tsv")
  dataset_qc_path <- file.path(output_dir, "dataset_qc.tsv")
  validate_results_path <- file.path(output_dir, "validate_results.tsv")
  validate_errors_path <- file.path(output_dir, "validate_config_errors.tsv")
  summary_path <- file.path(output_dir, "summary.txt")
  sample_qc_path <- file.path(output_dir, "sample_qc.tsv")
  feature_qc_path <- file.path(output_dir, "feature_qc.tsv")
  removed_samples_path <- file.path(output_dir, "removed_samples.tsv")
  removed_features_path <- file.path(output_dir, "removed_features.tsv")
  harmonization_path <- file.path(output_dir, "harmonization.tsv")
  filtered_assay_path <- file.path(output_dir, "assay_qc_harmonized.tsv")
  pca_scores_path <- file.path(output_dir, "pca_scores.tsv")
  pca_variance_path <- file.path(output_dir, "pca_variance.tsv")
  pca_plot_path <- file.path(output_dir, "pca_plot.svg")
  html_report_path <- file.path(output_dir, "qc_report.html")

  write_tsv(result$built_in_checks, built_in_checks_path)
  write_tsv(result$dataset_qc, dataset_qc_path)
  write_tsv(result$validate$results, validate_results_path)
  write_tsv(result$validate$config_errors, validate_errors_path)

  if (!is.null(result$sample_qc)) {
    write_tsv(result$sample_qc, sample_qc_path)
  }

  if (!is.null(result$feature_qc)) {
    write_tsv(result$feature_qc, feature_qc_path)
  }

  write_tsv(result$removed$samples, removed_samples_path)
  write_tsv(result$removed$features, removed_features_path)
  write_tsv(result$pca$scores, pca_scores_path)
  write_tsv(result$pca$variance, pca_variance_path)

  pca_plot <- render_pca_plot(result$pca)
  if (!is.null(pca_plot)) {
    pca_plot <- enc2utf8(pca_plot)
    writeLines(pca_plot, con = pca_plot_path, useBytes = TRUE)
  } else if (file.exists(pca_plot_path) && unlink(pca_plot_path) != 0L) {
    stop("Could not remove the previous PCA plot.", call. = FALSE)
  }

  if (!is.null(result$harmonization$summary)) {
    write_tsv(result$harmonization$summary, harmonization_path)
  }

  if (!is.null(result$filtered$assay)) {
    filtered_export <- data.frame(
      sample_id = rownames(result$filtered$assay),
      result$filtered$assay,
      check.names = FALSE,
      stringsAsFactors = FALSE
    )
    write_tsv(filtered_export, filtered_assay_path)
  }

  writeLines(capture.output(print(result)), con = summary_path)

  pca_summary <- data.frame(
    metric = c(
      "status",
      "reason",
      "cutoff_method",
      "complete_samples",
      "variable_features",
      "retained_components",
      "distance_cutoff"
    ),
    value = c(
      result$pca$status,
      result$pca$reason,
      result$pca$cutoff_method,
      result$pca$n_complete_samples,
      result$pca$n_variable_features,
      result$pca$n_retained_pcs,
      result$pca$cutoff
    ),
    stringsAsFactors = FALSE
  )

  html_lines <- c(
    "<html><head><meta charset='utf-8'><title>OmicsQC Report</title>",
    "<style>body{font-family:Helvetica,Arial,sans-serif;margin:24px;}table{border-collapse:collapse;width:100%;}th,td{border:1px solid #d7d7d7;padding:6px 8px;text-align:left;white-space:nowrap;}th{position:sticky;top:0;z-index:1;background:#f2f2f2;}h1,h2{margin-bottom:8px;}.table-scroll{max-height:28rem;max-width:100%;margin:12px 0;overflow:auto;border:1px solid #d7d7d7;}.table-scroll table{margin:0;}.table-scroll:focus{outline:2px solid #2468a2;outline-offset:2px;}.metric-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;}.metric-card{border:1px solid #d7d7d7;padding:12px;border-radius:8px;background:#fafafa;}.pca-plot{max-width:700px;overflow-x:auto}.pca-plot svg{width:100%;min-width:470px;height:auto}</style>",
    "</head><body>",
    "<h1>OmicsQC Report</h1>",
    sprintf("<p><strong>Status:</strong> %s</p>", html_escape(toupper(result$status))),
    "<h2>Dataset Summary</h2>",
    "<div class='metric-grid'>",
    vapply(seq_len(nrow(result$dataset_qc)), function(index) {
      sprintf(
        "<div class='metric-card'><strong>%s</strong><br/>%s</div>",
        html_escape(result$dataset_qc$metric[[index]]),
        html_escape(format(result$dataset_qc$value[[index]], digits = 4))
      )
    }, character(1)),
    "</div>",
    "<h2>Built-in Checks</h2>",
    render_html_table(result$built_in_checks),
    "<h2>Removed Samples</h2>",
    render_html_table(result$removed$samples),
    "<h2>PCA Outlier Analysis</h2>",
    render_html_table(pca_summary),
    if (!is.null(pca_plot)) {
      paste0("<div class='pca-plot'>", pca_plot, "</div>")
    } else if (identical(result$pca$status, "disabled")) {
      "<p>PCA outlier removal is off.</p>"
    } else {
      sprintf("<p>PCA was skipped: %s</p>", html_escape(result$pca$reason))
    },
    "<h3>PCA Explained Variance</h3>",
    render_html_table(result$pca$variance),
    "<h3>PCA Sample Diagnostics</h3>",
    render_html_table(result$pca$scores),
    "<h2>Removed Features</h2>",
    render_html_table(result$removed$features),
    "<h2>Harmonization</h2>",
    render_html_table(result$harmonization$summary),
    "<h2>Validate Results</h2>",
    render_html_table(result$validate$results),
    "</body></html>"
  )
  writeLines(html_lines, con = html_report_path)

  invisible(list(
    output_dir = normalizePath(output_dir, winslash = "/", mustWork = TRUE),
    dataset_qc = normalizePath(dataset_qc_path, winslash = "/", mustWork = TRUE),
    sample_qc = if (file.exists(sample_qc_path)) normalizePath(sample_qc_path, winslash = "/", mustWork = TRUE) else NA_character_,
    feature_qc = if (file.exists(feature_qc_path)) normalizePath(feature_qc_path, winslash = "/", mustWork = TRUE) else NA_character_,
    built_in_checks = normalizePath(built_in_checks_path, winslash = "/", mustWork = TRUE),
    removed_samples = normalizePath(removed_samples_path, winslash = "/", mustWork = TRUE),
    removed_features = normalizePath(removed_features_path, winslash = "/", mustWork = TRUE),
    pca_scores = normalizePath(pca_scores_path, winslash = "/", mustWork = TRUE),
    pca_variance = normalizePath(pca_variance_path, winslash = "/", mustWork = TRUE),
    pca_plot = if (!is.null(pca_plot)) normalizePath(pca_plot_path, winslash = "/", mustWork = TRUE) else NA_character_,
    harmonization = if (file.exists(harmonization_path)) normalizePath(harmonization_path, winslash = "/", mustWork = TRUE) else NA_character_,
    filtered_assay = if (file.exists(filtered_assay_path)) normalizePath(filtered_assay_path, winslash = "/", mustWork = TRUE) else NA_character_,
    validate_results = normalizePath(validate_results_path, winslash = "/", mustWork = TRUE),
    validate_config_errors = normalizePath(validate_errors_path, winslash = "/", mustWork = TRUE),
    summary = normalizePath(summary_path, winslash = "/", mustWork = TRUE),
    html_report = normalizePath(html_report_path, winslash = "/", mustWork = TRUE)
  ))
}
