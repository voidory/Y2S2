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

  The next chunk is the one with the highest marks weight × (gap to the 85% target + uncertainty) × how overdue it is × a boost for a repeated error.
- `src/gen.js` generates fresh numbers for computation items and computes the answers. It also applies the CM2041 rule that wrong significant figures cost 1 mark.
- `src/store.js` keeps progress in localStorage, saves and loads progress files (loading one merges by attempt id), and loads content packs.
- `content/*.json` holds the content packs bundled with the site. Packs loaded on the Files page stay in that browser only. This is the place for anything that should not be published, such as past-paper items.

## Interface
The lattice page is the home screen. Each hexagon is a chunk. Its six bonds close as mastery rises, and an aromatic ring appears once it reaches the 85% target at the independent stage or later. The pink cell is the scheduler's pick. The left buttons recolour the lattice by mastery, due date, exam marks or last error. The LCD readouts show the share of audited marks in chunks at target, and attempts made today.

## Content pack format (`y2s2-content/1`)
- `modules[]`: `{code, name, chunks[]: {id, name, marks, kind}}`. `kind` is one of computation, data, derivation, explanation, transfer, recall.
- `items[]`: `{id, chunk: "CODE/ID", type: "numeric" | "self", marks, prompt, hint?, author, source}`.
  - numeric items add: `gen`, `sf`, `unit`, `worked` (templates use `{param}`).
  - self-marked items add: `answer`, `rubric[]`.
