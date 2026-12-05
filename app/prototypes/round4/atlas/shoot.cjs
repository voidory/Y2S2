// Screenshots and checks for the built file (../atlas.html), with every non-file: request aborted and counted.
// Run from app/ (where playwright is installed):  node prototypes/round4/atlas/shoot.cjs
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const FILE = 'file://' + path.resolve(__dirname, '../atlas.html');
const SHOTS = path.join(__dirname, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });

async function page(b, w, h, extra = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...extra });
  const p = await ctx.newPage();
  p.errs = []; p.ext = [];
  p.on('console', (m) => { if (m.type() === 'error') p.errs.push(m.text()); });
  p.on('pageerror', (e) => p.errs.push('pageerror: ' + e.message));
  await ctx.route('**/*', (r) => { if (!r.request().url().startsWith('file:')) { p.ext.push(r.request().url()); return r.abort(); } return r.continue(); });
  await p.addInitScript(() => { try { if (!sessionStorage.getItem('x')) { localStorage.clear(); localStorage.setItem('atlas4.hinted', 'true'); sessionStorage.setItem('x', '1'); } } catch (e) { /* */ } });
  await p.goto(FILE);
  await p.waitForTimeout(2600);
  return { ctx, p };
}
const overflow = (p) => p.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth);
const hidden = (p) => p.evaluate(() => { const m = document.querySelector('#map'); return m && document.querySelector('#qv').hidden && innerWidth > 760 ? m.scrollHeight - m.clientHeight : 0; });
async function shot(p, name, log) {
  await p.screenshot({ path: path.join(SHOTS, name + '.png') });
  log.push(`${name}: overflow ${await overflow(p)}px, map hidden ${await hidden(p)}px${p.errs.length ? ' ERRORS ' + p.errs.join(' | ') : ''}`);
}
// smallest rendered size of names (classes, motifs, reagent families, rows) and of heads (view words, columns, bands, tiers)
const minSizes = (p) => p.evaluate(() => {
  const vis = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.offsetParent && getComputedStyle(e).display !== 'none');
  const min = (sel) => { const v = vis(sel).map((e) => parseFloat(getComputedStyle(e).fontSize)); return v.length ? Math.min(...v) : null; };
  return { names: min('#map .lab.node, #map .motif .nm, #map .lab.rch, #map .lab.detc, #map .lb'), heads: min('#views .vw, #map .lab.rowh, #map .lab.colh, #map .lab.bandh, #map .lab.tierh, #map .ph') };
});
async function wheelCheck(p, log, tag) {
  const out = [];
  for (let i = 0; i < 5; i++) {
    await p.locator('[data-act="wheel"]').first().click(); await p.waitForTimeout(700);
    await p.locator(`.wheel li[data-i="${i}"]`).click(); await p.waitForTimeout(700);
    out.push(`${i}:${await p.evaluate(() => window.__atlas.S.order)}`);
    await p.mouse.click(5, 300); await p.waitForTimeout(300);
  }
  log.push(`${tag} wheel clicks (option index: order chosen): ${out.join(' ')}`);
}
const key = async (p, k, ms = 500) => { await p.keyboard.press(k); await p.waitForTimeout(ms); };
const click = async (p, sel, ms = 700) => { await p.locator(sel).first().click(); await p.waitForTimeout(ms); };
const qkind = (p) => p.evaluate(() => { const s = window.__atlas.S.session; return s ? s.qs[s.i].k : null; });
const ticket = (p) => p.evaluate(() => (document.querySelector('#ticket .sent') ? document.querySelector('#ticket .sent').textContent.replace(/\s+/g, ' ').trim() : ''));
const view = (p, v, ms = 1300) => p.evaluate((v) => document.querySelector(`.vw[data-v="${v}"]`).click(), v).then(() => p.waitForTimeout(ms));

