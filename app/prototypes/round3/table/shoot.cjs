// Screenshots, checks and the demo video for the built file (../table.html), with every non-file: request aborted.
// Run from the repo root: node app/prototypes/round3/table/shoot.cjs [--video]
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const FILE = 'file://' + path.resolve(__dirname, '../table.html');
const SHOTS = path.join(__dirname, 'shots');
const VIDEO = process.argv.includes('--video');

async function page(b, w, h, extra = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...extra });
  const p = await ctx.newPage();
  p.errs = []; p.ext = [];
  p.on('console', (m) => { if (m.type() === 'error') p.errs.push(m.text()); });
  p.on('pageerror', (e) => p.errs.push('pageerror: ' + e.message));
  await ctx.route('**/*', (r) => { if (!r.request().url().startsWith('file:')) { p.ext.push(r.request().url()); return r.abort(); } return r.continue(); });
  await p.goto(FILE);
  await p.waitForTimeout(3200);
  return { ctx, p };
}
const overflow = (p) => p.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth);
// how much of the map is hidden (scrolled out under the dock); 0 = the whole sheet is visible
const hidden = (p) => p.evaluate(() => { const m = document.querySelector('#map'); return m && !document.querySelector('#qv:not([hidden])') ? m.scrollHeight - m.clientHeight : 0; });
async function shot(p, name, log) {
  await p.screenshot({ path: path.join(SHOTS, name + '.png') });
  log.push(`${name}: overflow ${await overflow(p)}px, map hidden under dock ${await hidden(p)}px${p.errs.length ? ' ERRORS ' + p.errs.join(' | ') : ''}`);
}
// smallest rendered size of family labels and of heads
const minSizes = (p) => p.evaluate(() => {
  const vis = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.offsetParent && getComputedStyle(e).display !== 'none');
  const min = (sel) => { const v = vis(sel).map((e) => parseFloat(getComputedStyle(e).fontSize)); return v.length ? Math.min(...v) : null; };
  return { labels: min('#map .seg .full'), heads: min('#map .hn, #map .brk .bn, #map .brk .bl, #map .dh') };
});
// click each ordering in the wheel and read back the choice
async function wheelCheck(p, log, tag) {
  const out = [];
  for (let i = 0; i < 5; i++) {
    await p.locator('.ord').first().click(); await p.waitForTimeout(700);
    const want = await p.evaluate((i) => document.querySelectorAll('.wheel li')[i].textContent.split(' ')[0] + (document.querySelectorAll('.wheel li')[i].textContent.split(' ')[1] || ''), i);
    await p.locator(`.wheel li[data-i="${i}"]`).click(); await p.waitForTimeout(700);
    const got = await p.evaluate(() => window.__table.S.order);
    out.push(`${i}:${got}`);
    await p.mouse.click(5, 300); await p.waitForTimeout(300);
  }
  log.push(`${tag} wheel clicks (option index: order chosen): ${out.join(' ')}`);
}
const key = async (p, k, ms = 500) => { await p.keyboard.press(k); await p.waitForTimeout(ms); };
const click = async (p, sel, ms = 700) => { await p.locator(sel).first().click(); await p.waitForTimeout(ms); };
const qkind = (p) => p.evaluate(() => { const s = window.__table.S.session; return s ? s.qs[s.i].k : null; });
const ticket = (p) => p.evaluate(() => document.querySelector('#ticket .sent') ? document.querySelector('#ticket .sent').textContent.replace(/\s+/g, ' ').trim() : '');
// centre of the cell at (row, column), from the head rectangles
async function cell(p, r, c) {
  return p.evaluate(([r, c]) => {
    const rb = document.querySelector(`.rh[data-r="${r}"]`).getBoundingClientRect(), cb = document.querySelector(`.chd[data-c="${c}"]`).getBoundingClientRect();
    return { x: cb.left + cb.width / 2, y: rb.top + rb.height / 2 };
  }, [r, c]);
}
async function mouseDrag(p, a, b, mid) {
  await p.mouse.move(a.x, a.y); await p.mouse.down();
  await p.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 8 });
  await p.mouse.move(b.x, b.y, { steps: 10 }); await p.waitForTimeout(200);
  if (mid) await mid();
  await p.mouse.up(); await p.waitForTimeout(900);
}
async function touchDrag(p, a, b, mid) {
  const cdp = await p.context().newCDPSession(p);
  const t = (type, pt) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pt ? [{ x: pt.x, y: pt.y }] : [] });
  await t('touchStart', a);
  for (let i = 1; i <= 12; i++) { await t('touchMove', { x: a.x + (b.x - a.x) * i / 12, y: a.y + (b.y - a.y) * i / 12 }); await p.waitForTimeout(16); }
  await p.waitForTimeout(200);
  if (mid) await mid();
  await t('touchEnd'); await p.waitForTimeout(900);
}

