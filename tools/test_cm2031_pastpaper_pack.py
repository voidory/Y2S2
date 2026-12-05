#!/usr/bin/env python3
"""Tests for the CM2031 past-paper pack generator and the shared held-out guard.

Run from the repo root: python3 tools/test_cm2031_pastpaper_pack.py
"""
import csv
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import build_cm2031_pastpaper_pack as gen  # noqa: E402
from heldout_guard import HeldOutError, load_held_out  # noqa: E402

ROOT = HERE.parent


def check(cond, msg):
    if not cond:
        raise AssertionError(msg)


def raises(exc, fn):
    try:
        fn()
    except exc:
        return True
    return False


def minimal_entry(paper, q, **extra):
    e = {"paper": paper, "q": q, "prompt": "p", "answer": "a", "rubric": ["r"]}
    e.update(extra)
    return e


def fake_audit(paper, q, **fields):
    row = {"paper": paper, "q": q, "marks": "1", "type": "predict", "skill": "org.sn2", "form": "routine",
           "given": "", "taught_at": "", "solution_check": "", "notes": ""}
    row.update(fields)
    return {(paper, q): row}


def run(entries, audit):
    return gen.build(entries, audit, load_held_out(), gen.load_lexicon(), gen.skill_to_chunk())


def test_manifest_flags_compilations():
    rows = list(csv.DictReader(open(ROOT / "manifest.csv", newline="")))
    merged = [r for r in rows if "Merged" in r["path"]]
    check(len(merged) == 2, "two CA1 compilations in the manifest")
    check(all(r["held_out"] == "yes" for r in merged), "compilations are flagged held_out=yes")
    held = load_held_out()
    check(("CM2031", "ca1", "AY25/26") in held and ("CM2031", "final", "AY24/25") in held, "held-out identities")
    check(("CM2031", "ca1", "AY24/25") not in held, "CA1 AY24/25 is not held out")
    check("CA1_Questions_Merged.pdf" in held.refs, "compilation basenames are held-out references")


def test_guard_refuses_held_out_identity():
    for paper in ("CA1 AY25/26", "CA2 AY24/25", "final AY24/25"):
        check(raises(HeldOutError, lambda: run([minimal_entry(paper, "1")], fake_audit(paper, "1"))),
              f"{paper} must abort")


def test_guard_refuses_held_out_references():
    paper = "CA1 AY23/24"
    # Provenance in the audit row.
    check(raises(HeldOutError, lambda: run([minimal_entry(paper, "9")], fake_audit(paper, "9", taught_at="CA1/CA1_Questions_Merged.pdf p17"))),
          "audit row citing a compilation must abort")
    # Text the item would emit.
    check(raises(HeldOutError, lambda: run([minimal_entry(paper, "9", answer="see CM2031_AY2526_Sem2_CA1_Answer.pdf")], fake_audit(paper, "9"))),
          "item text citing a held-out file must abort")
    check(raises(HeldOutError, lambda: run([minimal_entry(paper, "9", flag="as in CA1_Answers_Merged p18")], fake_audit(paper, "9"))),
          "item text citing a compilation must abort")


def test_stereo_checks_bite():
    paper, q = "CA1 AY23/24", "9"
    sch = {"s": {"r": ["C1CCCC=C1"], "p": ["O[C@@H]1CCCC[C@H]1Br"]}}
    prompt = '<x-scheme e="@s"></x-scheme>'
    good = {"smiles": "[OH:3][C@@H:1]1CCCC[C@H:2]1[Br:4]", "rel": [[1, 3, 2, 4, "trans"]]}
    bad = {"smiles": "[OH:3][C@@H:1]1CCCC[C@H:2]1[Br:4]", "rel": [[1, 3, 2, 4, "cis"]]}
    run([minimal_entry(paper, q, schemes=sch, prompt=prompt, checks=[good])], fake_audit(paper, q))
    check(raises(gen.ChemError, lambda: run([minimal_entry(paper, q, schemes=sch, prompt=prompt, checks=[bad])], fake_audit(paper, q))),
          "a wrong cis/trans claim must abort")
    check(raises(gen.ChemError, lambda: run([minimal_entry(paper, q, schemes=sch, prompt=prompt)], fake_audit(paper, q))),
          "a stereo structure without a check must abort")
    wrong_cip = {"smiles": "CCC[C@@H:1](C)O", "cip": {"1": "S"}}
    check(raises(gen.ChemError, lambda: gen.run_check(wrong_cip, "t")), "a wrong R/S claim must abort")
    check(gen.ring_side("[OH:3][C@@H:1]1CCC[C@@H]2[O:4][C@H:2]12", 1, 3, 2, 4) == "cis", "fused epoxide syn to OH")
    check(gen.ring_side("[OH:3][C@H:1]1CCC[C@@H]2[O:4][C@H:2]12", 1, 3, 2, 4) == "trans", "fused epoxide anti to OH")
    # A mapped explicit H is kept, so a check can name a ring-fusion H. Control: in trans-(1R,2R)-1,2-dimethyl-
    # cyclohexane the H on C2 is cis to the methyl on C1; the same molecule without maps draws the same.
    mapped_h = "[H]C1([H])C([H])([H])C([H])([H])[C@:2]([C:4]([H])([H])[H])([H:5])[C@:1]([H])([C:3]([H])([H])[H])C1([H])[H]"
    check(gen.ring_side(mapped_h, 1, 3, 2, 5) == "cis", "mapped H on C2 is cis to the C1 methyl")
    check(gen.display_key(mapped_h) == gen.display_key("C[C@@H]1CCCC[C@H]1C"), "mapped H drops out of the drawing key")


