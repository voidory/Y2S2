# Atlas (round 4, stage B): notes after building

Built file: `app/prototypes/round4/atlas.html` (one offline file, about 1.6 MB).
Rebuild:
```
node app/prototypes/round4/atlas/make_data.mjs     # data/cm2031.js, data/atlas.js from the two JSON files
node app/prototypes/round4/atlas/make_layout.mjs   # layout.js, from whichever atlas script index.html loads
python3 tools/inline_html.py app/prototypes/round4/atlas/index.html app/prototypes/round4/atlas.html
```
Checks (run from `app/`, where Playwright is installed): `shoot.cjs`, `collide.cjs`, `contrast.cjs`, `video.cjs`.

`PLAN.md` was written before building. This file records what each view now encodes and where the build moved
away from the plan or the brief.

## Data
- The build runs on the **real** `modules/CM2031/atlas.json` (stage A, 5 Dec, 130 reactions), loaded through
  `data/atlas.js`.
- `stub-atlas.js` (13 lexicon entries, stub tags) is kept. Swapping back is the one line in `index.html`:
  `<script src="data/atlas.js">` → `<script src="stub-atlas.js">`. Then rerun `make_layout.mjs` and the build.
- Content (items, lexicon, molecule SVGs) is the full `app/content/cm2031.json`.
- `dOx` drives the glyph's tilt (revision, 5 Dec). Where a C–C bond is made or broken, dOx is null and the class
  move on the functional-group map (first class out minus first class in) stands in. The first build tilted every
  glyph by the class move, which points the wrong way for 16 reactions: Pinnick tilted down two levels, NaBH₄ (keto
  ester → lactone) and both Birch reductions tilted up, because the first class in and out are different carbons. The
  functional-group tracks still draw the class move, and the readout's `axis` flag says when the two differ.
- Data fields read: `bands`, `detached`, `kind` (pseudo and overlay classes are never route ends), `note` (shown in
  the class readout), `provisional`, `flags`, `motif`, `glyph` (motif schematic text), `reagentClasses`.

## Legibility pass (5 Dec, after the user's "no run-on words")
- **Table cells (mechanism, reagent, the detached groups) are grids of aligned columns.**
  - Column width = the cell's widest item; 20 px between columns.
  - Two names can no longer sit side by side and read as one phrase ("Acetal → Imine", "Wittig HWE").
  - Cost: mechanism is 1168 px tall and reagent 1310 at the 1200 layout (were 1014 and 982).
- **Functional group: one line per class.** Its name sits in a class column and its reactions flow after it.
  - Before, a class name could sit mid-line among the previous class's reactions ("NaIO₄ cleavage epoxide Epox. open, base").
  - Classes that start no reaction share an "also here" line at the end of their level.
- **Flowing cells (functional group, motifs, trays):** 16 px between items, against 3 px between a glyph and its own name.
  - The page wraps at the reference width and stretches only the gaps, so the reserved lines always match.
- **Smaller fixes:**
  - row heads wrap inside their column;
  - "+" in names is set full-size with space around it;
  - label widths are measured with the page's own CSS.

## Routes (5 Dec, after the user's question about a freer map)
A fifth tab, `routes` (key 5), in `explore.js`. The layout is frozen by `routes(W)` in `make_layout.mjs` (`LAYOUT.routes`).
- **Why this shape, not a free graph.** The research I gave pointed to fixed positions (spatial memory needs stable places), arrows only near the focus (node-link diagrams of 40+ nodes are illegible all at once, but they suit path finding), and generation over viewing (building a map from memory beats studying one). So:
  - **grid:** compound classes sit in fixed places, with families across and oxidation level up, the same axes as the functional-group view;
  - **explore:** click a class. Its one-step arrows are drawn solid and its two-step arrows faint, in either direction ("what it becomes" or "what makes it"). Stroke width grows with the number of reactions. The readout lists each step with its reactions and reagents. "Practise its N" selects those reactions and returns to the functional-group view;
  - **route:** click a start, then a target. Every class path of up to 3 steps is listed with its reagents (12 at most), and pointing at a route in the list lights it alone on the map;
  - **recall (the quiz):** the arrows are hidden. Click every class you think the focus becomes (or comes from) in one step, then check. Hits are inverted, misses get a dashed box and their arrows are drawn dashed, and wrong picks are struck through. Scores are stored per class and direction (localStorage `recall`). "Next class due" takes classes never tried first, then the weakest last score, then the oldest.
