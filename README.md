# OmicsQC

OmicsQC is an R-based quality-control pipeline for omics data, including
transcriptomics, metabolomics and proteomics. It checks assay matrices, filters
samples and features, and produces QC tables and an HTML report. It can also
remove PCA outliers and harmonize feature IDs.

OmicsQC does not preprocess data. Normalize, transform and correct the assay
before running QC.

## Input

Provide a tab-separated matrix with samples in rows and features in columns:

- The first column contains sample IDs.
- The remaining column headers contain feature IDs; their values must be numeric
  or missing.
- Only values above zero count as detected. Zero or negative values are not
  counted, and negative or zero-centered data may fail sample filters or
  default validation rules.

The pipeline checks for format problems, including missing or duplicate IDs,
empty matrices and non-numeric values.

In R, `matrix_sep` can specify another delimiter (for example, `","` for CSV)
and `sample_id_col` can select a different sample-ID column. All other columns
are treated as features. Shiny requires a TSV with sample IDs in the first
column.

## Quick start

```r
library(OmicsQC)

result <- run_qc_pipeline(
  matrix_path = system.file("extdata", "example_assay.tsv", package = "OmicsQC")
)

print(result)
write_qc_outputs(result, output_dir = "qc-output")
```

## QC checks and filters

OmicsQC reports dataset, sample and feature summaries. Configurable filters
remove samples and features based on missing values, zeros and other QC metrics.
Optional filters remove PCA sample outliers or features that fail a normality
test. The output assay contains retained samples and features; audit tables
record removals and their reasons.

### Default filters

The following `run_qc_pipeline()` arguments are also editable in Shiny:

| Argument | Default removal criterion |
| --- | --- |
| `sample_max_missing_fraction` | More than 20% missing values |
| `sample_max_zero_fraction` | More than 80% zeros |
| `sample_min_detected_features` | Fewer than 1 detected feature |
| `sample_min_total_signal` | Total signal at or below 0 |
| `feature_max_missing_fraction` | More than 20% missing values |
| `feature_max_zero_fraction` | More than 80% zeros |
| `feature_max_outlier_fraction` | More than 20% outlier values |

Sample and feature metrics are calculated from the input before filtering.
Zero and outlier fractions use non-missing values. Feature outliers are values
outside 1.5 times the interquartile range beyond either quartile; at least four
observed values are needed, and a zero interquartile range gives an outlier
fraction of zero. Fractions are specified as decimals in R and percentages in
Shiny.

### Feature normality

Enable `enforce_normal_distribution = TRUE` or select **Filter non-normal
features** in Shiny to remove features with a Shapiro–Wilk p-value below
`normality_alpha` (default `0.05`). The test uses non-missing input values
before sample filtering and requires 3–5,000 values with at least three
distinct values. Untestable features are not removed by this filter. It is
off by default and does not transform values.

### PCA sample outliers

PCA outlier removal is off by default. It runs after the other filters, using
complete samples and centered, scaled features. Incomplete samples are not
removed by this step.

By default, the retained components explain at least 80% of variance. The
outlier cutoff is the mean squared robust score distance plus two standard
deviations. A chi-square percentile cutoff is also available:

```r
result <- run_qc_pipeline(
  matrix_path = "assay.tsv",
  remove_pca_outliers = TRUE,
  pca_variance_target = 0.80,
  pca_cutoff_sd = 2
)

percentile_result <- run_qc_pipeline(
  matrix_path = "assay.tsv",
  remove_pca_outliers = TRUE,
  pca_cutoff_method = "percentile",
  pca_cutoff_probability = 0.99
)
```

PCA is skipped if fewer than three complete samples, fewer than two variable
features, or no retained component with a usable robust scale remains. See
`result$pca$reason`, `result$pca$scores` and `result$pca$variance` for details.
When PCA completes, the report and Shiny app show PC1–PC2 scores and a
separate distance plot with the removal cutoff. The cutoff uses all usable
retained components, not just the two shown in the score plot. Hover over a
point to see its sample ID; the removed-samples table lists all removals. The
distance plot uses a log(1 + distance) scale, with tick labels in the original
distance units.

## Custom checks with validate

