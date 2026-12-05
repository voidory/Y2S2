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

## Atlas and Forms (embedded views)
- **Atlas** (CM2031, `prototypes/round4/atlas/`) and **Forms** (CM2041, `prototypes/round5/forms/`) are built to single files (`tools/inline_html.py`). `build_app.py` inlines them, and the app shows each in an iframe on its own page (`#/atlas`, `#/forms`).
- `prototypes/bridge.js` connects them:
  - before a view's scripts run, the app writes `window.__Y2__` into it. For Atlas that is the mastery per reaction, computed by `model.js` (`refState`) from every attempt that names the reaction: Atlas drills, and practice items of its lexicon entry;
  - each answer goes back with `Y2.log()` (postMessage) and joins the app's single attempt log.
- Opened on its own, a view keeps its sample data and logs nothing.
- **What each drill logs:**
  - Atlas product, reagent and rule drills are self-marked on paper, so they log as independent. A miss is a recall error (product, reagent) or an explanation error (rule).
  - Atlas choice drills (translate, disconnect, route) log as guided. A miss is a selection error.
  - Atlas class-map recall logs with `kind: "map"`. Forms triage logs with `kind: "triage"`. Neither moves mastery, because they measure selection, not the chunk.

## One attempt record
Every view writes the same shape: `{id, t, chunk: "CODE/ID", item, score 0..1, stage 0..3, marks, secs, err, kind?, ref?, drill?, src?, errBy?, answer?}`. `store.addAttempt` rejects anything else.

**errors.csv** (Log or Files page) has one row per attempt that lost marks, with its error class and who assigned it:
- `drill`: the drill's default class;
- `auto`: slip diagnosis;
- `you`.

## Scope
The lattice's Scope menu limits what the scheduler picks; chunks outside the scope fade:
- **an assessment** (CA1, CA2, final);
- **an area.**

`build_app.py` derives each chunk's assessments from the audits. The held-out blind audit is never used. The rules:
- the final covers every chunk;
- CM2041 goes by area: thermo is CA1, kinetics is CA2;
- CM2031 goes by audit skill, plus a lecturer statement: CA2 covers Qiao's lectures 1–6, which are chunks Q1–Q8.

Once `calendar.json` has dates, the next assessment is marked "(next)".

## Content pack format (`y2s2-content/1`)
- `modules[]`: `{code, name, chunks[]: {id, name, short, marks, kind, blurb}}`. `kind` is one of computation, data, derivation, explanation, transfer, recall. `short` is the name shown on the lattice during triage (`|` breaks the line).
- `items[]`: `{id, chunk: "CODE/ID", type: "numeric" | "self", marks, prompt, hint?, author, source}`.
  - numeric items add: `gen`, `sf`, `unit`, `worked` (templates use `{param}`).
  - self-marked items add: `answer`, `rubric[]`.
