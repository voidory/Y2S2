# Atlas: plan (stage B, written before building)

> Built since: see `NOTES.md` for what changed on the real data (the functional-group view is transposed and its
> tracks are drawn on demand; the glyph tilt is the class move on the map, not `dOx`).

One set of reaction glyphs, four arrangements. This plan covers the research, each view's layout, the switching
motion, the drills, the phone forms and the data loading. The last section checks the plan for genericness, as
`round2/PLANS.md` did.

## 1. Research

Only pages I opened or whose abstracts I read are cited. Pages that would not open are listed at the end.

### Object constancy across layouts
- **Heer & Robertson 2007**, "Animated Transitions in Statistical Data Graphics", *IEEE TVCG* 13(6), 1240–1247
  ([PDF, author copy](https://homes.cs.washington.edu/~jheer/files/2007-AnimatedTrans-InfoVis.pdf); read via pdftotext).
  - Two experiments: animated transitions between related graphics beat static ones for tracking objects across
    the change. Simple staging (for example, axes first, then values) was preferred and lowered error.
  - Heavy multi-stage staging raised error: "it is preferable to minimize unnecessary motion than perform 'do one
    thing at a time' staging". They "recommend timing each stage around a full second".
  - Guidelines used here: maximise predictability, minimise occlusion, use simple (translation) transitions,
    stagger onsets "to reduce occlusion", and animate only when the two graphics share a data dimension.
    "Without a shared structure between graphics, animation may be ill-defined or misleadingly convey false
    relations", so then use a dissolve.
  - *I take:* the glyphs are the shared data (the same 130 reactions), so they move. The group labels and rules of
    each view are not shared, so they dissolve. One simple stage of motion: translation only, no rescaling. The
    brief's cap is 900 ms, shorter than Heer's 1 s per stage. Each glyph moves for about 560 ms, with onsets
    staggered by destination group over at most 300 ms. Glyphs never change size or shape between views, so
    nothing but position changes.
- **Bertin's reorderable matrix.** Périn, Dragicevic & Fekete 2014, "Revisiting Bertin Matrices", *IEEE TVCG*
  20(12) (DOI 10.1109/TVCG.2014.2346279; abstract read via the Consensus index). Bertin's goal was to "simplify
  without destroying" by encoding cell values visually and grouping similar rows and columns.
  - *I take:* a matrix view keeps each object and changes only which row and column it falls in. Here every view
    is a reordering of the same 130 objects, so switching views is Bertin's permutation made visible. Row and
    column heads summarise what they hold (weight = mastery), as Table did.
- **Small multiples.** "A series of similar graphs or charts using the same scale and axes, allowing them to be
  easily compared" ([Wikipedia, Small multiple](https://en.wikipedia.org/wiki/Small_multiple), quoting Tufte,
  *Envisioning Information*, 1990: "Compared to what?").
  - *I take:* the readout for one reaction shows four tiny copies of the four views, each with that reaction's
    place lit. This is the translation drill's answer key, always on screen.

### Keeping 130 small glyphs legible
- **Elmqvist & Fekete 2010**, "Hierarchical Aggregation for Information Visualization", *IEEE TVCG* 16(3)
  ([PDF](https://cs.au.dk/~elm/pdf/hieragg.pdf)). Six guidelines: G1 entity budget, G2 visual summary
  ("aggregates should convey information about underlying data"), G3 visual simplicity, G4 discriminability,
  G5 fidelity ("beware that abstractions may lie"), G6 interpretability.
- **Shneiderman 1996**, "The Eyes Have It" ([PDF](https://www.cs.umd.edu/~ben/papers/Shneiderman1996eyes.pdf)):
  "Overview first, zoom and filter, then details-on-demand."
- *I take:*
  - Labels are at group level only: row and column heads, class names, motif names, reagent families. No glyph
    carries a name on the map.
  - A group's summary is in its label: weight = marks-weighted mastery, stretch = marks (Index's rules). That is
    G2.
  - A glyph is a fixed 18 px mark whose shape carries two facts and whose weight carries mastery (below). G3, G4.
  - Detail is on hover or focus (and on tap on phone), in the readout. Empty groups stay drawn (G5: an empty cell
    is a fact, not hidden).

### The brief's two learning claims, checked
- **Ainsworth's DeFT.** Ainsworth 2006, "DeFT: A conceptual framework for considering learning with multiple
  representations", *Learning and Instruction* 16(3), 183–198 (DOI 10.1016/j.learninstruc.2006.03.001). I read the
  abstract (Consensus index) and a meta-analysis that summarises the framework: Rexigel et al. 2024, *Educational
  Psychology Review*, DOI 10.1007/s10648-024-09958-y.
  - The abstract: multiple representations "can provide unique benefits", but "this promise is not always
    achieved". The framework names three functions: complement, constrain, construct. Its design parameters
    include "the provision of support to translate between representations". The meta-analysis finds that
    benefits "primarily depend on the provision of appropriate support".
  - **The brief's version is too strong.** DeFT does not say multiple representations help *only* when the learner
    translates. Two of the three functions (complementing, constraining) work without translation. Translation is
    the extra task multiple representations impose, the one learners often fail at, and the route to the third
    function ("construct deeper understanding"). The design conclusion still holds: build the translation in as a
    drill and support it, rather than hoping view-flipping does it.
- **Spiro's cognitive flexibility theory.** Spiro et al. 1987 (technical report, University of Michigan
  repository; abstract read): "cases or examples in a conceptual 'landscape' are criss-crossed in a variety of
  directions, along multiple dimensions", aimed at transfer in **ill-structured** domains. Jacobson & Spiro 1995,
  *J. Educ. Computing Research* (DOI 10.2190/4t1b-hbp0-3f7e-j4pn; abstract read): the criss-crossing hypertext
  treatment "promoted superior knowledge transfer", while "the control treatment led to higher performance on the
  measures of memory for factual knowledge".
  - **Holds, with two limits.** (1) The theory is about ill-structured domains. Single reactions are fairly well
    structured; synthesis design is the ill-structured part, so the claim fits the route and disconnection
    drills best. (2) In the 1995 study criss-crossing cost factual recall. So the existing predict and reagent
    recall items stay in every session alongside the translate drills, as the brief already says.

### Could not open
- The UW IDL page for Heer & Robertson (404). The PDF opened.
- City/HAL copies of Bertifier (bot wall). Abstract only.
- Ainsworth's full text (Nottingham repository, 403; CORE and MIT OECS copies, 403). Abstract and a secondary
  summary only.

## 2. The glyph (the object that moves)
Every reaction in `atlas.json` is one glyph: an 18 × 18 px button, the same in every view.
- **Arrow** from what goes in to what comes out, left to right. Its **tilt is the change in oxidation level**
  (`dOx`):
  - rising 28° for +1, 50° for +2 or more (oxidation);
  - falling for −1 and −2 (reduction);
  - level for 0.
  - In the functional-group view, rightwards *is* oxidation, so the glyph is a small copy of its own move there.
- **A short cross-bar on the shaft = a C–C bond is formed** (`cc`): the skeleton grows.
- **`dOx` null** (not computed): a level arrow with an open head.
- **No example reaction** (the 8 explain-type entries): a small ring, no arrow, because there is nothing to draw.
- **Stroke weight = mastery** (1.3 → 3.4 px), Index's weight rule applied to strokes.
- **Selected = inverted**: an ink square, with the glyph in bone, as everywhere in Index.
- **Focus**: the vermilion focus ring. **Hover**: a 1 px ink outline, and the readout fills.

## 3. Frame (1366 × 660 is the binding size)
- **Top line (48 px):**
  - the view sentence: "Arrange by **mechanism** / functional group / disconnection / reagent". Each word is a
    button; the current one is set heavy, the others light, like Index's module switch.
  - "sample data", small.
  - CM2041 is left out.
- **Map** (all the space left): the current view, which never scrolls on desktop. The script checks this.
- **Readout**, at the map's right edge: a 288 px column with no box, divided off by one hairline. It holds plain
  type in three states:
  - **idle**: what position means in this view (one sentence per axis) and the glyph key;
  - **hover or focus on a glyph**:
    - the reaction's name and family code;
    - the reaction drawn small (RDKit SVGs from `cm2031.json`, with the reagent over the arrow);
    - its place in all four views, as four small multiples, each a dot map with this reaction lit and one line of
      words under it ("enolate → C–LG", "ketone → ketone, C–C formed", …);
    - every provisional field ends "filed by Claude, provisional";
  - **hover or focus on a group**: its name, reactions, marks and mastery, or "Nothing in this course sits here".
- **With a selection**, the idle readout's lower half becomes the queue: the first questions in session order. They
  FLIP when the order changes (Index's strip, turned vertical).
- **Ticket** (bottom, about 64 px): Index's sentence, "Enolates and Nu → C=O · 10 questions of 24 · interleaved ·
  Start". It keeps the length scrubber, the ordering drum (with the round-3 click fix) and one vermilion Start.

Desktop budget at 1366 × 660: 48 + map 540 + ticket 72. The map box is about 1030 × 540. Layouts are computed for a
**reference box of 1000 × 500**. At run time only the group rectangles are stretched to the real box. Glyph
packing inside a group is in fixed px, so a larger window gives the same picture with more air, never overflow.

## 4. The four views (positions computed once by `make_layout.mjs` → `layout.js`)

### Mechanism: electron source × electron sink
- **Grid.** Rows = `sources`, columns = `sinks`, in the order `atlas.json` gives. Ruled lines only, no boxes
  (Table).
- **Cells.** Each holds its glyphs, packed in reading order, sorted by functional group (`from` class, by
  oxidation level). So within a cell, glyphs run from the least to the most oxidised substrate.
- **Empty cells stay** as gaps.
- **Category regions.** Each sink column whose reactions are ≥60% one category gets that category's bracket
  above it; neighbouring columns with the same category merge. A source row ≥60% one category not already shown
  by a column gets a bracket in the left gutter. This is Table's rule, now computed. Reactions with a null source
  or sink (radicals, electron transfer, explain-type) go to a **detached row** under the table, one cell per
  category: Table's f-block.
- **Row and column heads**: weight = mastery, as Table.
- **Selection**: a glyph, a cell, a row head (one source), a column head (one sink) or a bracket (one category).

### Functional group: oxidation level (x) × class bands (y)
- **Nodes.** Columns = oxidation level of the functional carbon, 0 → 4, plus a narrow "—" column for classes with
  `ox: null`. Bands = `band`, in the order CH, π, O, N, X, S, arene, then any others. Each class is a node set as
  type (its `short`), at its column and band. Classes sharing a cell stack.
- **Edges.** Reactions are drawn arrows from class to class (first `from` → first `to`; further pairs are
  listed in the readout).
  - **Straight** when `cc` is false. A horizontal run is a pure redox change.
  - **An arc over the top** when `cc` is true. The reaction leaves the plane of functional-group interconversion
    because the skeleton changes.
  - **A loop on the node** when from = to (for example an α-alkylation: ketone → ketone, C–C).
  - Track width = summed marks (Arrows' ribbons), in a light ink track.
- **Glyphs** sit on their edge as beads, packed across the edge's midpoint (the arc's top, the loop's top). The
  script nudges a bead cluster along its edge if it collides with another.
- **Not placed:** the 8 explain-type reactions have no classes. They gather in a tray at the bottom right ("No
  example reaction, so no place here"), not hidden.
- **Selection:**
  - a node = its **outgoing** reactions ("what can this class become": the substrate reading);
  - a band label = everything from that band's classes (the "family of compounds" reading);
  - an edge = the reactions on it.

### Disconnection: the motif the reaction creates
- **Grid of motifs**, in three tiers:
  - **Tier 1, two groups 1,n apart:** motifs whose name gives "1,n" (1,2-, 1,3-, 1,5-…) sit in columns ordered
    by n. Position = the distance between the two functional groups, which is what you count when you
    disconnect.
  - **Tier 2:** the other motifs (cyclohexenone, α,β-unsaturated carbonyl, alkene from C=O…), in `atlas.json`
    order.
  - **Tier 3, no motif:** two cells, "C–C bond made, no listed motif" (`cc` true) and "functional group change
    only (FGI)" (`cc` false). This is the disconnection student's first question: is this a C–C disconnection or
    an FGI? Explain-type reactions go to the tray as above.
- **Each motif cell** shows its schematic (`glyph` if given; otherwise its `short` in type) and name.
- **Selection:** a cell, a tier label or a glyph.

### Reagent: reagent family × the highest oxidation level touched
- **Rows** = `reagentClasses`, set as Index's typographic list: big names, weight = mastery, stretch = marks.
- **Columns** = max(ox of `from`, ox of `to`), 0 → 4, plus "—".
  - For hydrides this is where they start (NaBH₄ stops at ketones, ox 2; LiAlH₄ reaches esters, ox 3).
  - For oxidants it is where they stop (PCC at the aldehyde, Pinnick at the acid).
  - So reading along a row is reading the selectivity ladder the one-mark boxes test. For non-redox reagents it
    is the level of the carbon that reacts.
- **Selection:** a row (family), a column head (an oxidation level) or a cell.

### What every view shares
- **Empty groups are drawn.**
- **Group labels never sit on glyphs.** `collide.cjs` checks label × label, label × glyph and glyph × glyph at
  1280 × 700, 1366 × 660, 1440 × 900 and 1920 × 1080.

## 5. Switching (the skill being trained)
- **Trigger.** Tap a word in "Arrange by …", or press 1–4.
- **Staging** (simple, one stage of motion, in Heer's sense):
  - **0–180 ms:** the old view's rules and labels dissolve (opacity).
  - **60–860 ms:** every glyph translates (FLIP: measure, apply the inverse transform, release) from its old slot
    to its new one. Each lasts 560 ms with Index's ease. Onsets are staggered by destination group, in reading
    order of the new view, spread over ≤ 300 ms, so a group lands together and paths overlap less.
  - **480–860 ms:** the new rules and labels dissolve in, drawn rules first.
  - Total under 900 ms.
- **Selection persists** (it is a set of reaction ids). Selected glyphs travel inverted, so "everything from the
  enolate row" visibly scatters into, say, ketone → ketone loops and arcs.
- **The readout keeps its subject**, and its small multiples switch which one is "current" (the heavy frame).
- **Reduced motion:** positions jump, labels swap, nothing animates.

## 6. Sessions and drills
**Pool for the selected reactions** (Claude-written drill items from `cm2031.json`, labelled as such):
- **predict** (`ask: product`);
- **reagent** (`ask: reagent`);
- **rule** (`ask: rule`, explain-type);
- **translate**, one per reaction with an example. The target view is one of the three views *not* open now,
  chosen by a seeded hash, so it varies.
- **disconnect**, one per reaction with a motif;
- **route**: one per selected reaction that lies on a 2–3-step path in the functional-group graph, capped at one
  route per three reactions.

**Order.** Index's five orderings and length scrubber. Within one reaction: predict before reagent, before
translate and disconnect, since the later ones show the product.

**Question view:** Index's ink morph from the first glyph, the session line, the keycaps and the feedback block.
- **Predict:** as Index. Reactants, reagent over the arrow, dashed box; Space reveals, the product draws itself;
  1/2 self-mark. The feedback holds the change, the rule, `differs` ("≠ The key…; Write: …") and "Seen in".
- **Reagent:** reactants → a dashed box *over* the arrow → product. "Write the reagents, then reveal". Reveal sets
  `exReagent` and the general reagent text; then 1/2.
- **Rule:** the prompt as set type, a dashed "answer on paper" box, reveal, the answer and rubric, 1/2.
- **Translate** (machine-marked):
  - The question: the whole reaction, then "Where does it sit by **<view>**?"
  - Up to five options (A–E), from that view's groups, picked from neighbours of the right one:
    - mechanism: same row or same column;
    - functional group: same `from` class or same `to` class;
    - reagent: reagent classes that share an oxidation-level column;
    - disconnection: the same tier.
  - Options are set at their map typography.
  - The feedback draws the target view as a dot map, with the right place filled and your pick ringed, plus
    "filed by Claude, provisional" where the field is provisional.
- **Route** (machine-marked, labelled "Generic route, at the class level. Real past-paper targets come later as a
  private pack."):
  - The sentence "Start: **primary alcohol**. Target: **ester**. In 2–3 steps."
  - At each step, up to five reagent options for the reactions that leave the current class: every option on a
    valid path, plus distractors leaving the same class. After a pick, the class it leads to is set as the next
    word of the sentence.
  - Right if the target is reached within the step limit, by any path (all paths are enumerated).
  - The feedback draws the functional-group map small, with your path in heavy ink and, if you missed, one
    shortest valid path dashed. "N routes reach it in ≤3 steps."
- **Disconnect** (machine-marked):
  - The product alone. Part 1: "Which motif?" (A–E, with schematics).
  - Part 2: "Which reaction makes it?" (A–E, reaction names: ones with the same motif first, then same-tier
    neighbours).
  - Right only if both are right. The feedback shows the whole reaction.

**Keys:** A–E pick, Space reveal, 1/2 self-mark, Enter next, Esc back to the map (the ink returns to the first
glyph).

**Results.**
- The ink returns to the open view. The session's glyphs re-weight one by one (stroke 420 ms apart), with a
  one-off ring pulse. Their group labels re-weight after them.
- The ticket says "7 of 10 right"; the readout lists every question ✓/✗.
- "Again, misses only".
- The prototype rule (+0.10 / −0.05) is stated, as in Index.

## 7. Phone (390 px): a list form of each view, same glyphs, same morph
- **Top:** the view sentence on two lines (t3). Below it, the map as a scrolling list:
  - a **level-1 head** per row, band, tier or reagent family (t4, weight = mastery, tap = whole group);
  - **level-2 lines** under it, per cell, node, motif or column: label at left, glyphs wrapping at 28 px pitch
    (touch targets 28 × 36 px with padding).
- **Switching** still FLIPs: glyph slots are measured from the list, and glyphs fly within the scroll content.
  Off-screen ones travel too, but only those within 1.5 screens animate. The rest jump.
- **Readout:** a one-line strip above the ticket. Tapping a glyph selects it *and* fills the strip. "More" opens a
  sheet with the drawing and the four small multiples.
- **Question view:** Index's phone form.

## 8. Data and loading
- `app/content/cm2031.json` → `data/cm2031.js` (`window.CM2031 = …`), written by `make_data.mjs`.
- `atlas.json`:
  - Now: `stub-atlas.js` (`window.ATLAS`, labelled STUB). 13 real lexicon entries with stub tags, each flagged
    `stub`.
  - Later: `data/atlas.js`, written by `make_data.mjs` from `modules/CM2031/atlas.json` when it exists.
- **The swap is one line** in `index.html`: `<script src="stub-atlas.js">` → `<script src="data/atlas.js">`.
  `make_layout.mjs` reads whichever atlas script `index.html` loads. The build is then `make_layout` + inline.
- **Progress:** sample mastery per reaction, deterministic from a hash of the id (some unseen), labelled "sample
  data" once. Answers change an in-memory copy.

## 9. Checks
- `shoot.cjs`: shots at 1440 × 900, 1366 × 660 and 390 × 844, of:
  - each view;
  - a selection carried across a switch;
  - each drill, before and after answering;
  - results.
- It also checks that the map does not overflow its box, that there is no horizontal overflow at 390, no console
  errors and no external requests, and that wheel clicks work.
- `collide.cjs`, `contrast.cjs`, and `video.cjs` for a captioned 45–60 s `demo.webm`.

## 10. Genericness review (what I changed in this plan because it would come out generic)
- **View tabs.** The first idea was a segmented control, four tabs over the map: a dashboard. Now one sentence
  whose words are the controls, in the same voice as the ticket.
- **The glyph.** The first idea was a dot, or a dot with a coloured category: a scatterplot of the course,
  colour-coded, with a hue per category as in Lines. Now the glyph is a drawn arrow whose tilt and cross-bar are
  chemistry (redox change, C–C formation), and whose weight is mastery. No category hues: position carries the
  category in the mechanism view, which is the point of switching.
- **The readout.** As first drafted it was a "details panel" card on the right with a header and close button.
  Now it is a margin of plain type with no box. Its idle state explains the axes, so it is never empty chrome,
  and its rich state is four small multiples, the one place translation is shown before it is tested.
- **The functional-group view** risked the generic "reaction map" hairball (Iverson's roadmap, which Arrows
  rejected). Pinning x to oxidation level and y to band makes the geometry mean something: horizontal = redox,
  vertical = interconversion at the same level, arc = the skeleton grows. It is laid out by rule, not by force.
- **The disconnection view** was a plain grid of motif tiles, a row of equal cards. Now the tiers carry meaning:
  1,n by distance, then other motifs, then the C–C/FGI split. Cells are ruled, not tiled.
- **Motion.** No ambient loops. The only big motion is the switch, which is the thing being trained. Everything
  else is Index's: sweeps, re-weighting, the ink morph.
- **Removed** from my first sketch:
  - a minimap in the corner (the small multiples in the readout do that job);
  - per-view colour themes;
  - a "shuffle positions" easter egg.
