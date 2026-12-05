# App rebuild in the round 7 layout (v1, 5 Dec 2026)

The real app (`app/index.html`, built from `app/src/`) now uses the round 7 shell. Screenshots: `reports/shots/app-v2/`.

## What changed
- **Pages**: practise (home: the chunk index) / atlas / forms / stats / log; plus session, chunk page, lexicon and files (top right).
- **Practise**: the round 6 index with real mastery, the scheduler's ▸, scope fading and selection. The dock sentence sets mode (*Practise* or *Name*), length, scope or chosen chunks, and order (scheduler, weakest, interleaved, most overdue). The readout shows the top two Stats findings with their fix.
- **Session**: the old practice logic (stages, generated numbers, intermediate steps, slip diagnosis, rubrics, model answers, course ≠ textbook notes, error classes, CA pace) in the new frame. Help moved to the readout column; answer and next action to the dock. Stages 2–3 now say plainly that no help is shown and how to get it.
- **Naming rounds** (triage) replace the lattice game: the question over a board of chunk names, 20 s each. Each answer is logged with `picked`, so Stats can see mix-ups. Forms triage now records `picked` too.
- **Stats**: `src/detect.js` (ported from the prototype, now tested on its own) on the real log. Thresholds (40 attempts, 3 per side) and dismissals are stored in the browser's prefs. Each fix starts a real session (`src/plan.js` `fixSpec`), e.g. Timed set = four questions on the chunk at the timed stage; Contrast drill = a naming round on the two chunks.
- **Embeds**: Atlas and Forms fill the frame under the app's top line; they get keyboard focus on arrival (keys 1–4 now reach them), drop their own "sample data" labels, and Alt+1–5 switches app pages from inside them.
- **Removed**: the lattice toy and the plates gallery (`plates.js`, its test). They are in git history.

## Checked
- `npm test`: 43 pass (new: `detect.test.mjs`, four tests: warm-up silence, no false positives on background, every planted pattern found, every fix fillable by the content, session ordering and scope).
- Headless browser run (`1440×900`, `1366×660`, `390×844`): fresh user and a seeded history; one numeric attempt logged with its error class; a naming round logs three attempts with `picked`; keys reach Forms; Alt+4 returns to Stats; six findings, dismiss works, the top fix starts its session with the plan banner. No page errors, no horizontal overflow.

## Known limits
- "Space it out" gives one question now; nothing yet stops a second try the same day or reminds you tomorrow.
- Assessment dates are placeholders until `calendar.json` is filled; the run-up marks them with `*`.
- The detectors are proxies (Claude's judgement), not validated on your marks. Plan: after each mock, check which findings predicted lost marks.
- Fonts: fixed the same day. The build now embeds the fonts and KaTeX's maths fonts (4.0 → 4.6 MB), so the app renders fully offline (checked with every network request blocked). Atlas and Forms no longer carry their own copies of the shared fonts; the app hands its fonts to them (4.6 → 3.4 MB).

## Clean-up before the code review (same day)
- `main.js` (909 lines) split into one module per page: `core`, `session`, `home`, `stats`, `log`, `lexicon`, `chunk`, `embed`, and `main` (events and router). No import cycles. The build now fails if a module imports a name its source does not export.
- One scheduler: the old `pickNext` folded into `plan.js` `sessionPick`; unused exports dropped.
- `app.css`: dead rules removed, duplicates merged, two class clashes fixed (the triage board's revealed chunk picked up the old reveal-toggle style; the finding's chunk names shared `.ch` with the chunk buttons).
- Browser smoke test committed: `node tools/smoke.cjs [--shots dir]` (not part of `npm test`, since it needs Playwright).
