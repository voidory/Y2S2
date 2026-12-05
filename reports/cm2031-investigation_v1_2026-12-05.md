# CM2031 past-paper pack: investigation findings (v1, 5 Dec 2026)

Answers the three questions in `reports/cm2031-investigation-brief_v1_2026-12-05.md`.
Investigation only. No pack items, SMILES, `build_app.py` or `PACKS` changes. Companion file:
`reports/cm2031-coverage_v1_2026-12-05.csv` (one row per audited part, with its bucket and lexicon ids).

## Summary

1. **Held-out boundary.** The manifest holds out exactly CA1 AY25/26, CA2 AY24/25 and final AY24/25, each with its solutions. None of them appears in `audit.csv` or in any lexicon `seen`. **CA1 AY24/25 is in scope.** It is a distinct file that labels itself 2024–2025, so it is not a mislabelled AY25/26.
   The `CA1_*_Merged.pdf` compilations **do** appear to carry AY25/26 material on their last three pages. However, the manifest does **not** flag them `held_out=yes`. See §1.3.
2. **Environment.** **(a) Yes**, the CM2031 PDFs render and are readable, scans included. **(b) Yes**, RDKit installs to a writable target dir. With it, the existing `build_lexicon.py` and `build_cm2031_pack.py` run and reproduce the committed outputs byte-for-byte. All three plan options are open.
3. **Lexicon coverage.** 177 of 181 audited parts link to a lexicon entry through `seen`. **That link is to the reaction type, not to the question.** On the one paper I checked part by part, only 2 of 18 `predict` parts used the same compounds as the lexicon `ex`. So option 1 as written ("reuse the lexicon's SMILES, no new drawing") would show an analogue under a real-paper label. That breaks the "never invent exam content" rule. **Recommendation: go straight to option 2.** Transcribe each question's own compounds as SMILES from the rendered pages, validate them with RDKit, and use the lexicon link for chunk, rule and explanation. See §3.3.

## 1. Held-out boundary (gate)

### 1.1 From the manifest
`held_out=yes` rows for CM2031, re-derived from `manifest.csv`:

| file | kind | year |
|---|---|---|
| `CA1/CM2031_AY2526_Sem2_CA1_Question.pdf` / `_Answer.pdf` | ca1 / ca1-soln | AY25/26 |
| `CA2/2025-CA2-Qns.pdf` / `-Ans.pdf` | ca2 / ca2-soln | AY24/25 |
| `Exam/CM2031_AY2425_Sem2_Final_Question [Easy].pdf` / `_Answer.pdf` | final / final-soln | AY24/25 |

This matches the brief's preliminary finding. All five CA1 AY20/21–AY24/25 rows are `held_out=''`. The `CA2/Past year CA2 (AY24 25)*.pdf` files sit next to the held-out CM2031 CA2, but they are CM2041 (kinetics) and are correctly flagged `yes` under that module.

### 1.2 Against the audit and the lexicon
- I ran the CM2041 generator's own functions, `load_held_out` and `paper_identity` from `tools/build_pastpaper_pack.py`, on the CM2031 data.
  - Held-out identities: `(CM2031, ca1, AY25/26)`, `(CM2031, ca2, AY24/25)`, `(CM2031, final, AY24/25)`, plus `(CM2031, compilation, '')`.
  - The audit's 12 paper identities (CA1 AY20/21–AY24/25, CA2 AY21/22–AY23/24, final AY20/21–AY23/24) **do not intersect** them.
- No audit field (`taught_at` and `notes` included) mentions `Merged`, AY25/26, the 2025 CA2 or the AY24/25 final.
- None of the lexicon's 222 `seen` strings names a held-out paper.
- **Mislabel check.** I searched the CA1 files' text layers for year tokens, printing nothing else.
  - `AY2425` Question and Answer both contain "2024–2025".
  - `AY2526` Question contains "2025–2026".
  - The two files differ (md5).
  - So the audit's `CA1 AY24/25` is the real AY24/25 paper.

### 1.3 The Merged compilations: what they contain, found without reading them
I never displayed any compilation page or AY25/26 page. Everything below comes from fingerprints. The scripts printed file and page ids and scores only.

