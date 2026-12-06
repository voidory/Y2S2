// Slips: named, plausible mistakes for each number generator, each computed from the same parameters as the answer.
// A wrong number is matched against them, so the app can say which slip it fits, classify the error itself,
// and keep track of which slips are still open. Pure functions, no DOM: tested in app/test/slips.test.mjs.
//
// A slip's `f(p, v)` returns the values it changes: always `ans`, and any step value (see STEPS) it would also change.
// Values it leaves out stay correct. `when(p, v)` limits a slip to parameters where it changes the answer.
// `err` is the error class it implies (model.js ERRORS). `fix` is one line on what to do instead (TeX allowed).
// The slips are Claude-written guesses at common mistakes, not data. Unmatched wrong answers are kept in the log
// with their seed, so `tools/unmatched.mjs` can list them and the list can grow from real errors.

import { generate, parseNum } from './gen.js';

const R = 8.314;
const { log: ln, log10: lg, sqrt, exp, acos, PI } = Math;
const TOL = 0.01;      // a match is within 1%, the same tolerance as the marking
const SEP = 0.03;          // in a clean question, no two slips (or a slip and the answer) are within 3%

// Intermediate values asked for at the guided stage. Each `key` is a value the generator computes.
export const STEPS = {
  firstOrderTime: [{ key: 'ln', label: '$\\ln(\\conc{A}_0/\\conc{A})$' }],
  secondOrderConc: [{ key: 'inv', label: '$1/\\conc{A}$', unit: 'dm<sup>3</sup> mol<sup>−1</sup>' }],
  mmInhibited: [{ key: 'Kapp', label: '$K_\\mathrm{M}^\\mathrm{app}$', unit: 'mmol dm<sup>−3</sup>' }],
  consecutiveTmax: [{ key: 'lnr', label: '$\\ln(k_1/k_2)$' }],
  revAdiabaticWork: [{ key: 'T2', label: '$T_2$', unit: 'K' }],
  kirchhoff: [{ key: 'corr', label: '$\\Delta_\\mathrm{r}C_p^\\circ\\,\\Delta T$', unit: 'kJ mol<sup>−1</sup>' }],
  young: [{ key: 'cos', label: '$\\cos\\theta$' }],
  pressureA2B: [{ key: 'pA', label: '$p_\\mathrm{A}$ at time $t$', unit: 'kPa' }],
  pressurePeroxide: [{ key: 'pA', label: '$p_\\mathrm{A}$ at time $t$', unit: 'kPa' }],
  chainHalogenation: [{ key: 'Br', label: '$\\conc{Br\\rad}$', unit: 'mol dm<sup>−3</sup>' }],
  chainRiceHerzfeld: [{ key: 'CH3', label: '$\\conc{CH_3\\rad}$', unit: 'mol dm<sup>−3</sup>' }],
  carnotWork: [{ key: 'eta', label: '$\\eta$' }],
  carnotIrreversible: [{ key: 'qh', label: '$q_\\mathrm{h}$', unit: 'J' }],
  chargeDipole: [{ key: 'Vj', label: '$V$ for one pair', unit: 'J' }],
  rateBySpecies: [{ key: 'v', label: 'rate of reaction $v$', unit: 'mmol dm<sup>−3</sup> s<sup>−1</sup>' }],
  heatToTemp: [{ key: 'dT', label: '$\\Delta T$', unit: 'K' }],
  cpPolyDeltaU: [{ key: 'dH', label: '$\\Delta H$', unit: 'kJ' }],
  alkaneFormation: [{ key: 'prod', label: '$\\sum \\nu\\,\\Delta_\\mathrm{f}H^\\circ$ of the products', unit: 'kJ mol<sup>−1</sup>' }],
  kFromDeltaG: [{ key: 'x', label: '$\\ln K$' }],
  vantHoffK2: [{ key: 'lnr', label: '$\\ln(K_2/K_1)$' }],
  gibbsQ: [{ key: 'rt', label: '$RT\\ln Q$', unit: 'kJ mol<sup>−1</sup>' }],
  inducedDipole: [{ key: 'alpha', label: '$\\alpha = 4\\pi\\varepsilon_0\\alpha\'$', unit: 'C<sup>2</sup> m<sup>2</sup> J<sup>−1</sup>' }],
  dipoleSum: [{ key: 'sq', label: '$\\mu_\\mathrm{res}^2$', unit: 'D<sup>2</sup>' }],
};

const LOG10 = { id: 'log10', err: 'execution', label: 'Used log<sub>10</sub> instead of ln', fix: 'Integrated rate laws use the natural log, $\\ln$.' };

