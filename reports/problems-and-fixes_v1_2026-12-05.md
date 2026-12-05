# Open problems in both sections, and how to fix them — v1 (5 Dec 2026)

Scope: every known problem in the organic side (CM2031, Atlas) and the physical side (CM2041, Forms). That covers their data, the training design, the UI, and the infrastructure around them.

Sources:
- Atlas NOTES and the round 4 report;
- the round 5 report;
- the feature review (4 Dec);
- `modules/CM2031/atlas.md`;
- the audits;
- a fresh count of the class graph (§1).

**The short version.** Most problems come from five root causes, so fixing causes beats fixing symptoms:
- one example per reaction;
- provisional filings;
- no real exam items;
- prototypes outside the app;
- unmarked self-marking.

## 1. Root causes

### R1. The organic class graph rests on single examples
- **What it is.** Every Atlas arrow comes from one example reaction, first class in → first class out.
- **Counted today:**
  - 122 of 130 reactions have an example;
  - they give 76 class-to-class arrows, and **50 of the 76 rest on one reaction**;
  - **17 of 39 classes have no outgoing arrow at all**, among them acyl chloride, anhydride, nitrile, imine, lactone, acetal and silyl ether.
  - So "what can an acyl chloride become?" has no answer on the map, although acyl chlorides are central to the course.
- **What it breaks:**
  - **routes:** missing routes, and odd ones ("amide → lactone");
  - **recall:** right picks are marked wrong (aldehyde → alcohol). Substrate-specific examples are treated as true for the whole class (acid → ketone holds only for a β-keto acid);
  - **the route drill** and the translate distractors;
  - **any future synthesis drill**, which would mark against the same graph.
- **Fix: a scope table checked by RDKit, not by me.**
  1. For each lexicon entry, write a reaction template: a reaction SMARTS, the reacting core only.
  2. Write a small set of representative substrates for each class.
  3. RDKit applies every template to every representative and records which classes react and what class comes out.
  4. The graph becomes "template × substrate class → product class". It is machine-checked, so I'm not hand-claiming scope.
- **Two limits:**
  - **Course scope still rules.** A transformation the notes never teach is tagged `textbook` and kept out of recall marking, using the lexicon's existing `differs` field.
  - **Templates over-generate.** They don't see chemoselectivity, so each new arrow needs one line of course evidence (notes page or tutorial) before recall counts it. I do that lookup; you see only the arrows where the notes are silent.
- **Cost:** about 1–2 sessions. Templates are short; the course-evidence pass is the long part.

### R2. Provisional filings decide how drills are marked
- **What it is.** All 130 reactions carry at least one provisional field:
  - 95 category filings;
  - source/sink;
  - reagent class;
  - the oxidation table (arene 0, enone 3, epoxide 2);
  - 4 motif stretches;
  - 5 C–H fallbacks.
