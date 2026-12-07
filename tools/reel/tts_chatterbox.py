"""Speak reel passages with Chatterbox (Resemble AI, MIT) and time every word by forced alignment.

Chatterbox gives no word timings, so each passage is aligned to its own text with torchaudio's MMS_FA aligner
(wav2vec2, CTC forced alignment). Same interface and output as tts_kokoro.py:
  <venv>/bin/python tools/reel/tts_chatterbox.py <jobs.json> <turbo|standard>
jobs.json: [{"text": ..., "wav": path}] → writes each wav (24 kHz) and prints [{"dur": s, "tokens": [[word, start, end]]}].
--reuse: align wavs that already exist instead of speaking them again.
Venv (Python 3.12): uv pip install chatterbox-tts (torch from the CPU index). On CPU, turbo runs at about 2.4× real time.
"""
import json, pathlib, re, sys, warnings
warnings.filterwarnings("ignore")
OUT, sys.stdout = sys.stdout, sys.stderr  # the libraries print to stdout; only the result goes there
import torch, torchaudio
import perth
if perth.PerthImplicitWatermarker is None:  # the neural watermarker failed to import; it only marks the audio
    perth.PerthImplicitWatermarker = perth.DummyWatermarker

jobs, kind = json.load(open(sys.argv[1])), sys.argv[2]
if kind == "turbo":
    from chatterbox.tts_turbo import ChatterboxTurboTTS as M
else:
    from chatterbox.tts import ChatterboxTTS as M
model = M.from_pretrained(device="cpu")
bundle = torchaudio.pipelines.MMS_FA
aligner, tok = bundle.get_model(with_star=False), bundle.get_tokenizer()
NUM = {"0": "zero", "1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "6": "six", "7": "seven", "8": "eight", "9": "nine"}

out = []
for j in jobs:
    if "--reuse" in sys.argv and pathlib.Path(j["wav"]).exists():
        wav, sr = torchaudio.load(j["wav"])
        wav = torchaudio.functional.resample(wav, sr, model.sr) if sr != model.sr else wav
    else:
        torch.manual_seed(0)
        wav = model.generate(j["text"]) if kind == "turbo" else model.generate(j["text"], exaggeration=0.6, cfg_weight=0.4)
        torchaudio.save(j["wav"], wav, model.sr)
    dur = wav.shape[-1] / model.sr
    # align: the passage's words, letters only (digits spelled), against the audio at the aligner's 16 kHz
    words = j["text"].split()
    norm = [re.sub(r"[^a-z']", "", re.sub(r"\d", lambda m: NUM[m[0]], w.lower())) for w in words]
    keep = [i for i, w in enumerate(norm) if w]
    a16 = torchaudio.functional.resample(wav, model.sr, bundle.sample_rate)
    with torch.inference_mode():
        em, _ = aligner(a16)
        target = torch.tensor([sum(tok([norm[i] for i in keep]), [])], dtype=torch.int32)
        labels, scores = torchaudio.functional.forced_align(em, target)
        spans = torchaudio.functional.merge_tokens(labels[0], scores[0].exp())
    # spans are per character; regroup by word
    ratio = a16.shape[-1] / em.shape[1] / bundle.sample_rate
    toks, k = [], 0
    for i in keep:
        n = len(norm[i]); sp = spans[k:k + n]; k += n
        toks.append([words[i], round(sp[0].start * ratio, 3), round(sp[-1].end * ratio, 3)])
    out.append({"dur": round(dur, 3), "tokens": toks})
OUT.write(json.dumps(out) + "\n")
