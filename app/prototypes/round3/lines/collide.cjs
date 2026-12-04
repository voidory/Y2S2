// Label collisions on the frozen network, measured in the browser (labels are px-sized text, so only real font
// metrics will do). For each window size and module it renders the built file, then puts every station in its widest
// state: mastery 1 (weight 900). (Network labels carry no stop numbers: those are on the journey strip.) Then it checks:
//   (a second pass adds a results delta, +0.10, beside every station with questions)
//   - label boxes against each other (station labels, ring labels, line names, letter bullets);
//   - label boxes against the drawing (line segments, connectors, capsules, rings);
//   - everything against the map area (nothing clipped).
// Run from the repo root after building ../lines.html:  node app/prototypes/round3/lines/collide.cjs
const { chromium } = require('playwright');
const path = require('path');
const FILE = 'file://' + path.resolve(__dirname, '../lines.html');
// Screen sizes, plus shorter windows of the kind a laptop browser actually gets (tabs, address bar, dock or taskbar).
const SIZES = [[1000, 700], [1280, 800], [1366, 768], [1440, 900], [1920, 1080], [1280, 700], [1366, 700], [1440, 760], [1536, 730]];

(async () => {
  const b = await chromium.launch();
  let bad = 0;
  for (const [w, h] of SIZES) for (const mod of ['cm2031', 'cm2041']) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await p.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await p.addInitScript((mod) => { try { localStorage.setItem('lines3.mod', JSON.stringify(mod)); } catch (e) { /* */ } }, mod);
    await p.goto(FILE); await p.waitForTimeout(2600);
    for (const results of [false, true]) {
    const res = await p.evaluate((results) => {
      const L = window.__lines; if (L.S.mode !== 'net') return { mode: L.S.mode };
      // widest state: every name at weight 900; for the results pass, a delta beside every station that has questions
      document.querySelectorAll('#map .st').forEach((el) => { el.style.setProperty('--m', 1); const d = el.querySelector('.delta'); if (d && results && !el.classList.contains('empty')) { d.textContent = '−0.10'; d.classList.add('show'); } });
      document.querySelectorAll('#map .lname').forEach((el) => el.style.setProperty('--m', 1));
      const pad = 1, map = document.querySelector('#map').getBoundingClientRect();
      const R = (el) => { const r = el.getBoundingClientRect(); return { x0: r.left + pad, y0: r.top + pad, x1: r.right - pad, y1: r.bottom - pad }; };
      const name = (el) => (el.classList.contains('st') || el.classList.contains('xl')) ? (el.dataset.u) : el.classList.contains('lname') ? 'name ' + el.dataset.g : el.classList.contains('bul') ? 'bullet ' + el.dataset.g : el.className;
      const labs = [...document.querySelectorAll('#map .labs > *'), document.querySelector('#map .legend')].filter(Boolean).map((el) => ({ el, n: el.classList.contains('legend') ? 'legend' : name(el), r: R(el), g: el.dataset.g, u: el.dataset.u }));
      const hit = (a, c) => a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1;
      const out = [];
      for (let i = 0; i < labs.length; i++) for (let j = i + 1; j < labs.length; j++) if (hit(labs[i].r, labs[j].r)) out.push(`${labs[i].n} × ${labs[j].n}`);
      // drawing: sample every path in screen px
      const svg = document.querySelector('#map .netsvg'), M = svg.getScreenCTM();
      const toPx = (x, y) => ({ x: M.a * x + M.c * y + M.e, y: M.b * x + M.d * y + M.f });
      const shapes = [];
      svg.querySelectorAll('.trk, .con').forEach((pth) => {
        const g = pth.closest('[data-l]'), lid = g ? g.dataset.l : 'connector', n = pth.getTotalLength();
        for (let t = 0; t <= n; t += 2) { const q = pth.getPointAtLength(t), c = toPx(q.x, q.y); shapes.push({ n: (pth.classList.contains('con') ? 'connector' : 'line ' + lid), lid, x: c.x, y: c.y, r: 2.5 }); }
      });
      svg.querySelectorAll('.stn .cap, .ring .rc').forEach((el) => { const r = el.getBoundingClientRect(), g = el.closest('[data-u]'); shapes.push({ n: 'mark ' + g.dataset.u, u: g.dataset.u, box: { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom } }); });
      const seen = new Set();
      for (const l of labs) {
        if (l.n === 'legend') continue;
        for (const s of shapes) {
          if (l.n.startsWith('bullet') && (s.lid === l.g || s.n === 'line ' + l.g)) continue; // a bullet sits on its own line
          const box = s.box || { x0: s.x - s.r, y0: s.y - s.r, x1: s.x + s.r, y1: s.y + s.r };
          if (hit(l.r, box)) { const k = `${l.n} × ${s.n}`; if (!seen.has(k)) { seen.add(k); out.push(k); } }
        }
        if (l.r.x0 < map.left || l.r.x1 > map.right || l.r.y0 < map.top || l.r.y1 > map.bottom) out.push(`${l.n} outside the map area`);
      }
      const lg = labs.find((l) => l.n === 'legend'); if (lg && (lg.r.y1 > map.bottom || lg.r.x1 > map.right)) out.push('legend outside the map area');
      return { mode: 'net', s: +getComputedStyle(document.querySelector('#map .net')).getPropertyValue('--s'), out };
    }, results);
    const tag = `${w}×${h} ${mod}${results ? ' (results, with deltas)' : ''}`;
    if (res.mode !== 'net') { console.log(`${w}×${h} ${mod}: ${res.mode} mode (no network to check)`); break; }
    bad += res.out.length; console.log(`${tag}: scale ${res.s.toFixed(2)}, ${res.out.length ? res.out.length + ' collisions: ' + res.out.join('; ') : 'no collisions'}`);
    }
    await p.close();
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
