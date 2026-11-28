# Data sources

## Source repository

GEO Citation Lab, by Yao Jingang and contributors.

- Repository: <https://github.com/yaojingang/GEOLab> (the older URL <https://github.com/yaojingang/geo-citation-lab> redirects here)
- Files used: `01-experiments/02-data/` (four CSVs) and `01-experiments/03-pipeline/` (feature extraction code, copied to `reference/pipeline/`)
- Snapshot: commit `c4c7bf5d8c8a549399d3f43f07d40feb426370de`, dated 2026-11-25. `data/get_data.sh` pins this commit.

The dataset covers 602 controlled prompts (703 distinct question strings in the features file) sent to ChatGPT, Google AI Overviews and Perplexity, with 23,745 citation-level records and 72 extracted features per record.

## Paper

"From Citation Selection to Citation Absorption: A Measurement Framework for Generative Engine Optimization Across AI Search Platforms". arXiv:2604.25707, Computer Science, Information Retrieval. <https://arxiv.org/abs/2604.25707>

The paper defines the two-stage framework used in the dataset: citation selection (which sources a platform picks) and citation absorption (how much a cited page contributes to the answer, measured by `influence_score`). Its headline finding: Perplexity and Google cite more sources, ChatGPT cites fewer but with higher average influence among fetched pages.

Author list: take it from the arXiv page when writing the report references (`analysis/reports/references.bib` has a TODO).

## License

The source repository uses two licenses (see `reference/LICENSE`):

- Code (`LICENSE-CODE`): MIT.
- Original content, including research datasets and documentation (`LICENSE-CONTENT`): Creative Commons Attribution 4.0 International (CC BY 4.0), <https://creativecommons.org/licenses/by/4.0/>.

The four CSVs are the lab's own experiment outputs, so CC BY 4.0 applies. The source `LICENSE` notes that third-party material (paper PDFs, external datasets) keeps its own terms. Domain metrics inside the SEO files come from DataForSEO and Ahrefs lookups; check their terms before republishing those columns as-is.

## Attribution

Use this attribution text wherever the data or derived figures are shown (README, report, site):

> GEO Citation Lab contributors, "GEO Citation Lab", <https://github.com/yaojingang/GEOLab>, CC BY 4.0.

CC BY 4.0 also asks to link to the license and to say whether changes were made. Standard line for this project:

> Data: GEO Citation Lab contributors, "GEO Citation Lab", <https://github.com/yaojingang/GEOLab>, licensed under CC BY 4.0 (<https://creativecommons.org/licenses/by/4.0/>). Cleaned, joined and aggregated for geo-observatory; see docs/DATA_NOTES.md for the changes.

When redistributing the pipeline copy in `reference/`, keep `LICENSE`, `LICENSE-CODE`, `LICENSE-CONTENT` and `THIRD_PARTY_NOTICES.md` next to it, as the source license requires.
