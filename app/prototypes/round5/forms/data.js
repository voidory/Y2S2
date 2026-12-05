/* Forms (round 5): CM2041 equation families as condition trees, triage stems, and subgoal-labelled derivations.
   Content rules (CLAUDE.md): sheet names are quoted from the printed thermo appendix (Formula.pdf, Sources branch);
   kinetics has no appendix (lecturer's note in "25S2 CM2041 Chapter 3 Appendix.pdf"). Triage stems are Claude-written.
   Slip lines are the named slips in app/src/slips.js (Claude's guesses, grown from real errors later).
   TeX: \conc{X} = [X], \dd = d, \rad = radical dot. */
window.FORMS = (function () {
  const T = String.raw;
  const SHEET_ALL = 'Thermo formula sheet: printed with CA1 and the final (every thermo compute row in the audit is marked "appendix").';
  const NO_SHEET = 'No sheet: the lecturer\'s note says there is no appendix for Chapters 1, 2 or 4, so kinetics forms are recalled.';

  const families = [
    {
      id: 'first', chunk: 'T1', word: 'first law', marks: 88 + 60 + 20, chunks: 'T1 first-law bookkeeping · rev. adiabatic · irrev. adiabatic',
      given: SHEET_ALL, recall: false,
      parent: [T`\Delta U = q + w`, T`w = -\int p_\mathrm{ex}\,\dd V`, T`\Delta U = nC_{V,\mathrm{m}}\,\Delta T \ \ \text{(perfect gas, any change)}`],
      parentNote: 'The first two lines are printed. The third follows from the printed C<sub>V</sub> with (∂U/∂V)<sub>T</sub> = 0 for a perfect gas.',
      sentence: [
        { t: 'A perfect gas changes state ' },
        { g: 'path', opts: [['rev', 'reversibly'], ['irr', 'against a constant external pressure']] },
        { t: ', ' },
        { g: 'proc', opts: [['iso', 'isothermally'], ['adi', 'adiabatically'], ['p', 'at constant pressure'], ['V', 'at constant volume']] },
        { t: '.' },
      ],
      forms: [
        { id: 'iso-rev', name: 'Reversible isothermal', when: { path: 'rev', proc: 'iso' }, cond: 'T constant, p<sub>ex</sub> = p throughout',
          eq: [T`\Delta U = 0`, T`w = -nRT\ln\frac{V_f}{V_i}`, T`q = -w`],
          from: [T`\Delta T = 0 \Rightarrow \Delta U = 0`, T`p_\mathrm{ex} = p = nRT/V \Rightarrow w = -nRT\ln(V_f/V_i)`],
          sheet: 'Isothermal Reversible Expansion Work for ideal gas' },
        { id: 'iso-irr', name: 'Isothermal, constant external pressure', when: { path: 'irr', proc: 'iso' }, cond: 'T constant, p<sub>ex</sub> fixed and ≠ p',
          eq: [T`\Delta U = 0`, T`w = -p_\mathrm{ex}(V_f - V_i)`, T`q = -w`],
          from: [T`\Delta U = 0`, T`p_\mathrm{ex}\ \text{constant: take it out of the integral}`],
          sheet: 'Work (w = −∫p<sub>ex</sub> dV, with p<sub>ex</sub> constant)' },
        { id: 'adi-rev', name: 'Reversible adiabatic', when: { path: 'rev', proc: 'adi' }, cond: 'q = 0, p<sub>ex</sub> = p throughout',
          eq: [T`q = 0,\quad w = \Delta U = nC_{V,\mathrm{m}}(T_f - T_i)`, T`T_f = T_i\left(\frac{V_i}{V_f}\right)^{1/c},\ \ c = C_{V,\mathrm{m}}/R`, T`pV^\gamma = \text{const}`],
          from: [T`q = 0 \Rightarrow w = \Delta U`, T`\text{reversible: } nC_{V,\mathrm{m}}\dd T = -\frac{nRT}{V}\dd V \Rightarrow VT^c = \text{const}`],
          sheet: 'Adiabatic Process',
          slips: ['Used γ as the exponent for T and V', 'Used the isothermal formula'] },
        { id: 'adi-irr', name: 'Adiabatic, constant external pressure', when: { path: 'irr', proc: 'adi' }, cond: 'q = 0, p<sub>ex</sub> fixed',
          eq: [T`q = 0`, T`nC_{V,\mathrm{m}}(T_f - T_i) = -p_\mathrm{ex}(V_f - V_i)`, T`V_f = nRT_f/p_f \ \text{, then solve for } T_f`],
          from: [T`\Delta U = w \ \text{(q = 0)}`, T`\text{set } nC_{V,\mathrm{m}}\Delta T \text{ equal to the Work line}`],
          sheet: null, sheetNote: 'Not one line on the sheet: set two printed lines equal. The printed adiabatic relations are for reversible changes only.' },
        { id: 'isobaric', name: 'Constant pressure', when: { proc: 'p' }, cond: 'p<sub>ex</sub> = p, fixed',
          eq: [T`w = -p\,\Delta V = -nR\,\Delta T`, T`q = \Delta H = nC_{p,\mathrm{m}}\Delta T`, T`\Delta U = nC_{V,\mathrm{m}}\Delta T`],
          from: [T`p\ \text{constant: } w = -p(V_f - V_i) = -nR(T_f - T_i)`, T`\Delta H = q_p`],
          sheet: 'Enthalpy (dH = dq<sub>p</sub>) and Mayor\'s Relation (C<sub>P</sub> − C<sub>V</sub> = nR)' },
        { id: 'isochoric', name: 'Constant volume', when: { proc: 'V' }, cond: 'rigid container, dV = 0',
          eq: [T`w = 0`, T`q = \Delta U = nC_{V,\mathrm{m}}\Delta T`],
          from: [T`\dd V = 0 \Rightarrow w = 0`, T`\Delta U = q_V`],
          sheet: 'Work (dV = 0) and Heat Capacity at Constant Volume' },
      ],
    },
    {
      id: 'entropy', chunk: 'T2', word: 'entropy', marks: 43, chunks: 'T2 entropy of processes',
      given: SHEET_ALL, recall: false,
      parent: [T`\Delta S = \int_i^f \frac{\dd q_\mathrm{rev}}{T}`, T`\Delta S_\mathrm{univ} = \Delta S_\mathrm{sys} + \Delta S_\mathrm{surr}`],
      parentNote: 'S is a state function: for an irreversible change, compute ΔS along any reversible path between the same two states.',
      sentence: [
        { t: 'Find ΔS of ' },
        { g: 'whose', opts: [['sys', 'the sample'], ['surr', 'the surroundings']] },
        { t: ' when the sample ' },
        { g: 'chg', opts: [['heatP', 'is heated at constant pressure'], ['heatV', 'is heated at constant volume'], ['isoV', 'expands isothermally'], ['trs', 'changes phase at its transition temperature'], ['bodies', 'exchanges heat with an identical body'], ['TV', 'changes both T and V'], ['adiRev', 'is compressed reversibly and adiabatically']] },
        { t: '.' },
      ],
      forms: [
        { id: 'heatP', name: 'Heating at constant pressure', when: { whose: 'sys', chg: 'heatP' }, cond: 'C<sub>p</sub> independent of T',
          eq: [T`\Delta S = C_p\ln\frac{T_f}{T_i}`], from: [T`\dd q_\mathrm{rev} = C_p\,\dd T`], sheet: 'Entropy Change for Heating (Constant Pressure)' },
        { id: 'heatV', name: 'Heating at constant volume', when: { whose: 'sys', chg: 'heatV' }, cond: 'C<sub>V</sub> independent of T',
          eq: [T`\Delta S = C_V\ln\frac{T_f}{T_i}`], from: [T`\dd q_\mathrm{rev} = C_V\,\dd T`], sheet: 'Entropy Change for Heating (Constant Volume)' },
        { id: 'isoV', name: 'Isothermal expansion of a perfect gas', when: { whose: 'sys', chg: 'isoV' }, cond: 'reversible or not: same ΔS for the gas',
          eq: [T`\Delta S = nR\ln\frac{V_f}{V_i}`], from: [T`q_\mathrm{rev} = -w_\mathrm{rev} = nRT\ln(V_f/V_i)`, T`\Delta S = q_\mathrm{rev}/T`],
          sheet: 'Entropy Change for Isothermal Expansion', slips: ['Used log₁₀', 'Left out n'] },
        { id: 'trs', name: 'Phase transition', when: { whose: 'sys', chg: 'trs' }, cond: 'at the transition temperature only',
          eq: [T`\Delta_\mathrm{trs}S = \frac{\Delta_\mathrm{trs}H}{T_\mathrm{trs}}`], from: [T`T\ \text{constant},\ q_\mathrm{rev} = \Delta_\mathrm{trs}H\ \text{(constant } p)`],
          sheet: null, sheetNote: 'Not on the sheet: recall it, or get it from the printed dS = dq<sub>rev</sub>/T in one line.' },
        { id: 'bodies', name: 'Heat flow between two identical bodies', when: { whose: 'sys', chg: 'bodies' }, cond: 'isolated pair, same heat capacity C',
          eq: [T`T_f = \tfrac{1}{2}(T_1 + T_2)`, T`\Delta S = C\ln\frac{T_f}{T_1} + C\ln\frac{T_f}{T_2} > 0`], from: [T`\text{heat lost} = \text{heat gained} \Rightarrow T_f`, T`\text{one heating line per body}`],
          sheet: null, sheetNote: 'Not one line on the sheet: use the printed heating line once per body.' },
        { id: 'TV', name: 'Perfect gas, T and V both change', when: { whose: 'sys', chg: 'TV' }, cond: 'any path, reversible or not',
          eq: [T`\Delta S = nC_{V,\mathrm{m}}\ln\frac{T_f}{T_i} + nR\ln\frac{V_f}{V_i}`], from: [T`\text{path: heat at constant } V\text{, then expand isothermally}`],
          sheet: null, sheetNote: 'Not one line on the sheet: add two printed lines (heating at constant volume + isothermal expansion).' },
        { id: 'adiRev', name: 'Reversible adiabatic', when: { whose: 'sys', chg: 'adiRev' }, cond: 'q<sub>rev</sub> = 0 at every step',
          eq: [T`\Delta S = 0`], from: [T`\dd q_\mathrm{rev} = 0`], sheet: 'Entropy Change (dS = dq<sub>rev</sub>/T), with dq<sub>rev</sub> = 0' },
        { id: 'surr', name: 'Surroundings', when: { whose: 'surr' }, cond: 'surroundings a large reservoir at T<sub>surr</sub>',
          eq: [T`\Delta S_\mathrm{surr} = -\frac{q_\mathrm{sys}}{T_\mathrm{surr}}`], from: [T`\text{the surroundings receive } -q_\mathrm{sys}\ \text{reversibly}`, T`q_\mathrm{sys}\ \text{is the actual heat, not } q_\mathrm{rev}`],
          sheet: null, sheetNote: 'Only the sum ΔS<sub>univ</sub> = ΔS<sub>sys</sub> + ΔS<sub>surr</sub> is printed; −q/T is recalled.' },
      ],
    },
    {
      id: 'rate', chunk: 'K1', word: 'rate laws', marks: 46 + 48, chunks: 'K1 integrated laws · K2 order from data',
      given: NO_SHEET, recall: true,
      parent: [T`-\frac{\dd\conc{A}}{\dd t} = k\conc{A}^n`],
      parentNote: 'One reactant, order n. Integrate for each n; set [A] = [A]<sub>0</sub>/2 for the half-life.',
      sentence: [
        { t: 'The rate law is order ' },
        { g: 'n', opts: [['0', '0'], ['1', '1'], ['2', '2'], ['?', 'not yet known']] },
        { t: ' in A, and the question gives ' },
        { g: 'data', opts: [['conc', '[A] against time'], ['half', 'half-lives at several [A]₀'], ['init', 'initial rates at several [A]₀'], ['k', 'k itself']] },
        { t: '.' },
      ],
      forms: [
        { id: 'L0', name: 'Zero order', match: (s) => s.n === '0' || (s.n === '?' && s.data === 'conc'), when: { n: '0' }, cond: 'straight line: [A] against t',
          eq: [T`\conc{A} = \conc{A}_0 - kt`, T`t_{1/2} = \frac{\conc{A}_0}{2k}`], plot: { y: '[A]', slope: -1, note: 'slope −k' },
          from: [T`\int \dd\conc{A} = -k\int \dd t`] },
        { id: 'L1', name: 'First order', match: (s) => s.n === '1' || (s.n === '?' && s.data === 'conc'), when: { n: '1' }, cond: 'straight line: ln[A] against t',
          eq: [T`\ln\conc{A} = \ln\conc{A}_0 - kt`, T`t_{1/2} = \frac{\ln 2}{k}`], plot: { y: 'ln[A]', slope: -1, note: 'slope −k' },
          from: [T`\int \frac{\dd\conc{A}}{\conc{A}} = -k\int \dd t`], slips: ['Used the fraction that reacted, not the fraction left', 'Left out the log'] },
        { id: 'L2', name: 'Second order', match: (s) => s.n === '2' || (s.n === '?' && s.data === 'conc'), when: { n: '2' }, cond: 'straight line: 1/[A] against t',
          eq: [T`\frac{1}{\conc{A}} = \frac{1}{\conc{A}_0} + kt`, T`t_{1/2} = \frac{1}{k\conc{A}_0}`], plot: { y: '1/[A]', slope: 1, note: 'slope +k' },
          from: [T`\int \frac{\dd\conc{A}}{\conc{A}^2} = -k\int \dd t`], slips: ['Used the first-order law', 'Used 2kt'] },
        { id: 'HT', name: 'Order from half-lives', match: (s) => s.data === 'half', when: { data: 'half' }, cond: 'several runs, different [A]₀',
          eq: [T`t_{1/2} \propto \conc{A}_0^{\,1-n}`, T`\text{constant} \Rightarrow n = 1`, T`\propto\conc{A}_0 \Rightarrow n = 0`, T`\propto 1/\conc{A}_0 \Rightarrow n = 2`],
          from: [T`\text{read off the three half-life lines}`] },
        { id: 'IR', name: 'Order from initial rates', match: (s) => s.data === 'init', when: { data: 'init' }, cond: 'two or more runs, different [A]₀',
          eq: [T`r_0 = k\conc{A}_0^{\,n}`, T`n = \frac{\ln(r_2/r_1)}{\ln(\conc{A}_{0,2}/\conc{A}_{0,1})}`],
          from: [T`\text{take the ratio of two runs; } k \text{ cancels}`] },
      ],
    },
    {
      id: 'ssa', chunk: 'K5', word: 'steady state', marks: 67 + 50 + 26 + 17, chunks: 'K4 single intermediate · K5 radical chains · (K6 enzyme uses the same labels)',
      given: NO_SHEET, recall: true, ladder: true,
      sentence: [
        { t: 'Mechanism: ' },
        { g: 'mech', opts: [['hbr', 'H₂ + Br₂ radical chain'], ['pre', 'A ⇌ I → P']] },
        { t: '; show the steps ' },
        { g: 'show', opts: [['all', 'all at once'], ['step', 'one at a time'], ['fade', 'only after I write each one']] },
        { t: '.' },
      ],
      labels: {
        rate: 'Write the rate from the step(s) that make or use the product',
        ss: 'Steady state: d[I]/dt = 0 for each intermediate, counting 2k for steps that make or use two',
        add: 'Chains: add the equations, so initiation = termination',
        solve: 'Solve for each intermediate',
        sub: 'Substitute into the rate and tidy into the target form',
        limit: 'Limiting cases: drop the smaller term and say what it means',
      },
      ladders: {
        hbr: {
          title: 'H₂ + Br₂ → 2HBr', source: 'Chapter 2 notes, Example 5 (lecture); steps Claude-written, algebra checked',
          scheme: T`\begin{aligned} \mathrm{Br_2} &\to 2\mathrm{Br}\rad && k_1 \\ \mathrm{Br}\rad + \mathrm{H_2} &\to \mathrm{HBr} + \mathrm{H}\rad && k_2 \\ \mathrm{H}\rad + \mathrm{Br_2} &\to \mathrm{HBr} + \mathrm{Br}\rad && k_3 \\ \mathrm{HBr} + \mathrm{H}\rad &\to \mathrm{H_2} + \mathrm{Br}\rad && k_4 \\ 2\mathrm{Br}\rad &\to \mathrm{Br_2} && k_5 \end{aligned}`,
          target: T`\text{rate} = \tfrac12\frac{\dd\conc{HBr}}{\dd t} = \frac{k\conc{H_2}\conc{Br_2}^{1/2}}{1 + m\conc{HBr}/\conc{Br_2}}`,
          steps: [
            { l: 'rate', tex: T`\frac{\dd\conc{HBr}}{\dd t} = k_2\conc{Br\rad}\conc{H_2} + k_3\conc{H\rad}\conc{Br_2} - k_4\conc{HBr}\conc{H\rad}` },
            { l: 'ss', tex: T`\begin{aligned} \mathrm{H}\rad:&\ \ k_2\conc{Br\rad}\conc{H_2} - k_3\conc{H\rad}\conc{Br_2} - k_4\conc{HBr}\conc{H\rad} = 0 \\ \mathrm{Br}\rad:&\ \ 2k_1\conc{Br_2} - k_2\conc{Br\rad}\conc{H_2} + k_3\conc{H\rad}\conc{Br_2} + k_4\conc{HBr}\conc{H\rad} - 2k_5\conc{Br\rad}^2 = 0 \end{aligned}` },
            { l: 'add', tex: T`2k_1\conc{Br_2} = 2k_5\conc{Br\rad}^2 \ \Rightarrow\ \conc{Br\rad} = \left(\frac{k_1}{k_5}\right)^{1/2}\conc{Br_2}^{1/2}` },
            { l: 'solve', tex: T`\conc{H\rad} = \frac{k_2\conc{Br\rad}\conc{H_2}}{k_3\conc{Br_2} + k_4\conc{HBr}}` },
            { l: 'sub', tex: T`\text{H}\rad\text{ equation} \Rightarrow \frac{\dd\conc{HBr}}{\dd t} = 2k_3\conc{H\rad}\conc{Br_2} \ \Rightarrow\ \text{rate} = \frac{k_2(k_1/k_5)^{1/2}\conc{H_2}\conc{Br_2}^{1/2}}{1 + (k_4/k_3)\conc{HBr}/\conc{Br_2}}` },
            { l: 'limit', tex: T`k = k_2\left(\frac{k_1}{k_5}\right)^{1/2},\quad m = \frac{k_4}{k_3};\qquad \text{early on, } \conc{HBr} \approx 0:\ \text{rate} \approx k\conc{H_2}\conc{Br_2}^{1/2}` },
          ],
        },
        pre: {
          title: 'A ⇌ I → P', source: 'Claude-written practice item (k4-ssa-preequilibrium)',
          scheme: T`\mathrm{A} \underset{k_{-1}}{\overset{k_1}{\rightleftharpoons}} \mathrm{I} \xrightarrow{\ k_2\ } \mathrm{P}`,
          target: T`\frac{\dd\conc{P}}{\dd t}\ \text{, and its form when } k_2 \gg k_{-1}\ \text{and}\ k_2 \ll k_{-1}`,
          steps: [
            { l: 'rate', tex: T`\frac{\dd\conc{P}}{\dd t} = k_2\conc{I}` },
            { l: 'ss', tex: T`\frac{\dd\conc{I}}{\dd t} = k_1\conc{A} - k_{-1}\conc{I} - k_2\conc{I} = 0` },
            { l: 'solve', tex: T`\conc{I} = \frac{k_1\conc{A}}{k_{-1} + k_2}` },
            { l: 'sub', tex: T`\frac{\dd\conc{P}}{\dd t} = \frac{k_1k_2\conc{A}}{k_{-1} + k_2}` },
            { l: 'limit', tex: T`k_2 \gg k_{-1}:\ k_1\conc{A}\ \text{(forming I limits)};\qquad k_2 \ll k_{-1}:\ \frac{k_1}{k_{-1}}k_2\conc{A} = Kk_2\conc{A}\ \text{(pre-equilibrium)}` },
          ],
        },
      },
    },
  ];

  // Triage stems: Claude-written. `ans` maps each sentence group to the accepted option(s); `cues` are the words that decide.
  const stems = {
    first: [
      { s: '2.00 mol of a perfect gas at 300 K expands reversibly and isothermally from 10.0 dm³ to 25.0 dm³. Find w.', ans: { path: 'rev', proc: 'iso' }, cues: [['reversibly', 'reversibly'], ['isothermally', 'isothermally']] },
      { s: '1.00 mol of a perfect gas (C<sub>V,m</sub> = 3R/2) at 298 K and 5.00 bar expands adiabatically against a constant external pressure of 1.00 bar until its own pressure is 1.00 bar. Find T<sub>f</sub>.', ans: { path: 'irr', proc: 'adi' }, cues: [['adiabatically', 'adiabatically'], ['against a constant external pressure', 'against a constant external pressure']] },
      { s: 'Argon in a cylinder with a frictionless piston is compressed slowly, with no heat exchange, from 20.0 dm³ to 5.0 dm³. Find w.', ans: { path: 'rev', proc: 'adi' }, cues: [['frictionless piston is compressed slowly', 'reversibly'], ['no heat exchange', 'adiabatically']] },
      { s: '3.00 mol of a perfect gas is heated from 300 K to 400 K at a constant pressure of 1.00 bar. Find w and q.', ans: { path: ['rev', 'irr'], proc: 'p' }, cues: [['constant pressure', 'at constant pressure']] },
      { s: 'A perfect gas sealed in a rigid steel vessel is heated from 25 °C to 100 °C. Find w and q.', ans: { path: ['rev', 'irr'], proc: 'V' }, cues: [['rigid steel vessel', 'at constant volume']] },
      { s: '1.00 mol of a perfect gas at 300 K expands isothermally against a constant external pressure of 1.00 bar from 10.0 dm³ to 20.0 dm³. Find q.', ans: { path: 'irr', proc: 'iso' }, cues: [['isothermally', 'isothermally'], ['against a constant external pressure', 'against a constant external pressure']] },
    ],
    entropy: [
      { s: 'Find ΔS when 1.00 mol of ice melts at 273.15 K (Δ<sub>fus</sub>H = 6.01 kJ mol⁻¹).', ans: { whose: 'sys', chg: 'trs' }, cues: [['melts at 273.15 K', 'changes phase at its transition temperature']] },
      { s: 'A 1.00 kg copper block at 400 K is pressed against an identical block at 300 K inside an insulated box. Find the total ΔS.', ans: { whose: 'sys', chg: 'bodies' }, cues: [['identical block', 'exchanges heat with an identical body'], ['insulated box', 'the sample (the pair is isolated)']] },
      { s: '2.00 mol of a perfect gas is heated from 300 K to 500 K in a sealed rigid flask. Find ΔS of the gas.', ans: { whose: 'sys', chg: 'heatV' }, cues: [['sealed rigid flask', 'is heated at constant volume']] },
      { s: '1.00 mol of a perfect gas expands isothermally into a vacuum until its volume has doubled. Find ΔS of the gas.', ans: { whose: 'sys', chg: 'isoV' }, cues: [['isothermally', 'expands isothermally'], ['into a vacuum', 'irreversible, but ΔS of the gas is a state function']] },
      { s: '1.00 mol of a perfect gas expands reversibly and isothermally at 300 K from 10.0 dm³ to 20.0 dm³. Find ΔS of the surroundings.', ans: { whose: 'surr', chg: ['isoV', 'heatP', 'heatV', 'trs', 'bodies', 'TV', 'adiRev'] }, cues: [['of the surroundings', 'the surroundings']] },
      { s: '1.00 mol of a perfect gas (C<sub>V,m</sub> = 3R/2) goes from 300 K and 10.0 dm³ to 450 K and 20.0 dm³. Find ΔS.', ans: { whose: 'sys', chg: 'TV' }, cues: [['300 K and 10.0 dm³ to 450 K and 20.0 dm³', 'changes both T and V']] },
      { s: 'A perfect gas is compressed reversibly and adiabatically to half its volume. Find ΔS of the gas.', ans: { whose: 'sys', chg: 'adiRev' }, cues: [['reversibly and adiabatically', 'is compressed reversibly and adiabatically']] },
    ],
    rate: [
      { s: 'A plot of ln[A] against t is a straight line with slope −2.4 × 10⁻³ s⁻¹. Find the half-life.', ans: { n: '1', data: 'conc' }, cues: [['ln[A] against t is a straight line', 'order 1 · [A] against time']] },
      { s: 'Each time [A]₀ is doubled, the half-life halves. Find the order.', ans: { n: '2', data: 'half' }, cues: [['half-life halves', 'order 2: t½ ∝ 1/[A]₀']] },
      { s: 'The concentration of A falls by 0.010 mol dm⁻³ every 20 s, whatever its value.', ans: { n: '0', data: 'conc' }, cues: [['falls by 0.010 mol dm⁻³ every 20 s', 'order 0: constant rate']] },
      { s: 'Doubling [A]₀ quadruples the initial rate. Find the order in A.', ans: { n: '2', data: 'init' }, cues: [['quadruples the initial rate', 'order 2 · initial rates']] },
      { s: 'A first-order reaction has k = 3.0 × 10⁻⁴ s⁻¹. How long until 80% of A has reacted?', ans: { n: '1', data: 'k' }, cues: [['first-order', 'order 1'], ['80% of A has reacted', '20% left: [A]₀/[A] = 5']] },
    ],
  };

  return { families, stems };
})();