async function run(b, w, h, tag, log, full) {
  const ph = w <= 760;
  const { ctx, p } = await page(b, w, h, ph ? { hasTouch: true, isMobile: true } : {});
  for (const v of ['mech', 'fg', 'dis', 'rea']) {
    await view(p, v);
    await shot(p, `${tag}-view-${v}`, log);
    log.push(`${tag} ${v} min font sizes (px): ${JSON.stringify(await minSizes(p))}`);
  }
  if (!full) { log.push(`${tag} console errors: ${p.errs.length ? p.errs.join(' | ') : 'none'}; external requests blocked: ${p.ext.length}`); await ctx.close(); return; }
  await view(p, 'mech');
  if (!ph) { await p.hover('.gl[data-r="aldol"]'); await p.waitForTimeout(500); await shot(p, `${tag}-hover-glyph`, log); }
  // select the enolate row in mechanism, then switch and see where it lands
  await click(p, ':is(.lab,.ph,.lb)[data-g="row:en"]', 900);
  log.push(`${tag} ticket (enol row): ${await ticket(p)}`);
  await shot(p, `${tag}-sel-mech-enol-row`, log);
  if (!ph) { await p.mouse.move(5, 5); await p.waitForTimeout(400); }
  await p.evaluate(() => document.querySelector('.vw[data-v="fg"]').click()); await p.waitForTimeout(330);
  await shot(p, `${tag}-switch-midflight`, log);
  await p.waitForTimeout(1100);
  await shot(p, `${tag}-sel-lands-fg`, log);
  await view(p, 'dis'); await shot(p, `${tag}-sel-lands-dis`, log);
  await view(p, 'rea'); await shot(p, `${tag}-sel-lands-rea`, log);
  await view(p, 'fg');
  await click(p, '[data-act="clear"]', 700);
  await click(p, ':is(.lab,.ph,.lb)[data-g="node:ketone"]', 900);
  log.push(`${tag} ticket (what a ketone can become): ${await ticket(p)}`);
  await shot(p, `${tag}-sel-fg-ketone-out`, log);
  // ordering wheel
  await click(p, '[data-act="wheel"]', 800);
  await shot(p, `${tag}-ordering-wheel`, log);
  await p.mouse.click(5, 300); await p.waitForTimeout(400);
  await wheelCheck(p, log, tag);
  // a session with every drill kind: three reactions, ordered by kind, all questions
  await click(p, '[data-act="clear"]', 700);
  await p.evaluate(() => { const a = window.__atlas; a.S.order = 'kind'; a.S.cap = 'all'; });
  for (const id of ['aldol', 'wittig', 'michael']) await click(p, `.gl[data-r="${id}"]`, 300);
  await p.mouse.move(5, 5);
  log.push(`${tag} ticket (three glyphs): ${await ticket(p)}`);
  await click(p, '[data-act="start"]', 1800);
  const seen = new Set();
  for (let i = 0; i < 16; i++) {
    const k = await qkind(p); if (!k) break;
    const first = !seen.has(k); seen.add(k);
    if (first) await shot(p, `${tag}-q-${k}`, log);
    if (['predict', 'reagent', 'rule'].includes(k)) { await key(p, 'Space', 900); await key(p, i % 3 ? '1' : '2', 900); }
    else if (k === 'translate') { const right = await p.evaluate(() => { const s = window.__atlas.S.session; return s.qs[s.i].opts.findIndex((o) => o.right); }); await key(p, 'abcde'[i % 2 ? right : (right + 1) % 5], 1000); }
    else if (k === 'disconnect') { await key(p, 'a', 900); if (first) await shot(p, `${tag}-q-disconnect-part2`, log); await key(p, 'b', 1000); }
    else if (k === 'route') {
      // take a valid step each time where there is one (the app knows which steps still reach the target)
      for (let j = 0; j < 3; j++) {
        if (await p.evaluate(() => window.__atlas.S.session.st.done)) break;
        const gi = await p.evaluate(() => { const o = window.__atlas.S.session.st.opts; const i = o.findIndex((x) => x.good); return i < 0 ? 0 : i; });
        await key(p, 'abcde'[gi], 800);
        if (j === 0 && first) await shot(p, `${tag}-q-route-step2`, log);
      }
    }
    await p.waitForTimeout(400);
    if (first) await shot(p, `${tag}-q-${k}-answered`, log);
    await key(p, 'Enter', 1000);
  }
  await p.waitForTimeout(900);
  await shot(p, `${tag}-results-mid`, log);
  await p.waitForTimeout(3600);
  await shot(p, `${tag}-results-settled`, log);
  log.push(`${tag} drill kinds seen: ${[...seen].join(', ')}`);
  log.push(`${tag} console errors: ${p.errs.length ? p.errs.join(' | ') : 'none'}; external requests blocked: ${p.ext.length}`);
  log.push(`${tag} fonts: ` + await p.evaluate(() => ['Anybody', 'Hanken Grotesk', 'JetBrains Mono', 'Noto Sans'].map((f) => f + '=' + document.fonts.check(`16px "${f}"`)).join(' ')));
  await ctx.close();
}

(async () => {
  const b = await chromium.launch();
  const log = [];
  try {
    await run(b, 1440, 900, 'd1440', log, true);
    await run(b, 1366, 660, 'd1366', log, true);
    await run(b, 1280, 700, 'd1280', log, false);
    await run(b, 390, 844, 'p390', log, true);
  } catch (e) { log.push('FAILED: ' + e.message.split('\n')[0]); }
  await b.close();
  console.log(log.join('\n'));
})();