def test_two_atom_radical_draws():
    from molsvg import mol_svg
    svg = mol_svg("C[CH2]")   # RDKit gives NaN here unless the Hs are drawn
    check("nan" not in svg and "class=f" in svg, "ethyl radical draws with its dot")


def test_committed_pack_is_current():
    pack, _, todo = gen.build_pack()
    committed = json.loads(gen.OUT.read_text())
    check(committed == pack, "app/content/cm2031-pastpapers.json is stale: rerun tools/build_cm2031_pastpaper_pack.py")
    audit = gen.load_audit()
    check(not todo, "every audit row (CA1, CA2 and finals) has an item")
    for it in pack["items"]:
        row = audit[next(k for k in audit if gen.item_id(*k) == it["id"])]
        check(it["marks"] == int(float(row["marks"])), f"{it['id']}: marks differ from the audit")


def test_every_answer_is_labelled():
    pack = json.loads(gen.OUT.read_text())
    for it in pack["items"]:
        a = it["answer"]
        check(a.count('class="sm basis"') == 1, f"{it['id']}: answer must say what it rests on")
        if "Textbook differs" in a:
            check("Clayden" in a and "McMurry" in a, f"{it['id']}: a textbook note must name the book")
    lex = json.loads((ROOT / "modules" / "CM2031" / "lexicon.json").read_text())
    entries = lex if isinstance(lex, list) else lex.get("entries", [])
    for e in entries:
        for d in e.get("differs", []):
            check("Clayden" in d["ref"], f"{e['id']}: differs note must name the textbook")
    check(raises(ValueError, lambda: gen.basis_of({"paper": "x", "q": "1", "basis": {"kind": "claude"}})), "basis needs a ref")


def test_issues_validate():
    import cm2031_issues as ci
    held = load_held_out()
    good = {"id": "a", "category": "unchecked", "title": "t", "problem": "p", "items": [["final AY20/21", "2(g) R"]],
            "options": [{"id": "x", "label": "x", "asIs": True}, {"id": "y", "label": "y"}]}
    ids = {gen.item_id("final AY20/21", "2(g) R")}
    out, parked, _ = ci.resolve([good], gen.item_id, ids, set(), held)
    check(parked == {gen.item_id("final AY20/21", "2(g) R"): ["a"]}, "an issue parks its item")
    check(raises(ValueError, lambda: ci.resolve([good, good], gen.item_id, ids, set(), held)), "duplicate id must abort")
    check(raises(KeyError, lambda: ci.resolve([{**good, "items": [["final AY20/21", "9"]]}], gen.item_id, ids, set(), held)), "unknown item must abort")
    check(raises(HeldOutError, lambda: ci.resolve([{**good, "items": [["final AY24/25", "1"]]}], gen.item_id, ids, set(), held)), "held-out paper must abort")
    check(raises(ValueError, lambda: ci.resolve([{**good, "options": [{"id": "x", "label": "x"}, {"id": "y", "label": "y"}]}], gen.item_id, ids, set(), held)), "exactly one asIs option")
    check(raises(HeldOutError, lambda: ci.resolve([{**good, "problem": "see CA1_Answers_Merged p18"}], gen.item_id, ids, set(), held)), "issue text citing a compilation must abort")


if __name__ == "__main__":
    tests = [v for k, v in sorted(globals().items()) if k.startswith("test_")]
    for t in tests:
        t()
    print(f"ok: {len(tests)} tests (held-out guard, stereo checks, committed pack current, every audit row authored, every answer labelled, issues validated).")
