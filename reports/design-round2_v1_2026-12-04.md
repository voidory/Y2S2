# Design round 2 — v1 (4 Dec 2026)

## What was asked
After round 1 (`reports/design-survey_v1_2026-12-03.md`), the user asked for:
- two professional-quality designs that lean into the chunk structure;
- training sessions built from any grouping, e.g. only π electrophiles or only enolates;
- Site plan's visual progress tracking and Electron flow's grouping;
- more dynamic, interactive motion;
- local HTML files that open in the Claude app.

They rejected:
- Flow's and Essay's layouts, as too AI-like;
- Ledger, as too cluttered.

## How it was done
- `app/prototypes/round2/BRIEF.md` sets the requirements shared by both designs:
  - screens: map with session builder, grouped navigator, three question kinds, results;
  - session orderings: by group, weakest first, due, shuffled, interleaved;
  - the banned AI-like patterns;
  - the motion rules;
  - the checks.
- `PLANS.md` holds both plans, written and reviewed for genericness before building.
- `round2/data.js` gives every CM2031 entry a category, an accepted second category and a note.
  - The filing is Claude's and provisional. Check hydride reductions, diazonium chemistry and haloform before relying on it.
- `tools/inline_html.py` inlines CSS, fonts and scripts into one HTML file per design.
  - Tested with every network request blocked: no external requests, fonts load.

## Results
Both designs passed after one fix round each.

| | concept | progress shown as | session builder | fix round |
|---|---|---|---|---|
| **Plan** (`round2/plan.html`) | Architect's drawing: categories are wings, families are rooms sized by marks | one hatch line per attempt; weight = mastery; fades when not visited lately; revision cloud for an open slip | highlight rooms (tap, wing name, or CAD drag window); title block with drawn ordering boxes, scale bar, red stamp; session drawn as a numbered red route | maths no longer breaks at "("; route laid out in readable bands; lighter highlighter; phone label clash; touch hint |
| **Index** (`round2/index.html`) | Typographic index: the type is the data | family name weight = mastery (300 → 900); category width = marks; attempt ticks and a due ring | tap rows to invert; tap category twice for all; one sentence ("Enolates and Nu → C=O · 10 questions · interleaved · Start") whose words are the controls; queue strip reorders live | heavier minimum weight; solid grey for empty families; ordering menu anchored to its word; one-category warning; one-line squeezed bands on phone |

Remaining weaknesses, from each design's `NOTES.md`:
- **Plan:**
  - At 20+ stops the route gets busy.
  - The touch hint shows once per browser.
  - The layout is frozen, so new families need a hand-placed slot.
- **Index:**
  - Weight and width animations move layout, so the entrance may stutter on a slow phone.
  - The open ordering menu covers the first line of the phone sentence.

## Next, once a design is chosen
1. Port it onto `main.js`/`model.js`.
2. Add a scope filter to `pickNext`/`rank` so sessions can be built per group.
3. Move per-entry category into the lexicon after the user has checked the filing.
4. Merge to `main` only after the user agrees.
