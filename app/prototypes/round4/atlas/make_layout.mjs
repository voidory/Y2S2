// Frozen layouts for the four Atlas views, computed once from the atlas data and written to layout.js.
// Positions are in reference units (a 960 x 500 map box, the smallest desktop map: 1366 x 660 less the top line,
// readout and ticket). At run time the page only stretches group rectangles to the real box; glyph packing inside a
// group is in fixed px, so a bigger window adds air, never overflow. Reads whichever atlas script index.html loads.
// Run: node app/prototypes/round4/atlas/make_layout.mjs
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, 'index.html'), 'utf8');
const src = (html.match(/<script src="((?:stub-atlas|data\/atlas)\.js)"><\/script>/) || [])[1];
if (!src) throw new Error('index.html loads no atlas script');
const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(here, src), 'utf8'), ctx);
const A = ctx.window.ATLAS;

const W = 960, H = 500, P = 22, PAD = 6;   // reference box; glyph pitch; cell padding (px)
const warn = [];
const R = A.reactions;
const byId = Object.fromEntries(R.map((r) => [r.id, r]));
const fgById = Object.fromEntries(A.fg.map((f) => [f.id, f]));
const hasEx = (r) => !!(r.ex && r.from && r.from.length && r.to && r.to.length);
const r2 = (x) => Math.round(x * 10) / 10;
const lines = (n, w) => (n ? Math.ceil(n / Math.max(1, Math.floor((w - 2 * PAD + (P - 18)) / P))) : 0);
const cellH = (n, w, min = 30, pad = PAD) => Math.max(min, (n ? Math.ceil(n / Math.max(1, Math.floor((w - 2 * pad + (P - 18)) / P))) : 0) * P + 2 * pad);
// order inside a group: by the substrate's oxidation level, then the change, then course order
const courseIdx = Object.fromEntries(R.map((r, i) => [r.id, i]));
const oxOf = (id) => (fgById[id] && fgById[id].ox != null ? fgById[id].ox : 9);
const sortIn = (ids) => ids.sort((a, b) => {
  const A1 = byId[a], B1 = byId[b];
  return (oxOf(A1.from[0]) - oxOf(B1.from[0])) || ((oxOf(A1.to[0]) - oxOf(A1.from[0])) - (oxOf(B1.to[0]) - oxOf(B1.from[0]))) || (courseIdx[a] - courseIdx[b]);
});
const catName = Object.fromEntries(A.cats.map((c) => [c.id, c.name]));

