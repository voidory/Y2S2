// Records demo.webm (1440×900) of the main interactions on the built file (../lines.html), network blocked, then about
// 7 s of the phone strips: the same file in a 390×844 frame on a wrapper page written to vid-tmp (deleted afterwards).
// The caption bar and the pointer ring are injected here, not by the app: the app is given the frame above the bar.
// Run from the repo root: node app/prototypes/round3/lines/video.cjs
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const FILE = 'file://' + path.resolve(__dirname, '../lines.html');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BAR = 44;

const inject = (BAR) => {
  addEventListener('DOMContentLoaded', () => {
    const top = window.top === window, st = document.createElement('style');
    st.textContent = (top ? '' : `#ptr{display:block!important}`) + `.app{height:calc(100dvh - ${BAR}px)!important}.qv{bottom:${BAR}px!important}
      #cap{position:fixed;left:0;right:0;bottom:0;height:${BAR}px;z-index:9999;background:#111;color:#f1ede4;display:flex;align-items:center;padding:0 24px;
        font:500 17px/1 'Hanken Grotesk',system-ui,sans-serif;letter-spacing:.005em;pointer-events:none}
      #cap span{transition:opacity .25s}
      #ptr{position:fixed;z-index:9998;width:18px;height:18px;margin:-9px 0 0 -9px;border:2px solid #111;border-radius:50%;background:rgba(241,237,228,.35);pointer-events:none;left:-40px;top:-40px;transition:transform .12s}
      #ptr.dn{transform:scale(.7);background:#111}`;
    if (!top) st.textContent = st.textContent.replace(/\.app\{[^}]*\}\.qv\{[^}]*\}/, '');
    document.head.appendChild(st);
    if (top) { const c = document.createElement('div'); c.id = 'cap'; c.innerHTML = '<span></span>'; document.body.appendChild(c); }
    const p = document.createElement('div'); p.id = 'ptr'; document.body.appendChild(p);
    addEventListener('pointermove', (e) => { p.style.left = e.clientX + 'px'; p.style.top = e.clientY + 'px'; }, true);
    addEventListener('pointerdown', () => p.classList.add('dn'), true);
    addEventListener('pointerup', () => p.classList.remove('dn'), true);
  });
};

