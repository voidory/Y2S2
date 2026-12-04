# Table: notes

Built file: `app/prototypes/round3/table.html`
- Build it with `python3 tools/inline_html.py app/prototypes/round3/table/index.html app/prototypes/round3/table.html`.
- Checks:
  - `node app/prototypes/round3/table/shoot.cjs` writes the shots;
  - `node app/prototypes/round3/table/shoot.cjs --video` writes `demo.webm`;
  - `node app/prototypes/round3/table/contrast.cjs` checks contrast.

## What the map is

A periodic table of the CM2031 reactions:
- **Rows** say where the electron pair comes from: lone pair, carbon nucleophile, hydride, alkene/alkyne, arene, enol/enolate.
- **Columns** say what takes it: H⁺, C–LG, E⁺, C=O, C=O + LG, C=C–C=O at the β-carbon, Ar–LG.
- **Families** sit at their coordinates.
  - A row is split into lanes, so several families can share one cell (for example lone pair × C–LG holds SN1, SNi, epoxide opening and SN2).
  - A family whose reactions fall in more than one cell is drawn across those cells as one merged cell. A thin dimension bracket shows the span.
- **The four categories** are bands, labelled by brackets:
  - acid–base is the H⁺ column;
  - σ electrophiles is the C–LG column;
  - π electrophiles is the four π-sink columns;
  - π nucleophiles is the three π-source rows (bracket in the left gutter).
- **"Outside the four"** is a detached row under the table, like the f-block. It is grouped by its own arrow texts (redox, radical, metal, mixed, not one reaction). Two of its families point back into the table:
  - organometallics "makes the C⁻ row";
  - aromaticity is "a property of the arene row".
- **Carbonyl reactivity** is a property of the two C=O columns rather than a reaction, so it sits in a thin lane under their heads.
- **Heads are one bold word or formula** (desktop: "lone pair", "C–LG", "C=C–C=O"; phone: the short forms "n:", "C⁻", "β-C"). Their subtitles ("σ bond to a leaving group", "at the β-carbon"), the cross-references to the detached row and the detached row's arrow texts are not printed; they appear in the corner read-out.
- **The corner read-out** is the table's legend and explanation.
  - Idle: the axes ("source ⌒ sink") and, under them, the legend at 12 px in three short lines: "Weight mastery · Size marks", "▫ a reaction with questions", "Grey: no questions yet". The bottom key on desktop is gone.
  - Hover or keyboard focus on a cell: "source ⌒ sink", the families with questions there and their reaction counts, then the empty families as "… no questions yet", or "Nothing in this course sits here".
  - Hover or focus on a row or column head: its name, its subtitle, any cross-reference to the detached row (the carbon-Nu row is "made by" organometallics; the arene row has aromaticity as a "property") and a count.
  - Hover or focus on a bracket: letter · category, its arrow text, its marks.
  - Hover or focus on a family: code · name, its arrow text, its coordinates (or "Outside the four: no coordinates") and its reaction count.
  - On phone the read-out is a line under the table, and a short key ("Weight = mastery, Size = audited marks; Grey, narrow = no questions yet") stays below it, because there is no hover.
- **CM2041** degrades to area (rows: T, K, S) × question type (columns: recall, explanation, computation, data, derivation, transfer, roughly in order of demand), using each chunk's `kind`. It has no brackets and no detached row. The corner's idle state says that physical chemistry has no source or sink, so the columns are question types.

All coordinates are in `tags.js`, Claude's provisional filing, derived only from DATA's arrow texts, entry names, reagents and structures. Pixel positions are in `layout.js`: hand-set once and frozen. Nothing moves with data.

