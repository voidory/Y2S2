// Screenshots and checks for the built file (../lines.html), with every non-file request aborted.
// Run from the repo root: node app/prototypes/round3/lines/shoot.cjs
const { chromium } = require('playwright');
const path = require('path');
const FILE = 'file://' + path.resolve(__dirname, '../lines.html');
const SHOTS = path.join(__dirname, 'shots');

async function page(b, w, h) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 500, isMobile: false });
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
async function shot(p, name, log) { await p.screenshot({ path: path.join(SHOTS, name + '.png') }); log.push(`${name}: overflow ${await overflow(p)}px`); }
const key = async (p, k, ms = 500) => { await p.keyboard.press(k); await p.waitForTimeout(ms); };
const vis = (p, sel) => p.locator(sel).filter({ visible: true }).first();
const click = async (p, sel, ms = 600) => { const l = vis(p, sel); await l.scrollIntoViewIfNeeded(); await l.click(); await p.waitForTimeout(ms); };
const qkind = (p) => p.evaluate(() => { const s = window.__lines.S.session; return s ? s.qs[s.i].k : null; });
const center = async (l) => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };

async function dragAlong(p, phone, g, fromU, toU) {
  if (!phone) { // along the line on the network
    const [x0, y0] = await center(p.locator(`#map g.stn[data-u="${fromU}"] .cap`)), [x1, y1] = await center(p.locator(`#map g.stn[data-u="${toU}"] .cap`));
    await p.mouse.move(x0, y0); await p.mouse.down(); await p.mouse.move(x1, y1, { steps: 18 }); await p.waitForTimeout(250);
    return async () => { await p.mouse.up(); };
  }
  const t0 = p.locator(`#map .sl[data-g="${g}"] .row:has([data-u="${fromU}"]) .tk`), t1 = p.locator(`#map .sl[data-g="${g}"] .row:has([data-u="${toU}"]) .tk`);
  await t0.scrollIntoViewIfNeeded();
  const [x0, y0] = await center(t0), [, y1] = await center(t1);
  await p.mouse.move(x0, y0); await p.mouse.down(); await p.mouse.move(x0, y1, { steps: 14 }); await p.waitForTimeout(250);
  return async () => { await p.mouse.up(); };
}

async function run(b, w, h, tag, log) {
  const phone = w < 500;
  const { ctx, p } = await page(b, w, h);
  await shot(p, `${tag}-01-home-cm2031`, log);
  await click(p, '.mod[data-mod="cm2041"]', 2600);
  await shot(p, `${tag}-02-home-cm2041`, log);
  await click(p, '.mod[data-mod="cm2031"]', 2800);
  // one station, then a whole line, then an interchange ring
  await click(p, '#map button.st[data-u="enol"]', 900);
  if (!phone) { await p.hover('#map button.st[data-u="nuco"]'); await p.waitForTimeout(400); }
  await shot(p, `${tag}-03-one-station`, log);
  await click(p, '#map button[data-act="line"][data-g="piel"]', 1300);
  await shot(p, `${tag}-04-whole-line`, log);
  await click(p, '#map button[data-act="line"][data-g="piel"]', 900); // and off again
  await click(p, '#map button.xl[data-u="x:nuco>out"]', 900);
  // drag along line D for a stretch (mid-drag preview, then committed)
  const up = await dragAlong(p, phone, 'sigma', 'sn2', 'elim');
  await shot(p, `${tag}-05-drag-preview`, log);
  await up(); await p.waitForTimeout(1000);
  await shot(p, `${tag}-06-stretch-selected`, log);
  await click(p, '.ord', 700);
  await shot(p, `${tag}-07-ordering-wheel`, log);
  await click(p, '.wheel li[data-i="2"]', 1000);
  await p.mouse.click(w - 5, phone ? 5 : 70); await p.waitForTimeout(300);
  await click(p, '.otog', 900);
  await shot(p, `${tag}-08-navigator`, log);
  await key(p, 'Escape', 600);
  await click(p, '.ord', 500); await click(p, '.wheel li[data-i="0"]', 900); await p.mouse.click(w - 5, phone ? 5 : 70); await p.waitForTimeout(300);
  await click(p, '#ticket .start', 1900);
  log.push(`${tag} q1 kind ${await qkind(p)}`);
  await shot(p, `${tag}-09-q-predict`, log);
  await key(p, 'Space', 1400); await key(p, '1', 900);
  await shot(p, `${tag}-10-q-predict-answered`, log);
  for (let i = 0; i < 10 && (await qkind(p)) !== 'pattern'; i++) {
    await key(p, 'Enter', 700);
    const k = await qkind(p);
    if (k === 'predict') { await key(p, 'Space', 900); await key(p, i % 2 ? '1' : '2', 500); }
  }
  await shot(p, `${tag}-11-q-pattern`, log);
  await key(p, 'a', 1100); // acid–base: wrong for every family with questions
  await shot(p, `${tag}-12-q-pattern-answered`, log);
  await key(p, 'Escape', 1400);
  await shot(p, `${tag}-13-results-mid`, log);
  await p.waitForTimeout(4500);
  await shot(p, `${tag}-14-results-settled`, log);
  // CM2041 numeric: a slip, then a right answer
  await click(p, '[data-act="done"]', 400);
  await click(p, '.mod[data-mod="cm2041"]', 2600);
  await click(p, '#map button[data-u="T1"]', 400);
  await click(p, '#map button[data-u="T4"]', 800);
  await shot(p, `${tag}-15-cm2041-selected`, log);
  await click(p, '#ticket .start', 1900);
  await p.fill('#ans', '24.9'); await key(p, 'Enter', 1000);
  await shot(p, `${tag}-16-q-numeric-slip`, log);
  await click(p, '[data-act="notthis"]', 500);
  await key(p, 'Enter', 900);
  await click(p, '[data-act="rv"][data-t="step"]', 600);
  await p.fill('#ans', '-139'); await key(p, 'Enter', 1000);
  await shot(p, `${tag}-17-q-numeric-right`, log);
  await key(p, 'Enter', 4000);
  await shot(p, `${tag}-18-results-cm2041`, log);
  log.push(`${tag} console errors: ${p.errs.length ? p.errs.join(' | ') : 'none'}; external requests blocked: ${p.ext.length}`);
  log.push(`${tag} fonts: ` + await p.evaluate(() => ['Anybody', 'Hanken Grotesk', 'JetBrains Mono', 'Noto Sans', 'KaTeX_Main'].map((f) => f + '=' + document.fonts.check(`16px "${f}"`)).join(' ')));
  await ctx.close();
}

(async () => {
  const b = await chromium.launch();
  const log = [];
  const only = process.argv[2];
  if (!only || only === 'd') await run(b, 1440, 900, 'd', log);
  if (!only || only === 'p') await run(b, 390, 844, 'p', log);
  await b.close();
  console.log(log.join('\n'));
})();
