// Captioned demo of the built file (../atlas.html) -> demo.webm, 45-60 s at 1440 x 900.
// The recording script adds a caption strip under the page (the app is shortened by the strip's height, so the caption
// never covers the map or the dock). Every non-file: request is aborted.
// Run from app/:  node prototypes/round4/atlas/video.cjs
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');
const FILE = 'file://' + path.resolve(__dirname, '../atlas.html');

function capInit([strip, size]) {
  const st = document.createElement('style');
  st.textContent = `.app{height:calc(100dvh - ${strip}px)!important}.qv{bottom:${strip}px!important}
    #__cap{position:fixed;left:0;right:0;bottom:0;height:${strip}px;z-index:99999;pointer-events:none;background:#111;color:#f1ede4;
    display:flex;align-items:center;justify-content:center;font:500 ${size}px/1.2 'Hanken Grotesk',system-ui,sans-serif;padding:0 12px;text-align:center}`;
  document.head.appendChild(st);
  const c = document.createElement('div'); c.id = '__cap'; document.body.appendChild(c);
}

(async () => {
  const b = await chromium.launch();
  const dir = path.join(__dirname, '.video');
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, recordVideo: { dir, size: { width: 1440, height: 900 } } });
  let ext = 0; const errs = [];
  await ctx.route('**/*', (r) => { if (r.request().url().startsWith('file:')) return r.continue(); ext++; return r.abort(); });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => { try { localStorage.clear(); localStorage.setItem('atlas4.hinted', 'true'); } catch (e) { /* */ } });
  const t0 = Date.now(), stamps = [];
  const cap = async (t) => { stamps.push(((Date.now() - t0) / 1000).toFixed(1) + 's ' + t); await p.evaluate((t) => { document.getElementById('__cap').textContent = t; }, t); };
  const wait = (ms) => p.waitForTimeout(ms);
  const go = async (x, y, steps = 14) => { await p.mouse.move(x, y, { steps }); };
  const at = (sel) => p.locator(sel).first().boundingBox().then((bx) => ({ x: bx.x + Math.min(bx.width / 2, 60), y: bx.y + bx.height / 2 }));
  const tap = async (sel, ms = 900) => { const c = await at(sel); await go(c.x, c.y); await wait(180); await p.mouse.click(c.x, c.y); await wait(ms); };
  const hover = async (sel, ms = 900) => { const c = await at(sel); await go(c.x, c.y, 18); await wait(ms); };
  const press = async (k, ms = 700) => { await p.keyboard.press(k); await wait(ms); };

  await p.goto(FILE);
  await p.evaluate(capInit, [40, 18]);
  await cap('1 · The 130 reactions of CM2031 as glyphs. Arranged by mechanism: rows = where the electron pair comes from, columns = what takes it');
  await wait(3000);
  await cap('1 · A glyph tilts with the redox change (up = oxidation); a cross-bar means a C–C bond is made. Tall views scroll under their heads');
  await go(600, 500, 8); for (let i = 0; i < 6; i++) { await p.mouse.wheel(0, 90); await wait(160); } await wait(900);
  for (let i = 0; i < 6; i++) { await p.mouse.wheel(0, -90); await wait(110); } await wait(500);
  await cap('2 · Point at a glyph: the readout draws the reaction and shows where it sits in all four arrangements');
  await hover('.gl[data-r="aldol"]', 2600);
  await cap('3 · Select in one view: here the whole enol/enolate row');
  await tap('.lab[data-g="row:en"]', 1800);
  await go(700, 870, 10);
  await cap('4 · Switch to functional group: every glyph flies to its new place; the selection stays lit');
  await tap('.vw[data-v="fg"]', 2400);
  await cap('4 · Rows are oxidation levels (up = oxidation). Each selected reaction draws its track to the class it makes');
  await hover('.gl[data-r="michael"]', 2400);
  await go(700, 870, 10);
  await cap('5 · By disconnection: the motif each reaction leaves in its product');
  await tap('.vw[data-v="dis"]', 2500);
  await cap('5 · By reagent: families × the highest level they touch (the selectivity ladders)');
  await tap('.vw[data-v="rea"]', 2300);
  await cap('Close the key and the map takes the width: the same glyphs glide to a wider layout');
  await tap('#keyt', 2000); await tap('#keyt', 1200);
  await tap('.vw[data-v="mech"]', 1600);
  // a short session with one drill of each new kind (built from the same functions the ticket uses)
  await p.evaluate(() => {
    const a = window.__atlas;
    const tr = a.qsFor('michael').find((q) => q.k === 'translate'); tr.to = 'fg'; tr.key = 't:michael:fg';
    const dc = a.qsFor('aldol').find((q) => q.k === 'disconnect');
    const rt = a.routeFor('aldol', new Set());
    window.__demoQs = [tr, dc, rt];
  });
  await cap('6 · Three new drills. Translate: place this reaction in another view (options from neighbouring groups)');
  await p.evaluate(() => window.__atlas.start(window.__demoQs)); await wait(3000);
  const right = await p.evaluate(() => { const s = window.__atlas.S.session; return s.qs[s.i].opts.findIndex((o) => o.right); });
  await tap(`.ch[data-i="${right}"]`, 3400);
  await press('Enter', 1200);
  await cap('7 · Disconnect: which motif does this product hold, then which reaction makes it');
  await wait(1800);
  const m1 = await p.evaluate(() => { const s = window.__atlas.S.session; return s.qs[s.i].opts.findIndex((o) => o.right); });
  await tap(`#choices .ch[data-i="${m1}"]`, 1800);
  const m2 = await p.evaluate(() => { const s = window.__atlas.S.session; return s.qs[s.i].opts2.findIndex((o) => o.right); });
  await tap(`#choices2 .ch[data-i="${m2}"]`, 3400);
  await press('Enter', 1200);
  await cap('8 · Route (generic, class level): one reagent per step; marked against every path in the lexicon graph');
  await wait(2200);
  for (let j = 0; j < 3; j++) {
    if (await p.evaluate(() => window.__atlas.S.session.st.done)) break;
    const gi = await p.evaluate(() => { const o = window.__atlas.S.session.st.opts; const i = o.findIndex((x) => x.good); return i < 0 ? 0 : i; });
    await tap(`#ropts .ch[data-i="${gi}"]`, 1700);
  }
  await wait(2600);
  await cap('9 · Results animate on the open view: each glyph in the session thickens or thins in turn');
  await press('Enter', 5200);
  const v = p.video(); await ctx.close();
  const raw = await v.path();
  const out = path.join(__dirname, 'demo.webm');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '34', '-deadline', 'realtime', '-cpu-used', '8', '-row-mt', '1', out]);
  fs.rmSync(dir, { recursive: true, force: true });
  await b.close();
  const dur = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out]).toString().trim();
  console.log('demo.webm', dur, 's; external requests blocked:', ext, '; errors:', errs.length ? errs.join(' | ') : 'none', '\n' + stamps.join('\n'));
})();
