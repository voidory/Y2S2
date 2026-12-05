# Design round 4: Atlas, one set of reactions in four arrangements — v1 (5 Dec 2026)

Built file: `app/prototypes/round4/atlas.html`, one offline file of 1.8 MB. Video: `app/prototypes/round4/atlas/demo.webm`.
Brief: `app/prototypes/round4/BRIEF.md`. Build notes: `app/prototypes/round4/atlas/NOTES.md`.

## What it is
- **The objects.** All 130 lexicon reactions are small arrow glyphs, each with its short name.
- **The four arrangements:**
  - **mechanism:** electron source × sink;
  - **functional group:** rows are oxidation levels, with classes in band order within a row;
  - **disconnection:** the motif the reaction leaves in its product (1,n motifs first);
  - **reagent:** reagent family × the highest oxidation level the reaction touches.
- **Switching.** Keys 1–4 (or the words) fly every glyph to its new place.
  - A selection made in one view stays lit in the others, so you can see where "the enolate row" lands by functional group or by reagent.
- **Drills.** The selection builds a session with the existing product, reagent and rule items, plus three new kinds:
  - **translate:** place this reaction in another view;
  - **disconnect:** which motif, then which reaction makes it;
  - **route:** start class to target class in 2–3 steps, marked against every path in the lexicon's class graph; labelled generic.

## This revision (the builder ran out of usage mid-way; I finished it)
1. **Every reaction is readable.**
   - Each glyph has its short name at 13 px, in rows packed by widths measured in the browser.
   - Tall views scroll under a sticky head (column heads, brackets, band legend). The key column collapses, and the map then switches to a wider frozen layout.
   - Collisions: none, across 4 views × 6 window sizes (1280×700 to 1920×1080).
2. **Disconnect no longer marks right answers wrong.**
   - Part 2 offers only one reaction with the key's motif. Every distractor makes a different motif or none.
   - The feedback names the other reactions that make the same motif (aldol ↔ Knoevenagel ↔ Henry …).
   - The options now come from one module, `drills.js`. `drills.test.mjs` runs all 2,328 questions and passes. With the old rule it reports 123 breaches.
3. **Two carbon-nucleophile rows.**
   - "Carbon nucleophile" now carries the subtitle "C–M, C≡C⁻, CN⁻, ylides, dithiane anion. Not enolates: they have their own row".
   - Translate feedback explains the split whenever the reaction sits in either row.
4. **No SMARTS or RDKit wording in the readout.** It sits behind a closed "data notes" disclosure.
5. **Disconnection cell heads** show the motif, its schematic, and one line of what its reactions do.
6. **Fixed during checks:**
   - The column heads were invisible: a class-name clash with the screen-reader-only class.
   - Pointing at a glyph pushed the whole map down 38 px. A header line grew, and the pointer then landed on a different glyph.
   - The phone list overprinted names.
7. **Glyph tilt now means redox (my change, beyond the brief).**
   - **Before:** the tilt showed "first class in → first class out" on the functional-group map. That points the wrong way for 16 reactions: Pinnick tilted down two levels, while NaBH₄ (on the keto-ester example) and both Birch reductions tilted up.
   - **Now:** the tilt is the RDKit redox count at carbon. Where a C–C bond is made or broken, that count is undefined and the class move stands in.
   - The functional-group tracks still show the class move.

## Checks run on the built file
- `shoot.cjs` at 1440×900, 1366×660, 1280×700 and 390×844:
  - no console errors, no external requests, no horizontal overflow;
  - every drill kind answered;
  - smallest names 14–16 px, heads ≥ 15 px.
- `collide.cjs`: clean at 6 sizes.
- `contrast.cjs`: every colour pair and rendered text passes AA, including the new 13 px names, subtitles and motif lines.
- `drills.test.mjs`: the rule holds.
- `npm test` (the app): passes.

## Weak points (my view)
- **Heights.** With the key open at 1366×660, mechanism is about 2.3 screens tall and reagent about 2.2, so you scroll for the lower rows. Closing the key cuts this by 20–35%.
- **Functional-group tracks get busy** for selections of 20+ reactions.
- **The route graph** is only as wide as the lexicon's examples. For example, aldehyde → alcohol has no one-step arrow, because the NaBH₄ example is on a ketone.
- **Mastery on the map is sample data**, until this is ported into the app.

## Needs your chemistry check (from `modules/CM2031/atlas.md`)
These decide how drills are marked, and they are Claude's provisional filings.
1. **Oxidation table.**
   - Arene at 0 is the shakiest choice. It makes Birch read as a move up on the map, although the redox count is −1.
   - Enone at 3 and epoxide at 2 are flagged too.
2. **Source/sink calls where the two earlier seeds disagreed:**
   - SOCl₂: sink C–LG rather than S;
   - SN1: lone-pair source;
   - enolate alkylations: C–LG sink rather than E⁺;
   - Michael: enolate source;
   - eliminations: H⁺ as the sink, C–LG as a second sink;
   - the hydride ladder, filed by me as H⁻ → C=O.
3. **Five `C–H` fallbacks:** benzylic oxidation, Clemmensen, Wolff–Kishner, Bu₃SnH and NBS. Check that "C–H" is the right reading for their from/to class.
4. **Three motif tags that stretch the motif:**
   - Henry is filed under α,β-unsaturated carbonyl (its product is a nitroalkene);
   - hetero-Michael is filed under β-substituted (via a C–N bond);
   - epoxide opening is filed under 1,2-dioxygenated (the product was already 1,2-dioxygenated as the epoxide).

## Decision for you
Is Atlas the structure to port into the app? If yes, the agreed order follows:
1. port it;
2. a scope filter in the scheduler;
3. private past-paper pack;
4. timed-paper mode;
5. ranking and synthesis drills;
6. offline fonts;
7. private repo plus Pages.

Merging to `main` waits for your go-ahead.
