library(shiny)

source("helpers.R", local = TRUE)
source("app-server.R", local = TRUE)

options(shiny.maxRequestSize = 501 * 1024^2)
auth_settings <- app_auth_settings()

option_defaults <- qc_option_ui_defaults()
number_option <- function(id, label, help, min = NA, max = NA, step = NA) {
  description_id <- paste0(id, "_help")
  control <- numericInput(id, label, option_defaults[[id]], min = min, max = max, step = step, width = "100%")
  control <- htmltools::tagQuery(control)$find("input")$addAttrs(`aria-describedby` = description_id)$allTags()
  tags$div(class = "omics-option", control, tags$p(id = description_id, class = "omics-option-help", help))
}
checkbox_option <- function(id, label, help) {
  description_id <- paste0(id, "_help")
  control <- checkboxInput(id, label, option_defaults[[id]])
  control <- htmltools::tagQuery(control)$find("input")$addAttrs(`aria-describedby` = description_id)$allTags()
  tagList(control, tags$p(id = description_id, class = "omics-option-help", help))
}

ui <- fluidPage(
  class = "omics-app",
  title = "OmicsQC",
  tags$head(
    tags$link(rel = "stylesheet", type = "text/css", href = "omicsqc.css"),
    tags$script(src = "upload-limit.js")
  ),
  tags$main(
    class = "omics-main",
    tags$div(
      class = "omics-shell",
      tags$header(
        class = "omics-header",
        tags$div(
          tags$p(class = "omics-eyebrow", "QUALITY CONTROL"),
          tags$h1("OmicsQC"),
          tags$p(
            class = "omics-subtitle",
            "Quality control for omics data."
          )
        ),
        tags$span(class = "omics-environment", "Quality control")
      ),
      tags$div(
        class = "omics-content",
        tags$div(
          class = "omics-notice",
          tags$strong("Test data only"),
          tags$span("Use synthetic or de-identified data.")
        ),
        tags$div(
          class = "omics-workspace",
          tags$section(
            class = "omics-card omics-input-card",
            `aria-labelledby` = "assay-heading",
            tags$p(class = "omics-eyebrow", "GET STARTED"),
            tags$h2(id = "assay-heading", "Upload an assay"),
            tags$p(class = "omics-card-intro", "Upload a tab-separated assay."),
            tags$div(
              class = "omics-upload",
              fileInput("assay", "Assay TSV", accept = c(".tsv", ".txt")),
              tags$p(class = "omics-help", "TSV or TXT, up to 500 MiB.")
            ),
            tags$div(role = "status", `aria-live` = "polite", textOutput("upload_status")),
            tags$div(class = "omics-actions", uiOutput("example_link", class = "omics-example")),
            tags$div(
              class = "omics-upload omics-link-upload",
              fileInput("feature_links", "Linking file (optional)", accept = c(".tsv", ".txt")),
              tags$p(
                class = "omics-help",
                "TSV with source_feature_id and target_feature_id columns, up to 500 MiB."
              ),
              tags$div(role = "status", `aria-live` = "polite", textOutput("feature_links_status")),
              tags$div(
                class = "omics-actions",
                tags$button(id = "clear_feature_links", type = "button", class = "btn btn-default",
                            "Remove linking file")
              )
            )
          ),
          tags$aside(
            class = "omics-card omics-guidance",
            `aria-labelledby` = "requirements-heading",
            tags$p(class = "omics-eyebrow", "INPUT GUIDANCE"),
            tags$h2(id = "requirements-heading", "Before you begin"),
            tags$ul(
              tags$li("Rows are samples; columns are features. Put sample IDs in the first column."),
              tags$li("Feature values must be numeric."),
              tags$li("Normalize, transform and correct the data before upload."),
              tags$li("Zeros are treated as below detection.")
            ),
            tags$p(class = "omics-guidance-note", "One QC run at a time.")
          )
        ),
        tags$section(
          class = "omics-card omics-settings",
          `aria-labelledby` = "options-heading",
          tags$h2(id = "options-heading", "QC options"),
          tags$p(class = "omics-card-intro", "Changes apply to the next run."),
          tags$div(
            class = "omics-options-grid",
            tags$fieldset(
              tags$legend("Sample filters"),
              number_option("sample_max_missing_fraction", "Maximum missing values (%)",
                            "Remove samples above this percentage of missing values.", 0, 100, "any"),
              number_option("sample_max_zero_fraction", "Maximum zeros (%)",
                            "Remove samples above this percentage of zeros among non-missing values.", 0, 100, "any"),
              number_option("sample_min_detected_features", "Minimum detected features",
                            "Remove samples with fewer features having a value above zero.", 0, .Machine$integer.max, 1),
              number_option("sample_min_total_signal", "Minimum total signal",
                            "Remove samples with a total signal at or below this value.", step = "any")
            ),
            tags$fieldset(
              tags$legend("Feature filters"),
              number_option("feature_max_missing_fraction", "Maximum missing values (%)",
                            "Remove features above this percentage of missing values.", 0, 100, "any"),
              number_option("feature_max_zero_fraction", "Maximum zeros (%)",
                            "Remove features above this percentage of zeros among non-missing values.", 0, 100, "any"),
              number_option("feature_max_outlier_fraction", "Maximum outliers (%)",
                            "Remove features above this percentage of values outside 1.5 IQR from the quartiles. Requires at least 4 values.", 0, 100, "any"),
              checkbox_option("enforce_normal_distribution", "Filter non-normal features",
                              "Shapiro-Wilk requires 3 to 5,000 values and at least 3 distinct values."),
              conditionalPanel(
                "input.enforce_normal_distribution",
                number_option("normality_alpha", "Significance level (%)",
                              "Remove features with a p-value below this level. Must be greater than 0 and less than 100.", 0, 100, "any")
              )
            ),
            tags$fieldset(
              tags$legend("Validation rules"),
              checkbox_option("include_default_rules", "Use default validation rules",
                              "Checks retained samples. Input checks and filters always apply."),
              tags$div(
                class = "omics-upload",
                fileInput("custom_rules", "Custom rules YAML (optional)", accept = c(".yaml", ".yml")),
                tags$p(class = "omics-help",
                       "YAML up to 1 MiB, with up to 100 rules. Only safe expressions using sample metrics are supported."),
                tags$details(
                  tags$summary("Custom rule format"),
                  tags$p("Use sample_id, total_signal, detected_features, missing_fraction, zero_fraction, mean_signal or median_signal."),
                  tags$p("Expressions support comparisons, arithmetic, &, |, !, %in%, c, abs, is.na and is.finite."),
                  tags$pre("rules:\n  - name: detected_features_floor\n    expr: detected_features >= 4")
                ),
                tags$div(role = "status", `aria-live` = "polite", textOutput("custom_rules_status")),
                tags$div(
                  class = "omics-actions",
                  tags$button(id = "clear_custom_rules", type = "button", class = "btn btn-default",
                              "Remove custom rules")
                )
              )
            ),
            tags$fieldset(
              tags$legend("PCA sample outliers"),
              checkbox_option("remove_pca_outliers", "Remove PCA outliers",
                              "Runs after other filters on complete samples. PCA is skipped if too little usable data remains."),
              conditionalPanel(
                "input.remove_pca_outliers",
                number_option("pca_variance_target", "Variance target (%)",
                              "Retain enough components to reach this variance. Must be greater than 0 and less than 100.", 0, 100, "any"),
                selectInput("pca_cutoff_method", "Cutoff method",
                            choices = c("Standard deviations" = "sd", "Chi-square percentile" = "percentile"),
                            selected = option_defaults$pca_cutoff_method, selectize = FALSE, width = "100%"),
                conditionalPanel(
                  "input.pca_cutoff_method === 'sd'",
                  number_option("pca_cutoff_sd", "SD cutoff",
                                "Cutoff is the mean squared robust score distance plus this many standard deviations.", 0, step = "any")
                ),
                conditionalPanel(
                  "input.pca_cutoff_method === 'percentile'",
                  number_option("pca_cutoff_probability", "Chi-square percentile (%)",
                                "Cutoff uses a chi-square percentile. Must be greater than 0 and less than 100.", 0, 100, "any")
                )
              )
            )
          ),
          tags$div(class = "omics-actions", actionButton("run", "Run QC", disabled = "disabled")),
          tags$div(role = "status", `aria-live` = "polite", textOutput("run_status"))
        ),
        uiOutput("result_ui")
      )
    )
  )
)

shinyApp(
  ui = ui,
  server = make_omicsqc_server(
    auth_url = auth_settings$auth_url,
    worker_script = normalizePath("worker.R", mustWork = TRUE),
    manager = new_job_manager(),
    standalone = auth_settings$standalone
  )
)
