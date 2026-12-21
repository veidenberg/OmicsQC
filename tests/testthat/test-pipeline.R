test_that("clean fixture passes end-to-end with default rules", {
  result <- run_qc_pipeline(
    matrix_path = test_path("fixtures", "clean_assay.tsv")
  )

  expect_identical(result$status, "pass")
  expect_equal(nrow(result$sample_qc), 4)
  expect_equal(nrow(result$feature_qc), 6)
  expect_true(nrow(result$dataset_qc) > 0)
  expect_length(result$validate$rule_files, 1)
  expect_true(file.exists(result$validate$rule_files[[1]]))
  expect_gt(nrow(result$validate$results), 0)
  expect_equal(nrow(result$validate$config_errors), 0)
  expect_true(all(result$validate$results$status == "pass"))
})

test_that("feature linking harmonizes the filtered assay output", {
  result <- run_qc_pipeline(
    matrix_path = test_path("fixtures", "clean_assay.tsv"),
    include_default_rules = FALSE,
    feature_linking_paths = test_path("fixtures", "feature_links.tsv")
  )

  expect_true(any(result$harmonization$summary$mapping_status == "mapped"))
  expect_true("GENE:B" %in% colnames(result$filtered$assay))
})

test_that("write_qc_outputs writes summary artifacts", {
  result <- run_qc_pipeline(
    matrix_path = test_path("fixtures", "clean_assay.tsv"),
    include_default_rules = FALSE
  )

  output_dir <- tempfile("omicsqc-output-")
  outputs <- write_qc_outputs(result, output_dir = output_dir)

  expect_true(file.exists(outputs$built_in_checks))
  expect_true(file.exists(outputs$sample_qc))
  expect_true(file.exists(outputs$feature_qc))
  expect_true(file.exists(outputs$filtered_assay))
  expect_true(file.exists(outputs$pca_scores))
  expect_true(file.exists(outputs$pca_variance))
  expect_true(file.exists(outputs$html_report))
  expect_true(file.exists(outputs$summary))

  report_html <- paste(readLines(outputs$html_report, warn = FALSE), collapse = "\n")
  expect_match(report_html, "PCA Outlier Analysis", fixed = TRUE)
  expect_match(report_html, "PCA Sample Diagnostics", fixed = TRUE)
  expect_match(report_html, "PCA outlier removal is off.", fixed = TRUE)
  expect_true(is.na(outputs$pca_plot))
  expect_match(report_html, "class='table-scroll'", fixed = TRUE)
  expect_match(report_html, "max-height:28rem", fixed = TRUE)
  expect_match(report_html, "position:sticky", fixed = TRUE)
})

test_that("PCA diagnostics and outputs reflect filtered assay membership", {
  result <- run_qc_pipeline(
    matrix_path = test_path("fixtures", "pca_outlier_assay.tsv"),
    include_default_rules = FALSE,
    remove_pca_outliers = TRUE
  )
  output_dir <- tempfile("omicsqc-pca-output-")
  outputs <- write_qc_outputs(result, output_dir = output_dir)
  exported_scores <- utils::read.delim(outputs$pca_scores, check.names = FALSE)

  expect_true(exported_scores$outlier[exported_scores$sample_id == "outlier_sample"])
  expect_false("outlier_sample" %in% rownames(result$filtered$assay))
  expect_identical(result$settings$pca_variance_target, 0.8)
  expect_identical(result$settings$pca_cutoff_probability, 0.99)
  expect_identical(result$settings$pca_cutoff_method, "sd")
  expect_identical(result$settings$pca_cutoff_sd, 2)
})