/* ------------------------------------------------------------------ mechanism: source x sink */
function mech() {
  const HW = 170, top = 54, gap = 26;
  const srcs = A.sources, snks = A.sinks;
  const inGrid = (r) => r.source && r.sink && srcs.some((s) => s.id === r.source) && snks.some((s) => s.id === r.sink);
  const cell = {}; const det = {};
  // reactions with no single source and sink: grouped by the families stage A lists as detached (else "not filed")
  const detOf = {}; (A.detached || []).forEach((d, i) => (d.fams || []).forEach((f) => { detOf[f] = 'd' + i; }));
  const detName = Object.fromEntries((A.detached || []).map((d, i) => ['d' + i, d.name]));
  for (const r of R) {
    if (inGrid(r)) (cell[r.source + '|' + r.sink] ||= []).push(r.id);
    else (det[detOf[r.fam] || (A.detached ? 'none' : (r.cat || 'none'))] ||= []).push(r.id);
  }
  const colCount = snks.map((k) => srcs.reduce((s, q) => s + (cell[q.id + '|' + k.id] || []).length, 0));
  // column widths: equal share plus a share by sqrt(count); min fits the head
  const avail = W - HW, wt = colCount.map((c) => 1 + Math.sqrt(c) * 0.6), sw = wt.reduce((a, b) => a + b, 0);
  let cw = wt.map((w) => Math.max(70, (avail * w) / sw)); const k = avail / cw.reduce((a, b) => a + b, 0); cw = cw.map((w) => w * k);
  const cx = []; let x = HW; cw.forEach((w) => { cx.push(x); x += w; });
  const rh = srcs.map((q) => Math.max(...snks.map((s, j) => cellH((cell[q.id + '|' + s.id] || []).length, cw[j], 30))));
  const ry = []; let y = top; rh.forEach((h) => { ry.push(y); y += h; });
  const gridBot = y;
  const detCats = (A.detached ? Object.keys(detName) : A.cats.map((c) => c.id)).filter((c) => det[c]).concat(det.none ? ['none'] : []);
  const dName = (c) => (c === 'none' ? 'not filed' : detName[c] || catName[c]);
  const dw = detCats.length ? avail / detCats.length : 0;
  const dy = gridBot + gap + 18;
  const dh = detCats.length ? Math.max(...detCats.map((c) => cellH(det[c].length, dw, 28))) : 0;
  const total = detCats.length ? dy + dh : gridBot;
  if (total > H) warn.push(`mechanism: ${Math.round(total)} > ${H} tall`);
  const marks = [], groups = {}, place = {};
  // rules: heavy frame lines, hairline cells
  marks.push({ t: 'line', x1: HW, y1: top, x2: W, y2: top, c: 'heavy' });
  marks.push({ t: 'line', x1: 0, y1: gridBot, x2: W, y2: gridBot, c: 'heavy' });
  ry.slice(1).forEach((yy) => marks.push({ t: 'line', x1: 0, y1: yy, x2: W, y2: yy, c: 'hair' }));
  cx.forEach((xx) => marks.push({ t: 'line', x1: xx, y1: top - 26, x2: xx, y2: gridBot, c: 'hair' }));
  marks.push({ t: 'line', x1: W, y1: top - 26, x2: W, y2: gridBot, c: 'hair' });
  srcs.forEach((q, i) => {
    const mem = snks.flatMap((s) => cell[q.id + '|' + s.id] || []);
    groups['row:' + q.id] = { name: q.name, what: 'every reaction whose electron pair comes from ' + q.name, members: mem };
    marks.push({ t: 'text', x: 0, y: ry[i] + 6, s: q.name, c: 'rowh', g: 'row:' + q.id, a: 'start', w: HW - 8 });
  });
  snks.forEach((s, j) => {
    const mem = srcs.flatMap((q) => cell[q.id + '|' + s.id] || []);
    groups['col:' + s.id] = { name: s.name, what: 'every reaction whose pair goes into ' + s.name, members: mem };
    marks.push({ t: 'text', x: cx[j] + PAD, y: top - 24, s: s.short || s.name, c: 'colh', g: 'col:' + s.id, a: 'start', w: cw[j] - 2 * PAD, title: s.name });
  });
  srcs.forEach((q, i) => snks.forEach((s, j) => {
    const id = 'cell:' + q.id + '|' + s.id, mem = sortIn(cell[q.id + '|' + s.id] || []);
    groups[id] = { name: q.name + ' → ' + s.name, members: mem, box: { x: cx[j], y: ry[i], w: cw[j], h: rh[i] } };
    mem.forEach((m) => { place[m] = id; });
  }));
  // category brackets: a sink column ≥60 % one category; a source row ≥60 % one category not already a column bracket
  const domCat = (ids) => { const c = {}; ids.forEach((i) => { c[byId[i].cat] = (c[byId[i].cat] || 0) + 1; }); const b = Object.entries(c).sort((a, b2) => b2[1] - a[1])[0]; return b && b[1] / ids.length >= 0.6 ? b[0] : null; };
  const colCat = snks.map((s) => domCat(groups['col:' + s.id].members));
  const runs = []; colCat.forEach((c, j) => { if (!c) return; const last = runs[runs.length - 1]; if (last && last.c === c && last.j1 === j - 1) last.j1 = j; else runs.push({ c, j0: j, j1: j }); });
  const used = new Set(runs.map((r) => r.c));
  runs.forEach((rn) => {
    const x0 = cx[rn.j0] + 3, x1 = cx[rn.j1] + cw[rn.j1] - 3, gid = 'cat:' + rn.c;
    groups[gid] = { name: catName[rn.c], what: 'the whole category, as filed', members: R.filter((r) => r.cat === rn.c).map((r) => r.id) };
    marks.push({ t: 'bracket', x1: x0, x2: x1, y: 18, c: 'brk' });
    marks.push({ t: 'text', x: x0, y: 0, s: catName[rn.c], c: 'brkl', g: gid, a: 'start', w: x1 - x0 });
  });
  const rowCat = srcs.map((q) => domCat(groups['row:' + q.id].members));
  const rruns = []; rowCat.forEach((c, i) => { if (!c || used.has(c)) return; const last = rruns[rruns.length - 1]; if (last && last.c === c && last.i1 === i - 1) last.i1 = i; else rruns.push({ c, i0: i, i1: i }); });
  rruns.forEach((rn) => {
    const y0 = ry[rn.i0] + 3, y1 = ry[rn.i1] + rh[rn.i1] - 3, gid = 'cat:' + rn.c;
    groups[gid] ||= { name: catName[rn.c], what: 'the whole category, as filed', members: R.filter((r) => r.cat === rn.c).map((r) => r.id) };
    marks.push({ t: 'vbracket', x: HW - 6, y1: y0, y2: y1, c: 'brk' });
    marks.push({ t: 'text', x: HW - 16, y: (y0 + y1) / 2, s: catName[rn.c], c: 'brkl vert', g: gid, a: 'middle', w: y1 - y0 });
  });
  // detached row
  if (detCats.length) {
    marks.push({ t: 'text', x: 0, y: dy - 18, s: 'No single source and sink', c: 'deth', a: 'start', w: HW - 14 });
    detCats.forEach((c, j) => {
      const id = 'det:' + c, x0 = HW + j * dw, mem = sortIn(det[c]);
      groups[id] = { name: dName(c), what: c === 'none' ? 'no source or sink filed, and no family listed as detached' : 'no single source and sink: ' + dName(c), members: mem, box: { x: x0, y: dy, w: dw, h: dh } };
      mem.forEach((m) => { place[m] = id; });
      marks.push({ t: 'text', x: x0 + PAD, y: dy - 18, s: dName(c), c: 'detc', g: id, a: 'start', w: dw - 2 * PAD });
      marks.push({ t: 'line', x1: x0 + 2, y1: dy, x2: x0 + dw - 4, y2: dy, c: 'rule' });
    });
  }
  // phone list: rows, then cells with something in them or empty
  const list = srcs.map((q) => ({ head: q.name, g: 'row:' + q.id, items: snks.map((s) => ({ label: '→ ' + s.name, g: 'cell:' + q.id + '|' + s.id })) }));
  if (detCats.length) list.push({ head: 'No single source and sink', items: detCats.map((c) => ({ label: dName(c), g: 'det:' + c })) });
  return { id: 'mech', word: 'mechanism', h: total, marks, groups, place, tray: [], list,
    axes: ['Rows: where the electron pair comes from (source).', 'Columns: what takes it (sink).', 'Brackets: the Flynn & Ogilvie category that fills a column or row.', 'Under the table: reactions with no single source and sink.'] };
}

