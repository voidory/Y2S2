"""Check the lecture summaries and write app/content/lectures.json.

A lecture summary (modules/<code>/lectures/<id>.json) is Claude's summary of one lecture PDF on the Sources branch,
organised by idea, not slide order (user, 7 Dec). Each section opens with a `gist` (Claude's framing); each point is a
short paragraph whose claims cite the slides they rest on as [[8]] or [[15, 16]]. The app turns a citation into a
button that opens that slide, rendered in the browser by pdf.js from the PDF itself, so no slide image is committed.

Checks, each fatal:
- the source PDF exists on origin/Sources and has the stated page count (pdfinfo);
- every point cites at least one slide (a lecture with a map may have no sections; the map's citations count), every citation is in range, and every slide is cited somewhere or listed in
  `skip` with a reason (so nothing in the lecture is silently left out);
- `mech` and `also` name mechanisms in modules/CM2031/mechanisms.json; `why` names a why box of the same lecture
  (<id>.why.json); drill links name real lexicon entries and mechanisms; an issue names one in issues.json;
- no author notes (NOTE/TODO/CAUTION) in anything the student reads.
Writes each point's `slides` (the union of its citations) for the app.
Usage: python3 tools/build_lectures.py
"""
import json, pathlib, re, subprocess, sys, tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
REPO = "voidory/Y2S2"
OUT = ROOT / "app" / "content" / "lectures.json"
CITE = re.compile(r"\[\[([0-9,\s]+)\]\]")


def pdf_pages(name):
    data = subprocess.run(["git", "show", f"origin/Sources:{name}"], cwd=ROOT, capture_output=True).stdout
    if not data:
        sys.exit(f"build_lectures: {name} is not on origin/Sources (git fetch origin Sources)")
    with tempfile.NamedTemporaryFile(suffix=".pdf") as f:
        f.write(data); f.flush()
        info = subprocess.run(["pdfinfo", f.name], capture_output=True, text=True).stdout
    return int(re.search(r"^Pages:\s+(\d+)", info, re.M).group(1)), len(data)


def main():
    mechs = {m["id"]: m for m in json.loads((ROOT / "modules/CM2031/mechanisms.json").read_text())}
    lex_ids = set()
    for p in (ROOT / "modules/CM2031/lexicon").glob("*.json"):
        d = json.loads(p.read_text())
        lex_ids |= {e["id"] for e in (d if isinstance(d, list) else d.get("entries", []))}
    issues = json.loads((ROOT / "modules/CM2031/issues.json").read_text())
    issue_ids = {i["id"] for i in (issues if isinstance(issues, list) else issues["issues"])}
    errs, lectures = [], []
    for path in sorted(ROOT.glob("modules/*/lectures/*.json")):
        if path.name.endswith((".reel.json", ".why.json", ".map.json")):
            continue
        L = json.loads(path.read_text())
        where = path.relative_to(ROOT)
        pages, size = pdf_pages(L["source"])
        if pages != L["pages"]:
            errs.append(f"{where}: {L['source']} has {pages} pages, not {L['pages']}")
        L["url"] = f"https://raw.githubusercontent.com/{REPO}/Sources/{L['source']}"
        L["view"] = f"https://github.com/{REPO}/blob/Sources/{L['source']}"
        L["bytes"] = size
        whys = set()
        wf = path.with_name(f"{L['id']}.why.json")
        if wf.exists():
            whys = {w["id"] for w in json.loads(wf.read_text())["why"]}
        cited, seen = set(), set()
        skip = {int(k) for k in L.get("skip", {})}
        # A lecture with a map (<id>.map.json) may be outline-only (sections: []): the map's citations count as cited.
        mf = path.with_name(f"{L['id']}.map.json")
        if mf.exists():
            for n in json.loads(mf.read_text())["nodes"]:
                for c in CITE.findall(" ".join(str(n.get(k, "")) for k in ("text", "after"))):
                    cited |= {int(x) for x in re.split(r"[,\s]+", c.strip()) if x}
        elif not L["sections"]:
            errs.append(f"{where}: no sections and no map")
        for s in L["sections"]:
            if not s.get("gist"):
                errs.append(f"{where} {s['id']}: no gist")
            for pt in s["points"]:
                at = f"{where} {pt['id']}"
                if pt["id"] in seen:
                    errs.append(f"{at}: duplicate id")
                seen.add(pt["id"])
                sl = sorted({int(n) for c in CITE.findall(pt["text"]) for n in re.split(r"[,\s]+", c.strip()) if n})
                if not sl:
                    errs.append(f"{at}: cites no slide")
                bad = [n for n in sl if not 1 <= n <= pages]
                if bad:
                    errs.append(f"{at}: cites {bad}, outside 1..{pages}")
                pt["slides"] = sl
                cited |= set(sl)
                for m in [pt.get("mech"), *pt.get("also", [])]:
                    if m and m not in mechs:
                        errs.append(f"{at}: no mechanism {m}")
                if pt.get("why") and pt["why"] not in whys:
                    errs.append(f"{at}: no why box {pt['why']} in {wf.name}")
                d = pt.get("drill", {})
                for e in d.get("lex", []):
                    if e not in lex_ids:
                        errs.append(f"{at}: no lexicon entry {e}")
                if d.get("mech") and d["mech"] not in mechs:
                    errs.append(f"{at}: no mechanism {d['mech']}")
                if pt.get("issue") and pt["issue"] not in issue_ids:
                    errs.append(f"{at}: no issue {pt['issue']}")
                if pt["basis"] not in ("notes", "claude"):
                    errs.append(f"{at}: basis {pt['basis']}")
                text = " ".join([pt["title"], pt["text"], pt.get("claude", "")])
                if re.search(r"\b(NOTE|TODO|CAUTION)\b", text):
                    errs.append(f"{at}: author note in student-facing text")
            if re.search(r"\b(NOTE|TODO|CAUTION)\b", s["gist"] + s["title"]):
                errs.append(f"{where} {s['id']}: author note in student-facing text")
        missing = sorted(set(range(1, pages + 1)) - cited - skip)
        if missing:
            errs.append(f"{where}: slides {missing} are neither cited nor in skip (with a reason)")
        L["uncited"] = {k: v for k, v in L.get("skip", {}).items() if int(k) not in cited}
        lectures.append(L)
    if errs:
        sys.exit("build_lectures: failed\n  " + "\n  ".join(errs))
    # Course order within a module (`order`: the topic's place in the semester; thermo before kinetics in CM2041).
    lectures.sort(key=lambda L: (L["module"], L.get("order", 99), L["id"]))
    OUT.write_text(json.dumps({"format": 1, "lectures": lectures}, ensure_ascii=False, indent=1) + "\n")
    n = sum(len(s["points"]) for L in lectures for s in L["sections"])
    print(f"wrote {OUT.relative_to(ROOT)}: {len(lectures)} lecture(s), {n} points")


if __name__ == "__main__":
    main()
