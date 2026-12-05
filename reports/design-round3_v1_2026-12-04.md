# Design round 3: three map structures — v1 (4 Dec 2026)

## What was asked
- Keep Index's animations and transitions.
- Keep Plan's way of organising the content: the whole course on one sheet, in fixed positions, sized by marks.
- Replace Plan's "rooms" with something better.
- Three agents each research a representation and build it as an offline HTML file with a demo video.

Shared brief: `app/prototypes/round3/BRIEF.md`.

## Results
All three passed after one revision round each. Each has `RESEARCH.md` (precedents with links), `NOTES.md` and a captioned `demo.webm` of about 45 s that ends with a phone clip.

| | Table (`round3/table.html`) | Lines (`round3/lines.html`) | Arrows (`round3/arrows.html`) |
|---|---|---|---|
| **Structure** | Periodic table: electron source (rows) × electron sink (columns). Visible gaps; "Outside the four" is a detached row, like the f-block. | Transit map. Categories are lines and families are stations, in course-code order. A reaction filed under two categories is an interchange. | Alluvial diagram: source → family → sink. Each family is a ribbon whose width is its marks. "Outside the four" is a table below. |
| **Position means** | the mechanism (source and sink) | category and code | source and sink, with the family list in course order between them |
| **Selecting** | a cell, a row (one source), a column (one sink), a category bracket, or a dragged rectangle | a station, a line, or a drag along a stretch | a ribbon or row, a source, a sink, or a drawn arrow from a source to a sink |
| **Progress** | label weight; one square per reaction (✓ filled, ✗ slashed) | capsule fill and name weight | ink filling along the ribbon, plus name weight |
| **CM2041** | area × question type | three straight lines | area → chunk → question type |
| **Main precedents** | Mendeleev's gaps; Nelson 2000 Nu/E guide; Bertin | Beck; Nöllenburg & Wolff; Galloway et al. 2019 (cross-filed cards) | Sankey and Minard; Krzywinski's hive plots; Flynn & Ogilvie 2015 |
| **Strongest point** | Most compressive: position *is* the pattern, and the gaps show reactions that could exist but aren't taught. | Cleanest and most memorable picture. Its interchanges show the course's real ambiguities. | The curved arrow is the navigation, closest to how a mechanism is read. |
| **Weakest point** | Dense; the lone pair × C–LG cell is crowded. Hover text holds the subtitles. | Line order carries little meaning. On a 1366×768 laptop (window about 650 px tall) it falls back to strips unless at full screen or 90% zoom. | Some ribbon crossings can't be removed (Nu/ROH). The drag gesture is found only through a one-time hint. |
| **Provisional tags** | source and sink of each family (`tags.js`) | none beyond the category filing | source and sink of each family (`tags.js`) |

## Cross-cutting
- **The prototypes run on a 35-entry sample of the lexicon.** "No questions yet" on the maps is an artefact of that sample, not the app's coverage; see `reports/feature-review_v1_2026-12-04.md` §3.
- **The ordering-wheel bug** (a click on a neighbouring option chose the front one) is fixed in all three, but not in `round2/index`.
- **Nelson 2000, cited by Table, checked against the PDF.** 77% against 64% on the relevant exam questions, for the out-of-class users (n = 17) against controls (n = 63), randomly assigned, with a test only at the end.

## My view
- **Table** fits the programme's own principle best: the top-ranked theory compresses many question types. A source × sink grid is that compression drawn out.
- **Lines** is the most pleasant to look at. Its geometry carries the least chemistry, though: only the category, and which reactions are cross-filed.
- **Arrows** is the most explanatory, but busier.

If you want the map to be the thing you memorise and carry into the exam, I'd pick Table. A possible mix: Table as the map, with Arrows' drawn source → sink arrow as Table's drag gesture.
