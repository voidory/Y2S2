// Number generators for computation items. The answer is always computed here, never typed in.
// Param spec: [min, max, step]. Each generator returns named values; templates use {name}.

const R = 8.314;

function draw([min, max, step], rand) {
  const n = Math.floor((max - min) / step + 1e-9) + 1;
  const v = min + step * Math.floor(rand() * n);
  const dec = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  return Number(v.toFixed(dec));
}

export const GENS = {
  // K1: first order, time to fall to a fraction
  firstOrderTime: {
    params: { k: [1.0e-3, 9.9e-3, 1e-4], pct: [5, 60, 5] },
    solve: p => ({ ratio: 100 / p.pct, ln: Math.log(100 / p.pct), ans: Math.log(100 / p.pct) / p.k }),
  },
  // K1: second order, concentration after time t
  secondOrderConc: {
    params: { A0: [0.05, 0.5, 0.01], k: [0.01, 0.5, 0.01], t: [10, 300, 10] },
    solve: p => { const inv = 1 / p.A0 + p.k * p.t; return { inv0: 1 / p.A0, inv, ans: 1 / inv }; },
  },
  // K2: order from an initial-rate ratio
  orderFromRates: {
    params: { n: [0, 2, 1], c1: [0.1, 0.4, 0.05], f: [2, 4, 1], v1: [1.0, 9.0, 0.1] },
    solve: p => ({ c2: p.c1 * p.f, v2: p.v1 * Math.pow(p.f, p.n), ans: p.n }),
  },
  // K6: Michaelis–Menten with a competitive inhibitor
  mmInhibited: {
    params: { Vmax: [20, 200, 5], Km: [0.5, 5, 0.1], S: [0.5, 10, 0.5], I: [0.5, 5, 0.5], Ki: [0.5, 5, 0.5] },
    solve: p => { const Kapp = p.Km * (1 + p.I / p.Ki); return { Kapp, ans: p.Vmax * p.S / (Kapp + p.S) }; },
  },
  // K7: consecutive first-order A -> B -> C, time of maximum [B]
  consecutiveTmax: {
    params: { k1: [0.01, 0.2, 0.01], k2: [0.01, 0.2, 0.01] },
    valid: p => Math.abs(p.k1 - p.k2) > 0.015,
    solve: p => ({ lnr: Math.log(p.k1 / p.k2), ans: Math.log(p.k1 / p.k2) / (p.k1 - p.k2) }),
  },
  // T1: reversible adiabatic compression of a monatomic ideal gas, work done on the gas
  revAdiabaticWork: {
    params: { n: [0.5, 3, 0.5], T1: [250, 350, 5], V1: [10, 30, 1], V2: [2, 8, 1] },
    solve: p => {
      const Cv = 1.5 * R;
      const T2 = p.T1 * Math.pow(p.V1 / p.V2, R / Cv);
      return { Cv, T2, ans: p.n * Cv * (T2 - p.T1) / 1000 };
    },
  },
  // T2: isothermal reversible expansion entropy
  isothermalEntropy: {
    params: { n: [0.5, 4, 0.5], V1: [1, 10, 1], f: [2, 6, 0.5] },
    solve: p => ({ V2: p.V1 * p.f, ans: p.n * R * Math.log(p.f) }),
  },
  // T4: Kirchhoff's law with constant ΔCp
  kirchhoff: {
    params: { dH: [-250, -40, 1], dCp: [-60, 60, 0.5], T2: [350, 900, 5] },
    valid: p => Math.abs(p.dCp) >= 2,
    solve: p => { const dT = p.T2 - 298.15; return { dT, corr: p.dCp * dT / 1000, ans: p.dH + p.dCp * dT / 1000 }; },
  },
  // S1: Young's equation
  young: {
    params: { gsv: [20, 70, 1], gsl: [5, 50, 1], glv: [40, 73, 1] },
    valid: p => { const c = (p.gsv - p.gsl) / p.glv; return c > -0.95 && c < 0.95; },
    solve: p => { const c = (p.gsv - p.gsl) / p.glv; return { cos: c, ans: Math.acos(c) * 180 / Math.PI }; },
  },

  // Never change an existing generator's params or their order: stored attempts regenerate their numbers from the seed.

  // K3: A(g) -> 2B(g), first order at constant V. The total pressure rises by dp; find k.
  pressureA2B: {
    params: { p0: [20, 100, 1], dp: [2, 60, 0.5], t: [100, 2000, 50] },
    valid: p => p.dp < 0.92 * p.p0,
    solve: p => { const pA = p.p0 - p.dp; return { pt: p.p0 + p.dp, pA, ratio: p.p0 / pA, ans: Math.log(p.p0 / pA) / p.t }; },
  },
  // K3: di-tert-butyl peroxide -> 2 acetone + ethane (one gas molecule becomes three), first order: total pressure at t.
  pressurePeroxide: {
    params: { p0: [10, 60, 1], k: [1.0e-4, 9.9e-4, 1e-5], t: [300, 6000, 100] },
    solve: p => { const pA = p.p0 * Math.exp(-p.k * p.t); return { pA, ans: 3 * p.p0 - 2 * pA }; },
  },
  // K5: halogenation chain RH + Br2 (lecture mechanism): rate = k2 (k1/k4)^1/2 [Br2]^1/2 [RH]
  chainHalogenation: {
    params: { k1: [1.0e-4, 9.9e-4, 1e-5], k2: [1000, 9900, 100], k4: [1.0e9, 9.9e9, 1e8], Br2: [0.01, 0.2, 0.01], RH: [0.1, 1.0, 0.05] },
    solve: p => { const Br = Math.sqrt(p.k1 * p.Br2 / p.k4); return { Br, ans: p.k2 * Br * p.RH }; },
  },
  // K5: Rice-Herzfeld acetaldehyde (lecture Example 4): rate = k2 (k1/(2k4))^1/2 [CH3CHO]^3/2
  chainRiceHerzfeld: {
    params: { k1: [1.0e-6, 9.9e-6, 1e-7], k2: [1.0e4, 9.9e4, 1e3], k4: [1.0e9, 9.9e9, 1e8], A: [0.01, 0.2, 0.01] },
    solve: p => { const CH3 = Math.sqrt(p.k1 * p.A / (2 * p.k4)); return { CH3, ans: p.k2 * CH3 * p.A }; },
  },
  // T5: maximum work from a reversible (Carnot) engine
  carnotWork: {
    params: { Th: [400, 900, 10], Tc: [250, 400, 5], qh: [200, 5000, 50] },
    valid: p => p.Tc < p.Th - 50,
    solve: p => { const eta = 1 - p.Tc / p.Th; return { eta, ans: eta * p.qh }; },
  },
  // T5: Carnot cycle whose isothermal expansion is irreversible, against p_ex = final pressure (lecture's variant)
  carnotIrreversible: {
    params: { n: [0.5, 2, 0.5], Th: [450, 800, 10], Tc: [250, 400, 10], VA: [5, 20, 1], rho: [1.2, 2.5, 0.1] },
    valid: p => 1 - p.Tc * Math.log(p.rho) / (p.Th * (1 - 1 / p.rho)) > 0.05,
    solve: p => {
      const qh = p.n * R * p.Th * (1 - 1 / p.rho), wc = p.n * R * p.Tc * Math.log(p.rho);
      return { VB: p.VA * p.rho, qh, wc, wnet: qh - wc, etaRev: 1 - p.Tc / p.Th, ans: (qh - wc) / qh };
    },
  },
  // T5 (transfer): Otto cycle efficiency for air, gamma = 1.40
  ottoEfficiency: {
    params: { r: [5, 12, 0.5] },
    solve: p => ({ ans: 1 - Math.pow(p.r, -0.4) }),
  },
  // S2: point charge on the axis of a point dipole, negative end nearer: V = -mu q / (4 pi eps0 r^2), per mole
  chargeDipole: {
    params: { mu: [1.0, 3.0, 0.05], r: [0.3, 1.0, 0.05], z: [1, 2, 1] },
    solve: p => {
      const muSI = p.mu * 3.33564e-30, q = p.z * 1.602176634e-19, rm = p.r * 1e-9;
      const V = -muSI * q / (4 * Math.PI * 8.8541878128e-12 * rm * rm);
      return { muSI, q, Vj: V, ans: V * 6.02214076e23 / 1000 };
    },
  },
  // S3: identify n in V ∝ -1/r^n from two points
  powerLaw: {
    params: { n: [1, 6, 1], r1: [0.3, 0.5, 0.01], f: [1.2, 2.0, 0.1], V1: [1.0, 40, 0.5] },
    valid: p => [1, 2, 3, 6].includes(p.n),
    solve: p => { const r2 = p.r1 * p.f, V2 = p.V1 * Math.pow(p.r1 / r2, p.n); return { r2, V2, lnV: Math.log(p.V1 / V2), lnr: Math.log(r2 / p.r1), ans: p.n }; },
  },
};

