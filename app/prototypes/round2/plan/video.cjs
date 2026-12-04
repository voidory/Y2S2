// Records demo.webm (1440×900) of the main interactions on the built file, network blocked.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const FILE = 'file://' + path.resolve(__dirname, '../plan.html');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const dir = path.join(__dirname, 'vid-tmp'); fs.rmSync(dir, { recursive: true, force: true });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, recordVideo: { dir, size: { width: 1440, height: 900 } } });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.route('**/*', r => r.request().url().startsWith('file:') || r.request().url().startsWith('data:') ? r.continue() : r.abort());
  await p.goto(FILE); await sleep(2600);
  const box = async sel => { const r = await p.locator(sel).first().boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2, r]; };
  const click = async (sel, dy = 0) => { const [x, y] = await box(sel); await p.mouse.move(x, y + dy, { steps: 14 }); await sleep(150); await p.mouse.click(x, y + dy); };
  // a whole wing, then one room
  await click('.wingname[data-wing="piel"]'); await sleep(900);
  await click('.room[data-id="enol"]', 60); await sleep(900);
  // a crossing window (right to left) over the σ electrophiles wing
  await p.mouse.move(1390, 470, { steps: 10 }); await p.mouse.down(); await p.mouse.move(1250, 200, { steps: 25 }); await sleep(300); await p.mouse.up(); await sleep(1000);
  // orderings
  await click('.ord[data-o="weak"]'); await sleep(1200);
  await click('.ord[data-o="shuf"]'); await sleep(1200);
  await click('.ord[data-o="inter"]'); await sleep(1100);
  // length: drag the scale bar to 5
  const [, , sc] = await box('#scale');
  await p.mouse.move(sc.x + sc.width * 114 / 230, sc.y + 8, { steps: 8 }); await p.mouse.down(); await p.mouse.move(sc.x + sc.width * 62 / 230, sc.y + 8, { steps: 14 }); await p.mouse.up(); await sleep(1000);
  // the schedule
  await click('#schedTab'); await sleep(1100); await click('#schedClose'); await sleep(600);
  // walk
  await click('#go'); await sleep(1600);
  for (let i = 0; i < 6; i++) {
    const done = await p.evaluate(() => document.querySelector('#sheet').hidden); if (done) break;
    const k = await p.evaluate(() => { const s = window.PLAN.S.session; return s.qs[s.i].kind; });
    if (k === 'predict') { await sleep(500); await p.keyboard.press('Space'); await sleep(1000); await p.keyboard.press(i === 2 ? '2' : '1'); await sleep(800); }
    else if (k === 'pattern') { await sleep(800); await p.keyboard.press(i === 1 ? 'B' : 'C'); await sleep(1100); }
    await p.keyboard.press('Enter'); await sleep(700);
  }
  await sleep(3800);
  await ctx.close(); const v = fs.readdirSync(dir).find(f => f.endsWith('.webm'));
  fs.renameSync(path.join(dir, v), path.join(__dirname, 'demo.webm')); fs.rmSync(dir, { recursive: true, force: true });
  console.log('errors:', errs.length ? errs : 'none'); await b.close();
})();
