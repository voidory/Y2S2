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
const THRESHOLD = 0.0001; // share of pixels that may differ: reruns here differ by 0, and one changed word is ~0.1%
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
  for (const r of ['practise', 'stats', 'log', 'files', 'lexicon', 'chunk/CM2031/I1']) {
    await visit(p, r); await shot(p, `new-${r.replace(/\//g, '-')}`); await noOverflow(p, r);
    if (r === 'stats') check(await p.$('.warm .meter'), 'stats: no warm-up meter for a new user');
  }
  await visit(p, 'practise');
  await p.click('.top .course button[data-code="CM2041"]'); await p.waitForTimeout(300);   // the lexicon visit switched to organic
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
  // Embedded views: keyboard focus goes in, Alt+3 (stats, in physical) comes back out.
  await visit(p, 'forms'); await p.waitForTimeout(1200);
  check(await p.evaluate(() => document.activeElement?.tagName) === 'IFRAME', 'forms: the view did not get focus');
  await p.keyboard.press('Alt+Digit3'); await p.waitForTimeout(400);
  check(await p.evaluate(() => location.hash) === '#/stats', 'forms: Alt+3 did not switch to stats');
  await visit(p, 'atlas'); await p.waitForTimeout(1500); await shot(p, 'new-atlas');
  // The views get their fonts from the app (build_app.py strips the copies): check they load inside both frames.
  for (const f of p.frames().filter(x => x !== p.mainFrame())) {
    const ok = await f.evaluate(async () => (await document.fonts.load('700 20px Anybody')).length > 0 && (await document.fonts.load('16px KaTeX_Main')).length > 0 && (await document.fonts.load('16px "Hanken Grotesk"')).length > 0);
    check(ok, `embedded view: fonts not loaded (${await f.title()})`);
  }
  // Lectures: the summary, the slide rail rendered from the PDF (served here from origin/Sources, so no network),
  // a point played (captions only: headless Chromium has no voice), the lightbox.
  const lec = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../app/content/lectures.json'), 'utf8')).lectures[0];
  const pdf = require('child_process').execFileSync('git', ['show', `origin/Sources:${lec.source}`], { cwd: path.resolve(__dirname, '..'), maxBuffer: 1 << 28 });
  await p.context().route(lec.url, r => r.fulfill({ status: 200, contentType: 'application/pdf', body: pdf }));
  await visit(p, `lectures/${lec.id}`); await p.waitForTimeout(3000); await noOverflow(p, 'lecture');
  const npts = lec.sections.reduce((n, s) => n + s.points.length, 0);
  check(await p.$$eval('.lp', x => x.length) === npts, `lecture: expected ${npts} points`);
  check(await p.$$eval('.rp', x => x.length) === lec.pages, `lecture: expected ${lec.pages} slides in the rail`);
  check(await p.$('.rp.ok img[src^="blob:"]'), 'lecture: no slide rendered from the PDF');
  const ncite = lec.sections.flatMap(s => s.points).reduce((n, pt) => n + (pt.text.match(/\[\[[0-9,\s]+\]\]/g) || []).join(',').split(/\D+/).filter(Boolean).length, 0);
  check(await p.$$eval('.lp .pchip', x => x.length) === ncite, `lecture: expected ${ncite} slide citations`);
  check(!(await p.$eval('.lec', e => /\[\[/.test(e.textContent))), 'lecture: a raw [[n]] citation is showing');
  await p.click('.lp .pchip[data-p="9"]'); await p.waitForTimeout(1200);
  check(await p.$('#lbox .pgimg.ok img[src^="blob:"]'), 'lecture: a citation did not open its slide');
  check(/Slide 9 of/.test(await p.$eval('#lbox header', e => e.textContent)), 'lecture: the citation opened the wrong slide');
  await p.keyboard.press('Escape');
  check(!(await p.$('#lbox')), 'lecture: Escape did not close the slide viewer');
  await p.click('#rp-2'); await p.waitForTimeout(1200);
  check(await p.$('#lbox .pgimg.ok img[src^="blob:"]'), 'lecture: the rail did not open the page');
  await shot(p, 'new-lecture');
  await p.keyboard.press('Escape');
  // "why, in depth" opens the reel at that beat with the box open
  const wl = await p.$('.lp-w');
  check(wl, 'lecture: no "why, in depth" link');
  if (wl) { await wl.click(); await p.waitForTimeout(2500); check(await p.$('#reel-w:not([hidden])'), 'lecture: "why, in depth" did not open the why box'); await p.click('[data-a="reel-why-close"]').catch(() => {}); }
  // The reel: the frame draws Claude's illustrations (no slide images), plays, stops before a beat with a question, goes on once answered.
  await visit(p, `lectures/${lec.id}/reel`); await p.waitForTimeout(4000); await noOverflow(p, 'reel');
  const fr = await (await p.$('#reel-fr'))?.contentFrame();
  check(fr && await fr.evaluate(() => Object.keys(window.REEL?.mols || {}).length > 0 && !Object.keys(window.REEL?.pages || {}).length), 'reel: the frame got no drawings, or got slide images');
  // page mode: one large page holding every shot as a tile, the camera framing the live one
  check(fr && await fr.evaluate(() => document.documentElement.classList.contains('pm') && document.querySelectorAll('#world .node.claim').length >= 8), 'reel: the frame is not showing the lecture map with its claims');
  await p.click('[data-a="reel-toggle"].start'); await p.waitForTimeout(800);
  for (let i = 0; i < 3; i++) await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(800);
  check(await p.isVisible('#reel-q'), 'reel: no prediction stop before beat 3');
  await p.keyboard.press('1'); await p.waitForTimeout(200);
  check(await p.$('#reel-q .reel-o .right'), 'reel: answering did not show the right option');
  await shot(p, 'new-reel');
  await p.keyboard.press(' '); await p.waitForTimeout(500);
  check(await p.isHidden('#reel-q'), 'reel: Space did not go on after the stop');
  // Why boxes: listed under "Go deeper"; one opens over the frame with a drawn figure, steps on, and Esc closes it.
  if (await p.isHidden('.read')) { await p.click('[data-a="reel-side"]'); await p.waitForTimeout(300); }
  check((await p.$$('.read [data-a="reel-why"][data-id]')).length >= 3, 'reel: fewer than 3 why boxes listed');
  await p.click('.read [data-a="reel-why"][data-id="order"]'); await p.waitForTimeout(400);
  check(await p.isVisible('#reel-w') && await p.$('#reel-w .why-fig svg .hl'), 'reel: the why box shows no marked figure');
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(300);
  check(/2 of/.test(await p.textContent('#reel-w .reel-k')), 'reel: → did not step the why box');
  await shot(p, 'new-reel-why');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  check(await p.isHidden('#reel-w'), 'reel: Esc did not close the why box');
  // paused, the page is the viewer's: a tap on a part names it and offers to play from there or practise it
  if (!(await p.evaluate(() => document.querySelector('.lec-ctl [data-a="reel-toggle"]')?.textContent.trim() !== 'pause'))) await p.keyboard.press(' ');
  await p.waitForTimeout(300);
  {
    const r = await (await p.$('#reel-box')).boundingBox();
    const at = await fr.evaluate(() => { const t = [...document.querySelectorAll('#world .node.claim h3')].map(e => e.getBoundingClientRect()).sort((a, b) => Math.hypot(a.left + a.width / 2 - innerWidth / 2, a.top + a.height / 2 - innerHeight / 2) - Math.hypot(b.left + b.width / 2 - innerWidth / 2, b.top + b.height / 2 - innerHeight / 2))[0]; return [t.left + t.width / 2, t.top + t.height / 3]; });
    await p.mouse.click(r.x + at[0], r.y + at[1]); await p.waitForTimeout(300);
    check(await p.isVisible('#reel-tp [data-a="reel-from"]'), 'reel: tapping a claim on the paused map did not offer "hear it"');
    // poke it: the poke is kept (prefs, so the progress file), marked on the map, and listed for Claude
    await p.click('#reel-tp [data-a="map-kind"][data-k="why"]'); await p.fill('#map-txt', 'smoke poke');
    await p.click('#reel-tp [data-a="map-poke"]'); await p.waitForTimeout(300);
    check(await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('y2s2.prefs.v1')).mapPokes || {}).some(x => x.text === 'smoke poke' && x.kind === 'why')), 'reel: a poke was not kept');
    check(await fr.evaluate(() => !!document.querySelector('#world .marks .poke')), 'reel: a poke is not marked on the map');
    check(await p.$('.read [data-a="map-copy"]'), 'reel: no "copy pokes for Claude" in the notes');
    await p.click('#reel-tp [data-a="map-unpoke"]'); await p.waitForTimeout(200);
    const pr = await p.$('#reel-tp [data-a="reel-practise-n"], #reel-tp [data-a="reel-practise"], .lec-ctl [data-a="reel-practise"]');
    check(pr, 'reel: no way into practice from the paused page');
    if (pr) { await pr.click(); await p.waitForTimeout(600); check(await p.evaluate(() => location.hash) === '#/session', 'reel: "practise this" did not start a session'); await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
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
    for (const r of ['practise', 'stats', 'session', 'log']) { await visit(p, r); await shot(p, `${tag}-${r}`); await noOverflow(p, `${tag} ${r}`); }
    if (tag === 'phone') {
      await p.context().route(lec.url, r => r.fulfill({ status: 200, contentType: 'application/pdf', body: pdf }));
      // the other pages: nothing wider than the screen (clipped drawings included), and the bottom bar on screen
      for (const r of ['lectures', `lectures/${lec.id}`, `lectures/${lec.id}/reel`, 'learn', 'atlas', 'forms', 'resolve', 'lexicon', 'files']) {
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
      check((await p.$$eval('#tabs a', x => x.map(a => a.getAttribute('href')))).join() === '#/practise,#/atlas,#/lectures,#/stats,#/more', 'phone: organic tabs are not practice, atlas, lectures, stats, more');
      check((await p.textContent('#tabs a[aria-current="page"]'))?.startsWith('more'), 'phone: More is not the current tab');
      check((await p.$$eval('.more-l a', x => x.map(a => a.getAttribute('href')))).join() === '#/learn,#/lexicon,#/log,#/resolve,#/files', 'phone: organic More does not list learn, lexicon, log, resolve, files');
      check(await p.evaluate(() => { const t = document.getElementById('tabs').getBoundingClientRect(); return Math.abs(t.bottom - innerHeight) < 1; }), 'phone: the tab bar is not at the bottom');
      check(await p.isVisible('.appbar .sm-course'), 'phone: no course switch in the app bar');
      await p.click('.more-l a[href="#/lexicon"]'); await p.waitForTimeout(300);
      check(/lexicon/.test(await p.textContent('.appbar .ttl')), 'phone: the app bar does not name the page');
      await p.click('.appbar .back'); await p.waitForTimeout(300);
      check(await p.evaluate(() => location.hash) === '#/more', 'phone: ‹ on a page under More did not go back to More');
      await visit(p, 'practise');
      await p.click('.appbar .sm-course button[data-code="CM2041"]'); await p.waitForTimeout(400);
      check((await p.$$eval('#tabs a', x => x.map(a => a.getAttribute('href')))).join() === '#/practise,#/forms,#/stats,#/log,#/more', 'phone: physical tabs are not practice, forms, stats, log, more');
      check(/physical/.test(await p.textContent('.mods')), 'phone: switching course did not switch practice');
      await visit(p, 'atlas');
      await visit(p, `lectures/${lec.id}/reel`);
      await p.click('.appbar .back'); await p.waitForTimeout(400);
      check(await p.evaluate(() => location.hash) === `#/lectures/${lec.id}`, 'phone: ‹ on the reel did not go up to its lecture');
      await p.click('#tabs a[href="#/practise"]'); await p.waitForTimeout(300);
      check(await p.evaluate(() => location.hash) === '#/practise', 'phone: the practice tab did not navigate');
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
    practise: () => go('practise'),
    stats: () => go('stats'),
    log: () => go('log'),
    lexicon: () => go('lexicon'),
    resolve: () => go('resolve'),
    'chunk-T5': () => go('chunk/CM2041/T5'),
    // A past-paper item with a redrawn figure, at the worked stage, then marked: rubric marks and the source note.
    'item-ask': async () => { await go('chunk/CM2041/S3'); await p.click('[data-a="practise-item"][data-item="pp-cm2041-f2324-q4ac"]'); await p.waitForTimeout(400); },
    'item-mark': async () => { await go('chunk/CM2041/T5'); await p.click('[data-a="practise-item"][data-item="pp-cm2041-f2223-q1c"]'); await p.waitForTimeout(300); await p.click('[data-a="s-stage"][data-stage="0"]'); await p.waitForTimeout(200); await p.click('[data-a="s-hide"]'); await p.waitForTimeout(200); await p.click('[data-a="s-reveal"]'); await p.waitForTimeout(300); await p.evaluate(() => { document.querySelector('#stage, .stage').scrollTop = 0; }); },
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
