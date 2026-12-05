# CM2041 past-paper pack

`tools/build_pastpaper_pack.py` builds a content pack of real CM2041 past-paper
question parts: one item per row of `modules/CM2041/audit.csv`, with its text from
`modules/CM2041/pastpaper/*.json`. It is a normal committed, bundled
content pack: the generated JSON is tracked under `app/content/` and inlined into the built
`app/index.html` like the other packs.

## What it produces

- Output: `app/content/cm2041-pastpapers.json` (a `y2s2-content/1` pack), tracked in git.
- 53 `self` items, one per non-held-out CM2041 audit row, attached to the existing bundled
  CM2041 chunks (T1-T6, K1-K7, S1-S4 defined in `app/content/cm2041.json`).
- The pack carries a `modules` entry for `CM2041` with an empty `chunks` list. `store.mergePacks`
  keeps the bundled chunk when a pack repeats a code with no new chunk ids, and items
  attach by their `chunk` string `CM2041/<id>`.

## How to run

```sh
python3 tools/build_pastpaper_pack.py      # writes app/content/cm2041-pastpapers.json
python3 tools/test_pastpaper_pack.py       # held-out guard + item-shape + no-leak checks
cd app && npm test                         # app suite (includes app/test/pastpaper.test.mjs)
python3 tools/build_app.py                 # rebuilds app/index.html with the pack inlined
```

The `.mjs` test merges the bundled CM2041 pack and the past-paper pack through the real
`store.mergePacks` and asserts every item's chunk resolves. It runs unconditionally against the
committed `app/content/cm2041-pastpapers.json`.

## Bundling

- The pack lives in `app/content/` (the bundled-pack directory) and is committed to the repo.
- It is listed in the `PACKS` array in `tools/build_app.py` (`cm2041.json`,
  `cm2041-pastpapers.json`, `cm2031.json`), so `build_app.py` inlines it into `app/index.html`.
- It carries an empty `chunks` list for `CM2041`; because `cm2041.json` is listed first, the
  bundled CM2041 module (with its chunks) seeds the merge and the past-paper pack only adds
  items. No chunk collision, nothing lost.

## Held-out exclusion (mechanical, enforced in code)

The generator reads `manifest.csv`, builds the set of held-out `(module, kind, year)` identities
from rows with `held_out == yes`, and also treats any `CA1/CA1_*_Merged.pdf` compilation as
held-out. Every audit row is mapped to the same identity, and the tool **aborts**
(`HeldOutError`) if it is ever asked to emit a held-out paper. The CM2041 audit already contains
only non-held-out rows, but the guard still runs and is proven by a test that feeds it a held-out
paper identity and asserts it refuses.

Held-out papers excluded: CM2041 CA1/CA2/final AY24/25 (and CM2031 CA1 AY25/26, CM2031 CA2 AY24/25,
CM2031 final AY24/25, plus the CA1 merged compilations).

## Papers used

Only non-held-out CM2041 papers, all from `audit.csv`:

- CA1 AY22/23, CA1 AY23/24
- CA2 AY21/22, CA2 AY22/23, CA2 AY23/24
- final AY22/23, final AY23/24

No held-out paper was read, quoted, or turned into an item.

## Content files (`modules/CM2041/pastpaper/<kind>-ay<yyyy>.json`)

One file per paper, transcribed from the source PDFs on the `Sources` branch (each file's `source` names them;
CA2 answers are handwritten scans, read as images). Shape:

```json
{ "paper": "final AY23/24", "source": "...",
  "questions": { "4": "<stem shared by every part of Q4: text, data table, inline SVG figure>" },
  "items": { "4a-c": { "prompt": "...", "answer": "...", "rubric": [["point", 3], ...], "check": null } } }
```

- Item keys are the audit's `q` values; the generator fails if an audit row has no item.
- The item prompt is the question stem plus the part prompt, so each part stands alone. Where a part
  depends on an earlier one, its prompt restates the result it needs.
- Figures are redrawn as inline SVG from the printed ones (labelled "Redrawn"), data tables as HTML.
- Answers are step-by-step and every number is **recomputed**, not copied from the tutor solutions.
- `rubric` points carry marks that must sum to the audit's marks for the part (the generator and both test
  suites check). The papers give totals only, so the split per point is Claude's. The app scores self items
  by these weights and shows each point's marks.
- `check` holds notes on the source (solution errors, slips in the question); the app shows them labelled
  "About the source" with the model answer. Never put them in `prompt`, `answer` or `rubric`: the content lint
  (`tools/content_lint.py`, run by `build_app.py`) fails the build on NOTE/TODO/CAUTION there, on a prompt that
  points at a figure or table it lacks, and on an answer too short for its marks.

