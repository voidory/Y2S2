// Writes layout.js: the frozen transit-map geometry. Run once on purpose (node make_layout.mjs); positions are memory places.
// Hand-placed skeleton (octilinear polylines, station centres) + capsule length from audited marks (12 + 0.5 × marks px).
// Checks: every capsule lies on one straight segment, capsules on a line do not overlap, every interchange ring
// matches an `accept` pair in DATA, and every family/chunk is placed once.
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url);
const window = {};
new Function('window', readFileSync(new URL('../../round2/data.js', here), 'utf8'))(window);
new Function('window', readFileSync(new URL('tags.js', here), 'utf8'))(window);
const D = window.DATA, T = window.TAGS;
const CAP = (marks) => 12 + 0.5 * marks;

// ---------------------------------------------------------------- CM2031 skeleton (viewBox 1360 × 640)
const S31 = {
  W: 1400, H: 660,
  lines: {
    acid: { pts: [[70, 40], [70, 160]], side: 'right', name: { x: 92, y: 40 } },
    pinu: { pts: [[220, 648], [220, 440], [314, 346]], side: 'left', name: { x: 244, y: 648 }, endRing: 'enol>piel' },
    piel: { pts: [[280, 340], [1255, 340]], side: 'below', name: { x: 300, y: 470 } },
    sigma: { pts: [[1200, 40], [1200, 215]], side: 'right', name: { x: 1176, y: 40, al: 'r' } },
    out: { pts: [[130, 270], [1230, 270]], side: 'above', name: { x: 150, y: 178 } },
  },
  st: {
    q1: [70, 105],
    sear: [220, 605], epi: [220, 570], epox: [220, 535], taut: [220, 500], aldol: [220, 463], enol: [266, 394, { lab: { x: 250, y: 378, al: 'r', va: 'm' } }],
    nuco: [430, 340], coreact: [580, 340], pg: [720, 340], conj: [880, 340], snar: [1040, 340],
    epop: [1200, 72], sn2: [1200, 105], sni: [1200, 138], sn1: [1200, 165], elim: [1200, 190],
    syn: [230, 270], red: [480, 270], ox: [600, 270], rad: [715, 270], om: [840, 270], arom: [965, 270], bz: [1080, 270],
    diaz: [1200, 270, { lab: { x: 1244, y: 270, al: 'l', va: 'm' } }],
  },
  // interchange rings: `fam>line` = entries of fam (filed elsewhere) also accepted on line
  rings: {
    'nuco>out': { c: [400, 270], con: [[400, 278], [400, 332]], lab: { x: 408, y: 304, al: 'l', va: 'm' } },
    'enol>piel': { c: [320, 340], con: null, lab: { x: 308, y: 312, al: 'r', va: 'm' } },
    'diaz>piel': { c: [1200, 340], con: [[1200, 280], [1200, 332]], lab: { x: 1192, y: 305, al: 'r', va: 'm' } },
    'diaz>sigma': { c: [1200, 215], con: [[1200, 223], [1200, 260]], lab: { x: 1216, y: 215, al: 'l', va: 'm' } },
  },
  legend: { x: 1400, y: 660 },
};

// ---------------------------------------------------------------- CM2041 skeleton: three straight lines, no interchanges
function vline(x, order, marksOf, top = 40, first = 80, gap = 34) {
  const st = {}; let y = first;
  for (const id of order) { const L = CAP(marksOf(id)); st[id] = [x, y + L / 2]; y += L + gap; }
  return { pts: [[x, top], [x, y - gap + 24]], st };
}
const m41 = Object.fromEntries(D.cm2041.chunks.map((c) => [c.id, c.marks]));
const O41 = T.LINE_ORDER.cm2041;
const vT = vline(100, O41.T, (id) => m41[id]), vK = vline(590, O41.K, (id) => m41[id]), vS = vline(1010, O41.S, (id) => m41[id]);
const S41 = {
  W: 1360, H: 640,
  lines: {
    T: { pts: vT.pts, side: "right", name: { x: 122, y: 40 } },
    K: { pts: vK.pts, side: "right", name: { x: 612, y: 40 } },
    S: { pts: vS.pts, side: "right", name: { x: 1032, y: 40 } },
  },
  st: { ...vT.st, ...vK.st, ...vS.st },
  rings: {},
  legend: { x: 1360, y: 640 },
};

