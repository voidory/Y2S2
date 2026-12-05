// Measures the glyph labels (each reaction's short name: 13 px Anybody at 80 % width, at its heaviest weight) with the page's
// own fonts, and writes data/labelw.json for make_layout.mjs. Run after make_data.mjs and a build of ../atlas.html
// (the fonts come from there); make_layout falls back to an estimate when the file is missing.
// Run from app/:  node prototypes/round4/atlas/measure.cjs
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'data/atlas.js'), 'utf8'), ctx);
const names = Object.fromEntries(ctx.window.ATLAS.reactions.map((r) => [r.id, r.short || r.name]));
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  await p.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await p.goto('file://' + path.resolve(__dirname, '../atlas.html')); await p.waitForTimeout(1500);
  // measured with the page's own CSS: a real .gl with its .nm (plus signs as the page sets them), at mastery 1 (heaviest)
  const w = await p.evaluate(async (names) => {
    const g = document.createElement('button'); g.className = 'gl'; g.style.cssText = 'position:absolute;left:0;top:0;width:auto;--m:1;transition:none';
    document.body.appendChild(g); await document.fonts.ready;
    const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const out = {}; for (const [id, t] of Object.entries(names)) { g.innerHTML = `<span class="nm">${esc(t).replace(/ \+ /g, '<span class="op">+</span>')}</span>`; out[id] = Math.ceil(g.firstChild.getBoundingClientRect().width * 10) / 10; }
    return out;
  }, names);
  fs.writeFileSync(path.join(__dirname, 'data/labelw.json'), JSON.stringify(w, null, 0) + '\n');
  const v = Object.values(w); console.log(`data/labelw.json: ${v.length} labels, ${Math.min(...v)}–${Math.max(...v)} px, mean ${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1)}`);
  await b.close();
})();
