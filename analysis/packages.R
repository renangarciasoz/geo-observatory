# Installs the packages used by analysis/class_project.R and the Quarto report.
# Run once from the project root:  source("analysis/packages.R")
# It installs only what is missing and does not load anything.

pkgs <- c(
  "tidyverse",  # readr, dplyr, tidyr, ggplot2, stringr, forcats, purrr
  "skimr",      # quick data summaries
  "naniar",     # missing data exploration
  "visdat",     # visual data audit
  "janitor",    # clean_names, tabyl
  "corrplot",   # correlation matrices
  "ggthemes",   # extra ggplot themes
  "viridis",    # colour scales
  "patchwork",  # combine plots
  "broom",      # tidy model output
  "quarto",     # render the report from R
  "jsonlite"    # export for the public site
)

missing <- pkgs[!pkgs %in% rownames(installed.packages())]

if (length(missing) > 0) {
  install.packages(missing)
} else {
  message("All packages already installed.")
}

# Rendering the report to PDF needs a LaTeX install. If you do not have one,
# run this once in a terminal:  quarto install tinytex
