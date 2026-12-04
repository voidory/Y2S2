// Freezes the Arrows map. Run once from this folder: node make_layout.mjs > layout.js
// Rule (after hive plots: position by rule, not by force or taste):
//  - middle axis: categories in DATA order, families in DATA order (codes A1, B1… as in round 2);
//  - each source / sink is ordered by the marks-weighted mean height of the rows it connects (barycentre);
//  - then the order with the fewest ribbon crossings is taken (all orders are tried; ties go to the one
//    closest to the barycentre order), so the rule is deterministic;
//  - each node is placed at its barycentre, then the smallest shift that keeps labels apart in that order
//    (pool-adjacent-violators), so ribbons run as flat as they can;
//  - inside a node, ribbons are stacked in the order of the rows they go to, so they do not cross at the node.
// Ribbon width = audited marks × k (min MINW). Only vertical positions are frozen; columns stretch with the window.
import { readFileSync } from 'node:fs';
const win = {};
new Function('window', readFileSync(new URL('../../round2/data.js', import.meta.url), 'utf8'))(win);
new Function('window', readFileSync(new URL('./tags.js', import.meta.url), 'utf8'))(win);
const D = win.DATA, T = win.TAGS;
const LET = 'ABCDE';

function model(mod) {
  if (mod === 'cm2031') {
    const cats = D.cm2031.categories.filter((c) => c.id !== T.cm2031.off);
    const groups = cats.map((c) => ({ id: c.id, fams: D.cm2031.families.filter((f) => f.cat === c.id) }));
    const flows = [];
    for (const g of groups) for (const f of g.fams) {
      const t = T.cm2031.fam[f.id];
      t.src.forEach((s) => flows.push({ fam: f.id, side: 'L', node: s.id, marks: f.marks / t.src.length }));
      if (t.snk) flows.push({ fam: f.id, side: 'R', node: t.snk.id, marks: f.marks });
    }
    return { groups, flows, heads: true, src: T.cm2031.sources.map((s) => s.id), snk: T.cm2031.sinks.map((s) => s.id) };
  }
  const b = D.cm2041;
  const groups = b.areas.map((a) => ({ id: a.id, fams: b.chunks.filter((c) => c.area === a.id) }));
  const kinds = [...new Set(b.chunks.map((c) => c.kind))];
  const flows = [];
  for (const g of groups) for (const c of g.fams) {
    flows.push({ fam: c.id, side: 'L', node: g.id, marks: c.marks });
    flows.push({ fam: c.id, side: 'R', node: c.kind, marks: c.marks });
  }
  return { groups, flows, heads: false, src: b.areas.map((a) => a.id), snk: kinds };
}

function place(ideal, gaps, H) { // isotonic placement: keep order, keep each pair ≥ its gap apart, least squared shift
  // shift out the cumulative gaps, then the positions only need to be non-decreasing (pool adjacent violators)
  const off = [0]; for (let i = 1; i < ideal.length; i++) off.push(off[i - 1] + gaps[i - 1]);
  const q = ideal.map((c, i) => c - off[i]), blocks = [];
  q.forEach((v) => { blocks.push({ n: 1, sum: v }); while (blocks.length > 1 && blocks[blocks.length - 2].sum / blocks[blocks.length - 2].n > blocks[blocks.length - 1].sum / blocks[blocks.length - 1].n) { const b2 = blocks.pop(); const b1 = blocks.pop(); blocks.push({ n: b1.n + b2.n, sum: b1.sum + b2.sum }); } });
  const out = []; blocks.forEach((b) => { for (let k = 0; k < b.n; k++) out.push(b.sum / b.n); });
  const pos = out.map((v, i) => v + off[i]);
  const lo = gaps[0] / 2 - pos[0]; if (lo > 0) for (let k = 0; k < pos.length; k++) pos[k] += lo;
  const hi = pos[pos.length - 1] - (H - 6); if (hi > 0) { for (let k = pos.length - 1; k >= 0; k--) { pos[k] -= hi; if (k && pos[k] - pos[k - 1] >= gaps[k - 1]) break; for (let j = k - 1; j >= 0 && pos[j + 1] - pos[j] < gaps[j]; j--) pos[j] = pos[j + 1] - gaps[j]; break; } }
  return pos;
}

