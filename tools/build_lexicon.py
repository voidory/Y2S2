"""Validate and assemble the CM2031 reagent lexicon.

Reads modules/CM2031/lexicon/*.json, checks every entry, parses every example reaction with RDKit,
checks ring cis/trans claims ("rel") by embedding the molecule in 3D, and writes:
  modules/CM2031/lexicon.json  (all entries, with canonical SMILES and CIP labels added)
  modules/CM2031/lexicon.md    (readable version, grouped by topic)
Exits with an error listing every problem, so nothing unchecked reaches the app.

Usage: python3 tools/build_lexicon.py   (needs: pip install rdkit)
"""
import json, pathlib, sys
import numpy as np
from rdkit import Chem, RDLogger
from rdkit.Chem import AllChem

RDLogger.DisableLog("rdApp.*")
ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "modules" / "CM2031" / "lexicon"
REQUIRED = ["id", "name", "topic", "family", "skill", "reagent", "change", "rule", "seen", "taught"]
# Where the course teaches it: `taught` names the notes pages (or says "not in the notes", and then `basis` says what the
# entry rests on: a lecturer's key, or the textbook alone). `beyond` lists claims the notes don't make, each labelled.
ENTRY_BASIS = {"key": "a lecturer's answer key; not in the notes", "textbook": "the textbook; neither taught in the notes nor examined"}
BEYOND_KINDS = {"textbook", "claude"}
DIFFERS_FIELDS = ["basis", "source", "course", "textbook", "ref", "use"]
BASIS = {"notes": "lecturer's notes", "key": "lecturer's answer key", "script": "handwritten script, not the lecturer's"}
SKILLS = {line.split(",")[4] for line in (ROOT / "modules" / "CM2031" / "audit.csv").read_text().splitlines()[1:] if line.count(",") >= 4}
TOPIC_ORDER = ["Ito 1", "Ito 2", "Ito 2.5", "Ito 3", "Ito 4", "Ito 5", "Ito 6",
               "Qiao L1-2", "Qiao L3", "Qiao L4", "Qiao L5-6", "Qiao L7", "Qiao L8", "Qiao L9"]


def mols(side):
    out = []
    for s in side.split("."):
        m = Chem.MolFromSmiles(s)
        if m is None:
            raise ValueError(f"unparseable SMILES: {s}")
        out.append(m)
    return out


def cip(m):
    return [f"{i}{lab}" for i, lab in Chem.FindMolChiralCenters(m, includeUnassigned=True, useLegacyImplementation=False)]


def ring_relation(m):
    """cis/trans between two ring stereocentres (adjacent ones first) whose main substituents differ.
    Each substituent's side is local: the sign of (prev - c) x (next - c) . (s - c), with prev/next taken in ring order.
    Unlike the side of a mean plane, this holds for equatorial substituents, which lie almost in that plane."""
    centres = [i for i, _ in Chem.FindMolChiralCenters(m, includeUnassigned=False, useLegacyImplementation=False)]
    if len(centres) < 2:
        return None
    rings = sorted((tuple(r) for r in m.GetRingInfo().AtomRings()), key=len, reverse=True)
    mh = Chem.AddHs(m)
    if AllChem.EmbedMolecule(mh, randomSeed=7) != 0:
        return "embed-failed"
    pos = mh.GetConformer().GetPositions()
    for ring in rings:
        inside = [c for c in centres if c in ring]
        if len(inside) < 2:
            continue

        def main_sub(c):
            nbrs = [a for a in mh.GetAtomWithIdx(c).GetNeighbors() if a.GetIdx() not in ring and a.GetAtomicNum() > 1]
            return max(nbrs, key=lambda a: a.GetAtomicNum()).GetIdx() if nbrs else None

        def side(c, s):
            k = ring.index(c)
            prev, nxt = ring[k - 1], ring[(k + 1) % len(ring)]
            return np.sign(np.dot(np.cross(pos[prev] - pos[c], pos[nxt] - pos[c]), pos[s] - pos[c]))

        pairs = [(a, b) for a in inside for b in inside if a < b]
        pairs.sort(key=lambda p: mh.GetBondBetweenAtoms(*p) is None)  # adjacent pairs first
        for a, b in pairs:
            sa, sb = main_sub(a), main_sub(b)
            if sa is None or sb is None or sa == sb:
                continue
            return "cis" if side(a, sa) == side(b, sb) else "trans"
    return None


