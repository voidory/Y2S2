// Records demo.webm (1440×900) from the built file (../arrows.html), every non-file request aborted.
// A caption line for each step is injected at the bottom of the frame; a drawn cursor stands in for the
// real one, which Playwright's recorder does not capture.
// Run from the repo root: node app/prototypes/round3/arrows/video.cjs
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const FILE = 'file://' + path.resolve(__dirname, '../arrows.html');
const OUT = path.join(__dirname, 'demo.webm');
const W = 1440, H = 900, CAP = 40;

const init = (CAP) => {
  if (window.top !== window) return; // the phone clip's iframe gets no caption or cursor of its own
  addEventListener('DOMContentLoaded', () => {
    const st = document.createElement('style');
    st.textContent = `
      #app { height: calc(100dvh - ${CAP}px) !important; }
      .qv { bottom: ${CAP}px !important; }
      #vcap { position: fixed; left: 0; right: 0; bottom: 0; height: ${CAP}px; z-index: 99; background: #111; color: #f1ede4;
        font: 500 15px/1 'Hanken Grotesk', system-ui, sans-serif; display: flex; align-items: center; padding: 0 24px; gap: 14px; }
      #vcap b { font: 500 12px/1 'JetBrains Mono', monospace; color: #a8a294; }
      #vcur { position: fixed; left: 0; top: 0; width: 18px; height: 22px; z-index: 100; pointer-events: none; transform: translate(-100px, -100px); }
      #vcur.down path { fill: #b82a10; }
      .vtap { position: fixed; z-index: 100; width: 34px; height: 34px; margin: -17px 0 0 -17px; border: 2px solid #111; border-radius: 50%; pointer-events: none; }`;
    document.head.appendChild(st);
    const c = document.createElement('div'); c.id = 'vcap'; document.body.appendChild(c);
    const k = document.createElement('div'); k.id = 'vcur';
    k.innerHTML = '<svg viewBox="0 0 18 22" width="18" height="22"><path d="M1 1 L1 17 L5.5 13 L8.6 20 L11.4 18.8 L8.4 12 L14.5 12 Z" fill="#111" stroke="#f1ede4" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    document.body.appendChild(k);
    addEventListener('mousemove', (e) => { k.style.transform = `translate(${e.clientX - 1}px, ${e.clientY - 1}px)`; }, true);
    addEventListener('mousedown', () => k.classList.add('down'), true);
    addEventListener('mouseup', () => k.classList.remove('down'), true);
  });
};

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, recordVideo: { dir: path.join(__dirname, '.video'), size: { width: W, height: H } } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await ctx.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await p.addInitScript(init, CAP);
  const t0 = Date.now(), marks = [];
  const cap = async (n, s) => { marks.push(`${((Date.now() - t0) / 1000).toFixed(1)}s ${n}`); await p.evaluate(([n, s]) => { document.querySelector('#vcap').innerHTML = `<b>${n}</b>${s}`; }, [n, s]); };
  const wait = (ms) => p.waitForTimeout(ms);
  const at = async (sel) => {
    const l = p.locator(sel).first();
    const inView = await l.evaluate((e) => { const r = e.getBoundingClientRect(), dock = document.querySelector('#dock, .dock'); const bottom = dock ? dock.getBoundingClientRect().top : innerHeight; return r.top >= 0 && r.bottom <= bottom; }).catch(() => true);
    if (!inView) { await l.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'smooth' })); await wait(600); }
    const bb = await l.boundingBox(); return [bb.x + bb.width / 2, bb.y + bb.height / 2];
  };
  let mx = W * 0.62, my = H * 0.55;
  const glide = async (sel, steps = 24, dx = 0) => { const [x, y] = await at(sel); await p.mouse.move(x + dx, y, { steps }); mx = x + dx; my = y; };
  const tap = async (sel, ms = 1600, dx = 0) => { await glide(sel, 14, dx); await wait(150); await p.mouse.down(); await wait(90); await p.mouse.up(); await wait(ms); };

  await p.goto(FILE);
  await cap('1', 'Electron sources on the left, the course’s families in the middle, electron sinks on the right. Ribbon width = audited marks.');
  await p.mouse.move(mx, my);
  await wait(3000);

  await cap('2', 'Point at a source: the first time, ghost arrows show that you can draw from it to its sinks. Its families light up.');
  await glide('.end.src[data-id="nu"]', 24); await wait(2500);

  await cap('3', 'Tap one family: its row inverts and its ribbon is outlined in ink, source to sink.');
  await tap('.mid .fam[data-u="enol"]', 1700, -120);

  await cap('4', 'Tap a category head: the whole bundle — every family in π electrophiles with questions.');
  await tap('.mid .cat[data-g="piel"]', 1700, -60);

  await cap('5', 'The structure’s own gesture: draw a curly arrow from a source to a sink to take every family on that path.');
  {
    const [x0, y0] = await at('.end.src[data-id="nu"]'), [x1, y1] = await at('.end.snk[data-id="clg"]');
    await p.mouse.move(x0, y0, { steps: 14 }); await wait(200); await p.mouse.down();
    await p.mouse.move(x0 + 60, y0 - 40, { steps: 10 });
    await p.mouse.move((x0 + x1) / 2, Math.min(y0, y1) - 40, { steps: 28 });
    await p.mouse.move(x1, y1, { steps: 24 });
    await wait(600); await p.mouse.up(); await wait(1100);
  }

  await cap('6', 'Change the order: the ordering word turns like a wheel (here: shuffled).');
  await tap('#ticket .ord', 600);
  await p.keyboard.press('ArrowUp'); await wait(650);
  await p.keyboard.press('Enter'); await wait(600);

  await cap('7', 'Start: the ink sweeps up into the first question.');
  await tap('#ticket .start', 1400);

  const kind = () => p.evaluate(() => { const s = window.__index.S.session; return s ? s.qs[s.i].k : null; });
  const answer = async (n, right) => {
    const k = await kind();
    if (k === 'predict') {
      await cap('8', `Question ${n}: draw the product on paper, then reveal and mark yourself${right ? '.' : ' — this one missed.'}`);
      await wait(450); await tap('[data-act="reveal"]', 550);
      await tap(`[data-act="self"][data-v="${right ? 1 : 0}"]`, 900);
    } else if (k === 'pattern') {
      await cap('8', `Question ${n}: which of the four patterns is this?${right ? '' : ' — a wrong pick.'}`);
      await wait(700);
      const c = await p.evaluate((right) => { const s = window.__index.S.session, q = s.qs[s.i]; const ok = [q.e.cat, ...(q.e.accept || [])]; const all = window.DATA.cm2031.categories.map((c) => c.id); return right ? ok[0] : all.find((x) => !ok.includes(x)); }, right);
      await tap(`[data-act="pick"][data-c="${c}"]`, 1500);
    }
    await tap('#fb .primary, .fbk .primary', 450, 0);
  };
  await answer(1, true);
  await answer(2, false);
  await answer(3, true);

  await cap('9', 'Back to the map after three questions: the ink on each ribbon travels to its new mastery.');
  await glide('.qback', 18); await wait(200); await p.mouse.down(); await p.mouse.up();
  await p.mouse.move(W * 0.5, H - CAP - 30, { steps: 20 });
  await wait(3900);

  // phone clip: the built file in a 390×844 frame (media queries follow the frame), fresh storage
  await p.evaluate(() => { try { localStorage.clear(); } catch (e) { /* fine */ } });
  const WRAP = path.join(__dirname, '.video', 'phone.html');
  fs.mkdirSync(path.dirname(WRAP), { recursive: true });
  fs.writeFileSync(WRAP, `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;height:100%;background:#e6e2d9}iframe{position:absolute;left:50%;top:8px;width:390px;height:844px;margin-left:-195px;border:0;outline:1px solid #111;background:#f1ede4}</style><iframe src="../../arrows.html"></iframe>`);
  await p.goto('file://' + WRAP);
  await cap('10', 'Phone, 390 px: the same map, compressed. Family codes on the middle axis; the named list sits below it.');
  await wait(2000);
  const fr = p.frameLocator('iframe');
  const ftap = async (sel, ms) => {
    const bb = await fr.locator(sel).first().boundingBox(), x = bb.x + bb.width / 2, y = bb.y + bb.height / 2;
    await p.evaluate(([x, y]) => { document.querySelector('#vcur').style.transform = 'translate(-100px,-100px)'; const r = document.createElement('div'); r.className = 'vtap'; r.style.left = x + 'px'; r.style.top = y + 'px'; document.body.appendChild(r); r.animate([{ transform: 'scale(.5)', opacity: 1 }, { transform: 'scale(1.4)', opacity: 0 }], { duration: 650, fill: 'forwards' }); }, [x, y]);
    await p.mouse.click(x, y); await wait(ms);
  };
  await cap('11', 'Tap a source: everything from Nu is taken, and the first tap shows the drag as ghost arrows.');
  await ftap('.end.src[data-id="nu"]', 2600);
  await cap('', 'Arrows — round 3 prototype. Sample data; ribbon tags are provisional.');
  await wait(700);

  const v = p.video();
  await ctx.close(); await b.close();
  const src = await v.path();
  fs.renameSync(src, OUT); fs.rmSync(path.join(__dirname, '.video'), { recursive: true, force: true });
  console.log(marks.join('\n'));
  console.log(`total ${((Date.now() - t0) / 1000).toFixed(1)}s; console errors: ${errs.length ? errs.join(' | ') : 'none'}`);
})();
