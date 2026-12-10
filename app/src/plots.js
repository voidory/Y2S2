// Covariation plots for the CM2041 lecture outline: an equation drawn as a curve with a slider for the one ratio that
// changes its shape, so "what happens if k₂ grows?" can be tried rather than only read. One of the sensemaking
// strategies (covariational analysis; reports/physical-outline_v1_2026-12-08.md). Claude's illustrations: each curve
// is the notes' own equation evaluated here, in reduced units (times in 1/k₁, rates over their ceiling), so no number
// on the axes is a course value.
import { esc } from './core.js';

const W = 520, H = 300, PAD = { l: 46, r: 14, t: 14, b: 38 };
const COL = { A: 'var(--grey)', B: 'var(--act)', C: 'var(--ink)', ref: 'var(--ash)' };
const fmt = (x, d = 2) => (Math.abs(x) >= 100 || (Math.abs(x) < 0.01 && x !== 0) ? x.toExponential(1) : x.toFixed(d)).replace('-', '−');
const logSlider = v => 10 ** v;

// Each plot: sliders (name, label, min, max, step, value, log?), draw(values) → {series, x, y, marks, say}.
const PLOTS = {
  consec: {
    title: 'A → B → C against time',
    sliders: [{ n: 'r', label: 'k₂ / k₁', min: -1, max: 1, step: 0.05, v: Math.log10(0.5), log: true }],
    draw({ r }) {
      const k1 = 1, k2 = r, T = 10, xs = Array.from({ length: 161 }, (_, i) => (i / 160) * T);
      const A = t => Math.exp(-k1 * t);
      const B = t => (Math.abs(k2 - k1) < 1e-9 ? k1 * t * Math.exp(-k1 * t) : (k1 / (k2 - k1)) * (Math.exp(-k1 * t) - Math.exp(-k2 * t)));
      const tm = Math.abs(k2 - k1) < 1e-9 ? 1 / k1 : Math.log(k1 / k2) / (k1 - k2);
      return {
        x: { label: 'k₁t', min: 0, max: T }, y: { label: 'fraction of [A]₀', min: 0, max: 1 },
        series: [['[A]', COL.A, xs.map(t => [t, A(t)])], ['[B]', COL.B, xs.map(t => [t, B(t)])], ['[C]', COL.C, xs.map(t => [t, 1 - A(t) - B(t)])]],
        marks: [{ x: tm, y: B(tm), label: 't_max' }],
        say: `k₂/k₁ = ${fmt(r)}: [B] peaks at k₁t = ${fmt(tm)}, at ${fmt(B(tm) * 100, 0)}% of [A]₀. ${r < 0.2 ? 'Step 2 is slow: B piles up, and step 2 sets the rate.' : r > 5 ? 'Step 2 is fast: B stays small, and step 1 sets the rate.' : 'Neither step dominates.'}`,
      };
    },
  },
  lindemann: {
    title: 'Lindemann: effective first-order k against [M]',
    sliders: [{ n: 'q', label: 'k₂ / k₋₁ (where the bend falls)', min: -1.5, max: 1.5, step: 0.05, v: 0, log: true }],
    draw({ q }) {
      // k_eff = rate/[A] = k1 k2 [M]/(k-1 [M] + k2); units: k1 = k-1 = 1, so the plateau is k2.
      const xs = Array.from({ length: 121 }, (_, i) => -3 + (i / 120) * 6);
      const k = lm => { const M = 10 ** lm; return (q * M) / (M + q); };
      const lg = v => Math.log10(v);
      return {
        x: { label: 'log [M]  (reduced: [M] in units of k₂/k₋₁)', min: -3, max: 3 }, y: { label: 'log k_eff', min: -3.5, max: 2 },
        series: [['k_eff', COL.B, xs.map(x => [x, lg(k(x))])], ['high [M]: k₁k₂/k₋₁', COL.ref, xs.map(x => [x, lg(q)])], ['low [M]: k₁[M]', COL.ref, xs.map(x => [x, x])]],
        marks: [{ x: lg(q), y: lg(q / 2), label: 'k₋₁[M] = k₂' }],
        say: `The order switches where k₋₁[M] = k₂, at log[M] = ${fmt(lg(q))}. Left of it the rate follows k₁[A][M] (second order); right of it, k₁k₂[A]/k₋₁ (first order).`,
      };
    },
  },
  hbr: {
    title: 'H₂ + Br₂: rate as HBr builds up',
    sliders: [{ n: 'm', label: 'm = k₄/k₃', min: -1.5, max: 1, step: 0.05, v: Math.log10(0.5), log: true }],
    draw({ m }) {
      const xs = Array.from({ length: 101 }, (_, i) => (i / 100) * 10);
      return {
        x: { label: '[HBr]/[Br₂]', min: 0, max: 10 }, y: { label: 'rate ÷ k[H₂][Br₂]^½', min: 0, max: 1 },
        series: [['rate', COL.B, xs.map(x => [x, 1 / (1 + m * x)])]],
        marks: [{ x: 1 / m <= 10 ? 1 / m : null, y: 0.5, label: 'half' }],
        say: `m = ${fmt(m)}: the rate halves when [HBr]/[Br₂] = 1/m = ${fmt(1 / m)}. A larger m means H• is lost to HBr more readily.`,
      };
    },
  },
  mm: {
    title: 'Michaelis–Menten: V₀ against [S]₀',
    sliders: [{ n: 'km', label: 'k_M', min: -0.7, max: 0.7, step: 0.05, v: 0, log: true }],
    inhib: { n: 'i', label: '[I]/K_I (competitive inhibitor)', min: 0, max: 5, step: 0.25, v: 0 },
    draw({ km, i = 0 }) {
      const xs = Array.from({ length: 121 }, (_, j) => (j / 120) * 10), app = km * (1 + i);
      const V = (s, k) => 1 / (1 + k / s);
      const series = [['V₀', COL.B, xs.map(s => [s, s ? V(s, app) : 0])], ['V_max', COL.ref, [[0, 1], [10, 1]]]];
      if (i > 0) series.splice(1, 0, ['no inhibitor', COL.A, xs.map(s => [s, s ? V(s, km) : 0])]);
      return {
        x: { label: '[S]₀ (units of k_M at the middle setting)', min: 0, max: 10 }, y: { label: 'V₀ / V_max', min: 0, max: 1.05 },
        series, marks: [{ x: app <= 10 ? app : null, y: 0.5, label: i > 0 ? 'k_M,app' : 'k_M' }],
        say: i > 0 ? `[I]/K_I = ${fmt(i)}: k_M,app = ${fmt(1 + i)} × k_M. V_max is unchanged: push [S]₀ high enough and the curve still reaches it.` : `k_M = ${fmt(km)}: V₀ is half of V_max at [S]₀ = k_M; at [S]₀ = 10 it is ${fmt(V(10, km) * 100, 0)}% of V_max (saturation).`,
      };
    },
  },
  lb: {
    title: 'Lineweaver–Burk: 1/V₀ against 1/[S]₀',
    sliders: [{ n: 'i', label: '[I]/K_I (competitive inhibitor)', min: 0, max: 5, step: 0.25, v: 1 }],
    draw({ i }) {
      const km = 1, line = f => [[0, 1], [4, 1 + f * km * 4]];
      return {
        x: { label: '1/[S]₀', min: 0, max: 4 }, y: { label: 'V_max/V₀', min: 0, max: 26 },
        series: [['no inhibitor', COL.A, line(1)], ['with inhibitor', COL.B, line(1 + i)]],
        marks: [{ x: 0, y: 1, label: '1/V_max' }],
        say: `Same intercept (1/V_max); slope × ${fmt(1 + i)} = 1 + [I]/K_I. Reading k_M from this line gives k_M,app.`,
      };
    },
  },
  work: {
    title: 'Expansion work: one step against p_ex, or reversibly',
    sliders: [{ n: 'pe', label: 'p_ex / p_f (1 = the most one step can take)', min: 0, max: 1, step: 0.05, v: 0.6 }],
    draw({ pe }) {
      // Ideal gas, isothermal, V from 1 to 3 (reduced: p in units of nRT/V_i, so p = 1/V). |w| in units of nRT.
      const Vi = 1, Vf = 3, pf = 1 / Vf, pex = pe * pf, xs = Array.from({ length: 121 }, (_, i) => Vi + (i / 120) * (Vf - Vi));
      const wIrr = pex * (Vf - Vi), wRev = Math.log(Vf / Vi);
      return {
        x: { label: 'V / V_i', min: 0, max: 3.2 }, y: { label: 'p / p_i', min: 0, max: 1.05 },
        series: [['gas pressure on the isotherm', COL.C, xs.map(V => [V, 1 / V])], ['p_ex (one step)', COL.B, [[Vi, pex], [Vf, pex]]], ['V_i', COL.ref, [[Vi, 0], [Vi, 1]]], ['V_f', COL.ref, [[Vf, 0], [Vf, pf]]]],
        marks: [{ x: Vf, y: pf, label: 'p_f' }],
        say: `|w| is the area under p_ex: one step against p_ex = ${fmt(pe)} p_f takes ${fmt(wIrr)} nRT; the reversible path (p_ex = p all the way) takes ln 3 = ${fmt(wRev)} nRT, ${fmt(wRev / Math.max(wIrr, 1e-9), 1)} times as much. ${pe === 0 ? 'p_ex = 0 is free expansion: no work at all.' : 'Reversible expansion does the most work.'}`,
      };
    },
  },
  vdw: {
    title: 'van der Waals gas: Z against density',
    sliders: [{ n: 't', label: 'T / T_B', min: -0.6, max: 0.6, step: 0.02, v: Math.log10(0.6), log: true }],
    draw({ t }) {
      // Z = 1/(1 - b/Vm) - a/(R T Vm); reduced: x = b/Vm, and a/(R b) = T_B, so Z = 1/(1 - x) - x/(T/T_B).
      const xs = Array.from({ length: 121 }, (_, i) => (i / 120) * 0.5), Z = x => 1 / (1 - x) - x / t, slope = 1 - 1 / t;
      return {
        x: { label: 'b / V_m (density; 0 = very dilute)', min: 0, max: 0.5 }, y: { label: 'Z = pV_m / RT', min: 0.5, max: 1.5 },
        series: [['Z', COL.B, xs.map(x => [x, Z(x)])], ['ideal gas', COL.ref, [[0, 1], [0.5, 1]]], ['first virial term only', COL.ref, [[0, 1], [0.5, 1 + slope * 0.5]]]],
        marks: [{ x: 0, y: 1, label: `B/b = ${fmt(slope)}` }],
        say: `T = ${fmt(t)} T_B. The starting slope is B/b = 1 − T_B/T = ${fmt(slope)}: ${Math.abs(slope) < 0.03 ? 'about zero, so the dilute gas behaves ideally (the Boyle temperature).' : slope < 0 ? 'attraction (a) wins, so Z dips below 1 first.' : 'repulsion (b) wins, so Z rises above 1 from the start.'} At high density b always wins.`,
      };
    },
  },
  adiabat: {
    title: 'Adiabat against isotherm from the same start',
    sliders: [{ n: 'c', label: 'c = C_V,m / R (1.5 atom · 2.5 linear · 3 non-linear)', min: 1.5, max: 3, step: 0.5, v: 2.5 }],
    draw({ c }) {
      const g = 1 + 1 / c, xs = Array.from({ length: 121 }, (_, i) => 1 + (i / 120) * 3);
      const pa = V => V ** -g, Ta = V => V ** (-1 / c);
      return {
        x: { label: 'V / V_i', min: 1, max: 4 }, y: { label: 'p / p_i', min: 0, max: 1 },
        series: [['isotherm: pV constant', COL.A, xs.map(V => [V, 1 / V])], ['adiabat: pV^γ constant', COL.B, xs.map(V => [V, pa(V)])]],
        marks: [{ x: 2, y: pa(2), label: `T = ${fmt(Ta(2))} T_i` }],
        say: `c = ${fmt(c, 1)}, γ = ${fmt(g)}. Doubling V reversibly and adiabatically leaves p at ${fmt(pa(2))} p_i (isothermal: 0.50) because the gas pays the work from U and cools to ${fmt(Ta(2))} T_i. Fewer ways to store energy (smaller c) means a bigger γ and a steeper drop.`,
      };
    },
  },
  orders: {
    title: 'Zero, first and second order: [A] against time',
    sliders: [{ n: 'a', label: '[A]₀ (units of the reference [A]₀)', min: 0.25, max: 2, step: 0.25, v: 1.5 }],
    draw({ a }) {
      // Reduced units: k chosen so each law has t1/2 = 1 at [A]0 = 1 (k0 = 1/2, k1 = ln 2, k2 = 1).
      // Zero: [A] = a − t/2, t1/2 = a; first: a e^(−t ln2), t1/2 = 1; second: a/(1 + a t), t1/2 = 1/a.
      const ts = Array.from({ length: 161 }, (_, i) => i * 4 / 160);
      const z = t => Math.max(0, a - t / 2), f = t => a * Math.exp(-Math.LN2 * t), s2 = t => a / (1 + a * t);
      return {
        x: { label: 't (units of the reference half-life)', min: 0, max: 4 }, y: { label: '[A]', min: 0, max: 2 },
        series: [['zero order', COL.A, ts.map(t => [t, z(t)])], ['first order', COL.B, ts.map(t => [t, f(t)])], ['second order', COL.C, ts.map(t => [t, s2(t)])], ['[A]₀/2', COL.ref, [[0, a / 2], [4, a / 2]]]],
        marks: Math.abs(a - 1) < 0.01 ? [{ x: 1, y: a / 2, label: 't½ = 1 for all three' }] : [{ x: a, y: a / 2, label: '0' }, { x: 1, y: a / 2, label: '1st' }, { x: 1 / a, y: a / 2, label: '2nd' }],
        say: `All three have t½ = 1 at the reference [A]₀; here [A]₀ = ${fmt(a)} of it. Zero order: t½ = [A]₀/2k = ${fmt(a)}, it grows with [A]₀. First order: t½ = ln2/k = 1 whatever [A]₀. Second order: t½ = 1/k[A]₀ = ${fmt(1 / a)}, it shrinks as [A]₀ grows. Two half-lives at two starting amounts are enough to tell the order apart.`,
      };
    },
  },
  gibbs: {
    title: 'Gibbs energy against the extent of reaction, A ⇌ B',
    sliders: [{ n: 'g', label: 'Δ_rG° / RT', min: -3, max: 3, step: 0.25, v: -1 }],
    draw({ g }) {
      // 1 mol of ideal gases A and B at p°: G/RT = ξ g + (1 − ξ) ln(1 − ξ) + ξ ln ξ (pure A at ξ = 0 as zero).
      // Its slope is g + ln[ξ/(1 − ξ)] = Δ_rG°/RT + ln Q = Δ_rG/RT, zero where Q = K = e^(−g).
      const G = x => x * g + (x > 0 && x < 1 ? (1 - x) * Math.log(1 - x) + x * Math.log(x) : 0), K = Math.exp(-g), xe = K / (1 + K);
      const xs = Array.from({ length: 201 }, (_, i) => i / 200);
      return {
        x: { label: 'ξ (mol; 0 = all A, 1 = all B)', min: 0, max: 1 }, y: { label: 'G / RT', min: -3.5, max: 3 },
        series: [['G', COL.B, xs.map(x => [x, G(x)])], ['no mixing: pure A to pure B', COL.ref, [[0, 0], [1, g]]]],
        marks: [{ x: xe, y: G(xe), label: `Δ_rG = 0 at ξ = ${fmt(xe)}` }],
        say: `Δ_rG° = ${fmt(g)} RT, so K = e^(−Δ_rG°/RT) = ${fmt(K)}. Left of the minimum the slope Δ_rG is negative and the reaction runs forward; right of it, backward. The minimum, ξ = K/(1 + K) = ${fmt(xe)}, is equilibrium: ${Math.abs(g) < 0.01 ? 'Δ_rG° = 0 puts it halfway.' : g < 0 ? 'Δ_rG° < 0 puts it towards products.' : 'Δ_rG° > 0 puts it towards reactants, but never at pure A: mixing always pays.'} At ξ = 0.5, Q = 1 and the slope is Δ_rG° itself.`,
      };
    },
  },
  carnot: {
    title: 'Carnot cycle on a p–V diagram',
    sliders: [{ n: 'r', label: 'T_c / T_h', min: 0.4, max: 0.95, step: 0.05, v: 0.6 }],
    draw({ r }) {
      // Monatomic ideal gas (c = C_V,m/R = 1.5), nR = 1, T_h = 1, V_A = 1, V_B = 2; reduced p = T/V.
      // Adiabats: V T^c constant, so V_C = V_B (T_h/T_c)^c and V_D = V_A (T_h/T_c)^c.
      const c = 1.5, k = r ** -c, VA = 1, VB = 2, VC = VB * k, VD = VA * k, seg = (a, b, f) => Array.from({ length: 61 }, (_, i) => { const V = a + (i / 60) * (b - a); return [V, f(V)]; });
      const adi = (V0, V) => (V0 / V) ** (1 + 1 / c) / V0;                // p on the adiabat through (V0, p = 1/V0)
      const eta = 1 - r, qh = Math.log(VB / VA);
      return {
        x: { label: 'V / V_A', min: 0, max: 8 }, y: { label: 'p (reduced)', min: 0, max: 1.05 },
        series: [['A→B isotherm at T_h (takes q_h)', COL.B, seg(VA, VB, V => 1 / V)], ['B→C, D→A adiabats (q = 0)', COL.A, seg(VB, VC, V => adi(VB, V))], ['C→D isotherm at T_c (gives up q_c)', COL.C, seg(VC, VD, V => r / V)], ['', COL.A, seg(VD, VA, V => adi(VA, V))]],
        marks: [{ x: VA, y: 1, label: 'A' }, { x: VB, y: 0.5, label: 'B' }, { x: VC, y: r / VC, label: 'C' }, { x: VD, y: r / VD, label: 'D' }],
        say: `T_c = ${fmt(r)} T_h. The enclosed area is the work, (T_h − T_c) nR ln 2 = ${fmt(eta * qh)} in units of nRT_h; q_h = nRT_h ln 2 = ${fmt(qh)}. η = 1 − T_c/T_h = ${fmt(eta)}: the closer the two temperatures, the thinner the loop and the less of q_h becomes work.`,
      };
    },
  },
};

