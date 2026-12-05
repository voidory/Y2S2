// RDKit.js feasibility check for CM2031: answer checking, depiction, arrow anchoring, reaction templates.
// Run from an empty folder:  npm install @rdkit/rdkit@2026.9.2 && node rdkit_spike.cjs
// Findings: reports/rdkit-spike_v1_2026-12-02.md
const initRDKitModule = require('@rdkit/rdkit');
const fs = require('fs');

(async () => {
  const RDKit = await initRDKitModule();
  const out = [];
  const log = (k, v) => { out.push([k, v]); console.log(k, '=>', typeof v === 'string' && v.length > 160 ? v.slice(0, 160) + '…' : v); };
  log('version', RDKit.version());

  const canon = s => { const m = RDKit.get_mol(s); if (!m || !m.is_valid()) return null; const c = m.get_smiles(); m.delete(); return c; };
  const flat = s => { const m = RDKit.get_mol(s); const c = m.get_smiles(JSON.stringify({ doIsomericSmiles: false })); m.delete(); return c; };
  const formula = s => { const m = RDKit.get_mol(s); const inchi = m.get_inchi(); m.delete(); return inchi.split('/')[1]; };

  // 1. Same molecule written differently
  log('ethanol forms equal', canon('OCC') === canon('C(O)C') && canon('CCO') === canon('[CH3][CH2][OH]'));
  log('benzene kekule vs aromatic', canon('C1=CC=CC=C1') === canon('c1ccccc1'));
  // 2. Stereo: same enantiomer written two ways; enantiomers differ
  log('(R)-butan-2-ol two writings equal', canon('C[C@@H](O)CC') === canon('CC[C@@H](C)O'));
  log('(R) and (S) written alike are told apart', canon('C[C@@H](O)CC') !== canon('CC[C@H](C)O'));
  log('enantiomers differ', canon('C[C@@H](O)CC') !== canon('C[C@H](O)CC'));
  log('E vs Z differ', canon('C/C=C/C') !== canon('C/C=C\\C'));
  // 3. Graded comparison for box-style marking: exact, stereo wrong or missing, isomer (regio), wrong
  function grade(answer, key) {
    if (canon(answer) === null) return 'unreadable';
    if (canon(answer) === canon(key)) return 'exact';
    if (flat(answer) === flat(key)) return 'skeleton right, stereo wrong or missing';
    if (formula(answer) === formula(key)) return 'same formula, different connectivity (regio or skeleton)';
    return 'different compound';
  }
  log('grade exact', grade('O[C@H](C)CC', 'C[C@@H](O)CC'));
  log('grade stereo missing', grade('CC(O)CC', 'C[C@@H](O)CC'));
  log('grade regio (Markovnikov vs anti-Markovnikov alcohol)', grade('CCCCO', 'CCC(C)O'));
  log('grade wrong', grade('CCCC', 'CCC(C)O'));
  log('grade unreadable', grade('C1CC', 'CCO'));

  // 4. Depiction: SVG, transparent background, atom/bond classes for overlays
  const mol = RDKit.get_mol('CC(=O)c1ccccc1');
  const svg = mol.get_svg_with_highlights(JSON.stringify({ width: 320, height: 220, backgroundColour: [1, 1, 1, 0], bondLineWidth: 2, addStereoAnnotation: false }));
  fs.writeFileSync('acetophenone.svg', svg);
  log('svg bytes', svg.length);
  const bondPaths = [...svg.matchAll(/<path class='bond-(\d+) atom-(\d+) atom-(\d+)' d='M ([\d.]+),([\d.]+) L ([\d.]+),([\d.]+)'/g)];
  log('bond paths with atom classes', bondPaths.length);
  // Atom positions recovered from bond endpoints: what a curved-arrow overlay needs
  const pos = {};
  for (const m of bondPaths) {
    const [, , a, b, x1, y1, x2, y2] = m;
    (pos[a] ??= []).push([+x1, +y1]);
    (pos[b] ??= []).push([+x2, +y2]);
  }
  log('atoms located from svg', Object.keys(pos).length + ' of ' + mol.get_num_atoms());
  // Atom coordinates directly (2D depiction coordinates; need the drawing transform to map to pixels)
  log('get_coords sample', String(mol.get_coords ? mol.get_coords() : 'n/a').slice(0, 80));
  const mb = mol.get_molblock();
  log('molblock has coords', /\n\s+-?\d+\.\d+\s+-?\d+\.\d+\s+0\.0000 C/.test(mb));
  mol.delete();

  // 5. Reaction depiction with reagents above the arrow
  const rxn = RDKit.get_rxn('CC(=O)c1ccccc1>[Na+].[BH4-]>CC(O)c1ccccc1', JSON.stringify({ useSmiles: true }));
  const rsvg = rxn.get_svg(500, 180);
  fs.writeFileSync('reduction.svg', rsvg);
  log('reaction svg bytes', rsvg.length);
  rxn.delete();

  // 6. Reaction templates generating fresh drill examples (lexicon generators)
  const tmpl = RDKit.get_rxn('[C:1](=[O:2])([#6:3])[#6:4]>>[C:1]([OH:2])([#6:3])[#6:4]');
  const subs = RDKit.get_mol('O=C1CCCCC1');
  const vec = new RDKit.MolList();
  vec.append(subs);
  let products = [];
  try {
    const res = tmpl.run_reactants(vec, 10);
    for (let i = 0; i < res.size(); i++) {
      const pl = res.get(i);
      for (let j = 0; j < pl.size(); j++) { const p = pl.at(j); products.push(p.get_smiles()); p.delete(); }
      pl.delete();
    }
    res.delete();
  } catch (e) { products = ['run_reactants failed: ' + e.message]; }
  log('ketone reduction template on cyclohexanone', products.join(' | '));
  // Selectivity encoded in the template: NaBH4 reduces the ketone, not the ester
  const sel = RDKit.get_mol('CCOC(=O)CCC(C)=O');
  const vec2 = new RDKit.MolList(); vec2.append(sel);
  const ketoneOnly = RDKit.get_rxn('[CX3:1](=[O:2])([#6:3])[#6:4]>>[C:1]([OH:2])([#6:3])[#6:4]');
  const res2 = ketoneOnly.run_reactants(vec2, 10);
  const p2 = [];
  for (let i = 0; i < res2.size(); i++) { const pl = res2.get(i); for (let j = 0; j < pl.size(); j++) { const p = pl.at(j); p2.push(p.get_smiles()); p.delete(); } pl.delete(); }
  log('template touches only the ketone of a keto-ester', p2.join(' | '));

  // 7. InChIKey for lookups
  const m3 = RDKit.get_mol('CC(=O)Oc1ccccc1C(=O)O');
  log('aspirin inchikey', RDKit.get_inchikey_for_inchi(m3.get_inchi()));
  m3.delete();

  fs.writeFileSync('results.json', JSON.stringify(out, null, 1));
})();
