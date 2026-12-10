#!/usr/bin/env python3
"""Lecture maps: modules/<code>/lectures/<id>.map.json -> app/content/maps.json.

A map is the lecture as a tree the user and Claude reshape over time (user, 7 Dec: "a slow visual representation of
my current understanding"). The user pokes nodes in the app (why?, example, split, unclear, or a note); the pokes
travel in the progress file; Claude answers by editing this file, bumping `version`, adding a `history` line, and
setting `v` on every node it adds or changes (and `answers` to the poke ids it settles). The app marks nodes newer
than the version the viewer last saw.

Node: id (stable; never reuse one for a different claim), parent ('' for an idea), kind idea | claim | note | why |
example | question | derive | check, title, text (claims cite slides inline as [[8]] or [[8, 9]]), basis notes | claude | key |
textbook | user, v, and optionally
  fig     {shots: [[beat, shot], ...]}  a shot of the lecture's reel (drawn live while the tour plays it)
          {mech: {id, step}}             a mechanisms.json step
          {mols: [{s: SMILES, cap}]}     molecules drawn by RDKit (stereo SMILES must carry `rel` to be checked)
  why     a why box id of the same reel (opens the box)
  learn   a mechanisms.json id (the learn page steps through it)
  drill   {lex: [lexicon ids], mech: mechanism id}  what "practice this" draws on
  issue   an issues.json id (the node shows it is parked)
  answers [poke ids]
  eq      a claim's key equation (TeX, display), shown under its title
  read    [{tex, says}]  "read it": what each part of the equation says (Sherin's symbolic forms, in words)
  fig     {plot: consec | lindemann | hbr | mm | lb | work | adiabat | vdw | carnot | gibbs, inhib?}  an interactive plot (app/src/plots.js)
  drill   {items: [item ids]}  practice items (CM2041 packs) behind "practice"
A derive node is a derivation ladder: given, target (TeX), steps [{goal, tex, why}] where goal is the subgoal label
(always shown, even when the step is faded) and why a key of the map's `principles`; `verify` names a check in
tools/derive/check_kinetics.py or check_thermo.py, run here, so the displayed algebra is never only hand-checked.
A check node is a one-question sensemaking check: q, options, answer (index), after (the explanation), strategy
units | special | limit | covary (dimensional, special-case, limiting-case and covariational analysis).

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
KINDS = {"idea", "claim", "note", "why", "example", "question", "derive", "check"}
PLOTS = {"consec", "lindemann", "hbr", "mm", "lb", "work", "adiabat", "vdw", "carnot", "gibbs", "orders"}
STRATEGIES = {"units", "special", "limit", "covary", "predict"}  # predict: organic, name the product or site before looking
BASES = {"notes", "claude", "key", "textbook", "user"}
CITE = re.compile(r"\[\[([0-9,\s]+)\]\]")


def _strings(x):
    if isinstance(x, str): yield x
    elif isinstance(x, dict): yield from (s for v in x.values() for s in _strings(v))
    elif isinstance(x, list): yield from (s for v in x for s in _strings(v))


def fail(m):
    sys.exit(f"build_map: {m}")


def main():
    lectures = {L["id"]: L for L in json.loads((APP / "lectures.json").read_text())["lectures"]}
    reels = {r["id"]: r for r in json.loads((APP / "reels.json").read_text())["reels"]}
    whys = json.loads((APP / "whys.json").read_text())["whys"]
    mechs = {m["id"] for m in json.loads((ROOT / "modules" / "CM2031" / "mechanisms.json").read_text())}
    lexL = json.loads((ROOT / "modules" / "CM2031" / "lexicon.json").read_text())
    lex = {e["id"] for e in lexL}
    lexr = {e["id"] for e in json.loads((APP / "cm2031.json").read_text())["lexicon"] if e.get("r")}  # drawable in <x-scheme>
    issues = {i["id"] for i in json.loads((ROOT / "modules" / "CM2031" / "issues.json").read_text())}
    items = set()
    for f in ("cm2041.json", "cm2041-pastpapers.json", "cm2041-notes.json", "cm2031.json", "cm2031-pastpapers.json"):
        if (APP / f).exists():
            d = json.loads((APP / f).read_text())
            items |= {i["id"] for i in d.get("items", [])} | {i["id"] for c in d.get("chunks", []) for i in c.get("items", [])}
    checks = None
    out = {}
    for p in sorted(ROOT.glob("modules/*/lectures/*.map.json")):
        M = json.loads(p.read_text())
        # A control character in a string is almost always a TeX command eaten by a Python escape (\text → tab + "ext").
        bad = [s for s in _strings(M) if re.search(r"[\x00-\x09\x0b-\x1f]", s)]
        if bad: fail(f"{p.name}: control character in {bad[0][:60]!r} (a TeX backslash lost to an escape?)")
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
            if re.search(r"\b(TODO|NOTE|CAUTION|FIXME)\b", " ".join(str(n.get(k, "")) for k in ("text", "title", "q", "after"))): fail(f"{w}: author note in the text")
            body = " ".join(str(n.get(k, "")) for k in ("text", "q", "after"))
            for e in re.findall(r'<x-scheme e="([^"]+)"', body):
                if e not in lexr: fail(f"{w}: <x-scheme> names {e}, not a lexicon entry with a reaction")
            for m in re.findall(r'<x-mech m="([^"]+)"', body):
                if m not in mechs: fail(f"{w}: <x-mech> names {m}, not a mechanism")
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
            for it in d.get("items", []):
                if it not in items: fail(f"{w}: no practice item {it}")
            if "plot" in f and f["plot"] not in PLOTS: fail(f"{w}: no plot {f['plot']}")
            for r in n.get("read", []):
                if not r.get("tex") or not r.get("says"): fail(f"{w}: a read entry needs tex and says")
            if n["kind"] == "derive":
                P = M.get("principles", {})
                if not n.get("steps") or not n.get("target"): fail(f"{w}: a derivation needs steps and a target")
                for k, st in enumerate(n["steps"]):
                    if not st.get("goal") or not st.get("tex"): fail(f"{w} step {k + 1}: needs a goal (subgoal label) and tex")
                    if st.get("why") not in P: fail(f"{w} step {k + 1}: why {st.get('why')} is not in the map's principles")
                if not n.get("verify"): fail(f"{w}: a derivation needs `verify` (a sympy check)")
                if checks is None:
                    sys.path.insert(0, str(ROOT / "tools" / "derive"))
                    from check_kinetics import CHECKS as kin
                    from check_thermo import CHECKS as thermo
                    checks = {**kin, **thermo}
                if n["verify"] not in checks: fail(f"{w}: no check {n['verify']}")
                bad = [c for c, ok in checks[n["verify"]]() if not ok]
                if bad: fail(f"{w}: sympy says these do not hold: {bad}")
            if n["kind"] == "check":
                if not n.get("q") or len(n.get("options", [])) < 2 or not 0 <= n.get("answer", -1) < len(n["options"]): fail(f"{w}: a check needs q, options and a valid answer")
                if n.get("strategy") not in STRATEGIES: fail(f"{w}: strategy {n.get('strategy')}")
                if not n.get("after"): fail(f"{w}: a check needs `after` (the explanation)")
                for g in CITE.findall(n["after"]):
                    for x in g.split(","):
                        if not 1 <= int(x) <= L["pages"]: fail(f"{w}: cites slide {x}; the PDF has {L['pages']}")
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
