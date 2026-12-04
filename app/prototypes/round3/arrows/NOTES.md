# Arrows — notes

Built file: `../arrows.html`, made with `python3 tools/inline_html.py app/prototypes/round3/arrows/index.html app/prototypes/round3/arrows.html`.

Sources:
- `index.html`, `proto.js`, `proto.css`: a fork of round 2's Index.
- `tags.js`: the ribbon tags, all provisional.
- `make_layout.mjs` → `layout.js`: frozen positions.
- `shoot.cjs`: the shots and checks.
- `contrast.cjs`: the WCAG check.
- `video.cjs` → `demo.webm`: the demo.

## What the map is

A three-axis alluvial of the course read as electron flow (CM2031).
- **Left axis: electron sources.** Lone pair, Nu, ROH, base, H⁻, C=C/C≡C, arene π, enolate, enol. Each is set as a word beside an ink bar.
- **Middle axis: the families,** in course order, grouped under the four Flynn categories. These are Index's typographic rows, cut down to name, tick strip, due ring and count. The family's own arrow text ("Nu, H⁻ → C=O") is not in the row, because the ribbon already draws it. It is read in the top line on hover or focus, with marks, question count, any open slip and the tag note.
- **Right axis: electron sinks.** H⁺, E⁺, C=O, C=C–C=O, electron-poor arene, C–LG, H–C, strained C–O, S. Each is set as a word beside an ink arrowhead.
- **Ribbons.** Every family has one ribbon from its source(s) through its row to its sink. So the whole map is the curved arrow of the course, drawn once.

The fifth category, "Outside the four", sits under the map as one line of eight families on wide screens (four columns below 1200 px). Each family keeps its own arrow text, under the category's line: "Redox, one-electron and metal chemistry: not one pair moving from a source to a sink. So they have no ribbon." It is selectable like any other block. It is not forced into a source or sink it does not have.

### Visual variables

