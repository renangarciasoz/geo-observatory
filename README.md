# geo-observatory

A project about how AI search engines cite web pages. It asks which pages ChatGPT, Google AI Overviews and Perplexity rely on when they answer a question, and what those pages have in common. Then it turns the answer into a checker: paste a URL and see where that page, and every page of its site, stands against the pages the engines actually relied on.

It started as a UCLA Data Visualization class project: exploratory data analysis in R on a public dataset from GEO Citation Lab (23,745 citations across three platforms, 703 questions). The public site, the checker and the research aggregates came after. Nothing a visitor checks is stored.

## Research questions

1. Does domain authority (Domain Rating) relate to how much an AI answer relies on a source?
2. Is there a sweet spot for page length and structure, or does more content stop helping?
3. How differently do ChatGPT, Google AI Overviews and Perplexity use their sources?
4. Which content formats are linked to higher influence, once page length and platform are taken into account?
5. Do these patterns change across industries?

The twelve posts on the site answer these and seven more questions, every number read from `data/public`.

## Folder structure

```text
geo-observatory/
  analysis/
    class_project.R      R analysis for the class project, nine steps (the student's own code)
    packages.R           installs the R packages used
    reports/report.qmd   Quarto report, renders to PDF
  collector/             weekly collector, planned (empty)
  data/
    get_data.sh          downloads the raw CSVs
    raw/                 raw CSVs, not in git
    processed/           cleaned tables, not in git
    public/              aggregated outputs for the site, JSON only, CC BY 4.0; README.md has the method per file
  docs/
    DATA_SOURCES.md      where the data comes from, license, attribution
    DATA_NOTES.md        data audit results and known issues
    product.md           the product principles: zero install, gauges first, every audit badged and weighted
    own-site.md          our own pages against the score: what changed, the expected audits per page, the self-check table
    seo-geo.md           every SEO and GEO change, tagged PROVEN, STANDARD or EXPERIMENT, with sources and dates
    search-console.md    how to read the Page indexing report for this site, the expected rows, the monthly routine
    accessibility.md     the People and Agents check lists, how agents read pages, what is not checked; every rule sourced and dated
    mcp.md               the two MCP tools (check_accessibility, get_accessibility_tree), setup, one example flow, limits
    benchmark/design.md  the agent task benchmark: pre-registered hypotheses, sample, tasks, agents, costs, analysis, ethics; the harness is built, nothing live has run
    ux/PLAN.md           user flow, wireframes and visual direction for the site
    brand/README.md      logo and palette
    adr/                 architecture decision records (0001 to 0028)
    BACKLOG.md           done list and what comes next, by area
  reference/pipeline/    read-only copy of the source pipeline, with its licenses
  scripts/
    build_benchmarks.ts  builds data/public/benchmarks.json from the processed CSV
    crosscheck_features.py  runs the original feature code on the site's test fixtures
  site/                  Next.js app: the checker, site mode, the posts, the data pages (see site/README.md)
  benchmark/             the agent task benchmark harness: arms, driver, task generator, grader, caps, kill switch, fixtures and tests (see benchmark/README.md)
  spike/rendered/        the rendered checks hosted by the site, two variants to measure before the decision (ADR 0028 proposal, see spike/rendered/README.md)
  .github/workflows/     accessibility.yml: lint, types, tests, build, the site's own People and Agents checks on five pages, the no-JS, URL and origin checks; post-deploy.yml: the origin and URL checks against production after each deploy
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

The research aggregates that go beyond the class project (bootstrap confidence intervals, question and domain types, the refit models) are built by `site/scripts/research` from the same processed CSV; see `site/README.md`.

## The site

`site/` is the public app: a URL-first checker that runs on a page and then on the whole site, twelve data-driven posts, the methodology and the published JSON files. How to run, test and deploy it is in `site/README.md`. The rules it follows for search engines and AI answers, with the evidence behind each one, are in `docs/seo-geo.md`.

`site/` is the only npm package in the repository. The scripts under `scripts/` at the root run with `node` alone and have no dependencies, so there is no root `package.json` and no root lockfile: an empty one used to sit here and made `next build` warn about two lockfiles (it picks the workspace root from the outermost lockfile). If a root package ever appears, set `outputFileTracingRoot` in `site/next.config.ts` to the `site` directory instead.

## Phases

| Phase | What | Status |
| --- | --- | --- |
| 0 | Class project: EDA in R on the GEO Citation Lab dataset | Done (R code by the student) |
| 1 | Public repo, research aggregates with confidence intervals, written posts | Done |
| 2 | Page checker and site mode: blockers, measured features, data-backed checks | Done, iterating; one readiness score with four categories since 2026-11-30 (ADR 0027, `docs/product.md`) |
| 3 | SEO and GEO for the site itself, tagged and sourced (`docs/seo-geo.md`) | Phase 1 of 4 done; Search Console cleanup done 2026-11-30 (ADR 0026, `docs/search-console.md`) |
| 4 | Core package, CLI, MCP servers, GitHub Action | Planned (ADRs 0016 to 0018 reserved) |
| 6 | Accessibility checks for people (WCAG 2.2 AA) and for AI agents, outside the GEO score (`docs/accessibility.md`, ADRs 0024 and 0025) | Phase 4 of 5 done (explainers, the home section, the WebMCP tool, the CI dogfooding job); phase 5 designed and approved (`docs/benchmark/design.md`), the harness built and tested on fixtures (`benchmark/`), no model run and nothing live yet |
| 5 | Weekly collector that queries AI search engines, open snapshots | Planned |

## License and attribution

The dataset is from GEO Citation Lab and is used under CC BY 4.0; the aggregates in `data/public` carry the same license with attribution. See `docs/DATA_SOURCES.md` for the required attribution. A license for this project's own code is still to be chosen.
