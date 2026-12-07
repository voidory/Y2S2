"""Build the reels' why boxes: modules/<code>/lectures/<id>.why.json → app/content/whys.json.

A why box explains a trend a reel beat states, one panel at a time: a figure the app zooms into, and a few sentences
with their basis (notes = the named slides say it; claude = Claude's wording or link). Figures:
  {"mol": smiles, "mark": smarts, "hs": bool|"written", "rel": "E"|"Z", "cap": text}  one molecule, marked atoms ringed
  {"mols": [mol figure, ...]}                                                 side by side
  {"res": [step, step], "end": smiles, "caps": [..]}                          curved arrows to a resonance form
  {"chair": {"show": ["eq"|"ax"|"axh"], "focus": "c1 c26 axh"}}               the reel's chair (tools/reel/ill.py)
Only a lone molecule zooms in the app. `mark` atoms are those with a map number in the SMARTS (all matched atoms if it has none). Checked here: every SMARTS
matches, every resonance step is checked by tools/mechsvg.py (the arrows must give the next structure), every E/Z
caption by RDKit's bond stereo, beats and slides against the reel and the lecture PDF's page count.
Usage: python3 tools/reel/build_why.py   (all *.why.json); then python3 tools/build_app.py.
"""
import json
import pathlib
import re
import sys

from rdkit import Chem

ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools")); sys.path.insert(0, str(ROOT / "tools/reel"))
import ill  # noqa: E402
import mechsvg  # noqa: E402
from molsvg import mol_svg  # noqa: E402


def fail(msg):
    sys.exit(f"build_why: {msg}")


def parse(smiles, hs):
    if hs == "written":
        ps = Chem.SmilesParserParams(); ps.removeHs = False
        return Chem.MolFromSmiles(smiles, ps)
    m = Chem.MolFromSmiles(smiles)
    return Chem.AddHs(m) if (hs and m is not None) else m


def marked(smiles, smarts, hs, where):
    m = parse(smiles, hs)
    if m is None: fail(f"{where}: RDKit cannot parse {smiles}")
    q = Chem.MolFromSmarts(smarts)
    if q is None: fail(f"{where}: bad SMARTS {smarts}")
    hits = m.GetSubstructMatches(q)
    if not hits: fail(f"{where}: {smarts} does not match {smiles}")
    keep = [i for i, a in enumerate(q.GetAtoms()) if a.GetAtomMapNum()] or list(range(q.GetNumAtoms()))
    return sorted({h[i] for h in hits for i in keep})


def ez(smiles):
    m = parse(smiles, "written")
    return {str(b.GetStereo())[-1] for b in m.GetBonds() if str(b.GetStereo()) in ("STEREOE", "STEREOZ")}


def mol_fig(f, where):
    if f.get("rel") and ez(f["mol"]) != {f["rel"]}:
        fail(f"{where}: {f['mol']} is {ez(f['mol']) or 'not E/Z'} by RDKit, the caption says {f['rel']}")
    idx = marked(f["mol"], f["mark"], f.get("hs"), where) if f.get("mark") else []
    return {"svg": mol_svg(f["mol"], mark=idx, hs=f.get("hs") if f.get("hs") == "written" else bool(f.get("hs"))), "cap": f.get("cap", "")}


def figure(f, where):
    if "mol" in f:
        return {"kind": "mols", "items": [mol_fig(f, where)]}
    if "mols" in f:
        return {"kind": "mols", "items": [mol_fig(x, f"{where} mol {i + 1}") for i, x in enumerate(f["mols"])]}
    if "res" in f:
        mech = {"id": where, "steps": [{**s, "say": ""} for s in f["res"]], "end": [f["end"]]}
        probs = mechsvg.check(mech)
        if probs: fail("; ".join(probs))
        caps = f.get("caps", [])
        return {"kind": "res", "items": [{"svg": s["svg"], "cap": caps[i] if i < len(caps) else ""} for i, s in enumerate(mechsvg.render(mech))]}
    if "chair" in f:
        c = f["chair"]
        if not set(c.get("show", [])) <= {"eq", "ax", "axh"}: fail(f"{where}: chair shows {c['show']}")
        if not set(c.get("focus", "").split()) <= {"c1", "c26", "axh"}: fail(f"{where}: chair focus {c['focus']}")
        return {"kind": "chair", "show": c.get("show", []), "focus": c.get("focus", "")}
    fail(f"{where}: unknown figure {list(f)}")


def main():
    lecs = {L["id"]: L for L in json.loads((ROOT / "app/content/lectures.json").read_text())["lectures"]}
    reels = {r["id"]: r for r in json.loads((ROOT / "app/content/reels.json").read_text())["reels"]}
    out, chair = {}, None
    for p in sorted(ROOT.glob("modules/*/lectures/*.why.json")):
        W = json.loads(p.read_text())
        rid = W["lecture"]
        if rid not in reels: fail(f"{p.name}: no reel {rid} in app/content/reels.json")
        nb, npages = len(reels[rid]["beats"]), lecs[rid]["pages"]
        boxes = []
        for w in W["why"]:
            where = f"{rid}/{w['id']}"
            if not 0 <= w["beat"] < nb: fail(f"{where}: no beat {w['beat']}")
            panels = []
            for k, pn in enumerate(w["panels"]):
                pw = f"{where} panel {k + 1}"
                if pn.get("basis") not in ("notes", "claude"): fail(f"{pw}: basis must be notes or claude")
                if not pn.get("slides") or not all(1 <= s <= npages for s in pn["slides"]): fail(f"{pw}: slides {pn.get('slides')} not in 1–{npages}")
                if re.search(r"\b(NOTE|TODO|CAUTION)\b", pn["text"]): fail(f"{pw}: author note in the text")
                fig = figure(pn["fig"], pw)
                if fig["kind"] == "chair" and chair is None: chair = ill.chair_svg()
                panels.append({"fig": fig, "text": pn["text"], "basis": pn["basis"], "slides": pn["slides"]})
            boxes.append({k: w[k] for k in ("id", "beat", "title", "exam", "flag") if k in w} | {"panels": panels})
        out[rid] = boxes
        print(f"{p.relative_to(ROOT)}: {len(boxes)} boxes, {sum(len(b['panels']) for b in boxes)} panels")
    f = ROOT / "app/content/whys.json"
    f.write_text(json.dumps({"chair": chair, "whys": out}, ensure_ascii=False, indent=1) + "\n")
    print(f"wrote {f.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
