// Plates: one image per chunk, developed by practice.
//
// A faint latent image shows the chunk's territory. Each logged attempt adds its own trace:
// - numeric items redraw the exact problem you were given (its numbers are regenerated from the stored seed);
// - self-marked items add one more member of the chunk's family (its shape is chosen from the attempt id).
// Correct attempts print in full ink, partly right ones in the mid tone, wrong ones faintly.
// The newest trace "develops" (draws in) once. Chunks with no items stay latent.
// Area colours: thermodynamics = bromothymol blue, kinetics = methyl orange, surfaces = chlorophyll green.

export const AREA_INK = {
  T: { ink: '#1d4f9c', wash: '#dbe6f3', mid: '#7ea3d6' },
  K: { ink: '#c4470f', wash: '#f8e2d3', mid: '#eba47c' },
  S: { ink: '#24774a', wash: '#dcede1', mid: '#86c29c' },
  I: { ink: '#5b3a8e', wash: '#e8e1f1', mid: '#a48cc9' },   // crystal violet: CM2031, Ito
  Q: { ink: '#1f6f78', wash: '#dbeceb', mid: '#7fb7bd' },   // malachite green: CM2031, Qiao
  X: { ink: '#3b3f3e', wash: '#e7e9e7', mid: '#a5aba8' },
};

const RG = 8.314;
const FONT = 'Archivo, Helvetica Neue, Arial, sans-serif';
const sub = t => `<tspan baseline-shift="sub" font-size="70%">${t}</tspan>`;
const sup = t => `<tspan baseline-shift="super" font-size="70%">${t}</tspan>`;
const f1 = n => n.toFixed(1);
const lin = (d0, d1, p0, p1) => v => p0 + (v - d0) / (d1 - d0) * (p1 - p0);

function frame(w, h) {
  const m = { l: Math.max(w * 0.08, 40), r: Math.max(w * 0.06, 20), t: Math.max(h * 0.12, 28), b: Math.max(h * 0.15, 34) };
  return { x0: m.l, x1: w - m.r, y0: h - m.b, y1: m.t };
}

// Sampled path through f on [a, b]. Points outside [lo, hi] lift the pen, so curves clip at the frame.
function curve(f, a, b, X, Y, n = 120, lo = -Infinity, hi = Infinity) {
  let d = '', up = true;
  for (let i = 0; i <= n; i++) {
    const t = a + (b - a) * i / n;
    const v = f(t);
    if (!Number.isFinite(v) || v < lo || v > hi) { up = true; continue; }
    d += `${up ? 'M' : 'L'}${f1(X(t))} ${f1(Y(v))}`;
    up = false;
  }
  return d;
}

