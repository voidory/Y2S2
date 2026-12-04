# Feature review: what's ready to ship, what's left — v1 (4 Dec 2026)

Written while you slept, while the design verdict is pending. Everything I state about the app was checked tonight, on branch `claude/admiring-goldberg-vqqo9o`:
- `npm test`: 39 of 39 pass.
- `tools/build_app.py` rebuilds `app/index.html` byte-for-byte, so the built file is current.
- A browser smoke test opened all 6 pages at 1440×900 and 390×844, with no overflow.

Where something is my judgement rather than a check, it says so.

## Bottom line
- **The app works today, but is not shippable as-is.** It is a working, tested v1: a complete CM2041 drill tool, and a CM2031 tool for reagent → product drills. Three things block shipping:
  1. The repo is still public. Pages would publish the lexicon and computed answers, and past-paper text could never go in.
  2. Fonts load from the internet, so offline it falls back to system fonts.
  3. Its interface is the one you rejected as AI-like.
- **Where the content falls short.** It covers the predict-the-product share of CM2031 well (57% of audited marks). It barely touches synthesis (13%), ranking and explanation (18%) and mechanisms (11%). Every CM2031 drill is Claude-written; there are no real past-paper questions in the app yet.
- **Recommended first ship.** Index's motion and question flow, your chosen map, group sessions, the name-the-pattern question, offline fonts and a private repo. Then:
  1. a private pack of real past-paper items;
  2. ranking drills;
  3. a timed-paper mode, before CM2031 CA1 in week 5.

## 1. Coded and ready (in `app/`, tested)

| feature | where | evidence | note |
|---|---|---|---|
| **Skill model and scheduler.** Per-chunk mastery that decays with time; a memory half-life; stages worked → guided → independent → timed. The next chunk is picked by marks × gap to target × overdue × repeat-error boost. | `src/model.js` | `model.test.mjs` | Has a module filter but **no group filter** yet (needed for "a session on just π electrophiles"; small). |
| **CM2041 content:** 17 chunks, 37 items (18 numeric, 19 self-marked). Every chunk has at least one item. | `content/cm2041.json` | `items.test.mjs` | 35 items are Claude-written and 2 come from lectures. Every chunk except K5 has 1–4 items, so heavy chunks repeat quickly (e.g. T1, 88 marks, has 1 item). |
| **Fresh numbers for computation items.** The answer is computed by code; wrong significant figures cost a mark. | `src/gen.js` | `items.test.mjs` | Generators were checked against independent Python values (2 Dec). |
| **Slip diagnosis.** A wrong number is matched to a named mistake ("fits", "Not this one"). Open slips pull their chunk forward. | `src/slips.js` | `slips.test.mjs` | The slips are my guesses. `tools/unmatched.mjs` lists the wrong answers no slip explains, once you have real attempts. |
| **CM2031 lexicon.** 130 entries: reagent → change → selectivity rule. Every example is checked by RDKit, with ring stereo checked in 3D. Course-versus-textbook differences are marked. | `modules/CM2031/lexicon/`, Lexicon page | `cm2031.test.mjs` | |
| **CM2031 drills:** 252 self-marked items (122 product, 122 reagent, 8 rule) across 23 of 25 chunks, with 202 molecule drawings built in. | `content/cm2031.json` | `cm2031.test.mjs` | All Claude-written from the lexicon, and labelled as such. |
| **Triage game.** Ten questions, 20 s each; name the chunk without solving it. | Lattice page | browser-checked | It belongs to the current UI; port the mechanic, not the look. |
| **Plates.** A chunk's picture is redrawn from your own attempts. | `src/plates.js` | `plates.test.mjs` | The redesign may drop or replace these. |
| **Log.** Attempts with the five error classes (selection, execution, recall, explanation, time), repeat errors and open slips. | Log page | | |
| **Progress.** Kept in localStorage, plus a progress file you save and reload (merged by attempt id). Private content packs load in the browser only. | `src/store.js`, Files page | | The private-pack path is how past-paper text can be used without publishing it. It is built but unused. |
| **Maths.** KaTeX rendering. Every TeX string in every pack is checked in strict mode. | `vendor/katex/` | `tex.test.mjs` | The fix for KaTeX's line break after "(" was found in the prototypes but **is not in the app's renderer yet**. |

**Ready, but not app features: data and analysis.**
- **CM2031 audit:** 12 papers, 558 marks.
- **CM2041 audit:** 7 papers, 650 marks.
- **Blind audits** of the held-out papers: tags and marks only.
- **`modules/CM2041/exercises.md`:** 47 tutorial answers computed by code.
- **Answer-key errors** recorded in both modules' notes: 5+ in CM2041 and about 10 in CM2031.

## 2. Built in prototypes only (must be ported)
These exist in `app/prototypes/round2/index.html` and the three round-3 maps, not in the app.

| feature | why it matters | port cost (my estimate) |
|---|---|---|
| **Group sessions:** pick one family, a whole category, or any mix; choose an ordering (interleaved, by group, weakest first, due, shuffled) and a length. | The thing you asked for in round 2. | Small: a scope filter in `rank`/`pickNext`, plus the ticket UI. |
| **Name-the-pattern question (A–E),** with an accepted second category and a note. | The Flynn & Ogilvie categorisation as a drill, i.e. the card sort. | Small in code. **It needs your check of the filing first.** |
| **Index motion language:** inversion select, band stretch, live reordering queue, re-weighting on results. | You preferred it. | Medium. |
| **The chosen map** (Table, Lines or Arrows). | The "mind" you carry into the exam. | Medium; its layout is frozen data. |

