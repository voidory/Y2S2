# RDKit check for CM2031 — v1 (2 Dec 2026)

Decision 4 called for an early test of the chemistry pipeline before any CM2031 build. This is that test, run in Node with no interface work. Script: `tools/rdkit_spike.cjs` (RDKit.js 2026.9.2; Python RDKit 2026.09.3 for cross-checks).

## Bottom line
- **It works for everything CM2031 drills need:** reading drawn answers, marking them with part credit, drawing structures, and locating atoms for curved arrows.
- **Recommended architecture:**
  - Draw every structure *at build time* with Python RDKit and ship the SVGs in the content pack. Viewing then needs no 7.4 MB library, and the single file still opens offline.
  - Load RDKit.js only when a drawing drill opens, from jsDelivr at a pinned version. Offline, those drills fall back to self-marking.
- **The editor (JSME or Ketcher) is still undecided.** That is interface work, so I left it for you.

## What was tested

| need | result |
|---|---|
| Same molecule written differently (OCC vs CCO; Kekulé vs aromatic benzene) | Recognised as equal |
| Stereo: one enantiomer written two ways; R vs S; E vs Z | Equal / different / different, all correct |
| Part-credit marking, matching how CM2031 boxes are marked | Four grades from one comparison: exact; right skeleton but stereo wrong or missing; same formula but different connectivity (a regiochemistry or skeleton error); different compound. Also detects unreadable input. |
| Drawing a molecule as SVG with a transparent background | About 5 KB per molecule |
| Atom positions for curved-arrow overlays | Recoverable from the SVG: each bond path is tagged with the indices of its two atoms and has pixel endpoints, which located 9 of 9 atoms in acetophenone. Atoms with no bonds (lone ions) will need the molblock coordinates instead. |
| Reaction drawings | They work, but reagents render as structures (Na⁺ BH₄⁻) and the molecules come out small. Better: draw each molecule separately and lay out the arrow and reagent text ourselves, as exam boxes do. |
| Reaction templates that generate fresh examples | A ketone-reduction template turns cyclohexanone into cyclohexanol, and on a keto-ester it reduces only the ketone, so selectivity can live in the template. This is the CM2031 counterpart of the CM2041 number generators. |
| InChIKey | Works, for de-duplicating and looking up compounds. |

## Caveats
- **My own test was wrong once,** and RDKit caught it. I wrote two SMILES I believed were the same (R)-butan-2-ol; they were R and S, which Python RDKit confirmed with CIP labels. Hand-written stereo is error-prone, so every stereo answer in the lexicon and items should be machine-checked. This is now a rule for the content work.
- **Templates need tests.**
  - Each needs a test with expected products.
  - Duplicate products from symmetric matches have to be removed.
  - Stereo outcomes (inversion in SN2, anti addition) are not automatic and need explicit templates or curated examples.
- **Size:** RDKit_minimal.wasm is 7.4 MB. Embedding it in `index.html` would make the file about 10 MB, so it should load on demand.
- **Mechanism input is still the hard part.** RDKit draws and locates atoms, but recording which arrow you drew, from where to where, needs an interface. As agreed, timed practice keeps paper drawing plus self-marking, and the app shows the key mechanism.
