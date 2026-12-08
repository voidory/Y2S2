"""Build app/index.html: one self-contained file (CSS, JS and bundled content packs inlined).

It runs from file://, from GitHub Pages, or as a download, because nothing is fetched and no ES modules are used.
Usage: python3 tools/build_app.py
"""
import csv, json, re, pathlib, sys

APP = pathlib.Path(__file__).resolve().parent.parent / "app"
SRC = APP / "src"
ORDER = ["gen", "slips", "model", "store", "detect", "plan", "core", "session", "home", "stats", "log", "lexicon", "chunk", "resolve", "learn", "lecture", "reel", "plots", "derive", "outline", "embed", "more", "main"]
PACKS = ["cm2041.json", "cm2041-pastpapers.json", "cm2041-notes.json", "cm2031.json", "cm2031-pastpapers.json"]

EXPORTS = {}  # module -> names it exports, filled in ORDER so each import can be checked against what came before

def wrap(name, text):
    # Supported subset of ES modules: one name per `export` line, single-line named imports from ./x.js. Every
    # imported name is checked against the source module's exports, so a name the subset misses fails the build.
    exports = re.findall(r"^export\s+(?:async\s+)?(?:function|const|let|class)\s+([\w$]+)", text, re.M)
    EXPORTS[name] = set(exports)
    text = re.sub(r"^export\s+", "", text, flags=re.M)
    def imp(m):
        src, names = m.group(2), [x.strip() for x in m.group(1).split(",") if x.strip()]
        if src not in EXPORTS:
            sys.exit(f"build_app: {name}.js imports {src}.js, which is not built before it (check ORDER, or an import cycle)")
        missing = [x for x in names if x not in EXPORTS[src]]
        if missing:
            sys.exit(f"build_app: {name}.js imports {', '.join(missing)} from {src}.js, which does not export it")
        return f"const {{{m.group(1)}}} = __m.{src};"
    text = re.sub(r"^import\s*\{([^}]*)\}\s*from\s*'\./(\w+)\.js';", imp, text, flags=re.M)
    if re.search(r"^\s*import\s", text, re.M):
        sys.exit(f"build_app: {name}.js has an import the build cannot inline (only single-line named imports)")
    return f"__m.{name} = (() => {{\n{text}\nreturn {{ {', '.join(exports)} }};\n}})();\n"

ROOT = APP.parent
# Embedded views: the built single-file prototypes, shown in iframes and wired to the app by app/prototypes/bridge.js.
VIEWS = {"atlas": APP / "prototypes" / "round4" / "atlas.html", "forms": APP / "prototypes" / "round5" / "forms.html"}

# Scope: the assessments each chunk has appeared in, from the audits (never from the held-out blind audit).
# CM2031 chunks carry their audit skill. CM2041 chunks don't, so they go by area, and the audit shows that areas map
# cleanly: thermo appears in CA1 and finals, kinetics in CA2 and finals, interactions and surfaces in finals only.
CM2041_AREA = {"T": "thermo", "K": "kin", "S": ("int", "surf")}
# Lecturer statements that widen a CA beyond what past papers show (modules/<code>/notes.md):
# CM2031 CA2 AY25/26 covers Qiao's lectures 1-6 (his 2026 slides), which are chunks Q1-Q8.
STATED = {("CM2031", f"Q{i}"): {"CA2"} for i in range(1, 9)}
def add_scope(packs):
    seen = {}
    for code in ("CM2031", "CM2041"):
        for r in csv.DictReader((ROOT / "modules" / code / "audit.csv").open()):
            kind = r["paper"].split()[0]
            seen.setdefault((code, r["skill"]), set()).add(kind)
    order = ["CA1", "CA2", "final"]
    for pack in packs:
        for m in pack["modules"]:
            for c in m["chunks"]:
                if m["code"] == "CM2041":
                    pre = CM2041_AREA.get(c["id"][0], ())
                    pre = pre if isinstance(pre, tuple) else (pre,)
                    kinds = set().union(*[v for (code, sk), v in seen.items() if code == "CM2041" and sk.split(".")[0] in pre])
                else:
                    kinds = seen.get((m["code"], c.get("skill")), set())
                # The final examines the whole module, so every chunk is in it, audited there or not.
                kinds = kinds | {"final"} | STATED.get((m["code"], c["id"]), set())
                c["scope"] = [k for k in order if k in kinds]
    return packs

packs = add_scope([json.loads((APP / "content" / p).read_text()) for p in PACKS])
# Content lint (tools/content_lint.py): a prompt pointing at a figure it lacks, an answer too short for its marks,
# or an author note in student-facing text fails the build.
sys.path.insert(0, str(APP.parent / "tools"))
from content_lint import lint  # noqa: E402
if (found := lint(packs)):
    sys.exit("build_app: content lint failed\n  " + "\n  ".join(found))
calendar = json.loads((ROOT / "calendar.json").read_text())
# KaTeX (MIT, app/vendor/katex) typesets the maths. Its fonts are the pinned jsDelivr copies named in katex.min.css, embedded below.
katex_js = (APP / "vendor" / "katex" / "katex.min.js").read_text().replace("</script", "<\\/script")
katex_css = (APP / "vendor" / "katex" / "katex.min.css").read_text()
html = (SRC / "index.html").read_text()

# Fonts go inside the file too, so the app looks right offline: the Google Fonts stylesheets linked in src/index.html
# and KaTeX's fonts (named in katex.min.css) become data: URIs, with the same code as the prototypes
# (tools/inline_html.py keeps only the latin, latin-ext, greek and symbols blocks). This needs the network at build
# time; without it the links are kept, the app falls back to system fonts offline, and the build says so.
from inline_html import inline_css, read  # noqa: E402
missed = []
def embed_link(m):
    href = re.search(r'href="([^"]+)"', m.group(0)).group(1).replace("&amp;", "&")
    try:
        return "<style>\n" + inline_css(read(href, SRC).decode(), href, SRC) + "\n</style>"
    except Exception as e:  # offline, or the font host refused
        missed.append(f"{href[:60]}... ({e})")
        return m.group(0)
