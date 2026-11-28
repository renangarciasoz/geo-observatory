# 0008. Quarto for reports

## Status

Accepted

## Context

The class project needs a PDF report with figures from the R analysis. Later phases want the same findings on the web. Writing the report in Word or Google Docs would split the text from the code and figures that produced it.

## Decision

Reports are Quarto documents in `analysis/reports/`, rendered to PDF for the class and, when needed, to HTML. Figures are saved by the R script to `analysis/reports/` and referenced from the document. References live in `references.bib`.

## Consequences

- The report is text in git, diffable and reviewable like code.
- Rendering to PDF needs a LaTeX install (`quarto install tinytex`).
- The site does not render Quarto. Findings text is written again, shorter, in `site/lib/findings.ts`, and kept in step by hand.