Source problems recorded in `check`:

- final AY22/23 Q1c: the solution's last line drops the `1/gamma` factor.
- final AY22/23 Q2: the solution uses 1.01e5 Pa/atm and never computes `delta-H` (−294 J).
- final AY23/24 Q1b: the question says "copper" for iron blocks; the solution's "358 J" should be 1.93e4 J.
- final AY23/24 Q2a: `Cv,m` is not on the paper; the solution's number needs 3/2 R.
- CA1 AY22/23 Q5: the solution adds J to kJ without converting (number right).
- CA1 AY23/24 Q3: typo 0.02002 in the working (answer right).
- CA1 AY23/24 Q4: the printed exponent `gamma` should be `1/gamma`; w is −465 J unrounded.
- CA1 AY23/24 Q5: no worked solution in the file (computed −40.5 kJ/mol).
- CA2 AY23/24 Q1: the marker accepts 760 s and 762 s.
- CA2 AY23/24 Q2: `k` at 60 s is 1.17e-2, not the printed 1.16e-2.

## CM2031 (`tools/build_cm2031_pastpaper_pack.py`)

Option 2 of `reports/plan-cm2031-pack_v1_2026-12-05.md`: each question part is transcribed by hand
from the rendered question and key pages into `modules/CM2031/pastpaper/<kind>-ay<yy><yy>.json`
(one file per paper; format in the generator's docstring). The generator writes
`app/content/cm2031-pastpapers.json`, which `build_app.py` bundles after `cm2031.json`.

- **Held-out guard**: shared with the CM2041 generator (`tools/heldout_guard.py`). It checks the
  paper identity and also the `taught_at`, `notes` and every emitted string (prompt, answer, key,
  flag, source) for held-out file paths, basenames or `_Merged`. Any hit aborts the build.
- **Chemistry**: every SMILES is parsed with RDKit. Every molecule with stereo must be covered by a
  `checks` entry whose claims (ring cis/trans from 3D embeddings, R/S, E/Z; a mapped explicit H such as `[H:5]` can be named, e.g. a ring-fusion H) all hold, or the build
  aborts (`ChemError`). Structures are drawn with `tools/molsvg.py`.
- **Items** are `self` items with `marks` from the audit row and the chunk taken from the audit skill.
  `author` is the paper. `key` text appears under "How the key marks it". `flag` text appears as
  "Not settled".
- **Labels (decision 14)**: every answer ends with one line saying what it rests on. The default is
  the paper's key (for CA2 AY23/24, the handwritten unofficial script). `basis` overrides it:
  `notes` (the lecture notes, with page, where a key contradicts them), `textbook` (the course does
  not cover the case) or `claude` (no key answer; say why). The answer follows the course. Where the
  textbook differs, `textbook` {`says`, `ref`} adds a "Textbook differs" note naming the book
  (Clayden 2nd ed. / McMurry 8th ed., the course's recommended texts; pages not checked).
- **App**: reaction schemes live in the pack's `schemes` (ids `<item>-<name>`; `<x-scheme e="@name">`
  in item files). `hide` takes one or more of `p`, `a`, `r`, `r0`, `r1`, separated by spaces (`hide="r p"` for a box on both sides of a chain step). `<x-mols s="smi smi" c="cap|cap">` draws a row of molecules.
- **Tests**: `python3 tools/test_cm2031_pastpaper_pack.py` (guard refusals, stereo checks bite, pack
  current, every audit row authored, two-atom radical drawing, every answer labelled) and `app/test/cm2031-pastpaper.test.mjs` (merge, drawings, links, no
  held-out markers).

Done: every non-held-out audit row: 48 CA1 (AY20/21–AY24/25), 39 CA2 (AY21/22–AY23/24) and 94 finals
(AY20/21–AY23/24), 181 items. The generator prints any audit row added later that has no item.

## Parked problems (decision 15)
`modules/CM2031/issues.json` lists every open problem; `tools/cm2031_issues.py` validates it (ids, categories, one
`asIs` option, items and lexicon ids that exist, no held-out paper or file) and the generator marks the affected items
`parked: [issue ids]` and ships the issues in the pack (`issues`). The app keeps parked items out of practice until
every issue that parks them is settled on the resolve page. To apply a user's decision: read `decisions` in their
progress file, rewrite the items to match if the choice was not `asIs`, then remove the issue (or set `park: false`).
