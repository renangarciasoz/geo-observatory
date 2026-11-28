"""Run the original pipeline feature functions on the site's test fixtures.

Runs tokenize, extract_structure and extract_quality from
reference/pipeline/citation_features.py on the fixtures in site/tests/fixtures
and writes expected.json next to them. The vitest suite compares the
TypeScript port against that file.

The pipeline module imports sklearn, openai and other heavy packages at the
top, so this script pulls only the three functions and STOP_WORDS out of the
source with the ast module instead of importing the module.

Needs:  pip install beautifulsoup4 lxml
Run from the repo root:  python scripts/crosscheck_features.py
"""
from __future__ import annotations

import ast
import json
import re
import statistics
from pathlib import Path

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "reference" / "pipeline" / "citation_features.py"
FIXTURES = ROOT / "site" / "tests" / "fixtures"
WANTED = {"tokenize", "extract_structure", "extract_quality", "STOP_WORDS"}


def load_pipeline_functions() -> dict:
    tree = ast.parse(SOURCE.read_text(encoding="utf-8"))
    keep = []
    for node in tree.body:
        is_wanted_function = isinstance(node, ast.FunctionDef) and node.name in WANTED
        is_wanted_assign = isinstance(node, ast.Assign) and any(
            isinstance(t, ast.Name) and t.id in WANTED for t in node.targets
        )
        if is_wanted_function or is_wanted_assign:
            keep.append(node)
    module = ast.Module(body=keep, type_ignores=[])
    namespace = {"re": re, "statistics": statistics, "BeautifulSoup": BeautifulSoup}
    # Runs the project's own pipeline code, pulled from the file above.
    exec(compile(module, str(SOURCE), "exec"), namespace)
    missing = WANTED - set(namespace)
    if missing:
        raise SystemExit(f"could not find {missing} in {SOURCE}")

    return namespace


def main() -> None:
    fns = load_pipeline_functions()
    manifest = json.loads((FIXTURES / "fixtures.json").read_text(encoding="utf-8"))
    out = {}
    for fx in manifest:
        html = (FIXTURES / fx["file"]).read_text(encoding="utf-8")
        soup = BeautifulSoup(html, "lxml")
        text = soup.get_text(" ", strip=True)
        words = fns["tokenize"](text)
        row = {}
        row.update(fns["extract_structure"](soup, text, words))
        row.update(fns["extract_quality"](text, fx["title"], fx["question"]))
        # The TypeScript port drops the cit_ prefix and calls cit_language "language".
        out[fx["name"]] = {k.removeprefix("cit_"): v for k, v in row.items()}
    target = FIXTURES / "expected.json"
    target.write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {target} for {len(out)} fixture(s)")


if __name__ == "__main__":
    main()
