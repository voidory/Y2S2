// Screenshots and checks for the built file (../arrows.html), with every non-file request aborted.
// Run from the repo root: node app/prototypes/round3/arrows/shoot.cjs
const { chromium } = require('playwright');
const path = require('path');
const FILE = 'file://' + path.resolve(__dirname, '../arrows.html');
const SHOTS = path.join(__dirname, 'shots');

async function page(b, w, h) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 500 });
  const p = await ctx.newPage();
  p.errs = []; p.ext = [];
  p.on('console', (m) => { if (m.type() === 'error') p.errs.push(m.text()); });
  p.on('pageerror', (e) => p.errs.push('pageerror: ' + e.message));
  await ctx.route('**/*', (r) => { if (!r.request().url().startsWith('file:')) { p.ext.push(r.request().url()); return r.abort(); } return r.continue(); });
  await p.goto(FILE);
  await p.waitForTimeout(3400);
  return { ctx, p };
}
const overflow = (p) => p.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth);
async function shot(p, name, log, opt = {}) {
  await p.screenshot({ path: path.join(SHOTS, name + '.png'), ...opt });
  log.push(`${name}: overflow ${await overflow(p)}px`);
}
const key = async (p, k, ms = 500) => { await p.keyboard.press(k); await p.waitForTimeout(ms); };
const click = async (p, sel, ms = 600) => { const l = p.locator(sel).first(); await l.scrollIntoViewIfNeeded(); await l.click(); await p.waitForTimeout(ms); };
const qkind = (p) => p.evaluate(() => { const s = window.__index.S.session; return s ? s.qs[s.i].k : null; });
async function center(p, sel) { const b = await p.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; }
async function drawArrow(p, from, to, hold) {
  const [x0, y0] = await center(p, from), [x1, y1] = await center(p, to);
  await p.mouse.move(x0, y0); await p.mouse.down();
  await p.mouse.move(x0 + 40, y0 - 30, { steps: 6 });
  await p.mouse.move((x0 + x1) / 2, Math.min(y0, y1) - 60, { steps: 16 });
  await p.mouse.move(x1, y1, { steps: 16 });
  await p.waitForTimeout(250);
  if (hold) await hold();
  await p.mouse.up(); await p.waitForTimeout(900);
}