// ---------------------------------------------------------------- build + checks
const segs = (pts) => pts.slice(1).map((p, i) => { const a = pts[i], dx = p[0] - a[0], dy = p[1] - a[1], L = Math.hypot(dx, dy); return { a, b: p, L, ux: dx / L, uy: dy / L }; });
function project(pts, [x, y]) {
  let acc = 0, best = null;
  segs(pts).forEach((s, i) => {
    const t = Math.max(0, Math.min(s.L, (x - s.a[0]) * s.ux + (y - s.a[1]) * s.uy));
    const px = s.a[0] + s.ux * t, py = s.a[1] + s.uy * t, d = Math.hypot(px - x, py - y);
    if (!best || d < best.d) best = { d, arc: acc + t, seg: i, t, s };
    acc += s.L;
  });
  return best;
}
const fail = []; const r1 = (x) => Math.round(x * 10) / 10;
function build(mod, S, units, catOf, marksOf, orderOf) {
  const out = { W: S.W, H: S.H, lines: {}, st: {}, rings: {}, legend: S.legend };
  for (const [lid, L] of Object.entries(S.lines)) {
    const ss = segs(L.pts);
    out.lines[lid] = { pts: L.pts, side: L.side, name: L.name, len: r1(ss.reduce((a, s) => a + s.L, 0)), endRing: L.endRing || null };
    for (const s of ss) { const ang = Math.atan2(s.uy, s.ux) * 180 / Math.PI; if (Math.abs(ang % 45) > 0.01) fail.push(`${mod} ${lid}: segment not octilinear (${ang.toFixed(1)}°)`); }
  }
  const placed = new Set();
  for (const [uid, spec] of Object.entries(S.st)) {
    const [x, y, ov = {}] = spec, lid = catOf(uid), Ln = S.lines[lid];
    if (!Ln) { fail.push(`${mod} ${uid}: no line ${lid}`); continue; }
    const p = project(Ln.pts, [x, y]); if (p.d > 0.6) fail.push(`${mod} ${uid}: off its line by ${p.d.toFixed(1)}`);
    const cap = CAP(marksOf(uid));
    if (p.t - cap / 2 < -0.01 || p.t + cap / 2 > p.s.L + 0.01) fail.push(`${mod} ${uid}: capsule crosses a bend`);
    const ang = Math.atan2(p.s.uy, p.s.ux) * 180 / Math.PI;
    const side = Ln.side, g = 18;
    const lab = ov.lab || (side === 'left' ? { x: x - g, y, al: 'r', va: 'm' } : side === 'right' ? { x: x + g, y, al: 'l', va: 'm' }
      : side === 'above' ? { x, y: y - g + 2, al: 'c', va: 'b' } : { x, y: y + g - 2, al: 'c', va: 't' });
    out.st[uid] = { line: lid, c: [r1(x), r1(y)], ang: r1(ang), L: r1(cap), a0: r1(p.arc - cap / 2), a1: r1(p.arc + cap / 2), lab };
    placed.add(uid);
  }
  for (const u of units) if (!placed.has(u)) fail.push(`${mod} ${u}: not placed`);
  // order along the line must follow TAGS.LINE_ORDER
  for (const [lid, order] of Object.entries(orderOf)) {
    const arcs = order.map((u) => out.st[u]?.a0);
    for (let i = 1; i < arcs.length; i++) if (!(arcs[i] > arcs[i - 1])) fail.push(`${mod} ${lid}: ${order[i]} not after ${order[i - 1]}`);
    for (let i = 1; i < order.length; i++) if (out.st[order[i]].a0 < out.st[order[i - 1]].a1 + 4) fail.push(`${mod} ${lid}: ${order[i - 1]} and ${order[i]} overlap`);
  }
  for (const [key, R] of Object.entries(S.rings)) {
    const [fam, lid] = key.split('>');
    const p = project(S.lines[lid].pts, R.c); if (p.d > 0.6) fail.push(`${mod} ring ${key}: off line ${lid}`);
    out.rings[key] = { fam, line: lid, c: R.c, a: r1(p.arc), con: R.con, lab: R.lab };
  }
  return out;
}
const fam31 = Object.fromEntries(D.cm2031.families.map((f) => [f.id, f]));
const L31 = build('cm2031', S31, D.cm2031.families.map((f) => f.id), (u) => fam31[u].cat, (u) => fam31[u].marks, T.LINE_ORDER.cm2031);
const ch41 = Object.fromEntries(D.cm2041.chunks.map((c) => [c.id, c]));
const L41 = build('cm2041', S41, D.cm2041.chunks.map((c) => c.id), (u) => ch41[u].area, (u) => ch41[u].marks, T.LINE_ORDER.cm2041);
// rings must be exactly the accept pairs in DATA
const want = new Set(); D.cm2031.entries.forEach((e) => e.accept.forEach((a) => want.add(`${e.fam}>${a}`)));
const have = new Set(Object.keys(L31.rings));
for (const k of want) if (!have.has(k)) fail.push(`ring missing for accept pair ${k}`);
for (const k of have) if (!want.has(k)) fail.push(`ring ${k} has no accept pair in DATA`);
if (fail.length) { console.error(fail.join('\n')); process.exit(1); }
writeFileSync(new URL('layout.js', here), `// Frozen transit-map geometry, written once by make_layout.mjs. Do not regenerate casually: stations are memory places.\nwindow.LAYOUT = ${JSON.stringify({ cm2031: L31, cm2041: L41 })};\n`);
console.log('layout.js written;', Object.keys(L31.st).length, 'CM2031 stations,', Object.keys(L31.rings).length, 'rings;', Object.keys(L41.st).length, 'CM2041 stations');