The default [validate](https://cran.r-project.org/package=validate) rules check
retained samples: total signal must be above 0, detected features above 0,
missing fraction at most 50%, and zero fraction at most 95%. These checks use
sample metrics calculated before filtering. A failed rule or validation
configuration error marks the run as failed; the rules do not remove samples.

Add YAML rules with `rule_files`. In R, `include_default_rules = FALSE` disables
the default rules. In Shiny, upload one optional YAML file under **Validation
rules** and clear **Use default validation rules** to disable them. Both can be
used independently; disabling the default rules does not disable input checks
or filters.

```r
result <- run_qc_pipeline(
  matrix_path = "assay.tsv",
  rule_files = "custom_rules.yaml"
)
```

For safety, Shiny accepts up to 100 rules in a file of at most 1 MiB. Expressions
may use sample metrics (`sample_id`, `total_signal`, `detected_features`,
`missing_fraction`, `zero_fraction`, `mean_signal`, `median_signal`), literals,
parentheses, comparisons, `&`, `|`, `!`, arithmetic (`+`, `-`, `*`, `/`, `^`,
`%%`, `%/%`), `%in%`, and the functions `c`, `abs`, `is.na` and `is.finite`.
Other functions and expressions are rejected, as are expressions over 200
syntax nodes or 50 nesting levels. Each rule accepts `expr`, `name`, `label`,
`description` and text-valued `meta` fields. The R API does not impose these
Shiny restrictions; use only trusted rules with it.

Example custom rule file:

```yaml
rules:
  - expr: missing_fraction <= 0.10
    name: missing_fraction_cap
    label: Missing fraction cap
    description: |
      Samples should have at most 10% missing values.
    meta:
      severity: warning
```

## Harmonization

You can map feature IDs in the filtered assay to a common naming scheme using
one or more tab-separated linking files:

```r
result <- run_qc_pipeline(
  matrix_path = "assay.tsv",
  feature_linking_paths = "feature_links.tsv"
)
```

For multiple files in R, pass a character vector to `feature_linking_paths`;
Shiny accepts one linking file.

Each file needs `source_feature_id` and `target_feature_id` columns. An ID with
one target across the files is renamed; unmapped IDs and IDs with multiple
targets are unchanged. Features mapped to the same target are not merged and
can have duplicate output IDs. The audit records mapped, unmapped and ambiguous
features.

## Reporting and outputs

`write_qc_outputs()` writes:

- the filtered, harmonized assay
- dataset, sample and feature QC tables
- removal and harmonization audit tables
- PCA diagnostics, a plot when PCA completes, and validate results
- an HTML report

Shiny displays summary tables and provides the full sample and feature QC
tables in its downloadable ZIP.

## Runner script

Run from the repository root:

```sh
Rscript scripts/run_qc.R inst/extdata/example_assay.tsv qc-output [rule.yaml ...]
```

## Standalone Shiny app

With OmicsQC installed, install `shiny`, `httr2`, `processx`, `zip`, `yaml` and
`openssl`. From the repository root, start the app:

```sh
OMICSQC_STANDALONE=true Rscript -e \
  'shiny::runApp("shiny", host = "127.0.0.1", port = 3838)'
```

Open [127.0.0.1:3838](http://127.0.0.1:3838). Standalone mode has no login;
use it only on your own computer, bound to localhost, without a proxy. Use only
synthetic or appropriately de-identified data. Unset `OMICSQC_AUTH_URL` when
using this mode.

## CVDLink integration test

The `shiny/` app runs within the local CVDLink test stack. **This stack uses
HTTP and lacks production access controls. Use only synthetic or appropriately
de-identified test data; it is not a clinical system.**

The app accepts one TSV assay and an optional TSV linking file, each up to
500 MiB, and an optional YAML rules file up to 1 MiB. It runs one QC job at a
time. Sample and feature filters, validation rules, normality filtering and
PCA options are editable. Downloads include the report,
available diagnostic files and the settings used (`qc_settings.tsv`);
percentages are saved as fractions. A failed QC run may still provide
diagnostics.

Docker must be running. The CVDLink test stack is in
`certh-cvdlink-omicsqc/`.

```sh
# From the OmicsQC repository
docker network inspect certh-cvdlink-test-net >/dev/null 2>&1 || \
  docker network create certh-cvdlink-test-net

cd certh-cvdlink-omicsqc
test -f .env || cp .env.example .env
docker compose up --build -d

cd ..
docker compose -f compose.cvdlink.yaml up --build -d
docker exec certh-cvdlink-rproxy-integration-test sh -c 'nginx -t && nginx -s reload'
```

Create a test account at [localhost](http://localhost), log in and select
**External tools → OmicsQC** at [external tools](http://localhost/external-tools).
You can also open [OmicsQC](http://localhost/omicsqc/)
directly. The app provides a synthetic example assay.

The app checks authentication when a session starts and again for downloads.
Downloads also require a session-specific cookie. The test backend does not
revoke tokens at logout, open Shiny sessions are not immediately revoked, and
registry roles are not enforced. `OMICSQC_AUTH_URL` in `compose.cvdlink.yaml`
sets the authentication endpoint.

Uploads and outputs are private to each session. Closing a session cancels its
worker and removes its files; stopping the container clears its 4 GiB temporary
storage. Large assays can need substantially more memory than their file size.
If another job is running, retry after it finishes.

To stop only the OmicsQC service, from the OmicsQC repository:

```sh
docker compose -f compose.cvdlink.yaml down
```

See the [CVDLink stack README](certh-cvdlink-omicsqc/README.md) for the rest
of the stack.

### Development checks

With OmicsQC installed, the Shiny tests also need `testthat`, `shiny`, `httr2`,
`processx`, `zip`, `yaml`, `openssl` and Node.js:

```sh
OMICSQC_SOURCE="$PWD" Rscript -e \
  'testthat::test_file("shiny/tests/test-integration.R", reporter = "summary", stop_on_failure = TRUE)'
node --test shiny/tests/test-upload-limit.cjs
```

## License

OmicsQC is licensed under the [GNU General Public License, version 3](LICENSE),
or later. Dependencies retain their own licenses and notices.

## Contact

Urmo Võsa (urmo.vosa at gmail.com), Andres Veidenberg (andres.veidenberg at gmail.com)