// A small seeded PRNG so a logged attempt can be regenerated from its seed.
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function generate(genName, seed) {
  const g = GENS[genName];
  if (!g) throw new Error(`Unknown generator: ${genName}`);
  const rand = rng(seed);
  for (let i = 0; i < 200; i++) {
    const p = {};
    for (const [k, spec] of Object.entries(g.params)) p[k] = draw(spec, rand);
    if (!g.valid || g.valid(p)) return { params: p, values: { ...p, ...g.solve(p) } };
  }
  throw new Error(`Generator ${genName} found no valid parameters`);
}

const minus = s => String(s).replace(/^-/, '−');
export function fmtNum(x, sf = 4) {
  if (!Number.isFinite(x)) return String(x);
  if (Number.isInteger(x) && Math.abs(x) < 1e6) return minus(x);
  const a = Math.abs(x);
  if (a !== 0 && (a < 1e-3 || a >= 1e6)) {
    const [m, e] = x.toExponential(sf - 1).split('e');
    return `${minus(m)} × 10<sup>${minus(Number(e))}</sup>`;
  }
  return minus(x.toPrecision(sf));
}

// Parameters print as drawn (no padding zeros), in × 10^n form when very small or large.
export function fmtParam(x) {
  const a = Math.abs(x);
  if (a !== 0 && (a < 1e-2 || a >= 1e6)) {
    const [m, e] = x.toExponential().split('e');
    return `${minus(Number(m))} × 10<sup>${minus(Number(e))}</sup>`;
  }
  return minus(x);
}