- **Pages 1–16 of each compilation are exact copies** of the AY24/25, AY23/24, AY22/23, AY21/22 and AY20/21 CA1 papers, without their cover pages, in that order. Each page has a pixel difference of 0.0 and an identical text-layer hash against the matching page of the individual file.
- **Pages 17–19 of each compilation match no individual page.** They have no text layer and are embedded raster images: 5 per compilation, about 950 px wide at about 153 ppi, so screenshots or crops rather than blank fillers.
- I ran multi-scale template matching (OpenCV, normalised cross-correlation) of those 10 images against 150-dpi renders of every individual CA1 page.
  - The best single score was **0.66, against AY25/26 Question page 3**.
  - AY25/26 Question p3 was also the top match for 5 of the 10 images. Other pages scored 0.15–0.43.
  - **Calibration:** a known crop of AY24/25 Q p2, saved as JPEG and rescaled, scores 0.50 against its true source with the same method.
  - So 0.66 is above a confirmed true match. At least one appendix image is very probably a crop of the held-out AY25/26 CA1. The weaker scores on the rest suggest annotated or re-typeset versions, but I can't tell which.

**Ruling.** Treat both compilations as held-out in full.
- They add nothing usable: pages 1–16 duplicate files you can already use, and pages 17–19 probably are the mock.
- Nothing in the audit or lexicon was sourced from them.

**The guard has a gap.** In `manifest.csv` the two compilations are `held_out=''`, with year `''` and kind `compilation`.
- The CM2041 generator does catch them by path, but it turns them into the identity `(CM2031, compilation, '')`.
- No audit row can ever map to that identity. For an audit-driven generator, the compilation guard therefore does nothing.
- Today's protection is only that nobody cited them.

**Recommendations for whoever builds the CM2031 generator** (not done here):
1. Set `held_out=yes` for the two compilation rows. They are hard-coded in `HELD_OUT` in `tools/build_manifest.py`; rebuild the manifest afterwards. This needs your OK, because it changes the held-out set that other tools read.
2. Reuse `load_held_out` and add a second check: abort on any audit row whose `taught_at`, `notes` or emitted `source` contains a held-out path or `Merged`. This mirrors `HeldOutError`.
3. Parameterise `MODULE` in `audit_identity`. It is currently a CM2041 constant.
4. In the test file, feed a fake `CA1 AY25/26` row and a fake row citing `CA1_Questions_Merged.pdf`, and assert both abort.

**Papers safe to author from:** CA1 AY20/21–AY24/25; CA2 AY21/22 (answers only, since the question paper is missing), AY22/23 and AY23/24; finals AY20/21–AY23/24. Use each paper's individual Question/Answer files only, never the compilations.

## 2. Environment capability (probed in this session, 5 Dec)

| check | result |
|---|---|
| `pdftoppm`, `pdftotext`, `pdfimages` | present (poppler) |
| `mutool`, `gs`, `qpdf` | missing (not needed) |
| ImageMagick `convert` | present (used for 4-up tiling) |
| Python | 3.13; `pdfplumber` 0.11, `PIL` 13.0, `pypdf` 6.17 present; `fitz` missing |
| site-packages | writable (unlike the planning sandbox) |
| RDKit | absent by default. `pip install --target <scratch>/pylibs rdkit` installed **2026.09.3**; `Chem.MolToSmiles(Chem.MolFromSmiles('OCC'))` → `CCO` |
| `build_lexicon.py` with RDKit on `PYTHONPATH` | "144 entries, 136 example reactions, all checked", exit 0 |
| `build_cm2031_pack.py` | 25 chunks, 280 items, 216 molecules; `git status` clean afterwards, so committed outputs reproduce exactly |
| OpenCV (for §1.3) | installs the same way (5.1.0) |
| `npm test` in `app/` | 48/48 pass |

**Rendering test.** I rendered final AY23/24 (Question) and the CA2 AY23/24 answers (a handwritten-photo scan) with `pdftoppm -r 70 -png` and tiled them 4-up. Both are readable, structures and stereo wedges included. For transcribing SMILES I'd render single pages at 100–150 dpi: 70 dpi is enough to read a page, not to settle wedge or hash bonds.

**Verdict:** (a) render: **yes**; (b) RDKit: **yes**, via `--target` plus `PYTHONPATH`. The install doesn't persist past the container. A future session should repeat the `pip install --target` step, or put it in the environment's setup script.

## 3. Lexicon coverage of the audited questions

### 3.1 Method
- The lexicon is 3 files with 144 entries; 136 have `ex` and 116 cite a paper. All three counts are confirmed.
- I matched each `seen` string to audit `(paper, q)` after normalising whitespace and "boxes" to "box".
  - **exact:** the identifiers are equal.
  - **loose:** `seen` is less specific than the audit part (e.g. `1(c)` against `1(c) C–D`, or `A5` against `A5 box 1`), or one letter range contains the other (`1(a)A` against `1(a) A–B`).