function svg(P, vals) {
  const D = P.draw(vals), iw = W - PAD.l - PAD.r, ih = H - PAD.t - PAD.b;
  const X = x => PAD.l + ((x - D.x.min) / (D.x.max - D.x.min)) * iw, Y = y => PAD.t + ih - ((Math.min(Math.max(y, D.y.min), D.y.max) - D.y.min) / (D.y.max - D.y.min)) * ih;
  const path = pts => pts.filter(([, y]) => Number.isFinite(y)).map(([x, y], j) => `${j ? 'L' : 'M'}${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join('');
  const lines = D.series.map(([name, c], j) => `<path d="${path(D.series[j][2])}" fill="none" stroke="${c}" stroke-width="${c === COL.ref ? 1.2 : 2.4}"${c === COL.ref || name === 'no inhibitor' ? ' stroke-dasharray="5 4"' : ''}/>`).join('');
  const marks = (D.marks || []).filter(m => m.x != null && m.x >= D.x.min && m.x <= D.x.max).map(m => `<circle cx="${X(m.x)}" cy="${Y(m.y)}" r="4.5" fill="var(--act)"/><text x="${X(m.x) + 7}" y="${Y(m.y) - 7}" class="pl-m">${esc(m.label)}</text>`).join('');
  const axes = `<line x1="${PAD.l}" y1="${PAD.t + ih}" x2="${PAD.l + iw}" y2="${PAD.t + ih}" stroke="var(--ink)"/><line x1="${PAD.l}" y1="${PAD.t}" x2="${PAD.l}" y2="${PAD.t + ih}" stroke="var(--ink)"/>
    <text x="${PAD.l + iw / 2}" y="${H - 8}" class="pl-ax" text-anchor="middle">${esc(D.x.label)}</text><text x="12" y="${PAD.t + ih / 2}" class="pl-ax" text-anchor="middle" transform="rotate(-90 12 ${PAD.t + ih / 2})">${esc(D.y.label)}</text>
    <text x="${PAD.l - 6}" y="${PAD.t + ih}" class="pl-t" text-anchor="end">${fmt(D.y.min, 1)}</text><text x="${PAD.l - 6}" y="${PAD.t + 10}" class="pl-t" text-anchor="end">${fmt(D.y.max, 1)}</text>
    <text x="${PAD.l}" y="${PAD.t + ih + 14}" class="pl-t" text-anchor="middle">${fmt(D.x.min, Number.isInteger(D.x.min) ? 0 : 1)}</text><text x="${PAD.l + iw}" y="${PAD.t + ih + 14}" class="pl-t" text-anchor="end">${fmt(D.x.max, Number.isInteger(D.x.max) ? 0 : 1)}</text>`;
  const key = D.series.filter(([n, c]) => c !== COL.ref && n).map(([n, c]) => `<span><i style="background:${c}"></i>${esc(n)}</span>`).join('');
  return { svg: `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(P.title)}">${axes}${lines}${marks}</svg>`, say: D.say, key };
}

