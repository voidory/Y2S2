# Index (round 2, plan 2): the course as living type

Open `../index.html` (one self-contained file, works offline). Source: `index.html`, `proto.css`, `proto.js`. Rebuild: `python3 tools/inline_html.py app/prototypes/round2/index/index.html app/prototypes/round2/index.html`. Checks: `node app/prototypes/round2/index/shoot.cjs` (screenshots plus checks), `--video` (demo.webm), `node app/prototypes/round2/index/contrast.cjs`.

## What it is
The home screen is one full-bleed typographic index of the chunk hierarchy. The type carries the data, with one rule throughout:
- **Width = marks.** A category's `font-stretch` is its audited marks ÷ the largest category's. "Outside the four" (233) and "π electrophiles" (221) are the widest words, "Acid–base" (44) the narrowest. CM2041 uses its areas the same way.
- **Weight = mastery.** Every family, category, rail letter and queue cell is set at `wght = 100 + 800 × m`. Untouched families are hairlines. The run-on lines use a floor of 200 so they stay readable at 18 px.
- **Empty families** (marks but no questions) are set as outlined type with "no questions yet · N marks". They cannot be selected: tapping one shakes it and says why.

### How it works
- Category bands are in a fixed order (A–E, as in the data; T/K/S on CM2041), and so are their families. The letters are also the A–E keys of the "name the pattern" question.
- One band is open at a time, at 60 px, showing:
  - its electron-flow arrow, drawn as one curly stroke from source to sink. It draws itself when the band opens. "Outside the four" gets no arrow, because it is not one pair moving from a source to a sink.
  - its blurb;
  - one row per family: code, name, the `arrow` text, the last-10 attempt ticks (tall = right), a due ring that empties over 14 days, and the question count.
- The other bands squeeze to one line: the category word, then all its families as a run of names at their own weights. So the whole course is visible at once, and you can select from a squeezed band without opening it.
- **Selecting a family:**
  - Tap a row or a name in a run: it inverts with a left-to-right ink sweep (a `mix-blend-mode: difference` layer, so the type inverts exactly at the edge).
  - Tap an open category's name again: all its families with questions are added in a staggered sweep. Tap once more to remove them.
  - Arrow keys move through categories and rows; Space toggles.
- **The ticket** is one sentence of large type at the bottom, for example "Enolates and Nu → C=O · 10 questions of 16 · interleaved · Start".
  - "10" is a slider: drag sideways, or use the arrow keys or a click. It steps through 5 / 10 / 20 / all, and a small scale shows while you drag.
  - "interleaved" opens a drum of the five orderings, each with a short note. It loops, so there are always two orderings above and two below.
  - Start is the only use of vermilion on the page. "clear" empties the selection.
- **The queue strip** above the ticket shows the first questions in session order: number, family code, family name at its weight, and kind. When the ordering or the selection changes, the cells move to their new places (FLIP).
- **The outline rail** (the navigator) is the left column:
  - Category letters, each with a vertical mastery bar and a mark if anything in it is selected. The letter of the band in view is inverted, following your scroll. Tapping a letter opens that band and jumps to it.
  - "Outline" opens the full outline over the index. Groups collapse and expand, each with a mastery bar; families show their ticks. It shares the selection with the index, and expanding a group also opens that band on the map.
  - On phone the rail is a top strip and the outline is full screen.
- **Start:** the first family's row (or its name in a run) grows into a full-screen ink block. The block then collapses into the thin queue line at the top of the question view. Esc reverses this and lands you on the same row, at the same scroll position.
- **Question view:**
  - The family name is set at 60 px in its mastery weight, with its arrow text and code. The session line has one segment per question, with the current one in vermilion. Keycaps sit bottom right on desktop.
  - After each answer the family name re-weights to its new mastery, with the delta beside it.
  - Feedback rises as an ink block that holds the diagnosis or note, then Next (Enter).
  - **Predict:** reactants, then the reagent (`above`) over the arrow, then a dashed box: "Draw it on paper, then reveal". Space or Enter reveals the product, which draws itself stroke by stroke. Then 1 = had it, 2 = missed it. The feedback holds `name`, `change`, `rule`, `differs` (with "Write: …") and "Seen in".
  - **Pattern:** the whole reaction, then the five categories as A–E, set at their index widths so they look as they do on the map. The family name is hidden ("Which pattern?", outlined) until you answer, because it would give the answer away. Marking checks `cat` and also accepts `accept`. Your pick inverts; the right category is ticked as "filed here", and an accepted one is labelled "also accepted". Then `catNote`, plus "The filing is Claude's and provisional".
  - **Numeric:** the prompt is the largest type. The answer box has its unit, and Enter checks.
    - The right answer gives "Right."
    - A slip number gives "Your number fits a slip: <label>", then the fix and the error class. "Not this one" sets it aside.
    - Any other number gives "No slip I know gives this number".
    - "Guided step" (Space, outside the box) reveals `hint` and `steps[0]`; "Worked example" reveals `worked`.
    - A small line lists the answer and the slip numbers to try (prototype only).