async function run(b, w, h, tag, log) {
  const ph = tag === 'p';
  const { ctx, p } = await page(b, w, h, ph ? { hasTouch: true, isMobile: true } : {});
  await shot(p, `${tag}-home-cm2031`, log);
  log.push(`${tag} min font sizes (px): ${JSON.stringify(await minSizes(p))}`);
  if (ph) { // crowded cell: lone pair × C–LG opens a list of its families
    const c = await cell(p, 'n', 'LG');
    await p.touchscreen.tap(c.x, c.y - 30); await p.waitForTimeout(600);
    log.push(`${tag} picker open: ${await p.evaluate(() => !!window.__table.picker())}`);
    await shot(p, `${tag}-crowded-cell-picker`, log);
    await p.locator('.pk[data-u="sn2"]').tap(); await p.waitForTimeout(700);
    await shot(p, `${tag}-crowded-cell-picked`, log);
    await p.locator('.pkx').tap(); await p.waitForTimeout(500);
    await click(p, '[data-act="clear"]', 700);
  }
  await click(p, '.mod[data-mod="cm2041"]', 2600);
  await shot(p, `${tag}-home-cm2041`, log);
  log.push(`${tag} min font sizes CM2041 (px): ${JSON.stringify(await minSizes(p))}`);
  await click(p, '.mod[data-mod="cm2031"]', 2600);
  if (!ph) { const c = await cell(p, 'pi', 'E'); await p.mouse.move(c.x, c.y, { steps: 4 }); await p.waitForTimeout(400); await shot(p, `${tag}-hover-cell`, log); }
  // one family
  await click(p, '.seg[data-u="enol"]', 1000);
  log.push(`${tag} ticket (one family): ${await ticket(p)}`);
  await shot(p, `${tag}-selected-one-family`, log);
  // a whole category: the bracket beside the three π-source rows
  await click(p, '.brk[data-g="pinu"]', 1100);
  log.push(`${tag} ticket (category): ${await ticket(p)}`);
  await shot(p, `${tag}-selected-whole-category`, log);
  // drag a range: carbon Nu..hydride × C=O..C=O+LG
  const a = await cell(p, 'C', 'CO'), z = await cell(p, 'Hm', 'COLG');
  const midShot = async () => shot(p, `${tag}-drag-range-live`, log);
  if (ph) await touchDrag(p, a, z, midShot); else await mouseDrag(p, a, z, midShot);
  log.push(`${tag} ticket (after range): ${await ticket(p)}`);
  await shot(p, `${tag}-selected-range`, log);
  // ordering wheel
  await click(p, '.ord', 800);
  await shot(p, `${tag}-ordering-wheel`, log);
  await click(p, '.wheel li[data-i="2"]', 900);
  await p.mouse.click(5, 300); await p.waitForTimeout(400);
  await wheelCheck(p, log, tag);
  await click(p, '.ord', 500); await click(p, '.wheel li[data-i="2"]', 900); await p.mouse.click(5, 300); await p.waitForTimeout(400);
  // a row from its head, on its own
  await click(p, '[data-act="clear"]', 900);
  await click(p, '.rh[data-r="en"]', 1000);
  log.push(`${tag} ticket (row): ${await ticket(p)}`);
  await shot(p, `${tag}-selected-row`, log);
  await click(p, '.chd[data-c="CO"]', 1000);
  log.push(`${tag} ticket (row + column): ${await ticket(p)}`);
  // navigator, by category then by sink
  await click(p, '.otog', 900);
  await shot(p, `${tag}-navigator`, log);
  await click(p, '.nb[data-by="col"]', 900);
  await shot(p, `${tag}-navigator-by-sink`, log);
  await click(p, '.nb[data-by="cat"]', 500);
  await key(p, 'Escape', 700);
  // session: enol row + C=O column, interleaved
  await click(p, '.ord', 500); await click(p, '.wheel li[data-i="0"]', 900); await p.mouse.click(5, 300); await p.waitForTimeout(400);
  await click(p, '#ticket .start', 2000);
  log.push(`${tag} q1 kind ${await qkind(p)}`);
  await shot(p, `${tag}-q-predict`, log);
  await key(p, 'Space', 1500);
  await key(p, '1', 1000);
  await shot(p, `${tag}-q-predict-answered`, log);
  for (let i = 0; i < 8 && (await qkind(p)) !== 'pattern'; i++) {
    await key(p, 'Enter', 800);
    const k = await qkind(p);
    if (k === 'predict') { await key(p, 'Space', 1000); await key(p, i % 2 ? '1' : '2', 600); }
  }
  await shot(p, `${tag}-q-pattern`, log);
  await key(p, 'd', 1200); // σ electrophiles: wrong for these families
  await shot(p, `${tag}-q-pattern-answered`, log);
  await key(p, 'Escape', 1700);
  await shot(p, `${tag}-results-mid`, log);
  await p.waitForTimeout(3600);
  await shot(p, `${tag}-results-settled`, log);
  // CM2041 numeric: a slip, then a right answer
  log.push(`${tag} before done: ${await p.evaluate(() => window.__table.S.view)}`);
  await click(p, '[data-act="done"]', 400);
  log.push(`${tag} after done: ${await p.evaluate(() => window.__table.S.view)}`);
  await click(p, '.mod[data-mod="cm2041"]', 2600);
  log.push(`${tag} after mod: ${await p.evaluate(() => window.__table.S.view + ' ' + window.__table.S.mod)}`);
  await click(p, '.chd[data-c="computation"]', 1000);
  log.push(`${tag} ticket (CM2041 column): ${await ticket(p)}`);
  await shot(p, `${tag}-cm2041-column`, log);
  await click(p, '#ticket .start', 2000);
  await p.fill('#ans', '24.9'); await key(p, 'Enter', 1100);
  await shot(p, `${tag}-q-numeric-slip`, log);
  await click(p, '[data-act="notthis"]', 600);
  await shot(p, `${tag}-q-numeric-notthis`, log);
  await key(p, 'Enter', 1000);
  await click(p, '[data-act="rv"][data-t="step"]', 700);
  await p.fill('#ans', '-139'); await key(p, 'Enter', 1100);
  await shot(p, `${tag}-q-numeric-right`, log);
  await key(p, 'Enter', 3800);
  await shot(p, `${tag}-results-cm2041`, log);
  log.push(`${tag} console errors: ${p.errs.length ? p.errs.join(' | ') : 'none'}; external requests blocked: ${p.ext.length}`);
  log.push(`${tag} fonts: ` + await p.evaluate(() => ['Anybody', 'Hanken Grotesk', 'JetBrains Mono', 'Noto Sans', 'KaTeX_Main'].map((f) => f + '=' + document.fonts.check(`16px "${f}"`)).join(' ')));
  await ctx.close();
}

