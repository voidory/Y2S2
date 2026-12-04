// Screenshots + checks of the built file (../plan.html) with the network blocked.
// Usage: node shoot.cjs [desk|phone|all] [only-prefix]
const { chromium } = require('playwright');
const path = require('path');
const FILE = 'file://' + path.resolve(__dirname, '../plan.html');
const SIZES = { desk: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } };
const which = process.argv[2] || 'all', only = process.argv[3] || '';
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const b = await chromium.launch();
  for (const [name, vp] of Object.entries(SIZES)) {
    if (which !== 'all' && which !== name) continue;
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: name === 'phone', isMobile: name === 'phone' });
    const p = await ctx.newPage();
    const errs = [], ext = [];
    p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
    p.on('pageerror', e => errs.push('pageerror: ' + e.message));
    await p.route('**/*', r => { const u = r.request().url(); if (!u.startsWith('file:') && !u.startsWith('data:')) { ext.push(u); return r.abort(); } return r.continue(); });
    await p.goto(FILE); await sleep(2600);
    const fonts = await p.evaluate(() => ['Space Grotesk', 'Instrument Sans', 'JetBrains Mono', 'KaTeX_Main'].map(f => f + ':' + document.fonts.check(`16px "${f}"`)).join(' '));
    const shot = async (n) => { if (only && !n.startsWith(only)) return; await p.screenshot({ path: path.join(__dirname, 'shots', `${n}-${name}.png`) }); };
    const overflow = async (label) => { const o = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, bad: [...document.querySelectorAll('.sheet *, .tb *, .sched *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1 && getComputedStyle(e).position !== 'fixed' && !e.closest('.sc-rooms > div, .tb-res, .katex-display, .worked, .katex-mathml'); }).slice(0, 5).map(e => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().right)) })); if (o.sw > o.cw || o.bad.length) console.log(name, label, 'OVERFLOW', JSON.stringify(o)); };
    const ev = (f, ...a) => p.evaluate(f, ...a);

    // 01 home CM2031
    await ev(() => window.PLAN.level('CM2031')); await sleep(300);
    await shot('01-home-cm2031'); await overflow('home');
    // 02 home CM2041
    await ev(() => window.PLAN.level('CM2041')); await sleep(1400);
    await shot('02-home-cm2041');
    await ev(() => window.PLAN.level('CM2031')); await sleep(1400);
    // 03 a wing + a room selected, builder showing
    await ev(() => { window.PLAN.wing('piel'); window.PLAN.select(['enol']); }); await sleep(1300);
    if (name === 'phone') { await p.click('#tbGrab'); await sleep(500); }
    await shot('03-selected-builder'); await overflow('builder');
    if (name === 'phone') { await p.click('#tbGrab'); await sleep(400); }
    // 04 ordering changed: weakest first
    await ev(() => window.PLAN.order('weak')); await sleep(1200);
    await shot('04-order-weakest');
    await ev(() => window.PLAN.order('inter')); await sleep(900);
    // 05 schedule (navigator) open
    if (name === 'desk') { await ev(() => window.PLAN.sched(true)); await sleep(600); await shot('05-schedule'); await ev(() => window.PLAN.sched(false)); await sleep(500); }
    else { await p.evaluate(() => document.querySelector('.sc-body').scrollTop = 120); await shot('05-schedule'); }
    // 06 look inside a room
    await ev(() => window.PLAN.look('nuco')); await sleep(1200);
    await shot('06-look-inside');
    await p.keyboard.press('Escape'); await sleep(800);
    if (name === 'phone') await ev(() => window.PLAN.fit());
    await sleep(400);
    // 07.. the walk
    await ev(() => window.PLAN.start()); await sleep(1300);
    const kind = () => ev(() => { const s = window.PLAN.S.session; return s.qs[s.i].kind; });
    let k = await kind(); let shotPredict = false, shotPattern = false, i = 0;
    while (i < 6 && !(shotPredict && shotPattern)) {
      k = await kind();
      if (k === 'predict') {
        if (!shotPredict) await shot('07-predict-before');
        await p.keyboard.press('Space'); await sleep(700);
        await p.keyboard.press(i % 3 === 1 ? '2' : '1'); await sleep(500);
        if (!shotPredict) { await shot('08-predict-marked'); shotPredict = true; }
      } else if (k === 'pattern') {
        await p.keyboard.press(i % 2 ? 'e' : 'c'); await sleep(500);
        if (!shotPattern) { await shot('09-pattern-marked'); shotPattern = true; }
      }
      await p.keyboard.press('Enter'); await sleep(700); i++;
    }
    // go back to the map mid-walk
    await p.keyboard.press('Escape'); await sleep(1200);
    await shot('10-paused');
    // finish: continue and answer the rest quickly
    await p.click('#go'); await sleep(1300);
    for (let j = 0; j < 40; j++) {
      const done = await ev(() => !window.PLAN.S.session || window.PLAN.S.session.done || document.querySelector('#sheet').hidden);
      if (done) break;
      k = await kind();
      if (k === 'predict') { await p.keyboard.press('Space'); await sleep(150); await p.keyboard.press(j % 4 === 0 ? '2' : '1'); }
      else if (k === 'pattern') await p.keyboard.press(j % 3 ? 'c' : 'a');
      await sleep(200); await p.keyboard.press('Enter'); await sleep(450);
    }
    await sleep(3500);
    await shot('11-results'); await overflow('results');
    // CM2041 numeric
    await ev(() => window.PLAN.S.results && document.querySelector('#done').click()); await sleep(600);
    await ev(() => window.PLAN.level('CM2041')); await sleep(1400);
    await ev(() => window.PLAN.select(['T1', 'T4'])); await sleep(900);
    await ev(() => window.PLAN.order('group')); await sleep(900);
    await shot('12-cm2041-selected');
    await ev(() => window.PLAN.start()); await sleep(1400);
    await shot('13-numeric-before');
    await p.fill('#ans', '24.9'); await p.press('#ans', 'Enter'); await sleep(700);
    await shot('14-numeric-slip'); await overflow('slip');
    await p.click('#rvStep'); await sleep(300); await p.click('#rvWork'); await sleep(400);
    await p.evaluate(() => document.querySelector('#shMain').scrollTop = 9999); await sleep(200);
    await shot('15-numeric-worked');
    await p.click('#next'); await sleep(900);
    await p.fill('#ans', '-120'); await p.press('#ans', 'Enter'); await sleep(700);
    await shot('16-numeric-noslip');
    await p.fill('#ans', '-139'); await p.press('#ans', 'Enter'); await sleep(300);
    await p.click('#next'); await sleep(3200);
    await shot('17-results-cm2041');
    if (name === 'phone') {
      await ev(() => window.PLAN.S.results && document.querySelector('#done').click()); await sleep(500);
      await ev(() => { window.PLAN.level('CM2031'); }); await sleep(1400);
      await ev(() => { window.PLAN.clear(); window.PLAN.resetHint(); }); await sleep(600);
      await p.locator('div.room[data-id="epi"]').tap({ position: { x: 6, y: 6 } }); await sleep(400); await p.locator('div.room[data-id="conj"]').tap({ position: { x: 6, y: 6 } }); await sleep(1300);
      await shot('18-touch-hint');
    }
    console.log(name, 'fonts', fonts, '| external requests', ext.length, '| console', errs.length ? errs.join(' || ') : 'none');
    await ctx.close();
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