export const SLIPS = {
  firstOrderTime: [
    { ...LOG10, f: p => ({ ln: lg(100 / p.pct), ans: lg(100 / p.pct) / p.k }) },
    { id: 'fraction-reacted', err: 'execution', label: 'Used the fraction that reacted, not the fraction left', when: p => p.pct !== 50,
      fix: '$\\conc{A}/\\conc{A}_0$ is the fraction <i>left</i>: falling to 20% means $\\conc{A}_0/\\conc{A} = 5$.',
      f: p => { const x = ln(100 / (100 - p.pct)); return { ln: x, ans: x / p.k }; } },
    { id: 'no-log', err: 'recall', label: 'Left out the log',
      fix: 'First order is exponential decay, $\\conc{A} = \\conc{A}_0\\mathrm{e}^{-kt}$, so $t = \\ln(\\conc{A}_0/\\conc{A})/k$.',
      f: p => ({ ln: 100 / p.pct, ans: (100 / p.pct) / p.k }) },
    { id: 'ratio-flipped', err: 'execution', label: 'Concentration ratio upside down',
      fix: 'Put the larger concentration on top: $\\ln(\\conc{A}_0/\\conc{A}) = kt$ is positive.',
      f: (p, v) => ({ ln: -v.ln, ans: -v.ans }) },
  ],
  secondOrderConc: [
    { id: 'first-order-law', err: 'selection', label: 'Used the first-order law',
      fix: 'Second order: $1/\\conc{A} = 1/\\conc{A}_0 + kt$. The exponential belongs to first order.',
      f: p => ({ ans: p.A0 * exp(-p.k * p.t) }) },
    { id: 'not-inverted', err: 'execution', label: 'Gave $1/\\conc{A}$, not $\\conc{A}$',
      fix: 'Invert at the end: $\\conc{A} = 1/(1/\\conc{A}_0 + kt)$.', f: (p, v) => ({ ans: v.inv }) },
    { id: 'two-k', err: 'selection', label: 'Used $2kt$',
      fix: 'With $-\\dd\\conc{A}/\\dd t = k\\conc{A}^2$ the law has $kt$. $2kt$ appears only when the rate is defined per mole of reaction for 2A → P.',
      f: p => { const inv = 1 / p.A0 + 2 * p.k * p.t; return { inv, ans: 1 / inv }; } },
    { id: 'minus-kt', err: 'execution', label: 'Subtracted $kt$', when: p => 1 / p.A0 - p.k * p.t > 0,
      fix: '$1/\\conc{A}$ grows with time: $1/\\conc{A} = 1/\\conc{A}_0 + kt$.',
      f: p => { const inv = 1 / p.A0 - p.k * p.t; return { inv, ans: 1 / inv }; } },
  ],
  orderFromRates: [
    { id: 'logs-flipped', err: 'execution', label: 'Logs the wrong way up', when: p => p.n >= 2,
      fix: '$n = \\ln(v_2/v_1)/\\ln(\\conc{A}_2/\\conc{A}_1)$: the rate ratio goes on top.', f: p => ({ ans: 1 / p.n }) },
    { id: 'rate-ratio', err: 'execution', label: 'Gave the rate ratio, not the order',
      fix: 'The order is the exponent in $v_2/v_1 = (\\conc{A}_2/\\conc{A}_1)^n$: take logs.', f: p => ({ ans: Math.pow(p.f, p.n) }) },
  ],
  mmInhibited: [
    { id: 'no-inhibitor', err: 'recall', label: 'Left out the inhibitor',
      fix: 'A competitive inhibitor raises the apparent $K_\\mathrm{M}$: $K_\\mathrm{M}^\\mathrm{app} = K_\\mathrm{M}(1 + \\conc{I}/K_\\mathrm{I})$.',
      f: p => ({ Kapp: p.Km, ans: p.Vmax * p.S / (p.Km + p.S) }) },
    { id: 'non-competitive', err: 'selection', label: 'Treated it as non-competitive',
      fix: 'A competitive inhibitor competes for the active site, so it scales $K_\\mathrm{M}$ and leaves $V_\\mathrm{max}$ alone.',
      f: p => ({ Kapp: p.Km, ans: p.Vmax / (1 + p.I / p.Ki) * p.S / (p.Km + p.S) }) },
    { id: 'divided', err: 'execution', label: 'Divided $K_\\mathrm{M}$ by $(1 + \\conc{I}/K_\\mathrm{I})$',
      fix: 'The inhibitor makes the substrate look more weakly bound, so $K_\\mathrm{M}^\\mathrm{app} = K_\\mathrm{M}(1 + \\conc{I}/K_\\mathrm{I})$ is larger.',
      f: p => { const Kapp = p.Km / (1 + p.I / p.Ki); return { Kapp, ans: p.Vmax * p.S / (Kapp + p.S) }; } },
    { id: 'ki-over-i', err: 'execution', label: 'Used $K_\\mathrm{I}/\\conc{I}$', when: p => p.I !== p.Ki,
      fix: 'The factor is $1 + \\conc{I}/K_\\mathrm{I}$: more inhibitor, bigger factor.',
      f: p => { const Kapp = p.Km * (1 + p.Ki / p.I); return { Kapp, ans: p.Vmax * p.S / (Kapp + p.S) }; } },
  ],
  consecutiveTmax: [
    { id: 'mismatched', err: 'execution', label: 'Log ratio and difference in different orders',
      fix: 'Keep the same order top and bottom: $t_\\mathrm{max} = \\ln(k_1/k_2)/(k_1 - k_2)$ is always positive.',
      f: (p, v) => ({ lnr: -v.lnr, ans: -v.ans }) },
    { ...LOG10, f: p => ({ lnr: lg(p.k1 / p.k2), ans: lg(p.k1 / p.k2) / (p.k1 - p.k2) }) },
  ],
  revAdiabaticWork: [
    { id: 'gamma-exponent', err: 'recall', label: 'Used $\\gamma$ as the exponent for $T$ and $V$',
      fix: '$TV^{\\gamma-1}$ is constant, so the exponent is $\\gamma - 1 = R/C_{V,\\mathrm{m}} = 2/3$. $\\gamma$ itself goes with $pV^\\gamma$.',
      f: (p, v) => { const T2 = p.T1 * Math.pow(p.V1 / p.V2, 5 / 3); return { T2, ans: p.n * v.Cv * (T2 - p.T1) / 1000 }; } },
    { id: 'isothermal', err: 'selection', label: 'Used the isothermal formula',
      fix: 'Adiabatic means $q = 0$, so $w = \\Delta U = nC_{V,\\mathrm{m}}\\Delta T$, and the temperature rises.',
      f: p => ({ T2: p.T1, ans: p.n * R * p.T1 * ln(p.V1 / p.V2) / 1000 }) },
    { id: 'cp', err: 'recall', label: 'Used $C_{p,\\mathrm{m}}$',
      fix: '$\\Delta U = nC_{V,\\mathrm{m}}\\Delta T$ for any perfect-gas change; monatomic $C_{V,\\mathrm{m}} = \\tfrac{3}{2}R$.',
      f: (p, v) => ({ ans: p.n * 2.5 * R * (v.T2 - p.T1) / 1000 }) },
    { id: 'ratio-flipped', err: 'execution', label: 'Volume ratio upside down',
      fix: 'Compression heats the gas: $T_2 = T_1(V_1/V_2)^{2/3}$ is above $T_1$.',
      f: (p, v) => { const T2 = p.T1 * Math.pow(p.V2 / p.V1, 2 / 3); return { T2, ans: p.n * v.Cv * (T2 - p.T1) / 1000 }; } },
  ],
  isothermalEntropy: [
    { ...LOG10, fix: '$\\Delta S = nR\\ln(V_2/V_1)$ uses the natural log.', f: p => ({ ans: p.n * R * lg(p.f) }) },
    { id: 'no-n', err: 'execution', label: 'Left out $n$', when: p => p.n !== 1,
      fix: '$\\Delta S = nR\\ln(V_2/V_1)$ is for $n$ moles.', f: p => ({ ans: R * ln(p.f) }) },
  ],
  kirchhoff: [
    { id: 'j-plus-kj', err: 'execution', label: 'Added J to kJ',
      fix: '$\\Delta_\\mathrm{r}C_p^\\circ$ is in J K<sup>−1</sup> mol<sup>−1</sup>: divide by 1000 before adding it to kJ.',
      f: (p, v) => ({ corr: p.dCp * v.dT, ans: p.dH + p.dCp * v.dT }) },
    { id: 't-not-dt', err: 'execution', label: 'Used $T_2$ instead of $\\Delta T$',
      fix: 'Kirchhoff needs the temperature change, $T_2 - 298.15\\un{K}$.',
      f: p => ({ corr: p.dCp * p.T2 / 1000, ans: p.dH + p.dCp * p.T2 / 1000 }) },
    { id: 'subtracted', err: 'execution', label: 'Subtracted the correction',
      fix: '$\\Delta_\\mathrm{r}H^\\circ(T_2) = \\Delta_\\mathrm{r}H^\\circ(T_1) + \\Delta_\\mathrm{r}C_p^\\circ(T_2 - T_1)$: add it, with its own sign.',
      f: (p, v) => ({ ans: p.dH - v.corr }) },
  ],
  young: [
    { id: 'swapped', err: 'execution', label: 'Swapped $\\gamma_\\mathrm{SV}$ and $\\gamma_\\mathrm{SL}$', when: (p, v) => Math.abs(v.cos) > 0.05,
      fix: '$\\cos\\theta = (\\gamma_\\mathrm{SV} - \\gamma_\\mathrm{SL})/\\gamma_\\mathrm{LV}$: a solid that likes the liquid (small $\\gamma_\\mathrm{SL}$) gives a small angle.',
      f: (p, v) => ({ cos: -v.cos, ans: 180 - v.ans }) },
    { id: 'radians', err: 'execution', label: 'Calculator in radians',
      fix: 'Switch to degrees, or multiply by $180/\\pi$.', f: (p, v) => ({ ans: acos(v.cos) }) },
    { id: 'gave-cos', err: 'execution', label: 'Gave $\\cos\\theta$, not $\\theta$',
      fix: 'Finish with $\\theta = \\cos^{-1}(\\ldots)$.', f: (p, v) => ({ ans: v.cos }) },
  ],
  pressureA2B: [
    { id: 'total-as-pa', err: 'selection', label: 'Used the total pressure as $p_\\mathrm{A}$',
      fix: '$p_\\mathrm{A}$ is what is left of A: $p_\\mathrm{A} = 2p_0 - p_\\mathrm{total}$.',
      f: (p, v) => ({ pA: v.pt, ans: ln(p.p0 / v.pt) / p.t }) },
    { id: 'total-over-p0', err: 'selection', label: 'Used $p_\\mathrm{total}/p_0$ as the ratio',
      fix: 'The integrated law needs $p_\\mathrm{A}$: get it from the stoichiometry first.',
      f: (p, v) => ({ ans: ln(v.pt / p.p0) / p.t }) },
    { id: 'two-per-a', err: 'execution', label: 'Counted two molecules gained per A',
      fix: 'One A becomes two B: a net gain of one molecule per A reacted, so $p_\\mathrm{total} = p_0 + (p_0 - p_\\mathrm{A})$.',
      f: p => { const pA = p.p0 - p.dp / 2; return { pA, ans: ln(p.p0 / pA) / p.t }; } },
    { ...LOG10, f: (p, v) => ({ ans: lg(p.p0 / v.pA) / p.t }) },
  ],
  pressurePeroxide: [
    { id: 'gave-pa', err: 'selection', label: 'Gave $p_\\mathrm{A}$, not the total',
      fix: 'Add the products: three gas molecules per peroxide, so $p_\\mathrm{total} = 3p_0 - 2p_\\mathrm{A}$.', f: (p, v) => ({ ans: v.pA }) },
    { id: 'two-products', err: 'execution', label: 'Counted two product molecules, not three',
      fix: '2 acetone + 1 ethane: three molecules from one, so $p_\\mathrm{total} = 3p_0 - 2p_\\mathrm{A}$.', f: (p, v) => ({ ans: 2 * p.p0 - v.pA }) },
    { id: 'base-10', err: 'execution', label: 'Used $10^{-kt}$ instead of $\\mathrm{e}^{-kt}$',
      fix: '$p_\\mathrm{A} = p_0\\,\\mathrm{e}^{-kt}$.',
      f: p => { const pA = p.p0 * Math.pow(10, -p.k * p.t); return { pA, ans: 3 * p.p0 - 2 * pA }; } },
  ],
  chainHalogenation: [
    { id: 'no-root', err: 'execution', label: 'Forgot the square root',
      fix: 'Initiation = termination gives $\\conc{Br\\rad}^2 = k_1\\conc{Br_2}/k_4$; take the root.',
      f: p => { const Br = p.k1 * p.Br2 / p.k4; return { Br, ans: p.k2 * Br * p.RH }; } },
    { id: 'stray-two', err: 'execution', label: 'Put a 2 on termination only',
      fix: 'Both sides carry a 2 here, $2k_1\\conc{Br_2} = 2k_4\\conc{Br\\rad}^2$, and they cancel.',
      f: p => { const Br = sqrt(p.k1 * p.Br2 / (2 * p.k4)); return { Br, ans: p.k2 * Br * p.RH }; } },
    { id: 'no-rh', err: 'execution', label: 'Left out $\\conc{RH}$',
      fix: 'Rate $= k_2\\conc{Br\\rad}\\conc{RH}$.', f: (p, v) => ({ ans: p.k2 * v.Br }) },
  ],
  chainRiceHerzfeld: [
    { id: 'missed-two', err: 'execution', label: 'Missed the factor 2',
      fix: 'Initiation makes one CH<sub>3</sub>• but termination removes two: $k_1\\conc{CH_3CHO} = 2k_4\\conc{CH_3\\rad}^2$.',
      f: p => { const CH3 = sqrt(p.k1 * p.A / p.k4); return { CH3, ans: p.k2 * CH3 * p.A }; } },
    { id: 'no-root', err: 'execution', label: 'Forgot the square root',
      fix: 'Solve $k_1\\conc{CH_3CHO} = 2k_4\\conc{CH_3\\rad}^2$ for $\\conc{CH_3\\rad}$: a square root.',
      f: p => { const CH3 = p.k1 * p.A / (2 * p.k4); return { CH3, ans: p.k2 * CH3 * p.A }; } },
    { id: 'half-order', err: 'execution', label: 'Stopped at order 1/2',
      fix: 'Rate $= k_2\\conc{CH_3\\rad}\\conc{CH_3CHO}$: the second $\\conc{CH_3CHO}$ makes the order 3/2.', f: (p, v) => ({ ans: p.k2 * v.CH3 }) },
  ],
  carnotWork: [
    { id: 'heat-rejected', err: 'selection', label: 'Worked out the heat rejected',
      fix: '$\\eta = 1 - T_\\mathrm{c}/T_\\mathrm{h}$; $T_\\mathrm{c}/T_\\mathrm{h}$ is the fraction thrown away.',
      f: p => ({ eta: p.Tc / p.Th, ans: p.qh * p.Tc / p.Th }) },
    { id: 'gave-eta', err: 'execution', label: 'Gave $\\eta$, not the work',
      fix: 'Work $= \\eta q_\\mathrm{h}$.', f: (p, v) => ({ ans: v.eta }) },
    { id: 'temps-flipped', err: 'execution', label: 'Temperatures upside down',
      fix: '$\\eta = 1 - T_\\mathrm{c}/T_\\mathrm{h}$ lies between 0 and 1.',
      f: p => ({ eta: 1 - p.Th / p.Tc, ans: (1 - p.Th / p.Tc) * p.qh }) },
  ],
  carnotIrreversible: [
    { id: 'reversible', err: 'selection', label: 'Gave the reversible Carnot efficiency',
      fix: 'Step 1 is irreversible: $q_\\mathrm{h} = p_\\mathrm{B}(V_\\mathrm{B} - V_\\mathrm{A})$, less than $nRT_\\mathrm{h}\\ln(V_\\mathrm{B}/V_\\mathrm{A})$, so $\\eta$ is lower.',
      f: (p, v) => ({ qh: v.wc * p.Th / p.Tc, ans: v.etaRev }) },
    { id: 'initial-pressure', err: 'execution', label: 'Used the initial pressure as $p_\\mathrm{ex}$',
      fix: '$p_\\mathrm{ex}$ equals the final pressure, $p_\\mathrm{B} = nRT_\\mathrm{h}/V_\\mathrm{B}$.',
      f: (p, v) => { const qh = p.n * R * p.Th * (p.rho - 1); return { qh, ans: 1 - v.wc / qh }; } },
    { id: 'gave-rejected', err: 'execution', label: 'Gave the fraction rejected, $q_\\mathrm{c}/q_\\mathrm{h}$',
      fix: '$\\eta = w_\\mathrm{net}/q_\\mathrm{h} = 1 - |q_\\mathrm{c}|/q_\\mathrm{h}$.', f: (p, v) => ({ ans: v.wc / v.qh }) },
  ],
  ottoEfficiency: [
    { id: 'gamma', err: 'recall', label: 'Used $\\gamma$ instead of $\\gamma - 1$',
      fix: 'On an adiabat $TV^{\\gamma-1}$ is constant, so $\\eta = 1 - r^{1-\\gamma}$.', f: p => ({ ans: 1 - Math.pow(p.r, -1.4) }) },
    { id: 'gave-ratio', err: 'execution', label: 'Gave $r^{1-\\gamma}$, not $1 - r^{1-\\gamma}$',
      fix: '$r^{1-\\gamma}$ is the fraction of heat rejected.', f: p => ({ ans: Math.pow(p.r, -0.4) }) },
  ],
  chargeDipole: [
    { id: 'no-avogadro', err: 'execution', label: 'Per pair, not per mole',
      fix: 'Multiply the energy of one pair by $N_\\mathrm{A}$.', f: (p, v) => ({ ans: v.Vj / 1000 }) },
    { id: 'one-over-r', err: 'recall', label: 'Used $1/r$ instead of $1/r^2$',
      fix: 'A charge–dipole interaction falls as $1/r^2$: the dipole\'s two charges nearly cancel.',
      f: (p, v) => { const Vj = v.Vj * p.r * 1e-9; return { Vj, ans: Vj * 6.02214076e23 / 1000 }; } },
    { id: 'nm', err: 'execution', label: 'Left $r$ in nm',
      fix: 'Convert to SI first: $1\\un{nm} = 10^{-9}\\un{m}$, and $r$ is squared.', f: (p, v) => ({ Vj: v.Vj * 1e-18, ans: v.ans * 1e-18 }) },
    { id: 'debye', err: 'execution', label: 'Left $\\mu$ in debye',
      fix: '$1\\un{D} = 3.336 \\times 10^{-30}\\un{C\\,m}$.', f: (p, v) => ({ Vj: v.Vj / 3.33564e-30, ans: v.ans / 3.33564e-30 }) },
    { id: 'no-z', err: 'execution', label: 'Left out the charge number', when: p => p.z > 1,
      fix: '$q = ze$.', f: (p, v) => ({ Vj: v.Vj / p.z, ans: v.ans / p.z }) },
    { id: 'no-4pi', err: 'recall', label: 'Left out $4\\pi$',
      fix: 'In SI units Coulomb\'s law has $1/4\\pi\\varepsilon_0$.', f: (p, v) => ({ Vj: v.Vj * 4 * PI, ans: v.ans * 4 * PI }) },
  ],
  powerLaw: [
    { id: 'gave-ratio', err: 'execution', label: 'Gave the energy ratio, not the exponent',
      fix: 'Take logs: $n = \\ln(V_1/V_2)/\\ln(r_2/r_1)$.', f: p => ({ ans: Math.pow(p.f, p.n) }) },
  ],
  rateBySpecies: [
    { id: 'no-stoich', err: 'recall', label: 'Gave the rate of B unchanged',
      fix: 'Each species\' rate is its coefficient times the rate of reaction: $\\frac{1}{d}\\frac{\\dd\\conc{D}}{\\dd t} = -\\frac{1}{b}\\frac{\\dd\\conc{B}}{\\dd t}$.',
      f: p => ({ ans: p.rB }) },
    { id: 'ratio-flipped', err: 'execution', label: 'Coefficient ratio upside down',
      fix: 'D forms $d/b$ times as fast as B is used up.', f: p => ({ v: p.rB / p.d, ans: p.rB * p.b / p.d }) },
    { id: 'gave-v', err: 'selection', label: 'Gave the rate of reaction, not the rate of formation of D',
      fix: 'The rate of reaction $v$ is per unit coefficient; D forms at $d\\,v$.', f: (p, v) => ({ ans: v.v }) },
    { id: 'used-a', err: 'execution', label: 'Divided by the coefficient of A, not B',
      fix: 'Divide the rate you are given by its own species\' coefficient.', f: p => ({ v: p.rB / p.a, ans: p.rB * p.d / p.a }) },
  ],
  heatToTemp: [
    { id: 'gave-dT', err: 'selection', label: 'Gave the rise, not the final temperature',
      fix: '$q = mc\\Delta T$ gives the rise; add it to the starting temperature.', f: (p, v) => ({ ans: v.dT }) },
    { id: 'kj', err: 'execution', label: 'Left $q$ in kJ',
      fix: '$c$ is in J g<sup>−1</sup> K<sup>−1</sup>, so $q$ goes in J.', f: p => { const dT = p.q / (p.m * p.c); return { dT, ans: p.Ti + dT }; } },
    { id: 'no-mass', err: 'recall', label: 'Left out the mass',
      fix: '$c$ is per gram: $q = mc\\Delta T$.', f: p => { const dT = p.q * 1000 / p.c; return { dT, ans: p.Ti + dT }; } },
  ],
  cpPolyDeltaU: [
    { id: 'gave-dH', err: 'selection', label: 'Gave $\\Delta H$, not $\\Delta U$',
      fix: 'At constant volume the heat is $\\Delta U = \\int nC_{V,\\mathrm{m}}\\,\\dd T$, and $C_{V,\\mathrm{m}} = C_{p,\\mathrm{m}} - R$.', f: (p, v) => ({ ans: v.dH }) },
    { id: 'plus-r', err: 'recall', label: 'Used $C_V = C_p + R$',
      fix: '$C_p \\gt C_V$: at constant pressure some heat goes into work, so $C_{p,\\mathrm{m}} - C_{V,\\mathrm{m}} = R$.', f: (p, v) => ({ ans: v.dH + p.n * R * p.dT / 1000 }) },
    { id: 'cp-at-t1', err: 'execution', label: 'Took $C_p$ at the starting temperature as constant',
      fix: '$C_p$ changes with $T$: integrate $a + bT$ from $T_1$ to $T_2$.',
      f: p => { const dH = p.n * (p.a + p.b * p.T1) * p.dT / 1000; return { dH, ans: dH - p.n * R * p.dT / 1000 }; } },
    { id: 'no-half', err: 'execution', label: 'Left out the ½ in $\\int bT\\,\\dd T$',
      fix: '$\\int_{T_1}^{T_2} bT\\,\\dd T = \\tfrac{b}{2}(T_2^2 - T_1^2)$.',
      f: (p, v) => { const dH = p.n * (p.a * p.dT + p.b * (v.T2 ** 2 - p.T1 ** 2)) / 1000; return { dH, ans: dH - p.n * R * p.dT / 1000 }; } },
  ],
  alkaneFormation: [
    { id: 'water-n', err: 'execution', label: 'Balanced with $n$ waters, not $n + 1$',
      fix: 'C$_n$H$_{2n+2}$ has $2n + 2$ hydrogens, so it gives $n + 1$ waters.',
      f: (p, v) => { const prod = v.prod + 285.83; return { prod, ans: prod - v.dcH }; } },
    { id: 'water-2n2', err: 'execution', label: 'Counted hydrogen atoms, not waters',
      fix: 'Each H$_2$O takes two hydrogens: $n + 1$ waters.',
      f: (p, v) => { const prod = p.n * -393.51 + (2 * p.n + 2) * -285.83; return { prod, ans: prod - v.dcH }; } },
    { id: 'no-coeffs', err: 'execution', label: 'Left out the coefficients', when: p => p.n > 1,
      fix: 'Weight each $\\Delta_\\mathrm{f}H^\\circ$ by its coefficient in the balanced equation.',
      f: (p, v) => { const prod = -393.51 - 285.83; return { prod, ans: prod - v.dcH }; } },
  ],
  kFromDeltaG: [
    { id: 'no-minus', err: 'recall', label: 'Dropped the minus sign',
      fix: '$\\Delta_\\mathrm{r}G^\\circ = -RT\\ln K$: a negative $\\Delta_\\mathrm{r}G^\\circ$ gives $K \\gt 1$.', f: (p, v) => ({ x: -v.x, ans: Math.exp(-v.x) }) },
    { id: 'kj', err: 'execution', label: 'Left $\\Delta_\\mathrm{r}G^\\circ$ in kJ',
      fix: '$R$ is in J K<sup>−1</sup> mol<sup>−1</sup>, so $\\Delta_\\mathrm{r}G^\\circ$ goes in J mol<sup>−1</sup>.', f: (p, v) => ({ x: v.x / 1000, ans: Math.exp(v.x / 1000) }) },
    { id: 'celsius', err: 'execution', label: 'Used the temperature in °C',
      fix: '$T$ in kelvin: add 273.15.', f: p => { const x = -p.dG * 1000 / (R * p.tc); return { x, ans: exp(x) }; } },
    { id: 'log10', err: 'execution', label: 'Took $10^x$ instead of $\\mathrm{e}^x$',
      fix: 'The relation uses the natural log: $K = \\mathrm{e}^{-\\Delta_\\mathrm{r}G^\\circ/RT}$.', f: (p, v) => ({ ans: Math.pow(10, v.x) }) },
  ],
  vantHoffK2: [
    { id: 'reversed', err: 'recall', label: 'Sign of the van\'t Hoff term reversed',
      fix: '$\\ln\\frac{K_2}{K_1} = -\\frac{\\Delta_\\mathrm{r}H^\\circ}{R}\\left(\\frac{1}{T_2} - \\frac{1}{T_1}\\right)$: an endothermic reaction\'s $K$ rises with $T$.',
      f: (p, v) => ({ lnr: -v.lnr, ans: p.K1 * exp(-v.lnr) }) },
    { id: 'kj', err: 'execution', label: 'Left $\\Delta_\\mathrm{r}H^\\circ$ in kJ',
      fix: '$R$ is in J, so $\\Delta_\\mathrm{r}H^\\circ$ goes in J mol<sup>−1</sup>.', f: (p, v) => ({ lnr: v.lnr / 1000, ans: p.K1 * exp(v.lnr / 1000) }) },
    { id: 'gave-ratio', err: 'execution', label: 'Gave $K_2/K_1$, not $K_2$',
      fix: 'Multiply the ratio by $K_1$.', when: p => p.K1 !== 1, f: (p, v) => ({ ans: exp(v.lnr) }) },
    { id: 'log10', err: 'execution', label: 'Took $10^x$ instead of $\\mathrm{e}^x$',
      fix: 'The van\'t Hoff equation is in natural logs.', f: (p, v) => ({ ans: p.K1 * Math.pow(10, v.lnr) }) },
  ],
  gibbsQ: [
    { id: 'q-flipped', err: 'recall', label: 'Subtracted $RT\\ln Q$',
      fix: '$\\Delta_\\mathrm{r}G = \\Delta_\\mathrm{r}G^\\circ + RT\\ln Q$: more products (larger $Q$) makes $\\Delta_\\mathrm{r}G$ less negative.',
      f: (p, v) => ({ rt: -v.rt, ans: p.dG0 - v.rt }) },
    { id: 'j-kj', err: 'execution', label: 'Added $RT\\ln Q$ in J to $\\Delta_\\mathrm{r}G^\\circ$ in kJ',
      fix: 'Put both terms in the same unit before adding.', f: (p, v) => ({ rt: v.rt * 1000, ans: p.dG0 + v.rt * 1000 }) },
    { id: 'log10', err: 'execution', label: 'Used log<sub>10</sub> instead of ln',
      fix: 'The relation uses the natural log.', f: (p, v) => { const rt = v.rt / Math.LN10; return { rt, ans: p.dG0 + rt }; } },
  ],
  inducedDipole: [
    { id: 'no-4pi-eps0', err: 'recall', label: 'Used $\\alpha\'$ as if it were $\\alpha$',
      fix: '$\\mu^* = \\alpha E$ with $\\alpha = 4\\pi\\varepsilon_0\\alpha\'$; $\\alpha\'$ is a volume.',
      f: p => { const alpha = p.ap * 1e-30, muSI = alpha * p.E * 1e7; return { alpha, muSI, ans: muSI / 3.33564e-30 * 1000 }; } },
    { id: 'no-4pi', err: 'recall', label: 'Left out $4\\pi$',
      fix: '$\\alpha = 4\\pi\\varepsilon_0\\alpha\'$.',
      f: p => { const alpha = 8.8541878128e-12 * p.ap * 1e-30, muSI = alpha * p.E * 1e7; return { alpha, muSI, ans: muSI / 3.33564e-30 * 1000 }; } },
    { id: 'debye-flipped', err: 'execution', label: 'Multiplied by the debye instead of dividing',
      fix: '$1\\un{D} = 3.336 \\times 10^{-30}\\un{C\\,m}$, so divide C m by it to get D.', f: (p, v) => ({ ans: v.muSI * 3.33564e-30 * 1000 }) },
  ],
  dipoleSum: [
    { id: 'minus-cos', err: 'recall', label: 'Used $-2\\mu_1\\mu_2\\cos\\theta$',
      fix: '$\\theta$ is the angle between the two dipoles, so $\\mu_\\mathrm{res}^2 = \\mu_1^2 + \\mu_2^2 + 2\\mu_1\\mu_2\\cos\\theta$.',
      f: (p, v) => { const sq = p.mu1 ** 2 + p.mu2 ** 2 - 2 * p.mu1 * p.mu2 * v.cos; return { sq, ans: sqrt(sq) }; } },
    { id: 'scalar-sum', err: 'recall', label: 'Added the magnitudes',
      fix: 'Dipoles are vectors: add them with the angle between them.', f: p => ({ ans: p.mu1 + p.mu2 }) },
    { id: 'no-root', err: 'execution', label: 'Gave $\\mu_\\mathrm{res}^2$',
      fix: 'Take the square root.', f: (p, v) => ({ ans: v.sq }) },
    { id: 'radians', err: 'execution', label: 'Calculator in radians',
      fix: 'Set the calculator to degrees: $\\cos 60^\\circ = 0.5$.',
      f: p => { const sq = p.mu1 ** 2 + p.mu2 ** 2 + 2 * p.mu1 * p.mu2 * Math.cos(p.th); return { sq, ans: sqrt(Math.abs(sq)) }; } },
  ],
};