def check(entry, problems):
    eid = entry.get("id", "?")
    for f in REQUIRED:
        if f not in entry:
            problems.append(f"{eid}: missing field {f}")
    if entry.get("topic") not in TOPIC_ORDER:
        problems.append(f"{eid}: unknown topic {entry.get('topic')}")
    if entry.get("skill") not in SKILLS:
        problems.append(f"{eid}: skill {entry.get('skill')} is not a skill slug in audit.csv")
    if "flag" in entry:
        problems.append(f"{eid}: 'flag' is retired; use 'differs' (course against textbook) or 'check' (my own doubt)")
    if not isinstance(entry.get("taught"), str) or not entry.get("taught", "").strip():
        problems.append(f"{eid}: 'taught' must name the notes pages, or say 'not in the notes'")
    elif entry["taught"].startswith("not in the notes") and entry.get("basis") not in ENTRY_BASIS:
        problems.append(f"{eid}: not in the notes, so 'basis' must be one of {sorted(ENTRY_BASIS)}")
    if "basis" in entry and entry["basis"] not in ENTRY_BASIS:
        problems.append(f"{eid}: unknown basis {entry['basis']!r}")
    for b in entry.get("beyond", []):
        if set(b) - {"says", "kind", "ref"} or not b.get("says") or b.get("kind") not in BEYOND_KINDS or (b["kind"] == "textbook" and not b.get("ref")):
            problems.append(f"{eid}: malformed beyond note {b}")
    for d in entry.get("differs", []):
        missing = [k for k in DIFFERS_FIELDS if not d.get(k)]
        if missing or d.get("basis") not in BASIS or set(d) - set(DIFFERS_FIELDS):
            problems.append(f"{eid}: malformed differs note {d}")
    ex = entry.get("ex")
    if not ex:
        return
    if ">>" not in ex:
        problems.append(f"{eid}: example is not a reaction (no >>)")
        return
    left, right = ex.split(">>")
    try:
        rs, ps = mols(left), mols(right)
    except ValueError as e:
        problems.append(f"{eid}: {e}")
        return
    can_r = [Chem.MolToSmiles(m) for m in rs]
    can_p = [Chem.MolToSmiles(m) for m in ps]
    if set(can_r) == set(can_p):
        problems.append(f"{eid}: products are identical to reactants")
    entry["reactants"], entry["products"] = can_r, can_p
    labels = {s: cip(m) for s, m in zip(can_p, ps) if cip(m)}
    if labels:
        entry["cip"] = labels
    if "rel" in entry:
        got = next((r for r in (ring_relation(m) for m in ps + rs) if r), None)
        entry["relFound"] = got
        if got != entry["rel"]:
            problems.append(f"{eid}: claims {entry['rel']} but the structure is {got}")


def markdown(entries):
    lines = ["# CM2031 reagent lexicon", "",
             "Generated by `tools/build_lexicon.py` from `modules/CM2031/lexicon/*.json`; edit the JSON, not this file.",
             "Every example reaction is parsed by RDKit, and ring cis/trans claims are checked in 3D.",
             "\"Seen\" lists where the transformation appeared in the audited papers. **Key** notes say how the keys mark it.",
             "**Taught** gives the notes pages; **Beyond the notes** marks claims the notes don't make (textbook or Claude-written); the rule itself is the course version.",
             "**Course ≠ textbook** notes say where the course material and the usual textbook account disagree, how strong the course evidence is, and what to write. **Check** notes are doubts I could not settle.", ""]
    for topic in TOPIC_ORDER:
        group = [e for e in entries if e["topic"] == topic]
        if not group:
            continue
        lines += [f"## {topic}", ""]
        for e in group:
            lines.append(f"### {e['name']} — {e['reagent']}")
            lines.append(f"`{e['id']}` · skill `{e['skill']}`")
            lines.append(f"- **Change:** {e['change']}")
            lines.append(f"- **Rule:** {e['rule']}")
            lines.append(f"- **Taught:** {e['taught']}" + (f" (rests on {ENTRY_BASIS[e['basis']]})" if e.get("basis") else ""))
            for b in e.get("beyond", []):
                lines.append(f"- **Beyond the notes** ({'textbook' if b['kind'] == 'textbook' else 'Claude-written'}): {b['says']}" + (f" ({b['ref']})" if b.get("ref") else ""))
            if e.get("ex"):
                lines.append(f"- **Example** ({e.get('exReagent', '')}): `{e['ex']}`" + (f" — ring relation checked: {e['relFound']}" if e.get("relFound") else ""))
            if e["seen"]:
                lines.append(f"- **Seen:** {', '.join(e['seen'])}")
            if e.get("key"):
                lines.append(f"- **Key:** {e['key']}")
            for d in e.get("differs", []):
                lines.append(f"- **Course ≠ textbook** ({d['source']}; {BASIS[d['basis']]}). Course: {d['course']} Textbook: {d['textbook']} ({d['ref']}) **Write:** {d['use']}")
            if e.get("check"):
                lines.append(f"- **Check:** {e['check']}")
            lines.append("")
    return "\n".join(lines)


def main():
    entries, problems, ids = [], [], set()
    for f in sorted(SRC.glob("*.json")):
        for e in json.loads(f.read_text()):
            if e.get("id") in ids:
                problems.append(f"{e.get('id')}: duplicate id")
            ids.add(e.get("id"))
            check(e, problems)
            entries.append(e)
    entries.sort(key=lambda e: TOPIC_ORDER.index(e["topic"]) if e.get("topic") in TOPIC_ORDER else 99)
    for e in entries:
        if e.get("cip") or e.get("relFound"):
            print(f"{e['id']:28} CIP {e.get('cip', {})}  rel {e.get('relFound')}")
    if problems:
        print("\nPROBLEMS:\n" + "\n".join(problems))
        sys.exit(1)
    out = ROOT / "modules" / "CM2031"
    (out / "lexicon.json").write_text(json.dumps(entries, ensure_ascii=False, indent=1))
    (out / "lexicon.md").write_text(markdown(entries))
    n_ex = sum(1 for e in entries if e.get("ex"))
    print(f"\n{len(entries)} entries, {n_ex} example reactions, all checked. Wrote lexicon.json and lexicon.md")


if __name__ == "__main__":
    main()