html = re.sub(r'<link[^>]+rel="stylesheet"[^>]*>', embed_link, html)
try:
    katex_css = inline_css(katex_css, "katex.min.css", APP / "vendor" / "katex")
except Exception as e:
    missed.append(f"KaTeX fonts ({e})")
if not missed:
    html = re.sub(r'<link[^>]+rel="preconnect"[^>]*>\s*', "", html)
# The views carry the same fonts as the app (each prototype inlines its own). Drop each @font-face block the app
# already has, and embed.js hands the app's @font-face rules into each view's frame: about 1.2 MB less.
app_faces = set(re.findall(r"@font-face\s*\{[^}]*\}", katex_css + html))
def slim(v):
    return re.sub(r"@font-face\s*\{[^}]*\}", lambda m: "" if m.group(0) in app_faces else m.group(0), v)
views = {k: slim(v.read_text()) for k, v in VIEWS.items() if v.exists()}
js = "(() => {\n'use strict';\n"
js += "window.__Y2S2_PACKS__ = " + json.dumps(packs, ensure_ascii=False).replace("</", "<\\/") + ";\n"
js += "window.__Y2S2_CALENDAR__ = " + json.dumps(calendar, ensure_ascii=False).replace("</", "<\\/") + ";\n"
lectures = json.loads((APP / "content" / "lectures.json").read_text())
# Lecture maps (tools/reel/build_map.py) ride on their lecture: the lecture page is then the outline (outline.js).
_maps = json.loads((APP / "content" / "maps.json").read_text())["maps"] if (APP / "content" / "maps.json").exists() else {}
for _L in lectures["lectures"]:
    if _L["id"] in _maps: _L["map"] = _maps[_L["id"]]
js += "window.__Y2S2_LECTURES__ = " + json.dumps(lectures, ensure_ascii=False).replace("</", "<\\/") + ";\n"
# Reels (tools/reel/make_reel.py --app): the timeline, with the narration inlined as a data URL so it plays offline.
import base64  # noqa: E402
reels = json.loads((APP / "content" / "reels.json").read_text()) if (APP / "content" / "reels.json").exists() else {"reels": []}
# Why boxes (tools/reel/build_why.py) ride along with their reel.
whys = json.loads((APP / "content" / "whys.json").read_text()) if (APP / "content" / "whys.json").exists() else {"chair": None, "whys": {}}
reels["whyChair"] = whys["chair"]
# Lecture maps (tools/reel/build_map.py): the reel's lecture as a tree the user pokes and Claude reshapes.
maps = json.loads((APP / "content" / "maps.json").read_text())["maps"] if (APP / "content" / "maps.json").exists() else {}
for r in reels["reels"]:
    r["why"] = whys["whys"].get(r["id"], [])
    if r["lecture"] in maps: r["map"] = maps[r["lecture"]]
    r["audioData"] = "data:audio/mpeg;base64," + base64.b64encode((APP / "content" / r["audio"]).read_bytes()).decode()
js += "window.__Y2S2_REELS__ = " + json.dumps(reels, ensure_ascii=False).replace("</", "<\\/") + ";\n"
js += "window.__Y2S2_VIEWS__ = " + json.dumps(views, ensure_ascii=False).replace("</", "<\\/") + ";\n"
js += "const __m = {};\n" + "".join(wrap(n, (SRC / f"{n}.js").read_text()) for n in ORDER) + "})();\n"
# pdf.js (Apache-2.0, app/vendor/pdfjs) renders the lecture slides from the original PDFs. The worker goes in as
# text and becomes a Blob URL at run time, so it works from file:// too.
pdfjs = (APP / "vendor" / "pdfjs" / "pdf.min.js").read_text().replace("</script", "<\\/script")
pdfw = (APP / "vendor" / "pdfjs" / "pdf.worker.min.js").read_text().replace("</script", "<\\/script")
# The reel frame (tools/reel/reel.html) with its fonts inlined the same way, so the player works offline.
reel_frame = re.sub(r'<link[^>]+rel="stylesheet"[^>]*>', embed_link, (ROOT / "tools" / "reel" / "reel.html").read_text())
reel_frame = re.sub(r'<link[^>]+rel="preconnect"[^>]*>\s*', "", reel_frame) if not missed else reel_frame
html = html.replace("<script>/*KATEX*/</script>", "<script>/*KATEX*/</script>\n<script>/*PDFJS*/</script>\n<script type=\"text/plain\" id=\"pdfjs-worker\">/*PDFJSW*/</script>\n<script type=\"text/plain\" id=\"reel-frame\">/*REELFRAME*/</script>")
icon = "data:image/png;base64," + base64.b64encode((APP / "icon-180.png").read_bytes()).decode()  # tools/make_icon.py
html = html.replace("/*ICON*/", icon)
html = html.replace("/*CSS*/", katex_css + "\n" + (SRC / "app.css").read_text()).replace("/*KATEX*/", katex_js).replace("/*PDFJSW*/", pdfw).replace("/*PDFJS*/", pdfjs).replace("/*REELFRAME*/", reel_frame.replace("</script", "<\\/script")).replace("/*JS*/", js)
(APP / "index.html").write_text(html)
print(f"wrote {APP / 'index.html'} ({len(html) // 1024} KB)")
for m in missed:
    print(f"warning: not embedded, so it needs the network: {m}")
