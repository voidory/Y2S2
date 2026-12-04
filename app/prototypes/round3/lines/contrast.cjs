// Colour checks for Lines: WCAG contrast of the colour roles and the five line inks (read from proto.css),
// how far apart the inks stay under simulated colour-vision deficiency, then the lightest type as actually rendered.
// Run from the repo root after building ../lines.html:  node app/prototypes/round3/lines/contrast.cjs
const fs = require('fs'), path = require('path');
const css = fs.readFileSync(__dirname + '/proto.css', 'utf8');
const v = (n) => css.match(new RegExp(`--${n}:\\s*(#[0-9a-f]{6})`, 'i'))[1];
const lin = (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
const lumRGB = (r, g, b) => 0.2126 * lin(r / 255) + 0.7152 * lin(g / 255) + 0.0722 * lin(b / 255);
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (h) => lumRGB(...rgb(h));
const ratioL = (a, b) => { const [x, y] = [a, b].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
let ok = true;
const row = (pass, s) => { ok = ok && pass; console.log(`${pass ? 'pass' : 'FAIL'}  ${s}`); };

console.log('-- colour roles (as in Index)');
for (const [f, b, role, min] of [
  ['ink', 'bone', 'body text, type, rules', 4.5],
  ['grey', 'bone', 'secondary text; codes; empty stations', 4.5],
  ['act', 'bone', 'focus ring / current marker on bone (non-text)', 3],
  ['bone', 'act', 'text on the action colour (Start, Next)', 4.5],
  ['bone', 'ink', 'text in inverted labels, feedback block, ordering wheel', 4.5],
  ['ash', 'ink', 'secondary text on ink', 4.5],
]) { const r = ratioL(lum(v(f)), lum(v(b))); row(r >= min, `${f} ${v(f)} on ${b} ${v(b)}  ${r.toFixed(2)}:1 (needs ${min})  ${role}`); }

console.log('-- line inks (identity only). Lines are non-text (3:1), but the letter bullets carry bone text (4.5:1)');
const inks = ['l1', 'l2', 'l3', 'l4', 'l5'];
for (const l of inks) {
  const onBone = ratioL(lum(v(l)), lum(v('bone'))), boneOn = onBone, vsInk = ratioL(lum(v(l)), lum(v('ink'))), vsAct = ratioL(lum(v(l)), lum(v('act')));
  row(onBone >= 4.5, `${l} ${v(l)}: on bone ${onBone.toFixed(2)}:1, bone letter on it ${boneOn.toFixed(2)}:1, against ink ${vsInk.toFixed(2)}:1, against vermilion ${vsAct.toFixed(2)}:1`);
}

// CVD: Machado, Oliveira & Fernandes (2009) matrices at severity 1, applied in linear RGB; distance is CIE ΔE76 in Lab.
console.log('-- inks apart under simulated colour-vision deficiency (min ΔE76 between any two lines; aim ≥ 10)');
const MAT = {
  normal: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  tritanopia: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]],
};
const toLab = ([r, g, b]) => { const X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, Y = 0.2126 * r + 0.7152 * g + 0.0722 * b, Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883; const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116); return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))]; };
const sim = (h, m) => { const c = rgb(h).map((x) => lin(x / 255)); return MAT[m].map((r) => Math.max(0, Math.min(1, r[0] * c[0] + r[1] * c[1] + r[2] * c[2]))); };
const set = inks.map((l) => [l, v(l)]);
const dE = (h1, h2, m) => { const A = toLab(sim(h1, m)), B = toLab(sim(h2, m)); return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]); };
for (const m of Object.keys(MAT)) {
  let min = 1e9, pair = '';
  for (let a = 0; a < set.length; a++) for (let b = a + 1; b < set.length; b++) { const d = dE(set[a][1], set[b][1], m); if (d < min) { min = d; pair = `${set[a][0]}/${set[b][0]}`; } }
  let vmin = 1e9, vl = '';
  for (const [l, h] of set) { const d = dE(h, v('act'), m); if (d < vmin) { vmin = d; vl = l; } }
  row(min >= 10, `${m}: lines min ΔE76 ${min.toFixed(1)} (${pair})`);
  console.log(`${vmin >= 10 ? 'pass' : 'note'}    nearest line to vermilion: ${vl}, ΔE76 ${vmin.toFixed(1)}${vmin >= 10 ? '' : ' (same lightness; vermilion is never drawn on a line, only on Start/Next, focus and the current-question marker)'}`);
}
console.log('   Ink is never the only cue: every line also has its letter bullet, its name and its station codes (B6, C1 …).');

