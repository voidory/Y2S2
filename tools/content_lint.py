"""Content lint: fails the app build on student-facing text that reads as unfinished.

Checks every item in the bundled packs:
  1. A prompt that points at something ("this figure", "the table below", "the cycle in this question", ...)
     must carry it: an inline <svg>/<figure>/<table>, a structure tag (<x-mols>, <x-scheme>, <x-mech>) or display maths.
  2. An answer must be long enough for its marks (self items): at least MIN_CHARS_PER_MARK characters of text per
     mark, capped, so a 20-mark answer cannot be one line.
  3. No author notes in student-facing text (prompt, answer, rubric, hint, worked): NOTE, TODO, FIXME, CAUTION, XXX.
Notes on the source belong in an item's `check` field, which the app labels and shows after the answer.

Usage: python3 tools/content_lint.py   (also run by tools/build_app.py; exit 1 on any finding)
"""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PACKS = ["cm2041.json", "cm2041-pastpapers.json", "cm2031.json", "cm2031-pastpapers.json"]

POINTS = re.compile(r"\b(?:this|the following|the above)\s+(?:question|cycle|figure|table|graph|plot|diagram|scheme|spectrum|data)\b"
                    r"|\b(?:figure|table|graph|plot|diagram|scheme)\s+(?:below|above)\b|\bshown (?:below|above)\b", re.I)
CARRIES = re.compile(r"<svg|<figure|<table|<x-mols|<x-scheme|<x-mech|<img|\$\$")
AUTHOR_NOTE = re.compile(r"\b(?:NOTE|TODO|FIXME|CAUTION|XXX)\b")
MIN_CHARS_PER_MARK, CAP = 12, 160


def text(s):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", s or "")).strip()


def lint_item(it):
    out, iid = [], it.get("id", "?")
    p = it.get("prompt") or ""
    if POINTS.search(text(p)) and not CARRIES.search(p):
        out.append(f"{iid}: prompt refers to '{POINTS.search(text(p)).group(0)}' but carries no figure, table or structure")
    # A mechanism answer (<x-mech>) carries a caption on every step, so it is not held to the length rule.
    if it.get("type") == "self" and it.get("answer") and "<x-mech" not in it["answer"]:
        need = min(CAP, MIN_CHARS_PER_MARK * int(it.get("marks") or 1))
        if len(text(it["answer"])) < need:
            out.append(f"{iid}: answer is {len(text(it['answer']))} characters for {it.get('marks')} marks (need {need})")
    for field in ("prompt", "answer", "hint", "worked"):
        m = AUTHOR_NOTE.search(text(it.get(field)))
        if m:
            out.append(f"{iid}: author note '{m.group(0)}' in {field}; move it to `check`")
    for r in it.get("rubric") or []:
        m = AUTHOR_NOTE.search(text(r if isinstance(r, str) else str(r)))
        if m:
            out.append(f"{iid}: author note '{m.group(0)}' in the rubric; move it to `check`")
    return out


def lint(packs):
    return [f for pack in packs for it in pack.get("items", []) if not it.get("parked") for f in lint_item(it)]


def main():
    packs = [json.loads((ROOT / "app" / "content" / p).read_text()) for p in PACKS]
    found = lint(packs)
    for f in found:
        print("content lint:", f)
    print(f"content lint: {len(found)} finding(s) in {sum(len(p.get('items', [])) for p in packs)} items")
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main())
