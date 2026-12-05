// Collisions on the four frozen views, measured in the browser with real font metrics. For each window size and view it
// renders the built file, puts every label in its widest state (mastery 1: weight 900, widest stretch), then checks:
//   - labels against labels (heads, class names, motif heads, counts);
//   - labels against glyphs, and glyphs against glyphs;
//   - glyphs outside their group's cell (packing overflow);
//   - everything against the map area: inside it across (nothing clipped, nothing under the key column); down, inside
//     the stage, since a tall view scrolls under its sticky head. Measured at scroll 0, heads included.
// Run from the repo root after building ../atlas.html:  node app/prototypes/round4/atlas/collide.cjs
const { chromium } = require('playwright');
const path = require('path');
const FILE = 'file://' + path.resolve(__dirname, '../atlas.html');
const SIZES = [[1280, 700], [1366, 660], [1366, 768], [1440, 900], [1536, 730], [1920, 1080]];

(async () => {
  const b = await chromium.launch();
  let bad = 0;
  for (const [w, h] of SIZES) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await p.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await p.addInitScript(() => { try { localStorage.setItem('atlas4.hinted', 'true'); } catch (e) { /* */ } });
    await p.goto(FILE); await p.waitForTimeout(2600);
    for (const vid of ['mech', 'fg', 'dis', 'rea']) {
      await p.evaluate((v) => window.__atlas.setView(v), vid); await p.waitForTimeout(1300);
      const res = await p.evaluate(() => {
        document.querySelectorAll('#map .lab, #map .motif').forEach((el) => { el.style.setProperty('--m', 1); el.style.setProperty('--wd', 1); el.style.transition = 'none'; });
        document.querySelectorAll('#map .gl').forEach((el) => { el.style.setProperty('--m', 1); });
        const pad = 1, M = document.querySelector('#map'), mr = M.getBoundingClientRect(), sr = document.querySelector('.stage').getBoundingClientRect();
        const map = { left: mr.left, right: mr.left + M.clientWidth, top: sr.top, bottom: sr.bottom };
        const R = (el) => { const r = el.getBoundingClientRect(); return { x0: r.left + pad, y0: r.top + pad, x1: r.right - pad, y1: r.bottom - pad }; };
        const hit = (a, c) => a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1;
        const nm = (el) => (el.dataset.g || el.className).replace(/^(lab|motif) /, '');
        const labs = [...document.querySelectorAll('#map .vl .labs > *, #map .vhd .labs > *')].map((el) => ({ n: nm(el) + ' "' + el.textContent.slice(0, 18) + '"', r: R(el), vert: el.classList.contains('vert') }));
        const gls = [...document.querySelectorAll('#map .gl')].map((el) => ({ n: 'glyph ' + el.dataset.r, id: el.dataset.r, r: R(el) }));
        const out = [];
        for (let i = 0; i < labs.length; i++) for (let j = i + 1; j < labs.length; j++) if (hit(labs[i].r, labs[j].r)) out.push(`${labs[i].n} × ${labs[j].n}`);
        for (const l of labs) {
          for (const g of gls) if (hit(l.r, g.r)) out.push(`${l.n} × ${g.n}`);
          if (l.r.x0 < map.left || l.r.x1 > map.right || l.r.y0 < map.top || l.r.y1 > map.bottom) out.push(`${l.n} outside the map area`);
        }
        for (let i = 0; i < gls.length; i++) for (let j = i + 1; j < gls.length; j++) if (hit(gls[i].r, gls[j].r)) out.push(`${gls[i].n} × ${gls[j].n}`);
        // glyphs inside their cell, when the group has a box
        const A = window.__atlas, v = A.V[A.S.view], st = document.querySelector('.stage').getBoundingClientRect();
        const hits = Object.fromEntries([...document.querySelectorAll('#map .hit')].map((el) => [el.dataset.g, el.getBoundingClientRect()]));
        for (const g of gls) {
          const gid = v.place[g.id], hb = hits[gid];
          if (hb && !(g.r.x0 >= hb.left - 1 && g.r.x1 <= hb.right + 1 && g.r.y0 >= hb.top - 1 && g.r.y1 <= hb.bottom + 1)) out.push(`${g.n} outside its cell ${gid}`);
          if (g.r.x0 < map.left || g.r.x1 > map.right || g.r.y0 < map.top || g.r.y1 > map.bottom) out.push(`${g.n} outside the map area`);
        }
        const placed = gls.length;
        return { out, placed, scroll: document.querySelector('#map').scrollHeight - document.querySelector('#map').clientHeight, stage: Math.round(st.width) + '×' + Math.round(st.height) };
      });
      bad += res.out.length;
      console.log(`${w}×${h} ${vid}: stage ${res.stage}, ${res.placed} glyphs, hidden ${res.scroll}px, ${res.out.length ? res.out.length + ' collisions: ' + res.out.slice(0, 12).join('; ') + (res.out.length > 12 ? ' …' : '') : 'no collisions'}`);
    }
    await p.close();
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
