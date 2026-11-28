# 0006. Monorepo: R for analysis, Next.js for the site, Python collector later

## Status

Accepted

## Context

The project has three kinds of code with different lifetimes: the R analysis and Quarto report (class project, changes rarely after submission), the public site (changes often), and a future weekly collector (runs on a schedule, needs API clients and a headless browser). They share one thing: the aggregated JSON in `data/public`.

## Decision

One repository with one folder per concern: `analysis/` (R, Quarto), `site/` (Next.js), `collector/` (Python, phase 2), `data/` (raw and processed ignored, public committed), `reference/` (read-only copy of the source pipeline), `docs/` (plan, notes, ADRs, backlog), `scripts/` (glue that crosses folders, like the benchmark builder). Each folder has its own toolchain and README. The contract between them is the files in `data/public`.

## Consequences

- One `git log` tells the whole story, and the report, the site and the data stay in sync by commit.
- Vercel builds from the `site` root directory and reads `../data/public` in a prebuild step; the copies in `site/public/data` are committed so the build also works without the rest of the repo.
- Tooling doesn't cross folders: no R from the site, no Node from the analysis. The benchmark script is the one exception and reads a CSV only.
