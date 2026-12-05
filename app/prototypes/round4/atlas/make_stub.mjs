// Writes stub-atlas.js: a STUB of modules/CM2031/atlas.json (the stage-A schema in round4/BRIEF.md), so the UI can
// be built before stage A lands. 13 real lexicon entries (names, examples, items, marks are real); every tag
// (classes, dOx, cc, source, sink, category, reagent class, motif) is Claude's hand filing for the stub only,
// flagged 'stub' and listed as provisional. Replace with data/atlas.js (one line in index.html).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../../..');
const lex = JSON.parse(fs.readFileSync(path.join(root, 'modules/CM2031/lexicon.json'), 'utf8'));
const pack = JSON.parse(fs.readFileSync(path.join(root, 'app/content/cm2031.json'), 'utf8'));
const chunkMarks = Object.fromEntries(pack.modules[0].chunks.map((c) => [c.id, c.marks]));
const L = Object.fromEntries(lex.map((e) => [e.id, e]));
const P = Object.fromEntries(pack.lexicon.map((e) => [e.id, e]));
const perChunk = {}; pack.lexicon.forEach((e) => { perChunk[e.chunk] = (perChunk[e.chunk] || 0) + 1; });

const fg = [
  { id: 'alkane', name: 'alkane', short: 'alkane', ox: 0, band: 'CH', smarts: '[CX4;!$(C[!#6;!#1])]' },
  { id: 'alkene', name: 'alkene', short: 'alkene', ox: 1, band: 'pi', smarts: 'C=C' },
  { id: 'alcohol', name: 'alcohol', short: 'alcohol', ox: 1, band: 'O', smarts: '[CX4][OX2H]' },
  { id: 'epoxide', name: 'epoxide', short: 'epoxide', ox: 1, band: 'O', smarts: 'C1OC1' },
  { id: 'aldehyde', name: 'aldehyde', short: 'aldehyde', ox: 2, band: 'O', smarts: '[CX3H1](=O)[#6]' },
  { id: 'ketone', name: 'ketone', short: 'ketone', ox: 2, band: 'O', smarts: '[#6][CX3](=O)[#6]' },
  { id: 'enone', name: 'α,β-unsaturated carbonyl', short: 'enone', ox: 2, band: 'O', smarts: 'C=CC=O' },
  { id: 'acid', name: 'carboxylic acid', short: 'acid', ox: 3, band: 'O', smarts: 'C(=O)[OH]' },
  { id: 'ester', name: 'ester', short: 'ester', ox: 3, band: 'O', smarts: 'C(=O)O[#6]' },
  { id: 'azide', name: 'alkyl azide', short: 'azide', ox: 1, band: 'N', smarts: 'CN=[N+]=[N-]' },
  { id: 'halide', name: 'alkyl halide', short: 'R–X', ox: 1, band: 'X', smarts: '[CX4][Cl,Br,I]' },
];
const sources = [
  { id: 'lp', name: 'lone pair', short: 'n:' }, { id: 'cnu', name: 'carbon Nu', short: 'C⁻' },
  { id: 'hm', name: 'hydride', short: 'H⁻' }, { id: 'cc', name: 'alkene, alkyne', short: 'C=C' },
  { id: 'ar', name: 'arene', short: 'Ar' }, { id: 'enolate', name: 'enol, enolate', short: 'enol' },
];
const sinks = [
  { id: 'hp', name: 'H⁺', short: 'H⁺' }, { id: 'clg', name: 'C–LG', short: 'C–LG' }, { id: 'ep', name: 'E⁺', short: 'E⁺' },
  { id: 'co', name: 'C=O', short: 'C=O' }, { id: 'colg', name: 'C=O + LG', short: 'CO–LG' }, { id: 'enone', name: 'C=C–C=O', short: 'β-C' },
];
const cats = [
  { id: 'acid', name: 'Acid–base' }, { id: 'pinu', name: 'π nucleophiles' }, { id: 'piel', name: 'π electrophiles' },
  { id: 'sigma', name: 'σ electrophiles' }, { id: 'out', name: 'Outside the four' },
];
const reagentClasses = [
  { id: 'hydride', name: 'Hydrides' }, { id: 'oxidant', name: 'Oxidants' }, { id: 'base', name: 'Bases' },
  { id: 'nu', name: 'Nucleophiles' }, { id: 'om', name: 'Organometallics' }, { id: 'ylide', name: 'Ylides' }, { id: 'acidr', name: 'Acids' },
];
const motifs = [
  { id: 'd12', name: '1,2-dioxygenated', short: '1,2-diO', smarts: '[OX2]CC[OX2]', disconnection: 'C–C between the two O-bearing carbons: an acyl anion equivalent (umpolung)' },
  { id: 'd13', name: '1,3-dioxygenated', short: '1,3-diO', smarts: 'O~C~C~C~O', disconnection: 'aldol: enolate + carbonyl' },
  { id: 'd15', name: '1,5-dicarbonyl', short: '1,5-diC=O', smarts: 'O=CCCCC=O', disconnection: 'Michael: enolate + enone' },
  { id: 'hexenone', name: 'cyclohexenone', short: 'cyclohexenone', smarts: 'O=C1C=CCCC1', disconnection: 'Robinson: Michael, then intramolecular aldol' },
  { id: 'abunsat', name: 'α,β-unsaturated carbonyl', short: 'C=C–C=O', smarts: 'C=CC=O', disconnection: 'aldol condensation' },
  { id: 'alkeneco', name: 'alkene from C=O', short: 'C=C from C=O', smarts: 'C=C', disconnection: 'Wittig: ylide + carbonyl' },
];
// [id, from, to, dOx, cc, source, sink, cat, reagentClass, motif, flags]
const T = [
  ['sn2-inversion', ['halide'], ['azide'], 0, false, 'lp', 'clg', 'sigma', 'nu', null],
  ['nabh4', ['ketone'], ['alcohol'], -1, false, 'hm', 'co', 'piel', 'hydride', null, ['stub: the example product is a lactone (the new alcohol closes onto the ester); read here as ketone → alcohol']],
  ['lialh4-acid-ester', ['acid', 'ester'], ['alcohol'], -2, false, 'hm', 'colg', 'piel', 'hydride', null],
  ['pcc-pdc-dry', ['alcohol'], ['aldehyde'], 1, false, null, null, 'out', 'oxidant', null],
  ['pinnick', ['aldehyde'], ['acid'], 1, false, null, null, 'out', 'oxidant', null],
  ['grignard-carbonyl', ['aldehyde'], ['alcohol'], -1, true, 'cnu', 'co', 'piel', 'om', null],
  ['aldol', ['aldehyde'], ['enone'], 0, true, 'enolate', 'co', 'pinu', 'base', 'abunsat'],
  ['michael', ['enone', 'ester'], ['ketone', 'ester'], 0, true, 'enolate', 'enone', 'piel', 'base', 'd15'],
  ['robinson', ['ketone', 'enone'], ['enone'], 0, true, 'enolate', 'enone', 'piel', 'base', 'hexenone'],
  ['wittig', ['ketone'], ['alkene'], -1, true, 'cnu', 'co', 'piel', 'ylide', 'alkeneco'],
  ['epoxidation', ['alkene'], ['epoxide'], 1, false, 'cc', 'ep', 'pinu', 'oxidant', null, ['stub: the oxidation level of an alkene is ambiguous per carbon; +1 here']],
  ['kinetic-enolate', ['ketone'], ['ketone'], 0, true, 'enolate', 'clg', 'pinu', 'base', null],
  ['hydride-ladder', [], [], null, null, 'hm', 'co', 'piel', 'hydride', null],
];
const reactions = T.map(([id, from, to, dOx, cc, source, sink, cat, reagentClass, motif, flags = []]) => {
  const e = L[id], p = P[id];
  if (!e || !p) throw new Error('no lexicon entry ' + id);
  const items = pack.items.filter((i) => i.entry === id).map((i) => i.id);
  return {
    id, name: e.name, family: e.family, skill: e.skill, cat, chunk: p.chunk,
    marks: +(chunkMarks[p.chunk.split('/')[1]] / perChunk[p.chunk]).toFixed(2),
    from, to, dOx, cc, source, sink, reagentClass, motif, items,
    ex: e.ex || null, exReagent: e.exReagent || null, reactants: e.reactants || [], products: e.products || [],
    flags: ['stub', ...flags], provisional: ['from', 'to', 'dOx', 'cc', 'source', 'sink', 'cat', 'reagentClass', 'motif'],
  };
});
const atlas = {
  note: 'STUB for the UI build (round4/atlas/make_stub.mjs). 13 real lexicon entries; every tag is hand-filed for the stub and provisional. Replace with modules/CM2031/atlas.json (stage A).',
  built: 'stub ' + new Date().toISOString().slice(0, 10), stub: true,
  fg, sources, sinks, cats, reagentClasses, motifs, reactions,
};
fs.writeFileSync(path.join(here, 'stub-atlas.js'), `// STUB of modules/CM2031/atlas.json, written by make_stub.mjs. Tags are Claude's stub filing, not stage-A output.\nwindow.ATLAS = ${JSON.stringify(atlas, null, 1)};\n`);
console.log('stub-atlas.js:', reactions.length, 'reactions; marks', reactions.map((r) => r.marks).join(' '));
