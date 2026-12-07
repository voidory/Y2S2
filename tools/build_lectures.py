"""Check the lecture summaries and write app/content/lectures.json.

A lecture summary (modules/<code>/lectures/<id>.json) is Claude's point-by-point summary of one lecture PDF on the
Sources branch, in slide order. The app shows it beside the original slides (rendered in the browser by pdf.js from
the PDF itself, so no slide image is committed) and plays each point as narration synced to a visual.

Checks, each fatal:
- the source PDF exists on origin/Sources and has the stated page count (pdfinfo);
- every page cited is in range, sections run in slide order (a point's first page never goes back before the
  previous point's first page by more than a recap), and a slide visual's page is one of the point's pages;
- a mechanism visual names a mechanism in modules/CM2031/mechanisms.json, and its narration has one segment for the
  intro plus one per step (optionally one more for the end);
- a slide visual has one box per narration segment, each null (whole page) or [x, y, w, h] inside the page (fractions);
- drill links name real lexicon entries and mechanisms; an issue names one in issues.json;
- no author notes (NOTE/TODO) in anything the student reads.
Usage: python3 tools/build_lectures.py
"""
import json, pathlib, re, subprocess, sys, tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
REPO = "voidory/Y2S2"
OUT = ROOT / "app" / "content" / "lectures.json"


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
        L = json.loads(path.read_text())
        where = path.relative_to(ROOT)
        pages, size = pdf_pages(L["source"])
        if pages != L["pages"]:
            errs.append(f"{where}: {L['source']} has {pages} pages, not {L['pages']}")
        L["url"] = f"https://raw.githubusercontent.com/{REPO}/Sources/{L['source']}"
        L["view"] = f"https://github.com/{REPO}/blob/Sources/{L['source']}"
        L["bytes"] = size
        last, seen = 0, set()
        for s in L["sections"]:
            for pt in s["points"]:
                at = f"{where} {pt['id']}"
                if pt["id"] in seen:
                    errs.append(f"{at}: duplicate id")
                seen.add(pt["id"])
                sl = pt["slides"]
                if not sl or any(not (1 <= p <= pages) for p in sl):
                    errs.append(f"{at}: slides {sl} out of 1..{pages}")
                    continue
                if min(sl) < last - 2 and len(sl) == 1:
                    errs.append(f"{at}: p{min(sl)} goes back before the previous point (p{last}); points follow the slides")
                last = max(last, min(sl))
                say, v = pt["say"], pt["visual"]
                if v["kind"] == "mech":
                    M = mechs.get(v["mech"])
                    if not M:
                        errs.append(f"{at}: no mechanism {v['mech']}")
                    elif len(say) not in (len(M["steps"]) + 1, len(M["steps"]) + 2):
                        errs.append(f"{at}: {len(say)} narration segments for {v['mech']} ({len(M['steps'])} steps): want intro + one per step (+ end)")
                elif v["kind"] == "slide":
                    if v["page"] not in sl:
                        errs.append(f"{at}: visual on p{v['page']}, not among its slides {sl}")
                    if len(v["boxes"]) != len(say):
                        errs.append(f"{at}: {len(v['boxes'])} boxes for {len(say)} narration segments")
                    for b in v["boxes"]:
                        if b is not None and not (len(b) == 4 and all(0 <= x <= 1 for x in b) and b[0] + b[2] <= 1.001 and b[1] + b[3] <= 1.001):
                            errs.append(f"{at}: box {b} is not inside the page")
                else:
                    errs.append(f"{at}: unknown visual {v['kind']}")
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
                text = " ".join([pt["title"], pt["text"], *say, pt.get("claude", "")])
                if re.search(r"\b(NOTE|TODO|CAUTION)\b", text):
                    errs.append(f"{at}: author note in student-facing text")
        lectures.append(L)
    if errs:
        sys.exit("build_lectures: failed\n  " + "\n  ".join(errs))
    OUT.write_text(json.dumps({"format": 1, "lectures": lectures}, ensure_ascii=False, indent=1) + "\n")
    n = sum(len(s["points"]) for L in lectures for s in L["sections"])
    print(f"wrote {OUT.relative_to(ROOT)}: {len(lectures)} lecture(s), {n} points")


if __name__ == "__main__":
    main()
