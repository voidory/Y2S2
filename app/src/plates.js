// Plates: one generated scientific image per chunk, drawn from the real equations of that chunk.
// plate(module, chunk, w, h) returns an SVG string. Colours come from the chunk's area:
// thermodynamics = bromothymol blue, kinetics = methyl orange, surfaces = chlorophyll green.

export const AREA_INK = {
  T: { ink: '#1d4f9c', wash: '#dbe6f3', mid: '#7ea3d6' },
  K: { ink: '#c4470f', wash: '#f8e2d3', mid: '#eba47c' },
  S: { ink: '#24774a', wash: '#dcede1', mid: '#86c29c' },
  X: { ink: '#3b3f3e', wash: '#e7e9e7', mid: '#a5aba8' },
};

function frame(w, h, top = 0) {
  const m = { l: Math.max(w * 0.08, 40), r: w * 0.07, t: Math.max(h * 0.12, top), b: Math.max(h * 0.16, 34) };
  return { x0: m.l, x1: w - m.r, y0: h - m.b, y1: m.t };
}
// Path through f(t) sampled on [a, b]; X and Y map data to pixels.
function curve(f, a, b, X, Y, n = 120) {
  let d = '';
  for (let i = 0; i <= n; i++) {
    const t = a + (b - a) * i / n;
    const v = f(t);
    if (!Number.isFinite(v)) continue;
    d += `${d ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(v).toFixed(1)}`;
  }
  return d;
}
const lin = (d0, d1, p0, p1) => v => p0 + (v - d0) / (d1 - d0) * (p1 - p0);