// Deterministic number in [0, 1) from a string, so a self-marked attempt always draws the same stroke.
export function hash01(s, salt = 0) {
  let h = (2166136261 ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

const P = (d, col, sw, extra = '') => d ? `<path d="${d}" fill="none" stroke="${col}" stroke-width="${f1(sw)}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>` : '';
const label = (x, y, t, col, fs, anchor = 'start') => `<text x="${f1(x)}" y="${f1(y)}" font-size="${f1(fs)}" fill="${col}" text-anchor="${anchor}" font-family="${FONT}">${t}</text>`;

function tone(c, score) {
  if (score >= 0.8) return { col: c.ink, op: 0.92 };
  if (score >= 0.5) return { col: c.mid, op: 1 };
  return { col: c.ink, op: 0.26 };
}
// One attempt's stroke. Solid strokes draw in when fresh; dashed ones fade in.
function stroke(ctx, tr, d, { dashed = false, width = 1 } = {}) {
  if (!d) return '';
  const k = tone(ctx.c, tr.score);
  const cls = tr.fresh ? (dashed ? 'tr fade' : 'tr fresh') : 'tr';
  const dash = dashed ? ` stroke-dasharray="${f1(ctx.sw * 1.6)} ${f1(ctx.sw * 2.2)}"` : ' pathLength="1"';
  return `<path class="${cls}"${dash} d="${d}" fill="none" stroke="${k.col}" stroke-opacity="${k.op}" stroke-width="${f1(ctx.sw * width)}" stroke-linecap="round" stroke-linejoin="round"/>`;
}
function dot(ctx, tr, x, y, r = 1.7) {
  const k = tone(ctx.c, tr.score);
  return `<circle class="tr${tr.fresh ? ' fade' : ''}" cx="${f1(x)}" cy="${f1(y)}" r="${f1(ctx.sw * r)}" fill="${k.col}" fill-opacity="${k.op}"/>`;
}
const at = (ctx, x, y) => `${f1(ctx.X(x))} ${f1(ctx.Y(y))}`;

// One spec per chunk: axes, the data space, a latent image, optional crisp anchors, and how one attempt is traced.
const SPECS = {
  // Reversible adiabats on p–V (log p), over faint isotherms for 1 mol.
  T1: {
    axes: ['V', 'p, log scale'],
    space: F => ({ X: lin(0, 32, F.x0, F.x1), Y: lin(4.2, 8, F.y0, F.y1), lo: 4.2, hi: 8 }),
    latent(ctx) {
      let s = '';
      for (const T of [200, 500, 1200, 3000]) s += P(curve(V => Math.log10(RG * T / (V * 1e-3)), 0.5, 32, ctx.X, ctx.Y, 140, ctx.lo, ctx.hi), ctx.c.mid, ctx.sw * 0.8);
      return s + label(ctx.X(21), ctx.Y(Math.log10(RG * 3000 / 0.021)) - ctx.fs * 0.6, 'isotherms', ctx.c.mid, ctx.fs * 0.9);
    },
    trace(ctx, tr) {
      const v = tr.values; if (!v) return null;
      const p1 = v.n * RG * v.T1 / (v.V1 * 1e-3);
      const f = V => Math.log10(p1 * Math.pow(v.V1 / V, 5 / 3));
      return stroke(ctx, tr, curve(f, v.V2, v.V1, ctx.X, ctx.Y, 80, ctx.lo, ctx.hi)) + dot(ctx, tr, ctx.X(v.V2), ctx.Y(f(v.V2)));
    },
  },
  // ΔS = nR ln(V2/V1): every attempt is a ray whose slope is its nR.
  T2: {
    axes: [`ln(V${sub(2)}/V${sub(1)})`, 'ΔS'],
    space: F => ({ X: lin(0, 1.9, F.x0, F.x1), Y: lin(0, 62, F.y0, F.y1), lo: 0, hi: 62 }),
    latent(ctx) {
      let s = '';
      for (let n = 0.5; n <= 4; n += 0.5) s += P(curve(x => n * RG * x, 0, 1.9, ctx.X, ctx.Y, 40, ctx.lo, ctx.hi), ctx.c.mid, ctx.sw * 0.7);
      return s + label(ctx.X(0.95), ctx.Y(4 * RG * 0.95) - ctx.fs * 0.6, 'slope = <tspan font-style="italic">nR</tspan>', ctx.c.mid, ctx.fs * 0.9, 'end');
    },
    trace(ctx, tr) {
      const v = tr.values; if (!v) return null;
      const x = Math.log(v.f);
      return stroke(ctx, tr, `M${at(ctx, 0, 0)} L${at(ctx, x, v.ans)}`) + dot(ctx, tr, ctx.X(x), ctx.Y(v.ans));
    },
  },
  // Z against p for real gases; each attempt adds one temperature.
  T3: {
    axes: ['p', 'Z'],
    space: F => ({ X: lin(0, 10, F.x0, F.x1), Y: lin(0.4, 1.6, F.y0, F.y1), lo: 0.4, hi: 1.6 }),
    latent(ctx) {
      return P(`M${f1(ctx.F.x0)} ${f1(ctx.Y(1))} H${f1(ctx.F.x1)}`, ctx.c.mid, ctx.sw * 0.7, 'stroke-dasharray="5 6"') +
        [-0.09, -0.04, 0, 0.04].map(k => P(curve(p => 1 + k * p + 0.0075 * p * p, 0, 10, ctx.X, ctx.Y, 80, ctx.lo, ctx.hi), ctx.c.mid, ctx.sw * 0.8)).join('') +
        label(ctx.X(9.8), ctx.Y(1) + ctx.fs * 1.3, 'Z = 1', ctx.c.mid, ctx.fs * 0.9, 'end');
    },
    trace(ctx, tr) {
      const k = -0.1 + 0.15 * hash01(tr.id, 3);
      return stroke(ctx, tr, curve(p => 1 + k * p + 0.0075 * p * p, 0, 10, ctx.X, ctx.Y, 80, ctx.lo, ctx.hi));
    },
  },
  // Kirchhoff: each attempt runs from its ΔrH°(298 K) to the answer at its T2.
  T4: {
    axes: ['T', `Δ${sub('r')}H°`],
    space: F => ({ X: lin(250, 950, F.x0, F.x1), Y: lin(-295, 0, F.y0, F.y1), lo: -295, hi: 0 }),
    latent(ctx) {
      return P(`M${f1(ctx.X(298.15))} ${f1(ctx.F.y0)} V${f1(ctx.F.y1)}`, ctx.c.mid, ctx.sw * 0.7, 'stroke-dasharray="5 6"') +
        label(ctx.X(298.15) + 6, ctx.F.y1 + ctx.fs, '298 K', ctx.c.mid, ctx.fs * 0.85) +
        [-0.06, -0.03, 0, 0.03, 0.06].map(s => P(`M${at(ctx, 298.15, -150)} L${at(ctx, 950, -150 + s * (950 - 298.15))}`, ctx.c.mid, ctx.sw * 0.7)).join('');
    },
    trace(ctx, tr) {
      const v = tr.values; if (!v) return null;
      return stroke(ctx, tr, `M${at(ctx, 298.15, v.dH)} L${at(ctx, v.T2, v.ans)}`) +
        dot(ctx, tr, ctx.X(298.15), ctx.Y(v.dH), 1.1) + dot(ctx, tr, ctx.X(v.T2), ctx.Y(v.ans));
    },
  },
  // State against path: every attempt is another route from A to B.
  T6: {
    axes: ['V', 'p'],
    space: F => ({ X: lin(0, 10, F.x0, F.x1), Y: lin(0, 10, F.y0, F.y1) }),
    latent: ctx => P(curve(t => 8 / (1 + 0.42 * (t - 1.5)), 1.5, 8.5, ctx.X, ctx.Y), ctx.c.mid, ctx.sw),
    anchors(ctx) {
      const r = ctx.sw * 2.4;
      return `<circle cx="${f1(ctx.X(1.5))}" cy="${f1(ctx.Y(8))}" r="${f1(r)}" fill="${ctx.c.ink}"/><circle cx="${f1(ctx.X(8.5))}" cy="${f1(ctx.Y(2))}" r="${f1(r)}" fill="${ctx.c.ink}"/>` +
        label(ctx.X(1.5) - r * 2, ctx.Y(8) + ctx.fs * 0.35, 'A', ctx.c.ink, ctx.fs * 1.2, 'end') + label(ctx.X(8.5) + r * 1.6, ctx.Y(2) + ctx.fs * 1.2, 'B', ctx.c.ink, ctx.fs * 1.2);
    },
    trace(ctx, tr) {
      const h = i => hash01(tr.id, 10 + i), cl = v => Math.min(9.6, Math.max(0.4, v));
      if (h(0) < 0.35) {
        const corner = h(1) < 0.5 ? [8.5, 8] : [1.5, 2];
        return stroke(ctx, tr, `M${at(ctx, 1.5, 8)} L${at(ctx, ...corner)} L${at(ctx, 8.5, 2)}`);
      }
      const c1 = [cl(1.5 + 6 * h(1)), cl(8 + (h(2) - 0.3) * 4)], c2 = [cl(8.5 - 6 * h(3)), cl(2 + (h(4) - 0.7) * 4)];
      return stroke(ctx, tr, `M${at(ctx, 1.5, 8)} C${at(ctx, ...c1)} ${at(ctx, ...c2)} ${at(ctx, 8.5, 2)}`);
    },
  },
  // Decays on a log-time axis: first order falls as a steep sigmoid, second order more slowly.
  K1: {
    axes: ['t, log scale', `[A]/[A]${sub(0)}`],
    space: F => ({ X: lin(Math.log10(5), Math.log10(5000), F.x0, F.x1), Y: lin(0, 1.05, F.y0, F.y1), lo: 0, hi: 1.05 }),
    latent(ctx) {
      const L = Math.log10(5), U = Math.log10(5000);
      return P(curve(lt => Math.exp(-3e-3 * 10 ** lt), L, U, ctx.X, ctx.Y), ctx.c.mid, ctx.sw * 0.8) +
        P(curve(lt => 1 / (1 + 0.01 * 10 ** lt), L, U, ctx.X, ctx.Y), ctx.c.mid, ctx.sw * 0.8, 'stroke-dasharray="6 6"') +
        P(curve(lt => 1 - 4e-4 * 10 ** lt, L, U, ctx.X, ctx.Y, 120, 0, 1.05), ctx.c.mid, ctx.sw * 0.7, 'stroke-dasharray="2 5"');
    },
    trace(ctx, tr) {
      const v = tr.values, L = Math.log10(5), U = Math.log10(5000);
      if (tr.gen === 'firstOrderTime' && v) {
        return stroke(ctx, tr, curve(lt => Math.exp(-v.k * 10 ** lt), L, U, ctx.X, ctx.Y, 100, 0, 1.05)) +
          (v.ans >= 5 && v.ans <= 5000 ? dot(ctx, tr, ctx.X(Math.log10(v.ans)), ctx.Y(v.pct / 100)) : '');
      }
      if (tr.gen === 'secondOrderConc' && v) {
        return stroke(ctx, tr, curve(lt => 1 / (1 + v.A0 * v.k * 10 ** lt), L, U, ctx.X, ctx.Y, 100, 0, 1.05)) +
          dot(ctx, tr, ctx.X(Math.log10(v.t)), ctx.Y(v.ans / v.A0));
      }
      // Self-marked half-life items: a first-order decay with its successive half-lives marked.
      const k = 10 ** (-3 + 1.2 * hash01(tr.id, 5));
      let s = stroke(ctx, tr, curve(lt => Math.exp(-k * 10 ** lt), L, U, ctx.X, ctx.Y, 100, 0, 1.05));
      for (let n = 1; n <= 3; n++) { const t = n * Math.LN2 / k; if (t >= 5 && t <= 5000) s += dot(ctx, tr, ctx.X(Math.log10(t)), ctx.Y(0.5 ** n), 1.2); }
      return s;
    },
  },
  // Initial rates on log–log axes: the slope of each attempt's line is its order.
  K2: {
    axes: ['log [A]', 'log v'],
    space: F => ({ X: lin(-1.15, 0.35, F.x0, F.x1), Y: lin(-0.25, 2.45, F.y0, F.y1), lo: -0.25, hi: 2.45 }),
    latent(ctx) {
      return [0, 1, 2].map(n => P(curve(x => 0.65 + n * (x + 0.6), -1.15, 0.35, ctx.X, ctx.Y, 40, ctx.lo, ctx.hi), ctx.c.mid, ctx.sw * 0.7) +
        label(ctx.X(0.12), ctx.Y(0.65 + n * 0.72) - ctx.fs * 0.5, `order ${n}`, ctx.c.mid, ctx.fs * 0.85)).join('');
    },
    trace(ctx, tr) {
      const v = tr.values; if (!v) return null;
      const x1 = Math.log10(v.c1), y1 = Math.log10(v.v1), x2 = Math.log10(v.c2), y2 = Math.log10(v.v2);
      const m = (y2 - y1) / (x2 - x1), xa = x1 - 0.06, xb = x2 + 0.06;
      return stroke(ctx, tr, `M${at(ctx, xa, y1 + m * (xa - x1))} L${at(ctx, xb, y1 + m * (xb - x1))}`) +
        dot(ctx, tr, ctx.X(x1), ctx.Y(y1)) + dot(ctx, tr, ctx.X(x2), ctx.Y(y2));
    },
  },
  // Steady state: each attempt adds one small, flat intermediate.
  K4: {
    axes: ['t', 'concentration'],
    space: F => ({ X: lin(0, 10, F.x0, F.x1), Y: lin(0, 1, F.y0, F.y1), lo: 0, hi: 1 }),
    latent(ctx) {
      return P(curve(t => Math.exp(-0.35 * t), 0, 10, ctx.X, ctx.Y), ctx.c.mid, ctx.sw * 0.8) +
        P(curve(t => 1 - Math.exp(-0.35 * t), 0, 10, ctx.X, ctx.Y), ctx.c.mid, ctx.sw * 0.8) +
        label(ctx.X(3.2), ctx.Y(0.24), 'd[I]/dt ≈ 0', ctx.c.mid, ctx.fs * 0.9);
    },
    trace(ctx, tr) {
      const k = 0.25 + 0.3 * hash01(tr.id, 1), a = 0.04 + 0.08 * hash01(tr.id, 2);
      return stroke(ctx, tr, curve(t => a * (1 - Math.exp(-6 * t)) * Math.exp(-k * t), 0, 10, ctx.X, ctx.Y, 100));
    },
  },
  // Michaelis–Menten: each numeric attempt draws its inhibited curve and the rate you computed.
  K6: {
    axes: ['[S]', 'v'],
    space: F => ({ X: lin(0, 10.5, F.x0, F.x1), Y: lin(0, 215, F.y0, F.y1), lo: 0, hi: 215 }),
    latent(ctx) {
      return [0.6, 3].map(K => P(curve(S => 150 * S / (K + S), 0, 10.5, ctx.X, ctx.Y), ctx.c.mid, ctx.sw * 0.8)).join('') +
        P(`M${f1(ctx.F.x0)} ${f1(ctx.Y(150))} H${f1(ctx.F.x1)}`, ctx.c.mid, ctx.sw * 0.6, 'stroke-dasharray="5 6"') +
        label(ctx.X(10.4), ctx.Y(150) - ctx.fs * 0.5, `V${sub('max')}`, ctx.c.mid, ctx.fs * 0.9, 'end');
    },
    trace(ctx, tr) {
      const v = tr.values;
      if (tr.gen === 'mmInhibited' && v) {
        return stroke(ctx, tr, curve(S => v.Vmax * S / (v.Kapp + S), 0, 10.5, ctx.X, ctx.Y, 100, 0, 215)) + dot(ctx, tr, ctx.X(v.S), ctx.Y(v.ans));
      }
      const V = 60 + 140 * hash01(tr.id, 1), K = 0.5 + 4.5 * hash01(tr.id, 2);
      return stroke(ctx, tr, curve(S => V * S / (K + S), 0, 10.5, ctx.X, ctx.Y, 100, 0, 215));
    },
  },
  // A → B → C: each attempt draws its [B](t) and marks the t_max you found.
  K7: {
    axes: ['t', `[B]/[A]${sub(0)}`],
    space: F => ({ X: lin(0, 120, F.x0, F.x1), Y: lin(0, 1, F.y0, F.y1), lo: 0, hi: 1 }),
    latent(ctx) {
      const k1 = 0.06, k2 = 0.03, B = t => k1 / (k2 - k1) * (Math.exp(-k1 * t) - Math.exp(-k2 * t));
      return P(curve(t => Math.exp(-k1 * t), 0, 120, ctx.X, ctx.Y), ctx.c.mid, ctx.sw * 0.8) +
        P(curve(t => 1 - Math.exp(-k1 * t) - B(t), 0, 120, ctx.X, ctx.Y), ctx.c.mid, ctx.sw * 0.8);
    },
    trace(ctx, tr) {
      const v = tr.values; if (!v) return null;
      const B = t => v.k1 / (v.k2 - v.k1) * (Math.exp(-v.k1 * t) - Math.exp(-v.k2 * t));
      let s = stroke(ctx, tr, curve(B, 0, 120, ctx.X, ctx.Y, 120, 0, 1));
      if (v.ans > 0 && v.ans <= 120) {
        s += stroke(ctx, tr, `M${f1(ctx.X(v.ans))} ${f1(ctx.F.y0)} V${f1(ctx.Y(B(v.ans)))}`, { dashed: true, width: 0.6 }) + dot(ctx, tr, ctx.X(v.ans), ctx.Y(B(v.ans)));
      }
      return s;
    },
  },
  // Young's equation: each attempt is the same drop on a different surface, at the angle you computed.
  S1: {
    axes: null,
    geo: ctx => ({ base: ctx.h * 0.74, cx: ctx.w / 2, R0: Math.min(ctx.w * 0.2, ctx.h * 0.36) }),
    latent(ctx) {
      const g = ctx.geo;
      return `<path d="${cap(g, 90)} Z" fill="${ctx.c.mid}" fill-opacity="0.35" stroke="${ctx.c.mid}" stroke-width="${f1(ctx.sw)}"/>` +
        label(g.cx - g.R0 + ctx.fs * 0.5, g.base - ctx.fs * 0.5, 'θ', ctx.c.mid, ctx.fs * 1.1);
    },
    anchors: ctx => P(`M${f1(ctx.w * 0.05)} ${f1(ctx.geo.base)} H${f1(ctx.w * 0.95)}`, ctx.c.ink, ctx.sw * 1.1),
    trace(ctx, tr) {
      const v = tr.values; if (!v) return null;
      return stroke(ctx, tr, cap(ctx.geo, v.ans));
    },
  },
  // The diffuse layer: each attempt adds one potential profile.
  S4: {
    axes: ['x', 'ψ'],
    space: F => ({ X: lin(0, 10, F.x0, F.x1), Y: lin(0, 1, F.y0, F.y1), lo: 0, hi: 1 }),
    latent(ctx) {
      let s = '';
      for (let i = 0; i < 6; i++) s += `<circle cx="${f1(ctx.X(0.55))}" cy="${f1(ctx.Y(0.08 + i * 0.165))}" r="${f1(ctx.sw * 2.6)}" fill="${ctx.c.wash}" stroke="${ctx.c.mid}" stroke-width="${f1(ctx.sw * 0.8)}"/>`;
      return s + P(`M${f1(ctx.X(1.1))} ${f1(ctx.F.y0)} V${f1(ctx.F.y1)}`, ctx.c.mid, ctx.sw * 0.6, 'stroke-dasharray="4 5"') +
        P(curve(x => x < 1.1 ? 1 - 0.38 / 1.1 * x : 0.62 * Math.exp(-(x - 1.1) / 1.6), 0, 10, ctx.X, ctx.Y), ctx.c.mid, ctx.sw * 0.8);
    },
    anchors: ctx => `<rect x="${f1(ctx.F.x0 - ctx.sw * 5)}" y="${f1(ctx.F.y1)}" width="${f1(ctx.sw * 5)}" height="${f1(ctx.F.y0 - ctx.F.y1)}" fill="${ctx.c.ink}"/>`,
    trace(ctx, tr) {
      const lam = 0.8 + 2.4 * hash01(tr.id, 7);
      return stroke(ctx, tr, curve(x => x < 1.1 ? 1 - 0.38 / 1.1 * x : 0.62 * Math.exp(-(x - 1.1) / lam), 0, 10, ctx.X, ctx.Y, 120, 0, 1));
    },
  },
};

// A spherical cap of fixed volume with contact angle `deg`, standing on the base line.
function cap(g, deg) {
  const th = deg * Math.PI / 180, cs = Math.cos(th);
  const R = g.R0 * Math.cbrt(2 / ((2 + cs) * (1 - cs) ** 2));
  const b = R * Math.sin(th);
  return `M${f1(g.cx - b)} ${f1(g.base)} A${f1(R)} ${f1(R)} 0 ${deg > 90 ? 1 : 0} 1 ${f1(g.cx + b)} ${f1(g.base)}`;
}

// Chunks without items yet keep a fixed drawing, shown latent until a pack gives them items.
const LEGACY = {
  T5: {
    axes: ['V', 'p'],
    draw(w, h, c, F, sw, fs) {
      const X = lin(0.5, 5, F.x0, F.x1), Y = lin(0, 5, F.y0, F.y1);
      const Th = 3, Tc = 1.5, g = 5 / 3, fr = Math.pow(Th / Tc, 1 / (g - 1));
      const Va = 0.8, Vb = 1.6, Vc = Vb * fr, Vd = Va * fr;
      const iso = (T, a, b) => curve(V => T / V, a, b, X, Y, 40).replace(/^M/, 'L');
      const ad = (k, a, b) => curve(V => k * Math.pow(V, -g), a, b, X, Y, 40).replace(/^M/, 'L');
      const kb = Th / Vb * Math.pow(Vb, g), kd = Th / Va * Math.pow(Va, g);
      const d = `M${f1(X(Va))} ${f1(Y(Th / Va))}` + iso(Th, Va, Vb) + ad(kb, Vb, Vc) + iso(Tc, Vc, Vd) + ad(kd, Vd, Va) + 'Z';
      return `<path d="${d}" fill="${c.ink}" fill-opacity="0.14" stroke="${c.ink}" stroke-width="${f1(sw * 1.4)}" stroke-linejoin="round"/>` +
        label(X(2.2), Y(4.2), `η = 1 − T${sub('c')}/T${sub('h')}`, c.ink, fs);
    },
  },
  K3: {
    axes: ['t', 'p'],
    draw(w, h, c, F, sw, fs) {
      const X = lin(0, 10, F.x0, F.x1), Y = lin(0, 2.2, F.y0, F.y1);
      return P(`M${f1(F.x0)} ${f1(Y(2))} H${f1(F.x1)}`, c.mid, sw * 0.6, 'stroke-dasharray="5 6"') +
        P(curve(t => 2 - Math.exp(-0.45 * t), 0, 10, X, Y), c.ink, sw * 1.4) + P(curve(t => Math.exp(-0.45 * t), 0, 10, X, Y), c.mid, sw) +
        label(X(9.6), Y(2) - fs * 0.6, `2p${sub(0)}`, c.ink, fs, 'end');
    },
  },
  K5: {
    axes: null,
    draw(w, h, c, F, sw, fs) {
      const cx = w / 2, cy = h / 2, r = Math.min(w, h) * 0.27, big = fs * 1.4;
      const arc = (a0, a1) => { const p = a => [cx + r * Math.cos(a), cy + r * Math.sin(a)]; const [x0, y0] = p(a0), [x1, y1] = p(a1); return `M${f1(x0)} ${f1(y0)} A${f1(r)} ${f1(r)} 0 0 1 ${f1(x1)} ${f1(y1)}`; };
      const head = a => { const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a), t = a + Math.PI / 2, L = sw * 4; return `M${f1(x - L * Math.cos(t - 0.45))} ${f1(y - L * Math.sin(t - 0.45))} L${f1(x)} ${f1(y)} L${f1(x - L * Math.cos(t + 0.45))} ${f1(y - L * Math.sin(t + 0.45))}`; };
      return P(arc(-2.6, -0.55), c.ink, sw * 1.4) + P(head(-0.55), c.ink, sw * 1.4) + P(arc(0.55, 2.6), c.ink, sw * 1.4) + P(head(2.6), c.ink, sw * 1.4) +
        `<circle cx="${f1(cx - r)}" cy="${f1(cy)}" r="${f1(big * 1.1)}" fill="${c.wash}" stroke="${c.ink}" stroke-width="${f1(sw)}"/><circle cx="${f1(cx + r)}" cy="${f1(cy)}" r="${f1(big * 1.1)}" fill="${c.wash}" stroke="${c.ink}" stroke-width="${f1(sw)}"/>` +
        label(cx - r, cy + big * 0.35, 'X•', c.ink, big, 'middle') + label(cx + r, cy + big * 0.35, 'H•', c.ink, big, 'middle') +
        label(cx, cy - r - fs * 0.8, `+ H${sub(2)}`, c.ink, fs, 'middle') + label(cx, cy + r + fs * 1.8, `+ X${sub(2)}`, c.ink, fs, 'middle');
    },
  },
  S2: {
    axes: null,
    draw(w, h, c, F, sw, fs) {
      const cx = w / 2, cy = h / 2, a = Math.min(w, h) * 0.07;
      let s = '';
      for (const k of [0.6, 1, 1.5, 2.2]) {
        const R = Math.min(w, h) * 0.2 * k;
        for (const sgn of [-1, 1]) s += P(`M${f1(cx - a)} ${f1(cy)} C${f1(cx - a - R * 0.3)} ${f1(cy + sgn * R * 1.1)} ${f1(cx + a + R * 0.3)} ${f1(cy + sgn * R * 1.1)} ${f1(cx + a)} ${f1(cy)}`, k === 1 ? c.ink : c.mid, k === 1 ? sw * 1.3 : sw * 0.8);
      }
      const big = fs * 1.5;
      return s + `<circle cx="${f1(cx - a)}" cy="${f1(cy)}" r="${f1(big * 0.75)}" fill="${c.ink}"/><circle cx="${f1(cx + a)}" cy="${f1(cy)}" r="${f1(big * 0.75)}" fill="${c.wash}" stroke="${c.ink}" stroke-width="${f1(sw)}"/>` +
        label(cx - a, cy + big * 0.35, '+', c.wash, big, 'middle') + label(cx + a, cy + big * 0.35, '−', c.ink, big, 'middle');
    },
  },
  S3: {
    axes: ['r', 'V'],
    draw(w, h, c, F, sw, fs) {
      const X = lin(0.85, 3, F.x0, F.x1), Y = lin(-1.3, 1.6, F.y0, F.y1);
      return P(`M${f1(F.x0)} ${f1(Y(0))} H${f1(F.x1)}`, c.mid, sw * 0.5) +
        P(curve(r => 4 * Math.pow(r, -12), 0.85, 3, X, Y, 200, -1.3, 1.6), c.mid, sw * 0.8, 'stroke-dasharray="8 6"') +
        P(curve(r => -4 * Math.pow(r, -6), 1.0, 3, X, Y, 120, -1.3, 1.6), c.mid, sw * 0.8, 'stroke-dasharray="8 6"') +
        P(curve(r => 4 * (Math.pow(r, -12) - Math.pow(r, -6)), 0.95, 3, X, Y, 200, -1.3, 1.6), c.ink, sw * 1.4) +
        label(X(2.2), Y(-0.55), `−r${sup('−6')}`, c.ink, fs);
    },
  },
};

function axes(ctx, [xl, yl]) {
  const { F, c, fs } = ctx;
  return `<g opacity="0.5"><path d="M${f1(F.x0)} ${f1(F.y1 - 6)} V${f1(F.y0)} H${f1(F.x1 + 6)}" fill="none" stroke="${c.ink}" stroke-width="1.4"/>` +
    label(F.x1, F.y0 + fs * 1.5, xl, c.ink, fs, 'end') + label(F.x0 + fs * 0.5, F.y1 - fs * 0.25, yl, c.ink, fs) + '</g>';
}

// Attempts on chunks with no trace drawing: one tick each, along the bottom edge.
function tally(ctx, traces) {
  const step = ctx.sw * 3, y1 = ctx.h - ctx.sw * 4, y0 = y1 - ctx.sw * 6;
  return traces.map((tr, i) => {
    const x = ctx.F.x1 - i * step;
    const k = tone(ctx.c, tr.score);
    return `<path class="tr${tr.fresh ? ' fade' : ''}" d="M${f1(x)} ${f1(y0)} V${f1(y1)}" stroke="${k.col}" stroke-opacity="${k.op}" stroke-width="${f1(ctx.sw)}" stroke-linecap="round"/>`;
  }).join('');
}

// CM2031: a contact sheet of the chunk's molecules (RDKit SVGs). Each stays latent until an attempt on its entry develops it.
function sheet(ctx, mols, traces) {
  const { w, h, c } = ctx;
  const list = mols.slice(0, 15), n = list.length;
  const cols = Math.max(1, Math.min(n, Math.round(Math.sqrt(n * w / h)))), rows = Math.ceil(n / cols);
  const mx = w * 0.05, my = h * 0.07, cw = (w - 2 * mx) / cols, ch = (h - 2 * my) / rows;
  const best = new Map();
  for (const t of traces) if (t.mol) best.set(t.mol, Math.max(best.get(t.mol) ?? -1, t.score));
  const fresh = new Set(traces.filter(t => t.fresh && t.mol).map(t => t.mol));
  // One bond length for the whole sheet (the median fit), so small molecules are not blown up; large ones shrink to fit their cell.
  const dims = list.map(m => { const vb = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(m.svg); return vb ? [+vb[1], +vb[2]] : null; });
  const fits = dims.filter(Boolean).map(([vw, vh]) => Math.min((cw * 0.8) / vw, (ch * 0.72) / vh)).sort((a, b) => a - b);
  const common = Math.min(fits[Math.floor(fits.length / 2)] || 1, 2.4);
  let latent = '', dev = '';
  list.forEach((m, i) => {
    if (!dims[i]) return;
    const [vw, vh] = dims[i];
    const s = Math.min(common, (cw * 0.8) / vw, (ch * 0.72) / vh);
    const W = vw * s, H = vh * s;
    const x = mx + (i % cols) * cw + (cw - W) / 2, y = my + Math.floor(i / cols) * ch + (ch - H) / 2;
    const inner = m.svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
    const box = `x="${f1(x)}" y="${f1(y)}" width="${f1(W)}" height="${f1(H)}" viewBox="0 0 ${vw} ${vh}"`;
    const sc = best.get(m.smi);
    if (sc == null) { latent += `<svg class="mol" ${box} style="color:${c.ink}">${inner}</svg>`; return; }
    const k = tone(c, sc);
    dev += `<g opacity="${k.op}"><svg class="mol${fresh.has(m.smi) ? ' tr fade' : ''}" ${box} style="color:${k.col}">${inner}</svg></g>`;
  });
  return { latent, dev, placed: new Set(list.map(m => m.smi)) };
}

function generic(ctx, id) {
  const { w, h, c, sw, fs } = ctx;
  const r = Math.min(w, h) * 0.2, cx = w * 0.42, cy = h * 0.5;
  const v = [0, 1, 2, 3, 4, 5].map(i => [cx + r * Math.cos(Math.PI / 3 * i - Math.PI / 2), cy + r * Math.sin(Math.PI / 3 * i - Math.PI / 2)]);
  return P(`M${v.map(p => p.map(f1).join(' ')).join(' L')} Z`, c.ink, sw * 1.4) + `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(r * 0.55)}" fill="none" stroke="${c.ink}" stroke-width="${f1(sw)}"/>` +
    label(w * 0.94, h * 0.9, id, c.ink, fs * 1.4, 'end');
}

// traces: [{ id, score, gen, values, fresh, mol }], oldest first, so the newest lies on top.
// mols: [{ smi, svg }] for chunks drawn as a contact sheet of molecules (CM2031).
export function plate(chunkId, w, h, { area, traces = [], mols = [] } = {}) {
  w = Math.max(200, Math.round(w)); h = Math.max(120, Math.round(h));
  const c = AREA_INK[area || chunkId[0]] || AREA_INK.X;
  const F = frame(w, h);
  const ctx = { w, h, c, F, sw: Math.max(1.6, Math.min(w, h) / 170), fs: Math.max(11, Math.min(w, h) * 0.042) };
  const spec = SPECS[chunkId], legacy = LEGACY[chunkId];
  let ax = '', latent = '', anchors = '', marks = '', latentOpacity = 0.42;
  if (spec) {
    if (spec.space) Object.assign(ctx, spec.space(F));
    if (spec.geo) ctx.geo = spec.geo(ctx);
    ax = spec.axes ? axes(ctx, spec.axes) : '';
    latent = spec.latent ? spec.latent(ctx) : '';
    anchors = spec.anchors ? spec.anchors(ctx) : '';
    const untraced = [];
    marks = traces.map(tr => { const s = spec.trace(ctx, tr); if (s == null) { untraced.push(tr); return ''; } return s; }).join('');
    if (untraced.length) marks += tally(ctx, untraced);
  } else if (mols.length) {
    latentOpacity = 0.3;
    const sh = sheet(ctx, mols, traces);
    latent = sh.latent + label(w * 0.03, h * 0.95, chunkId, c.ink, ctx.fs * 1.1);   // bottom left: the tally of undrawn attempts runs along the bottom right
    marks = sh.dev;
    const untraced = traces.filter(t => !t.mol || !sh.placed.has(t.mol));
    if (untraced.length) marks += tally(ctx, untraced);
  } else {
    latentOpacity = 0.3;
    ax = legacy?.axes ? axes(ctx, legacy.axes) : '';
    latent = legacy ? legacy.draw(w, h, c, F, ctx.sw, ctx.fs) : generic(ctx, chunkId);
    if (traces.length) marks = tally(ctx, traces);
  }
  return `<svg class="plate" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" preserveAspectRatio="xMidYMid slice">` +
    `<rect width="${w}" height="${h}" fill="${c.wash}"/>${ax}<g opacity="${latentOpacity}">${latent}</g>${anchors}${marks}</svg>`;
}
