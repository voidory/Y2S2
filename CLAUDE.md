# Y2S2 finals programme — operating instructions

Source of truth for intent: the latest handoff on branch `Updates-and-Instructions` (its `README.md`
names the latest version; files follow `handoff_v<N>_<YYYY-MM-DD>.<ext>`).
This file condenses it and records working decisions. Where they differ, this file is newer.

## Branches
- `Sources` — raw course files, uploaded by the user. Never edit; read with `git show origin/Sources:<path>`.
- `Updates-and-Instructions` — versioned handoffs (index in its README) + reference papers (Flynn & Ogilvie 2015; Galloway, Leung & Flynn 2019). New handoff versions go here, not on `main`.
- `main` — the programme itself (this repo layout). Nothing on `main` should duplicate `Sources`.

## Layout
- `manifest.csv` — every CM2031/CM2041 source file: module, kind, part, year, pages, text layer, held-out. Rebuild with `python3 tools/build_manifest.py`.
- `modules/<code>/audit.csv` — one row per question part (schema below).
- `modules/<code>/audit_heldout_blind.csv` — blind audit of the held-out papers: `paper, q, marks, type, skill, form, given` only (CM2031 adds `lecturer`) (no notes or locations, so nothing about the content leaks). Spoiler-safe summary in `reports/heldout-blind-audit-<code>_v<N>_<date>.md`. Do not use it to choose or weight study material: that would unblind the mocks.
- `modules/<code>/notes.md` — module facts, scope statements from lecturers, solution errors found, open questions.
- `parking-lot.md` — shared one-line tangents. Re-enter fluency time only if an audit shows they earn marks.
- `reports/<name>_v<N>_<YYYY-MM-DD>.md` — status reports, same versioning as the handoffs.
- `app/` — the drill app (static site). `app/index.html` is built from `app/src/` by `python3 tools/build_app.py`; tests with `npm test` in `app/`. `app/DESIGN.md` holds the design rules (match the reference in spirit, not letter). Content packs in `app/content/` are public; private packs (past-paper text) are loaded in the browser only. Maths in content is TeX rendered by the vendored KaTeX (`app/vendor/katex/`); conventions (`{=name}` placeholders, `\conc`, `\dd`, `\un`, `\rad`) are in `app/DESIGN.md`.
- App shell (since 5 Dec, round 7 layout): pages practise (chunk index) / atlas / forms / stats / log, plus session, chunk, lexicon, files. `app/src/detect.js` = Stats pattern detectors (silent below 40 attempts, ≥3 per side; proxies until the mocks validate them); `app/src/plan.js` = session specs and the fix each finding offers. The interface is one module per page (`core`, `session`, `home`, `stats`, `log`, `lexicon`, `chunk`, `embed`; `main` = events and router); see `app/README.md`. Naming (triage) attempts record `picked`.
- `app/prototypes/bridge.js` — wires the embedded Atlas (CM2031) and Forms (CM2041) views into the app: state in via `window.__Y2__`, attempts out via `Y2.log()`. After editing a prototype, rebuild it with `tools/inline_html.py`, then run `build_app.py`. Scope per chunk (CA1/CA2/final) is derived from the audits at build time. errors.csv is exported from the Log page.
- `app/src/slips.js` — slip diagnosis for CM2041 numeric items. Each generator has named slips (plausible mistakes) computed from the same parameters as the answer; a wrong number is matched against them (alone, or with a sign or ×1000 slip), using guided-stage step values as extra evidence. Questions are drawn so that slips give distinct numbers. A matched slip fills in the error class; open slips (not yet followed by two right answers at independent/timed) boost their chunk in the scheduler. The slips are Claude-written guesses: `node tools/unmatched.mjs <progress.json>` lists wrong answers no slip explains, to grow the list from real errors.
- `modules/CM2031/lexicon/*.json` — the reagent lexicon (source of truth). `python3 tools/build_lexicon.py` validates every example reaction with RDKit (stereo checked in 3D) and writes `lexicon.json` and `lexicon.md`.
  - Each entry has `name`, `skill` (an audit slug), `taught` (the notes pages, or "not in the notes" plus `basis` key | textbook), and optionally `beyond` (claims the notes don't make, each `kind` textbook (with `ref`) or claude), `differs` (course against textbook: `basis` notes | key | script, `source`, `course`, `textbook`, `ref`, `use` = what to write) and `check` (a doubt not yet settled).
  - `rule` holds the course version only; textbook extras go in `beyond`, which the app shows labelled and never marks. Checked line by line against the notes on 5 Dec (`reports/cm2031-lexicon-audit_v1_2026-12-05.md`).
  - `python3 tools/build_cm2031_pack.py` then writes `app/content/cm2031.json`: chunks from the audit, drills from the lexicon, and RDKit drawings (`tools/molsvg.py`). Rebuild the app afterwards.
- `modules/CM2041/pastpaper/*.json` — CM2041 past-paper items, transcribed from the non-held-out papers (stems, redrawn figures, step-by-step answers, rubric marks summing to each part's marks, `check` notes on the source). `python3 tools/build_pastpaper_pack.py` writes `app/content/cm2041-pastpapers.json`. See `tools/PASTPAPER_PACK.md`.
- `tools/content_lint.py` — run by `build_app.py`; fails the build on a prompt pointing at a missing figure or table, an answer too short for its marks, or an author note (NOTE/TODO/CAUTION) in student-facing text.
- `tools/smoke.cjs` — browser smoke test; also compares eight fixed views with `tools/baselines/*.png`. After an intended visual change run it with `--update-baselines` and look at the new PNGs before committing.
- `modules/CM2041/exercises.csv` and `exercises.md` — thermodynamics tutorial and exercise sheets with answers computed by `tools/compute_exercises.py`.
- `modules/CM2031/pastpaper/*.json` — CM2031 past-paper items, transcribed from the rendered pages, one file per paper. `python3 tools/build_cm2031_pastpaper_pack.py` checks every stereo claim with RDKit and writes `app/content/cm2031-pastpapers.json` (pack key `schemes`; tags `<x-scheme>` and `<x-mols>` in `app/src/core.js`). See `tools/PASTPAPER_PACK.md`.
- `modules/CM2031/mechanisms.json` — curved-arrow mechanisms (87, including the Qiao L8 radical ones with fishhook arrows and dissolving-metal reductions with electron-transfer steps, `e>n`, checked by result), drawn and checked by `tools/mechsvg.py` during `build_cm2031_pack.py`: the arrows must turn each step's structures into the next, and the end must contain the lexicon product unless the case is `past` (drawn on a past paper's own substrate) or `notes` (on the notes' own worked example; both need a `title` naming the source). Past-paper cases may hang on a chunk `skill` instead of a lexicon entry. A ring's cis/trans in a step (`rel`) is checked by RDKit, through a carbon `relSurrogate` where P cannot be embedded. Each names its `source` and `basis` (key, notes or claude). Every mechanism except past-paper and key-based ones is also a drill (`mx-<id>`: start drawn without arrows, one mark per step). See `tools/MECHANISMS.md`.
- `app/src/learn.js` — the **learn** page (top right; `#/learn`, `#/learn/<mech id>`): every mechanism stepped through, watched first, then backward fading (the last k steps' arrows hidden; draw on paper, show each arrow, say why, self-mark). A fully right run hides one more step, under half hides one fewer. Runs with hidden steps log `kind: "learn"`, `ref` = mechanism, stage guided. `mechsvg.draw` wraps each arrow in `<g class="ar">` so arrows can be shown one at a time.
- `modules/CM2031/lectures/<id>.json` — lecture summaries: Claude's points in slide order, each with `slides` (pages), `basis` (notes | claude; `claude` = a line Claude added), `say` (narration segments), a `visual` (`mech` = a mechanism drawn step by step, one segment per step plus an intro; `slide` = one spotlight box per segment, page fractions, null = whole page), `drill` and `issue` links. `python3 tools/build_lectures.py` checks pages against the PDF on Sources, boxes, mechanisms and links, and writes `app/content/lectures.json`. The app's **lectures** page (`app/src/lecture.js`, top right) shows the summary beside every slide in order, rendered in the browser by vendored pdf.js 3.11.174 (`app/vendor/pdfjs/`) from the PDF's raw GitHub URL (fallback: the user picks the file, kept in IndexedDB), so no slide image is committed. Narration is the browser's speechSynthesis (captions only without a voice). Pilot: Ito Topic 5 (37 points).
- `modules/<code>/lectures/<id>.reel.json` + `tools/reel/` — a short vertical summary reel per lecture. User, 7 Dec: a *summary* of the notes (the topic as a few ideas, in Claude's words), not a narration of the slides, with **custom illustrations, never slide images**. Each beat names the `slides` its claims rest on (shown as a citation chip only). Shots: `ill` (doors, ladder, chain, fork, pairs, chair, recap; drawn by `tools/reel/reel.html` from RDKit molecules via `tools/molsvg.py`; the chair is projected from an RDKit 3D conformer by `tools/reel/ill.py`; every Z/E and cis/trans caption is checked by RDKit at build), `mech` (mechanisms.json), the drills card. A shot's `steps` are cue words that start each part of its animation; `at` starts a shot on a word. Lines use `{shown|spoken}`. `python3 tools/reel/make_reel.py <reel.json> <out_dir> --tts chatterbox|kokoro --py <that engine's venv python> [--voice ...] [--preview | --app]`. Each beat is spoken as one passage (line by line sounded flat). Engines, each in its own Python 3.12 venv (`uv venv -p 3.12`, torch from the CPU index): Kokoro-82M (`tts_kokoro.py`; kokoro, soundfile, `spacy download en_core_web_sm`; gives word timings; bf_emma) or Chatterbox (`tts_chatterbox.py`; chatterbox-tts; MIT; word timings by torchaudio MMS_FA forced alignment; turbo ≈ 2.4× real time on CPU). `PRON` in `make_reel.py` respells words per engine (DIBAL). Voice: Chatterbox Turbo (user, 7 Dec, after the bake-off; the default engine). `--reuse` in `tts_chatterbox.py` aligns existing audio again. `--app` writes the in-app player's copy (`app/content/reels.json` with the drawings + narration MP3 in `app/content/reels/`, committed): `app/src/reel.js`, `#/lectures/<id>/reel`, draws the same frame live with prediction stops (`stops`: Claude's questions, each citing its slide; none on a parked lexicon entry). Rebuild the app afterwards. MP4s are not committed.
- `modules/<code>/lectures/<id>.why.json` — why boxes for a reel (user, 7 Dec: go deeper into *why* the trends hold, by zooming into the structures, in separate boxes you click into). One box per trend beat, panels of one figure + a few sentences, each with `basis` notes | claude and its `slides`; `exam` names the open-paper parts the topic appears in (audit.csv only). `python3 tools/reel/build_why.py` checks every SMARTS mark, resonance arrows (mechsvg), E/Z captions (RDKit) and slide numbers, and writes `app/content/whys.json`; `build_app.py` attaches the boxes to their reel. In the player: "why?" over the frame or W pauses; ←/→ step, Esc closes; a lone molecule zooms onto its ringed atoms. Opened boxes are kept in prefs (`reelWhy`), not logged. Only explanation questions earn marks: write whys for what papers ask first.
- `modules/CM2031/issues.json` — open problems (key against notes, course against textbook, no key answer, not checked), parked until the user decides (decision 15). Validated by `tools/cm2031_issues.py`; both CM2031 generators mark the affected items and lexicon drills `parked`. The app's **resolve** page (`app/src/resolve.js`, top right) lists them by kind; decisions and notes are stored in the progress file (`decisions`). Picking the option marked "as now" puts the items back into practice; any other choice waits for Claude to rewrite the items and then remove or update the issue.
- `tools/heldout_guard.py` — the held-out guard both past-paper generators use (identity plus file references). Keep it in any new generator.
- `app/content/cm2041-notes.json` — CM2041 notes-only chunks (K8, T7–T10, S5, S6): taught with a worked example or exercise but on no open paper, chosen by a fixed rule; nominal 4 marks each, left out of the audited-mark tallies; Claude-written items that ask the notes examples another way. Rule, exclusions and the blind-audit contamination note: `reports/cm2041-syllabus-pass_v1_2026-12-06.md`.
- `tools/dryrun.mjs` — scheduler dry run: a toy student, one session per module per day, through the real `model.js`/`plan.js`; prints stages, past-paper use and coverage. Rerun after any scheduler change (`reports/dry-run_v1_2026-12-06.md`).
- `tools/rdkit_spike.cjs` — RDKit.js feasibility check (see `reports/rdkit-spike_v1_2026-12-02.md`).
- Later, per module: `chunks.md` (chunk library), `errors.csv` (error log). Code does bookkeeping; Claude does judgement.
- Chemistry rule: every structure with stereo goes through RDKit, never hand-checked only. Hand-written stereo was wrong in 3 of about 20 cases on 2 Dec.

## Programme principles (from the handoff)
- The module defines what counts. That is a claim about the assessment, not about chemistry.
- Questions lead; notes are only for lookup. Minimal-theory test: theory is in iff some question's solution or expected explanation uses it.
- Rank theory by exam leverage: compressing principles > conditions of applicability > whatever explanation questions ask for. Drop unexamined derivations and unrewarded caveats.
- Firewall: fluency mode by default; tangents go to `parking-lot.md`. Criticising the method is in scope.
- Mark-scheme honesty: teach the version that scores, label it as such, at most one line on what's off.
- Training: worked → guided → independent → timed; interleave once stable; triage drills (name the chunk without solving). Prefer real problems; label Claude-written ones.
- Testing: full timed papers; classify errors as selection / execution / recall / explanation / time. No repeat errors.
- Accuracy: never invent exam content or mark-scheme wording; say what each "examiner wants" claim rests on; compute numbers rather than trusting solutions; flag uncertain chemistry (mechanisms, spectra).

## Held-out papers (mock exams)
Rows with `held_out=yes` in `manifest.csv`. Do not open them for study, auditing, or examples.
They may be audited blind later (report only tags and marks). The `CA1/CA1_*_Merged.pdf`
compilations contain the held-out CM2031 AY25/26 CA1 (pp17–19; `reports/cm2031-investigation_v1_2026-12-05.md` §1) and are flagged `held_out=yes`.

## Audit schema (`audit.csv`)
`paper, q, marks, type, skill, form, given, taught_at, solution_check, notes`
- `type`: compute | derive | explain | recall | propose | predict | mechanism. (`derive` added for CM2041's 10–14-mark derivations; `predict` = draw the product or reagent, `mechanism` = draw curved arrows, added for CM2031 because they need different input in the app.)
- `skill`: chunk candidate slug, `area.name` (e.g. `kin.ssa`). Same slug = same chunk; keep the list small.
- `form`: `variant` (a taught example/tutorial with numbers or parameters changed) | `routine` (standard application of a taught method) | `twisted` (needs transfer to a case not taught).
- `given`: what the paper supplies (appendix formula, hint, none) — decides whether recall is tested.
- `taught_at`: where the closest worked example lives (file + example number/page).
- `solution_check`: ok | error (say what) | not checked. Solutions are tutor/student-made, not official.

## Reading files
Many PDFs are scans or structure images (`text` column). Render pages with `pdftoppm -r 70 -png` and tile 4 per image to read them. CM2031 papers must always be read as images: the text layer omits all structures.

## Parked
- Hosting once the repo is private (Pages needs Pro / Student Pack; offline single HTML works now). User: no work on this until the main app is built and in use.
- Assessment dates: `calendar.json`, all null until the semester starts. Fill in when known; mocks follow at 7 days before.
- CM2062: exam format unresolved (AY24/25 paper is 70% MCQ on the nine experiments; AY25/26 outline describes article critique). Revisit when the format is known.
- CM2031 past-paper pack: complete, 181 rows (CA1 48, CA2 39, finals 94; reports `reports/cm2031-pastpaper-{ca1,ca2,finals}_v1_2026-12-05.md`). Open user decisions are listed in the finals report. Rebuilding needs RDKit (installed by the `Y2S2` cloud environment's setup script) and pdftoppm (in the base image).

## Decisions (2 Dec 2026, answers to the state report v1, §2)
1. Platform: static site on GitHub Pages. Progress lives in localStorage and in a progress file the user downloads and re-uploads.
2. CM2031: content authored as SMILES / reaction SMILES and rendered with RDKit. Lexicon (reagent → product → selectivity) organised by pattern family; grammar (mechanisms) added where it pays. Rule: train the easier skill first if it is fast and the harder one is much harder.
3. Structure input: a structure editor in drills (answers checked by canonical SMILES). In timed practice: draw on paper, the app reveals the key, and the user self-marks.
4. Build order: CM2041 first (cheaper to build; tests the core). The RDKit/editor pipeline gets an early spike to retire risk.
5. Targets and mocks: as recommended (one strict target per module on the held-out final; each CA mock about a week before the real CA).
6. Diagnosis of the earlier failure (user's): fluency was not built concretely or measured. So every skill is tracked, and a scheduler picks the next work from estimated skill level × marks.
8. Blind audit of held-out papers: yes, tags and marks only.

## Decisions (5 Dec 2026)
9. CM2031 UI direction locked: Atlas (round 4; `app/prototypes/round4/atlas/`), including the routes view. Port it when the app work resumes.
10. CM2041: Forms prototype (round 5; `app/prototypes/round5/forms/`, report `reports/design-round5_v1_2026-12-05.md`) is under review: conditions-first families, triage by situation sentence, subgoal-labelled derivation ladders.

## Decisions (5 Dec 2026, answers to the problems-and-fixes report)
11. Canon = the module. What the CM2031 notes, tutorial answers and keys teach is what counts; the textbook only fills a gap the module leaves open, and is labelled `textbook`. New lexicon entries carry `taught` (notes file + page). Where tutor-made solutions disagree with the notes, the notes win.
12. Build as if the repo is private: past-paper and tutorial text may live in the repo (no second repo). A bank file the user uploads in the browser is also fine. Held-out papers stay held out (mock mode only).

## Decisions (5 Dec 2026, round 7)
13. App layout: round 7 (`app/prototypes/round7/`, `reports/design-round7_v1_2026-12-05.md`) rebuilt into the real app. Practise (the round 6 index) stays home; Stats holds the pattern detectors and the run-up. The lattice toy and the plates gallery are removed. Pattern detection starts only after a set number of attempts (default 40, adjustable).

## Decisions (5 Dec 2026, labelling)
14. Follow the course and label everything. Each answer states its basis (key, lecture notes, textbook where the course is silent, or Claude-written). Where the textbook differs from the course, teach the course and add a "textbook differs" note naming the book: Clayden, Greeves & Warren 2nd ed. and McMurry 8th ed. (recommended in the CM2031 Introduction). Neither book is in Sources, so no chapter or page is cited. Where a lecturer's key contradicts a worked example in the lecture notes, the item follows the notes and shows the key (hydrogenolysis, Qiao L9). Where the key conflicts only with a general table in the notes, the item follows the key, which shows the marking (BH3, Ito T5). This split is Claude's call; it is open on the resolve page (`rule-key-vs-notes`), not to be settled early.

## Decisions (5 Dec 2026, parking)
15. Park every open problem instead of deciding it now. Each goes in `modules/CM2031/issues.json` with what is wrong, what the course, key and textbook say, Claude's take and the options; its items stay out of the bank (practice, naming rounds, Atlas drills) until the user decides on the resolve page. New problems found later are added there too. When the user's progress file carries decisions, Claude applies them: rewrite the items where needed, then drop the issue.

## Decisions (6 Dec 2026, coverage beyond the past papers)
16. The minimal-theory test is relaxed for coverage, not for weighting: what the module teaches with a worked example or exercise is practised even if no open paper examines it (CM2041 notes-only chunks, nominal 4 marks, outside the audited tallies; CM2031 mechanism drills on the notes' own examples). The scheduler weights a chunk by its own marks plus marks it carries inside other chunks' questions, treats an unseen chunk as fully overdue, and visits every chunk at least weekly. Contamination: Claude knew the held-out blind audit's new skill names when writing the CM2041 rule; two of the seven chunks (T7, T8) overlap them (report above). User asked for 1–3 on 6 Dec; the T7/T8 question is open on the resolve page (`cm2041-t7-t8`).

## Decisions (7 Dec 2026)
17. Every open decision lives on the resolve page (`modules/CM2031/issues.json`), not in chat: rules for the whole programme (category `rule`, `park: false`: key against notes, Qiao's "exclude chapter 8 & 9", held-out policy, drill substrates, CM2041 T7/T8) and the item-level problems. Do not ask the user about them again; apply their choices when the progress file carries them. Nothing is resolved early.
18. Mechanism drills (`mx-`) are exempt from parking: an issue on a lexicon entry disputes products or reagents, not the arrows (`build_cm2031_pack.py`).
