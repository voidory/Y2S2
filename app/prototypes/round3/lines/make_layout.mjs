// Writes layout.js: the frozen transit-map geometry. Run once on purpose (node make_layout.mjs); positions are memory places.
// Hand-placed skeleton (octilinear polylines, station centres) + capsule length from audited marks (12 + 0.5 × marks px).
// Checks here: every segment is octilinear, every capsule lies on one straight segment, capsules on a line do not
// overlap, stations follow DATA's order (code = position) unless listed in TAGS.MOVED, every interchange ring matches an
// `accept` pair in DATA, and every family/chunk is placed once. Label collisions need real font metrics, so they are
// checked in the browser by collide.cjs, which measures every label's box at several window sizes.
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url);
const window = {};
new Function('window', readFileSync(new URL('../../round2/data.js', here), 'utf8'))(window);
new Function('window', readFileSync(new URL('tags.js', here), 'utf8'))(window);
const D = window.DATA, T = window.TAGS;
const CAP = (marks) => 12 + 0.5 * marks;

// ---------------------------------------------------------------- CM2031 skeleton (units; viewBox W × H)
// Four horizontal lines stacked D / E / C / B with vertical interchange connectors, A as a stub top left.
// Stations run left to right in DATA's order (code = position). Labels are drawn at a fixed px size, so they are
// checked for collisions in the browser (collide.cjs) at the smallest and largest network scales.
// Label sides: a = above (centred), b = below (centred), r = right, l = left, or an explicit {x, y, al, va}.
const S31 = {
  W: 1100, H: 510,
  lines: {
    acid: { pts: [[40, 28], [200, 28]], name: { x: 216, y: 28 } },
    sigma: { pts: [[545, 100], [1065, 100]], name: { x: 525, y: 100, al: 'r' } },
    out: { pts: [[30, 220], [1080, 220]], name: { x: 16, y: 168 } },
    piel: { pts: [[390, 330], [1080, 330]], name: { x: 370, y: 330, al: 'r' } },
    pinu: { pts: [[370, 450], [920, 450]], name: { x: 350, y: 450, al: 'r' } },
  },
  st: {
    q1: [130, 28, 'b'],
    sn2: [625, 100, 'b'], sn1: [670, 100, 'a'], sni: [790, 100, 'b'], elim: [930, 100, 'a'], epop: [1015, 100, 'b'],
    red: [125, 220, 'b'], ox: [255, 220, 'b'], rad: [385, 220, 'b'], om: [590, 220, 'a'],
    diaz: [720, 220, { x: 732, y: 205, al: 'l', va: 'b' }], bz: [830, 220, 'b'], arom: [945, 220, 'b'], syn: [1055, 220, 'a'],
    nuco: [470, 330, 'b'], conj: [655, 330, 'b'], coreact: [800, 330, 'b'], pg: [925, 330, 'b'], snar: [1040, 330, 'b'],
    epi: [455, 450, 'b'], sear: [510, 450, 'a'], enol: [580, 450, 'b'], epox: [680, 450, 'a'], taut: [780, 450, 'b'], aldol: [870, 450, 'a'],
  },
  // interchange rings: `fam>line` = entries of fam (filed elsewhere) also accepted on line
  rings: {
    'nuco>out': { c: [470, 220], con: [[470, 228], [470, 322]], lab: { x: 480, y: 252, al: 'l', va: 'm' } },
    'enol>piel': { c: [580, 330], con: [[580, 338], [580, 442]], lab: { x: 588, y: 312, al: 'l', va: 'b' } },
    'diaz>piel': { c: [720, 330], con: [[720, 228], [720, 322]], lab: { x: 730, y: 296, al: 'l', va: 'm' } },
    'diaz>sigma': { c: [720, 100], con: [[720, 108], [720, 212]], lab: { x: 728, y: 86, al: 'l', va: 'b' } },
  },
};