// Rendered: screenshot the lightest type at deviceScaleFactor 1 and compare its stroke core (darkest 5% of glyph pixels) with the ground.
(async () => {
  let chromium; try { ({ chromium } = require('playwright')); } catch (e) { process.exit(ok ? 0 : 1); }
  console.log('-- rendered type (stroke core against bone, needs 4.5:1)');
  const b = await chromium.launch();
  const cases = [
    [1440, 900, '#map button.st[data-u="epi"] .fn', 'map: untouched station name (m = 0, wght 300, condensed)'],
    [1440, 900, '#map button.st[data-u="epox"] .fn', 'map: empty station name (graphite)'],
    [1440, 900, '#map button.st[data-u="sni"] .fn', 'map: shortest empty name on line D'],
    [1440, 900, '#map button.st[data-u="epox"] .code', 'map: station code (mono, graphite)'],
    [1440, 900, '#map .lname[data-g="acid"] .a', 'map: line subtitle (marks)'],
    [1440, 900, '#map .legend', 'map: legend'],
    [1280, 800, '#map button.st[data-u="sni"] .fn', 'map at 1280 × 800: shortest empty name'],
    [1280, 800, '#map button.st[data-u="epox"] .code', 'map at 1280 × 800: station code'],
    [390, 844, '#map .sr[data-u="epi"] .fn', 'phone strip: untouched station name'],
    [390, 844, '#map .sr[data-u="epox"] .fn', 'phone strip: empty station name'],
    [390, 844, '#map .sr[data-u="epox"] .meta', 'phone strip: station meta line'],
  ];
  for (const [w, h, sel, label] of cases) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await p.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await p.goto('file://' + path.resolve(__dirname, '../lines.html')); await p.waitForTimeout(3200);
    const el = p.locator(sel).first();
    if (!(await el.count())) { row(false, `${label}: selector ${sel} not found`); await p.close(); continue; }
    await el.scrollIntoViewIfNeeded();
    const box = await el.boundingBox(); const fs_ = await el.evaluate((e) => { const c = getComputedStyle(e), l = e.closest('.labs > *'), k = l ? parseFloat(getComputedStyle(l).scale) || 1 : 1; return `${(parseFloat(c.fontSize) * k).toFixed(1)}px as drawn${k !== 1 ? ` (${parseFloat(c.fontSize)}px × scale ${k.toFixed(2)})` : ''}, wght ${c.fontWeight}`; });
    const buf = await p.screenshot({ clip: box });
    const px = await p.evaluate(async (b64) => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return Array.from(x.getImageData(0, 0, c.width, c.height).data); }, buf.toString('base64'));
    const L = []; for (let i = 0; i < px.length; i += 4) L.push(lumRGB(px[i], px[i + 1], px[i + 2]));
    const ground = lum(v('bone')); const glyph = L.filter((l) => l < ground - 0.02).sort((a, c) => a - c);
    const core = glyph[Math.floor(glyph.length * 0.05)] ?? ground;
    const r = ratioL(core, ground);
    row(r >= 4.5, `rendered ${label} (${fs_}): stroke core ${r.toFixed(2)}:1`);
    await p.close();
  }
  await b.close(); process.exit(ok ? 0 : 1);
})();
