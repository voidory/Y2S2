// Freezes the room layout for the "Plan" prototype. Run once: node make_layout.mjs > layout.js
// Wing rectangles are hand-set; rooms are squarified inside each wing with area ∝ (audited marks + 12).
// The output is a literal table so rooms never move when progress, selection or the audit changes.
import { readFileSync } from 'node:fs';
const window = {}; new Function('window', readFileSync(new URL('../data.js', import.meta.url), 'utf8'))(window);
const D = window.DATA;
const FLOOR = 12, WALL = 6;

function worst(row, s) {
  const sum = row.reduce((a, b) => a + b.a, 0);
  const mx = Math.max(...row.map(r => r.a)), mn = Math.min(...row.map(r => r.a));
  return Math.max(s * s * mx / (sum * sum), sum * sum / (s * s * mn));
}
function squarify(items, x, y, w, h) {
  const total = items.reduce((a, b) => a + b.weight, 0);
  let rest = items.map(it => ({ it, a: it.weight * w * h / total }));
  let rx = x, ry = y, rw = w, rh = h;
  while (rest.length) {
    const short = Math.min(rw, rh);
    let row = [rest[0]], best = worst(row, short), i = 1;
    while (i < rest.length) { const r2 = row.concat(rest[i]); const w2 = worst(r2, short); if (w2 <= best) { row = r2; best = w2; i++; } else break; }
    rest = rest.slice(row.length);
    const sum = row.reduce((a, b) => a + b.a, 0);
    if (rw >= rh) { const cw = sum / rh; let cy = ry; row.forEach(r => { const hh = r.a / cw; r.it.rect = [rx, cy, cw, hh]; cy += hh; }); rx += cw; rw -= cw; }
    else { const ch = sum / rw; let cx = rx; row.forEach(r => { const ww = r.a / ch; r.it.rect = [cx, ry, ww, ch]; cx += ww; }); ry += ch; rh -= ch; }
  }
  // snap to integers without gaps: round both edges
  items.forEach(it => { const [a, b, c, d] = it.rect; const x0 = Math.round(a), y0 = Math.round(b); it.rect = [x0, y0, Math.round(a + c) - x0, Math.round(b + d) - y0]; });
}
const L1 = {
  W: 1400, H: 880, reserve: [964, 516],
  wings: { acid: [20, 72, 120, 420], pinu: [164, 72, 432, 420], piel: [620, 72, 538, 420], sigma: [1182, 72, 198, 420], out: [20, 540, 920, 296] },
};
const L2 = {
  W: 1400, H: 880, reserve: [964, 516],
  wings: { T: [20, 72, 660, 420], K: [704, 72, 676, 420], S: [20, 540, 400, 240] },
};
const out = { CM2031: { W: L1.W, H: L1.H, reserve: L1.reserve, wings: {}, rooms: {} }, CM2041: { W: L2.W, H: L2.H, reserve: L2.reserve, wings: {}, rooms: {} } };
const letters = 'ABCDE';
D.cm2031.categories.forEach((c, i) => {
  const r = L1.wings[c.id]; out.CM2031.wings[c.id] = { no: letters[i], rect: r };
  const fams = D.cm2031.families.filter(f => f.cat === c.id);
  const items = fams.map((f, k) => ({ id: f.id, no: letters[i] + (k + 1), weight: f.marks + FLOOR }));
  squarify([...items].sort((a, b) => b.weight - a.weight), r[0] + WALL, r[1] + WALL, r[2] - 2 * WALL, r[3] - 2 * WALL);
  items.forEach(it => { out.CM2031.rooms[it.id] = { no: it.no, rect: it.rect }; });
});
D.cm2041.areas.forEach(a => {
  const r = L2.wings[a.id]; out.CM2041.wings[a.id] = { no: a.id, rect: r };
  const ch = D.cm2041.chunks.filter(c => c.area === a.id);
  const items = ch.map(c => ({ id: c.id, no: c.id, weight: c.marks + FLOOR }));
  squarify([...items].sort((a, b) => b.weight - a.weight), r[0] + WALL, r[1] + WALL, r[2] - 2 * WALL, r[3] - 2 * WALL);
  items.forEach(it => { out.CM2041.rooms[it.id] = { no: it.no, rect: it.rect }; });
});
process.stdout.write('// Frozen room layout, generated once by make_layout.mjs. Do not regenerate casually: rooms are memory places.\nwindow.LAYOUT = ' + JSON.stringify(out).replace(/("[^"]+":\{"no")/g, '\n  $1') + ';\n');