test_that("PCA plots show the actual cutoff and removal decisions", {
  for (method in c("sd", "percentile")) {
    result <- run_qc_pipeline(
      matrix_path = test_path("fixtures", "pca_outlier_assay.tsv"),
      include_default_rules = FALSE,
      remove_pca_outliers = TRUE,
      pca_cutoff_method = method
    )
    expect_identical(result$pca$status, "completed")
    expect_identical(result$pca$n_retained_pcs, 1L)
    expect_true(all(is.finite(result$pca$plot_scores$PC2)))
    expect_false(result$pca$variance$retained[[2]])

    output_dir <- tempfile("omicsqc-pca-plot-")
    on.exit(unlink(output_dir, recursive = TRUE), add = TRUE)
    outputs <- write_qc_outputs(result, output_dir)
    expect_true(file.exists(outputs$pca_plot))
    svg <- readLines(outputs$pca_plot, warn = FALSE)
    report <- paste(readLines(outputs$html_report, warn = FALSE), collapse = "\n")
    expect_match(report, "<svg", fixed = TRUE)
    expect_match(report, "Samples ordered by squared distance", fixed = TRUE)
    expect_match(report, "outlier_sample: removed", fixed = TRUE)
    cutoff_line <- grep("class='pca-cutoff'", svg, value = TRUE, fixed = TRUE)
    plotted_cutoff <- as.numeric(sub(".*data-cutoff='([^']+)'.*", "\\1", cutoff_line))
    expect_equal(plotted_cutoff, result$pca$cutoff)

    markers <- grep("data-distance=", svg, value = TRUE, fixed = TRUE)
    plotted_distances <- as.numeric(sub(".*data-distance='([^']+)'.*", "\\1", markers))
    removed <- grepl("class='pca-removed'", markers, fixed = TRUE)
    analyzed <- result$pca$scores$analysis_status == "analyzed"
    expect_length(markers, 2 * sum(analyzed))
    expect_equal(sort(plotted_distances), sort(rep(result$pca$scores$robust_distance_squared[analyzed], 2)))
    expect_identical(removed, plotted_distances > result$pca$cutoff)
    expect_false(any(grepl("incomplete_sample", markers, fixed = TRUE)))
    cutoff_y <- as.numeric(sub(".*y1='([^']+)'.*", "\\1", cutoff_line))
    distance_markers <- tail(markers, sum(analyzed))
    distance_removed <- tail(removed, sum(analyzed))
    marker_y <- vapply(distance_markers, function(marker) {
      if (grepl("class='pca-removed'", marker, fixed = TRUE)) {
        as.numeric(sub(".*d='M [^ ]+ ([^ ]+) .*", "\\1", marker)) + 5
      } else {
        as.numeric(sub(".*cy='([^']+)'.*", "\\1", marker))
      }
    }, numeric(1))
    expect_true(all(marker_y[distance_removed] <= cutoff_y + 0.02))
    expect_true(all(marker_y[!distance_removed] >= cutoff_y - 0.02))

    no_pc2 <- result$pca
    no_pc2$plot_scores$PC2 <- NA_real_
    no_pc2$variance <- no_pc2$variance[1, , drop = FALSE]
    expect_match(OmicsQC:::render_pca_plot(no_pc2), "PC2 unavailable", fixed = TRUE)

    unsafe_id <- "</title><script>alert(1)</script>"
    original_id <- result$pca$plot_scores$sample_id[[1]]
    result$pca$plot_scores$sample_id[[1]] <- unsafe_id
    result$pca$scores$sample_id[result$pca$scores$sample_id == original_id] <- unsafe_id
    escaped <- OmicsQC:::render_pca_plot(result$pca)
    expect_false(grepl("<script>", escaped, fixed = TRUE))
    expect_match(escaped, "&lt;script&gt;", fixed = TRUE)

    disabled <- run_qc_pipeline(test_path("fixtures", "clean_assay.tsv"), include_default_rules = FALSE)
    disabled_outputs <- write_qc_outputs(disabled, output_dir)
    expect_true(is.na(disabled_outputs$pca_plot))
    expect_false(file.exists(file.path(output_dir, "pca_plot.svg")))
  }
})

test_that("PCA plots handle no outliers and skipped analyses", {
  result <- run_qc_pipeline(
    test_path("fixtures", "pca_outlier_assay.tsv"),
    include_default_rules = FALSE,
    remove_pca_outliers = TRUE,
    pca_cutoff_sd = 100
  )
  expect_false(any(result$pca$scores$outlier))
  svg <- OmicsQC:::render_pca_plot(result$pca)
  expect_false(grepl("class='pca-removed' data-distance=", svg, fixed = TRUE))
  expect_match(svg, "class='pca-cutoff'", fixed = TRUE)

  skipped <- run_qc_pipeline(
    test_path("fixtures", "clean_assay.tsv"),
    include_default_rules = FALSE,
    remove_pca_outliers = TRUE,
    sample_min_detected_features = 999999
  )
  output_dir <- tempfile("omicsqc-skipped-pca-")
  on.exit(unlink(output_dir, recursive = TRUE))
  outputs <- write_qc_outputs(skipped, output_dir)
  expect_true(is.na(outputs$pca_plot))
  report <- paste(readLines(outputs$html_report, warn = FALSE), collapse = "\n")
  expect_match(report, "PCA was skipped: PCA requires at least three complete samples.", fixed = TRUE)
})

test_that("PCA distance plots use every retained component", {
  set.seed(4721)
  assay <- matrix(stats::rnorm(500), nrow = 100)
  rownames(assay) <- paste0("sample_", seq_len(nrow(assay)))
  colnames(assay) <- paste0("feature_", seq_len(ncol(assay)))
  pca <- OmicsQC:::evaluate_pca_outliers(
    assay, enabled = TRUE, variance_target = 0.99,
    cutoff_method = "percentile", cutoff_probability = 0.95
  )
  expect_identical(pca$status, "completed")
  expect_gt(sum(pca$variance$used_for_distance), 2)
  svg <- strsplit(OmicsQC:::render_pca_plot(pca), "\n", fixed = TRUE)[[1]]
  markers <- grep("data-distance=", svg, value = TRUE, fixed = TRUE)
  plotted <- as.numeric(sub(".*data-distance='([^']+)'.*", "\\1", markers))
  expect_equal(sort(plotted), sort(rep(pca$scores$robust_distance_squared, 2)))
  expect_identical(grepl("class='pca-removed'", markers, fixed = TRUE), plotted > pca$cutoff)
})
