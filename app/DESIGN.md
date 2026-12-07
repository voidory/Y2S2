# Design notes

The app follows the round 7 shell (`app/prototypes/round7/`, `reports/design-round7_v1_2026-12-05.md`), which is the Atlas and Forms language (rounds 4 and 5) applied to the whole app. Read this before changing the look.

## The language
- Bone ground (#f1ede4), ink type (#111), one action colour (vermilion #b82a10), grey and ash for secondary text. No pills, cards, shadows, gradients, eyebrows or emoji.
- Fonts: Anybody (display, with its width axis), Hanken Grotesk (body), JetBrains Mono (codes, numbers, keys). Noto Sans and Noto Sans Math fill glyphs the others lack.
- Weight = mastery (`font-weight: calc(250 + 650 * var(--m))`), size = exam marks, inversion = selected. The page darkens as you learn.
- The nav is a sentence of words with their key numbers. Each page's dock is a sentence whose underlined words open menus; the single vermilion button is the next action.
- One frame on every page: top line, stage, readout column (right), dock (bottom). On phones they stack and the dock sticks to the bottom.

## Phones (≤ 760 px)
- An app shell in the same language, not a second design: a one-line app bar (on top-level pages the course switch, physical / organic; on sub-pages ‹, which goes up a level, not back in history, and the page's name in the display face; unsaved work in vermilion mono) and a tab bar of five words at the bottom, the course's own: organic practice · atlas · lectures · stats · more, physical practice · forms · stats · log · more. The current tab is inverted (inversion = selected); badges are mono on vermilion. More (`#/more`, `more.js`) lists the course's other pages (organic: learn, lexicon, log; then resolve and files) as large rows, with saving in its dock; a page opened from it gets ‹ back to More.
- The course is the top switch everywhere: on a wide screen it opens the top line (selected course bold, the other grey, a rule before the pages). Each course shows only its pages; the practice heading names the course instead of switching it.
- The page's dock sits just above the tab bar and slides behind it while you scroll down. A dock menu opens as a sheet above the tab bar. The readout column stacks under the stage.
- Safe areas (notch, home indicator) pad the bars; controls are at least 44 px; inputs are 16 px or more (iOS zooms smaller ones); keyboard hints are hidden on touch screens. Each page's own way back (crumbs, "← practice") is hidden: the app bar's ‹ replaces it.
- Home screen: `apple-mobile-web-app-*` tags and `app/icon-180.png` (`tools/make_icon.py`), inlined by the build.

## Rules
- Vermilion means "act here": the primary button, the scheduler's ▸, the top fix. Never decoration.
- On a task page, the task is the largest thing. Help sits in the readout column.
- Course ≠ textbook is marked in ink (a black ≠ and a left rule), never vermilion: it is information, not an action. It shows on the lexicon entry and in practice at the worked and guided stages and after reveal, with how strong the course evidence is (notes, answer key, handwritten script).
- A slip diagnosis is information, so it is set in ink (a left rule). It says "fits", never "you did", and always offers "Not this one".
- Structures go where the words are: a reagent or reaction name can be a peek (dotted underline; its scheme pops up on hover, focus or tap). Thumbnails are the same RDKit drawing scaled down, never a separate image. Mechanism arrows are ink like the bonds; a mechanism always says its source and that RDKit checked the arrows.
- When a page has nothing for the readout column, the column goes (`body[data-read=none]`); when an answer is shown, it widens (`data-read=wide`).
- A Stats finding shows its evidence (one dot per attempt) and says it is a proxy. Placeholder dates carry an asterisk and say so.

## Typography
- Prose is Hanken Grotesk; maths is KaTeX (vendored in `app/vendor/katex/`, inlined by the build). Body line height 1.55. HTML sub/sup are shrunk and kept off the line box so they don't open up line spacing.
- In content, equations, symbols and quantities with symbols are TeX: `$...$` inline, `$$...$$` display. Bare values with units in prose stay prose ("at {T1} K").
- Species in running prose stay HTML (CH<sub>4</sub>, Br•). Inside TeX they are upright: `\mathrm{CH_4}`, `\conc{Br_2}` for [Br₂], `\rad` for the radical dot. Multi-step mechanisms are an `aligned` display with the rate constants in a right-hand column.
- Upright d, e and units: `\dd t`, `\mathrm{e}^{-kt}`, `\un{mol\,dm^{-3}}`. Placeholders inside TeX are `{=name}`; a × 10ⁿ number is filled in as one group so it never breaks across lines. Final answers stay HTML (`<b>{ans} unit</b>`).
- KaTeX has no upright μ, so μmol units stay in prose.
- `npm test` renders every TeX segment in every pack with KaTeX in strict mode (filled with generated numbers, and blanked as in the chunk list).

## Tried and dropped (so they don't come back)
- The lattice toy (hexagons, LCD counters, reacting ring) and the plates gallery (round 1–3): replaced by the round 7 index and Stats. Naming rounds now run on the index's own chunk list.
- Round 6 Bench (a workbench layout): the user didn't take to it.
- Film contact sheet with exposure and focus as mastery: a costume, and the first screen was the darkest.
- Pages copied from her templates: full-bleed overlay header, capitalised project titles, slash-separated captions, the project-page layout reused for practice.
- Greyscale "locked" plates that come into colour with mastery: the gallery looked worst on day one.
- LCD readouts of dashboard statistics (% at target, attempts today): her letter, not her spirit.
- Cells that uncover an image underneath: too close to her Image mode.
