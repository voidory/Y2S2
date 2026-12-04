// Screenshots, checks and the demo video for the built file (../index.html), with the network blocked.
// Run from the repo root: node app/prototypes/round2/index/shoot.cjs [--video]
const { chromium } = require('playwright');
const path = require('path');
const FILE = 'file://' + path.resolve(__dirname, '../index.html');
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
  await p.waitForTimeout(2200);
  return { ctx, p };
}
const overflow = (p) => p.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth);
async function shot(p, name, log) {
  await p.screenshot({ path: path.join(SHOTS, name + '.png') });
  log.push(`${name}: overflow ${await overflow(p)}px`);
}
const key = async (p, k, ms = 500) => { await p.keyboard.press(k); await p.waitForTimeout(ms); };
const click = async (p, sel, ms = 600) => { await p.locator(sel).first().click(); await p.waitForTimeout(ms); };
const qkind = (p) => p.evaluate(() => { const s = window.__index.S.session; return s ? s.qs[s.i].k : null; });

async function run(b, w, h, tag, log) {
  const { ctx, p } = await page(b, w, h);
  await shot(p, `${tag}-home-cm2031`, log);
  await click(p, '.mod[data-mod="cm2041"]', 1900);
  await shot(p, `${tag}-home-cm2041`, log);
  await click(p, '.mod[data-mod="cm2031"]', 1900);
  // a group selected with the builder showing: Enolates + Nu → C=O
  await click(p, '.fam[data-u="enol"]', 900);
  await shot(p, `${tag}-selected-one-category`, log);
  await click(p, '.cat[data-g="piel"]', 900);
  await click(p, '.fam[data-u="nuco"]', 900);
  await shot(p, `${tag}-selected`, log);
  await click(p, '.ord', 700);
  await shot(p, `${tag}-ordering-wheel`, log);
  await click(p, '.wheel li[data-i="2"]', 900);
  await p.mouse.click(5, 5); await p.waitForTimeout(300);
  await click(p, '.otog', 800);
  await shot(p, `${tag}-navigator`, log);
  await key(p, 'Escape', 600);
  await click(p, '.ord', 500); await click(p, '.wheel li[data-i="0"]', 900); await p.mouse.click(5, 5); await p.waitForTimeout(300);
  await click(p, '#ticket .start', 1800);
  // predict
  log.push(`${tag} q1 kind ${await qkind(p)}`);
  await shot(p, `${tag}-q-predict`, log);
  await key(p, 'Space', 1400);
  await key(p, '1', 900);
  await shot(p, `${tag}-q-predict-answered`, log);
  // walk to a pattern question
  for (let i = 0; i < 8 && (await qkind(p)) !== 'pattern'; i++) {
    await key(p, 'Enter', 700);
    const k = await qkind(p);
    if (k === 'predict') { await key(p, 'Space', 900); await key(p, i % 2 ? '1' : '2', 500); }
  }
  await shot(p, `${tag}-q-pattern`, log);
  await key(p, 'd', 1100); // σ electrophiles: wrong for these families
  await shot(p, `${tag}-q-pattern-answered`, log);
  await key(p, 'Escape', 3200);
  await shot(p, `${tag}-results`, log);
  await p.waitForTimeout(1500);
  await shot(p, `${tag}-results-settled`, log);
  // CM2041 numeric: a slip, then a right answer
  await click(p, '[data-act="done"]', 400);
  await click(p, '.mod[data-mod="cm2041"]', 1900);
  await click(p, '.fam[data-u="T1"]', 400);
  await click(p, '.fam[data-u="T4"]', 700);
  await click(p, '#ticket .start', 1800);
  await p.fill('#ans', '24.9'); await key(p, 'Enter', 1000);
  await shot(p, `${tag}-q-numeric-slip`, log);
  await click(p, '[data-act="notthis"]', 500);
  await shot(p, `${tag}-q-numeric-notthis`, log);
  await key(p, 'Enter', 900);
  await click(p, '[data-act="rv"][data-t="step"]', 600);
  await p.fill('#ans', '-139'); await key(p, 'Enter', 1000);
  await shot(p, `${tag}-q-numeric-right`, log);
  await key(p, 'Enter', 3500);
  await shot(p, `${tag}-results-cm2041`, log);
  log.push(`${tag} console errors: ${p.errs.length ? p.errs.join(' | ') : 'none'}; external requests blocked: ${p.ext.length}`);
  log.push(`${tag} fonts: ` + await p.evaluate(() => ['Anybody', 'Hanken Grotesk', 'JetBrains Mono', 'Noto Sans', 'KaTeX_Main'].map((f) => f + '=' + document.fonts.check(`16px "${f}"`)).join(' ')));
  await ctx.close();
}

async function video(b) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, recordVideo: { dir: path.join(__dirname, '.video'), size: { width: 1440, height: 900 } } });
  await ctx.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  const p = await ctx.newPage();
  await p.goto(FILE); await p.waitForTimeout(2000);
  const hover = async (sel) => { const box = await p.locator(sel).first().boundingBox(); await p.mouse.move(box.x + Math.min(box.width / 2, 120), box.y + box.height / 2, { steps: 6 }); await p.waitForTimeout(120); };
  const tap = async (sel, ms = 700) => { await hover(sel); await p.locator(sel).first().click(); await p.waitForTimeout(ms); };
  await tap('.fam[data-u="enol"]', 800);
  await tap('.cat[data-g="piel"]', 1100);
  await tap('.fam[data-u="nuco"]', 900);
  await tap('.cat[data-g="sigma"]', 1000);
  await tap('.cat[data-g="sigma"]', 1200); // again: add all σ electrophiles
  await tap('.ord', 600); await tap('.wheel li[data-i="1"]', 1100); await p.mouse.click(700, 40); await p.waitForTimeout(300);
  await tap('.ord', 500); await tap('.wheel li[data-i="0"]', 1100); await p.mouse.click(700, 40); await p.waitForTimeout(300);
  const len = await p.locator('.len').boundingBox();
  await p.mouse.move(len.x + len.width / 2, len.y + len.height / 2, { steps: 6 }); await p.mouse.down();
  await p.mouse.move(len.x + len.width / 2 + 80, len.y + len.height / 2, { steps: 14 }); await p.waitForTimeout(250);
  await p.mouse.move(len.x + len.width / 2 + 40, len.y + len.height / 2, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(500);
  await tap('#ticket .start', 1700);
  await p.keyboard.press('Space'); await p.waitForTimeout(1400);
  await p.keyboard.press('1'); await p.waitForTimeout(1400);
  await p.keyboard.press('Enter'); await p.waitForTimeout(1100);
  await p.keyboard.press('Space'); await p.waitForTimeout(1300);
  await p.keyboard.press('2'); await p.waitForTimeout(1400);
  await p.keyboard.press('Enter'); await p.waitForTimeout(1100);
  await p.keyboard.press('Space'); await p.waitForTimeout(1300);
  await p.keyboard.press('1'); await p.waitForTimeout(1500);
  await p.keyboard.press('Escape'); await p.waitForTimeout(4200);
  const v = p.video(); await ctx.close();
  const fs = require('fs'); const src = await v.path(); fs.renameSync(src, path.join(__dirname, 'demo.webm')); fs.rmSync(path.join(__dirname, '.video'), { recursive: true, force: true });
}

(async () => {
  const b = await chromium.launch();
  const log = [];
  if (VIDEO) await video(b);
  else { await run(b, 1440, 900, 'd', log); await run(b, 390, 844, 'p', log); }
  await b.close();
  console.log(log.join('\n'));
})();