/* ------------------------------------------------------------------ functional group: ox level (x) x band (y)
   Each class is a label in its band (row) and oxidation-level column; the reactions that start from it sit after the
   label (a node's outgoing set). Arrows from class to class are drawn as tracks (width = marks); a straight track keeps
   the skeleton, an arc makes a C–C bond, a loop stays in the same class. Column widths are fitted to the content. */
const BAND_SHORT = { CH: 'C–H', pi: 'C=C, C≡C', arene: 'arene', X: 'leaving group', O: 'C–O', CO: 'carbonyl', N: 'nitrogen', S: 'sulfur', M: 'C–metal, C–P' };
const tw = (s, px = 15, k = 0.56) => [...String(s)].reduce((a, ch) => a + (/[₀-₉⁰-⁹⁺⁻]/.test(ch) ? 0.62 : /[–—→≡=]/.test(ch) ? 1.05 : /[il.,:()'’ ]/.test(ch) ? 0.55 : /[A-Z]/.test(ch) ? 1.18 : 1) * px * k, 0);
function fgv() {
  // Rows are oxidation levels (CO2 at the top), so "up = oxidation", the way the glyph tilts. Within a row the classes
  // run in band order (a family of compounds per stretch, split by a rule), each followed by the reactions that start
  // from it. A grid with aligned band columns was tried first: 39 classes needed 530-780 px of height for 500.
  const HW = 58, top = 34, trayH = 34, LH = P, SEP = 18;
  const bandsMeta = A.bands && A.bands.length ? A.bands : [...new Set(A.fg.map((f) => f.band))].map((id) => ({ id, name: id }));
  const bands = bandsMeta.map((b) => b.id).filter((b) => A.fg.some((f) => f.band === b));
  const bandName = Object.fromEntries(bandsMeta.map((b) => [b.id, b.name]));
  const oxs = [4, 3, 2, 1, 0, null].filter((o) => A.fg.some((f) => (f.ox ?? null) === o));
  const out = {}; R.filter(hasEx).forEach((r) => { (out[r.from[0]] ||= []).push(r.id); });
  const unplaced = R.filter((r) => !hasEx(r)).map((r) => r.id);
  const avail = W - HW - 2 * PAD;
  function flowRow(o) {
    let x = 0, y = 0, lineH = LH, prevBand = null; const blocks = [], seps = [];
    for (const b of bands) for (const f of A.fg.filter((q) => q.band === b && (q.ox ?? null) === o)) {
      const n = (out[f.id] || []).length, lw = Math.ceil(tw(f.short, 15, 0.66)) + 12;
      const k = Math.max(1, Math.floor((avail - lw + (P - 18)) / P)), rows = n ? Math.ceil(n / k) : 0;
      const bw = lw + (n ? Math.min(n, k) * P : 2), bh = LH * Math.max(1, rows);
      const gap = prevBand == null ? 0 : prevBand !== b ? SEP : 12;
      if (x > 0 && x + gap + bw > avail) { x = 0; y += lineH; lineH = LH; }
      else if (x > 0 && prevBand !== b) seps.push({ x: x + SEP / 2, y, h: Math.max(lineH, bh) });
      if (x > 0) x += gap;
      blocks.push({ f: f.id, b, x, y, lw, k, n, rows, bw, bh });
      x += bw; lineH = Math.max(lineH, bh); prevBand = b;
    }
    return { blocks, seps, h: y + lineH };
  }
  const flows = Object.fromEntries(oxs.map((o) => [String(o), flowRow(o)]));
  const rh = oxs.map((o) => flows[String(o)].h + 2 * PAD);
  const marks = [], groups = {}, place = {}, anchor = {};
  let y = top; const rowY = {};
  oxs.forEach((o, i) => { rowY[o] = y; y += rh[i]; });
  const gridBot = y;
  // band legend: the order every row follows; each name selects the family
  marks.push({ t: 'text', x: 0, y: 4, s: 'level', c: 'axis', a: 'start', w: HW - 6 });
  { let x = HW + PAD; bands.forEach((b, j) => {
    const w = Math.ceil(tw(BAND_SHORT[b] || b)) + 10;
    const ids = A.fg.filter((f) => f.band === b).map((f) => f.id);
    const mem = R.filter((r) => hasEx(r) && ids.includes(r.from[0])).map((r) => r.id);
    groups['band:' + b] = { name: bandName[b] || b, what: 'a family of compounds: everything that starts from one of its classes', members: sortIn(mem) };
    marks.push({ t: 'text', x, y: 2, s: BAND_SHORT[b] || b, c: 'bandh', g: 'band:' + b, a: 'start', w, title: bandName[b] + ': left to right in every row, in this order' });
    x += w + 18;
  }); if (x > W + 4) warn.push('functional group: band legend ' + Math.round(x) + ' wide'); }
  marks.push({ t: 'line', x1: 0, y1: top, x2: W, y2: top, c: 'heavy' });
  oxs.forEach((o, i) => {
    if (i) marks.push({ t: 'line', x1: 0, y1: rowY[o], x2: W, y2: rowY[o], c: o == null ? 'heavy' : 'hair' });
    marks.push({ t: 'text', x: 0, y: rowY[o] + PAD, s: o == null ? '—' : String(o), c: 'oxh', a: 'start', w: HW - 8, title: o == null ? 'no single oxidation level' : 'oxidation level ' + o });
    const { blocks, seps } = flows[String(o)];
    seps.forEach((sp) => marks.push({ t: 'line', x1: HW + PAD + sp.x, y1: rowY[o] + PAD + sp.y + 2, x2: HW + PAD + sp.x, y2: rowY[o] + PAD + sp.y + sp.h - 2, c: 'rule' }));
    blocks.forEach((bl) => {
      const f = fgById[bl.f], x0 = HW + PAD + bl.x, y0 = rowY[o] + PAD + bl.y;
      const mem2 = sortIn([...(out[f.id] || [])]);
      const gid = 'node:' + f.id, gx = x0 + bl.lw, gy = y0;
      groups[gid] = { name: f.name, what: 'what ' + f.name + ' can become (reactions that start from it)' + (f.note ? '. ' + f.note : ''), band: f.band, members: mem2,
        box: { x: gx - PAD, y: gy - PAD + (P - 18) / 2, w: Math.max(1, Math.min(bl.n, bl.k)) * P + 2 * PAD - (P - 18), h: Math.max(1, bl.rows) * P + 2 * PAD - (P - 18) }, nobox: true };
      mem2.forEach((m) => { place[m] = gid; });
      anchor[f.id] = { x: x0 + bl.lw / 2 - 4, y: y0 + 11, hw: bl.lw / 2 };
      marks.push({ t: 'text', x: x0, y: y0 + 1, s: f.short, c: 'node' + (mem2.length ? '' : ' none'), g: gid, a: 'start', w: bl.lw, title: f.name });
    });
  });
  // edges: first class in -> first class out, drawn class label to class label
  const edges = {};
  R.filter(hasEx).forEach((r) => { const k = r.from[0] + '>' + r.to[0] + (r.cc ? '|cc' : ''); (edges[k] ||= []).push(r.id); });
  Object.entries(edges).sort((a, b) => a[1].length - b[1].length).forEach(([k, ids]) => {
    const [pair, cc] = k.split('|'); const [f, t] = pair.split('>'); const a = anchor[f], b = anchor[t];
    if (!a || !b) { warn.push('fg: unknown class in ' + k); return; }
    const mk = ids.reduce((s, i) => s + (byId[i].marks || 0), 0), sw = Math.max(1.2, Math.min(7, mk * 0.4));
    let d;
    if (f === t) d = `M${r2(a.x - 6)} ${r2(a.y - 10)}C${r2(a.x - 26)} ${r2(a.y - 40)} ${r2(a.x + 26)} ${r2(a.y - 40)} ${r2(a.x + 6)} ${r2(a.y - 10)}`;
    else {
      const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
      const off = (q) => Math.min(Math.abs(ux) > 1e-6 ? (q.hw + 2) / Math.abs(ux) : 1e9, Math.abs(uy) > 1e-6 ? 12 / Math.abs(uy) : 1e9);
      const rev = edges[t + '>' + f + (cc ? '|cc' : '')] ? 4 : 0, nx = -uy * rev, ny = ux * rev;
      const sx = a.x + ux * off(a) + nx, sy = a.y + uy * off(a) + ny, ex = b.x - ux * (off(b) + 3) + nx, ey = b.y - uy * (off(b) + 3) + ny;
      if (!cc) d = `M${r2(sx)} ${r2(sy)}L${r2(ex)} ${r2(ey)}`;
      else { const bulge = Math.max(18, L * 0.22); let px = -uy, py = ux; if (py > 0) { px = -px; py = -py; } d = `M${r2(sx)} ${r2(sy)}Q${r2((sx + ex) / 2 + px * bulge)} ${r2((sy + ey) / 2 + py * bulge)} ${r2(ex)} ${r2(ey)}`; }
    }
    // the edge is a group (for drills and routes) but is not drawn here: the page draws a track from each selected or
    // hovered glyph to its class out, at run time. All 80-odd tracks at once were a hairball (tried, 5 Dec).
    const gid = 'edge:' + k;
    groups[gid] = { name: fgById[f].name + ' → ' + fgById[t].name + (cc ? ', C–C bond made' : ''), what: 'the arrow from one class to the other', members: sortIn([...ids]), d, sw: r2(sw) };
    void d;
  });
  let h = gridBot;
  if (unplaced.length) { addTray(groups, place, marks, unplaced, gridBot + 12, 'No example reaction, so no class change'); h = gridBot + trayH + 10; }
  if (h > H) warn.push(`functional group: ${Math.round(h)} > ${H} tall`);
  const list = bands.map((b) => ({ head: BAND_SHORT[b] || b, g: 'band:' + b, items: A.fg.filter((f) => f.band === b).sort((p, q) => (q.ox ?? -1) - (p.ox ?? -1)).map((f) => ({ label: f.short + (f.short !== f.name ? ' · ' + f.name : ''), g: 'node:' + f.id })) }));
  if (unplaced.length) list.push({ head: 'No example reaction', items: [{ label: 'no class change', g: 'tray' }] });
  return { id: 'fg', word: 'functional group', h, marks, groups, place, tray: unplaced, list,
    axes: ['Up: the oxidation level of the functional carbon, 0 to 4. A move up is an oxidation.', 'Across: families of compounds.', 'Each reaction sits after the class it starts from. Its glyph tilts the way it moves.', 'Select or point at a reaction to draw its track to the class it makes: straight keeps the skeleton, an arc makes a C–C bond. Width: audited marks.',
      "Levels: Claude's table; check. Choices flagged in the data: " + A.fg.filter((f) => /^Choice/.test(f.note || '')).map((f) => f.short + ' at ' + f.ox).join(', ') + '.'] };
}
function addTray(groups, place, marks, ids, y, label) {
  const lw = Math.ceil(tw(label, 15, 0.5)) + 16, bw = ids.length * P + 2 * PAD, x0 = W - bw - lw;
  groups.tray = { name: label, members: ids, box: { x: x0 + lw, y: y - 4, w: bw, h: 34 } };
  ids.forEach((m) => { place[m] = 'tray'; });
  marks.push({ t: 'text', x: x0, y: y + 2, s: label, c: 'trayl', g: 'tray', a: 'start', w: lw - 10 });
}

/* ------------------------------------------------------------------ disconnection: the motif made */
function dis() {
  // Tiers: motifs with two groups 1,n apart (by n), the other motifs, then no motif. Cells wrap five to a line; each cell
  // is headed by the motif's short form and its schematic (the stage-A glyph text), the full name in the readout.
  const HW = 132, head = 40, gap = 8, PER = 5;
  const withEx = R.filter(hasEx), unplaced = R.filter((r) => !hasEx(r)).map((r) => r.id);
  const nOf = (m) => { const x = (m.name + ' ' + (m.short || '')).match(/\b1,(\d)\b/); return x ? +x[1] : null; };
  const t1 = A.motifs.filter((m) => nOf(m) != null).sort((a, b) => nOf(a) - nOf(b));
  const t2 = A.motifs.filter((m) => nOf(m) == null);
  const mem = (pred) => sortIn(withEx.filter(pred).map((r) => r.id));
  const mc = (m) => ({ id: 'motif:' + m.id, name: m.name, short: m.short || m.name, glyph: m.glyph && m.glyph !== m.short ? m.glyph : null, motif: m.id, mem: mem((r) => r.motif === m.id) });
  const tiers = [
    { id: 't1', name: '1,n apart', cells: t1.map(mc) },
    { id: 't2', name: 'other motifs', cells: t2.map(mc) },
    { id: 't3', name: 'no motif', cells: [
      { id: 'nomotif:cc', name: 'C–C bond made, no listed motif', short: 'C–C made, no motif', mem: mem((r) => !r.motif && r.cc) },
      { id: 'nomotif:fgi', name: 'functional group change only (FGI)', short: 'FGI only', mem: mem((r) => !r.motif && !r.cc) }] },
  ].filter((t) => t.cells.length);
  const marks = [], groups = {}, place = {};
  const avail = W - HW, cw0 = avail / PER;
  let y = 0;
  tiers.forEach((t, ti) => {
    if (ti) marks.push({ t: 'line', x1: 0, y1: y - gap / 2, x2: W, y2: y - gap / 2, c: 'heavy' });
    groups['tier:' + t.id] = { name: t.name, members: t.cells.flatMap((c) => c.mem) };
    marks.push({ t: 'text', x: 0, y: y + 4, s: t.name, c: 'tierh', g: 'tier:' + t.id, a: 'start', w: HW - 8 });
    // lines of cells: fixed width in tiers 1-2; tier 3 by count (min 30 %)
    const rowsOf = [];
    if (t.id === 't3') {
      const c = t.cells.map((x) => Math.max(0.3, x.mem.length)), sum = c.reduce((a, b) => a + b, 0);
      let ws = c.map((v) => Math.max(avail * 0.3, (avail * v) / sum)); const k = avail / ws.reduce((a, b) => a + b, 0); ws = ws.map((w) => w * k);
      rowsOf.push(t.cells.map((cell, j) => ({ cell, w: ws[j] })));
    } else for (let i = 0; i < t.cells.length; i += PER) rowsOf.push(t.cells.slice(i, i + PER).map((cell) => ({ cell, w: cw0 })));
    rowsOf.forEach((row, ri) => {
      const h = head + Math.max(...row.map((c) => cellH(c.cell.mem.length, c.w, 24)));
      if (ri) marks.push({ t: 'line', x1: HW, y1: y, x2: W, y2: y, c: 'hair' });
      let x = HW;
      row.forEach(({ cell: c, w }, j) => {
        marks.push({ t: 'line', x1: x, y1: y + 2, x2: x, y2: y + h - 2, c: 'hair' });
        const m = c.motif ? A.motifs.find((q) => q.id === c.motif) : null;
        groups[c.id] = { name: c.name, what: m ? (m.disconnection || '') : '', members: c.mem, box: { x, y: y + head, w, h: h - head } };
        c.mem.forEach((id) => { place[id] = c.id; });
        marks.push({ t: 'motif', x: x + PAD, y: y + 4, w: w - 2 * PAD, s: c.short, name: c.name, glyph: c.glyph || null, g: c.id, motif: c.motif || null });
        x += w;
      });
      y += h;
    });
    y += gap;
  });
  let total = y - gap;
  if (unplaced.length) { addTray(groups, place, marks, unplaced, total + 14, 'No example reaction, so no product to read'); total += 50; }
  if (total > H) warn.push(`disconnection: ${Math.round(total)} > ${H} tall`);
  const list = tiers.map((t) => ({ head: t.name, g: 'tier:' + t.id, items: t.cells.map((c) => ({ label: c.short + (c.short !== c.name ? ' · ' + c.name : ''), g: c.id })) }));
  if (unplaced.length) list.push({ head: 'No example reaction', items: [{ label: 'no product to read', g: 'tray' }] });
  return { id: 'dis', word: 'disconnection', h: total, marks, groups, place, tray: unplaced, list,
    axes: ['Top: two functional groups 1,n apart in the product, ordered by n. Count the atoms, then disconnect.', 'Middle: the other motifs a reaction leaves behind.', 'Bottom: no listed motif. Split into "a C–C bond is made" and "only the functional group changes" (FGI).', 'Motif tags are Claude\'s candidates, kept only where RDKit finds the motif at a bond the reaction made.'] };
}

/* ------------------------------------------------------------------ reagent: family x the highest ox level touched */
function fitCols(n, minW, avail, total) {
  // heights are step functions of width, so local moves stall: a seeded random search, then 4 px moves
  let seed = 11; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const spare = avail - minW.reduce((a, b) => a + b, 0);
  let cw = minW.map((m) => m + spare / n), bestH = total(cw);
  for (let it = 0; it < 6000; it++) {
    const wts = minW.map(() => -Math.log(rnd() + 1e-9)), sw = wts.reduce((a, b) => a + b, 0);
    const t = wts.map((x, j) => minW[j] + spare * x / sw), v = total(t);
    if (v < bestH - 0.01) { bestH = v; cw = t; }
  }
  for (let it = 0; it < 300; it++) {
    const base = total(cw); let best = null;
    for (let a = 0; a < n; a++) for (let c = 0; c < n; c++) {
      if (a === c || cw[a] - 4 < minW[a]) continue;
      const t = cw.slice(); t[a] -= 4; t[c] += 4; const v = total(t);
      if (v < base - 0.01 && (!best || v < best.v)) best = { v, t };
    }
    if (!best) break; cw = best.t;
  }
  // even out: move width towards equal shares wherever that costs no height
  for (let it = 0; it < 200; it++) {
    const base = total(cw), mean = avail / n; let moved = false;
    for (let a = 0; a < n && !moved; a++) for (let c = 0; c < n && !moved; c++) {
      if (cw[a] <= mean || cw[c] >= mean || cw[a] - 4 < minW[a]) continue;
      const t = cw.slice(); t[a] -= 4; t[c] += 4; if (total(t) <= base + 0.01) { cw = t; moved = true; }
    }
    if (!moved) break;
  }
  return cw;
}
function rea() {
  const HW = 196, top = 40, cols = [0, 1, 2, 3, 4, null];
  const lvl = (r) => { const v = [...(r.from || []), ...(r.to || [])].map((f) => fgById[f] && fgById[f].ox).filter((o) => o != null); return v.length ? Math.max(...v) : null; };
  const rows = [...A.reagentClasses]; if (R.some((r) => !r.reagentClass)) rows.push({ id: '__none', name: 'Not classed' });
  const cell = {}; R.forEach((r) => { const k = (r.reagentClass || '__none') + '|' + lvl(r); (cell[k] ||= []).push(r.id); });
  const RP = 3; // tighter cell padding: 13 families in 500 px
  const rhOf = (cwv) => rows.map((q) => Math.max(...cols.map((o, j) => cellH((cell[q.id + '|' + o] || []).length, cwv[j], 28, RP))));
  const cwArr = fitCols(cols.length, cols.map(() => 2 * RP + P + 24), W - HW, (t) => rhOf(t).reduce((a, b) => a + b, 0));
  const cxArr = []; { let x = HW; cwArr.forEach((w) => { cxArr.push(x); x += w; }); }
  const colW = (o) => cwArr[cols.indexOf(o)], colX = (o) => cxArr[cols.indexOf(o)];
  const rh = rhOf(cwArr);
  const marks = [], groups = {}, place = {};
  let y = top; const ry = rh.map((h) => { const v = y; y += h; return v; });
  if (y > H) warn.push(`reagent: ${Math.round(y)} > ${H} tall`);
  marks.push({ t: 'text', x: HW, y: 2, s: 'highest oxidation level the reaction touches →', c: 'axis', a: 'start', w: 360 });
  cols.forEach((o) => {
    const gid = 'ox:' + o;
    groups[gid] = { name: o == null ? 'no oxidation level' : 'oxidation level ' + o, what: o == null ? 'no example reaction or no class' : 'reactions whose highest level is ' + o, members: rows.flatMap((q) => cell[q.id + '|' + o] || []) };
    marks.push({ t: 'text', x: colX(o) + PAD, y: 20, s: o == null ? '—' : String(o), c: 'oxh', g: gid, a: 'start', w: colW(o) - 2 * PAD });
    marks.push({ t: 'line', x1: colX(o), y1: top - 4, x2: colX(o), y2: y, c: 'hair' });
  });
  marks.push({ t: 'line', x1: 0, y1: top, x2: W, y2: top, c: 'heavy' });
  rows.forEach((q, i) => {
    if (i) marks.push({ t: 'line', x1: 0, y1: ry[i], x2: W, y2: ry[i], c: 'hair' });
    const mem = cols.flatMap((o) => cell[q.id + '|' + o] || []);
    groups['rc:' + q.id] = { name: q.name, what: 'the reagent family', members: mem };
    marks.push({ t: 'text', x: 0, y: ry[i] + 4, s: q.name.replace(/\s*\(.*\)$/, ''), c: 'rch', g: 'rc:' + q.id, a: 'start', w: HW - 12, h: rh[i], title: q.name });
    cols.forEach((o) => {
      const id = 'rcell:' + q.id + '|' + o, m2 = sortIn(cell[q.id + '|' + o] || []);
      groups[id] = { name: q.name + ' at level ' + (o == null ? '—' : o), members: m2, box: { x: colX(o), y: ry[i], w: colW(o), h: rh[i] } };
      m2.forEach((m) => { place[m] = id; });
    });
  });
  const list = rows.map((q) => ({ head: q.name, g: 'rc:' + q.id, items: cols.map((o) => ({ label: o == null ? 'level —' : 'level ' + o, g: 'rcell:' + q.id + '|' + o })) }));
  return { id: 'rea', word: 'reagent', h: y, pad: RP, marks, groups, place, tray: [], list,
    axes: ['Rows: reagent families (filed by Claude, provisional).', 'Across: the highest oxidation level among the classes the reaction consumes or makes. For hydrides, where they can start; for oxidants, where they stop. Reading along a row reads the selectivity ladder.', "Levels: Claude's table; check."] };
}

const views = [mech(), fgv(), dis(), rea()];
for (const v of views) {
  const missing = R.filter((r) => !v.place[r.id]).map((r) => r.id);
  if (missing.length) warn.push(`${v.id}: unplaced ${missing.join(', ')}`);
}
const out = { note: `Frozen layouts from ${src} (${R.length} reactions), made by make_layout.mjs. Reference box ${W} x ${H}; pitch ${P}px.`, ref: { w: W, h: H }, pitch: P, pad: PAD, atlas: src, views };
fs.writeFileSync(path.join(here, 'layout.js'), '// Generated by make_layout.mjs. Do not edit.\nwindow.LAYOUT = ' + JSON.stringify(out) + ';\n');
console.log(out.note); views.forEach((v) => console.log(`  ${v.id}: height ${Math.round(v.h)}, groups ${Object.keys(v.groups).length}, marks ${v.marks.length}, tray ${v.tray.length}`));
if (warn.length) console.log('WARN\n  ' + warn.join('\n  '));