- **Phone:** classes are listed by level, with a sticky panel above the list.
- **Checks:** routes nodes and heads were checked for overlap at 4 window sizes, key open and closed: none. Overflow: none at 390 px.

## What each view encodes
Every view places the same 130 items: an 18 px glyph plus the reaction's short name (13 px, 80% width; `make_data.mjs` makes the short names, all unique). Widths are measured in the browser (`measure.cjs` → `data/labelw.json`), and `make_layout.mjs` packs items into rows by those widths. Layouts are frozen at two reference widths of the map (940 px with the key open, 1200 px with it closed); the page picks the widest that fits and stretches x. A tall view scrolls under its sticky head (column heads, brackets, band legend).
- **Glyph:**
  - the tilt is the redox change at carbon (up = oxidation; steeper = 2 or more levels), or the class move where a C–C bond is made or broken;
  - a cross-bar means a C–C bond is made;
  - a ring means no example reaction;
  - an open head means one of its classes has no level;
  - stroke weight is mastery;
  - inverted means selected.
- **Mechanism:** rows are electron sources and columns are sinks (column heads use the data's `short`: H⁺, C–LG,
  E⁺, …).
  - Brackets name the Flynn & Ogilvie category wherever one category holds at least 60% of a column (or row).
  - Under the table, the 36 reactions with no single source and sink are grouped by the data's `detached`
    families: redox, radical, metal, mixed, not one reaction. Three entries whose family is not listed go to
    "not filed".
- **Functional group:** **rows are oxidation levels, CO₂ at the top** (a deviation, see below).
  - Within a row, classes run in band order (C–H, C=C/C≡C, arene, leaving group, C–O, carbonyl, nitrogen, sulfur,
    C–metal/C–P), with a short rule between bands.
  - Each class label is followed by the reactions that start from it (its first `from`), so a class's outgoing set
    is one cluster: "what X can become".
  - Selecting or pointing at reactions draws a track from each glyph to the label of the class it makes. Straight
    means the skeleton stays; an arc means a C–C bond is made; a loop means the same class. Width is audited marks.
  - The band legend at the top selects a whole family.
  - The axis notes say "Levels: Claude's table; check" and list the flagged choices (arene at 0, epoxide at 2,
    enone at 3).
- **Disconnection:**
  - tier 1 holds motifs whose name or short form contains "1,n", ordered by n (1,2-diO, 1,3-diO, 1,3-N,O,
    1,5-diC=O, 1,6-diC=O);
  - tier 2 holds the other 14 motifs, five per line;
  - tier 3 is no motif, split into "C–C made, no motif" and "FGI only".
  - Each cell is headed by the motif's short form and its schematic text from the data. The full name and the
    disconnection text are in the readout.
- **Reagent:** rows are the 13 reagent classes (filed by Claude, provisional). Columns are the highest oxidation
  level among the classes the reaction consumes or makes, so reading along a row reads a selectivity ladder.
  Column widths are fitted to the content.

## How switching works
- The four words in "Arrange by …" are the switch (keys 1–4).
- Glyph buttons persist: they are re-parented into the new view's slots and FLIPped with WAAPI. Each moves for
  560 ms, with onsets staggered by destination group in reading order over at most 240 ms.
- The old rules and labels fade out in 180 ms. The new ones fade in from 480 ms. Tracks fade in last.
- The whole switch takes under 900 ms. Under reduced motion, positions jump.
- The selection is a set of ids, so it persists across views; selected glyphs travel inverted.
- On the phone, the same glyphs fly between list forms. Those far off screen jump.

## Drill kinds
All the kinds below draw from the selected reactions, and every kind can appear in the ordering wheel's five
orders.
- **predict, reagent, rule:** the existing app items (self-marked, as in Index).
- **translate:** place a reaction in one of the other three views.
  - The five options come from neighbouring groups: the same row or column; the same class in or out, plus the
    same move with the C–C reading flipped; reagent classes sharing its column; the same tier.
  - The feedback draws the target view as a dot map, with your pick ringed.
- **route:** start and target classes 2–3 steps apart in the lexicon's class graph.
  - You pick one reagent per step. Plausible distractors include reagents that act on a neighbouring class.
  - It is marked against every path of up to 3 steps.
  - The feedback draws your path (and a shortest one, if you missed) on a small copy of the functional-group map.
  - It is labelled "Generic route, at the class level".
- **disconnect:** given the product, pick the motif, then the reaction that makes it. Both must be right.
  - Part 2 offers only one reaction with the key motif (the asked one). Every distractor makes another motif or none,
    so aldol, Knoevenagel and Henry can never be marked wrong for each other. The feedback lists the other reactions
    that make the motif.
