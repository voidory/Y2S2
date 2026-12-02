# Y2S2 app

`app/index.html` is the whole app in one file, with the CSS, JavaScript and built-in content pack inlined. Open it straight from disk, put it on GitHub Pages, or send it as a download.

Edit the files in `app/src/` and `app/content/`, then rebuild:

```bash
python3 tools/build_app.py
```

Tests (Node 20+): `npm test` from `app/`.

## How it works
- `src/model.js` is the skill model and scheduler, and has no DOM code. Each chunk keeps:
  - a success estimate that fades with time since the last attempt;
  - a memory half-life that grows with each spaced success and shrinks with each failure;
  - a stage: worked, then guided, then independent, then timed.

  The next chunk is the one with the highest marks weight × (gap to the 85% target + uncertainty) × how overdue it is × a boost for a repeated error. Triage answers are stored with `kind: "triage"` and never move mastery.
- `src/gen.js` generates fresh numbers for computation items and computes the answers. It also applies the CM2041 rule that wrong significant figures cost 1 mark.
- `src/plates.js` draws each chunk's plate: a faint outline of the chunk's territory, plus one trace per logged attempt (see below).
- `src/store.js` keeps progress in localStorage, saves and loads progress files (loading one merges by attempt id), and loads content packs.
- `content/*.json` holds the content packs bundled with the site. Packs loaded on the Files page stay in that browser only. This is the place for anything that should not be published, such as past-paper items.

## Interface
Two registers; `DESIGN.md` says why.

- **Lattice (the home page) is the toy.**
  - Each hexagon is a chunk. Its six bonds close as mastery rises, and an aromatic ring appears at the 85% target (independent stage or later). The pink cell is the scheduler's pick.
  - The pink ring starts a **triage round**: ten questions, twenty seconds each. You name each question's chunk by tapping its hexagon. The counters show the seconds left and the number named. The ring reacts: a radical dot on a streak of three, a "+" (unstable) after two misses in a row, aromatic after nine or more of ten.
  - The left buttons recolour the lattice by mastery, due date, exam marks or last error.
- **Everything else is calm.**
  - Practice: the question is the largest thing on the page. Worked examples, hints and model answers sit in a side column.
  - Chunks: a gallery of plates. Each plate is developed by your attempts: numeric items redraw the exact problem you solved (its numbers are regenerated from the stored seed), self-marked items add one more member of the chunk's family. Right answers print in full ink, partly right ones in the mid tone, wrong ones faintly. The newest trace draws in once.
  - Chunk pages, the log and files share one two-column layout.

## Content pack format (`y2s2-content/1`)
- `modules[]`: `{code, name, chunks[]: {id, name, short, marks, kind, blurb}}`. `kind` is one of computation, data, derivation, explanation, transfer, recall. `short` is the name shown on the lattice during triage (`|` breaks the line).
- `items[]`: `{id, chunk: "CODE/ID", type: "numeric" | "self", marks, prompt, hint?, author, source}`.
  - numeric items add: `gen`, `sf`, `unit`, `worked` (templates use `{param}`).
  - self-marked items add: `answer`, `rubric[]`.
