// WCAG contrast of the colour roles in proto.css, then of the thinnest type as actually rendered.
// Run from the repo root: node app/prototypes/round3/table/contrast.cjs   (the rendered part needs ../table.html built)
const fs = require('fs'), path = require('path');
const css = fs.readFileSync(__dirname + '/proto.css', 'utf8');
const v = (n) => css.match(new RegExp(`--${n}:\\s*(#[0-9a-f]{6})`, 'i'))[1];
const lin = (x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
const lumRGB = (r, g, b) => 0.2126 * lin(r / 255) + 0.7152 * lin(g / 255) + 0.0722 * lin(b / 255);
const lum = (h) => lumRGB(...[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const ratioL = (a, b) => { const [x, y] = [a, b].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const pairs = [
  ['ink', 'bone', 'body text, type, rules', 4.5],
  ['grey', 'bone', 'secondary text; empty families', 4.5],
  ['act', 'bone', 'focus ring / current marker on bone (non-text)', 3],
  ['bone', 'act', 'text on the action colour (Start, Next)', 4.5],
  ['bone', 'ink', 'text in inverted rows, feedback block, ordering wheel', 4.5],
  ['ash', 'ink', 'secondary text on ink', 4.5],
  ['act', 'ink', 'focus ring on ink (non-text)', 3],
];
let ok = true;
for (const [f, b, role, min] of pairs) { const r = ratioL(lum(v(f)), lum(v(b))); const pass = r >= min; ok = ok && pass; console.log(`${pass ? 'pass' : 'FAIL'}  ${f} ${v(f)} on ${b} ${v(b)}  ${r.toFixed(2)}:1 (needs ${min})  ${role}`); }

// Mixed inks used for lines (color-mix / opacity of ink over bone)
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => { const A = hex(v(a)), B = hex(v(b)); return A.map((x, i) => Math.round(x * t + B[i] * (1 - t))); };
for (const [t, role, min] of [[0.55, 'span bracket of a family that covers several cells (non-text)', 3], [0.22, 'hairline between cells: decorative, the ink rules and the heads carry the structure', 0]]) {
  const r = ratioL(lumRGB(...mix('ink', 'bone', t)), lum(v('bone'))); const pass = r >= min; ok = ok && pass;
  console.log(`${pass ? 'pass' : 'FAIL'}  ink ${Math.round(t * 100)}% on bone  ${r.toFixed(2)}:1 (needs ${min || 'none'})  ${role}`);
}

// Rendered: screenshot the lightest type at deviceScaleFactor 1 and compare its stroke core (darkest 5% of glyph pixels) with the ground.
(async () => {
  let chromium; try { ({ chromium } = require('playwright')); } catch (e) { process.exit(ok ? 0 : 1); }
  const { PNG } = (() => { try { return require('pngjs'); } catch (e) { return {}; } })();
  const b = await chromium.launch();
  const cases = [
    [1440, 900, '.seg[data-u="epi"] .full', 'untouched family label (m = 0, wght 300, t2)'],
    [1440, 900, '.seg[data-u="sn1"] .full', 'empty family label, small (graphite, wght 440, 70% wide)'],
    [1440, 900, '.seg[data-u="q1"] .full', 'empty family label, large (graphite, wght 300, 66% wide)'],
    [1440, 900, '.seg[data-u="coreact"] .full', 'empty family in the property lane (graphite, t1)'],
    [1440, 900, '.chd[data-c="H"] .hn', 'column head with no mastery (wght 560)'],
    [1440, 900, '.corner .cx2 .q', 'corner legend, graphite line (t1)'],
    [1440, 900, '.seg[data-u="sn1"] .full', 'smallest empty label, SN1 (14 px)'],
    [1440, 900, '.brk[data-g="acid"] .bn', 'category bracket, narrowest (Acid–base)'],
    [1440, 900, '.dh', 'detached-row group head (graphite, t1)'],
    [390, 844, '.seg[data-u="epi"] .cd', 'phone: untouched family code'],
    [390, 844, '.seg[data-u="sn1"] .cd', 'phone: empty family code'],
    [390, 844, '.chd[data-c="H"] .hn', 'phone: column head'],
  ];  for (const [w, h, sel, label] of cases) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await p.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await p.goto('file://' + path.resolve(__dirname, '../table.html')); await p.waitForTimeout(3200);
    const el = p.locator(sel).first();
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
  await b.close(); process.exit(ok ? 0 : 1);
})();