function axes(F, c, xl, yl, w, h) {
  const fs = Math.max(11, Math.min(w, h) * 0.045);
  return `<path d="M${F.x0} ${F.y1 - 6} V${F.y0} H${F.x1 + 6}" fill="none" stroke="${c.ink}" stroke-width="1.6"/>
    <text x="${F.x1}" y="${F.y0 + fs * 1.5}" text-anchor="end" font-size="${fs}" fill="${c.ink}" font-family="Courier Prime, monospace">${xl}</text>
    <text x="${F.x0 + fs * 0.5}" y="${F.y1 - fs * 0.2}" text-anchor="start" font-size="${fs}" fill="${c.ink}" font-family="Courier Prime, monospace">${yl}</text>`;
}
const P = (d, c, sw = 3, extra = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const label = (x, y, t, c, fs, anchor = 'start') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${fs}" fill="${c}" text-anchor="${anchor}" font-family="Courier Prime, monospace">${t}</text>`;

const DRAW = {
  // p–V: isotherm family and one bold adiabat, work shaded
  T1(w, h, c, F) {
    const X = lin(0.5, 5, F.x0, F.x1), Y = lin(0, 5, F.y0, F.y1);
    let s = '';
    for (const T of [1, 1.6, 2.4, 3.4]) s += P(curve(V => T / V, 0.55, 5, X, Y), c.mid, 1.6);
    const ad = V => 3.4 * Math.pow(1 / V, 5 / 3) * 1.0;
    const area = curve(ad, 1, 4, X, Y) + `L${X(4)} ${F.y0} L${X(1)} ${F.y0} Z`;
    s += `<path d="${area}" fill="${c.ink}" fill-opacity="0.14"/>`;
    s += P(curve(ad, 0.8, 5, X, Y), c.ink, 4);
    return s + label(X(1.2), Y(3.6), 'pV<tspan baseline-shift="super" font-size="70%">γ</tspan> = const', c.ink, Math.min(w, h) * 0.05);
  },
  // S against T, with a jump at the phase transition
  T2(w, h, c, F) {
    const X = lin(0, 10, F.x0, F.x1), Y = lin(0, 10, F.y0, F.y1);
    const s1 = T => 1.2 * Math.log(T + 1);
    const s2 = T => s1(5) + 3 + 1.6 * Math.log((T + 1) / 6);
    return P(curve(s1, 0, 5, X, Y), c.ink, 4) + P(`M${X(5)} ${Y(s1(5))} V${Y(s2(5))}`, c.ink, 4, 'stroke-dasharray="2 8"') +
      P(curve(s2, 5, 10, X, Y), c.ink, 4) + label(X(5.25), Y((s1(5) + s2(5)) / 2), 'ΔH/T', c.ink, Math.min(w, h) * 0.055);
  },
  // Z against p for a vdW gas at several T; Boyle temperature flat
  T3(w, h, c, F) {
    const X = lin(0, 10, F.x0, F.x1), Y = lin(0.4, 1.6, F.y0, F.y1);
    let s = P(`M${F.x0} ${Y(1)} H${F.x1}`, c.mid, 1.4, 'stroke-dasharray="5 6"');
    for (const [k, sw] of [[-0.09, 3], [-0.05, 2.4], [0, 4], [0.04, 2.4]]) s += P(curve(p => 1 + k * p + 0.0075 * p * p, 0, 10, X, Y), k === 0 ? c.ink : c.mid, sw);
    return s + label(X(9.6), Y(1.06), 'T = T<tspan baseline-shift="sub" font-size="70%">B</tspan>', c.ink, Math.min(w, h) * 0.05, 'end');
  },
  // ΔrH against T: straight lines fanning out from 298 K
  T4(w, h, c, F) {
    const X = lin(0, 10, F.x0, F.x1), Y = lin(0, 10, F.y0, F.y1);
    let s = '';
    [-0.45, -0.2, 0.1, 0.35].forEach((k, i) => { s += P(curve(t => 5 + k * (t - 2), 0.5, 10, X, Y, 2), i === 2 ? c.ink : c.mid, i === 2 ? 4 : 2); });
    return s + `<circle cx="${X(2)}" cy="${Y(5)}" r="6" fill="${c.ink}"/>` + label(X(2.4), Y(6.6), 'slope = ΔC<tspan baseline-shift="sub" font-size="70%">p</tspan>', c.ink, Math.min(w, h) * 0.05);
  },
  // A heat-engine cycle on p–V
  T5(w, h, c, F) {
    const X = lin(0.5, 5, F.x0, F.x1), Y = lin(0, 5, F.y0, F.y1);
    // Carnot cycle for a monatomic perfect gas (nR = 1): two isotherms joined by two adiabats.
    const Th = 3, Tc = 1.5, g = 5 / 3, f = Math.pow(Th / Tc, 1 / (g - 1));
    const Va = 0.8, Vb = 1.6, Vc = Vb * f, Vd = Va * f;
    const iso = (T, a, b) => curve(V => T / V, a, b, X, Y, 40).replace(/^M/, 'L');
    const ad = (k, a, b) => curve(V => k * Math.pow(V, -g), a, b, X, Y, 40).replace(/^M/, 'L');
    const kb = Th / Vb * Math.pow(Vb, g), kd = Th / Va * Math.pow(Va, g);
    const d = `M${X(Va)} ${Y(Th / Va)}` + iso(Th, Va, Vb) + ad(kb, Vb, Vc) + iso(Tc, Vc, Vd).replace(/L/g, 'L') + ad(kd, Vd, Va) + 'Z';
    return `<path d="${d}" fill="${c.ink}" fill-opacity="0.16" stroke="${c.ink}" stroke-width="4" stroke-linejoin="round"/>` +
      label(X(2.2), Y(4.2), 'η = 1 − T<tspan baseline-shift="sub" font-size="70%">c</tspan>/T<tspan baseline-shift="sub" font-size="70%">h</tspan>', c.ink, Math.min(w, h) * 0.05);
  },
  // Two paths between the same states
  T6(w, h, c, F) {
    const X = lin(0, 10, F.x0, F.x1), Y = lin(0, 10, F.y0, F.y1);
    const A = [1.5, 8], B = [8.5, 2];
    const s = P(curve(t => 8 / (1 + 0.42 * (t - 1.5)), 1.5, 8.5, X, Y), c.ink, 4) +
      P(`M${X(A[0])} ${Y(A[1])} H${X(B[0])} V${Y(B[1])}`, c.mid, 3, 'stroke-dasharray="10 7"');
    const fs = Math.min(w, h) * 0.065;
    return s + `<circle cx="${X(A[0])}" cy="${Y(A[1])}" r="7" fill="${c.ink}"/><circle cx="${X(B[0])}" cy="${Y(B[1])}" r="7" fill="${c.ink}"/>` +
      label(X(A[0]) - 12, Y(A[1]) + 6, 'A', c.ink, fs, 'end') + label(X(B[0]) + 4, Y(B[1]) + fs * 1.1, 'B', c.ink, fs);
  },
  // [A] against t for orders 0, 1, 2
  K1(w, h, c, F) {
    const X = lin(0, 10, F.x0, F.x1), Y = lin(0, 1, F.y0, F.y1);
    return P(curve(t => Math.max(0, 1 - 0.12 * t), 0, 10, X, Y), c.mid, 2.4) +
      P(curve(t => Math.exp(-0.35 * t), 0, 10, X, Y), c.ink, 4) +
      P(curve(t => 1 / (1 + 0.9 * t), 0, 10, X, Y), c.mid, 2.4, 'stroke-dasharray="9 6"') +
      label(X(2.6), Y(Math.exp(-0.35 * 2.6)) - 14, 'first order', c.ink, Math.min(w, h) * 0.05);
  },
  // ln[A] against t: data and a fitted line
  K2(w, h, c, F) {
    const X = lin(0, 10, F.x0, F.x1), Y = lin(-4, 0.4, F.y0, F.y1);
    const jit = [0.08, -0.1, 0.05, -0.04, 0.11, -0.07, 0.02, -0.12, 0.06];
    let s = P(curve(t => -0.35 * t, 0, 10, X, Y, 2), c.mid, 2.4);
    jit.forEach((j, i) => { const t = 0.6 + i * 1.1; s += `<circle cx="${X(t)}" cy="${Y(-0.35 * t + j)}" r="${Math.min(w, h) * 0.017}" fill="${c.ink}"/>`; });
    return s + label(X(5.5), Y(-0.6), 'slope = −k', c.ink, Math.min(w, h) * 0.05);
  },
  // Total pressure rising to a plateau, A(g) → 2B(g)
  K3(w, h, c, F) {
    const X = lin(0, 10, F.x0, F.x1), Y = lin(0, 2.2, F.y0, F.y1);
    return P(`M${F.x0} ${Y(2)} H${F.x1}`, c.mid, 1.4, 'stroke-dasharray="5 6"') +
      P(curve(t => 2 - Math.exp(-0.45 * t), 0, 10, X, Y), c.ink, 4) +
      P(curve(t => Math.exp(-0.45 * t), 0, 10, X, Y), c.mid, 2.4) +
      label(X(9.6), Y(2) - 10, '2p<tspan baseline-shift="sub" font-size="70%">0</tspan>', c.ink, Math.min(w, h) * 0.05, 'end');
  },
  // A, I, P with a small, flat intermediate
  K4(w, h, c, F) {
    const X = lin(0, 10, F.x0, F.x1), Y = lin(0, 1, F.y0, F.y1);
    const k = 0.35;
    return P(curve(t => Math.exp(-k * t), 0, 10, X, Y), c.mid, 2.4) + P(curve(t => 1 - Math.exp(-k * t) - 0.06 * (1 - Math.exp(-6 * t)) * Math.exp(-k * t), 0, 10, X, Y), c.mid, 2.4) +
      P(curve(t => 0.06 * (1 - Math.exp(-6 * t)) * Math.exp(-k * t) + 0.004, 0, 10, X, Y), c.ink, 4) +
      label(X(3.2), Y(0.12), 'd[I]/dt ≈ 0', c.ink, Math.min(w, h) * 0.05);
  },
  // A radical chain: two propagation steps closing a cycle
  K5(w, h, c) {
    const cx = w / 2, cy = h / 2, r = Math.min(w, h) * 0.27, fs = Math.min(w, h) * 0.06;
    const arc = (a0, a1) => { const p = a => [cx + r * Math.cos(a), cy + r * Math.sin(a)]; const [x0, y0] = p(a0), [x1, y1] = p(a1); return `M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1}`; };
    const head = a => { const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a); const t = a + Math.PI / 2; return `M${x - 14 * Math.cos(t - 0.45)} ${y - 14 * Math.sin(t - 0.45)} L${x} ${y} L${x - 14 * Math.cos(t + 0.45)} ${y - 14 * Math.sin(t + 0.45)}`; };
    return P(arc(-2.6, -0.55), c.ink, 4) + P(head(-0.55), c.ink, 4) + P(arc(0.55, 2.6), c.ink, 4) + P(head(2.6), c.ink, 4) +
      `<circle cx="${cx - r}" cy="${cy}" r="${fs * 1.3}" fill="${c.wash}" stroke="${c.ink}" stroke-width="3"/><circle cx="${cx + r}" cy="${cy}" r="${fs * 1.3}" fill="${c.wash}" stroke="${c.ink}" stroke-width="3"/>` +
      label(cx - r, cy + fs * 0.35, 'X•', c.ink, fs, 'middle') + label(cx + r, cy + fs * 0.35, 'H•', c.ink, fs, 'middle') +
      label(cx, cy - r - fs * 0.6, '+ H₂', c.ink, fs * 0.8, 'middle') + label(cx, cy + r + fs * 1.4, '+ X₂', c.ink, fs * 0.8, 'middle');
  },
  // Michaelis–Menten, with and without a competitive inhibitor
  K6(w, h, c, F) {
    const X = lin(0, 10, F.x0, F.x1), Y = lin(0, 1.15, F.y0, F.y1);
    return P(`M${F.x0} ${Y(1)} H${F.x1}`, c.mid, 1.4, 'stroke-dasharray="5 6"') +
      P(curve(s => s / (1 + s), 0, 10, X, Y), c.ink, 4) + P(curve(s => s / (4 + s), 0, 10, X, Y), c.mid, 2.6, 'stroke-dasharray="9 6"') +
      label(X(9.6), Y(1) - 10, 'V<tspan baseline-shift="sub" font-size="70%">max</tspan>', c.ink, Math.min(w, h) * 0.05, 'end');
  },
  // A → B → C, with the time of maximum [B]
  K7(w, h, c, F) {
    const X = lin(0, 10, F.x0, F.x1), Y = lin(0, 1, F.y0, F.y1);
    const k1 = 0.9, k2 = 0.3, B = t => k1 / (k2 - k1) * (Math.exp(-k1 * t) - Math.exp(-k2 * t));
    const tm = Math.log(k1 / k2) / (k1 - k2);
    return P(curve(t => Math.exp(-k1 * t), 0, 10, X, Y), c.mid, 2.4) + P(curve(t => 1 - Math.exp(-k1 * t) - B(t), 0, 10, X, Y), c.mid, 2.4) +
      P(curve(B, 0, 10, X, Y), c.ink, 4) + P(`M${X(tm)} ${F.y0} V${Y(B(tm)) - 10}`, c.ink, 1.6, 'stroke-dasharray="4 5"') +
      label(X(tm) + 8, F.y0 - 10, 't<tspan baseline-shift="sub" font-size="70%">max</tspan>', c.ink, Math.min(w, h) * 0.05);
  },
  // A droplet with its contact angle
  S1(w, h, c) {
    const base = h * 0.72, R = Math.min(w * 0.3, h * 0.42), cx = w / 2, th = 1.15;
    const half = R * Math.sin(th), cy = base + R * Math.cos(th);
    const fs = Math.min(w, h) * 0.06;
    const x0 = cx - half;
    return `<path d="M${x0} ${base} A${R} ${R} 0 1 1 ${cx + half} ${base} Z" fill="${c.mid}" fill-opacity="0.55" stroke="${c.ink}" stroke-width="4"/>` +
      P(`M${w * 0.06} ${base} H${w * 0.94}`, c.ink, 3) +
      P(`M${x0} ${base} L${x0 + 90 * Math.cos(-th)} ${base + 90 * Math.sin(-th)}`, c.ink, 2, 'stroke-dasharray="5 5"') +
      P(`M${x0 + 38} ${base} A38 38 0 0 0 ${x0 + 38 * Math.cos(-th)} ${base + 38 * Math.sin(-th)}`, c.ink, 2.4) +
      label(x0 + 46, base - 12, 'θ', c.ink, fs);
  },
  // A dipole and its field lines
  S2(w, h, c) {
    const cx = w / 2, cy = h / 2, a = Math.min(w, h) * 0.07;
    let s = '';
    for (const k of [0.6, 1, 1.5, 2.2]) {
      const R = Math.min(w, h) * 0.2 * k;
      s += P(`M${cx - a} ${cy} C${cx - a - R * 0.3} ${cy - R * 1.1} ${cx + a + R * 0.3} ${cy - R * 1.1} ${cx + a} ${cy}`, k === 1 ? c.ink : c.mid, k === 1 ? 3.6 : 2);
      s += P(`M${cx - a} ${cy} C${cx - a - R * 0.3} ${cy + R * 1.1} ${cx + a + R * 0.3} ${cy + R * 1.1} ${cx + a} ${cy}`, k === 1 ? c.ink : c.mid, k === 1 ? 3.6 : 2);
    }
    const fs = Math.min(w, h) * 0.07;
    return s + `<circle cx="${cx - a}" cy="${cy}" r="${fs * 0.75}" fill="${c.ink}"/><circle cx="${cx + a}" cy="${cy}" r="${fs * 0.75}" fill="${c.wash}" stroke="${c.ink}" stroke-width="3"/>` +
      label(cx - a, cy + fs * 0.35, '+', c.wash, fs, 'middle') + label(cx + a, cy + fs * 0.35, '−', c.ink, fs, 'middle');
  },
  // Pair potential: repulsive and attractive power laws and their sum
  S3(w, h, c, F) {
    const X = lin(0.85, 3, F.x0, F.x1), Y = lin(-1.3, 1.6, F.y0, F.y1);
    const cut = f => r => { const v = f(r); return v > 1.6 ? NaN : v; };
    return P(`M${F.x0} ${Y(0)} H${F.x1}`, c.mid, 1.2) +
      P(curve(cut(r => 4 * Math.pow(r, -12)), 0.85, 3, X, Y, 200), c.mid, 2.2, 'stroke-dasharray="8 6"') +
      P(curve(r => -4 * Math.pow(r, -6), 1.0, 3, X, Y), c.mid, 2.2, 'stroke-dasharray="8 6"') +
      P(curve(cut(r => 4 * (Math.pow(r, -12) - Math.pow(r, -6))), 0.95, 3, X, Y, 200), c.ink, 4) +
      label(X(2.2), Y(-0.55), '−r<tspan baseline-shift="super" font-size="70%">−6</tspan>', c.ink, Math.min(w, h) * 0.05);
  },
  // A charged surface, the Stern layer and the diffuse layer
  S4(w, h, c, F) {
    const X = lin(0, 10, F.x0, F.x1), Y = lin(0, 1, F.y0, F.y1);
    let s = `<rect x="${F.x0 - 14}" y="${F.y1}" width="14" height="${F.y0 - F.y1}" fill="${c.ink}"/>`;
    for (let i = 0; i < 6; i++) s += `<circle cx="${X(0.55)}" cy="${Y(0.08 + i * 0.165)}" r="${Math.min(w, h) * 0.025}" fill="${c.wash}" stroke="${c.ink}" stroke-width="2.4"/>`;
    s += P(`M${X(1.1)} ${F.y0} V${F.y1}`, c.mid, 1.4, 'stroke-dasharray="4 5"');
    s += P(`M${X(0)} ${Y(1)} L${X(1.1)} ${Y(0.62)}`, c.ink, 4) + P(curve(x => 0.62 * Math.exp(-(x - 1.1) / 1.6), 1.1, 10, X, Y), c.ink, 4);
    return s + label(X(2.2), Y(0.55), 'ψ(x)', c.ink, Math.min(w, h) * 0.055);
  },
};