// Slips that fit any generator. They are tried only when no generator-specific slip fits.
export const GENERIC = [
  { id: 'sign', err: 'execution', label: 'Sign flipped', fix: 'Recheck which way round the subtraction or ratio goes, and the sign convention.', f: (p, v) => ({ ans: -v.ans }) },
  { id: 'x1000', err: 'execution', label: 'Out by a factor of 1000', fix: 'A unit conversion: J and kJ, dm<sup>3</sup> and m<sup>3</sup>, mmol and mol.', f: (p, v) => ({ ans: v.ans * 1000 }) },
  { id: 'div1000', err: 'execution', label: 'Out by a factor of 1000', fix: 'A unit conversion: J and kJ, dm<sup>3</sup> and m<sup>3</sup>, mmol and mol.', f: (p, v) => ({ ans: v.ans / 1000 }) },
];
const NEAR = { id: 'near', err: 'execution', label: 'Close, but outside 1%', fix: 'Usually an intermediate rounded too early, or a constant cut short. Keep full precision until the last step.' };

export const slipKey = (gen, id) => (GENERIC.some(s => s.id === id) || id === 'near' ? `any.${id}` : `${gen}.${id}`);
export function slipInfo(key) {
  const [gen, id] = String(key).split('.');
  if (gen === 'any') return id === 'near' ? NEAR : GENERIC.find(s => s.id === id) || null;
  return (SLIPS[gen] || []).find(s => s.id === id) || null;
}