async function run(b, w, h, tag, log) {
  const ph = w < 500;
  const { ctx, p } = await page(b, w, h);
  await shot(p, `${tag}-home-cm2031`, log, { fullPage: false });
  if (ph) {
    await p.evaluate(() => { const ix = document.querySelector('#index'); ix.scrollTop = document.querySelector('.plist').offsetTop + 260; });
    await p.waitForTimeout(400);
    await shot(p, `${tag}-home-cm2031-scrolled`, log, { fullPage: false });
    await p.evaluate(() => { document.querySelector('#index').scrollTop = 0; });
  }
  await click(p, '.mod[data-mod="cm2041"]', 2600);
  await shot(p, `${tag}-home-cm2041`, log);
  await click(p, '.mod[data-mod="cm2031"]', 2600);
  if (!ph) { // hover a source: the first time, ghost arrows show the drag; then its ribbons light up and the top line says what it connects
    const [x, y] = await center(p, '.end.src[data-id="enolate"]'); await p.mouse.move(x, y); await p.waitForTimeout(1000);
    await shot(p, `${tag}-hint-ghost`, log);
    await p.waitForTimeout(3400);
    await shot(p, `${tag}-hover-source`, log);
    await p.mouse.move(700, 20); await p.waitForTimeout(300);
  } else { // touch: the first tap on a source takes it and shows the ghost arrows once
    await click(p, '.end.src[data-id="base"]', 1000);
    await shot(p, `${tag}-hint-ghost`, log);
    await p.waitForTimeout(3000);
  }
  // one family, then a whole category
  await click(p, '.fam[data-u="enol"]', 900);
  await shot(p, `${tag}-selected-one`, log);
  await click(p, '.cat[data-g="piel"]', 1200);
  await shot(p, `${tag}-selected-category`, log);
  // the structure's gesture: draw an arrow from a source to a sink
  if (!ph) {
    await drawArrow(p, '.end.src[data-id="nu"]', '.end.snk[data-id="clg"]', async () => { await shot(p, `${tag}-drawing-arrow`, log); });
  } else {
    await click(p, '.end.snk[data-id="clg"]', 1000); // tap a sink: everything into C–LG
  }
  await shot(p, `${tag}-selected-arrow`, log);
  await click(p, '.ord', 700);
  await shot(p, `${tag}-ordering-wheel`, log);
  await click(p, '.wheel li[data-i="2"]', 900);
  await p.mouse.click(5, 300); await p.waitForTimeout(300);
  await click(p, '.otog', 800);
  await click(p, '.ax[data-ax="snk"]', 700);
  await shot(p, `${tag}-navigator`, log);
  await key(p, 'Escape', 600);
  await click(p, '.ord', 500); await click(p, '.wheel li[data-i="0"]', 900); await p.mouse.click(5, 300); await p.waitForTimeout(300);
  await click(p, '.len', 700); // 10 → 20 questions, so the pattern questions (after each family's predicts) are reached
  await click(p, '#ticket .start', 1900);
  log.push(`${tag} q1 kind ${await qkind(p)}`);
  await shot(p, `${tag}-q-predict`, log);
  await key(p, 'Space', 1400);
  await key(p, '1', 900);
  await shot(p, `${tag}-q-predict-answered`, log);
  for (let i = 0; i < 20 && (await qkind(p)) !== 'pattern'; i++) {
    await key(p, 'Enter', 700);
    const k = await qkind(p);
    if (k === 'predict') { await key(p, 'Space', 900); await key(p, i % 2 ? '1' : '2', 500); }
  }
  await shot(p, `${tag}-q-pattern`, log);
  log.push(`${tag} pattern reached: ${(await qkind(p)) === 'pattern'}`);
  await key(p, 'e', 1100); // Outside the four: wrong for these families
  await shot(p, `${tag}-q-pattern-answered`, log);
  await key(p, 'Escape', 1500);
  await shot(p, `${tag}-results-mid`, log);
  await p.waitForTimeout(5200);
  await shot(p, `${tag}-results-settled`, log);
  // CM2041 numeric: a slip, then a right answer
  await click(p, '[data-act="done"]', 400);
  await click(p, '.mod[data-mod="cm2041"]', 2600);
  await click(p, '.fam[data-u="T1"]', 400);
  await click(p, '.fam[data-u="T4"]', 700);
  await shot(p, `${tag}-cm2041-selected`, log);
  await click(p, '#ticket .start', 1900);
  await p.fill('#ans', '24.9'); await key(p, 'Enter', 1000);
  await shot(p, `${tag}-q-numeric-slip`, log);
  await click(p, '[data-act="notthis"]', 500);
  await shot(p, `${tag}-q-numeric-notthis`, log);
  await key(p, 'Enter', 900);
  await click(p, '[data-act="rv"][data-t="step"]', 600);
  await p.fill('#ans', '-139'); await key(p, 'Enter', 1000);
  await shot(p, `${tag}-q-numeric-right`, log);
  await key(p, 'Enter', 4200);
  await shot(p, `${tag}-results-cm2041`, log);
  log.push(`${tag} console errors: ${p.errs.length ? p.errs.join(' | ') : 'none'}; external requests blocked: ${p.ext.length}`);
  log.push(`${tag} fonts: ` + await p.evaluate(() => ['Anybody', 'Hanken Grotesk', 'JetBrains Mono', 'Noto Sans', 'KaTeX_Main'].map((f) => f + '=' + document.fonts.check(`16px "${f}"`)).join(' ')));
  await ctx.close();
}

(async () => {
  const b = await chromium.launch();
  const log = [];
  await run(b, 1440, 900, 'd', log);
  await run(b, 390, 844, 'p', log);
  // ordering wheel: a click on each drawn option picks that option (not the front one)
  {
    const { ctx, p } = await page(b, 1440, 900);
    await click(p, '.fam[data-u="enol"]', 700);
    const got = [];
    for (let i = 0; i < 5; i++) {
      await click(p, '.ord', 700);
      const want = await p.evaluate((i) => document.querySelector(`.wheel li[data-i="${i}"]`).id.replace('ord-', ''), i);
      const bb = await p.locator(`.wheel li[data-i="${i}"]`).boundingBox();
      await p.mouse.click(bb.x + 30, bb.y + bb.height / 2); await p.waitForTimeout(700);
      const now = await p.evaluate(() => window.__index.S.order);
      got.push(`${want}:${now === want ? 'ok' : 'got ' + now}`);
      await click(p, '.ord', 600); await click(p, '.wheel li[data-i="2"]', 700); // back to interleaved (front of the drum)
      if (await p.evaluate(() => !!document.querySelector('.wheel'))) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
    }
    log.push('ordering wheel clicks: ' + got.join(' '));
    await ctx.close();
  }
  // reduced motion: a keyboard-only pass with no errors
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await ctx.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await p.goto(FILE); await p.waitForTimeout(1500);
  await p.locator('.cat[data-g="pinu"]').focus(); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Space'); await p.waitForTimeout(200);
  await p.locator('#ticket .start').focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  await p.keyboard.press('Space'); await p.keyboard.press('1'); await p.keyboard.press('Enter'); await p.waitForTimeout(200); await p.keyboard.press('Escape'); await p.waitForTimeout(800);
  log.push(`reduced motion + keyboard: view=${await p.evaluate(() => window.__index.S.view)} errors=${errs.length ? errs.join(' | ') : 'none'}`);
  await ctx.close();
  await b.close();
  console.log(log.join('\n'));
})();
