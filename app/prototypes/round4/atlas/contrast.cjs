// WCAG contrast of the colour roles in proto.css, then of the thinnest type as actually rendered in the built file.
// Run from app/:  node prototypes/round4/atlas/contrast.cjs   (the rendered part needs ../atlas.html built)
const fs = require('fs'), path = require('path');
const css = fs.readFileSync(__dirname + '/proto.css', 'utf8');
const v = (n) => css.match(new RegExp(`--${n}:\\s*(#[0-9a-f]{6})`, 'i'))[1];
const lin = (x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
const lumRGB = (r, g, b) => 0.2126 * lin(r / 255) + 0.7152 * lin(g / 255) + 0.0722 * lin(b / 255);
const lum = (h) => lumRGB(...[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const ratioL = (a, b) => { const [x, y] = [a, b].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const pairs = [
  ['ink', 'bone', 'body text, type, rules, glyphs', 4.5],
  ['grey', 'bone', 'secondary text; empty classes and motifs', 4.5],
  ['act', 'bone', 'current marker, focus ring on bone (non-text)', 3],
  ['bone', 'act', 'text on the action colour (Start, Next)', 4.5],
  ['bone', 'ink', 'selected labels and glyphs (inverted), feedback block, wheel', 4.5],
  ['ash', 'ink', 'secondary text on ink', 4.5],
];
let ok = true;
for (const [f, b, role, min] of pairs) { const r = ratioL(lum(v(f)), lum(v(b))); const pass = r >= min; ok = ok && pass; console.log(`${pass ? 'pass' : 'FAIL'}  ${f} ${v(f)} on ${b} ${v(b)}  ${r.toFixed(2)}:1 (needs ${min})  ${role}`); }
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => { const A = hex(v(a)), B = hex(v(b)); return A.map((x, i) => Math.round(x * t + B[i] * (1 - t))); };
for (const [t, role, min] of [[0.5, 'functional-group tracks of selected reactions (non-text; the glyphs and the readout also carry it)', 3], [0.22, 'hairline between cells: decorative, heads and heavy rules carry the structure', 0]]) {
  const r = ratioL(lumRGB(...mix('ink', 'bone', t)), lum(v('bone'))); const pass = r >= min; ok = ok && pass;
  console.log(`${pass ? 'pass' : 'FAIL'}  ink ${Math.round(t * 100)}% on bone  ${r.toFixed(2)}:1 (needs ${min || 'none'})  ${role}`);
}

// Rendered: screenshot the lightest type at deviceScaleFactor 1 and compare its stroke core (darkest 5% of glyph pixels) with the ground.
(async () => {
  let chromium; try { ({ chromium } = require('playwright')); } catch (e) { process.exit(ok ? 0 : 1); }
  const b = await chromium.launch();
  const cases = [
    [1366, 660, 'mech', '.lab.rowh[data-g="row:ar"]', 'row head, low mastery (wght ≥560)'],
    [1366, 660, 'mech', '.lab.colh[data-g="col:H"]', 'column head'],
    [1366, 660, 'mech', '.lab.deth', 'detached-row note (graphite, body)'],
    [1366, 660, 'fg', '.lab.node.none', 'class with no reactions (graphite, wght 400)'],
    [1366, 660, 'fg', '.lab.node:not(.none)', 'class name, low mastery (wght 300 + 600m)'],
    [1366, 660, 'fg', '.lab.axis', 'axis word "level" (graphite, t1)'],
    [1366, 660, 'fg', '.lab.trayl', 'tray label (graphite)'],
    [1366, 660, 'dis', '.motif .sc', 'motif schematic (mono 13 px)'],
    [1366, 660, 'fg', '.gl .nm', 'reaction short name, low mastery (13 px, wght 380)'],
    [1366, 660, 'mech', '.lab .sub', 'row-head subtitle (graphite, 13 px)'],
    [1366, 660, 'dis', '.motif .ln', 'motif change line (13 px)'],
    [1366, 660, 'rea', '.lab.rch', 'reagent family (16 px, wght 300 + 600m)'],
    [1366, 660, 'mech', '.read .key span:nth-child(2)', 'readout key (t1)'],
    [390, 844, 'mech', '.lb', 'phone: cell line'],
  ];
  for (const [w, h, vid, sel, label] of cases) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await p.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await p.addInitScript(() => { try { localStorage.setItem('atlas4.hinted', 'true'); } catch (e) { /* */ } });
    await p.goto('file://' + path.resolve(__dirname, '../atlas.html')); await p.waitForTimeout(2600);
    await p.evaluate((v) => window.__atlas.setView(v), vid); await p.waitForTimeout(1300);
    // the lightest state: mastery 0
    await p.evaluate((sel) => document.querySelectorAll(sel).forEach((e) => { e.style.setProperty('--m', 0); e.style.transition = 'none'; }), sel);
    const el = p.locator(sel).first(); await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(150);
    const box = await el.boundingBox(); const fs_ = await el.evaluate((e) => getComputedStyle(e).fontSize + ' wght ' + getComputedStyle(e).fontWeight);
    const buf = await p.screenshot({ clip: box });
    const px = await p.evaluate(async (b64) => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return Array.from(x.getImageData(0, 0, c.width, c.height).data); }, buf.toString('base64'));
    const L = []; for (let i = 0; i < px.length; i += 4) L.push(lumRGB(px[i], px[i + 1], px[i + 2]));
    const ground = lum(v('bone')); const glyph = L.filter((l) => l < ground - 0.02).sort((a, c) => a - c);
    const core = glyph[Math.floor(glyph.length * 0.05)] ?? ground;
    const r = ratioL(core, ground); const pass = r >= 4.5; ok = ok && pass;
    console.log(`${pass ? 'pass' : 'FAIL'}  rendered ${label} (${fs_}): stroke core ${r.toFixed(2)}:1 against bone`);
    await p.close();
  }
  await b.close();
  process.exit(ok ? 0 : 1);
})();
