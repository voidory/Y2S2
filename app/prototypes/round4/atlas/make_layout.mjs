// Frozen layouts for the four Atlas views, computed once from the atlas data and written to layout.js.
// Every reaction is a glyph plus its short name (13 px), so items have their own widths (data/labelw.json, measured in
// the browser by measure.cjs; an estimate if missing). Layouts are made for two reference widths of the map: 960 px (the
// readout column open, 1280-1366 px windows) and 1200 px (the key closed; 1280 px windows and up). The page takes the widest reference that fits
// and only stretches it: group rectangles scale up, items keep their px size and flow inside them with the same rule as
// here, so a wider window adds air, never overflow. Heights are what the content needs: the map scrolls under a sticky
// head where a view is taller than the window (readable beats fitting).
// Run: node app/prototypes/round4/atlas/make_layout.mjs
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, 'index.html'), 'utf8');
const src = (html.match(/<script src="((?:stub-atlas|data\/atlas)\.js)"><\/script>/) || [])[1];
if (!src) throw new Error('index.html loads no atlas script');
const load = (f) => { const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(here, f), 'utf8'), ctx); return ctx.window; };
const A = load(src).ATLAS;
const LXS = Object.fromEntries((load('data/cm2031.js').CM2031.lexicon || []).map((e) => [e.id, e]));