| Variable | Encodes |
|---|---|
| Ribbon width | Audited marks, at one frozen scale per module and screen. CM2031: 0.137 px/mark on desk, 0.098 on phone. CM2041: 0.330 and 0.171. Minimum 1.5 px. |
| Source-bar and arrowhead height | The sum of the ribbons there, so total marks through that source or sink. |
| Graphite ink along a ribbon | Mastery. It fills from the source end, then into the sink half (`split(m)`). It is untravelled track (`--track`) for the rest. |
| Family-name weight (300→900) | Mastery again (Index's re-weighting). The map and the row agree. |
| Vertical position | Fixed by rule (below); it never changes with state. |
| Ink outline round a ribbon, plus the row inverted | Selected. The outline is drawn source → sink with Index's ink sweep. |
| Source or sink word inverted | Every family with questions through it is selected. |
| Dashed ribbon, graphite name | Family with no questions yet. Its width still shows its marks. |
| Dashed half-ribbon | The family's own arrow text names no source or sink there; the end comes from its category (e.g. Enols and tautomers → E⁺). |
| Opacity .16 on other ribbons | Hover or focus: shows only what this source, family or sink touches. The top line then says it in words, with marks and question counts. |
| Glyph beside each category head | A schematic curly arrow (B: → H–A, C=C → E⁺, Nu → C=O, Nu → C–LG). It is labelled "Schematic, not a specific reaction". |

### Positions (frozen)

`make_layout.mjs` follows hive-plot rules:
- The middle axis is in data order.
- Row height is set per module so each map fills a 1440×900 screen:
  - CM2031: rows 27 px and heads 34 px, map 631 px. With the off line it fits 900 px when the ticket is one line; with a long selection the map scrolls under the fixed ticket, and the axis heads stay pinned.
  - CM2041: rows 36 px and area gaps 22 px, map 656 px.
  - Phone: rows 20 px.
- Each source and sink axis takes the order with the fewest ribbon crossings. All orders are tried (at most 9 nodes), and ties go to the order closest to the marks-weighted barycentre order.
- Each node then goes to the marks-weighted centre of its rows, plus the smallest shift that keeps nodes apart in that order (pool-adjacent-violators, with a per-pair gap = max(label gap, half the two node heights + 6/12 px)).
- `node make_layout.mjs` prints each axis's order and crossing count to stderr.
- The output is `layout.js`: y and height of every row, node and ribbon slot, for desk and phone.

Only the x columns are computed at run time, from the window width.

### Gestures

- Tap a family row, or its ribbon, to take that family.
- Tap a category head to take the bundle.
- Tap a source or sink word to take everything from or into it.
- **Drag from a source to a sink** (or back) to draw a live curly arrow. On release it takes every family on that pair. With no such family, the top line says so.
- **Discoverability.** The first time a source is pointed at (mouse), or first tapped (touch), thin ghost arrows draw from it to each of its sinks. They fade after about 3 s, and the top line says "Drag from here to a sink to take that pair. Tap to take everything from Nu.". This happens once per browser: the flag `arrows3.hinted` is read and written with try/catch. Under reduced motion the arrows appear without drawing.
- Drag down the rows to paint a selection, as in Index.
- The navigator (Outline) lists the same families grouped by category, source or sink (CM2041: area or kind). It has mastery bars, and selection is shared with the map.
- The ticket names the selection in the coarsest true words, e.g. "Enolates, all π electrophiles and Nu → sp³ C–LG".

### CM2041, degraded

Physical chemistry has no electron flow, so there are no source/sink tags to invent. The same form runs area (left) → chunk (middle) → **kind of question** (right). The kinds are computation, transfer, explanation, data, derivation and recall, taken from `DATA.cm2041.chunks[].kind`.

The top line says this in words on arrival. The left axis is coarse (three areas) and duplicates the row grouping. The right axis is the useful one: "everything that is a derivation" is a real revision set. The middle axis drops category heads, because the areas are already the sources.

## Kept from Index

- The ink inversion sweep on selection.
- The ticket sentence, with its length slider and ordering wheel. The wheel now hit-tests clicks against the drawn rows (fix from Lines): in the 3-D drum the front word's box used to swallow clicks meant for its neighbours.
- The FLIP queue strip.
- Re-weighting names on results.
- The question view and the ink feedback block, unchanged apart from "← Map".
- The slip diagnosis on CM2041 numbers.
- Palette (bone, ink, vermilion `#b82a10` for action only, graphite) and type (Anybody, Hanken Grotesk, JetBrains Mono).
- KaTeX.
- Reduced-motion handling.

The results screen animates on the map. Results come back to the map, the ink on each session ribbon tweens to its new mastery (staggered 650 ms), and the deltas, ticks and rings update. Non-session ribbons step back.

## Deviations from Index, and why

1. **No rail; the map fills the width.** The three axes need horizontal room. The navigator became a top-bar "Outline" panel.
2. **A reading line in the top bar.** Hover says in words what the ribbons show: "From Nu: 5 families, 3 with questions…". After a tap it says what was taken: "Took everything into H–C: Elimination.". On phone it is a 3.2 s ink overlay, so the header height never changes under the finger.
3. **Rows hold less.** Family names are 20–21 px in 27 px rows (CM2041: 22 px in 36 px rows). The own-arrow text moved to the top line. Marks text is dropped from rows with no questions (it is in the ribbon and the reading line). An open slip in CM2041 shows as its triangle in the row, with the full text in the top line.
4. **Selection is an ink outline on the ribbon, not a darker fill.** A darker fill would collide with the mastery ink (graphite). The row still inverts as in Index.
5. **Positions are frozen vertically only.** x columns stretch with the window. Fixed x would waste the 1440 frame or overflow at 1024.
6. **Phone: the same map, compressed.** The middle axis shows family codes only (B3, C1…), with the full list (Index-style rows) below the map. Tapping either selects; dragging source → sink works by touch. At 390 px there is no room for names between the ribbons.
7. **Mastery is shown twice** (ink on the ribbon and the name's weight), so the results animation reads both on the map and in the list.
8. **Nu → C=O has two sources** (Nu, H⁻). Its marks are split evenly between the two ribbons, because the data does not say how they divide. This is noted in `tags.js`.

## Tags (`tags.js`, provisional)

Every tag comes from the family's `arrow` text in `round2/data.js`, or from its category's arrow. No new chemistry content is added. Each family records `basis: own | category`, and a `read` note where the reading needed judgement:
- Epoxidation: the peracid O is filed under E⁺.
- Enols and tautomers: the sink comes from the category, so it is dashed.
- Aldol and Claisen: enolate → C=O, crossing bundles.
- Nu → C=C–C=O: the β-carbon is filed as C=C–C=O.
- Carbonyl reactivity: no source.
- SN1: no outside source ("C–LG ionises first").
- SOCl₂/SNi: only S drawn.
- Elimination: base → H–C.

A chemist should check these before the map is used for real.

## Known weaknesses

- **Crossings on the left remain, and no order removes them.**
  - CM2031 sources have 8 crossings in the current order (lp, arene π, C=C, enolate, enol, H⁻, Nu, ROH, base): 4 are Nu/ROH, 1 is Nu/base, and 3 are single crossings among the π sources.
  - Every order of the lower four was checked. H⁻ below Nu gives 12. ROH above Nu gives 10.
  - Nu's rows (C1, C2, C5, D1, D5) and ROH's rows (C4, D3) interleave on the middle axis, so some Nu/ROH crossing is forced. The minimum-crossing rule keeps the original order.
  - CM2031 sinks: 2 crossings. CM2041 kinds: 24 (was 26 under the barycentre order). Explanation now sits below derivation.
- **CM2041 is mostly empty ribbons** (15 of 17 chunks have no items in the sample). The map is honest but pale. Its left axis repeats the area grouping. Chunks with sample mastery but no items show their ink faded at 55 %, while their names stay light (the weight follows Index, which ignores empty units). The two can disagree.
- **Track contrast.** The untravelled track is 1.16:1 against bone, and the dashed empty edge is 1.85:1. Ribbon width is the marks, and that number is also in text (category heads, the reading line on hover/focus/tap, the phone list, the navigator), so the track is not the only carrier. Mastery ink against the track passes 3:1.
- **The "sample data" mastery and the update rule (+0.10 / −0.05) are fake,** as in Index.
- **Drawing an arrow starts only on a source or sink word or bar,** not anywhere on a ribbon.
  - The one-time ghost arrows and the empty-ticket sentence point to it.
  - After the first time, nothing on screen does.
  - The ghost arrows pass over row names for about 3 s. They have no bone halo, so the names stay readable underneath.
- **On desk with the queue strip open,** the lower rows and the off line scroll under the dock at 900 px height. Names in the off line are 15 px and truncate when bold (e.g. "Reduction (H₂, metal…").
- At 1024 px the middle column is about 310 px, so long names truncate.
- **The navigator's source/sink groups** use a fixed width (stretch) for names, not marks.
- The queue strip clips its 13th cell at 1440 (as in Index).
- The glyphs are generic schematics, not course reactions.

## Checks (last run)

`node app/prototypes/round3/arrows/shoot.cjs`, run on the built file with every non-file request aborted:
- 1440×900 (21 shots, including `d-hint-ghost`) and 390×844 (20 shots, including `p-hint-ghost` after a first tap): overflow 0 px in all of them.
- Ordering wheel: a Playwright click on each of the five drawn options picks that option (`inter:ok group:ok weak:ok due:ok shuffle:ok`).
- Console errors: none. External requests blocked: 0.
- Fonts loaded: Anybody, Hanken Grotesk, JetBrains Mono, Noto Sans, KaTeX_Main.
- Reduced-motion + keyboard-only pass reaches results with no errors.

`node app/prototypes/round3/arrows/contrast.cjs`:

```
pass  ink on bone 16.16:1 (4.5)   grey on bone 5.68:1 (4.5)   act on bone 5.32:1 (3)
pass  bone on act 5.32:1 (4.5)    bone on ink 16.16:1 (4.5)   ash on ink 7.43:1 (4.5)   act on ink 3.04:1 (3)
pass  ink outline/bars/arrowheads on bone 16.16:1 (3)
pass  mastery ink: on bone 5.68:1, on track 4.89:1, on pointed-at track 3.07:1 (3)
info  track on bone 1.16:1; seltrack on bone 1.85:1 (marks also given in text)
pass  rendered stroke cores vs bone: untouched row (20.5 px) 16.16, empty row 5.09, "no questions yet" 4.81,
      off-line empty name (15 px, wght 400) 5.68, off-line arrow text 5.19, source word with no questions 5.68,
      category word 16.16, off-line name 16.16, axis head 16.16, phone code 16.16, phone row 12.96, phone empty row 5.19
```

Hover dimming steps text back to graphite (5.68:1). It is no longer a 38 % ink mix, which would fail. Empty names in the off line went from weight 300 to 400: at 15 px, thin graphite strokes measured 3.92:1.

`node app/prototypes/round3/arrows/video.cjs` gives `demo.webm`: 44 s, 1440×900, a caption per step, and a drawn cursor (Playwright does not record the real one). Steps:
1. Entrance.
2. Hover Nu (the first-time ghost arrows).
3. Tap Enolates.
4. Tap π electrophiles.
5. Draw Nu → C–LG.
6. Turn the order to shuffled.
7. Start.
8. Three questions, the second missed.
9. Results ink moving on the map.
10–11. About 5 s of the phone layout: the built file in a 390×844 frame, with fresh storage. Tapping Nu takes everything from it and shows the touch ghost hint.

The "tap a sink" step was cut to stay under 45 s; tapping a sink is in the shots instead.

Fixed in this round: the drawing layer's SVG shared the id `live` with the screen-reader live region, so announcements were written into an `aria-hidden` SVG. The SVG is now `#draw`.
