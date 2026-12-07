"""Speak reel lines with Kokoro-82M (Apache-2.0) and return word timings.

Runs in its own Python (3.12; Kokoro's spaCy dependency has no 3.13 wheels):
  uv venv -p 3.12 <venv> && uv pip install -p <venv> torch kokoro soundfile pip   (torch from the CPU index)
  <venv>/bin/python -m spacy download en_core_web_sm
make_reel.py calls it as: <venv>/bin/python tools/reel/tts_kokoro.py <jobs.json> <voice>
jobs.json: [{"text": ..., "wav": path}]. Writes each wav (24 kHz mono, 16-bit) and prints JSON:
[{"dur": seconds, "tokens": [[text, start, end], ...]}] with times from the start of that line.
"""
import json, sys, warnings
warnings.filterwarnings("ignore")
import numpy as np, soundfile as sf
from kokoro import KPipeline

jobs, voice = json.load(open(sys.argv[1])), sys.argv[2]
pipe = KPipeline(lang_code=voice[0], repo_id="hexgrad/Kokoro-82M")
out = []
for j in jobs:
    audio, toks, off = [], [], 0.0
    # Kokoro splits long text into chunks; each chunk's token times start at 0, so offset them by the audio so far.
    for r in pipe(j["text"], voice=voice, speed=j.get("speed", 1.0)):
        a = r.audio.numpy()
        for t in r.tokens or []:
            if t.start_ts is not None:
                toks.append([t.text, round(off + t.start_ts, 3), round(off + (t.end_ts or t.start_ts), 3)])
        audio.append(a); off += len(a) / 24000
    sf.write(j["wav"], np.concatenate(audio), 24000, subtype="PCM_16")
    out.append({"dur": round(off, 3), "tokens": toks})
print(json.dumps(out))
