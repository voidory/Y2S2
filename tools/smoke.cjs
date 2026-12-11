#!/usr/bin/env node
// Browser smoke test of the built app (app/index.html): every page and the main flows, at desktop, laptop and phone
// sizes, with all network requests blocked (the file must work offline). Exits 1 on any failure.
//
// It then compares fixed views against committed baselines (tools/baselines/*.png): the same seeded history, a frozen
// clock, seeded Math.random and no animation, so a page that changes by more than THRESHOLD of its pixels fails, and
// the new shot is written next to the failure report. After an intended change, refresh them with --update-baselines
// and look at the new PNGs before committing. Baselines are rendered in the cloud container (Linux Chromium); another
// machine renders fonts slightly differently, so there run --update-baselines first or ignore that section.
//
// Usage: node tools/smoke.cjs [--shots <dir>] [--update-baselines]   (needs Playwright with Chromium; `npm test` in app/ does not run this)
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');

const URL = 'file://' + path.resolve(__dirname, '../app/index.html');
const shotsAt = process.argv.indexOf('--shots');
const SHOTS = shotsAt > 0 ? path.resolve(process.argv[shotsAt + 1]) : null;
const BASE = path.resolve(__dirname, 'baselines');
const UPDATE = process.argv.includes('--update-baselines');
const THRESHOLD = 0.0001; // share of pixels that may differ: reruns here differ by 0 (fonts pinned in tools/fetched since 11 Dec), and one changed word is ~0.03–0.1%
const FIXED = Date.parse('2026-12-05T10:00:00Z');
const DAY = 864e5, NOW = Date.now();
const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); };