const vals = el => Object.fromEntries([...el.querySelectorAll('input[data-pl]')].map(i => [i.dataset.pl, i.dataset.log ? logSlider(+i.value) : +i.value]));
const label = (s, v) => `${esc(s.label)} = <b>${(s.log ? logSlider(v) : v).toFixed(2)}</b>`;

// A plot as markup: the figure, its sliders and a sentence that says what the current setting shows.
export function plotHTML(spec, id) {
  const P = PLOTS[spec.plot];
  if (!P) return '';
  const S = [...P.sliders.filter(s => !(spec.inhib && P.inhib && s.n === 'i')), ...(spec.inhib && P.inhib ? [{ ...P.inhib, v: 1 }] : [])];
  const v0 = Object.fromEntries(S.map(s => [s.n, s.log ? logSlider(s.v) : s.v]));
  const D = svg(P, v0);
  return `<figure class="pl" data-plot="${esc(spec.plot)}" data-id="${esc(id)}"><figcaption class="pl-h">${esc(P.title)} <span class="sm">Claude's plot of the notes' equation; reduced units</span></figcaption>
    <div class="pl-svg">${D.svg}</div><p class="pl-key">${D.key}</p>
    ${S.map(s => `<label class="pl-s"><span>${label(s, s.v)}</span><input type="range" data-pl="${s.n}"${s.log ? ' data-log="1"' : ''} min="${s.min}" max="${s.max}" step="${s.step}" value="${s.v}" style="--p: ${((s.v - s.min) / (s.max - s.min) * 100).toFixed(1)}%"></label>`).join('')}
    <p class="pl-say" aria-live="polite">${esc(D.say)}</p></figure>`;
}
export function plotInput(input) {
  const fig = input.closest('.pl'), P = PLOTS[fig?.dataset.plot];
  if (!P) return;
  const D = svg(P, vals(fig));
  fig.querySelector('.pl-svg').innerHTML = D.svg;
  fig.querySelector('.pl-say').textContent = D.say;
  const s = [...P.sliders, P.inhib].find(x => x && x.n === input.dataset.pl);
  if (s) input.previousElementSibling.innerHTML = label(s, +input.value);
}
export const PLOT_IDS = Object.keys(PLOTS);
