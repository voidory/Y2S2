#!/usr/bin/env python3
"""Lecture maps: modules/<code>/lectures/<id>.map.json -> app/content/maps.json.

A map is the lecture as a tree the user and Claude reshape over time (user, 7 Dec: "a slow visual representation of
my current understanding"). The user pokes nodes in the app (why?, example, split, unclear, or a note); the pokes
travel in the progress file; Claude answers by editing this file, bumping `version`, adding a `history` line, and
setting `v` on every node it adds or changes (and `answers` to the poke ids it settles). The app marks nodes newer
than the version the viewer last saw.

Node: id (stable; never reuse one for a different claim), parent ('' for an idea), kind idea | claim | note | why |
example | question, title, text (claims cite slides inline as [[8]] or [[8, 9]]), basis notes | claude | key |
textbook | user, v, and optionally
  fig     {shots: [[beat, shot], ...]}  a shot of the lecture's reel (drawn live while the tour plays it)
          {mech: {id, step}}             a mechanisms.json step
          {mols: [{s: SMILES, cap}]}     molecules drawn by RDKit (stereo SMILES must carry `rel` to be checked)
  why     a why box id of the same reel (opens the box)
  learn   a mechanisms.json id (the learn page steps through it)
  drill   {lex: [lexicon ids], mech: mechanism id}  what "practise this" draws on
  issue   an issues.json id (the node shows it is parked)
  answers [poke ids]

Checks: ids unique, parents exist and come first, kinds and bases known, citations inside the PDF, every shot, mech,
why, lexicon and issue reference real, SMILES parse, cis/trans claims hold in RDKit 3D, no author notes.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools" / "reel"))
APP = ROOT / "app" / "content"
KINDS = {"idea", "claim", "note", "why", "example", "question"}
BASES = {"notes", "claude", "key", "textbook", "user"}
CITE = re.compile(r"\[\[([0-9,\s]+)\]\]")


def fail(m):
    sys.exit(f"build_map: {m}")


def main():
    lectures = {L["id"]: L for L in json.loads((APP / "lectures.json").read_text())["lectures"]}
    reels = {r["id"]: r for r in json.loads((APP / "reels.json").read_text())["reels"]}
    whys = json.loads((APP / "whys.json").read_text())["whys"]
    mechs = {m["id"] for m in json.loads((ROOT / "modules" / "CM2031" / "mechanisms.json").read_text())}
    lex = {e["id"] for e in json.loads((ROOT / "modules" / "CM2031" / "lexicon.json").read_text())}
    issues = {i["id"] for i in json.loads((ROOT / "modules" / "CM2031" / "issues.json").read_text())}
    out = {}
    for p in sorted(ROOT.glob("modules/*/lectures/*.map.json")):
        M = json.loads(p.read_text())
        lid = M["lecture"]
        L = lectures.get(lid) or fail(f"{p.name}: no lecture {lid}")
        R = reels.get(M.get("reel")) if M.get("reel") else None
        if M.get("reel") and not R: fail(f"{p.name}: no reel {M['reel']}")
        W = {w["id"] for w in whys.get(M.get("reel"), [])}
        ver = M.get("version")
        if not isinstance(ver, int) or ver < 1: fail(f"{p.name}: version must be a positive integer")
        if not M.get("history") or M["history"][-1]["v"] != ver: fail(f"{p.name}: the last history line must be version {ver}")
        seen, mols = {}, {}
        for n in M["nodes"]:
            i = n.get("id") or fail(f"{p.name}: a node has no id")
            w = f"{p.name} {i}"
            if i in seen: fail(f"{w}: duplicate id")
            if n.get("kind") not in KINDS: fail(f"{w}: kind {n.get('kind')}")
            if n.get("basis") not in BASES: fail(f"{w}: basis {n.get('basis')}")
            if (n["kind"] == "idea") != (n.get("parent", "") == ""): fail(f"{w}: ideas, and only ideas, have no parent")
            if n.get("parent") and n["parent"] not in seen: fail(f"{w}: parent {n['parent']} missing or later in the file")
            if not n.get("title"): fail(f"{w}: no title")
            if not isinstance(n.get("v"), int) or n["v"] > ver: fail(f"{w}: v must be a version up to {ver}")
            for g in CITE.findall(n.get("text", "")):
                for s in g.split(","):
                    if not 1 <= int(s) <= L["pages"]: fail(f"{w}: cites slide {s}; the PDF has {L['pages']}")
            if re.search(r"\b(TODO|NOTE|CAUTION|FIXME)\b", n.get("text", "") + n["title"]): fail(f"{w}: author note in the text")
            f = n.get("fig") or {}
            for b, s in f.get("shots", []):
                if not R or b >= len(R["beats"]) or s >= len(R["beats"][b]["shots"]): fail(f"{w}: no shot {b},{s} in the reel")
            if "mech" in f and f["mech"]["id"] not in mechs: fail(f"{w}: no mechanism {f['mech']['id']}")
            for m in f.get("mols", []):
                mols[m["s"]] = m.get("rel")
            if n.get("why") and n["why"] not in W: fail(f"{w}: no why box {n['why']}")
            if n.get("learn") and n["learn"] not in mechs: fail(f"{w}: no mechanism {n['learn']} for learn")
            d = n.get("drill") or {}
            for e in d.get("lex", []):
                if e not in lex: fail(f"{w}: no lexicon entry {e}")
            if d.get("mech") and d["mech"] not in mechs: fail(f"{w}: no mechanism {d['mech']}")
            if n.get("issue") and n["issue"] not in issues: fail(f"{w}: no issue {n['issue']}")
            seen[i] = n
        drawn = {}
        if mols:
            import ill  # RDKit lives here; only needed when a map draws its own molecules
            from rdkit import Chem
            for s, rel in mols.items():
                if Chem.MolFromSmiles(s) is None: fail(f"{p.name}: SMILES {s} does not parse")
                if rel and ill.cis_trans_14(s) != rel: fail(f"{p.name}: {s} is not {rel} by RDKit 3D")
                svg = ill.mol_svg(s)
                wd, ht = (float(v) for v in re.search(r'width="([\d.]+)" height="([\d.]+)"', svg).groups())
                drawn[s] = {"svg": svg, "w": wd, "h": ht}
        M["mols"] = drawn
        out[lid] = M
        print(f"{p.relative_to(ROOT)}: v{ver}, {len(M['nodes'])} nodes")
    (APP / "maps.json").write_text(json.dumps({"maps": out}, ensure_ascii=False))
    print(f"wrote {APP / 'maps.json'}")


if __name__ == "__main__":
    main()
