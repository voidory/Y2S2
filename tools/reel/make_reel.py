"""Render a lecture reel: a ~2-minute vertical MP4 that glimpses a lecture, built from its reel script.

modules/<code>/lectures/<id>.reel.json holds the beats (kicker, spoken lines, shots: a zoom on a slide page with
optional highlights, a mechanism step from mechanisms.json, or the closing drills card). This script:
  1. speaks each line with Kokoro-82M (tools/reel/tts_kokoro.py, run in its own Python 3.12 venv) and times the
     beats, and every caption word, from the audio;
  2. renders the cited slide pages from the PDF on origin/Sources (pdftoppm);
  3. draws every frame with tools/reel/reel.html in headless Chromium (tools/reel/capture.cjs) and encodes with ffmpeg.
The MP4 holds slide images, so it is written outside the repo (default: the scratch dir given) and never committed.

Usage: python3 tools/reel/make_reel.py <reel.json> <out_dir> --py <kokoro venv python> [--voice bf_emma] [--fps 30] [--preview]
--preview renders one PNG per shot instead of the video. --app writes the reel for the app's player instead
(app/content/reels/<lecture>.mp3, the narration only (MP3 plays in every browser, Chromium builds too), and its timeline in app/content/reels.json; no frames, so no
slide image is committed: the app draws the slides from the PDF itself).

"stops" in the reel script are the app's prediction stops: before beat `before`, the player pauses and asks `q`
(Claude's question; `answer` indexes `options`; `why` and `slides` cite the slide that settles it; `lex` = drills).

Lines: plain text is both shown and spoken; {shown|spoken} shows one thing and says another, e.g.
"{LiAlH₄|Lithium aluminium hydride} reduces everything." A shot may carry "at": a word in its beat; it then starts
when that word is spoken (otherwise shot i runs with line i, or the beat is split evenly).
PRON fixes words Kokoro says wrongly, with misaki's [word](/IPA/) syntax.
"""
import argparse, json, pathlib, re, subprocess, sys, wave

ROOT = pathlib.Path(__file__).resolve().parents[2]
GAP_LINE, GAP_BEAT, LEAD, TAIL = 0.3, 0.65, 0.6, 1.2
DRILLS = {  # closing card: lexicon names of the drills the beats point at
    "ito-t5": ["The hydride ladder (reagent table)", "DIBAL and Weinreb amides", "Small vs bulky hydrides", "Birch: EDG and EWG", "Lindlar vs Na/NH₃"],
}


PRON = {"DIBAL": "[DIBAL](/dˈIbæl/)"}  # otherwise spelled out letter by letter
key = lambda s: re.sub(r"[^0-9a-z]", "", s.lower())


def units(line):
    """A line as display units [shown, spoken]: one per word, one per {shown|spoken} group."""
    if not isinstance(line, str):  # legacy [spoken, shown]: the whole line is one alias
        line = "{" + line[1] + "|" + line[0] + "}"
    out = []
    for m in re.finditer(r"\{([^|}]*)\|([^}]*)\}(\S*)|\S+", line):
        out.append([m[1] + m[3], m[2] + m[3]] if m[1] is not None else [m[0], m[0]])
    return out


def spoken(us):
    return " ".join(re.sub(r"\b(" + "|".join(PRON) + r")\b", lambda m: PRON[m[1]], sp) for _, sp in us)