// A made-up history with one instance of each Stats pattern (the same shape as app/test/detect.test.mjs).
function seeded(NOW = Date.now()) {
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
  const noOverflow = async (p, where) => {
    check(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `horizontal overflow: ${where}`);
    // Above phone width the stage and the panel scroll on their own; a taller root lets a click shift the whole window.
    check(!(await p.evaluate(() => innerWidth > 760 && document.documentElement.scrollHeight > innerHeight + 1)), `the page itself scrolls vertically: ${where}`);
  };
  const stored = p => p.evaluate(() => JSON.parse(localStorage.getItem('y2s2.progress.v1') || '{"attempts":[]}').attempts);

  // Wide screens keep the sentence nav; the phone tab bar stays hidden.
  let p = await open(1440, 900);
  check(!(await p.isVisible('#tabs')) && !(await p.isVisible('.appbar')), 'desktop: the phone tab bar or app bar shows');
  await p.context().close();
  // A new user: every page renders; one practice attempt and one naming round get logged.
  p = await open(1440, 900);
  check(await p.evaluate(async () => (await document.fonts.load('700 20px Anybody')).length > 0 && (await document.fonts.load('16px KaTeX_Main')).length > 0), 'fonts not embedded');
  for (const r of ['practice', 'stats', 'log', 'files', 'lexicon', 'chunk/CM2031/I1']) {
    await visit(p, r); await shot(p, `new-${r.replace(/\//g, '-')}`); await noOverflow(p, r);
    if (r === 'stats') check(await p.$('.warm .meter'), 'stats: no warm-up meter for a new user');
    if (r === 'log') check(await p.evaluate(() => location.hash === '#/stats' && !!document.getElementById('log')), 'log: #/log does not open the log section of Stats');
  }
  // pages folded in on 11 Dec: the top line names five organic pages, and #/learn is the lexicon's mechanism filter
  await visit(p, 'learn');
  check(await p.evaluate(() => location.hash === '#/lexicon' && document.querySelector('[data-a="lex-mech"]')?.getAttribute('aria-pressed') === 'true'), 'learn: #/learn does not open the lexicon filtered to mechanisms');
  check((await p.$$eval('.top .nav a', x => x.map(a => a.getAttribute('href')))).join() === '#/practice,#/atlas,#/lectures,#/lexicon,#/stats', 'desktop: organic pages are not practice, atlas, lectures, lexicon, stats');
  await p.click('.lxr-go'); await p.waitForTimeout(300);
  check(/^#\/learn\/./.test(await p.evaluate(() => location.hash)), 'learn: a row\'s "learn ›" does not open its walkthrough in one click');
  await visit(p, 'stats');
  await p.click('[data-a="st-jump"][data-to="log"]'); await p.waitForTimeout(800);
  check(await p.evaluate(() => { const r = document.getElementById('log')?.getBoundingClientRect(); return !!r && r.top < innerHeight && r.bottom > 0; }), 'stats: "every attempt" in the contents line does not bring the log into view');
  await visit(p, 'practice');
  await p.click('.top .course button[data-code="CM2041"]'); await p.waitForTimeout(300);   // the lexicon visit switched to organic
  await p.keyboard.press('s'); await p.waitForTimeout(400);
  if (await p.$('#v')) { await p.fill('#v', '1.00'); await p.keyboard.press('Enter'); } else await p.keyboard.press(' ');
  await p.waitForTimeout(250);
  const err = await p.$('#errset:not([hidden]) [data-e="execution"]');
  if (err) await err.click();
  await p.keyboard.press('Enter'); await p.waitForTimeout(250);
  check((await stored(p)).length === 1, 'practice: Enter did not log the attempt');
  await visit(p, 'chunk/CM2031/I1');
  await p.click('[data-a="practice-chunk"]'); await p.waitForTimeout(300);
  check(await p.$('[data-a="s-hide"], [data-a="s-reveal"]'), 'self-marked item: no reveal or hide action');
  await visit(p, 'practice');
  await p.keyboard.press('t'); await p.keyboard.press('s'); await p.waitForTimeout(400);
  for (let i = 0; i < 2; i++) { const bs = await p.$$('[data-a="t-pick"]'); await bs[i].click(); await p.waitForTimeout(1900); }
  await p.click('[data-a="t-end"]'); await p.waitForTimeout(200);
  const tri = (await stored(p)).filter(a => a.kind === 'triage');
  check(tri.length === 2 && tri.every(a => 'picked' in a), 'naming round: attempts missing or without picked');
  await p.keyboard.press('t');
  // Embedded views: keyboard focus goes in, Alt+3 (stats, in physical) comes back out.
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
  // Lectures: the summary, the slide rail rendered from the PDF (served here from origin/Sources, so no network),
  // a point played (captions only: headless Chromium has no voice), the lightbox.
  const lec = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../app/content/lectures.json'), 'utf8')).lectures.find(x => x.id === 'ito-t5');  // the lecture with a reel and a map
  const pdf = require('child_process').execFileSync('git', ['show', `origin/Sources:${lec.source}`], { cwd: path.resolve(__dirname, '..'), maxBuffer: 1 << 28 });
  await p.context().route(lec.url, r => r.fulfill({ status: 200, contentType: 'application/pdf', body: pdf }));
  await visit(p, `lectures/${lec.id}`); await p.waitForTimeout(3000); await noOverflow(p, 'lecture');
  // With a lecture map the page is the outline (outline.js): ideas closed, each opening into claims and details.
  const map = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../app/content/maps.json'), 'utf8'))[lec.id] || JSON.parse(fs.readFileSync(path.resolve(__dirname, '../app/content/maps.json'), 'utf8')).maps?.[lec.id];
  check(map, 'lecture: no map for the first lecture in maps.json');
  const nk = k => map.nodes.filter(n => n.kind === k).length;
  check(await p.$$eval('.rp', x => x.length) === lec.pages, `lecture: expected ${lec.pages} slides in the rail`);
  check(await p.$('.rp.ok img[src^="blob:"]'), 'lecture: no slide rendered from the PDF');
  check(await p.$$eval('.ol-i', x => x.length) === nk('idea'), `lecture: expected ${nk('idea')} ideas in the outline`);
  check(!(await p.$('.ol-c')), 'lecture: the outline did not open with its ideas closed');
  await shot(p, 'new-lecture');
  await p.click('[data-a="ol-all"][data-v="1"]'); await p.waitForTimeout(800);
  check(await p.$$eval('.ol-c', x => x.length) === nk('claim'), `lecture: "open all" did not show ${nk('claim')} claims`);
  check(!(await p.$eval('.lec', e => /\[\[/.test(e.textContent))), 'lecture: a raw [[n]] citation is showing');
  const chip = await p.$('.ol-tx .pchip');
  check(chip, 'lecture: no slide citation in the outline');
  if (chip) {
    const n = await chip.getAttribute('data-p');
    await chip.click(); await p.waitForTimeout(1200);
    check(await p.$('#lbox .pgimg.ok img[src^="blob:"]'), 'lecture: a citation did not open its slide');
    check(new RegExp(`Slide ${n} of`).test(await p.$eval('#lbox header', e => e.textContent)), 'lecture: the citation opened the wrong slide');
    await p.keyboard.press('Escape');
    check(!(await p.$('#lbox')), 'lecture: Escape did not close the slide viewer');
  }
  // the slide strip (wide screens): folded on the left, a resting mouse pulls it out, leaving folds it, S keeps it out
  const cls = c => p.evaluate(x => document.body.classList.contains(x), c);
  check(await p.evaluate(() => document.querySelector('.read').getBoundingClientRect().right < 80), 'lecture: the slide strip is not folded on the left');
  { const r = await (await p.$('.read')).boundingBox(); await p.mouse.move(r.x + 20, r.y + 200); }
  await p.waitForTimeout(600);
  check(await cls('rail-out'), 'lecture: resting on the strip did not pull it out');
  await p.mouse.move(900, 400); await p.waitForTimeout(700);
  check(!(await cls('rail-out')), 'lecture: leaving the strip did not fold it');
  await p.keyboard.press('s'); await p.waitForTimeout(300);
  check(await cls('rail-pin') && await p.evaluate(() => document.querySelector('.stage').getBoundingClientRect().left > 300), 'lecture: S did not keep the slides open beside the text');
  await p.keyboard.press('s'); await p.waitForTimeout(300);
  check(!(await cls('rail-pin')), 'lecture: S again did not fold the slides');
  await p.click('#rp-2'); await p.waitForTimeout(1200);
  check(await p.$('#lbox .pgimg.ok img[src^="blob:"]'), 'lecture: the rail did not open the page');
  await p.keyboard.press('Escape');
  // a claim's figure is Claude's drawing (from the reel frame, in a shadow root), with its own stretch of narration
  check(await p.waitForFunction(() => [...document.querySelectorAll('.ol-fig .ol-fh')].some(e => e.shadowRoot?.querySelector('.in svg')), null, { timeout: 10000 }).then(() => true, () => false), 'lecture: a claim figure was not drawn');
  check(await p.$('.ol-fig [data-a="ol-play"]'), 'lecture: no "listen" on a claim figure');
  // a claim with a prediction stop asks first; answering shows the claim and keeps the pick
  const gate = await p.$('.ol-q [data-a="ol-pick"]');
  check(gate, 'lecture: no "predict first" gate');
  if (gate) {
    const gid = await gate.getAttribute('data-id');
    await gate.click(); await p.waitForTimeout(300);
    check(await p.$(`#ol-${gid.replace(/\./g, '\\.')} .ol-was`), 'lecture: answering the gate did not show the claim');
    check(await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('y2s2.prefs.v1')).reelStops || {}).length > 0), 'lecture: the prediction was not kept');
  }
  // a poke is kept (prefs, so the progress file), marked on its row, listed for Claude, and can be withdrawn
  const cid = await p.$eval('.ol-c', e => e.id.slice(3)), sel = `#ol-${cid.replace(/\./g, '\\.')}`;
  await p.click(`${sel} > .ol-b > .ol-tools [data-a="ol-poke"]`); await p.waitForTimeout(200);
  await p.click(`${sel} > .ol-b > .ol-pf [data-a="ol-kind"][data-k="why"]`); await p.fill(`${sel} > .ol-b > .ol-pf textarea`, 'smoke poke');
  await p.click(`${sel} > .ol-b > .ol-pf [data-a="ol-send"]`); await p.waitForTimeout(300);
  check(await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('y2s2.prefs.v1')).mapPokes || {}).some(x => x.text === 'smoke poke' && x.kind === 'why')), 'lecture: a poke was not kept');
  check(await p.$(`${sel} > .ol-h .ol-pn`), 'lecture: a poke is not marked on its row');
  check(await p.$('[data-a="ol-copy"]'), 'lecture: no "copy pokes for Claude"');
  if (await p.isHidden(`${sel} > .ol-b > .ol-pf`)) await p.click(`${sel} > .ol-b > .ol-tools [data-a="ol-poke"]`);
  await p.click(`${sel} > .ol-b > .ol-pf [data-a="ol-unpoke"]`); await p.waitForTimeout(200);
  check(await p.evaluate(() => !Object.values(JSON.parse(localStorage.getItem('y2s2.prefs.v1')).mapPokes || {}).some(x => x.text === 'smoke poke')), 'lecture: withdrawing the poke did not remove it');
  await p.click(`${sel} > .ol-b > .ol-tools [data-a="ol-conf"][data-v="shaky"]`); await p.waitForTimeout(200);
  check(await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('y2s2.prefs.v1')).mapConf || {}).includes('shaky')), 'lecture: the grasp mark was not kept');
  // the old reel links open the outline; a why id opens that why in place, its figure marked
  await visit(p, `lectures/${lec.id}/reel/order`); await p.waitForTimeout(1500);
  check(await p.evaluate(() => location.hash) === `#/lectures/${lec.id}`, 'lecture: the reel link did not open the outline');
  check(await p.isVisible('#ol-why\\.order .ol-why') && await p.$('#ol-why\\.order .why-fig svg .hl'), 'lecture: the why link did not open its marked why box');
  await shot(p, 'new-reel-why');
  await noOverflow(p, 'lecture outline');
  const pr = await p.$('[data-a="ol-practice"]');
  check(pr, 'lecture: no way into practice from the outline');
  if (pr) { await pr.click(); await p.waitForTimeout(600); check(await p.evaluate(() => location.hash) === '#/session', 'lecture: "practice" did not start a session'); await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
  // CM2041 Goto Ch. 2: an outline with no reel. Key equations, a plot its slider redraws, a sensemaking check kept in
  // prefs, and a derivation run (last steps hidden: name the principle, show the step, mark it) logged as an attempt.
  const L2 = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../app/content/lectures.json'), 'utf8')).lectures.find(x => x.id === 'goto-ch2');
  check(L2, 'lecture: no goto-ch2 in lectures.json');
  if (L2) {
    const pdf2 = require('child_process').execFileSync('git', ['show', `origin/Sources:${L2.source}`], { cwd: path.resolve(__dirname, '..'), maxBuffer: 1 << 28 });
    await p.context().route(L2.url, r => r.fulfill({ status: 200, contentType: 'application/pdf', body: pdf2 }));
    await visit(p, `lectures/${L2.id}`); await p.waitForTimeout(1500);
    check(/physical/.test(await p.textContent('#top .course [aria-selected="true"]')), 'physical outline: the lecture link did not switch to its course');
    await p.click('[data-a="ol-all"][data-v="1"]'); await p.waitForTimeout(800);
    check(await p.$$eval('.ol-eq .katex', x => x.length) > 5, 'physical outline: key equations not rendered');
    check(await p.$eval('.pl input[type=range]', e => getComputedStyle(e).appearance === 'none'), 'physical outline: the slider is not the custom one');
    const say0 = await p.$eval('.pl .pl-say', e => e.textContent);
    await p.$eval('.pl input[data-pl]', e => { e.value = e.max; e.dispatchEvent(new Event('input', { bubbles: true })); });
    check(await p.$eval('.pl .pl-say', e => e.textContent) !== say0, 'physical outline: moving a slider did not redraw the plot');
    await p.click('#ol-chk\\.mm\\.units > .ol-h'); await p.waitForTimeout(200);
    await p.click('#ol-chk\\.mm\\.units [data-a="ol-check"]'); await p.waitForTimeout(300);
    check(await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('y2s2.prefs.v1')).eqChecks || {}).length > 0), 'physical outline: a check answer was not kept');
    await p.click('#ol-derive\\.mm > .ol-h'); await p.waitForTimeout(300);
    const dk = await p.$eval('#ol-derive\\.mm .dv', e => e.dataset.k);
    await p.click(`.dv[data-k="${dk}"] [data-a="dv-start"]`); await p.waitForTimeout(200);
    for (let i = 0; i < 12 && await p.$(`.dv[data-k="${dk}"] .dv-s.cur`); i++) {
      if (await p.$(`.dv[data-k="${dk}"] [data-a="dv-pick"]`)) await p.click(`.dv[data-k="${dk}"] [data-a="dv-pick"]`);
      if (await p.$(`.dv[data-k="${dk}"] [data-a="dv-show"]`)) await p.click(`.dv[data-k="${dk}"] [data-a="dv-show"]`);
      if (await p.$(`.dv[data-k="${dk}"] [data-a="dv-mark"][data-m="had"]`)) await p.click(`.dv[data-k="${dk}"] [data-a="dv-mark"][data-m="had"]`);
      await p.waitForTimeout(150);
    }
    check(await p.evaluate(k => (JSON.parse(localStorage.getItem('y2s2.progress.v1')).attempts || []).some(a => a.src === 'derive' && a.ref === k && a.stage === 1), dk), 'physical outline: a derivation run was not logged');
    check(await p.evaluate(k => (JSON.parse(localStorage.getItem('y2s2.prefs.v1')).deriveFade || {})[k] === 2, dk), 'physical outline: a full-marks run did not hide one more step');
    await noOverflow(p, 'physical outline');
    await shot(p, 'new-physical-outline');
    // every other physical outline: opens, renders its equations, and every plot's slider redraws it
    for (const L3 of JSON.parse(fs.readFileSync(path.resolve(__dirname, '../app/content/lectures.json'), 'utf8')).lectures.filter(x => x.module === 'CM2041' && x.id !== 'goto-ch2')) {
      const pdf3 = require('child_process').execFileSync('git', ['show', `origin/Sources:${L3.source}`], { cwd: path.resolve(__dirname, '..'), maxBuffer: 1 << 28 });
      await p.context().route(L3.url, r => r.fulfill({ status: 200, contentType: 'application/pdf', body: pdf3 }));
      await visit(p, `lectures/${L3.id}`); await p.waitForTimeout(1200);
      await p.click('[data-a="ol-all"][data-v="1"]'); await p.waitForTimeout(600);
      check(await p.$$eval('.ol-eq .katex', x => x.length) > 3, `${L3.id}: key equations not rendered`);
      check(await p.$$eval('.ol-eq .katex-error, .ol .katex-error', x => x.length) === 0, `${L3.id}: a TeX error in the outline`);
      const raw3 = await p.$eval('.ol', o => { const c = o.cloneNode(true); c.querySelectorAll('.katex').forEach(k => k.remove()); return (c.textContent.match(/.{0,30}\$.{0,30}/) || [''])[0]; });
      check(!raw3, `${L3.id}: TeX left unrendered in the outline: ${raw3}`);
      for (const k of await p.$$eval('.pl', x => x.map(f => f.dataset.id))) {
        const sel = `.pl[data-id="${k}"]`, s0 = await p.$eval(`${sel} .pl-say`, e => e.textContent);
        await p.$eval(`${sel} input[data-pl]`, e => { e.value = e.min; e.dispatchEvent(new Event('input', { bubbles: true })); });
        check(await p.$eval(`${sel} .pl-say`, e => e.textContent) !== s0, `${L3.id}: plot ${k} did not redraw`);
      }
      await noOverflow(p, `${L3.id} outline`);
    }
    // organic outlines without a reel: lexicon drawings, a mechanism to step through, no raw TeX
    for (const L4 of JSON.parse(fs.readFileSync(path.resolve(__dirname, '../app/content/lectures.json'), 'utf8')).lectures.filter(x => x.module === 'CM2031' && x.id !== 'ito-t5')) {
      const pdf4 = require('child_process').execFileSync('git', ['show', `origin/Sources:${L4.source}`], { cwd: path.resolve(__dirname, '..'), maxBuffer: 1 << 28 });
      await p.context().route(L4.url, r => r.fulfill({ status: 200, contentType: 'application/pdf', body: pdf4 }));
      await visit(p, `lectures/${L4.id}`); await p.waitForTimeout(1200);
      await p.click('[data-a="ol-all"][data-v="1"]'); await p.waitForTimeout(800);
      check(await p.$$eval('.ol .scheme svg, .ol svg.mol', x => x.length) > 3, `${L4.id}: reactions not drawn`);
      const maps4 = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../app/content/maps.json'), 'utf8')), M4 = maps4[L4.id] || maps4.maps?.[L4.id];
      if (M4.nodes.some(n => n.learn && n.kind === 'claim')) check(await p.$$eval('.ol a.ol-learn', x => x.length) > 0, `${L4.id}: no mechanism to step through`);
      const raw4 = await p.$eval('.ol', o => { const c = o.cloneNode(true); c.querySelectorAll('.katex, svg').forEach(k => k.remove()); return (c.textContent.match(/.{0,30}(\$|<x-).{0,30}/) || [''])[0]; });
      check(!raw4, `${L4.id}: markup left unrendered: ${raw4}`);
      await noOverflow(p, `${L4.id} outline`);
    }
    // lectures as lookup: a chunk page links the claims that teach it; a link opens the outline at that claim
    await visit(p, 'chunk/CM2031/I13'); await p.waitForTimeout(300);
    check(/organic/.test(await p.textContent('#top .course [aria-selected="true"]')), 'chunk: a chunk link did not switch to its course');
    check(await p.$$eval('.lk a', x => x.length) > 0, 'chunk: no "in the lectures" links on I13');
    await visit(p, 'chunk/CM2041/K6'); await p.waitForTimeout(300);
    const lkh = await p.$eval('.lk a', a => a.getAttribute('href'));
    await p.click('.lk a'); await p.waitForTimeout(1500);
    const node = decodeURIComponent(lkh.split('/at/')[1]);
    check(await p.evaluate(() => location.hash) === '#/lectures/goto-ch2' && await p.evaluate(id => !!document.getElementById(`ol-${id}`)?.classList.contains('on'), node), 'chunk: a lecture link did not open the outline at its claim');
    // in a session: a pointer at worked stage, hidden while answering at independent, back with the answer
    await visit(p, 'chunk/CM2041/K6'); await p.waitForTimeout(300);
    await p.click('tr:nth-child(2) [data-a="practice-item"]'); await p.waitForTimeout(600);
    check(await p.$('#read .lk a[target="_blank"]'), 'session: no lecture link with the worked answer');
    await p.click('[data-a="s-stage"][data-stage="2"]'); await p.waitForTimeout(300);
    check(!(await p.$('#read .lk')), 'session: a lecture link shows while answering at independent');
    await p.click('[data-a="s-reveal"]'); await p.waitForTimeout(300);
    check(await p.$('#read .lk'), 'session: no lecture link after the answer');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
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
  // Progress round trip in a real browser: save the file, open a fresh profile, load it, get everything back
  // (attempts, and the dismissed finding, which lives in prefs).
  const seededN = (await stored(p)).length;
  await visit(p, 'files');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('.acts [data-a="save"]')]);
  const saved = path.join(require('os').tmpdir(), `y2s2-smoke-${process.pid}.json`);
  await dl.saveAs(saved);
  check(!(await p.$('.top .unsaved')), 'files: the unsaved warning stayed after saving');
  await p.context().close();
  p = await open(1440, 900);
  check((await stored(p)).length === 0, 'round trip: the fresh profile is not empty');
  await visit(p, 'files');
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('.acts [data-a="load-progress"]')]);
  await fc.setFiles(saved); await p.waitForTimeout(500);
  check((await stored(p)).length === seededN, `round trip: loaded ${(await stored(p)).length} of ${seededN} attempts`);
  await visit(p, 'stats');
  check(await p.$$eval('.f', x => x.length) === n - 1, 'round trip: the dismissed finding came back');
  require('fs').unlinkSync(saved);
  await p.context().close();

  // Smaller screens.
  for (const [w, h, tag] of [[1366, 660, 'laptop'], [390, 844, 'phone']]) {
    p = await open(w, h, seeded());
    for (const r of ['practice', 'stats', 'session', 'log']) { await visit(p, r); await shot(p, `${tag}-${r}`); await noOverflow(p, `${tag} ${r}`); }
    if (tag === 'phone') {
      await p.context().route(lec.url, r => r.fulfill({ status: 200, contentType: 'application/pdf', body: pdf }));
      // the other pages: nothing wider than the screen (clipped drawings included), and the bottom bar on screen
      for (const r of ['lectures', `lectures/${lec.id}`, `lectures/${lec.id}/reel`, 'learn', 'learn/sn2-inversion', 'atlas', 'forms', 'resolve', 'lexicon', 'files']) {
        await visit(p, r); await p.waitForTimeout(/atlas|forms/.test(r) ? 1500 : 300); await noOverflow(p, `phone ${r}`);
        const wide = await p.evaluate(() => [...document.querySelectorAll('.stage .mol, .read .mol, button, .start')].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.right > innerWidth + 1; }).length);
        check(!wide, `phone ${r}: ${wide} drawings or buttons run off the right edge`);
        if (/atlas|forms/.test(r)) {
          const fr = await (await p.$('.embed iframe:not([hidden])'))?.contentFrame();
          const ok = fr && await fr.evaluate(() => { const d = document.querySelector('.dock, footer, .bar'); return !d || d.getBoundingClientRect().bottom <= innerHeight + 1; });
          const outer = await p.evaluate(() => { const e = document.querySelector('.embed'); return e && e.getBoundingClientRect().bottom <= innerHeight + 1; });
          check(ok && outer, `phone ${r}: the embedded view runs below the screen`);
        }
      }
      await shot(p, 'phone-forms');
      // the phone shell: the course switch on top, each course's own tabs; More lists the rest; ‹ goes up
      await visit(p, 'atlas');   // a course's own page switches to that course
      await visit(p, 'more');
      check(await p.isVisible('#tabs') && (await p.$$('#tabs a')).length === 5, 'phone: no tab bar of five');
      check((await p.$$eval('#tabs a', x => x.map(a => a.getAttribute('href')))).join() === '#/practice,#/atlas,#/lectures,#/stats,#/more', 'phone: organic tabs are not practice, atlas, lectures, stats, more');
      check((await p.textContent('#tabs a[aria-current="page"]'))?.startsWith('more'), 'phone: More is not the current tab');
      check((await p.$$eval('.more-l a', x => x.map(a => a.getAttribute('href')))).join() === '#/lexicon,#/resolve,#/files', 'phone: organic More does not list lexicon, resolve, files');
      check(await p.evaluate(() => { const t = document.getElementById('tabs').getBoundingClientRect(); return Math.abs(t.bottom - innerHeight) < 1; }), 'phone: the tab bar is not at the bottom');
      check(await p.isVisible('.appbar .sm-course'), 'phone: no course switch in the app bar');
      await p.click('.more-l a[href="#/lexicon"]'); await p.waitForTimeout(300);
      check(/lexicon/.test(await p.textContent('.appbar .ttl')), 'phone: the app bar does not name the page');
      await p.click('.appbar .back'); await p.waitForTimeout(300);
      check(await p.evaluate(() => location.hash) === '#/more', 'phone: ‹ on a page under More did not go back to More');
      await visit(p, 'practice');
      await p.click('.appbar .sm-course button[data-code="CM2041"]'); await p.waitForTimeout(400);
      check((await p.$$eval('#tabs a', x => x.map(a => a.getAttribute('href')))).join() === '#/practice,#/forms,#/lectures,#/stats,#/more', 'phone: physical tabs are not practice, forms, lectures, stats, more');
      check(/physical/.test(await p.textContent('.mods')), 'phone: switching course did not switch practice');
      await visit(p, 'atlas');
      await visit(p, `lectures/${lec.id}`);
      await p.click('.appbar .back'); await p.waitForTimeout(400);
      check(await p.evaluate(() => location.hash) === '#/lectures', 'phone: ‹ on a lecture did not go up to the lectures');
      await p.click('#tabs a[href="#/practice"]'); await p.waitForTimeout(300);
      check(await p.evaluate(() => location.hash) === '#/practice', 'phone: the practice tab did not navigate');
      await shot(p, 'phone-shell');
    }
    await p.context().close();
  }
  await baselines(browser);
  await browser.close();
  if (fails.length) { console.error(`smoke: ${fails.length} failure(s)\n- ${[...new Set(fails)].join('\n- ')}`); process.exit(1); }
  console.log('smoke: all checks passed');
})().catch(e => { console.error(e); process.exit(1); });

