#!/usr/bin/env python3
"""Make one self-contained HTML file from a page that links local CSS/JS and Google Fonts.

Usage: python3 tools/inline_html.py <src.html> <out.html>

- <link rel="stylesheet" href="..."> (local path or https URL) becomes an inline <style>.
- url(...) inside CSS (local or https: fonts, images) becomes a data: URI.
- Google Fonts CSS is fetched with a browser user agent (woff2) and only the latin, latin-ext,
  greek and symbols blocks are kept.
- <script src="local.js"> becomes an inline script. Remote scripts are left alone.
- preconnect links are dropped.
The result opens from a file with no network, e.g. in an app's file viewer.
"""
import base64, mimetypes, re, sys, urllib.request
from pathlib import Path

UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
_cache = {}

def fetch(url):
    if url not in _cache:
        req = urllib.request.Request(url, headers={'User-Agent': UA})
        with urllib.request.urlopen(req, timeout=60) as r:
            _cache[url] = r.read()
    return _cache[url]

def read(ref, base):
    if ref.startswith('http'):
        return fetch(ref)
    return (base / ref).read_bytes()

def data_uri(ref, base):
    mime = mimetypes.guess_type(ref.split('?')[0])[0] or ('font/woff2' if '.woff2' in ref else 'application/octet-stream')
    return f'data:{mime};base64,' + base64.b64encode(read(ref, base)).decode()

def inline_css(css, base_ref, base):
    if 'fonts.googleapis.com' in base_ref:  # keep only the scripts we use
        blocks = re.split(r'(?=/\* [a-z-]+ \*/)', css)
        css = ''.join(b for b in blocks if re.match(r'/\* (latin|latin-ext|greek|symbols) \*/', b) or not b.startswith('/*'))
    def rep(m):
        ref = m.group(1).strip('\'"')
        if ref.startswith('data:'):
            return m.group(0)
        if not ref.startswith('http') and base_ref.startswith('http'):
            ref = urllib.parse.urljoin(base_ref, ref)
        css_dir = base if base_ref.startswith('http') else (base / base_ref).parent
        return f'url({data_uri(ref, css_dir)})'
    return re.sub(r'url\(([^)]+)\)', rep, css)

def main(src, out):
    src = Path(src); base = src.parent
    html = src.read_text()
    html = re.sub(r'<link[^>]+rel="preconnect"[^>]*>\s*', '', html)
    def link(m):
        href = re.search(r'href="([^"]+)"', m.group(0)).group(1).replace('&amp;', '&')
        css = read(href, base).decode()
        return '<style>\n' + inline_css(css, href, base) + '\n</style>'
    html = re.sub(r'<link[^>]+rel="stylesheet"[^>]*>', link, html)
    def script(m):
        s = m.group(1)
        if s.startswith('http'):
            return m.group(0)
        return '<script>\n' + (base / s).read_text().replace('</script', '<\\/script') + '\n</script>'
    html = re.sub(r'<script src="([^"]+)"></script>', script, html)
    Path(out).write_text(html)
    print(f'{out}: {len(html)/1e6:.2f} MB')

if __name__ == '__main__':
    import urllib.parse
    main(*sys.argv[1:3])