function build(mod, M) {
  const m = model(mod);
  const max = Math.max(...m.flows.map((f) => f.marks * (f.side === 'L' && m.flows.filter((x) => x.fam === f.fam && x.side === 'L').length > 1 ? m.flows.filter((x) => x.fam === f.fam && x.side === 'L').length : 1)));
  const k = (M.row - M.pad) / max;
  const w = (marks) => Math.max(M.minw, +(marks * k).toFixed(2));
  // rows
  const rows = []; let y = 0;
  m.groups.forEach((g, gi) => {
    if (gi) y += M.gap;
    if (m.heads && M.head) { rows.push({ t: 'h', g: g.id, y, h: M.head }); y += M.head; }
    g.fams.forEach((f) => { rows.push({ t: 'f', id: f.id, g: g.id, y, h: M.row }); y += M.row; });
  });
  const H = Math.round(y);
  const rowY = Object.fromEntries(rows.filter((r) => r.t === 'f').map((r) => [r.id, r.y + r.h / 2]));
  // row ends: pieces centred on the row, stacked in node order (filled in after nodes are placed)
  const res = { H, k: +k.toFixed(4), rows, src: {}, snk: {}, ends: {} };
  for (const side of ['L', 'R']) {
    const ids = side === 'L' ? m.src : m.snk, key = side === 'L' ? 'src' : 'snk';
    const fl = (id) => m.flows.filter((f) => f.side === side && f.node === id);
    const used = ids.filter((id) => fl(id).length);
    const ideal = used.map((id) => { const f = fl(id); const W = f.reduce((a, x) => a + x.marks, 0); return f.reduce((a, x) => a + rowY[x.fam] * x.marks, 0) / W; });
    const order = used.map((id, i) => ({ id, c: ideal[i], h: fl(id).reduce((a, x) => a + w(x.marks), 0) })).sort((a, b) => a.c - b.c);
    // crossings between node a placed above node b: pairs of their rows that run the other way
    const rowsOf = (id) => fl(id).map((x) => rowY[x.fam]);
    const cross = (a, b) => { let n = 0; for (const ra of rowsOf(a)) for (const rb of rowsOf(b)) if (ra > rb) n++; return n; };
    const total = (o) => { let n = 0; for (let i = 0; i < o.length; i++) for (let j = i + 1; j < o.length; j++) n += cross(o[i].id, o[j].id); return n; };
    const before = total(order);
    // every order of the nodes (at most 9 per axis): fewest crossings, ties to the order nearest the barycentre order
    const n = order.length, C = order.map((a) => order.map((b) => (a === b ? 0 : cross(a.id, b.id))));
    let best = null, bestX = Infinity, bestK = Infinity; const idx = [...Array(n).keys()], used2 = Array(n).fill(false), cur = [];
    (function rec(x, k) {
      if (x > bestX || (x === bestX && k >= bestK)) return;
      if (cur.length === n) { best = cur.slice(); bestX = x; bestK = k; return; }
      for (const i of idx) if (!used2[i]) {
        let dx = 0, dk = 0; for (const j of cur) { dx += C[j][i]; if (j > i) dk++; }
        used2[i] = true; cur.push(i); rec(x + dx, k + dk); cur.pop(); used2[i] = false;
      }
    })(0, 0);
    order.splice(0, n, ...best.map((i) => order[i]));
    process.stderr.write(`${mod} ${M.name} ${key}: ${order.map((o) => o.id).join(' ')} · crossings ${before} → ${total(order)}\n`);
    const gaps = order.slice(1).map((o, i) => Math.max(M.label, (o.h + order[i].h) / 2 + (side === 'R' ? 12 : 6)));
    const cs = place(order.map((o) => o.c), gaps, H);
    order.forEach((o, i) => {
      const f = fl(o.id).sort((a, b) => rowY[a.fam] - rowY[b.fam]);
      const h = f.reduce((a, x) => a + w(x.marks), 0);
      let y0 = cs[i] - h / 2; const slots = {};
      f.forEach((x) => { slots[x.fam] = [+y0.toFixed(2), +(y0 + w(x.marks)).toFixed(2)]; y0 += w(x.marks); });
      res[key][o.id] = { cy: +cs[i].toFixed(1), h: +h.toFixed(2), slots };
    });
  }
  // row ends
  for (const r of rows.filter((r) => r.t === 'f')) {
    const c = rowY[r.id], e = { L: {}, R: null };
    const L = m.flows.filter((f) => f.fam === r.id && f.side === 'L').sort((a, b) => res.src[a.node].cy - res.src[b.node].cy);
    const tot = L.reduce((a, x) => a + w(x.marks), 0); let y0 = c - tot / 2;
    L.forEach((x) => { e.L[x.node] = [+y0.toFixed(2), +(y0 + w(x.marks)).toFixed(2)]; y0 += w(x.marks); });
    const R = m.flows.find((f) => f.fam === r.id && f.side === 'R');
    if (R) e.R = [+(c - w(R.marks) / 2).toFixed(2), +(c + w(R.marks) / 2).toFixed(2), R.node];
    res.ends[r.id] = e;
  }
  return res;
}
// Row height is set per module so each map fills a 1440×900 screen: CM2041 has 17 rows and no heads,
// CM2031 has 21 rows and 4 heads (it scrolls a little under the ticket; readable beats fitting).
const METRIC = {
  cm2031: {
    desk: { row: 27, head: 34, gap: 12, pad: 6, minw: 1.5, label: 30 },
    phone: { row: 20, head: 0, gap: 12, pad: 5, minw: 1.2, label: 22 },
  },
  cm2041: {
    desk: { row: 36, head: 0, gap: 22, pad: 7, minw: 1.5, label: 34 },
    phone: { row: 20, head: 0, gap: 12, pad: 5, minw: 1.2, label: 22 },
  },
};
const out = {};
for (const mod of ['cm2031', 'cm2041']) { out[mod] = {}; for (const [n, M] of Object.entries(METRIC[mod])) out[mod][n] = build(mod, { ...M, name: n }); }
process.stdout.write('// Frozen Arrows map, generated once by make_layout.mjs. Do not regenerate casually: positions are memory places.\nwindow.LAYOUT = ' + JSON.stringify(out) + ';\n');
