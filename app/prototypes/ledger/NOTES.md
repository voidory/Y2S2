# Ledger (direction C)

**The idea.** The drill app as a spreadsheet: the programme is bookkeeping plus judgement, and a ledger says so.
The grid is also a card-sort board: rows are lexicon entries (CM2031) or chunks (CM2041), row groups are the
Flynn & Ogilvie electron-flow categories, and a Sort switch slides the rows (FLIP) from a surface sort into the expert sort.

## Borrowed from
- beckmans.college/2024/sv: grey gridlines, a narrow row-number column, row-group headers marked by a coloured
  square in the number column with an italic label, small thumbnails sitting in cells, a hover image that leaves
  its cell, blue cell links, title rows as merged cells.
- Spreadsheet furniture, used as working parts: formula bar (selected cell's full content: the rule, the full
  reagent, the ≠ detail; for CM2041 the TeX source of the prompt/hint/worked), name box with cell or range refs,
  frozen first column, sticky column letters and field row, a data bar for marks, cell comments (corner triangle +
  note box) for diagnoses, hidden rows (practice rows 8–9 stay hidden until Hint/Worked are opened, so the row
  numbers skip), status bar, sheet tabs at the bottom.
- Galloway, Leung & Flynn 2019 (novices sort by surface, experts by mechanism) for the Sort switch and card sort.

## What is in it
- **CM2031 sheet** (the map): 35 entries grouped acid–base, π nucleophiles, π electrophiles, σ electrophiles,
  outside the scheme. Columns: entry (frozen), pattern (colour strip + family), chunk, reagent, change, product
  thumbnail (RDKit SVG; hover or tap pops it out), seen in, ≠ (black badge), 14 day columns (sample attempts:
  filled = right, slash = wrong). Ledger numbers are fixed by the electron-flow order, so in a surface sort the
  numbers and the colour strip visibly scatter, and switching back makes them settle into bands.
- **Mechanic**: Sort by name A–Z / reagent A–Z / electron flow, with staggered FLIP. "Card sort" turns column B
  into dropdowns (data validation idiom): file each row yourself; a filing that disagrees with the map gets a comment
  in ink; the status bar counts filed/agreeing; then Sort by electron flow shows where everything goes.
- **Entry**: click a name (or row number) and the row grows into a merged cell: reaction drawn (reactant → arrow with
  `above` → product), change, rule, reagent, pattern, seen in, and each `differs` as a black ≠ badge with a left
  rule, the evidence strength (answer key / lecture notes / handwritten script) and source. Showcase:
  `#cm2031/e2-zaitsev-hofmann`.
- **CM2041 sheet**: 17 chunks grouped by area (T/K/S), sortable by kind or marks (area colours scatter). T1's last
  sample attempt carries a comment: the open slip from `sampleProgress`.
- **Practice sheet**: the item as a selected range A2:F2 with the prompt large; guided step row (T₂ = … K); the answer
  is typed into a cell (the formula bar mirrors `=24.9`); Check is the only filled action. A slip number puts a corner
  triangle on the answer cell and hangs the note into the row below: "Your number fits a slip: …", the fix, error
  class, "Not this one". Other numbers: "No slip I know gives this number". Hint and worked solution unhide rows.

## Decisions to check
- Category filing is mine, from the brief's list: E⁺ → π, SEAr, enolates → π nucleophiles; Nu → C=O, Nu → C=C–C=O →
  π electrophiles; Nu → sp³ C–LG, elimination → σ electrophiles; reduction, oxidation, radical, organometallics and
  **Nu → arene (diazonium chemistry) → outside the scheme**, labelled "not yet placed". The card sort only accepts
  that filing. Acid–base has no entries in the fixture; its group shows chunk Q1 as a placeholder row.
- Day placement and right/wrong per attempt are derived (seeded) from `sampleProgress` n and m; labelled sample data
  in the toolbar, status bar and formula bar. CM2031 chunk progress is spread across that chunk's entries.
- One action colour: link blue (links, selection outline, Check, sort options). Row-group colours avoid blue.

## Known weaknesses / what I would cut or change
- The thumbnails at row height (18–22 px) are too small to read; they work as texture and as a pop-out trigger
  only. A taller row or a contact-sheet column would cost the ledger look.
- At 390 px only entry + pattern are visible; reagent, product and days need a sideways scroll. The frozen column
  holds, but the map's "bands" read mostly through column B and the number column.
- Mid-FLIP the rows overlap and the group headers fade in only at the end, so for ~0.5 s the sheet looks scrambled;
  intended, but it could be calmer (animate headers too).
- Comments in the grid are floating boxes that can cover neighbouring rows until another cell is selected.
- Wide display maths in the worked solution scrolls sideways at 390 px.
- No keyboard cell navigation (arrow keys) yet; Enter on a focused name opens it.
- I would cut the reagent A–Z sort (name A–Z already makes the point) and keep three tabs only.

## Files
`index.html`, `proto.css`, `proto.js`; screenshots in `shots/` (1440 and 390 wide).
