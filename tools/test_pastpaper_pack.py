"""Tests for tools/build_pastpaper_pack.py (the CM2041 past-paper generator).

Checks, per FEAT-002:
  (a) the held-out guard is MECHANICAL: handed a held-out paper identity, the tool ABORTS;
  (b) every emitted item has the required self-item shape (unique id; chunk resolves to an existing
      bundled CM2041 chunk; type == 'self'; marks > 0; prompt; answer; non-empty rubric;
      author != 'claude'; source names a paper);
  (c) no emitted author/source/prompt references any held-out paper.

Run: python3 tools/test_pastpaper_pack.py   (exit 0 on success, non-zero on failure)
"""
import json
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))

import build_pastpaper_pack as gen  # noqa: E402

FAILS = []


def check(cond, msg):
    if not cond:
        FAILS.append(msg)


def bundled_chunk_ids():
    pack = json.loads((ROOT / "app" / "content" / "cm2041.json").read_text())
    return {c["id"] for m in pack["modules"] if m["code"] == "CM2041" for c in m["chunks"]}


def test_held_out_guard_refuses():
    """A row tagged to a held-out paper must make the tool abort."""
    held = gen.load_held_out()
    # Pick a genuine CM2041 held-out identity from the manifest.
    cm2041_held = [ident for ident in held if ident[0] == "CM2041"]
    check(cm2041_held, "manifest should yield at least one CM2041 held-out identity")

    # Construct a fake audit row that belongs to a held-out paper (CM2041 final AY24/25).
    fake_row = {"paper": "final AY24/25", "q": "1a", "marks": "8", "skill": "thermo.first-law-by-leg"}
    aborted = False
    try:
        gen.build_items([fake_row], held)
    except gen.HeldOutError:
        aborted = True
    check(aborted, "tool must raise HeldOutError when asked to emit a held-out paper (final AY24/25)")

    # Also confirm each other held-out year aborts.
    for paper in ("CA1 AY24/25", "CA2 AY24/25"):
        row = {"paper": paper, "q": "1", "marks": "10", "skill": "thermo.kirchhoff"}
        try:
            gen.build_items([row], held)
            check(False, f"tool must refuse held-out paper {paper}")
        except gen.HeldOutError:
            pass


def test_item_shape():
    pack, _ = gen.build_pack()
    items = pack["items"]
    check(len(items) > 0, "pack has items")
    check(pack["format"] == "y2s2-content/1", "pack format is y2s2-content/1")

    chunk_ids = bundled_chunk_ids()
    seen = set()
    for it in items:
        iid = it.get("id", "<no id>")
        check(iid not in seen, f"duplicate item id {iid}")
        seen.add(iid)
        check(it.get("type") == "self", f"{iid}: type must be 'self'")
        check(isinstance(it.get("marks"), int) and it["marks"] > 0, f"{iid}: marks must be > 0")
        check(bool(it.get("prompt")), f"{iid}: prompt required")
        check(bool(it.get("answer")), f"{iid}: answer required")
        check(isinstance(it.get("rubric"), list) and len(it["rubric"]) >= 1, f"{iid}: non-empty rubric required")
        w = it.get("weights") or []
        check(len(w) == len(it["rubric"]) and all(isinstance(x, int) and x > 0 for x in w), f"{iid}: one positive integer weight per rubric point")
        check(sum(w) == it["marks"], f"{iid}: rubric weights sum to {sum(w)}, marks are {it['marks']}")
        check(it.get("author") and it["author"] != "claude", f"{iid}: author must be a paper, not 'claude'")
        check(bool(it.get("source")) and "CM2041" in it["source"], f"{iid}: source must name a paper")
        chunk = it.get("chunk", "")
        m = re.match(r"^CM2041/(\w+)$", chunk)
        check(m is not None, f"{iid}: chunk must be 'CM2041/<id>' (got {chunk})")
        if m:
            check(m.group(1) in chunk_ids, f"{iid}: chunk {chunk} is not a bundled CM2041 chunk")


def test_no_held_out_references():
    pack, held = gen.build_pack()
    # Held-out paper strings that must never appear in any emitted text.
    forbidden = [
        "AY24/25", "AY2425", "AY25/26", "AY2526",   # held-out years
        "Merged",                                     # CA1 compilations
    ]
    for it in pack["items"]:
        blob = " ".join([it.get("author", ""), it.get("source", ""), it.get("prompt", ""),
                         it.get("answer", ""), " ".join(it.get("rubric", []))])
        for bad in forbidden:
            check(bad not in blob, f"{it['id']}: emitted text references held-out marker {bad!r}")


def main():
    test_held_out_guard_refuses()
    test_item_shape()
    test_no_held_out_references()
    if FAILS:
        print("FAIL:\n  " + "\n  ".join(FAILS))
        sys.exit(1)
    print("ok: held-out guard refuses, item shapes valid, no held-out references.")


if __name__ == "__main__":
    main()