- **Results:**
  - The ink block returns to the index. The band holding most of the session opens and the page scrolls to it.
  - The session's families re-weight one after another (420 ms apart), with their delta (+0.10) beside them. Their ticks grow and their due rings refill. Category, rail and outline weights follow.
  - The ticket becomes "3 of 7 right". The strip lists every question with ✓/✗, its family and kind.
  - The primary action is "Again, misses only (n)".
- **Sample data** is labelled once, top right. Answers change only an in-memory copy. Per-viewer conveniences (module, open band, ordering, length, selection) are kept in localStorage, inside try/catch.

## Deviations from the plan, and why
- **Queue line not coloured by family.** A hue per family would add five or more colours to a palette with one action colour. The segments are ink: tall = right, short = missed, vermilion = current. Each segment's tooltip names its family.
- **The open band header is 60 px, not 112.** At 112 px with full width, "π electrophiles" would be about 1200 px wide and push out the flow arrow and marks. 112 is kept in the scale but not used: the results score uses 60 and fits better. The question view's family name is also 60, so that for numeric items the prompt is still the thing you read first.
- **Category weight is mastery too** (marks-weighted mean of its families, unseen = 0). The plan only gave categories a width. Using the same weight rule everywhere makes the page read with one rule.
- **The squeezed band shows its families as a run of names.** The plan said the other bands "squeeze to single lines". Putting the families in that line keeps every family's weight and selection visible without opening the band. This is what lets you build "Enolates + Nu → C=O" across two categories.
- **Category marks** are the sum of the unique chunks under each category. Chunks shared across categories (Q2, Q4, I13) count in each, and the tooltip says so.
- **Arrows in set type are drawn SVG strokes.** Anybody has no →, π, σ, ⁺ or subscripts. Their stroke width follows the word's mastery, so "E⁺ → π" thins and thickens as one word. π, σ, ⁺ and ₂ come from a tiny Noto Sans text subset, which keeps a weight axis. Arrows in body text come from a Noto Sans Math subset. Both are inlined, and the variable axes work offline (checked: `document.fonts.check` is true with the network blocked).
- **Every predict question comes before its own pattern question.** The pattern question shows the product, so it would spoil the predict question. This applies in every ordering; shuffled is repaired after the shuffle. Interleaved is round-robin across families.
- **Esc mid-session.** If you have answered something, Esc goes to the results for the answered questions. If not, it goes straight back to the index.
- **Progress rule:** +0.10 right, −0.05 missed (clamped). It is stated on the results screen. It is a placeholder, not a model.
- The tick history is invented from `sample.m` and `sample.n`: round(m·k) rights among the last k ≤ 10, in a deterministic order. The sample has no real history.

## Checks (built file, all non-file requests aborted)
- 1440×900 and 390×844: no console errors, no external requests, no horizontal overflow in any state (the script measures every screenshot).
- Contrast (`contrast.cjs`): ink/bone 16.2, graphite/bone 4.9, bone on vermilion 5.3, ash on ink 7.4. Focus rings: vermilion on bone 5.3, on ink 3.0 (non-text).
- Reduced motion: morphs, sweeps, FLIP, drawing and the entrance are skipped. A keyboard-only run (arrows, Space, Start, 1/2/A–E, Enter, Esc) completes with no errors.
- Screenshots in `shots/`, with the prefix `d-` (1440×900) or `p-` (390×844):
  - home-cm2031, home-cm2041;
  - selected (group selected, builder showing);
  - ordering-wheel, navigator;
  - q-predict, q-predict-answered;
  - q-pattern, q-pattern-answered;
  - q-numeric-slip, q-numeric-notthis, q-numeric-right;
  - results, results-settled, results-cm2041.
- Video: `demo.webm`, 31 s at 1440×900. It shows the entrance, selecting rows and a whole category, changing the order (the strip moves), scrubbing the length, Start (the row grows), three predict questions, and Esc to results (re-weighting).

## Known weaknesses
- **Weight changes cause layout.** Animating `font-weight`/`font-stretch` (through registered custom properties) reflows the text. It is cheap here (a few dozen elements, in fixed grid columns), but it is not transform-only as the brief prefers. On a slow phone the entrance (all bands at once) may stutter.
- **Hairline legibility.** Unseen families at weight 100–200 are faint by design. Outlined empty names are a graphic: the readable text is "no questions yet · N marks" beside them. Some users may read hairline as disabled rather than not yet practised.
- **Pattern questions in a one-category session are trivial.** If you select only π nucleophiles, the answer is nearly always B. The design does not warn about this. A real version should mix categories, or hide the selection while pattern questions run.
- **Wide or tall reactions.** Some (Michael, multi-reactant) push the A–E list below the fold at 1440×900. After you answer, the view scrolls the choices above the feedback block.
- **CM2041** has only two items (T1, T4). Its sessions are one or two questions long, so the ordering and length controls do little there.
- **Phone.** The squeezed runs wrap to two or three lines, and the open band's rows are 24 px. The wheel is positioned over the sentence rather than anchored to the word. Results text on phone drops the rule line to fit.
- **The wheel is a bordered popup.** It is the one boxed element besides the dashed product box and the keycaps.