def align(us, toks, dur):
    """Word times for each unit: consume TTS tokens until their letters cover the unit's spoken letters."""
    toks = [(key(x), a, b) for x, a, b in toks if key(x)]
    i, out = 0, []
    for shown, sp in us:
        need, got, s, e = key(sp), "", None, None
        while i < len(toks) and len(got) < len(need):
            k, a, b = toks[i]
            if not need.startswith(got + k):
                break
            got += k; s = a if s is None else s; e = b; i += 1
        if got != need:
            print(f"  ! no timing for '{sp}' (tokens: {[x[0] for x in toks[i:i + 3]]})", file=sys.stderr)
        out.append({"t": shown, "s": s, "e": e})
    # a unit the tokens did not cover takes the gap between its neighbours
    for j, w in enumerate(out):
        if w["s"] is None:
            w["s"] = next((x["e"] for x in reversed(out[:j]) if x["e"] is not None), 0.0)
            w["e"] = next((x["s"] for x in out[j + 1:] if x["s"] is not None), dur)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("reel"); ap.add_argument("out"); ap.add_argument("--py", required=True, help="python of the Kokoro venv")
    ap.add_argument("--voice", default="bf_emma")
    ap.add_argument("--fps", type=int, default=30); ap.add_argument("--preview", action="store_true")
    ap.add_argument("--app", action="store_true")
    a = ap.parse_args()
    out = pathlib.Path(a.out); (out / "wav").mkdir(parents=True, exist_ok=True); (out / "pages").mkdir(exist_ok=True)
    reel = json.loads(pathlib.Path(a.reel).read_text())
    lec = next(L for L in json.loads((ROOT / "app/content/lectures.json").read_text())["lectures"] if L["id"] == reel["lecture"])
    pack = json.loads((ROOT / "app/content/cm2031.json").read_text())
    mechs = {m["id"]: m for e in pack["lexicon"] for m in e.get("mech", [])}
    src = {m["id"]: m.get("source", "") for m in json.loads((ROOT / "modules/CM2031/mechanisms.json").read_text())}

    # 1. voice: every line in one Kokoro run (loading the model is the slow part)
    jobs, US = [], []
    for bi, b in enumerate(reel["beats"]):
        for li, ln in enumerate(b["lines"]):
            us = units(ln); US.append(us)
            jobs.append({"text": spoken(us), "wav": str((out / "wav" / f"{bi:02d}-{li}.wav").resolve())})
    (out / "jobs.json").write_text(json.dumps(jobs, ensure_ascii=False))
    said = json.loads(subprocess.run([a.py, str(ROOT / "tools/reel/tts_kokoro.py"), str(out / "jobs.json"), a.voice],
                                     capture_output=True, check=True, text=True).stdout)

    # timeline
    t, beats, clips, n = LEAD, [], [], 0
    for bi, b in enumerate(reel["beats"]):
        start, lines = t, []
        for li in range(len(b["lines"])):
            d, words = said[n]["dur"], align(US[n], said[n]["tokens"], said[n]["dur"])
            lines.append({"start": round(t, 3), "end": round(t + d, 3),
                          "words": [{"t": w["t"], "s": round(t + w["s"], 3), "e": round(t + w["e"], 3)} for w in words]})
            clips.append((t, jobs[n]["wav"])); t += d + GAP_LINE; n += 1
        end = t - GAP_LINE + GAP_BEAT
        shots, words = b["shots"], [w for L in lines for w in L["words"]]
        for i, s in enumerate(shots):
            if len(shots) == len(lines):
                s["start"] = lines[i]["start"] - 0.15 if i else start
                s["end"] = lines[i + 1]["start"] - 0.15 if i + 1 < len(lines) else end
            else:
                s["start"] = start + (end - start) * i / len(shots); s["end"] = start + (end - start) * (i + 1) / len(shots)
            if s.get("page") and not 1 <= s["page"] <= lec["pages"]:
                sys.exit(f"beat {bi}: page {s['page']} out of range")
            if s.get("mech") and s["mech"] not in mechs:
                sys.exit(f"beat {bi}: no mechanism {s['mech']}")
        # word cues: a shot with "at" starts as its word is said; each shot then ends where the next starts
        if any("at" in s for s in shots):
            for i, s in enumerate(shots):
                if "at" in s:
                    after = shots[i - 1]["start"] if i else start
                    w = next((w for w in words if w["s"] >= after and key(s["at"]) in key(w["t"])), None)
                    if not w:
                        sys.exit(f"beat {bi}: cue word '{s['at']}' not found after the previous shot")
                    s["start"] = max(round(w["s"] - 0.1, 3), after + 0.5) if i else start
            for i, s in enumerate(shots):
                s["end"] = shots[i + 1]["start"] if i + 1 < len(shots) else end
        beats.append({"kicker": b["kicker"], "flag": b.get("flag"), "start": round(start, 3), "end": round(end, 3), "lines": lines, "shots": shots})
        t = end
    total = t + TAIL - GAP_BEAT
    beats[0]["start"] = 0.0; beats[0]["shots"][0]["start"] = 0.0  # the picture is up before the voice starts

    # one audio track: each clip placed at its start time
    with wave.open(clips[0][1]) as w:
        rate, width, ch = w.getframerate(), w.getsampwidth(), w.getnchannels()
    buf = bytearray(int(total * rate) * width * ch)
    for at, f in clips:
        with wave.open(f) as w:
            data = w.readframes(w.getnframes())
        o = int(at * rate) * width * ch
        buf[o:o + len(data)] = data
    with wave.open(str(out / "voice.wav"), "wb") as w:
        w.setnchannels(ch); w.setsampwidth(width); w.setframerate(rate); w.writeframes(bytes(buf))

    # 2. slide pages
    pdf = out / "src.pdf"
    pdf.write_bytes(subprocess.run(["git", "show", f"origin/Sources:{lec['source']}"], cwd=ROOT, capture_output=True, check=True).stdout)
    pages = {}
    for p in sorted({s["page"] for b in beats for s in b["shots"] if s.get("page")}):
        png = out / "pages" / f"p{p:02d}.png"
        if not png.exists():
            subprocess.run(["pdftoppm", "-r", "200", "-png", "-singlefile", "-f", str(p), "-l", str(p), str(pdf), str(png.with_suffix(""))], check=True)
        data = png.read_bytes()
        pages[p] = {"src": png.resolve().as_uri(), "w": int.from_bytes(data[16:20], "big"), "h": int.from_bytes(data[20:24], "big")}

    used = {s["mech"] for b in beats for s in b["shots"] if s.get("mech")}
    strip = lambda s: re.sub(r"<[^>]+>", "", s)
    R = {
        "header": f"{lec['module']} · {lec['lecturer']} · {reel['title']}",
        "footer": f"Narration by Claude from {lec['lecturer']}'s slides ({lec['source']}). Check each page in the app.",
        "lectureName": f"{lec['lecturer']}: {lec['title']}",
        "drills": DRILLS.get(reel["lecture"], []), "slides": reel.get("slides", "slides"),
        "beats": beats, "pages": pages, "duration": total,
        "mechs": {i: {"title": mechs[i]["title"], "source": src.get(i, "").split(" (")[0], "steps": [{"svg": s["svg"], "label": strip(s.get("label", ""))} for s in mechs[i]["steps"]]} for i in used},
    }
    (out / "reel.data.json").write_text(json.dumps(R, ensure_ascii=False))

    if a.app:
        write_app(reel, R, out)
        return

    # 3. frames → MP4
    mode = "preview" if a.preview else "video"
    subprocess.run(["node", str(ROOT / "tools/reel/capture.cjs"), str(out), str(a.fps), mode], check=True)
    print(f"{mode}: {total:.1f} s, {len(beats)} beats → {out}")