// TeX shorthands for the content: \\conc{A} = [A] with an upright species, \\dd = upright d, \\un{mol\\,dm^{-3}} = a unit after a thin space, \\rad = the radical dot (Br\\rad).
export const TEX_MACROS = { '\\conc': '[\\mathrm{#1}]', '\\dd': '\\mathrm{d}', '\\un': '\\,\\mathrm{#1}', '\\rad': '{}^{\\bullet}' };

// The same number as TeX, for placeholders inside $...$. A × 10^n number is one group, so KaTeX never breaks a line inside it.
export const toTex = html => html.replace(/−/g, '-').replace(/^(.*) × 10<sup>(-?\d+)<\/sup>$/, '{$1\\times 10^{$2}}');

// Fill placeholders. In prose a placeholder is {name}; inside TeX ($...$ or $$...$$) it is {=name}, so TeX groups such as \frac{1}{k} are left alone.
// Params print as drawn; computed values print at 4 sf; {ans} at the item's sf.
export const MATH_SPLIT = /(\$\$[\s\S]*?\$\$|\$[^$]*\$)/;
export function fill(tpl, values, params, ansSf = 3) {
  const one = k => (k in params ? fmtParam(values[k]) : fmtNum(values[k], k === 'ans' ? ansSf : 4));
  return String(tpl).split(MATH_SPLIT).map((part, i) => (i % 2
    ? part.replace(/\{=(\w+)\}/g, (m, k) => (k in values ? toTex(one(k)) : m))
    : part.replace(/\{(\w+)\}/g, (m, k) => (k in values ? one(k) : m)))).join('');
}

// The template with every placeholder blanked (… in prose, \\ldots in TeX), for lists that show an item without numbers.
export function blankFill(tpl) {
  return String(tpl).split(MATH_SPLIT).map((p, i) => p.replace(i % 2 ? /\{=\w+\}/g : /\{\w+\}/g, i % 2 ? '\\ldots ' : '…')).join('');
}

// Placeholders still unfilled after fill(): {name} in prose, {=name} in TeX. Used by the tests.
export function unfilled(text) {
  return String(text).split(MATH_SPLIT).flatMap((part, i) => [...part.matchAll(i % 2 ? /\{=(\w+)\}/g : /\{(\w+)\}/g)].map(m => m[0]));
}

// Count significant figures in what the user typed. Trailing zeros without a decimal point don't count.
export function sigFigs(str) {
  let s = String(str).trim().toLowerCase().replace(/^[+-]/, '').replace(/\s/g, '');
  s = s.replace(/[×x]10\^?(-?\d+)$/, 'e$1').split('e')[0];
  if (!/^\d*\.?\d*$/.test(s) || !/\d/.test(s)) return null;
  const hasDot = s.includes('.');
  let digits = s.replace('.', '').replace(/^0+/, '');
  if (!hasDot) digits = digits.replace(/0+$/, '');
  return Math.max(digits.length, 1);
}

export function parseNum(str) {
  const s = String(str).trim().replace(/\s/g, '').replace(/[×x]10\^?(-?\d+)$/i, 'e$1').replace(/−/g, '-');
  const v = Number(s);
  return Number.isFinite(v) ? v : null;
}

// Mark a numeric answer. Wrong value: 0. Right value, wrong sig figs: −1 mark (CM2041 rule).
export function markNumeric(input, ans, { marks, sf, tol = 0.01 }) {
  const v = parseNum(input);
  if (v == null) return { ok: false, score: 0, note: 'Not a number. Use digits, a decimal point and optional e-notation, e.g. 1.23e-4.' };
  const rel = ans === 0 ? Math.abs(v) : Math.abs((v - ans) / ans);
  if (rel > tol) return { ok: false, score: 0, note: 'Value is off by more than 1%.' };
  if (sf) {
    const got = sigFigs(input);
    if (got != null && got !== sf) {
      return { ok: true, score: Math.max(0, marks - 1) / marks, sfWrong: true, note: `Value right, but ${got} significant figures where ${sf} are expected: −1 mark.` };
    }
  }
  return { ok: true, score: 1, note: 'Correct.' };
}
