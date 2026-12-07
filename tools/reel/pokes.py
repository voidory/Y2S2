#!/usr/bin/env python3
"""List the open pokes in a progress file against the current maps: `python3 tools/reel/pokes.py progress.json`.

For each open poke: the node it is on (title, kind, text), what the viewer asked, and the viewer's shaky/solid
marks. A poke is answered when some node of its map lists the poke id in `answers` (build_map.py, docstring).
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
P = json.loads(Path(sys.argv[1]).read_text())
prefs = P.get("prefs", {})
maps = {}
for f in sorted(ROOT.glob("modules/*/lectures/*.map.json")):
    M = json.loads(f.read_text())
    maps[M["lecture"]] = M
answered = {pid for M in maps.values() for n in M["nodes"] for pid in n.get("answers", [])}
by = {}
for pid, p in sorted(prefs.get("mapPokes", {}).items(), key=lambda x: x[1].get("at", "")):
    if pid not in answered: by.setdefault(p["lecture"], []).append((pid, p))
for lid, rows in by.items():
    M = maps.get(lid)
    nodes = {n["id"]: n for n in M["nodes"]} if M else {}
    print(f"== {lid}: map v{M['version'] if M else '?'}, {len(rows)} open poke(s)")
    for pid, p in rows:
        n = nodes.get(p["node"])
        print(f"- [{pid}] {p['kind']}{': ' + p['text'] if p.get('text') else ''}  (left on v{p.get('v')}, {p.get('at', '')[:10]})")
        print(f"    on {p['node']} ({n['kind'] if n else 'GONE'}): {n['title'] if n else 'node no longer in the map'}")
        if n and n.get("text"): print(f"    text: {n['text'][:220]}")
conf = prefs.get("mapConf", {})
if conf:
    print("== grasp marks")
    for k, v in sorted(conf.items()): print(f"  {v:6} {k}")
if not by and not conf: print("No open pokes and no grasp marks.")
