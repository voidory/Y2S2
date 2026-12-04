// WCAG contrast of the colour roles in proto.css, then of the thinnest type as actually rendered.
// Run from the repo root: node app/prototypes/round3/arrows/contrast.cjs   (the rendered part needs ../arrows.html built)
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
  ['ink', 'bone', 'selection outline on a ribbon; source bars; sink arrowheads (non-text)', 3],
  ['grey', 'bone', 'mastery ink on a ribbon, against the page (non-text)', 3],
  ['grey', 'track', 'mastery ink against the untravelled part of its ribbon (non-text)', 3],
  ['grey', 'seltrack', 'mastery ink against a pointed-at ribbon (non-text)', 3],
];
// Reported, not required: the track is the ground the ink runs on. Its width (marks) is also given as text
// (category heads, the reading line on hover/focus, the phone list, the navigator), so it is not the only carrier.
const info = [
  ['track', 'bone', 'untravelled ribbon on the page (width = marks; marks also in text)'],
  ['seltrack', 'bone', 'dashed edge of a ribbon with no questions; pointed-at track'],
];
let ok = true;
for (const [f, b, role, min] of pairs) { const r = ratioL(lum(v(f)), lum(v(b))); const pass = r >= min; ok = ok && pass; console.log(`${pass ? 'pass' : 'FAIL'}  ${f} ${v(f)} on ${b} ${v(b)}  ${r.toFixed(2)}:1 (needs ${min})  ${role}`); }
for (const [f, b, role] of info) console.log(`info  ${f} ${v(f)} on ${b} ${v(b)}  ${ratioL(lum(v(f)), lum(v(b))).toFixed(2)}:1  ${role}`);

// Rendered: screenshot the lightest type at deviceScaleFactor 1 and compare its stroke core (darkest 5% of glyph pixels) with the ground.
(async () => {
  let chromium; try { ({ chromium } = require('playwright')); } catch (e) { process.exit(ok ? 0 : 1); }
  const { PNG } = (() => { try { return require('pngjs'); } catch (e) { return {}; } })();
  const b = await chromium.launch();
  const cases = [
    [1440, 900, '.mid .fam[data-u="epi"] .fn', 'untouched family row (m = 0, wght 300)'],
    [1440, 900, '.mid .fam[data-u="epox"] .fn', 'empty family row (graphite, wght 300, 76 %)'],
    [1440, 900, '.mid .fam[data-u="epox"] .nyet', '"no questions yet" in a row (graphite, 12 px)'],
    [1440, 900, '.offl .ru[data-u="bz"] .rn', 'empty family in the Outside-the-four line (graphite, 15 px)'],
    [1440, 900, '.offl .ru .ra', 'own-arrow text under an off-map family (graphite, 12 px)'],
    [1440, 900, '.end.src[data-id="lp"]', 'source word with no questions (graphite, wght 400)'],
    [1440, 900, '.mid .cat[data-g="acid"] .cn', 'category word, lowest mastery (Acid–base)'],
    [1440, 900, '.off .ru .rn', 'family name in the "Outside the four" table'],
    [1440, 900, '.heads .h1', 'axis head'],
    [390, 844, '.pc[data-u="epi"]', 'phone: family code on the map axis'],
    [390, 844, '.plist .fam[data-u="epi"] .fn', 'phone: untouched family row in the list'],
    [390, 844, '.plist .fam[data-u="epox"] .fn', 'phone: empty family row in the list'],
  ];
  for (const [w, h, sel, label] of cases) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await p.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await p.goto('file://' + path.resolve(__dirname, '../arrows.html')); await p.waitForTimeout(3200);
    const el = p.locator(sel).first();
    if (!(await el.count())) { console.log(`FAIL  rendered ${label}: selector ${sel} not found`); ok = false; await p.close(); continue; }
    await el.scrollIntoViewIfNeeded();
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
