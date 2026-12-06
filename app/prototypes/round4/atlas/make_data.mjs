// Writes the data scripts the page loads (data/*.js), from the repo's JSON.
//   data/cm2031.js  <- app/content/cm2031.json         (always)
//   data/atlas.js   <- modules/CM2031/atlas.json       (when stage A has written it), plus a `short` label per reaction
// Run from anywhere: node app/prototypes/round4/atlas/make_data.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../../..');

/* Short names: the label printed next to every glyph on the map (13 px). A rule first, then a small table for the
   names the rule cannot shorten well. Every short name must be unique and at most 18 characters. */
const SUB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉' };
// digits in formulae become subscripts (NaBH4 -> NaBH₄); mechanism names (SN1, SN2, E1, E2) and locants (1,2) stay
const formula = (s) => s.split(/(\s+|,\s*)/).map((t) => (/^(S[NE]A?r?\d?|E\d|\d)/.test(t) ? t : t.replace(/([A-Za-z)])(\d)/g, (m, a, d) => a + SUB[d]))).join('');
function ruleShort(r) {
  let s = r.name;
  s = s.split(':')[0];                                    // "PBr3: alcohol to bromide" -> "PBr3"
  s = s.replace(/\s*\([^)]*\)/g, '');                     // drop parentheticals
  s = s.replace(/\s+(reaction|condensation|rearrangement|process|formation|synthesis|annulation|reduction|oxidation|epoxidation|addition|cleavage)$/i, '');
  s = s.replace(/Friedel–Crafts/, 'FC').replace(/Grignard/, 'RMgX').replace(/^Epoxide/, 'Epox.');
  return formula(s.trim());
}
const OVERRIDE = {
  'sn2-inversion': 'SN2 inv.', 'sn2-cyanide': 'SN2 + CN⁻', 'tosylation': 'Tosylate', 'socl2-sni': 'SOCl₂ (SNi)', 'socl2-allylic': 'SOCl₂ (SNi′)',
  'e2-zaitsev-hofmann': 'E2 Zaitsev', 'e2-antiperiplanar': 'E2 anti', 'e1-dehydration': 'E1 (acid)', 'sn2-chemoselectivity': 'SN2: which C–X',
  'sn2-cyclohexane': 'SN2 on rings', 'acetylide-formation': 'Make C≡C⁻', 'acetylide-alkylation': 'C≡C⁻ + RX', 'acetylide-carbonyl': 'C≡C⁻ + C=O',
  'dissolving-metal-alkyne': 'Na/NH₃ alkyne', 'alkyne-hydration': 'Alkyne + H₂O', 'alkyne-hydroboration': 'Alkyne HB',
  'sear-directing': 'SEAr directing', 'halogenation-arene': 'Ar bromination', 'benzylic-oxidation': 'Side-chain ox.', 'diazonium-other': 'ArN₂⁺ + KI',
  'heteroaromatic-basicity': 'N-het. basicity', 'halolactonisation': 'Halolactone', 'hydroboration': 'Hydroboration', 'hx-addition': 'HBr add.',
  'epoxidation': 'mCPBA epox.', 'epoxide-opening-basic': 'Epox. open, base', 'epoxide-opening-acidic': 'Epox. open, acid', 'epoxide-grignard': 'RMgX + epoxide',
  'anti-diol': 'Anti diol', 'lialh4-acid-ester': 'LiAlH₄ acid, ester', 'bh3-acid': 'BH₃ (acid only)', 'dibal': 'DIBAL',
  'small-hydride-axial': 'Small H⁻: eq OH', 'bulky-hydride-equatorial': 'Bulky H⁻: ax OH', 'norbornanone': 'Norbornanone', 'enone-reduction': 'Enone + H⁻',
  'catalytic-hydrogenation': 'H₂, Pd/C', 'birch-edg': 'Birch (EDG)', 'birch-ewg': 'Birch (EWG)', 'nitro-reduction': 'NO₂ → NH₂',
  'pcc-pdc-dry': 'PCC (dry)', 'pdc-wet': 'PDC (wet)', 'oso4-diol': 'OsO₄ diol', 'naio4-cleavage': 'NaIO₄ cleavage', 'ozonolysis-reductive': 'O₃, Me₂S',
  'kmno4-cleavage': 'Hot KMnO₄', 'selective-ozonolysis': 'O₃ (1 equiv)', 'base-vs-nucleophile': 'Base or Nu', 'organometallic-formation': 'Make RMgX, RLi',
  'li-halogen-exchange': 'Li–X exchange', 'grignard-carbonyl': 'RMgX + C=O', 'grignard-ester': 'RMgX + ester', 'grignard-co2': 'RMgX + CO₂',
  'cuprate-conjugate': 'R₂CuLi 1,4', 'reductive-amination': 'Red. amination', 'baeyer-villiger': 'BV', 'kinetic-enolate': 'LDA (kinetic)',
  'thermodynamic-enolate': 'Thermo. enolate', 'alpha-halogenation-acid': 'α-Br (acid)', 'enolate-alkylation': 'Enolate + RX', 'nitrile-alkylation': 'Nitrile + RX',
  'acetoacetic-ester': 'Acetoacetic', 'selenoxide-elimination': 'Selenoxide', 'intramolecular-aldol': 'Intramol. aldol', 'hetero-michael': 'Hetero-Michael',
  'cyanide-conjugate': 'CN⁻ 1,4', 'nucleophilic-epoxidation': 'H₂O₂ epox.', 'hard-soft-addition': '1,2 or 1,4', 'hwe': 'HWE', 'corey-chaykovsky': 'S-ylide epox.',
  'dithiane': 'Dithiane + RX', 'dithiane-hydrolysis': 'Dithiane off', 'stork-enamine': 'Stork enamine', 'giese': 'Giese', 'radical-chlorination': 'Cl₂, hν', 'weinreb-ketone': 'Weinreb', 'tin-hydride': 'Bu₃SnH (–X)', 'radical-stability': 'Radical stability',
  'hbr-peroxide': 'HBr, ROOR', 'nbs-allylic': 'NBS allylic', 'acetal-protection': 'Acetal (PG)', 'silyl-ether': 'TBS ether', 'benzyl-ether': 'Bn ether', 'thp-ether': 'THP ether',
  'decarboxylation': 'Decarboxylation', 'sn1': 'SN1', 'hydride-ladder': 'H⁻ ladder', 'balz-schiemann': 'Balz–Schiemann',
  'nitrile-lialh4': 'RCN + LiAlH₄', 'dibal-nitrile': 'RCN + DIBAL', 'tosylate-sn2': 'ROTs + Nu', 'azide-reduction': 'N₃ → NH₂',
  'acyl-chloride-amide': 'RCOCl + amine', 'nitrile-hydrolysis': 'RCN + H₃O⁺', 'tbaf-desilylation': 'TBAF (Si off)', 'acid-chloride': 'SOCl₂ (acid)',
  'acyl-chloride-ester': 'RCOCl + ROH', 'ester-hydrolysis': 'LiOH (ester)', 'acetal-hydrolysis': 'Acetal off', 'boc-deprotection': 'Boc off (TFA)',
  'cbz-deprotection': 'Cbz off (H₂)', 'raney-ni': 'Raney Ni',
};
function shortNames(R) {
  const out = {}, used = {}, bad = [];
  for (const r of R) {
    const s = OVERRIDE[r.id] || ruleShort(r);
    if (used[s]) bad.push(`"${s}" twice: ${used[s]}, ${r.id}`);
    if ([...s].length > 18) bad.push(`"${s}" (${r.id}) longer than 18`);
    used[s] = r.id; out[r.id] = s;
  }
  const unused = Object.keys(OVERRIDE).filter((k) => !R.some((r) => r.id === k));
  if (unused.length) console.log('override rows for ids not in the atlas: ' + unused.join(', '));
  if (bad.length) throw new Error('short names: ' + bad.join('; '));
  return out;
}