/* ------------------------------------------------------------------ demo video with captions */
// The recording script (not the app) adds a caption strip under the page: the app is shortened by the strip's height,
// so the caption never covers the table or the dock. The phone clip is padded into the same frame and appended with ffmpeg.
function capInit([strip, size]) {
  const st = document.createElement('style');
  st.textContent = `.app{height:calc(100dvh - ${strip}px)!important}.qv{bottom:${strip}px!important}
    #__cap{position:fixed;left:0;right:0;bottom:0;height:${strip}px;z-index:99999;pointer-events:none;background:#111;color:#f1ede4;
    display:flex;align-items:center;justify-content:center;font:500 ${size}px/1.2 'Hanken Grotesk',system-ui,sans-serif;padding:0 12px;text-align:center}`;
  document.head.appendChild(st);
  const c = document.createElement('div'); c.id = '__cap'; document.body.appendChild(c);
}
async function video(b) {
  const { execFileSync } = require('child_process');
  const dir = path.join(__dirname, '.video');
  const rec = async (w, h, extra = {}) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, recordVideo: { dir, size: { width: w, height: h } }, ...extra });
    await ctx.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    const p = await ctx.newPage();
    await p.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
    return { ctx, p };
  };
  const t0 = Date.now(), stamps = [];
  const { ctx, p } = await rec(1440, 900);
  const cap = async (t) => { stamps.push(((Date.now() - t0) / 1000).toFixed(1) + 's ' + t); await p.evaluate((t) => { document.getElementById('__cap').textContent = t; }, t); };
  await p.goto(FILE);
  await p.evaluate(capInit, [40, 18]);
  await cap('1 · The course as a table: rows say where the electron pair comes from, columns say what takes it');
  await p.waitForTimeout(3300);
  const go = async (x, y, steps = 14) => { await p.mouse.move(x, y, { steps }); };
  const at = (sel) => p.locator(sel).first().boundingBox().then((bx) => ({ x: bx.x + Math.min(bx.width / 2, 90), y: bx.y + bx.height / 2 }));
  const tap = async (sel, ms = 900) => { const c = await at(sel); await go(c.x, c.y); await p.waitForTimeout(200); await p.mouse.click(c.x, c.y); await p.waitForTimeout(ms); };
  await cap('2 · Hover a cell: the corner reads out source → sink and what is filed there');
  let c = await cell(p, 'pi', 'E'); await go(c.x, c.y, 20); await p.waitForTimeout(1300);
  c = await cell(p, 'en', 'CO'); await go(c.x, c.y, 16); await p.waitForTimeout(1100);
  await cap('3 · Tap a family to add it: its reactions are the squares in its cells');
  await tap('.seg[data-u="enol"]', 1500);
  await cap('4 · Tap a category bracket to add the whole category');
  await tap('.brk[data-g="piel"]', 1700);
  await cap('5 · Drag across the table to add a block of sources × sinks, like a spreadsheet range');
  const a = await cell(p, 'n', 'LG'), z = await cell(p, 'C', 'E');
  await go(a.x, a.y, 12); await p.waitForTimeout(250); await p.mouse.down();
  await go((a.x + z.x) / 2, (a.y + z.y) / 2, 22); await p.waitForTimeout(250); await go(z.x, z.y, 22); await p.waitForTimeout(1100);
  await p.mouse.up(); await p.waitForTimeout(1300);
  await cap('5 · Or tap a row head: everything with that source');
  await tap('.rh[data-r="ar"]', 1500);
  await cap('6 · The sentence is the session: turn the order word (here to weakest first); the queue reorders');
  await tap('.ord', 900); await tap('.wheel li[data-i="2"]', 1300); await p.mouse.move(700, 300, { steps: 6 }); await p.mouse.click(700, 300); await p.waitForTimeout(500);
  await cap('7 · Start: the first family\'s cell grows into the question');
  await tap('#ticket .start', 1800);
  await cap('8 · Predict the product on paper, reveal, mark yourself');
  await p.keyboard.press('Space'); await p.waitForTimeout(1400);
  await p.keyboard.press('1'); await p.waitForTimeout(1500);
  await p.keyboard.press('Enter'); await p.waitForTimeout(900);
  const answer = async (key, ms) => { const k = await qkind(p);
    if (k === 'predict') { await p.keyboard.press('Space'); await p.waitForTimeout(1300); await p.keyboard.press(key); }
    else if (k === 'pattern') { await p.keyboard.press(await p.evaluate((right) => { const s = window.__table.S.session, e = s.qs[s.i].e, i = window.DATA.cm2031.categories.findIndex((c) => c.id === e.cat); return 'abcde'[right ? i : (i + 3) % 5]; }, key === '1')); }
    await p.waitForTimeout(ms); };
  await cap('8 · Second question: missed');
  await answer('2', 1500); await p.keyboard.press('Enter'); await p.waitForTimeout(900);
  await cap('8 · Third: the feedback also shows where the reaction is filed in the table');
  await answer('1', 2600);
  await cap('9 · Back on the table: each reaction is stamped in its cell, then its family re-weights');
  await p.keyboard.press('Escape'); await p.waitForTimeout(4600);
  const v = p.video(); await ctx.close();
  const main = await v.path();
  // phone clip
  const { ctx: c2, p: p2 } = await rec(390, 844, { hasTouch: true, isMobile: true });
  await p2.goto(FILE); await p2.evaluate(capInit, [44, 14]);
  await p2.evaluate(() => { document.getElementById('__cap').textContent = '10 · Phone: codes in the cells; drag a range with a finger'; });
  await p2.waitForTimeout(1900);
  const a2 = await p2.evaluate(() => { const r = document.querySelector('.rh[data-r="pi"]').getBoundingClientRect(), c = document.querySelector('.chd[data-c="E"]').getBoundingClientRect(); return { x: c.left + c.width / 2, y: r.top + 6 }; });
  const z2 = await p2.evaluate(() => { const r = document.querySelector('.rh[data-r="en"]').getBoundingClientRect(), c = document.querySelector('.chd[data-c="LG"]').getBoundingClientRect(); return { x: c.left + c.width / 2, y: r.top + r.height / 2 }; });
  await touchDrag(p2, a2, z2, () => p2.waitForTimeout(800));
  await p2.waitForTimeout(1200);
  const v2 = p2.video(); await c2.close();
  const phone = await v2.path();
  const out = path.join(__dirname, 'demo.webm');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', main, '-i', phone, '-filter_complex',
    '[0:v]scale=1440:900,setsar=1,fps=25[a];[1:v]scale=-2:900,pad=1440:900:(ow-iw)/2:0:color=0xf1ede4,setsar=1,fps=25[b];[a][b]concat=n=2:v=1:a=0[v]',
    '-map', '[v]', '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '34', '-deadline', 'realtime', '-cpu-used', '8', '-row-mt', '1', out]);
  fs.rmSync(dir, { recursive: true, force: true });
  const dur = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out]).toString().trim();
  console.log('demo.webm', dur, 's\n' + stamps.join('\n'));
}

(async () => {
  const b = await chromium.launch();
  const log = [];
  if (VIDEO) await video(b);
  else { try { await run(b, 1440, 900, 'd', log); await run(b, 390, 844, 'p', log); } catch (e) { log.push('FAILED: ' + e.message.split('\n')[0]); } }
  await b.close();
  console.log(log.join('\n'));
})();