- **Options are built in `drills.js`**, a pure module. `node drills.test.mjs` runs all 2328 translate and disconnect
  questions over 4 seeds and checks: one key, no distractor true in the asked dimension, no two options that read the
  same, no disconnect distractor with the key's motif. It fails with 123 breaches on the first build's rule.
- **Translate to mechanism** feedback explains the two carbon-nucleophile rows when the reaction sits in either.

## Deviations from the brief
1. **Functional-group view transposed:** levels are rows (y, up = oxidation), not x.
   - With 39 classes, an aligned band × level grid needed 530–780 px of height for a 500 px map, in either
     orientation (`make_layout.mjs` has the history).
   - Rows of levels with the classes flowing in band order fit in 392 px. They keep the level axis exact, and the
     glyph tilt then points the way the track goes.
   - The cost: bands are an order within each row, not aligned columns. The band legend gives the order.
2. **Functional-group arrows are drawn on demand, not all at once.**
   - All 81 class-to-class edges at once made a hairball (tried; the user rejected Ledger's clutter).
   - Tracks appear for the selection and for the glyph under the pointer.
   - This is detail on demand (Shneiderman). The drawn connection the user liked in Arrows is still the encoding;
     it is just not always on.
3. **Motif glyphs are text schematics** ("O=C–C–C–C–C=O", in mono), because that is what stage A supplies. Drawn
   structures would need SMILES per motif.
4. **Reagent view's second axis** (highest oxidation level touched) is my addition, to make the selectivity
   ladders visible. The brief named only the family.
5. **Phone readout:**
   - hidden when idle;
   - shows the tapped glyph or group otherwise;
   - the queue is in the ticket's count, not listed.

## Known weaknesses
- **The route graph is only as wide as the lexicon's examples.**
  - An arrow exists only where an example shows it. So aldehyde → alcohol has no one-step arrow (the NaBH₄
    example is on a ketone).
  - I exclude start/target pairs where a sibling class (same band and level) reaches the target in one step, and
    the prompt says so. But routes can still be class-level odd ("amide → lactone").
  - The data note says `from` lists the partner's lost groups, but in this version `from` holds only the
    substrate's groups (`fromPartner` is separate), so the code uses `from[0]` directly.
- **Recall marks against that same graph.** So it inherits both gaps. Missing arrows mean a correct pick is marked wrong (aldehyde → alcohol). Substrate-specific examples become class-level truths: "carboxylic acid → ketone" is expected because the decarboxylation example is a β-keto acid. The readout names the reaction behind every expected arrow, so you can see why, but the score still counts it. The fix belongs in the data: either `from` tags that name the real substrate class (β-keto acid as its own class or overlay), or extra examples (NaBH₄ on an aldehyde).
- **Partners count since 5 Dec.** `moves(r)` in `proto.js` adds partner → product to substrate → product, so CO₂, ylides, phosphonates, imines and acyl chlorides have outgoing arrows. With 14 entries added from the notes, 6 classes are left without one (phenol, thiol, thioether, lactone, anhydride, azo). Routes still chain class moves blindly: "R₂CO → R–X → ROH" through α-bromination and SN1 is a class path, not a synthesis.
- **Translate distractors can be synthetic class pairs** ("RCHO → (RCO)₂O, C–C bond made"). They are only ever
  offered as wrong answers, and never when the reaction's own from/to includes them. They are not claims about
  chemistry, but they are not lexicon reactions either.
- **Busy tracks:** a large selection in the functional-group view (20+ reactions) draws many tracks across labels.
  Labels sit on the ground colour above the tracks, so they stay legible, but the picture is busy.
- **Mastery is sample data**, hashed from the id; answers move an in-memory copy by the stated prototype rule.
- **Implementation text is kept out of the readout.** `make_data.mjs` moves sentences about SMARTS, RDKit, atom maps and counts out of 14 motif and class texts into a closed "data notes" disclosure.
- **Label widths are measured once** (`measure.cjs`). A font or short-name change needs `measure.cjs`, then
  `make_layout.mjs`, then the build. `collide.cjs` checks the result with real fonts at six window sizes (vertical
  scroll allowed, nothing outside the map across) and is clean.
- **Tall views scroll.** At 1366×660 mechanism is about 2.3 screens tall with the key open and reagent about 2.2.
  The heads stay; the rows below the fold do not. Closing the key (1200 px layout) shortens every view by 20–35%.
- **Phone question view:** after answering, the scroll that keeps the options in view can push the question's top
  under the header. This is inherited from Index.
