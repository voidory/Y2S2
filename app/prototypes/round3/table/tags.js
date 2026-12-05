// Claude's provisional filing for the "Table" prototype. Not course content: check it before relying on it.
// Every tag is derived only from what round2/data.js already holds: each family's `arrow` text, the entry
// names, the reagent over the arrow (`above`) and the reactant/product structures behind the drawings.
// Rows are where the electron pair comes from (source); columns are what takes it (sink).
window.TAGS = {
  cm2031: {
    rows: [
      { id: 'n',  short: 'n:',      name: 'lone pair',      sub: 'O, N, S, X⁻, N₃⁻',    noun: 'lone-pair' },
      { id: 'C',  short: 'C⁻',      name: 'carbon Nu',      sub: 'C–M, C≡C⁻, CN⁻',      noun: 'carbon-nucleophile', ref: { fam: 'om', text: 'made by' } },
      { id: 'Hm', short: 'H⁻',      name: 'hydride',        sub: 'B–H, Al–H',           noun: 'hydride' },
      { id: 'pi', short: 'C=C',     name: 'alkene, alkyne', sub: 'π bond',              noun: 'alkene and alkyne' },
      { id: 'ar', short: 'Ar',      name: 'arene',          sub: 'aromatic π',          noun: 'arene', ref: { fam: 'arom', text: 'property' } },
      { id: 'en', short: 'enol',    name: 'enol, enolate',  sub: 'π bond next to C=O',  noun: 'enol and enolate' },
    ],
    cols: [
      { id: 'H',    short: 'H⁺',     name: 'H⁺',       sub: 'H–A, an acid' },
      { id: 'LG',   short: 'C–LG',   name: 'C–LG',     sub: 'σ bond to a leaving group' },
      { id: 'E',    short: 'E⁺',     name: 'E⁺',       sub: 'Br₂, NO₂⁺, Hg²⁺, B' },
      { id: 'CO',   short: 'C=O',    name: 'C=O',      sub: 'aldehyde, ketone' },
      { id: 'COLG', short: 'CO–LG',  name: 'C=O + LG', sub: 'ester, amide' },
      { id: 'BC',   short: 'β-C',    name: 'C=C–C=O',  sub: 'at the β-carbon' },
      { id: 'ARLG', short: 'Ar–LG',  name: 'Ar–LG',    sub: 'electron-poor arene' },
    ],
    // Category regions: a category is a band of columns (named by its sink) or of rows (named by its source).
    regions: { acid: { cols: ['H'] }, sigma: { cols: ['LG'] }, piel: { cols: ['CO', 'COLG', 'BC', 'ARLG'] }, pinu: { rows: ['pi', 'ar', 'en'] }, out: { detached: true } },
    // Entries with questions: [source row, sink column or columns]. Basis in the comment.
    entry: {
      'sn2-inversion':         ['n', 'LG'],          // N₃⁻ replaces Br
      'tosylation':            ['n', 'LG'],          // O attacks S–Cl, not C (catNote): filed with the σ–LG column
      'sn2-cyanide':           ['C', 'LG'],          // CN⁻ (a carbon nucleophile) replaces Br
      'acetylide-carbonyl':    ['C', 'CO'],          // NaNH₂ makes the acetylide; it adds to PhCHO
      'grignard-carbonyl':     ['C', 'CO'],          // R–MgBr + aldehyde
      'grignard-ester':        ['C', 'COLG'],        // MeMgBr (2 equiv) + ester
      'nabh4':                 ['Hm', 'CO'],         // the ketone of a keto-ester is reduced (product: lactone)
      'lialh4':                ['Hm', 'COLG'],       // amide → amine
      'haloform':              ['en', 'E'],          // enolate + Br₂ (first step)
      'kinetic-enolate':       ['en', 'LG'],         // enolate + MeI
      'thermodynamic-enolate': ['en', 'LG'],         // enolate + MeI
      'alkyne-hydration':      ['pi', 'E'],          // C≡C + Hg²⁺ / H⁺
      'alkyne-hydroboration':  ['pi', 'E'],          // C≡C + 9-BBN
      'bromohydrin':           ['pi', 'E'],          // C=C + NBS (Br⁺)
      'cuprate-conjugate':     ['C', 'BC'],          // Me₂CuLi + enone
      'michael':               ['en', 'BC'],         // malonate enolate + enone
      'hetero-michael':        ['n', 'BC'],          // HNMe₂ + enone
      'sear-directing':        ['ar', 'E'],
      'nitration':             ['ar', 'E'],
      'halogenation-arene':    ['ar', 'E'],
      'e2-zaitsev-hofmann':    ['n', ['H', 'LG']],   // "base → H–C, C–LG breaks": spans two sinks
      'e2-antiperiplanar':     ['n', ['H', 'LG']],
      'e1-dehydration':        ['n', ['H', 'LG']],
    },
    // Families with no questions yet, placed from their `arrow` text only.
    place: {
      q1: ['n', 'H'],        // lone pair → H⁺
      epox: ['pi', 'E'],     // C=C → O (peracid)
      taut: ['en', 'H'],     // enol ⇌ keto
      aldol: ['en', 'CO'],   // enolate → C=O
      pg: ['n', 'CO'],       // ROH → C=O (acetals)
      snar: ['n', 'ARLG'],   // Nu → electron-poor arene
      sn1: ['n', 'LG'],      // C–LG ionises first
      sni: ['n', 'LG'],      // ROH → S, then C–Cl
      epop: ['n', 'LG'],     // Nu → strained C–O
      coreact: ['*', ['CO', 'COLG']], // "which C=O is most electrophilic": a property of the C=O columns, not one cell
    },
    // "Outside the four" has no coordinates. Grouped by its own arrow texts.
    detached: [
      { name: 'redox', fams: ['red', 'ox'] },
      { name: 'radical', fams: ['rad'] },
      { name: 'metal', fams: ['om'] },
      { name: 'mixed', fams: ['diaz', 'bz'] },
      { name: 'not one reaction', fams: ['arom', 'syn'] },
    ],
    // Short notes shown under detached families (derived from DATA notes and arrows).
    detNote: { om: 'makes the C⁻ row', arom: 'a property of the arene row' },
  },
  cm2041: {
    // Physical chemistry has no electron source or sink. The table degrades to area × what the question asks,
    // using each chunk's `kind`. Columns run roughly from recall to transfer.
    rows: [
      { id: 'T', short: 'T', name: 'Thermodynamics', sub: '', noun: 'thermodynamics' },
      { id: 'K', short: 'K', name: 'Kinetics', sub: '', noun: 'kinetics' },
      { id: 'S', short: 'S', name: 'Surfaces and interactions', sub: '', noun: 'surfaces' },
    ],
    cols: [
      { id: 'recall', short: 'rec', name: 'recall', sub: 'state, sketch' },
      { id: 'explanation', short: 'expl', name: 'explanation', sub: 'say why' },
      { id: 'computation', short: 'comp', name: 'computation', sub: 'a number by a taught method' },
      { id: 'data', short: 'data', name: 'data', sub: 'order and k from data' },
      { id: 'derivation', short: 'deriv', name: 'derivation', sub: 'build the expression' },
      { id: 'transfer', short: 'trans', name: 'transfer', sub: 'a case not taught' },
    ],
  },
};
