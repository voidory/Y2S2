"""Render a lecture reel: a ~2-minute vertical MP4 that glimpses a lecture, built from its reel script.

modules/<code>/lectures/<id>.reel.json holds the beats (kicker, spoken lines, shots: a zoom on a slide page with
optional highlights, a mechanism step from mechanisms.json, or the closing drills card). This script:
  1. speaks each line with Piper (neural TTS, offline) and times the beats from the audio;
  2. renders the cited slide pages from the PDF on origin/Sources (pdftoppm);
  3. draws every frame with tools/reel/reel.html in headless Chromium (tools/reel/capture.cjs) and encodes with ffmpeg.
The MP4 holds slide images, so it is written outside the repo (default: the scratch dir given) and never committed.

Usage: python3 tools/reel/make_reel.py <reel.json> <out_dir> --voice <piper .onnx> [--fps 30] [--preview]
--preview renders one PNG per beat instead of the video.
"""
import argparse, json, pathlib, re, subprocess, sys, wave

ROOT = pathlib.Path(__file__).resolve().parents[2]
GAP_LINE, GAP_BEAT, LEAD, TAIL = 0.3, 0.65, 0.6, 1.2
DRILLS = {  # closing card: lexicon names of the drills the beats point at
    "ito-t5": ["The hydride ladder (reagent table)", "DIBAL and Weinreb amides", "Small vs bulky hydrides", "Birch: EDG and EWG", "Lindlar vs Na/NH₃"],
}


def speak(text, voice, out):
    subprocess.run([sys.executable, "-m", "piper", "-m", voice, "-f", str(out)], input=text.encode(), check=True, capture_output=True)
    with wave.open(str(out)) as w:
        return w.getnframes() / w.getframerate(), w.getparams()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("reel"); ap.add_argument("out"); ap.add_argument("--voice", required=True)
    ap.add_argument("--fps", type=int, default=30); ap.add_argument("--preview", action="store_true")
    a = ap.parse_args()
    out = pathlib.Path(a.out); (out / "wav").mkdir(parents=True, exist_ok=True); (out / "pages").mkdir(exist_ok=True)
    reel = json.loads(pathlib.Path(a.reel).read_text())
    lec = next(L for L in json.loads((ROOT / "app/content/lectures.json").read_text())["lectures"] if L["id"] == reel["lecture"])
    pack = json.loads((ROOT / "app/content/cm2031.json").read_text())
    mechs = {m["id"]: m for e in pack["lexicon"] for m in e.get("mech", [])}
    src = {m["id"]: m.get("source", "") for m in json.loads((ROOT / "modules/CM2031/mechanisms.json").read_text())}

    # 1. voice and timeline
    t, beats, clips, params = LEAD, [], [], None
    for bi, b in enumerate(reel["beats"]):
        start, lines = t, []
        for li, ln in enumerate(b["lines"]):
            say, show = (ln, ln) if isinstance(ln, str) else ln
            f = out / "wav" / f"{bi:02d}-{li}.wav"
            d, params = speak(say, a.voice, f)
            lines.append({"show": show, "start": round(t, 3), "end": round(t + d, 3)})
            clips.append((t, f)); t += d + GAP_LINE
        end = t - GAP_LINE + GAP_BEAT
        shots = b["shots"]
        # shot i runs with line i when the counts match; otherwise the beat is split evenly
        for i, s in enumerate(shots):
            if len(shots) == len(lines):
                s["start"] = lines[i]["start"] - (0.15 if i else 0.0) if i else start
                s["end"] = lines[i + 1]["start"] - 0.15 if i + 1 < len(lines) else end
            else:
                s["start"] = start + (end - start) * i / len(shots); s["end"] = start + (end - start) * (i + 1) / len(shots)
            for k in ("page", "mech"):
                if k == "page" and s.get("page") and not 1 <= s["page"] <= lec["pages"]:
                    sys.exit(f"beat {bi}: page {s['page']} out of range")
                if k == "mech" and s.get("mech") and s["mech"] not in mechs:
                    sys.exit(f"beat {bi}: no mechanism {s['mech']}")
        beats.append({"kicker": b["kicker"], "flag": b.get("flag"), "start": round(start, 3), "end": round(end, 3), "lines": lines, "shots": shots})
        t = end
    total = t + TAIL - GAP_BEAT
    beats[0]["start"] = 0.0; beats[0]["shots"][0]["start"] = 0.0  # the picture is up before the voice starts

    # one audio track: each clip placed at its start time
    rate, width, ch = params.framerate, params.sampwidth, params.nchannels
    buf = bytearray(int(total * rate) * width * ch)
    for at, f in clips:
        with wave.open(str(f)) as w:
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
        "drills": DRILLS.get(reel["lecture"], []),
        "beats": beats, "pages": pages, "duration": total,
        "mechs": {i: {"title": mechs[i]["title"], "source": src.get(i, "").split(" (")[0], "steps": [{"svg": s["svg"], "label": strip(s.get("label", ""))} for s in mechs[i]["steps"]]} for i in used},
    }
    (out / "reel.data.json").write_text(json.dumps(R, ensure_ascii=False))

    # 3. frames → MP4
    mode = "preview" if a.preview else "video"
    subprocess.run(["node", str(ROOT / "tools/reel/capture.cjs"), str(out), str(a.fps), mode], check=True)
    print(f"{mode}: {total:.1f} s, {len(beats)} beats → {out}")


if __name__ == "__main__":
    main()