**Caveat on the prototypes' coverage.** They ran on a 35-entry sample of the lexicon. So many families there say "no questions yet" (e.g. acid–base, protecting groups) although the app has drills for them. The real coverage is the per-chunk table in §3. The port must use the full pack.

**Bug to carry over.** Index's ordering wheel sends a click on a neighbouring option to the front option. It is fixed in the three round-3 maps but not in `round2/index`.

## 3. Not built yet, ranked by marks at stake

**CM2031: where the audited marks are versus where the drills are.** These are app pack counts.

| chunk | audited marks | items now | gap |
|---|---|---|---|
| I15 Multi-step synthesis | 58 | 0 | **none at all.** Synthesis appears in 7 of 12 papers. |
| Q1 Acidity, basicity, nucleophilicity (ranking and explaining) | 44 | 3 | **large.** It appears in 9 of 12 papers; the item type is ranking plus a reasoning chain. |
| I9 Aromaticity | 22 | 1 | large |
| Q8 Michael and Robinson | 30 | 11 | The drills are product and reagent only. The **10-mark curved-arrow mechanism** (Robinson, Mitsunobu, Wittig) is not trained anywhere. |
| I13 Reductions, I14 Oxidations, Q4 Carbonyl reactions | 51, 40, 88 | 34, 22, 30 | fair, and these carry the finals |
| everything else | | | roughly proportionate |

**Missing features, in the order I'd build them.**
1. **Real past-paper items as a private pack.**
   - The principle is "prefer real problems", and every CM2031 drill is mine.
   - The CM2031 audit's strongest finding is recurrence: Robinson, Baeyer–Villiger, Birch, Mitsunobu and Wittig return year after year, often on the same substrate. Drilling the real boxes is the highest-leverage content step.
   - Build them as a pack loaded in the browser (never committed while the repo is public), using non-held-out papers only.
2. **Timed-paper (mock) mode.** The programme's testing principle is full timed papers with every error classified. The app has timed items but no paper mode. You would:
   - sit the held-out paper on paper;
   - enter the per-question marks and an error class for each.

   The scheduler then takes it from there. This needs no past-paper text in the app, only the blind-audit tags.
3. **Ranking and explanation drills for Q1 and I9.** Examples: rank by pKa, then state the chain charge → hybridisation → resonance → induction. These are self-marked against a rubric.
   - The content needs writing. The lecturers' explanations should come from the notes, not from me.
4. **Synthesis drills (I15).** Start with retrosynthesis of past-paper targets, broken into steps; self-marked.
5. **Structure input.** A structure editor in drills, checked by canonical SMILES (decision 3).
   - The RDKit check showed it is feasible: load the 7.4 MB library only for drawing drills.
   - Until then, every CM2031 answer is self-marked.
6. **Curved-arrow mechanism drills** for the recurring 10-mark items. These are the most expensive to build, and 11% of marks.
7. **CM2041 derivations** (261 of 650 marks; K4–K7, T3, S2). These are self-marked against a model answer.
   - The planned step scaffold with a symbolic check of the final expression is not built.
   - CM2041 also needs more items per chunk: T1 (88 marks) has one generator, which varies the numbers but not the question shape.
8. **K2 data-to-model tool:** fit the plot and read off the order and k. It has one numeric item now.
9. **Bookkeeping files** the handoff names: `chunks.md`, `errors.csv`, and the targets per module. The log covers errors inside the app, but nothing is exported yet.

## 4. Known debts and doubts
- **The category filing is mine and provisional.** It decides how name-the-pattern questions are marked. The ones I'm least sure of are hydride reductions, haloform and the three diazonium reactions. Each round-3 map adds its own provisional tags (sources, sinks, station order) in its `tags.js`.
- **Fonts are not offline.** `app/index.html` loads Google Fonts and KaTeX's fonts from jsdelivr; offline, 4 requests fail and system fonts are used. `tools/inline_html.py`, written for the prototypes, fixes this at a cost of about 0.5 MB.
- **Table's research claim, checked against the PDF:** Nelson, *Proc. Okla. Acad. Sci.* 80:71–78 (2000). The citation is real and the quotes are accurate.
  - The paper's text compares it to the periodic table's "holes" (p. 71).
  - The headline "20% higher" is relative: 77% against 64% correct on the relevant exam questions (77/64 ≈ 1.20).
  - That gap is for the group that used the guide outside class only (n = 17), against a control group (n = 63). Students were randomly assigned; the design was post-test only, in one course.
  - The paper itself argues the gain came from the independent effort of working out how to use the guide.
  - So it is weak evidence that the format helps, and some evidence for working through it yourself rather than being shown.
- **The evidence for some weights is thin.** The CM2041 S-chunk weights come from two finals. CM2031 CA2 can change format year to year (2026 slides said "30 min test, TBD").
- **The repo is public** (checked tonight: `private: false`, no Pages). This blocks both shipping on Pages and putting past-paper text anywhere in the repo.

## 5. Decisions waiting for you
1. **Map:** Table, Lines or Arrows, or a mix. All three are built on Index's motion.
2. **Category filing:** check it, or tell me to ship it labelled as provisional.
3. **Repo:** make it private, then Pages.
4. **Scope of v1:** my recommendation is the bottom line above. Then merge to `main`.