(async () => {
  const b = await chromium.launch();
  const dir = path.join(__dirname, 'vid-tmp'); fs.rmSync(dir, { recursive: true, force: true });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, recordVideo: { dir, size: { width: 1440, height: 900 } } });
  await ctx.addInitScript(inject, BAR);
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.route('**/*', (r) => (r.request().url().startsWith('file:') || r.request().url().startsWith('data:') ? r.continue() : r.abort()));
  const cap = async (t) => p.evaluate((t) => { const s = document.querySelector('#cap span'); s.style.opacity = 0; setTimeout(() => { s.textContent = t; s.style.opacity = 1; }, 250); }, t);
  const t0 = Date.now();
  await p.goto(FILE);
  await p.waitForSelector('#cap'); await cap('Lines: one line per mechanism category, one station per family. Platform length is marks; fill and weight are mastery.');
  await sleep(3000);
  const ctr = async (sel) => { const r = await p.locator(sel).first().boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const moveTo = async (sel, steps = 16) => { const [x, y] = await ctr(sel); await p.mouse.move(x, y, { steps }); return [x, y]; };
  const click = async (sel) => { const [x, y] = await moveTo(sel); await sleep(220); await p.mouse.click(x, y); };

  // hover: a station, then an interchange
  await cap('Hover a station or an interchange: the header says what it is and how much it is worth.');
  await moveTo('#map button.st[data-u="conj"]', 20); await sleep(1000);
  await moveTo('#map button.xl[data-u="x:diaz>piel"]', 20); await sleep(1200);
  // one station
  await cap('Tap a station to take it. Its question numbers appear beside it, and on the journey strip below.');
  await click('#map button.st[data-u="enol"]'); await sleep(1600);
  // a whole line
  await cap('Tap a line’s name or its letter to take the whole line, interchanges included.');
  await click('#map button.lname[data-g="piel"]'); await sleep(1700);
  // a stretch by dragging along line D
  await cap('Or drag along a line to take a stretch of it.');
  const [x0, y0] = await ctr('#map g.stn[data-u="sn2"] .cap'), [x1, y1] = await ctr('#map g.stn[data-u="elim"] .cap');
  await p.mouse.move(x0, y0, { steps: 16 }); await sleep(300); await p.mouse.down(); await p.mouse.move(x1, y1, { steps: 40 }); await sleep(600); await p.mouse.up(); await sleep(1100);
  // ordering
  await cap('The ticket is the plan. Tap the ordering to change it: here, line by line in map order.');
  await click('#ticket .ord'); await sleep(900);
  await click('.wheel li[data-i="1"]'); await sleep(700);
  await p.mouse.move(1430, 70, { steps: 10 }); await p.mouse.click(1430, 70); await sleep(1000);
  // start
  await cap('Start: the strip is the journey, one stop per question.');
  await click('#ticket .start'); await sleep(1400);
  // three questions, the second one wrong
  for (let i = 0; i < 3; i++) {
    const q = await p.evaluate(() => { const s = window.__lines.S.session; const q = s.qs[s.i]; return { k: q.k, cat: q.e && q.e.cat }; });
    if (q.k === 'predict') {
      await cap(i === 1 ? 'Predict the product on paper, reveal, then mark yourself: this one was wrong.' : 'Predict the product on paper, reveal the key, then mark yourself.');
      await sleep(1200); await p.keyboard.press('Space'); await sleep(1300); await p.keyboard.press(i === 1 ? '2' : '1'); await sleep(1700);
    } else {
      const ci = await p.evaluate((cat) => window.__lines.M.cm2031.groups.findIndex((g) => g.id === cat), q.cat);
      const wrong = i === 1, key = 'abcde'[wrong ? (ci + 1) % 5 : ci];
      await cap(wrong ? 'Which line is this reaction on? A wrong pick shows where it is filed.' : 'Which line is this reaction on? Pick the category.');
      await sleep(1300); await p.keyboard.press(key); await sleep(1800);
    }
    if (i < 2) { await p.keyboard.press('Enter'); await sleep(900); }
  }
  // results on the map
  await cap('Results: the stations you visited refill on the map, one after another, in journey order.');
  await p.keyboard.press('Escape'); await sleep(5000);
  // phone: the same file in a 390×844 frame
  const fontCSS = (fs.readFileSync(path.resolve(__dirname, '../lines.html'), 'utf8').match(/@font-face\s*\{[^}]*Hanken Grotesk[^}]*\}/g) || []).join('\n');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'phone.html'), `<!doctype html><meta charset="utf-8"><style>${fontCSS}
    html,body{margin:0;height:100%;background:#e4ded1}#ptr{display:none!important}
    iframe{position:absolute;left:calc(50% - 196px);top:5px;width:390px;height:844px;border:1px solid #111;background:#f2eee5}</style>
    <iframe src="../../lines.html" title="phone"></iframe>`);
  await p.goto('file://' + path.join(dir, 'phone.html')); await p.waitForSelector('#cap');
  const fr = p.frameLocator('iframe'); await fr.locator('#map .sl').first().waitFor(); await sleep(300);
  await cap('On a phone each line is straightened. Tap a line’s name to take all of it…');
  const fbox = async (sel) => { const r = await fr.locator(sel).first().boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const ftap = async (sel) => { const [x, y] = await fbox(sel); await p.mouse.move(x, y, { steps: 14 }); await sleep(200); await p.mouse.click(x, y); };
  if (await fr.locator('#ticket .clear, #ticket [data-act="clear"]').count()) await ftap('#ticket .clear, #ticket [data-act="clear"]');
  await sleep(500);
  await ftap('#rail .rl[data-g="pinu"]'); await sleep(700);
  await ftap('#map .sl[data-g="pinu"] .slt'); await sleep(1500);
  await cap('…or drag along its track to take a stretch.');
  await ftap('#rail .rl[data-g="sigma"]'); await sleep(700);
  const [sx, sy] = await fbox('#map .sl[data-g="sigma"] .row:has(button[data-u="sn2"]) .tk .stn');
  const [, ey] = await fbox('#map .sl[data-g="sigma"] .row:has(button[data-u="elim"]) .tk .stn');
  await p.mouse.move(sx, sy, { steps: 12 }); await sleep(250); await p.mouse.down(); await p.mouse.move(sx, ey, { steps: 36 }); await sleep(500); await p.mouse.up(); await sleep(1600);
  const dur = (Date.now() - t0) / 1000;
  await ctx.close(); const v = fs.readdirSync(dir).find((f) => f.endsWith('.webm'));
  fs.renameSync(path.join(dir, v), path.join(__dirname, 'demo.webm')); fs.rmSync(dir, { recursive: true, force: true });
  console.log('duration ~', dur.toFixed(1), 's; errors:', errs.length ? errs : 'none'); await b.close();
})();