/* Implementation notes (how a tag was computed: SMARTS, atom maps, what the code counts) stay out of the texts the page
   shows as chemistry. They move to a `notes` field, which the readout puts behind a "data notes" disclosure. */
const IMPL = /SMARTS|RDKit|atom map|Checked only|bond count|\bdOx\b|\bclaim|overlay|Not detected|left out of sums|counted/i;
function splitNotes(t) {
  const parts = String(t || '').split(/(?<=\.)\s+(?=[A-Z])/).filter(Boolean);
  return [parts.filter((x) => !IMPL.test(x)).join(' '), parts.filter((x) => IMPL.test(x)).join(' ')];
}

const out = (name, global, src, edit) => {
  let json = fs.readFileSync(src, 'utf8');
  const obj = JSON.parse(json); // fail loudly on bad JSON
  if (edit) { edit(obj); json = JSON.stringify(obj); }
  fs.writeFileSync(path.join(here, 'data', name), `// Generated by make_data.mjs from ${path.relative(root, src)}. Do not edit.\nwindow.${global} = ${json.trim()};\n`);
  console.log(`data/${name} <- ${path.relative(root, src)} (${(json.length / 1e3).toFixed(0)} kB)`);
};
fs.mkdirSync(path.join(here, 'data'), { recursive: true });
out('cm2031.js', 'CM2031', path.join(root, 'app/content/cm2031.json'));
const atlas = path.join(root, 'modules/CM2031/atlas.json');
if (fs.existsSync(atlas)) out('atlas.js', 'ATLAS', atlas, (A) => {
  const sh = shortNames(A.reactions);
  A.reactions.forEach((r) => { r.short = sh[r.id]; });
  let moved = 0;
  A.motifs.forEach((m) => { const [u, n] = splitNotes(m.disconnection); if (n) { m.disconnection = u; m.notes = n; moved++; } });
  A.fg.forEach((f) => { const [u, n] = splitNotes(f.note); if (n) { f.note = u; f.notes = n; moved++; } });
  console.log(`implementation notes moved out of ${moved} motif and class texts`);
  const ruled = A.reactions.filter((r) => !OVERRIDE[r.id]).length;
  console.log(`short names: ${ruled} by rule, ${A.reactions.length - ruled} from the table, all unique`);
  if (process.argv.includes('--list')) A.reactions.forEach((r) => console.log(`  ${r.id.padEnd(26)} ${r.short}${OVERRIDE[r.id] ? '' : '   (rule)'}`));
});
else console.log('modules/CM2031/atlas.json not there yet: the page stays on stub-atlas.js');