## Visual variables
| Variable | Encodes |
|---|---|
| Position (row, column) | electron source × sink (CM2041: area × question type) |
| Type weight of a family label (300 → 900) | mastery (Index's rule: `300 + 600·m`) |
| Type size of a family label (4 steps: 30 / 22 / 17 / 14 px) | audited marks: ≥100, 30–99, 10–29, <10. The scale was compressed from 12–40 px in the revision: nothing on desktop is below 14 px, and weight still carries mastery |
| Grey, light, narrow label | no questions yet (visible, not selectable; hover says "no questions yet · N marks") |
| 7 px square after a label, one per reaction | a reaction with questions. Filled = selected. After a session: filled = right, hollow with a slash = missed |
| Dimension bracket inside a family | the family spans cells (horizontal: several sinks; vertical: several sources) |
| Ink fill (inversion) | selected. A 4 px left bar = partly selected (a row or column cut through the family) |
| Weight of row and column heads (560 → 900) | marks-weighted mastery of the families in that row or column (Bertin-style margins). The floor is 560 so a head always reads as bold; heads are ≥15 px |
| 3 px bar on a head | something in that row or column is selected |
| Bracket label width / weight | category marks / category mastery (Index's rule) |
| Heavy ink rules | block boundaries: σ sinks, then E⁺, then π sinks; σ and lone-pair sources, then π sources |
| Hairline rules (22 % ink) | cell boundaries: decorative. The heavy rules and the heads carry the structure |
| Ink-6 % crosshair | the hovered row and column |

Colour stays as in Index: bone ground, ink for all information, and vermilion only for Start, Next, the current-question marker and focus. No category inks are needed: position does that job.

## Gestures
- Tap a family label: the whole family.
- Tap a row head: everything with that source. Tap a column head: everything into that sink.
- Tap a bracket: the whole category, as DATA files it.
- Press and drag across cells: a rectangular range, like a spreadsheet.
  - A drag that starts on a row head takes whole rows; one that starts on a column head takes whole columns.
  - If everything in the range is already selected, the drag removes it.
  - While dragging, a live outline reads, for example, "2 rows × 2 columns · 5 reactions · release to add".
  - It works by touch: the table has `touch-action: none`, and the test drives it with real CDP touch events.
- The inversion sweep follows the gesture: sideways for families, rows and ranges (delayed by distance from the press, so it ripples); downwards for columns and column brackets.
- Keyboard:
  - Tab reaches every family, head and bracket;
  - the arrow keys move focus by direction across the table;
  - Enter or Space toggles;
  - Esc closes the list or the picker, or leaves results.
- **Phone, crowded cell:** if a tapped cell holds two or more families and any of them is under 32 px tall (lone pair × C–LG holds four), the tap opens a small inverted list of the cell's families instead of guessing: ink ground, 44 px rows, one per family with its code, name and state (added, part, or "no questions yet" for the greyed ones), the same ink style as the ordering popup. Tapping a row toggles that family (the table behind updates); "Done", a tap outside or Esc closes it. Cells with one family, or with families all 32 px or taller, toggle directly.
- **Ordering wheel:** clicks are matched against the drawn rows (the visible `li` whose box contains the pointer), as in Lines. Before this, the front word's box in the 3D drum swallowed clicks meant for its neighbours, so "by group" picked the front option. Checked with a Playwright click on each of the five options at both sizes.
- The ticket phrases a selection in the table's terms when it is exactly whole rows or columns ("every enol and enolate reaction and everything into C=O", "every computation"). Otherwise it uses categories, then families, then single reactions.

## Motion
- **Entrance:** the column rules draw down, then the row rules draw across. Next the heads set, the brackets draw, and the families drop into their cells in reading order with their weight rising from 0 to mastery. Last, the detached row rises.
- **Session:** start, the ink morph, the question view and the feedback block are Index's, unchanged.
- **Results:** the ink returns to the first family's cell. Each family in the session then, in turn:
  - gets a 3 px outline (it is being scored);
  - stamps its reaction squares (right / missed);
  - re-weights to its new mastery and shows its delta.
  - Its row head, column head and category bracket re-weight with it.
- **Feedback:** after each CM2031 answer, a small dot-grid copy of the table marks the reaction's cell ("Filed at enol, enolate → C=C–C=O"), or the detached bar ("Outside the four: no single source and sink").

## Deviations from the brief
- **The selection unit is the reaction, not the family.**
  - A row or column cuts through families: the enol row takes Michael addition out of conjugate addition. So selection is held per reaction (CM2041: per item), and a family can be partly selected.
  - Sessions, the ticket and "Again, misses only" all work from the reactions selected.
- **No rail.** The navigator is a drawer behind a "List" button, full screen on phone. It groups by category, by source or by sink (CM2041: by area or by question type): Bertin's reordering, applied to the list.
  - In source and sink grouping, a split family appears once per cell, with the reactions filed there.
  - Hovering an item outlines its family on the table.
- **Phone shows family codes** (A1, B3, C1…, the same letters as the A–E pattern keys), not names. Reaction squares and deltas are hidden; the read-out line under the table names the cell.
- **The results dock text** names reactions or items ("each reaction is stamped in its cell"), not families.
- **Index's `.sample` label** stays in the top bar, which is the one place the sample data is labelled.

## Known weaknesses
- **The filing is mine and provisional.**
  - Hardest calls:
    - acetylide and cyanide as carbon nucleophiles (C⁻ row);
    - tosylation in the C–LG column, although O attacks S;
    - E2/E1 spanning H⁺ and C–LG;
    - protecting groups as lone pair → C=O.
  - Some places are not obvious from the axes: aldol is filed at enol × C=O, but Claisen (also in that family) is really enol × C=O + LG.
  - The feedback flags the filing as provisional.
- **Lone pair × C–LG is crowded:** four families in one cell, three of them small and empty. It is honest (σ electrophiles really is mostly lone-pair nucleophiles). On phone the picker makes it tappable, at the cost of a second tap; on desktop the lanes are 28 px, which is fine for a pointer.
- **Hidden text needs hover or focus.** Subtitles and arrow texts are now in the corner read-out only. A first-time reader on desktop has to hover to learn that C=C–C=O means attack at the β-carbon. On phone they are reachable only by tapping, which also selects.
- **On phone, codes replace names.** Codes are less memorable than names, and the results animation on phone is weaker: weight change and outline only, no stamps.
- **The table is wider than it is tall**, and the vertical budget at 1440×900 is tight. To keep the whole sheet above the dock with a selection, the lanes were shortened (lone pair 28 px, C⁻ 40 + 22, enolate 40 + 24) and the detached row's cells to 48 px. Any new row or lane would need the dock to shrink or the map to scroll again.
- **Two of the four categories are a single column** (acid–base, σ electrophiles). The table makes π electrophiles look large because it has four sinks, though in marks it is large anyway.
- **CM2041's degraded table is thin.** Only T1 and T4 have items, so most of it is grey, and question type is a weaker memory axis than mechanism.
- **The hairline grid is decorative** at 1.6:1. Anyone who cannot see it still has the heavy block rules, the heads and the read-out.
- **The demo video** is about 39 s at 1440×900 plus a 5 s phone clip, padded into the same frame and appended with ffmpeg: 44 s in all. Its captions sit in a strip under the app, not over it.
- **Results deltas sit in the family's top-right corner, out of the text flow** (an inline delta pushed "Nu → C=C–C=O" and "First-law bookkeeping" into a wrap that spilled out of their lanes). In a narrow cell the corner delta can touch the end of a long label for the few seconds it shows.

## Checks (last run)
- **Console errors:** none at 1440×900 or 390×844. Every non-file request was aborted (0 attempted). All fonts loaded from the inlined file.
- **Overflow:** 0 px on every shot at 390.
- **Nothing under the dock:** `shoot.cjs` logs the map's hidden height (scrollHeight − clientHeight) per shot. It is 0 px on every shot at 1440×900 and 390×844, with and without a selection, in both modules.
- **Minimum sizes** (`shoot.cjs`, rendered): desktop family labels ≥14 px and heads ≥15 px (CM2041: 17 and 18 px).
- **Ordering wheel:** clicking each of the five options picks it (interleaved, by group, weakest first, due first, shuffled) at both sizes.
- **Phone picker:** a tap on lone pair × C–LG opens it; choosing SN2 in it selects SN2; Done closes it.
- **Contrast** (`contrast.cjs`): every role passes AA, and every rendered thinnest type passes 4.5:1.
  - Empty family labels were thickened (weight 440, 70 % wide) to pass at 12–15 px.
  - The span brackets (ink 55 %) give 3.99:1, which passes the 3:1 non-text minimum.