- Every one of the 222 `seen` strings matched at least one audit row.
- Buckets:
  - **(a)** `predict`/`mechanism` with a linked entry that has an `ex`.
  - **(b)** `explain`/`recall`/`propose`.
  - **(c)** `predict`/`mechanism` with no linked entry.

### 3.2 Table (parts, with marks in brackets)

| paper | parts | marks | (a) exact | (a) loose | (b) text-type | (c) no entry |
|---|---:|---:|---:|---:|---:|---:|
| CA1 AY20/21 | 10 | 20 | 8 (11) | 0 | 2 (9) | 0 |
| CA1 AY21/22 | 11 | 20 | 10 (16) | 0 | 1 (4) | 0 |
| CA1 AY22/23 | 9 | 20 | 6 (6) | 0 | 3 (14) | 0 |
| CA1 AY23/24 | 9 | 20 | 6 (6) | 0 | 3 (14) | 0 |
| CA1 AY24/25 | 9 | 20 | 7 (10) | 0 | 2 (10) | 0 |
| final AY20/21 | 26 | 100 | 18 (53) | 2 (12) | 4 (25) | 2 (10) |
| final AY21/22 | 20 | 98 | 9 (37) | 5 (33) | 6 (28) | 0 |
| final AY22/23 | 24 | 100 | 16 (54) | 2 (12) | 6 (34) | 0 |
| final AY23/24 | 24 | 100 | 19 (74) | 1 (6) | 4 (20) | 0 |
| CA2 AY21/22 | 13 | 20 | 9 (12) | 1 (2) | 3 (6) | 0 |
| CA2 AY22/23 | 13 | 20 | 11 (16) | 0 | 2 (4) | 0 |
| CA2 AY23/24 | 13 | 20 | 9 (10) | 0 | 4 (10) | 0 |
| **total** | **181** | **558** | **128 (305)** | **11 (65)** | **40 (178)** | **2 (10)** |

Types: 131 predict, 26 explain, 12 propose, 10 mechanism, 2 recall. No compute or derive rows exist.

Bucket (c) has 2 rows, both with no lexicon entry at all: **final AY20/21 6(a)** (polyketide cyclisation mechanism, 8 marks) and **6(c)** (keto–enol aromatisation mechanism, 2 marks).

The 11 loose rows are final AY20/21 2(b), 2(c); final AY21/22 1(c), 1(g), 1(h), 1(j), 1(k); final AY22/23 1(c), 1(i); final AY23/24 1(d); CA2 AY21/22 A5 boxes 2–3. For each, check that the linked entry covers every letter in the range.

### 3.3 Why "maps to the lexicon" does not mean "authorable without new structures"
The plan assumes a `seen` match lets an item reuse the entry's `ex` SMILES. I tested that on final AY23/24 Q1, comparing the rendered page with the `ex` of every entry that cites it:

- **Same compounds (2 of 18 rows):** 1(h)K (PhCHO + acetone → benzalacetone) and 1(j)P (cyclohexanone → methylenecyclohexane, Ph₃P=CH₂).
- **Near (1):** 1(k)R. The exam uses iodocyclohexane; the `ex` uses bromocyclohexane. Same product.
- **Analogue only (15).** Examples:
  - 1(b): exam has 3-methylanisole with Na/EtOH; `ex` has anisole with Li.
  - 1(g): exam has a stereodefined 1-phenylpropan-2-ol; `ex` has 2-butanol.
  - 1(f): exam has lithium N-methylanilide plus 4-chloronitrobenzene; `ex` has 2,4-dinitrochlorobenzene with NaOMe.
  - 1(i): exam has a keto-aldehyde; `ex` has octane-2,7-dione.

This is one paper. The others may differ, but the lexicon was built as one generic example per reaction, so I expect the same pattern. The **(a) column measures how well the lexicon covers the reaction types, not how many questions can be reproduced.**

A faithful past-paper item needs the question's own compounds. An item that shows the lexicon `ex` under `source = "final AY23/24 1(b)"` would present invented content as exam content.

