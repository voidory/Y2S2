# Design notes

Reference: yifanzhuang.com, matched in spirit, not in letter. Read this before changing the look.

## The spirit we kept
- **The front door is a toy you actually play.** Hers is a game; ours is a triage round on the lattice: tap the hexagon a question belongs to. It is played in place, with no navigation.
- **The frame stays quiet so the work can be loud.** On her site the work is what she made. Here the work is what *you* made: plates are developed by your attempts, one trace each.
- **It is a self-portrait, with small wit.** The ring reacts in chemistry's own vocabulary: radical on a streak, cation (unstable) after misses, aromatic after a strong round.
- **One voice, two registers, each kept in its place.** The toy register (instrument, counters, Courier pill buttons) lives only on the lattice. Every other page is calm: Archivo only, quiet buttons, sentence case.

## Rules
- Pink means "act here" in both registers. Area colours (bromothymol blue, methyl orange, chlorophyll green; crystal violet and malachite green for CM2031) belong to plates only.
- On a task page, the task is the largest thing. No hero image above a question.
- An untouched plate shows only a faint outline. Colour and density come from attempts, never from a locked or grey filter.
- Counters count the game. No dashboard numbers styled as game counters.
- Monospace (IBM Plex Mono) appears only on the lattice. No monospace captions or capitalised micro-labels on calm pages.
- Course ≠ textbook is marked in ink (a black ≠ badge and a left rule), never pink: it is information, not an action. It shows on the lexicon entry and in practice at the worked and guided stages and after reveal, with how strong the course evidence is (notes, answer key, handwritten script).
- CM2031 plates are contact sheets: each chunk's molecules sit latent at low opacity, one common scale per plate; an attempt develops its entry's product, toned by score.
- A slip diagnosis is information, so it is set in ink (a left rule), like the course ≠ textbook marker. It says "fits", never "you did", and always offers "Not this one".

## Typography
- Prose is IBM Plex Sans; maths is KaTeX (vendored in `app/vendor/katex/`, inlined by the build). Body line height 1.55. HTML sub/sup are shrunk and kept off the line box so they don't open up line spacing.
- In content, equations, symbols and quantities with symbols are TeX: `$...$` inline, `$$...$$` display. Bare values with units in prose stay prose ("at {T1} K").
- Species in running prose stay HTML (CH<sub>4</sub>, Br•). Inside TeX they are upright: `\mathrm{CH_4}`, `\conc{Br_2}` for [Br₂], `\rad` for the radical dot. Multi-step mechanisms are an `aligned` display with the rate constants in a right-hand column.
- Upright d, e and units: `\dd t`, `\mathrm{e}^{-kt}`, `\un{mol\,dm^{-3}}`. Placeholders inside TeX are `{=name}`; a × 10ⁿ number is filled in as one group so it never breaks across lines. Final answers stay HTML (`<b>{ans} unit</b>`).
- KaTeX has no upright μ, so μmol units stay in prose.
- `npm test` renders every TeX segment in every pack with KaTeX in strict mode (filled with generated numbers, and blanked as in the chunk list).

## Tried and dropped (so they don't come back)
- Film contact sheet with exposure and focus as mastery: a costume, and the first screen was the darkest.
- Pages copied from her templates: full-bleed overlay header, capitalised project titles, slash-separated captions, the project-page layout reused for practice.
- Greyscale "locked" plates that come into colour with mastery: the gallery looked worst on day one.
- LCD readouts of dashboard statistics (% at target, attempts today): her letter, not her spirit.
- Cells that uncover an image underneath: too close to her Image mode.