// ---------------------------------------------------------------- CM2041 skeleton: three straight lines, no interchanges
function vline(x, order, marksOf, top = 85, first = 120, gap = 20) {
  const st = {}; let y = first;
  for (const id of order) { const L = CAP(marksOf(id)); st[id] = [x, y + L / 2, 'r']; y += L + gap; }
  return { pts: [[x, top], [x, y - gap + 18]], st };
}
const m41 = Object.fromEntries(D.cm2041.chunks.map((c) => [c.id, c.marks]));
const O41 = Object.fromEntries(D.cm2041.areas.map((a) => [a.id, D.cm2041.chunks.filter((c) => c.area === a.id).map((c) => c.id)]));
const vT = vline(50, O41.T, (id) => m41[id]), vK = vline(480, O41.K, (id) => m41[id]), vS = vline(805, O41.S, (id) => m41[id]);
const S41 = {
  W: 1100, H: 500,
  lines: {
    T: { pts: vT.pts, name: { x: 36, y: 32 } },
    K: { pts: vK.pts, name: { x: 466, y: 32 } },
    S: { pts: vS.pts, name: { x: 791, y: 32 } },
  },
  st: { ...vT.st, ...vK.st, ...vS.st },
  rings: {},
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
  const out = { W: S.W, H: S.H, lines: {}, st: {}, rings: {} };
  for (const [lid, L] of Object.entries(S.lines)) {
    const ss = segs(L.pts);
    out.lines[lid] = { pts: L.pts, name: L.name, len: r1(ss.reduce((a, s) => a + s.L, 0)), endRing: L.endRing || null };
    for (const s of ss) { const ang = Math.atan2(s.uy, s.ux) * 180 / Math.PI; if (Math.abs(ang % 45) > 0.01) fail.push(`${mod} ${lid}: segment not octilinear (${ang.toFixed(1)}°)`); }
  }
  const placed = new Set();
  for (const [uid, spec] of Object.entries(S.st)) {
    const [x, y, side = 'b'] = spec, lid = catOf(uid), Ln = S.lines[lid];
    if (!Ln) { fail.push(`${mod} ${uid}: no line ${lid}`); continue; }
    const p = project(Ln.pts, [x, y]); if (p.d > 0.6) fail.push(`${mod} ${uid}: off its line by ${p.d.toFixed(1)}`);
    const cap = CAP(marksOf(uid));
    if (p.t - cap / 2 < -0.01 || p.t + cap / 2 > p.s.L + 0.01) fail.push(`${mod} ${uid}: capsule crosses a bend`);
    const ang = Math.atan2(p.s.uy, p.s.ux) * 180 / Math.PI;
    const g = 14; // gap from the line's centre, in units (the capsule is 15 units tall)
    const lab = typeof side === 'object' ? side : side === 'l' ? { x: x - g, y, al: 'r', va: 'm' } : side === 'r' ? { x: x + g, y, al: 'l', va: 'm' }
      : side === 'a' ? { x, y: y - g, al: 'c', va: 'b' } : { x, y: y + g, al: 'c', va: 't' };
    out.st[uid] = { line: lid, c: [r1(x), r1(y)], ang: r1(ang), L: r1(cap), a0: r1(p.arc - cap / 2), a1: r1(p.arc + cap / 2), lab };
    placed.add(uid);
  }
  for (const u of units) if (!placed.has(u)) fail.push(`${mod} ${u}: not placed`);
  // order along the line must be DATA's (code = position), except stations listed in TAGS.MOVED
  for (const [lid, order0] of Object.entries(orderOf)) {
    const order = order0.filter((u) => !(T.MOVED[mod] || {})[u]);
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
const O31 = Object.fromEntries(D.cm2031.categories.map((c) => [c.id, D.cm2031.families.filter((f) => f.cat === c.id).map((f) => f.id)]));
const L31 = build('cm2031', S31, D.cm2031.families.map((f) => f.id), (u) => fam31[u].cat, (u) => fam31[u].marks, O31);
const ch41 = Object.fromEntries(D.cm2041.chunks.map((c) => [c.id, c]));
const L41 = build('cm2041', S41, D.cm2041.chunks.map((c) => c.id), (u) => ch41[u].area, (u) => ch41[u].marks, O41);
// rings must be exactly the accept pairs in DATA
const want = new Set(); D.cm2031.entries.forEach((e) => e.accept.forEach((a) => want.add(`${e.fam}>${a}`)));
const have = new Set(Object.keys(L31.rings));
for (const k of want) if (!have.has(k)) fail.push(`ring missing for accept pair ${k}`);
for (const k of have) if (!want.has(k)) fail.push(`ring ${k} has no accept pair in DATA`);
if (fail.length) { console.error(fail.join('\n')); process.exit(1); }
writeFileSync(new URL('layout.js', here), `// Frozen transit-map geometry, written once by make_layout.mjs. Do not regenerate casually: stations are memory places.\nwindow.LAYOUT = ${JSON.stringify({ cm2031: L31, cm2041: L41 })};\n`);
console.log('layout.js written;', Object.keys(L31.st).length, 'CM2031 stations,', Object.keys(L31.rings).length, 'rings;', Object.keys(L41.st).length, 'CM2041 stations');
