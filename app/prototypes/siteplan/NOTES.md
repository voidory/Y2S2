# Site plan (direction A)

## The idea
The module structure is drawn as a building plan in one ultramarine ink on lilac-grey paper, so the "mind" is a memory palace with fixed rooms.
CM2031 is Level 1: wings by pattern of electron flow (σ electrophiles, π electrophiles, π nucleophiles, acid–base, an annex for redox, radical and organometallic), a room per lexicon family, a numbered fixture per entry. CM2041 is Level 2: thermodynamics, kinetics and surfaces wings, room area ∝ audited marks. The stair sits in the same place on both levels and takes you between them.
You play it with a section line: a full-width slide rule you drag over the plan. It cuts a row of rooms and a caption strip says what it cut. Clicking a room zooms into it, and a key plan in the corner shows where you are. Fixtures open as drawing sheets with a title block.

## Borrowed from
- siteplan.lidofestival.co.uk: one ink on pale paper; the full-width ruler bar with ticks that scrubs across the map. Here it is an architect's section line (A–A markers at each end), and its ticks are plan coordinates that follow pan and zoom.
- studio12.paris: the small floor plan that shows where you are. It is the key plan in the corner when zoomed, and the key plan in every sheet's title block.
- archiveforspace.com: seeing other levels from where you stand. These are the level thumbnails top right (each one is a real miniature of that level's plan), plus the stair.
- Drawing-office conventions: double-line walls with door swings, dashed outlines for "proposed" (chunks with no family yet), a revision cloud with a △1 tag for an open slip, and a title block.

## What it shows (all from FIXTURE)
- Home: both levels, switch top right or through the stair. Hatching means one diagonal per attempt, heavier when the mean score is higher, from `sampleProgress`. The title block labels it as sample data. Untouched rooms are faint outlines, never greyed.
- Practice: `cm2041.items[0]` (and items[1] in room T4). The prompt is the largest type on the sheet. There is a guided step (`steps`) with its own check, a hidden formula (`hint`), the answer box with unit, and Check. Slip numbers give "Your number fits a slip: …", the fix and "Not this one" in ink with a left rule. The worked example is behind a reveal.
- Lexicon: every entry opens from its fixture. `e2-zaitsev-hofmann` shows reactant → `above` → product, reagent, change, rule, both `differs` blocks (black ≠ badge with the evidence type and source) and "Seen in".
- Action colour: vermilion (#d6361b, the drawing office's red pen) for everything you can press or drag: the rule's grip, Check, links, room hover. Information (diagnosis, ≠, open slip) stays in ink.

## Judgement calls to check
- "Nu → arene" (diazonium family) is placed in the π-electrophiles wing because its arrow says a nucleophile attacks the arene. Please confirm, or move it to the annex.
- Acid–base has no lexicon family in the fixture, so its wing holds one dashed "proposed" room for chunk Q1. The 12 other chunks with no family in the fixture (I2, I3, I7, I8, I9, I11, I12, I15, Q3, Q5, Q7, Q10) sit as lockers in a "Store" and are not assigned to wings. Placing them is a chemistry decision I left open.
- CM2031 rooms carry no marks of their own (families cut across chunks). Room hatching sums the attempts of the chunks its entries come from, so it is an approximation.

## What I would cut or change
- Freeze the coordinates. Rooms are laid out by a squarified treemap from marks and entry counts. That is deterministic, but it would move rooms if the audit changes, which breaks a memory palace. Once the plan is liked, store the rects.
- With the full lexicon (17 reductions, 15 carbonyl entries) fixtures need two sizes, or rooms sized by entries across the whole level, not within a wing. CM2031 wing sizes are hand-set, not proportional.
- Phone: the whole level fits at about 0.37×, so room names are hyphenated and cramped. The section-cut list in the bottom dock carries the readable names. Room fixtures only appear in the plan once a room is large on screen; on phone they are listed in the dock instead.
- The section rule's ticks are plan units, which mean nothing to the user. Better: ticks in marks along the cut, so the rule reads as "how many marks this row of rooms is worth".
- Labels are counter-scaled (constant screen size) while lines are non-scaling, so zooming feels like a CAD viewer rather than a picture. That is good for legibility, but text jumps a little during the zoom animation.
- Not built: interleaved drills from the plan, a scheduler "next room" pointer (a red-pen arrow would fit the language), pinch-zoom tuning, dark mode.

## Screenshots (`shots/`, `-desk` 1440×900 and `-phone` 390×844)
01 home CM2031 · 02 home CM2041 · 03 rule being dragged (CM2041) · 04 zoomed into T1 (revision cloud, fixture, room schedule) · 05 practice after typing a slip number · 06 worked example revealed · 07 zoomed into A2 (fixtures with products) · 08–09 lexicon entry e2-zaitsev-hofmann · 10 rule cutting the lower CM2031 row.
