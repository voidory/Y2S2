#!/usr/bin/env node
// Browser smoke test of the built app (app/index.html): every page and the main flows, at desktop, laptop and phone
// sizes, with all network requests blocked (the file must work offline). Exits 1 on any failure.
//
// Usage: node tools/smoke.cjs [--shots <dir>]   (needs Playwright with Chromium; `npm test` in app/ does not run this)
const { chromium } = require('playwright');
const path = require('path');

const URL = 'file://' + path.resolve(__dirname, '../app/index.html');
const shotsAt = process.argv.indexOf('--shots');
const SHOTS = shotsAt > 0 ? path.resolve(process.argv[shotsAt + 1]) : null;
const DAY = 864e5, NOW = Date.now();
const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); };

// A made-up history with one instance of each Stats pattern (the same shape as app/test/detect.test.mjs).
function seeded() {
  let n = 0;
  const at = (chunk, t, o = {}) => ({ id: `seed${n++}`, chunk, t, score: 1, stage: 2, marks: 2, item: 'x', secs: 60, ...o });
  const xs = [];
  const keys = ['T1', 'T4', 'T5', 'K3', 'K6', 'S1'].map(k => `CM2041/${k}`);
  for (let i = 0; i < 40; i++) xs.push(at(keys[i % 6], NOW - 25 * DAY + i * 0.55 * DAY, { score: i % 5 ? 1 : 0.5 }));
  for (let i = 0; i < 4; i++) xs.push(at('CM2041/T3', NOW - (10 - i) * DAY, { stage: 1 }), at('CM2041/T3', NOW - (10 - i) * DAY + 3e6, { score: 0, err: 'recall' }));
  for (let i = 0; i < 4; i++) { const d = NOW - (20 - 4 * i) * DAY; xs.push(at('CM2041/K1', d, { score: i ? 0 : 1, err: i ? 'recall' : null }), at('CM2041/K1', d + 36e5), at('CM2041/K1', d + 72e5)); }
  for (let i = 0; i < 4; i++) xs.push(at('CM2041/K5', NOW - (8 - i) * DAY), at('CM2041/K5', NOW - (8 - i) * DAY + 1e5, { kind: 'triage', score: 0, picked: 'CM2041/K4', marks: 1 }));
  xs.push(at('CM2041/T1', NOW - 3 * DAY, { score: 0, slip: 'any.x1000', err: 'execution' }), at('CM2041/K3', NOW - 2 * DAY, { score: 0, slip: 'any.div1000', err: 'execution' }), at('CM2041/T4', NOW - DAY, { score: 0, slip: 'any.x1000', err: 'execution' }));
  for (let i = 0; i < 3; i++) xs.push(at('CM2041/T2', NOW - (6 - i) * DAY, { stage: 3, err: 'time', secs: 140 }));
  return { format: 'y2s2-progress/1', attempts: xs, savedAt: null, savedCount: xs.length };
}

