# Round 4: Atlas — one set of reactions, four arrangements

## Why
The user's goal (4 Dec):
- be able to do "propose your own synthesis" questions;
- master them, along with the module skills, before the semester starts, so CM2031 can become a maintenance module while they spend most of their time in the lab.

Synthesis is 13% of audited CM2031 marks (58 marks in 7 of 12 papers). It is a chain of the single reactions that the product and reagent boxes test (57%). So one structure that trains both is the target.

The idea, which the user accepted:
- **The reactions are the objects.** Each lexicon entry is a small arrow glyph, from what goes in to what comes out.
- **The arrangements are views.** The same glyphs are arranged by mechanism, by functional group, by disconnection and by reagent.
- **Switching views animates every glyph to its new place.** That switching is the skill being trained.

Two research findings shape this. Both are from memory and should be checked in research:
- Ainsworth's DeFT framework: multiple representations help only when the learner translates between them.
- Spiro's cognitive flexibility theory: crossing the same material from several directions builds transfer.

So the drills must ask you to translate between views ("where does this reaction sit in the other view?"). Being able to flip views is not enough.

## The four views

| view | arranged by | trains | built from (round 3) |
|---|---|---|---|
| **Mechanism** | electron source × electron sink (Flynn & Ogilvie categories as regions) | why a reaction happens; grouping by pattern | Table's grid: visible gaps, row and column selection, corner readout |
| **Functional group** | compound classes laid out by oxidation level of the functional carbon (x), in bands by class (y). Reactions are arrows between classes. | forward synthesis: what turns this class into that one | Arrows' drawn connections (ribbon width = marks) and Lines' clean straight runs. A horizontal move here *means* a redox change, which justifies the straight lines. Reactions that form C–C bonds change the skeleton, so they are drawn differently. |
| **Disconnection** | the motif a reaction creates in its product (1,3-dioxygenated, 1,5-dicarbonyl, cyclohexenone, α,β-unsaturated carbonyl, alkene from C=O, …) | working backwards from the target | a grid like Table's; the motif is drawn as a small schematic glyph |
| **Reagent** | reagent family (hydrides, bases, oxidants, organometallics, acids, …) | the selectivity ladders the one-mark boxes test | Index's typographic list |

**Interpretation, stated to the user:** "substrate" (what a class of compound can become) and "family of compounds" (e.g. all carbonyl derivatives) are both readings of the functional-group view: a node's outgoing arrows, and a cluster of nodes.

## Data: stage A (`tools/build_atlas.py` → `modules/CM2031/atlas.json` + `atlas.md`)
Computed from `modules/CM2031/lexicon.json`: 130 entries, 122 of which have example reaction SMILES (`ex`).
- **Machine-derived wherever possible.** Functional-group classes, the change in oxidation level, whether a C–C bond formed, and whether a motif is present all come from RDKit and SMARTS on the example reaction.
- **Claude's tags.** Source/sink and reagent class are flagged `provisional`. Seed them from `app/prototypes/round3/table/tags.js` and `arrows/tags.js`, and check the two against each other.
- **Motif check.** Every motif tag must be matched in that entry's example product. A tag the SMARTS doesn't confirm is listed in `atlas.md` as unconfirmed.
- **Review list.** `atlas.md` lists every entry with its tags and every rule used, so the user and Claude can check them.

**Schema (the contract for stage B):**
```
{
  note, built,
  fg:      [{id, name, short, ox: 0..4 | null, band: "CH"|"pi"|"O"|"N"|"X"|"S"|"arene"|..., smarts}],
  sources: [{id, name, short}],
  sinks:   [{id, name, short}],
  cats:    [{id, name}],                       // the five pattern categories, as in round 2
  reagentClasses: [{id, name}],
  motifs:  [{id, name, short, smarts, disconnection, glyph?}],
  reactions: [{
    id, name, family, skill, cat, chunk,        // chunk = app chunk id, e.g. "CM2031/Q7"
    marks,                                      // the chunk's audited marks ÷ its entries (stated rule)
    from: [fg ids], to: [fg ids],               // functional groups consumed / formed (computed)
    dOx: int | null, cc: bool | null,           // change in oxidation level; C–C bond formed (computed, with overrides listed)
    source, sink, reagentClass, motif: id | null,
    items: [item ids in app/content/cm2031.json],
    ex, exReagent, reactants, products,
    flags: [strings], provisional: [field names]
  }]
}
```
The 8 entries without `ex` (explain-type) keep `from`/`to` empty and appear only in the mechanism and reagent views.

