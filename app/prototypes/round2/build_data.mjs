// Builds round2/data.js from ../fixture.js: adds the chunk hierarchy (category → family → entries) used by the
// session builder, a per-entry category (Claude's filing, flagged where doubtful), and deterministic sample progress.
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url);
const window = {}; new Function('window', readFileSync(new URL('../fixture.js', here), 'utf8'))(window);
const F = window.FIXTURE;

const CATS = [
  { id: 'acid', name: 'Acid–base', arrow: 'lone pair → H⁺', blurb: 'Proton transfer. The pattern under every other one: which pair is most available, which H most acidic.' },
  { id: 'pinu', name: 'π nucleophiles', arrow: 'π bond → E⁺', blurb: 'An alkene, arene or enolate π bond gives its pair to an electrophile.' },
  { id: 'piel', name: 'π electrophiles', arrow: 'Nu → C=O, C=C–C=O', blurb: 'A nucleophile adds to a polarised π bond: carbonyls and their conjugated cousins.' },
  { id: 'sigma', name: 'σ electrophiles', arrow: 'Nu → C–LG', blurb: 'A nucleophile or base attacks across a σ bond to a leaving group: substitution and elimination.' },
  { id: 'out', name: 'Outside the four', arrow: 'redox · radical · metal', blurb: 'Redox, one-electron and metal chemistry: not one pair moving from a source to a sink.' },
];
// family → category; families with no lexicon entries yet come from chunks (marks only).
const FAM = [
  // [family id, display name, arrow, category, chunks, entry family name in fixture or null, note]
  ['q1', 'Acidity, basicity, nucleophilicity', 'lone pair → H⁺', 'acid', ['Q1'], null],
  ['epi', 'E⁺ → π', 'C=C, C≡C → E⁺', 'pinu', ['I10'], 'E⁺ → π'],
  ['sear', 'E⁺ → arene (SEAr)', 'arene π → E⁺', 'pinu', ['I5'], 'E⁺ → arene (SEAr)'],
  ['enol', 'Enolates', 'enolate → E⁺', 'pinu', ['Q4', 'Q6'], 'Enolates'],
  ['epox', 'Epoxidation', 'C=C → O (peracid)', 'pinu', ['I11'], null],
  ['taut', 'Enols and tautomers', 'enol ⇌ keto', 'pinu', ['Q5'], null],
  ['aldol', 'Aldol and Claisen', 'enolate → C=O', 'pinu', ['Q7'], null, 'Enolate meets carbonyl: π nucleophile and π electrophile at once.'],
  ['nuco', 'Nu → C=O', 'Nu, H⁻ → C=O', 'piel', ['Q2', 'Q4', 'I13'], 'Nu → C=O'],
  ['conj', 'Nu → C=C–C=O', 'Nu → β-carbon', 'piel', ['Q2', 'Q8'], 'Nu → C=C–C=O'],
  ['coreact', 'Carbonyl reactivity', 'which C=O is most electrophilic', 'piel', ['Q3'], null],
  ['pg', 'Protecting groups', 'ROH → C=O (acetals)', 'piel', ['Q10'], null],
  ['snar', 'SNAr', 'Nu → electron-poor arene', 'piel', ['I7'], null, 'Addition to the arene π first, then loss of the leaving group.'],
  ['sn2', 'Nu → sp³ C–LG', 'Nu → C–LG', 'sigma', ['I1'], 'Nu → sp3 C–LG'],
  ['sn1', 'SN1', 'C–LG ionises first', 'sigma', ['I2'], null],
  ['sni', 'SOCl₂ and SNi', 'ROH → S, then C–Cl', 'sigma', ['I3'], null],
  ['elim', 'Elimination', 'base → H–C, C–LG breaks', 'sigma', ['I4'], 'Elimination'],
  ['epop', 'Epoxide opening', 'Nu → strained C–O', 'sigma', ['I12'], null],
  ['red', 'Reduction (H₂, metal)', 'H₂ on a catalyst', 'out', ['I13'], 'Reduction'],
  ['ox', 'Oxidation', 'electrons leave for the oxidant', 'out', ['I14'], 'Oxidation'],
  ['rad', 'Radicals', 'one-electron arrows', 'out', ['Q9'], 'Radical'],
  ['om', 'Organometallics', 'C–X → C–M', 'out', ['Q2'], 'Organometallics'],
  ['diaz', 'Diazonium salts', 'mixed: three mechanisms', 'out', ['I6'], 'Nu → arene', 'Diazotisation, Sandmeyer and Balz–Schiemann each move electrons differently.'],
  ['bz', 'Benzyne', 'elimination then addition', 'out', ['I8'], null],
  ['arom', 'Aromaticity', 'a property, not a reaction', 'out', ['I9'], null],
  ['syn', 'Multi-step synthesis', 'uses all of the above', 'out', ['I15'], null],
];
// Per-entry overrides: hydride reductions are Nu (H⁻) → C=O. `accept` = second drawer also counted right.
const OVR = {
  nabh4: { fam: 'nuco', accept: ['out'], note: 'Hydride is the nucleophile, C=O the sink. It is also a reduction, so "outside" is accepted.' },
  lialh4: { fam: 'nuco', accept: ['out'], note: 'Hydride is the nucleophile, C=O the sink. It is also a reduction, so "outside" is accepted.' },
  diazotisation: { accept: ['piel'], note: 'The amine N attacks NO⁺ (a π electrophile).' },
  sandmeyer: { note: 'Electron transfer from Cu(I): a radical step.' },
  'balz-schiemann': { accept: ['sigma'], note: 'Loss of N₂ gives an aryl cation, then F⁻ adds (SN1-like).' },
  haloform: { accept: ['piel'], note: 'The enolate attacks Br₂; then hydroxide attacks the C=O to cleave off CBr₃⁻.' },
  tosylation: { note: 'The O attacks S, not C: a σ electrophile at sulfur.' },
  'e1-dehydration': { note: 'Protonation first (acid–base), then the C–O breaks.' },
};
const famByFixture = Object.fromEntries(FAM.filter(f => f[5]).map(f => [f[5], f[0]]));
const marks = Object.fromEntries(F.cm2031.chunks.map(c => [c.id, c.marks]));
let h = 7; const rnd = () => (h = (h * 9301 + 49297) % 233280) / 233280; // deterministic
const entries = F.cm2031.entries.map(e => {
  const o = OVR[e.id] || {}; const fam = o.fam || famByFixture[e.family];
  const cat = FAM.find(f => f[0] === fam)[3];
  return { ...e, fam, cat, accept: o.accept || [], catNote: o.note || null };
});
const families = FAM.map(([id, name, arrow, cat, chunks, , note]) => {
  const ent = entries.filter(e => e.fam === id).map(e => e.id);
  const seen = rnd() < 0.55 && ent.length; // about half the families have sample attempts
  return { id, name, arrow, cat, chunks, marks: chunks.reduce((s, c) => s + (marks[c] || 0), 0), entries: ent, note: note || null,
    sample: seen ? { m: Math.round((0.15 + 0.8 * rnd()) * 100) / 100, n: 2 + Math.floor(rnd() * 12), daysAgo: Math.floor(rnd() * 14) } : null };
});
const areas = [['T', 'Thermodynamics'], ['K', 'Kinetics'], ['S', 'Surfaces and interactions']];
const c41 = F.cm2041.chunks.map(c => {
  const sp = F.sampleProgress['CM2041/' + c.id];
  const items = F.cm2041.items.filter(i => i.chunk === 'CM2041/' + c.id).map(i => i.id);
  const seen = sp || rnd() < 0.4;
  return { ...c, area: c.id[0], items, sample: seen ? { m: sp?.m ?? Math.round((0.2 + 0.7 * rnd()) * 100) / 100, n: sp?.n ?? 1 + Math.floor(rnd() * 8), daysAgo: Math.floor(rnd() * 12), openSlip: sp?.openSlip || null } : null };
});
const D = {
  note: 'Round-2 prototype data. Real content from app/content via ../fixture.js. Categories per entry are Claude\'s filing (provisional; see catNote). `sample` is made-up progress: label it as sample data.',
  cm2031: { name: F.cm2031.name, categories: CATS, families, entries, chunks: F.cm2031.chunks },
  cm2041: { name: F.cm2041.name, areas: areas.map(([id, name]) => ({ id, name })), chunks: c41, items: F.cm2041.items },
};
writeFileSync(new URL('data.js', here), '// Generated by build_data.mjs. Do not edit.\nwindow.DATA = ' + JSON.stringify(D) + ';\n');
console.log(entries.length, 'entries;', families.length, 'families;', families.filter(f => f.sample).length, 'with sample');