const close = (x, y, tol = TOL) => Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) <= tol * Math.max(Math.abs(y), 1e-300);

// Every slip's predicted values for one question. Generic slips also combine with specific ones (e.g. a slip and J vs kJ).
export function candidates(genName, values, params = values) {
  const out = [];
  const add = (slips, kind) => {
    for (const s of slips) {
      if (s.when && !s.when(params, values)) continue;
      const vals = { ...values, ...s.f(params, values) };
      if (Number.isFinite(vals.ans)) out.push({ key: slipKey(genName, s.id), slip: s, vals, kind });
    }
  };
  add(SLIPS[genName] || [], 'specific');
  add(GENERIC, 'generic');
  for (const a of out.filter(c => c.kind === 'specific')) {
    for (const g of GENERIC) {
      const vals = { ...a.vals, ...g.f(params, a.vals) };
      if (Number.isFinite(vals.ans)) out.push({ key: a.key, also: slipKey(genName, g.id), slip: a.slip, extra: g, vals, kind: 'combo' });
    }
  }
  return out;
}

// A question is clean when every specific slip changes the answer and no two single slips give the same number.
export function isClean(genName, values) {
  const singles = candidates(genName, values).filter(c => c.kind !== 'combo');
  for (const c of singles) if (c.kind === 'specific' && close(c.vals.ans, values.ans, SEP)) return false;
  const seen = singles.filter(c => !close(c.vals.ans, values.ans, SEP));
  // A generic slip that coincides with a specific one is fine: the specific one is reported first.
  const clash = (a, b) => close(a.vals.ans, b.vals.ans, SEP) && a.kind === b.kind;
  for (let i = 0; i < seen.length; i++) for (let j = i + 1; j < seen.length; j++) if (clash(seen[i], seen[j])) return false;
  return true;
}