## UI: stage B (`app/prototypes/round4/atlas/` → `round4/atlas.html`)
- **Base.**
  - Start from Index (`round2/index`): motion language, palette, type, the ticket sentence, the question view, results.
  - Take the improvements made in round 3: the ordering-wheel click fix (from `round3/lines/proto.js`), the minimum sizes (names ≥ 14 px desktop, heads ≥ 15 px), the corner readout, one-time gesture hints, the collision-check script.
- **Content.** The full CM2031 pack, not the 35-entry sample.
  - `app/content/cm2031.json`: 252 items, 130 lexicon entries, and 202 molecule SVGs keyed by SMILES.
  - Plus `atlas.json`, both loaded as data scripts.
  - CM2041 is out of scope this round. Leave its module switch out, or keep Index's CM2041 view unchanged.
- **The view switch.** One sentence: "Arrange by **mechanism** / functional group / disconnection / reagent".
  - Switching animates every glyph to its new place with FLIP, staggered by group, under 900 ms. Respect reduced motion.
  - Selection persists across views. Select "everything from the enolate row" in mechanism, switch to functional group, and see where those reactions land.
- **Sessions.**
  - Select in any view (a group, a row or column, a node's outgoing arrows, a motif, a reagent family), then use the ticket.
  - The pool is the app items of the selected reactions, plus the new drill kinds below.
- **New drill kinds.** All are machine-marked from `atlas.json` unless stated.
  1. **Translate.** Shown a reaction (drawing and reagent), place it in another view: choose its mechanism cell, its from → to classes, its reagent class, or its motif. Up to 5 options, drawn from neighbouring groups so they are plausible.
  2. **Route.** Given a start class and a target class, 2–3 steps apart in the functional-group graph, pick reagents, one per step.
     - Mark it against every path in the graph, not one key.
     - Show the path you took on the map afterwards.
     - Label it as generic, at the class level. Real past-paper targets come later as a private pack.
  3. **Disconnect.** Shown an example product, pick the motif and the reaction that makes it.
  4. Existing **predict / reagent** items stay, as in Index.
- **Results** animate progress on whichever view is open, as Index re-weights names.
- **Honesty.**
  - Every provisional tag says so in the readout ("filed by Claude, provisional").
  - Empty groups are shown, not hidden.
  - Generic class-level routes are labelled as generic.

## Shared rules
All of `round2/BRIEF.md`'s rules still hold, along with round 3's lessons:
- **No AI-look.** No pills, cards, shadows, gradients, eyebrows or emoji. One action colour, `#b82a10`. Information in ink. WCAG AA, checked by script.
- **Legible at laptop windows.** 1280×700 and 1366×660 must show the full view, not a fallback.
- **Phone at 390 px.** No overflow, and every view is usable by touch. A list form of each view is fine.
- **Frozen layouts per view.** Positions are computed once into `layout.js` by a script, not reflowed.
- **Offline single file.** Build with `python3 tools/inline_html.py app/prototypes/round4/atlas/index.html app/prototypes/round4/atlas.html`.

**Checks:**
- Shots at 1440×900, 1366×660 and 390×844.
- A collision script.
- No console errors and no external requests.
- A captioned `demo.webm`, 45–60 s. It must show selecting in one view and switching to see where the selection lands, plus one drill of each new kind.

Do not commit. Never invent chemistry: every reaction comes from the lexicon, and every tag is computed or flagged.