(async () => {
  const browser = await chromium.launch();
  async function open(w, h, progress) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    await ctx.route(/^https?:/, r => { fails.push(`network request: ${r.request().url().slice(0, 80)}`); r.abort(); });
    if (progress) await ctx.addInitScript(p => { if (!localStorage.getItem('y2s2.progress.v1')) localStorage.setItem('y2s2.progress.v1', p); }, JSON.stringify(progress));
    const p = await ctx.newPage();
    p.on('pageerror', e => fails.push(`page error: ${e.message}`));
    p.on('console', m => { if (m.type() === 'error') fails.push(`console: ${m.text()}`); });
    await p.goto(URL); await p.waitForTimeout(600);
    return p;
  }
  const visit = async (p, r) => { await p.goto(`${URL}#/${r}`); await p.waitForTimeout(350); };
  const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${name}.png`) }); };
  const noOverflow = async (p, where) => check(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `horizontal overflow: ${where}`);
  const stored = p => p.evaluate(() => JSON.parse(localStorage.getItem('y2s2.progress.v1') || '{"attempts":[]}').attempts);

  // A new user: every page renders; one practice attempt and one naming round get logged.
  let p = await open(1440, 900);
  check(await p.evaluate(async () => (await document.fonts.load('700 20px Anybody')).length > 0 && (await document.fonts.load('16px KaTeX_Main')).length > 0), 'fonts not embedded');
  for (const r of ['practise', 'stats', 'log', 'files', 'lexicon', 'chunk/CM2031/I1']) {
    await visit(p, r); await shot(p, `new-${r.replace(/\//g, '-')}`); await noOverflow(p, r);
    if (r === 'stats') check(await p.$('.warm .meter'), 'stats: no warm-up meter for a new user');
  }
  await visit(p, 'practise');
  await p.keyboard.press('s'); await p.waitForTimeout(400);
  if (await p.$('#v')) { await p.fill('#v', '1.00'); await p.keyboard.press('Enter'); } else await p.keyboard.press(' ');
  await p.waitForTimeout(250);
  const err = await p.$('#errset:not([hidden]) [data-e="execution"]');
  if (err) await err.click();
  await p.keyboard.press('Enter'); await p.waitForTimeout(250);
  check((await stored(p)).length === 1, 'practice: Enter did not log the attempt');
  await visit(p, 'chunk/CM2031/I1');
  await p.click('[data-a="practise-chunk"]'); await p.waitForTimeout(300);
  check(await p.$('[data-a="s-hide"], [data-a="s-reveal"]'), 'self-marked item: no reveal or hide action');
  await visit(p, 'practise');
  await p.keyboard.press('t'); await p.keyboard.press('s'); await p.waitForTimeout(400);
  for (let i = 0; i < 2; i++) { const bs = await p.$$('[data-a="t-pick"]'); await bs[i].click(); await p.waitForTimeout(1900); }
  await p.click('[data-a="t-end"]'); await p.waitForTimeout(200);
  const tri = (await stored(p)).filter(a => a.kind === 'triage');
  check(tri.length === 2 && tri.every(a => 'picked' in a), 'naming round: attempts missing or without picked');
  await p.keyboard.press('t');
  // Embedded views: keyboard focus goes in, Alt+4 comes back out.
  await visit(p, 'forms'); await p.waitForTimeout(1200);
  check(await p.evaluate(() => document.activeElement?.tagName) === 'IFRAME', 'forms: the view did not get focus');
  await p.keyboard.press('Alt+Digit4'); await p.waitForTimeout(400);
  check(await p.evaluate(() => location.hash) === '#/stats', 'forms: Alt+4 did not switch to stats');
  await visit(p, 'atlas'); await p.waitForTimeout(1500); await shot(p, 'new-atlas');
  // The views get their fonts from the app (build_app.py strips the copies): check they load inside both frames.
  for (const f of p.frames().filter(x => x !== p.mainFrame())) {
    const ok = await f.evaluate(async () => (await document.fonts.load('700 20px Anybody')).length > 0 && (await document.fonts.load('16px KaTeX_Main')).length > 0 && (await document.fonts.load('16px "Hanken Grotesk"')).length > 0);
    check(ok, `embedded view: fonts not loaded (${await f.title()})`);
  }
  await p.context().close();

  // A seeded history: Stats finds the patterns, dismiss works, a fix starts its session.
  p = await open(1440, 900, seeded());
  await visit(p, 'stats'); await shot(p, 'seeded-stats');
  const n = await p.$$eval('.f', x => x.length);
  check(n === 6, `stats: expected 6 findings, got ${n}`);
  await p.click('.f [data-a="st-dismiss"]'); await p.waitForTimeout(200);
  check(await p.$$eval('.f', x => x.length) === n - 1, 'stats: dismiss did not hide the finding');
  await p.click('.dock .start'); await p.waitForTimeout(400);
  check(await p.$('.plan'), 'stats: the fix session has no plan banner');
  await p.context().close();

  // Smaller screens.
  for (const [w, h, tag] of [[1366, 660, 'laptop'], [390, 844, 'phone']]) {
    p = await open(w, h, seeded());
    for (const r of ['practise', 'stats', 'session', 'log']) { await visit(p, r); await shot(p, `${tag}-${r}`); await noOverflow(p, `${tag} ${r}`); }
    await p.context().close();
  }
  await browser.close();
  if (fails.length) { console.error(`smoke: ${fails.length} failure(s)\n- ${[...new Set(fails)].join('\n- ')}`); process.exit(1); }
  console.log('smoke: all checks passed');
})().catch(e => { console.error(e); process.exit(1); });