// Pick a seed whose question is clean, so a wrong answer can be traced to one slip. Falls back to the first seed.
export function cleanSeed(genName, nextSeed, tries = 40) {
  const first = nextSeed();
  if (!SLIPS[genName]) return first;
  for (let i = 0, s = first; i < tries; i++, s = nextSeed()) if (isClean(genName, generate(genName, s).values)) return s;
  return first;
}

// Steps: how each entered intermediate compares with the right value.
function markSteps(genName, values, entered = {}) {
  return (STEPS[genName] || []).filter(st => String(entered[st.key] ?? '').trim()).map(st => {
    const x = parseNum(entered[st.key]);
    return { ...st, input: entered[st.key], x, want: values[st.key], ok: close(x, values[st.key]) };
  });
}

// Which slips fit a wrong answer, using any steps entered as extra evidence.
// Returns { matches: [{ key, also, slip, extra, byStep }], steps, where } where `where` says whether the steps put the slip
// before or after the first step ('before' | 'after' | null).
export function diagnose(genName, values, input, entered = {}, params = values) {
  const x = parseNum(input);
  const steps = markSteps(genName, values, entered);
  const where = !steps.length ? null : steps.every(s => s.ok) ? 'after' : 'before';
  if (x == null || close(x, values.ans)) return { matches: [], steps, where };
  const all = candidates(genName, values, params);
  // A step entered correctly rules out every slip that would have changed it.
  const fitsSteps = c => steps.every(s => !(s.ok && !close(c.vals[s.key], values[s.key])));
  const byStep = c => steps.some(s => !s.ok && close(s.x, c.vals[s.key]) && !close(c.vals[s.key], values[s.key]));
  for (const kind of ['specific', 'generic', 'combo']) {
    const hit = all.filter(c => c.kind === kind && close(x, c.vals.ans) && fitsSteps(c));
    const uniq = [...new Map(hit.map(c => [c.key + (c.also || ''), c])).values()];
    if (uniq.length) return { matches: uniq.map(c => ({ key: c.key, also: c.also || null, slip: c.slip, extra: c.extra || null, byStep: byStep(c) })), steps, where };
  }
  if (close(x, values.ans, 0.05)) return { matches: [{ key: 'any.near', also: null, slip: NEAR, extra: null, byStep: false }], steps, where };
  return { matches: [], steps, where };
}

