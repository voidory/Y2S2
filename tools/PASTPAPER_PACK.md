# Private CM2041 past-paper pack

`tools/build_pastpaper_pack.py` builds a PRIVATE content pack of real CM2041 past-paper
question parts, authored from `modules/CM2041/audit.csv`. The output is **git-ignored** and
**never published**: it holds real past-paper material, so it must stay out of the repo and out
of the built site.

## What it produces

- Output: `app/private/cm2041-pastpapers.json` (a `y2s2-content/1` pack).
- 53 `self` items, one per non-held-out CM2041 audit row, attached to the existing bundled
  CM2041 chunks (T1-T6, K1-K7, S1-S4 defined in `app/content/cm2041.json`).
- The pack carries a `modules` entry for `CM2041` with an empty `chunks` list. `store.mergePacks`
  keeps the bundled chunk when a loaded pack repeats a code with no new chunk ids, and items
  attach by their `chunk` string `CM2041/<id>`.

## How to run

```sh
python3 tools/build_pastpaper_pack.py      # writes app/private/cm2041-pastpapers.json
python3 tools/test_pastpaper_pack.py       # held-out guard + item-shape + no-leak checks
cd app && npm test                         # app suite (includes app/test/pastpaper.test.mjs)
```

The `.mjs` test merges the bundled pack and the private pack through the real `store.mergePacks`
and asserts every private item's chunk resolves. It **skips** when `app/private/` has not been
generated (e.g. a fresh checkout), so `npm test` stays green with or without the private file.

## Privacy

- The pack is written to `app/private/`, which is in `.gitignore`. It is never committed.
- It is **not** added to the `PACKS` list in `tools/build_app.py`, so it is never inlined into
  `app/index.html`. (`build_app.py` PACKS stays `cm2041.json` + `cm2031.json` only.)
- The user loads it on the Files page; it stays in their browser.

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

## Accuracy

Items are **paraphrased** from the audit's coded scheme, `taught_at`, `given` and `notes`. The raw
past-paper text is not in the working tree, so nothing is copied verbatim and no numbers are
invented. `author` is the paper (e.g. `CM2041 final AY22/23`), never `claude`; `source` names the
exact paper and question part. Where the audit records a solution-file error, the item uses the
**corrected** value and notes in one line that the tutor/student solution is off:

- final AY22/23 Q1c: the solution's final line drops the `1/gamma` factor.
- final AY22/23 Q2: the solution never computes `delta-H` (corrected ~= -294 J).
- final AY23/24 Q1b: the solution's "358 J" should be 19.25 kJ; the question says "copper" for iron blocks.
- CA1 AY23/24 Q4: the printed exponent `gamma` should be `1/gamma` (numbers right).
- CA1 AY23/24 Q5: no worked solution in the file (computed -40.5 kJ/mol).
- CA2 AY23/24 Q2: `k` at 60 s is 1.17e-2, not the printed 1.16e-2.

Uncertain chemistry is flagged where the audit flags it (e.g. whether final AY22/23 Q4 uses equal
dipole lengths; whether final AY23/24 Q2a's `Cv` is stated on the paper).

## CM2031 is deferred

CM2031 questions need structures read from page images, and this environment has no PDF tooling
(`pdftoppm` / poppler / PyMuPDF) and a read-only filesystem (no `pip`). No CM2031 past-paper
content is fabricated. CM2031 is a follow-up once PDF/structure tooling is available.