def write_app(reel, R, out):
    """The player's copy: narration as MP3, the timeline, page aspect ratios (the app renders the pages itself)."""
    lex = {e["id"] for e in json.loads((ROOT / "app/content/cm2031.json").read_text())["lexicon"]}
    parked = {x for i in json.loads((ROOT / "modules/CM2031/issues.json").read_text()) if i.get("park", True)
              for x in (i.get("lex") or []) + (i.get("items") or []) if isinstance(x, str)}
    for st in reel.get("stops", []):
        where = f"stop {st.get('id')}"
        if not 0 < st["before"] < len(R["beats"]): sys.exit(f"{where}: no beat {st['before']}")
        if not 0 <= st["answer"] < len(st["options"]): sys.exit(f"{where}: answer out of range")
        for e in st.get("lex", []):
            if e not in lex: sys.exit(f"{where}: no lexicon entry {e}")
            if e in parked: sys.exit(f"{where}: {e} is parked by an open issue (resolve page); ask nothing about it")
    rid = reel["lecture"]
    dst = ROOT / "app/content/reels"; dst.mkdir(exist_ok=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(out / "voice.wav"), "-ac", "1", "-c:a", "libmp3lame", "-b:a", "48k",
                    str(dst / f"{rid}.mp3")], check=True)
    A = {k: R[k] for k in ("header", "footer", "lectureName", "drills", "slides", "beats", "duration", "mechs")}
    A.update(id=rid, lecture=rid, title=reel["title"], audio=f"reels/{rid}.mp3", stops=reel.get("stops", []),
             pages={p: {"aspect": round(v["h"] / v["w"], 5)} for p, v in R["pages"].items()})
    for b in A["beats"]:
        for sh in b["shots"]:
            sh["start"], sh["end"] = round(sh["start"], 3), round(sh["end"], 3)
    f = ROOT / "app/content/reels.json"
    allr = json.loads(f.read_text())["reels"] if f.exists() else []
    allr = [x for x in allr if x["id"] != rid] + [A]
    f.write_text(json.dumps({"reels": allr}, ensure_ascii=False, indent=1) + "\n")
    print(f"app: {f.relative_to(ROOT)} and app/content/reels/{rid}.mp3 ({(dst / f'{rid}.mp3').stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