The **(b) column is not structure-free either.** Most explain rows put drawn molecules in the prompt even though the answer is prose. Examples: pKa rankings (final AY23/24 2(a)), radical rankings (2(b)), "pick the aromatic species" (3(b), CA1 AY20/21 2(1), AY22/23 2(1)), and pyridine/pyrazine/pyrrole basicity. Propose rows name or draw a start and a target.
- Judging from the audit notes and the AY23/24 page, only a minority are truly text-only: e.g. final AY23/24 3(a), "conditions for aromaticity", and final AY21/22 3 (PDC wet/dry). I didn't verify every page.
- Writing drawn compounds out as names would change the skill being tested, which includes recognising the structure.

### 3.4 What each option yields now

- **Option 1 as specified:** about 2–3 faithful structure items per paper, plus the few text-only explain rows. A thin pack with mislabelling risk. **Not recommended.**
- **Option 1, reframed as "lexicon-linked variants":** items that say "same reaction as final AY23/24 1(b)" and show the `ex`, with `author: claude`. They can be built immediately. But they are Claude-written drills that duplicate what `cm2031.json` already does (280 lexicon drills). It's a different product from a past-paper pack.
- **Option 2 (recommended, now open):**
  - For each row, render the page at 100–150 dpi and transcribe the question's compounds as SMILES or reaction SMILES.
  - RDKit validates them and draws them through the existing `molsvg`/`<x-scheme>` path.
  - The linked lexicon id (177 of 181 rows) supplies chunk, rule, `differs` and the explanation in the answer.
  - Workload: 141 predict/mechanism rows plus most of the 40 text-type rows need prompt structures. Expect several sessions; the CA1s are small (9–11 rows each), so they make a good first batch.
- **Option 3:** no longer needed for tooling reasons.

### 3.5 Things the builder must carry over (from the audit, not new findings)
- 32 rows have a `solution_check` that does not start with `ok` (39 counting "ok" with a caveat). Among them:
  - Errors: final AY22/23 5 (Friedel–Crafts on aniline) and AY23/24 1(f) H (key drops the N-methyl).
  - Doubtful: CA1 AY23/24 3; final AY20/21 2(h)S, AY21/22 1(b)B, AY22/23 1(n)S; CA2 AY23/24 box 6 and 3a.
  - Not checked or key missing: CA1 AY22/23 1(1)A, AY24/25 1(1)B; final AY20/21 3(e), AY21/22 1(f)H, 1(i)M, 2(a)ii, AY23/24 1(i)M.
  - Key gives no mechanism: AY23/24 4 and 5.
  - The whole CA2 AY23/24 key is an unofficial handwritten photo.
  - Each answer must be worked out, not copied from the key. Where the stereo or mechanism is uncertain, flag it rather than resolving it silently.
- 4 lexicon entries carry an open `check` (halolactonisation, azide-reduction, bulky-hydride-equatorial, hwe). Items built on them should inherit the flag.
- **Chemistry I'd flag but haven't settled.** The lexicon's `enone-reduction` `ex` shows NaBH₄ reducing cyclohexenone all the way to cyclohexanol. Textbook behaviour for NaBH₄ in MeOH without CeCl₃ is a mixture of 1,2- and 1,4-reduction, so this is a course-vs-textbook point. Check the notes before using it for final AY23/24 1(i)M, whose key is already marked unclear.

## 4. What the next session can do, and what needs your decision

**Can start immediately (no decision needed):**
- Install RDKit with `--target`.
- Write `tools/build_cm2031_pastpaper_pack.py` with the strengthened guard (§1.3, points 2–4) and its test, carrying no items yet.
- Then transcribe the CA1 AY20/21–AY24/25 rows using option 2.

**Needs your OK:**
1. Flag the two `CA1_*_Merged.pdf` rows `held_out=yes` in `build_manifest.py` and the manifest (§1.3).
2. Accept option 2 in place of option 1. Or, if you want something shippable sooner, accept clearly labelled Claude-written "lexicon-linked variants" as an interim, kept separate from the past-paper items.
3. Make the RDKit install persistent. Either add `pip install --target` to the cloud environment's setup script, or pin `rdkit` somewhere the tools document.

## How these findings were produced
All scripts ran from the session scratchpad, not the repo. Source PDFs were extracted from `origin/Sources` into an isolated directory. The scripts:
- fingerprinted every page (32×44 greyscale thumbnail plus a normalised text hash);
- extracted embedded images with `pdfimages`;
- template-matched them with OpenCV, against a positive control.

The only CM2031 pages displayed for reading were final AY23/24 Question pp. 2–5 and the CA2 AY23/24 Answer pp. 1–4, both non-held-out. From held-out files, only year tokens ("2025–2026") were printed.
