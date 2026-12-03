"""Build app/index.html: one self-contained file (CSS, JS and bundled content packs inlined).

It runs from file://, from GitHub Pages, or as a download, because nothing is fetched and no ES modules are used.
Usage: python3 tools/build_app.py
"""
import json, re, pathlib

APP = pathlib.Path(__file__).resolve().parent.parent / "app"
SRC = APP / "src"
ORDER = ["gen", "slips", "model", "store", "plates", "main"]
PACKS = ["cm2041.json", "cm2031.json"]

def wrap(name, text):
    exports = re.findall(r"^export\s+(?:async\s+)?(?:function|const|let|class)\s+(\w+)", text, re.M)
    text = re.sub(r"^export\s+", "", text, flags=re.M)
    def imp(m):
        return f"const {{{m.group(1)}}} = __m.{m.group(2)};"
    text = re.sub(r"^import\s*\{([^}]*)\}\s*from\s*'\./(\w+)\.js';", imp, text, flags=re.M)
    return f"__m.{name} = (() => {{\n{text}\nreturn {{ {', '.join(exports)} }};\n}})();\n"

packs = [json.loads((APP / "content" / p).read_text()) for p in PACKS]
js = "(() => {\n'use strict';\n"
js += "window.__Y2S2_PACKS__ = " + json.dumps(packs, ensure_ascii=False).replace("</", "<\\/") + ";\n"
js += "const __m = {};\n" + "".join(wrap(n, (SRC / f"{n}.js").read_text()) for n in ORDER) + "})();\n"
# KaTeX (MIT, app/vendor/katex) typesets the maths. Its fonts load from the pinned jsDelivr copy named in katex.min.css.
katex_js = (APP / "vendor" / "katex" / "katex.min.js").read_text().replace("</script", "<\\/script")
katex_css = (APP / "vendor" / "katex" / "katex.min.css").read_text()
html = (SRC / "index.html").read_text()
html = html.replace("/*CSS*/", katex_css + "\n" + (SRC / "app.css").read_text()).replace("/*KATEX*/", katex_js).replace("/*JS*/", js)
(APP / "index.html").write_text(html)
print(f"wrote {APP / 'index.html'} ({len(html) // 1024} KB)")