// Fallback for chunks with no dedicated plate: a ring and a chain, coloured by kind.
function generic(w, h, c, id) {
  const r = Math.min(w, h) * 0.2, cx = w * 0.42, cy = h * 0.5;
  const v = [0, 1, 2, 3, 4, 5].map(i => [cx + r * Math.cos(Math.PI / 3 * i - Math.PI / 2), cy + r * Math.sin(Math.PI / 3 * i - Math.PI / 2)]);
  return P(`M${v.map(p => p.join(' ')).join(' L')} Z`, c.ink, 4) + `<circle cx="${cx}" cy="${cy}" r="${r * 0.55}" fill="none" stroke="${c.ink}" stroke-width="3"/>` +
    P(`M${v[2][0]} ${v[2][1]} l${r * 0.87} ${r * 0.5} l${r * 0.87} ${-r * 0.5} l${r * 0.87} ${r * 0.5}`, c.ink, 4) +
    label(w * 0.94, h * 0.9, id, c.ink, Math.min(w, h) * 0.07, 'end');
}

export function plate(chunkId, w, h, { area, top = 0 } = {}) {
  w = Math.max(200, Math.round(w)); h = Math.max(120, Math.round(h));
  const c = AREA_INK[area || chunkId[0]] || AREA_INK.X;
  const F = frame(w, h, top);
  const draw = DRAW[chunkId];
  const hasAxes = draw && !['K5', 'S1', 'S2'].includes(chunkId);
  const AX = { T1: ['V', 'p'], T2: ['T', 'S'], T3: ['p', 'Z'], T4: ['T', 'ΔH'], T5: ['V', 'p'], T6: ['V', 'p'], K1: ['t', '[A]'], K2: ['t', 'ln[A]'], K3: ['t', 'p'], K4: ['t', 'c'], K6: ['[S]', 'v'], K7: ['t', 'c'], S3: ['r', 'V'], S4: ['x', 'ψ'] };
  const body = draw ? draw(w, h, c, F) : generic(w, h, c, chunkId);
  return `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    <rect width="${w}" height="${h}" fill="${c.wash}"/>${hasAxes ? axes(F, c, AX[chunkId][0], AX[chunkId][1], w, h) : ''}${body}</svg>`;
}