const REFS = [940, 1200], P = 22, PAD = 6, GH = 18, GAPX = 6;   // reference widths; row pitch; cell padding; glyph; gap
const warn = [];
const R = A.reactions;
const byId = Object.fromEntries(R.map((r) => [r.id, r]));
const fgById = Object.fromEntries(A.fg.map((f) => [f.id, f]));
const hasEx = (r) => !!(r.ex && r.from && r.from.length && r.to && r.to.length);
const r2 = (x) => Math.round(x * 10) / 10;
// text width estimate for heads (labels of glyphs are measured)
const tw = (s, px = 15, k = 0.56) => [...String(s)].reduce((a, ch) => a + (/[₀-₉⁰-⁹⁺⁻]/.test(ch) ? 0.62 : /[–—→≡=]/.test(ch) ? 1.05 : /[il.,:()'’ ]/.test(ch) ? 0.55 : /[A-Z]/.test(ch) ? 1.18 : 1) * px * k, 0);
const stripTags = (h) => String(h || '').replace(/<[^>]+>/g, '');
let LW = {}; try { LW = JSON.parse(fs.readFileSync(path.join(here, 'data/labelw.json'), 'utf8')); } catch (e) { warn.push('data/labelw.json missing: label widths estimated (run measure.cjs)'); }
const short = (r) => r.short || r.name;
const IW = Object.fromEntries(R.map((r) => [r.id, Math.ceil(GH + 3 + (LW[r.id] != null ? LW[r.id] : tw(short(r), 13, 0.52)) + 4)]));
// the packing rule (the page uses the same one): left to right, wrap when the next item would cross the right padding
// Two packing styles. Table cells (mechanism, reagent, the detached groups) stack one item per line, so two names never
// sit side by side and read as one phrase. Wide cells (functional-group rows, motifs, trays) flow, with a wide gap
// (GAPF) between items against the 3 px between a glyph and its own name.
// Table cells are a grid of aligned columns (column width = the cell's widest item, 20 px between columns), so a
// name always starts at a column line and never reads on into its neighbour.
const STACK = { stack: true, gap: 20 }, FLOW = { stack: false, gap: 16 };
let CUR = STACK;
function gridOf(ids, w, pad = PAD, G = STACK.gap) {
  const cw = Math.max(18, ...ids.map((id) => IW[id])), k = Math.max(1, Math.floor((w - 2 * pad + G) / (cw + G)));
  return { cw, k, rows: Math.ceil(ids.length / k) };
}
function flow(ids, w, pad = PAD, st = CUR) {
  if (st.stack) { const g = gridOf(ids, w, pad, st.gap); return { lines: g.rows, h: g.rows ? (g.rows - 1) * P + GH + 2 * pad : 0, w: Math.min(ids.length, g.k) * (g.cw + st.gap) - st.gap + 2 * pad }; }
  let x = pad, y = pad, lines = ids.length ? 1 : 0, maxx = 0; const G = st.gap;
  for (const id of ids) { if (x > pad && x + IW[id] > w - pad + 0.01) { x = pad; y += P; lines++; } x += IW[id] + G; maxx = Math.max(maxx, x - G); }
  return { lines, h: lines ? (lines - 1) * P + GH + 2 * pad : 0, w: maxx + pad };
}
const cellH = (ids, w, min = 30, pad = PAD) => Math.max(min, flow(ids, w, pad).h);
const minW = (ids, pad = PAD) => (ids.length ? Math.max(...ids.map((id) => IW[id])) + 2 * pad : 0);
const sumW = (ids) => ids.reduce((s, id) => s + IW[id] + CUR.gap, 0) - (ids.length ? CUR.gap : 0);
// order inside a group: by the substrate's level, then the change, then course order
const courseIdx = Object.fromEntries(R.map((r, i) => [r.id, i]));
const oxOf = (id) => (fgById[id] && fgById[id].ox != null ? fgById[id].ox : 9);
const sortIn = (ids) => ids.sort((a, b) => {
  const A1 = byId[a], B1 = byId[b];
  if (!hasEx(A1) || !hasEx(B1)) return (hasEx(A1) ? 0 : 1) - (hasEx(B1) ? 0 : 1) || courseIdx[a] - courseIdx[b];
  return (oxOf(A1.from[0]) - oxOf(B1.from[0])) || ((oxOf(A1.to[0]) - oxOf(A1.from[0])) - (oxOf(B1.to[0]) - oxOf(B1.from[0]))) || (courseIdx[a] - courseIdx[b]);
});
const catName = Object.fromEntries(A.cats.map((c) => [c.id, c.name]));

function fitCols(n, minWs, avail, total) {
  // heights are step functions of width, so local moves stall: a seeded random search, then 4 px moves, then evening out
  let seed = 11; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const spare = avail - minWs.reduce((a, b) => a + b, 0);
  if (spare < 0) { warn.push(`fitCols: columns need ${Math.round(-spare)} px more than ${Math.round(avail)}`); return minWs.map((m) => m * avail / (avail - spare)); }
  let cw = minWs.map((m) => m + spare / n), bestH = total(cw);
  for (let it = 0; it < 5000; it++) {
    const wts = minWs.map(() => -Math.log(rnd() + 1e-9)), sw = wts.reduce((a, b) => a + b, 0);
    const t = wts.map((x, j) => minWs[j] + spare * x / sw), v = total(t);
    if (v < bestH - 0.01) { bestH = v; cw = t; }
  }
  for (let it = 0; it < 300; it++) {
    const base = total(cw); let best = null;
    for (let a = 0; a < n; a++) for (let c = 0; c < n; c++) {
      if (a === c || cw[a] - 4 < minWs[a]) continue;
      const t = cw.slice(); t[a] -= 4; t[c] += 4; const v = total(t);
      if (v < base - 0.01 && (!best || v < best.v)) best = { v, t };
    }
    if (!best) break; cw = best.t;
  }
  for (let it = 0; it < 300; it++) {
    const base = total(cw), mean = avail / n; let moved = false;
    for (let a = 0; a < n && !moved; a++) for (let c = 0; c < n && !moved; c++) {
      if (cw[a] <= mean || cw[c] >= mean || cw[a] - 4 < minWs[a]) continue;
      const t = cw.slice(); t[a] -= 4; t[c] += 4; if (total(t) <= base + 0.01) { cw = t; moved = true; }
    }
    if (!moved) break;
  }
  return cw;
}
const xs = (x0, ws) => { const o = []; let x = x0; ws.forEach((w) => { o.push(x); x += w; }); return o; };

/* ------------------------------------------------------------------ mechanism: source x sink */
// Two source rows read as the same thing (an enolate is a carbon nucleophile), so their heads list who is in them.
// Written from the rows' members in atlas.json, not from general chemistry.
const SRC_SUB = {
  C: 'C–M, C≡C⁻, CN⁻, ylides, dithiane anion (enolates: own row)',
  en: 'Enols, enolates, enamines: the nucleophilic C is α to C=O',
};
function mech(W) {
  CUR = STACK;
  const HW = W < 1100 ? 106 : 184, top = 58, gap = 22;
  const srcs = A.sources, snks = A.sinks;
  const inGrid = (r) => r.source && r.sink && srcs.some((s) => s.id === r.source) && snks.some((s) => s.id === r.sink);
  const cell = {}; const det = {};
  const detOf = {}; (A.detached || []).forEach((d, i) => (d.fams || []).forEach((f) => { detOf[f] = 'd' + i; }));
  const detName = Object.fromEntries((A.detached || []).map((d, i) => ['d' + i, d.name]));
  for (const r of R) {
    if (inGrid(r)) (cell[r.source + '|' + r.sink] ||= []).push(r.id);
    else (det[detOf[r.fam] || (A.detached ? 'none' : (r.cat || 'none'))] ||= []).push(r.id);
  }
  Object.values(cell).forEach(sortIn); Object.values(det).forEach(sortIn);
  const avail = W - HW;
  const headMin = srcs.map((q) => 8 + 21 * Math.ceil(tw(q.name, 17, 0.6) / (HW - 14)) + (SRC_SUB[q.id] ? Math.ceil(tw(SRC_SUB[q.id], 13, 0.56) / (HW - 14)) * 17 : 0) + 6);
  const colMin = snks.map((s) => Math.max(minW(srcs.flatMap((q) => cell[q.id + '|' + s.id] || [])), Math.ceil(tw(s.short || s.name, 16, 0.62)) + 2 * PAD + 22, 60));
  const rowsH = (cw) => srcs.map((q, i) => Math.max(headMin[i], ...snks.map((s, j) => cellH(cell[q.id + '|' + s.id] || [], cw[j], 30))));
  const cw = fitCols(snks.length, colMin, avail, (t) => rowsH(t).reduce((a, b) => a + b, 0));
  const cx = xs(HW, cw), rh = rowsH(cw), ry = xs(top, rh);
  const gridBot = top + rh.reduce((a, b) => a + b, 0);
  const detCats = (A.detached ? Object.keys(detName) : A.cats.map((c) => c.id)).filter((c) => det[c]).concat(det.none ? ['none'] : []);
  const dName = (c) => (c === 'none' ? 'not filed' : detName[c] || catName[c]);
  const dy = gridBot + gap + 20;
  const dmin = detCats.map((c) => Math.max(minW(det[c]), Math.ceil(tw(dName(c), 15, 0.6)) + 2 * PAD + 24));
  const dw = detCats.length ? fitCols(detCats.length, dmin, avail, (t) => Math.max(...detCats.map((c, j) => cellH(det[c], t[j], 28))) * 1000 + t.reduce((s, w, j) => s + Math.abs(w - avail / detCats.length) * 0, 0)) : [];
  const dx = xs(HW, dw);
  const dh = detCats.length ? Math.max(...detCats.map((c, j) => cellH(det[c], dw[j], 28))) : 0;
  const total = detCats.length ? dy + dh : gridBot;
  const marks = [], groups = {}, place = {};
  marks.push({ t: 'line', x1: HW, y1: top, x2: W, y2: top, c: 'heavy' });
  marks.push({ t: 'line', x1: 0, y1: gridBot, x2: W, y2: gridBot, c: 'heavy' });
  ry.slice(1).forEach((yy) => marks.push({ t: 'line', x1: 0, y1: yy, x2: W, y2: yy, c: 'hair' }));
  [...cx, W].forEach((xx) => { marks.push({ t: 'line', x1: xx, y1: top - 28, x2: xx, y2: top, c: 'hair', hd: 1 }); marks.push({ t: 'line', x1: xx, y1: top, x2: xx, y2: gridBot, c: 'hair' }); });
  srcs.forEach((q, i) => {
    const mem = snks.flatMap((s) => cell[q.id + '|' + s.id] || []);
    groups['row:' + q.id] = { name: q.name, what: 'every reaction whose electron pair comes from ' + q.name + (SRC_SUB[q.id] ? '. ' + SRC_SUB[q.id] + '.' : ''), members: mem };
    marks.push({ t: 'text', x: 0, y: ry[i] + 7, s: q.name, sub: SRC_SUB[q.id] || null, c: 'rowh', g: 'row:' + q.id, a: 'start', w: HW - 14 });
  });
  snks.forEach((s, j) => {
    const mem = srcs.flatMap((q) => cell[q.id + '|' + s.id] || []);
    groups['col:' + s.id] = { name: s.name, what: 'every reaction whose pair goes into ' + s.name, members: mem };
    marks.push({ t: 'text', x: cx[j] + PAD, y: top - 24, s: s.short || s.name, c: 'colh', g: 'col:' + s.id, a: 'start', w: cw[j] - 2 * PAD, title: s.name, hd: 1 });
  });
  srcs.forEach((q, i) => snks.forEach((s, j) => {
    const id = 'cell:' + q.id + '|' + s.id, mem = cell[q.id + '|' + s.id] || [];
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
    marks.push({ t: 'bracket', x1: x0, x2: x1, y: 18, c: 'brk', hd: 1 });
    marks.push({ t: 'text', x: x0, y: 0, s: catName[rn.c], c: 'brkl', g: gid, a: 'start', w: x1 - x0, hd: 1 });
  });
  const rowCat = srcs.map((q) => domCat(groups['row:' + q.id].members));
  const rruns = []; rowCat.forEach((c, i) => { if (!c || used.has(c)) return; const last = rruns[rruns.length - 1]; if (last && last.c === c && last.i1 === i - 1) last.i1 = i; else rruns.push({ c, i0: i, i1: i }); });
  rruns.forEach((rn) => {
    const y0 = ry[rn.i0] + 3, y1 = ry[rn.i1] + rh[rn.i1] - 3, gid = 'cat:' + rn.c;
    groups[gid] ||= { name: catName[rn.c], what: 'the whole category, as filed', members: R.filter((r) => r.cat === rn.c).map((r) => r.id) };
    marks.push({ t: 'vbracket', x: HW - 6, y1: y0, y2: y1, c: 'brk' });
    marks.push({ t: 'text', x: HW - 16, y: (y0 + y1) / 2, s: catName[rn.c], c: 'brkl vert', g: gid, a: 'middle', w: y1 - y0 });
  });
  if (detCats.length) {
    marks.push({ t: 'text', x: 0, y: dy - 20, s: 'No single source and sink', c: 'deth', a: 'start', w: HW - 14 });
    detCats.forEach((c, j) => {
      const id = 'det:' + c, mem = det[c];
      groups[id] = { name: dName(c), what: c === 'none' ? 'no source or sink filed, and no family listed as detached' : 'no single source and sink: ' + dName(c), members: mem, box: { x: dx[j], y: dy, w: dw[j], h: dh } };
      mem.forEach((m) => { place[m] = id; });
      marks.push({ t: 'text', x: dx[j] + PAD, y: dy - 20, s: dName(c), c: 'detc', g: id, a: 'start', w: dw[j] - 2 * PAD });
      marks.push({ t: 'line', x1: dx[j] + 2, y1: dy, x2: dx[j] + dw[j] - 4, y2: dy, c: 'rule' });
    });
  }
  const list = srcs.map((q) => ({ head: q.name, sub: SRC_SUB[q.id] || null, g: 'row:' + q.id, items: snks.map((s) => ({ label: '→ ' + s.name, g: 'cell:' + q.id + '|' + s.id })) }));
  if (detCats.length) list.push({ head: 'No single source and sink', items: detCats.map((c) => ({ label: dName(c), g: 'det:' + c })) });
  return { id: 'mech', word: 'mechanism', w: W, h: total, head: top, marks, groups, place, tray: [], list,
    axes: ['Rows: where the electron pair comes from (source).', 'Columns: what takes it (sink).', 'Brackets: the Flynn & Ogilvie category that fills a column or row.', 'Under the table: reactions with no single source and sink.'] };
}

/* ------------------------------------------------------------------ functional group: rows by oxidation level */
const BAND_SHORT = { CH: 'C–H', pi: 'C=C, C≡C', arene: 'arene', X: 'leaving group', O: 'C–O', CO: 'carbonyl', N: 'nitrogen', S: 'sulfur', M: 'C–metal, C–P' };
function fgv(W) {
  CUR = FLOW;
  // Rows are oxidation levels (CO2 at the top), so "up = oxidation", the way the glyph tilts. Within a row the classes
  // run in band order, each followed by the reactions that start from it (its outgoing set), wrapping like text.
  const HW = 46, top = 34, SEP = 22;
  const bandsMeta = A.bands && A.bands.length ? A.bands : [...new Set(A.fg.map((f) => f.band))].map((id) => ({ id, name: id }));
  const bands = bandsMeta.map((b) => b.id).filter((b) => A.fg.some((f) => f.band === b));
  const bandName = Object.fromEntries(bandsMeta.map((b) => [b.id, b.name]));
  const oxs = [4, 3, 2, 1, 0, null].filter((o) => A.fg.some((f) => (f.ox ?? null) === o));
  const out = {}; R.filter(hasEx).forEach((r) => { (out[r.from[0]] ||= []).push(r.id); });
  Object.values(out).forEach(sortIn);
  const unplaced = sortIn(R.filter((r) => !hasEx(r)).map((r) => r.id));
  const avail = W - HW - 2 * PAD;
  // One line per class that has reactions: the class name in its own column, then its reactions flowing to the right,
  // so a class name never sits mid-line among reactions. Classes that start nothing share one line at the end of
  // their level ("also here"), spaced as a list.
  const CW = Math.ceil(Math.max(...A.fg.filter((f) => (out[f.id] || []).length).map((f) => tw(f.short, 15, 0.66)))) + 16;
  function flowRow(o) {
    let y = 0; const blocks = [], seps = [], idle = [];
    let prevBand = null;
    for (const b of bands) for (const f of A.fg.filter((q) => q.band === b && (q.ox ?? null) === o)) {
      const ids = out[f.id] || [];
      if (!ids.length) { idle.push(f); continue; }
      if (prevBand && prevBand !== b) y += 4; // a little air between families
      const wa = avail - CW, fl = flow(ids, wa, 0);
      blocks.push({ f: f.id, x: 0, y, lw: CW, wa, n: ids.length, lines: fl.lines, bw: CW + fl.w, bh: fl.lines * P });
      y += fl.lines * P; prevBand = b;
    }
    if (idle.length) {
      let x = CW; const ly = y;
      idle.forEach((f) => { const lw = Math.ceil(tw(f.short, 15, 0.66)) + 10; if (x > CW && x + lw > avail) { x = CW; y += P; } blocks.push({ f: f.id, x, y, lw, wa: 0, n: 0, lines: 1, bw: lw, bh: P }); x += lw + 18; });
      blocks.push({ also: true, x: 0, y: ly });
      y += P;
    }
    return { blocks, seps, h: Math.max(y, P) };
  }
  const flows = Object.fromEntries(oxs.map((o) => [String(o), flowRow(o)]));
  const rh = oxs.map((o) => flows[String(o)].h + 2 * PAD);
  const marks = [], groups = {}, place = {};
  const rowY = {}; let y = top; oxs.forEach((o, i) => { rowY[o] = y; y += rh[i]; });
  const gridBot = y;
  marks.push({ t: 'text', x: 0, y: 6, s: 'level', c: 'axis', a: 'start', w: HW - 4, hd: 1 });
  { let x = HW + PAD; bands.forEach((b) => {
    const w = Math.ceil(tw(BAND_SHORT[b] || b)) + 10;
    const ids = A.fg.filter((f) => f.band === b).map((f) => f.id);
    const mem = R.filter((r) => hasEx(r) && ids.includes(r.from[0])).map((r) => r.id);
    groups['band:' + b] = { name: bandName[b] || b, what: 'a family of compounds: everything that starts from one of its classes', members: sortIn(mem) };
    marks.push({ t: 'text', x, y: 4, s: BAND_SHORT[b] || b, c: 'bandh', g: 'band:' + b, a: 'start', w, title: bandName[b] + ': its classes come in this order within every level', hd: 1 });
    x += w + 18;
  }); if (x > W + 4) warn.push('functional group: band legend ' + Math.round(x) + ' wide at ' + W); }
  marks.push({ t: 'line', x1: 0, y1: top, x2: W, y2: top, c: 'heavy' });
  const anchor = {};
  oxs.forEach((o, i) => {
    if (i) marks.push({ t: 'line', x1: 0, y1: rowY[o], x2: W, y2: rowY[o], c: o == null ? 'heavy' : 'hair' });
    marks.push({ t: 'text', x: 0, y: rowY[o] + PAD, s: o == null ? '—' : String(o), c: 'oxh', a: 'start', w: HW - 8, title: o == null ? 'no single oxidation level' : 'oxidation level ' + o });
    const { blocks, seps } = flows[String(o)];
    seps.forEach((sp) => marks.push({ t: 'line', x1: HW + PAD + sp.x, y1: rowY[o] + PAD + sp.y + 1, x2: HW + PAD + sp.x, y2: rowY[o] + PAD + sp.y + sp.h - 3, c: 'rule' }));
    blocks.forEach((bl) => {
      if (bl.also) { marks.push({ t: 'text', x: HW + PAD + bl.x, y: rowY[o] + PAD + bl.y + 2, s: 'also here', c: 'axis', a: 'start', w: CW - 8, title: 'classes at this level that no reaction in the course starts from' }); return; }
      const f = fgById[bl.f], x0 = HW + PAD + bl.x, y0 = rowY[o] + PAD + bl.y, mem = out[f.id] || [];
      const gid = 'node:' + f.id;
      groups[gid] = { name: f.name, what: 'what ' + f.name + ' can become (reactions that start from it)' + (f.note ? '. ' + f.note : ''), notes: f.notes || null, band: f.band, members: mem,
        box: { x: x0 + bl.lw - PAD, y: y0 - PAD, w: bl.wa + 2 * PAD, h: bl.lines * P - (P - GH) + 2 * PAD, fit: 1 }, nobox: true };
      mem.forEach((m) => { place[m] = gid; });
      anchor[f.id] = 1;
      marks.push({ t: 'text', x: x0, y: y0 + 1, s: f.short, c: 'node' + (mem.length ? '' : ' none'), g: gid, a: 'start', w: bl.lw, title: f.name });
    });
  });
  // edges: groups only (drills and routes); the page draws a track per selected or hovered glyph at run time
  const edges = {};
  R.filter(hasEx).forEach((r) => { const k = r.from[0] + '>' + r.to[0] + (r.cc ? '|cc' : ''); (edges[k] ||= []).push(r.id); });
  Object.entries(edges).forEach(([k, ids]) => {
    const [pair, cc] = k.split('|'); const [f, t] = pair.split('>');
    if (!anchor[f] || !anchor[t]) { warn.push('fg: unknown class in ' + k); return; }
    groups['edge:' + k] = { name: fgById[f].name + ' → ' + fgById[t].name + (cc ? ', C–C bond made' : ''), what: 'the arrow from one class to the other', members: sortIn([...ids]) };
  });
  let h = gridBot;
  if (unplaced.length) h = addTray(W, groups, place, marks, unplaced, gridBot + 10, 'No example reaction, so no class change');
  const list = bands.map((b) => ({ head: BAND_SHORT[b] || b, g: 'band:' + b, items: A.fg.filter((f) => f.band === b).sort((p, q) => (q.ox ?? -1) - (p.ox ?? -1)).map((f) => ({ label: f.short + (f.short !== f.name ? ' · ' + f.name : ''), g: 'node:' + f.id })) }));
  if (unplaced.length) list.push({ head: 'No example reaction', items: [{ label: 'no class change', g: 'tray' }] });
  return { id: 'fg', word: 'functional group', w: W, h, head: top, marks, groups, place, tray: unplaced, list,
    axes: ['Up: the oxidation level of the functional carbon, 0 to 4. A move up is an oxidation.', 'Each class has a line: its name, then the reactions that start from it. Classes follow the family order of the legend above (C–H, C=C, arene, …); those that start no reaction share an "also here" line.', 'A glyph tilts with the redox change at carbon; its track runs to the class it makes. The two can differ (NaBH₄ on a keto ester: down a level, but the track runs to the lactone row).', 'Select or point at a reaction to draw its track to the class it makes: straight keeps the skeleton, an arc makes a C–C bond.',
      "Levels: Claude's table; check. Choices flagged in the data: " + A.fg.filter((f) => /^Choice/.test(f.note || '')).map((f) => f.short + ' at ' + f.ox).join(', ') + '.'] };
}
function addTray(W, groups, place, marks, ids, y, label) {
  marks.push({ t: 'line', x1: 0, y1: y, x2: W, y2: y, c: 'rule' });
  marks.push({ t: 'text', x: 0, y: y + 6, s: label, c: 'trayl', g: 'tray', a: 'start', w: W });
  const by = y + 26, bh = flow(ids, W, PAD, FLOW).h;
  groups.tray = { name: label, members: ids, flow: true, box: { x: 0, y: by, w: W, h: bh } };
  ids.forEach((m) => { place[m] = 'tray'; });
  return by + bh;
}

/* ------------------------------------------------------------------ disconnection: the motif made */
function dis(W) {
  CUR = FLOW;
  // Tiers: motifs with two groups 1,n apart (by n), the other motifs, then no motif. Each cell is headed by the motif's
  // short form, its schematic, and one line of what the reactions do (a member's own `change` text from the lexicon).
  const HW = 132, gap = 8;
  const PER = Math.max(2, Math.floor((W - HW) / 250));
  const withEx = R.filter(hasEx), unplaced = sortIn(R.filter((r) => !hasEx(r)).map((r) => r.id));
  const nOf = (m) => { const x = (m.name + ' ' + (m.short || '')).match(/\b1,(\d)\b/); return x ? +x[1] : null; };
  const t1 = A.motifs.filter((m) => nOf(m) != null).sort((a, b) => nOf(a) - nOf(b));
  const t2 = A.motifs.filter((m) => nOf(m) == null);
  const mem = (pred) => sortIn(withEx.filter(pred).map((r) => r.id));
  // the line: of the members' change texts, the one with most arrows (a schematic), first sentence; course order on ties
  const lineOf = (ids) => {
    const c = [...ids].sort((a, b) => courseIdx[a] - courseIdx[b]).map((id) => (LXS[id] && LXS[id].change) || '').filter(Boolean);
    if (!c.length) return null;
    const arrows = (s) => (s.match(/→/g) || []).length;
    const best = c.reduce((a, b) => (arrows(b) > arrows(a) ? b : a));
    const first = best.split(/(?<=[a-z0-9>)])\.\s+(?=[A-Z])/)[0];
    return { html: first, text: stripTags(first) };
  };
  const mc = (m) => { const ms = mem((r) => r.motif === m.id); return { id: 'motif:' + m.id, name: m.name, short: m.short || m.name, glyph: m.glyph && m.glyph !== m.short ? m.glyph : null, motif: m.id, mem: ms, line: lineOf(ms) }; };
  const tiers = [
    { id: 't1', name: '1,n apart', cells: t1.map(mc) },
    { id: 't2', name: 'other motifs', cells: t2.map(mc) },
    { id: 't3', name: 'no motif', cells: [
      { id: 'nomotif:cc', name: 'C–C bond made, no listed motif', short: 'C–C made, no motif', mem: mem((r) => !r.motif && r.cc), line: { html: 'A C–C bond is made; no motif is listed for it', text: 'A C–C bond is made; no motif is listed for it' } },
      { id: 'nomotif:fgi', name: 'functional group change only (FGI)', short: 'FGI only', mem: mem((r) => !r.motif && !r.cc), line: { html: 'The skeleton stays; only the functional group changes', text: 'The skeleton stays; only the functional group changes' } }] },
  ].filter((t) => t.cells.length);
  const marks = [], groups = {}, place = {};
  const avail = W - HW;
  // head: name and schematic on one line (two if they do not fit), then the change line (at most two lines)
  const headOf = (c, w) => 4 + 19 * (c.glyph && tw(c.short, 15, 0.6) + 12 + tw(c.glyph, 13, 0.62) > w - 2 * PAD ? 2 : 1) + (c.line ? Math.min(2, Math.ceil(tw(c.line.text, 13, 0.55) / (w - 2 * PAD))) * 16 : 0) + 6;
  let y = 0;
  tiers.forEach((t, ti) => {
    if (ti) marks.push({ t: 'line', x1: 0, y1: y - gap / 2, x2: W, y2: y - gap / 2, c: 'heavy' });
    groups['tier:' + t.id] = { name: t.name, members: t.cells.flatMap((c) => c.mem) };
    marks.push({ t: 'text', x: 0, y: y + 4, s: t.name, c: 'tierh', g: 'tier:' + t.id, a: 'start', w: HW - 8 });
    const rowsOf = [];
    if (t.id === 't3') {
      const ws = fitCols(t.cells.length, t.cells.map((c) => Math.max(minW(c.mem), avail * 0.3)), avail, (tt) => Math.max(...t.cells.map((c, j) => cellH(c.mem, tt[j], 24))));
      rowsOf.push(t.cells.map((cell, j) => ({ cell, w: ws[j] })));
    } else for (let i = 0; i < t.cells.length; i += PER) rowsOf.push(t.cells.slice(i, i + PER).map((cell) => ({ cell, w: avail / PER })));
    rowsOf.forEach((row, ri) => {
      const head = Math.max(...row.map((c) => headOf(c.cell, c.w)));
      const h = head + Math.max(...row.map((c) => cellH(c.cell.mem, c.w, 24)));
      if (ri) marks.push({ t: 'line', x1: HW, y1: y, x2: W, y2: y, c: 'hair' });
      let x = HW;
      row.forEach(({ cell: c, w }) => {
        marks.push({ t: 'line', x1: x, y1: y + 2, x2: x, y2: y + h - 2, c: 'hair' });
        const m = c.motif ? A.motifs.find((q) => q.id === c.motif) : null;
        groups[c.id] = { name: c.name, what: m ? (m.disconnection || '') : '', notes: m && m.notes ? m.notes : null, line: c.line ? c.line.html : null, members: c.mem, box: { x, y: y + head, w, h: h - head } };
        c.mem.forEach((id) => { place[id] = c.id; });
        marks.push({ t: 'motif', x: x + PAD, y: y + 4, w: w - 2 * PAD, s: c.short, name: c.name, glyph: c.glyph || null, line: c.line ? c.line.html : null, g: c.id, motif: c.motif || null });
        x += w;
      });
      y += h;
    });
    y += gap;
  });
  let total = y - gap;
  if (unplaced.length) total = addTray(W, groups, place, marks, unplaced, total + 10, 'No example reaction, so no product to read');
  const list = tiers.map((t) => ({ head: t.name, g: 'tier:' + t.id, items: t.cells.map((c) => ({ label: c.short + (c.short !== c.name ? ' · ' + c.name : ''), g: c.id })) }));
  if (unplaced.length) list.push({ head: 'No example reaction', items: [{ label: 'no product to read', g: 'tray' }] });
  return { id: 'dis', word: 'disconnection', w: W, h: total, head: 0, marks, groups, place, tray: unplaced, list,
    axes: ['Top: two functional groups 1,n apart in the product, ordered by n. Count the atoms, then disconnect.', 'Middle: the other motifs a reaction leaves behind.', 'Bottom: no listed motif. Split into "a C–C bond is made" and "only the functional group changes" (FGI).', 'Each cell head: the motif, its schematic, and what its reactions do (from the lexicon).', 'Motif tags are Claude\'s candidates, kept only where RDKit finds the motif at a bond the reaction made.'] };
}

/* ------------------------------------------------------------------ reagent: family x the highest ox level touched */
function rea(W) {
  CUR = STACK;
  const HW = 196, top = 44, cols = [0, 1, 2, 3, 4, null], RP = 4;
  const lvl = (r) => { const v = [...(r.from || []), ...(r.to || [])].map((f) => fgById[f] && fgById[f].ox).filter((o) => o != null); return v.length ? Math.max(...v) : null; };
  const rows = [...A.reagentClasses]; if (R.some((r) => !r.reagentClass)) rows.push({ id: '__none', name: 'Not classed' });
  const cell = {}; R.forEach((r) => { const k = (r.reagentClass || '__none') + '|' + lvl(r); (cell[k] ||= []).push(r.id); });
  Object.values(cell).forEach(sortIn);
  const rhOf = (cwv) => rows.map((q) => Math.max(...cols.map((o, j) => cellH(cell[q.id + '|' + o] || [], cwv[j], 28, RP))));
  const cmin = cols.map((o) => Math.max(36, minW(rows.flatMap((q) => cell[q.id + '|' + o] || []), RP)));
  const cwArr = fitCols(cols.length, cmin, W - HW, (t) => rhOf(t).reduce((a, b) => a + b, 0));
  const cxArr = xs(HW, cwArr);
  const colW = (o) => cwArr[cols.indexOf(o)], colX = (o) => cxArr[cols.indexOf(o)];
  const rh = rhOf(cwArr), ry = xs(top, rh), bot = top + rh.reduce((a, b) => a + b, 0);
  const marks = [], groups = {}, place = {};
  marks.push({ t: 'text', x: HW, y: 2, s: 'highest oxidation level the reaction touches →', c: 'axis', a: 'start', w: 360, hd: 1 });
  cols.forEach((o) => {
    const gid = 'ox:' + o;
    groups[gid] = { name: o == null ? 'no oxidation level' : 'oxidation level ' + o, what: o == null ? 'no example reaction or no class' : 'reactions whose highest level is ' + o, members: rows.flatMap((q) => cell[q.id + '|' + o] || []) };
    marks.push({ t: 'text', x: colX(o) + PAD, y: 20, s: o == null ? '—' : String(o), c: 'oxh', g: gid, a: 'start', w: colW(o) - 2 * PAD, hd: 1 });
    marks.push({ t: 'line', x1: colX(o), y1: top - 6, x2: colX(o), y2: top, c: 'hair', hd: 1 });
    marks.push({ t: 'line', x1: colX(o), y1: top, x2: colX(o), y2: bot, c: 'hair' });
  });
  marks.push({ t: 'line', x1: 0, y1: top, x2: W, y2: top, c: 'heavy' });
  rows.forEach((q, i) => {
    if (i) marks.push({ t: 'line', x1: 0, y1: ry[i], x2: W, y2: ry[i], c: 'hair' });
    const mem = cols.flatMap((o) => cell[q.id + '|' + o] || []);
    groups['rc:' + q.id] = { name: q.name, what: 'the reagent family', members: mem };
    marks.push({ t: 'text', x: 0, y: ry[i] + 5, s: q.name.replace(/\s*\(.*\)$/, ''), c: 'rch', g: 'rc:' + q.id, a: 'start', w: HW - 12, h: rh[i], title: q.name });
    cols.forEach((o) => {
      const id = 'rcell:' + q.id + '|' + o, m2 = cell[q.id + '|' + o] || [];
      groups[id] = { name: q.name + ' at level ' + (o == null ? '—' : o), members: m2, box: { x: colX(o), y: ry[i], w: colW(o), h: rh[i] } };
      m2.forEach((m) => { place[m] = id; });
    });
  });
  const list = rows.map((q) => ({ head: q.name, g: 'rc:' + q.id, items: cols.map((o) => ({ label: o == null ? 'level —' : 'level ' + o, g: 'rcell:' + q.id + '|' + o })) }));
  return { id: 'rea', word: 'reagent', w: W, h: bot, head: top, pad: RP, marks, groups, place, tray: [], list,
    axes: ['Rows: reagent families (filed by Claude, provisional).', 'Across: the highest oxidation level among the classes the reaction consumes or makes. For hydrides, where they can start; for oxidants, where they stop. Reading along a row reads the selectivity ladder.', "Levels: Claude's table; check."] };
}

/* ------------------------------------------------------------------ routes: the class graph on a fixed grid (explore mode) */
// Families across (the legend's order), oxidation levels up. Every class has one fixed place, so its position can be
// learned; arrows are drawn only around the class in focus (explore.js), never all at once.
function routes(W) {
  const HW = 34, NH = 28, RG = 6, top = 46, PADC = 6;
  const bandsMeta = A.bands && A.bands.length ? A.bands : [...new Set(A.fg.map((f) => f.band))].map((id) => ({ id, name: id }));
  const bands = bandsMeta.map((b) => b.id).filter((b) => A.fg.some((f) => f.band === b));
  const oxs = [4, 3, 2, 1, 0, null].filter((o) => A.fg.some((f) => (f.ox ?? null) === o));
  const lw = (f) => Math.ceil(tw(f.short, 15, 0.62)) + 14;
  const cellOf = (b, o) => A.fg.filter((f) => f.band === b && (f.ox ?? null) === o);
  const maxN = (b) => Math.max(...oxs.map((o) => cellOf(b, o).length));
  const sub = Object.fromEntries(bands.map((b) => [b, Math.max(1, Math.ceil(maxN(b) / 4))]));
  const colW0 = Object.fromEntries(bands.map((b) => [b, Math.max(...A.fg.filter((f) => f.band === b).map(lw))])); // band heads wrap to two lines
  const need = bands.map((b) => sub[b] * colW0[b] + 2 * PADC);
  const sum = need.reduce((a, c) => a + c, 0), avail = W - HW, k = avail / sum;
  if (process.env.RDEBUG) console.log(W, bands.map((b, i) => b + ":" + sub[b] + "x" + colW0[b] + "=" + need[i]).join(" "));
  if (k < 1) warn.push(`routes at ${W}: grid needs ${Math.round(sum)} px, has ${Math.round(avail)}`);
  const bx = {}, bw = {}; let x = HW; bands.forEach((b, i) => { bx[b] = x; bw[b] = need[i] * k; x += bw[b]; });
  const rows = (b, o) => Math.ceil(cellOf(b, o).length / sub[b]);
  const lh = oxs.map((o) => Math.max(1, ...bands.map((b) => rows(b, o))) * (NH + RG) - RG + 2 * PADC);
  const ly = {}; let y = top; oxs.forEach((o, i) => { ly[String(o)] = y; y += lh[i]; });
  const nodes = {};
  bands.forEach((b) => oxs.forEach((o) => {
    const fs = cellOf(b, o), cw = (bw[b] - 2 * PADC) / sub[b];
    fs.forEach((f, i) => { const c = i % sub[b], r = Math.floor(i / sub[b]); nodes[f.id] = { x: r2(bx[b] + PADC + c * cw), y: r2(ly[String(o)] + PADC + r * (NH + RG)), w: Math.min(lw(f), r2(cw - 6)), h: NH }; });
  }));
  return { w: W, h: y, top, hw: HW,
    bands: bands.map((b) => ({ id: b, short: BAND_SHORT[b] || b, x: r2(bx[b]), w: r2(bw[b]) })),
    levels: oxs.map((o, i) => ({ ox: o, y: r2(ly[String(o)]), h: r2(lh[i]) })), nodes };
}

const sets = {}, routeSets = {};
for (const W of REFS) {
  const views = [mech(W), fgv(W), dis(W), rea(W)];
  views.forEach((v) => { v.stack = v.id === 'mech' || v.id === 'rea'; v.gapx = v.stack ? STACK.gap : FLOW.gap; v.gapf = FLOW.gap; });
  for (const v of views) {
    const missing = R.filter((r) => !v.place[r.id]).map((r) => r.id);
    if (missing.length) warn.push(`${v.id} at ${W}: unplaced ${missing.join(', ')}`);
    // check the packing: every group's members fit its box at the reference width
    for (const [gid, gr] of Object.entries(v.groups)) if (gr.box && gr.members.length) {
      const f = flow(gr.members.filter((id) => v.place[id] === gid), gr.box.w, v.pad ?? PAD, gr.flow ? FLOW : v.stack ? STACK : FLOW);
      if (f.h > gr.box.h + 0.5) warn.push(`${v.id} at ${W}: ${gid} needs ${Math.round(f.h)} px, box ${Math.round(gr.box.h)}`);
    }
  }
  sets[W] = views;
  routeSets[W] = routes(W);
}
const out = { note: `Frozen layouts from ${src} (${R.length} reactions), made by make_layout.mjs. Reference widths ${REFS.join(' and ')} px; row pitch ${P} px; item = glyph + short name.`,
  refs: REFS, ref: { w: REFS[0], h: 500 }, pitch: P, pad: PAD, gh: GH, gapx: GAPX, iw: IW, atlas: src, views: sets[REFS[0]], sets, routes: routeSets };
fs.writeFileSync(path.join(here, 'layout.js'), '// Generated by make_layout.mjs. Do not edit.\nwindow.LAYOUT = ' + JSON.stringify(out) + ';\n');
console.log(out.note);
for (const W of REFS) console.log(`  at ${W}: ` + sets[W].map((v) => `${v.id} ${Math.round(v.h)}`).join(', ') + `, routes ${Math.round(routeSets[W].h)}`);
if (warn.length) console.log('WARN\n  ' + warn.join('\n  '));
