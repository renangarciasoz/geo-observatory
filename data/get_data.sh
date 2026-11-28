#!/usr/bin/env bash
# Downloads the four raw CSVs used by the class project into data/raw.
# Source: GEO Citation Lab, https://github.com/yaojingang/GEOLab (CC BY 4.0).
# The original URL https://github.com/yaojingang/geo-citation-lab redirects there.
#
# Usage, from the project root:
#   bash data/get_data.sh
# To fetch a different revision:
#   GEO_REF=main bash data/get_data.sh

set -euo pipefail

# Commit the project was built against (2026-11-25). Change GEO_REF to follow main.
GEO_REF="${GEO_REF:-c4c7bf5d8c8a549399d3f43f07d40feb426370de}"
BASE_URL="https://raw.githubusercontent.com/yaojingang/GEOLab/${GEO_REF}/01-experiments/02-data"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAW_DIR="${SCRIPT_DIR}/raw"
mkdir -p "${RAW_DIR}"

FILES=(
  features_all_platforms_72.csv
  chatgpt_results_with_prompt.csv
  Google_results_with_prompt.csv
  perplexity_results_with_prompt.csv
)

for f in "${FILES[@]}"; do
  echo "Downloading ${f}"
  curl -fsSL --retry 3 -o "${RAW_DIR}/${f}" "${BASE_URL}/${f}"
done

echo
echo "Files in ${RAW_DIR}:"
for f in "${FILES[@]}"; do
  lines=$(wc -l < "${RAW_DIR}/${f}")
  size=$(wc -c < "${RAW_DIR}/${f}")
  printf '  %-40s %10s bytes  %7s lines (incl. header)\n' "${f}" "${size}" "${lines}"
done

echo
echo "Expected at commit c4c7bf5: features 12777913 bytes / 23746 lines, chatgpt 1439103 / 4064,"
echo "Google 2619621 / 7291, perplexity 3424866 / 9845. See docs/DATA_NOTES.md."