- **The plan so far** was to ask you to check them all. That is too slow, and it wastes your time on items the notes already settle.
- **Fix: triage the check.**
  1. **I check each provisional field against the lecture notes in `Sources` first.** The module defines what counts. Where the notes state it (a lecturer's mechanism, a named category), the field becomes `basis: notes` with the page.
  2. **What's left goes on one review page**, ranked by the audited marks that depend on it. Each item gets agree / disagree / unsure in one click, and the answers write back to the lexicon `check` field.
  3. **Until then, drills that depend on a still-provisional field say so** on the feedback line. A disputed answer goes to the error log as `disputed`, not as your error.
- **My guess:** the notes settle well over half. Your share then becomes a short review session instead of 130 items. I'll report the real split after the pass.

### R3. No real exam questions in either app
- **What it is.**
  - Every CM2031 drill, every CM2041 numeric item and every Forms triage stem is Claude-written.
  - The handoff's rule is to prefer real problems.
  - The variant/routine/twisted coding shows the CAs reuse tutorial items almost word for word (CM2041 CA1 has reused a tutorial exercise in each audited year), so the real items are the most valuable material there is.
- **Blocked by:** the repo is public (checked 4 Dec), and past-paper text cannot go in it.
- **Fix, choose one:**
  - **(a) Make voidory/Y2S2 private.** That takes one minute in GitHub settings. It also unblocks Pages. On a free plan, Pages from a private repo needs a paid plan, so hosting would move to a local file or another host.
  - **(b) Keep this repo public and create a second private repo just for the packs.** I can create it if you ask. The app loads the pack file in the browser, as CLAUDE.md already specifies.
- **My recommendation:** (b). It keeps the build public and hostable, and confines the copyrighted text.
- **Then build the private pack:**
  - tutorial sheets and non-held-out papers, as questions;
  - mark schemes where they exist, flagged with the solution errors already logged in each module's `notes.md`;
  - triage stems taken from the real question text.

### R4. The prototypes are not in the app
- **What it is.**
  - Atlas and Forms run on sample mastery.
  - Recall scores, triage results and ladder progress stay in each prototype's localStorage.
  - Nothing feeds the scheduler, which was meant to pick work by skill level × marks.
- **Fix: one port that does both modules.**
  1. Port Atlas and Forms as views over the app's existing `model.js` and `store.js`.
  2. Every drill writes the same attempt record: chunk, item, result, and error class (selection / execution / recall / explanation / time).
  3. Add the scope filter (this CA, this final, this family) to the scheduler.
  4. Export `errors.csv`, which the handoff names and which doesn't exist yet.
- **Order:** do this after R1–R2. Otherwise the port carries the wrong marking into stored progress.

### R5. Self-marking has no calibration
- **What it is.** These are all self-marked:
  - derivation ladders in "write it first" mode;
  - recalled kinetics forms;
  - synthesis routes;
  - explanation items;
  - and later, the timed papers.
- **The risk** (my reasoning, not a cited finding) is generous self-marking, which would hide exactly the errors the programme exists to remove.
- **Fix:**
  - **Mark line by line against the rubric.** Every content item already has a `rubric`. You tick each line, not the whole answer.
  - **Measure calibration.** After each mock (marked strictly against the mark scheme), the app shows your self-marks next to the mock marks for the same chunks. Big gaps tighten the scheduler's estimate for that chunk.

## 2. Coverage gaps, ranked by marks

| gap | audited marks | fix | cost |
|---|---|---|---|
| **CM2041 derivations without a ladder:** real gas vdW → virial and Boyle T (T3), enzymes (K6), consecutive max (K7), dipole derivations (S2), cycle efficiency (T5) | 55 + 50 + 16 + 10 + 14 = 145 (the SSA ladders already cover ~110) | Ladders are data only. The component exists. Same subgoal labels per family. | small: about 1 session for all five, with the algebra re-derived |
| **CM2031 explanations and ranking** (pKa order, stability, "explain why") | 102 of 558 | Rubric cards: claim → the chain of reasons in order (charge → hybridisation → resonance → induction). Spaced retrieval, self-marked line by line (R5). | small–medium |
| **CM2031 synthesis ("propose")** | 73 | After R1: target → disconnection → reagent per step, as a ladder. Routes are checked against the scope table, not one example. Past-paper targets come from the private pack (R3). | medium |
| **CM2031 mechanisms (curved arrows)** | 61 | **Interim:** a mechanism ladder (intermediates drawn by RDKit, one step per rung, self-marked). **Later:** the arrow editor. It is the most expensive item, so it goes last. | interim small; editor large |
| **CM2041 explanations** (state vs path, meaning of a and b, Stern layer, …) | about 65 + 21 | The same rubric cards as CM2031. | small |
| **Timed papers** (the handoff's testing rule; mocks on held-out papers) | all | Paper mode: the scanned pages from the private pack, a timer, part-by-part marking against the mark scheme, and an error class per lost mark. | medium; needs R3 |

**One shared component for derivations, mechanisms and syntheses.**
- They are all ordered steps under subgoal labels, so the Forms ladder generalises: label · step · reveal or write-first · rubric tick.
- So the derivation, mechanism and synthesis rows above are mostly content work.

## 3. UI problems

### Atlas (organic)
| problem | fix |
|---|---|
| Mechanism and reagent views are about 2.2–2.3 screens tall at 1366×660 | Make "key closed" the default on laptop heights (cuts 20–35%). Collapse rows with no selection into one summary line. |
| Functional-group tracks get busy for 20+ selected reactions | Above about 12 selected, draw tracks only for the class under the pointer, plus a count. |
| Routes: 16 routes drawn at once is spaghetti | Already eased: at most 12 drawn, and pointing at a route isolates it. Next: draw only the shortest length, plus the hovered route. |
| Phone question view: scrolling to the answer pushes the question under the header | Scroll so the question's top stays visible. The bug was inherited from Index; carry the fix into the port. |
| Translate distractors are invented class pairs | Draw distractors only from real scope-table arrows (after R1). |

### Forms (physical)
| problem | fix |
|---|---|
| In map mode, the sentence makes the matching form obvious | That is intended: map mode is for lookup. Practice happens in triage, where the forms stay hidden until you check. Make that explicit on screen. |
| Entropy's blank has 7 options | Split it into "what changes" (T / V / phase / heat exchange) and "how" (constant p / constant V / isothermal / reversible adiabatic). Two short menus. |
| Phone: the option menu covers the stage | Use a bottom sheet anchored to the dock. |
| Thermo vs kinetics need different training | Already built in (thermo → triage; kinetics → covered forms). The scheduler should weight them the same way after the port. |

### Both
- **Fonts are not offline in the app.** It still loads Google Fonts and the KaTeX fonts from a CDN. Fix: bundle them at build time with `tools/inline_html.py`'s approach (about +0.5 MB).
- **Design drift between the app and the prototypes.** The port should adopt the Atlas/Forms language everywhere: one action colour, sentence docks, inversion for selection.

## 4. Recommended order
1. **Your decisions, about 5 minutes:**
   - private-pack repo: (b) or (a);
   - your CA1 and CA2 dates, because mocks go about a week before each;
   - whether I may settle filings from the notes before showing you the rest (R2).
2. **Data that decides marking:** the scope table (R1) and the notes check (R2). This comes first because every later step marks against it.
3. **Port Atlas and Forms into the app,** with the shared attempt log, the scope filter and the error export (R4).
4. **Ladders and rubric cards:** the CM2041 derivations, then the explanation and ranking cards for both modules. This is the cheapest content for the most marks.
5. **The private pack and timed-paper mode** (R3), finished before the first mock date.
6. **Synthesis drills on the scope table,** then mechanism ladders.
7. **The curved-arrow editor** last.
8. **UI fixes:** run alongside, at no step of their own.

## 5. What I need from you
1. Private packs: a separate private repo (my recommendation), or make this repo private?
2. The CA1 and CA2 dates (or weeks).
3. A yes to settling provisional filings from the lecture notes first, so you only review what the notes leave open.