// Open slips. A slip opens when an attempt is put down to it and closes after two right answers in a row on items
// from the same generator at the independent or timed stage. `repeat` = it happened again while still open.
// `itemGen` maps item id -> generator name.
export function slipState(attempts, itemGen) {
  const st = {};
  const sorted = [...attempts].filter(a => a.kind !== 'triage' && itemGen[a.item]).sort((x, y) => x.t - y.t);
  for (const a of sorted) {
    const gen = itemGen[a.item];
    if (a.slip) {
      for (const key of [a.slip, a.slip2].filter(Boolean)) {
        const s = (st[key] ??= { key, n: 0, open: false, repeat: false, clear: 0, last: 0, gen: key.startsWith('any.') ? null : gen, chunks: new Set() });
        if (s.open) s.repeat = true;
        s.n += 1; s.open = true; s.clear = 0; s.last = a.t; s.chunks.add(a.chunk);
      }
    } else if (a.score >= 1 && (a.stage ?? 2) >= 2) {
      for (const s of Object.values(st)) {
        if (!s.open || (s.gen && s.gen !== gen)) continue;
        if (++s.clear >= 2) { s.open = false; s.repeat = false; }
      }
    }
  }
  return st;
}

// Generators with an open slip: the scheduler favours their chunks and items.
export function openGens(attempts, itemGen) {
  return new Set(Object.values(slipState(attempts, itemGen)).filter(s => s.open && s.gen).map(s => s.gen));
}

