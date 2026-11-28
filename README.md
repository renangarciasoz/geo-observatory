# geo-observatory

A project about how AI search engines cite web pages. It asks which pages ChatGPT, Google AI Overviews and Perplexity rely on when they answer a question, and what those pages have in common.

Phase 0 is a class project for UCLA Data Visualization: exploratory data analysis in R on a public dataset from GEO Citation Lab (23,745 citations across three platforms, 703 questions). Later phases turn this into a public project with its own weekly data collection and a site.

## Research questions

1. Does domain authority (Domain Rating) relate to how much an AI answer relies on a source?
2. Is there a sweet spot for page length and structure, or does more content stop helping?
3. How differently do ChatGPT, Google AI Overviews and Perplexity use their sources?
4. Which content formats are linked to higher influence, once page length and platform are taken into account?
5. Do these patterns change across industries?

## Folder structure

```text
geo-observatory/
  analysis/
    class_project.R      R analysis for the class project, nine steps
    packages.R           installs the R packages used
    reports/report.qmd   Quarto report, renders to PDF
  collector/             phase 2, weekly collector (empty)
  data/
    get_data.sh          downloads the raw CSVs
    raw/                 raw CSVs, not in git
    processed/           cleaned tables, not in git
    public/              aggregated outputs for the site (JSON only)
  docs/
    DATA_SOURCES.md      where the data comes from, license, attribution
    DATA_NOTES.md        data audit results and known issues
    ux/PLAN.md           user flow, wireframes and visual direction for the site
    adr/                 architecture decision records
    BACKLOG.md           what comes next, by area
  reference/pipeline/    read-only copy of the source pipeline, with its licenses
  scripts/
    build_benchmarks.ts  builds data/public/benchmarks.json from the processed CSV
    crosscheck_features.py  runs the original feature code on the site's test fixtures
  site/                  Next.js app: findings pages and the page checker (see site/README.md)
  .github/workflows/     CI, empty for now
```

## Getting the data

The raw files are not committed. From the project root:

```bash
bash data/get_data.sh
```

This downloads four CSVs from the GEO Citation Lab repository into `data/raw`. The script pins the commit the project was built against. Details and known issues are in `docs/DATA_NOTES.md`.

## Running the analysis

1. Open `geo-observatory.Rproj` in RStudio.
2. Run `source("analysis/packages.R")` once to install packages.
3. Work through `analysis/class_project.R`.
4. Render the report with `quarto render analysis/reports/report.qmd`.

## Phases

| Phase | What | Status |
| --- | --- | --- |
| 0 | Class project: EDA in R on the GEO Citation Lab dataset | In progress |
| 1 | Public repo and written report | Planned |
| 2 | Weekly collector that queries AI search engines, plus a site showing the snapshots | Planned |
| 3 | Page checker: given a URL, report the features linked to citation influence | Planned |
| 4 | Open snapshots for download and a self-hosted collector others can run | Planned |

## License and attribution

The dataset is from GEO Citation Lab and is used under CC BY 4.0. See `docs/DATA_SOURCES.md` for the required attribution. A license for this project's own code and report is still to be chosen.