// Visual baselines: fixed views compared pixel by pixel (in the browser, so no image library is needed).
async function baselines(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await ctx.route(/^https?:/, r => r.abort());
  await ctx.clock.setFixedTime(FIXED);
  const progress = JSON.stringify(seeded(FIXED));
  await ctx.addInitScript(pr => {
    let a = 20261205; // mulberry32: every run draws the same questions
    Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    if (!localStorage.getItem('y2s2.progress.v1')) localStorage.setItem('y2s2.progress.v1', pr);
  }, progress);
  const p = await ctx.newPage();
  await p.goto(URL); await p.waitForTimeout(600);
  await p.addStyleTag({ content: '*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }' });
  const go = async r => { await p.goto(`${URL}#/${r}`); await p.waitForTimeout(400); };
  const views = {
    practice: () => go('practice'),
    stats: () => go('stats'),
    log: () => go('log'),
    lexicon: () => go('lexicon'),
    resolve: () => go('resolve'),
    'chunk-T5': () => go('chunk/CM2041/T5'),
    // A past-paper item with a redrawn figure, at the worked stage, then marked: rubric marks and the source note.
    'item-ask': async () => { await go('chunk/CM2041/S3'); await p.click('[data-a="practice-item"][data-item="pp-cm2041-f2324-q4ac"]'); await p.waitForTimeout(400); },
    'item-mark': async () => { await go('chunk/CM2041/T5'); await p.click('[data-a="practice-item"][data-item="pp-cm2041-f2223-q1c"]'); await p.waitForTimeout(300); await p.click('[data-a="s-stage"][data-stage="0"]'); await p.waitForTimeout(200); await p.click('[data-a="s-hide"]'); await p.waitForTimeout(200); await p.click('[data-a="s-reveal"]'); await p.waitForTimeout(300); await p.evaluate(() => { document.querySelector('#stage, .stage').scrollTop = 0; }); },
  };
  const out = path.join(os.tmpdir(), 'y2s2-baselines');
  fs.mkdirSync(BASE, { recursive: true });
  let compared = 0;
  for (const [name, show] of Object.entries(views)) {
    await show();
    const png = await p.screenshot();
    const file = path.join(BASE, `${name}.png`);
    if (UPDATE || !fs.existsSync(file)) { fs.writeFileSync(file, png); continue; }
    const share = await diffShare(p, fs.readFileSync(file), png);
    compared++;
    if (process.env.BASELINE_DEBUG) console.log(`baseline ${name}: ${(share * 100).toFixed(3)}% differ`);
    if (share > THRESHOLD) {
      fs.mkdirSync(out, { recursive: true });
      fs.writeFileSync(path.join(out, `${name}.png`), png);
      fails.push(`baseline ${name}: ${(share * 100).toFixed(2)}% of pixels differ (new shot in ${out}; if intended, rerun with --update-baselines)`);
    }
  }
  console.log(UPDATE ? `baselines: wrote ${Object.keys(views).length} to ${BASE}` : `baselines: compared ${compared}`);
  await ctx.close();
}

async function diffShare(p, a, b) {
  return p.evaluate(async ([x, y]) => {
    const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
    const [ia, ib] = await Promise.all([load(x), load(y)]);
    if (ia.width !== ib.width || ia.height !== ib.height) return 1;
    const px = i => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data; };
    const da = px(ia), db = px(ib);
    let n = 0;
    for (let k = 0; k < da.length; k += 4) if (Math.abs(da[k] - db[k]) + Math.abs(da[k + 1] - db[k + 1]) + Math.abs(da[k + 2] - db[k + 2]) > 48) n++;
    return n / (da.length / 4);
  }, [`data:image/png;base64,${a.toString('base64')}`, `data:image/png;base64,${b.toString('base64')}`]);
}
