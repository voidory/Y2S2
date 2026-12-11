# Y2S2 app

`app/index.html` is the whole app in one file, with the CSS, JavaScript, fonts (including KaTeX's) and built-in content packs inlined, so it works with no network. The build fetches the fonts, so it needs the network; without it the build warns and the file falls back to system fonts offline. Open it straight from disk, put it on GitHub Pages, or send it as a download.

Edit the files in `app/src/` and `app/content/`, then rebuild:

```bash
python3 tools/build_app.py
```

Tests (Node 20+): `npm test` from `app/`.

## How it works
- `src/model.js` is the skill model and scheduler, and has no DOM code. Each chunk keeps:
  - a success estimate that fades with time since the last attempt;
  - a memory half-life that grows with each spaced, unassisted success (more after a longer gap, less on a question done before, not at all on one marked a guess) and shrinks only with a recall or selection failure;
  - a stage: worked, then guided, then independent, then timed; a chunk left until its memory has faded restarts one stage lower.

  A success while the memory is still fresh counts for less towards mastery. Each attempt logs the score the model expected (`pred`), how fresh the memory was (`ret`) and an optional confidence tap (`conf`); Stats compares expected with actual once 100 attempts carry a prediction. Rules and reasons: `reports/spacing-review_v1_2026-12-05.md`.

  The next chunk is the one with the highest marks weight × (gap to the 85% target + uncertainty) × how overdue it is × a boost for a repeated error. The weight counts a chunk's own audited marks plus the marks it earns inside other chunks' past-paper questions (`usedMarks`, from the items' `lex` tags). A never-tried chunk counts as fully overdue, and any chunk with items not tried for 7 days (or never) goes ahead of the rest, so every chunk is visited at least weekly (`tools/dryrun.mjs` checks this). Triage answers are stored with `kind: "triage"` and never move mastery.
- Which item within the chunk (`plan.js`): past-paper items (source ending "(past paper)") are scarce and are the real test. At independent and timed, unseen past-paper items come first; at worked and guided, Claude-written and generated items do. A past-paper item is never served at worked, where its model answer would be read before any attempt: the scheduler's worked stage becomes guided for it (the stage switcher in the session still allows worked).
- Mastery is shown only after a first unassisted attempt (independent or timed). Before that a tried chunk reads "learning": its estimate is mostly the prior plus attempts made with the answer or a hint in view. The model itself is unchanged; `view().free` counts the unassisted attempts.
- `src/gen.js` generates fresh numbers for computation items and computes the answers. It also applies the CM2041 rule that wrong significant figures cost 1 mark.
- `src/detect.js` reads the attempt log for patterns (Stats): right with help but wrong without, right on the day but gone days later, can solve but can't name (or the reverse), two chunks mixed up, one slip in several chunks, right but too slow. Nothing runs below 40 attempts, and each comparison needs 3 attempts on each side; both are set in the Stats dock. These are proxies, to be kept or dropped after the mocks.
- `src/plan.js` turns a spec into a session: which chunks, in what order, how many, at what stage. Each finding's fix is a spec (`fixSpec`), e.g. "Timed set" = four questions on the chunk at the timed stage.
- `src/store.js` keeps progress in localStorage, saves and loads progress files (loading one merges by attempt id), and loads content packs.
- The interface, one module per page: `src/core.js` (shared helpers, the loaded content as `app.content`, prefs, menus, Stats findings, the top line), `session.js` (practice and naming rounds), `home.js` (practice), `stats.js`, `log.js` (log and files), `lexicon.js`, `chunk.js`, `embed.js` (Atlas and Forms), and `main.js` (click dispatch over each page's actions, keys, the router). Pages import from `core.js` and `session.js` only; `core.js` reaches the router and the home spec through `hooks`, so there are no import cycles.
- No ES modules at run time, on purpose (so the file opens from disk): `build_app.py` wraps each module in a function, in the order of its `ORDER` list. It supports one name per `export` line and single-line named imports, and fails the build if a module imports a name its source does not export. The tests in `test/` load the same files as real ES modules in Node.
- Browser smoke test of the built file: `node tools/smoke.cjs [--shots <dir>]` from the repo root (every page at three sizes, the main flows, offline, fonts inside the embedded views), then a pixel comparison of eight fixed views against `tools/baselines/` (`--update-baselines` rewrites them). Needs Playwright.
- `content/*.json` holds the content packs bundled with the site. Packs loaded on the Files page stay in that browser only. This is the place for anything that should not be published, such as past-paper items.

## Interface
One frame on every page (`DESIGN.md`): a top line of words (the nav), a stage, a readout column on the right, and a dock whose sentence words are the controls.

- **practice** (home): the chunk index. Size = audited marks, weight = mastery, ▸ = the scheduler's pick, inversion = selected. The dock sentence sets the session: *Practice / Name* (name = triage: say which chunk each question belongs to, solve nothing), how many, from what (scope, or the chunks you clicked), in what order. The readout shows the top two Stats findings with their fix.
- **session**: one question at a time. The question is the stage; help (worked example, hint, model answer, course ≠ textbook notes) is in the readout; the answer and the next action are in the dock. Numeric answers get slip diagnosis; self-marked ones a rubric. Naming rounds show the question over a board of chunk names; what you pick is logged (`picked`).
- **lectures**: Claude's summary of a lecture organised by idea (user, 7 Dec: a summary that cites the slides, not a narration in slide order). Each section opens with Claude's framing (labelled); each paragraph's claims cite their slides as numbered buttons that open the slide viewer (previous/next, swipe on phones, "cited by", the original PDF at that page). Beside it, a rail of every slide rendered from the original PDF by pdf.js, marking the slides the paragraph in view cites. Mechanisms fold out under their paragraph; "why, in depth" opens the reel at that why box (`#/lectures/<id>/reel/<why id>`). Nothing is logged as an attempt. The spoken version is the reel.
- **outline** (8 Dec; `app/src/outline.js`; the lecture page of any lecture with a map, which replaces the paragraph summary): user, 8 Dec, "not a literal reel… a scrolling content thing… a chunk structure that expands into subchunks". Three levels, each closed until opened (open state per device, pref `outlineOpen`): an idea (title + one-line gist + a dot per claim showing your grasp) → its claims (figure, text with slide chips, "listen" playing that claim's stretch of the narration with its figure animated in step) → details (notes, whys as a short scroll of panels, examples, questions), one line each. A claim that had a prediction stop asks first ("predict first"; pick kept in `reelStops`). Every node: practice · n (its and its children's drills), grasp shaky/solid (`mapConf`), poke (`mapPokes`); open pokes are listed at the top with "copy for Claude". Figures come from the reel frame, loaded hidden (`window.reelFig`), each in a shadow root sharing one constructed stylesheet; the frame's fonts go into the document. `#/lectures/<id>/reel[/<why>]` now redirects here (the why opened in place). Rationale and sources: `reports/lecture-outline_v1_2026-12-08.md`.
- **Lectures as lookup** (9 Dec; `lectureLinks`, `lectureLinksHTML`, `lectureLinesHTML` in `core.js`): chunk pages and session answers link the lecture claims that teach the chunk or the very item; `#/lectures/<id>/at/<node>` opens the outline at a claim.
- **derive** and **plots** (8 Dec; `app/src/derive.js`, `app/src/plots.js`; used by the outline for CM2041 lectures). A claim can show its key equation, a "read it" panel, and a plot with sliders (redrawn on `input`, nothing re-rendered). A `derive` detail is a derivation ladder: worked with subgoal labels and principles, then the last k steps hidden: pick the principle, write, show, self-mark; logged as a guided `learn` attempt (`src: derive`), k adapts (`deriveFade`). A `check` detail is one sensemaking question kept in `eqChecks`. Sources: `reports/physical-outline_v1_2026-12-08.md`.
- **reel** (kept for lectures without a map, and as the MP4 renderer; `#/lectures/<id>/reel`, or `…/reel/<why id>` to start at a why box open, linked from the lecture page and the lecture list): the short summary reel from `tools/reel` (a few ideas in Claude's drawings, no slide images), played live. The frame is `tools/reel/reel.html` itself (inlined by the build, fonts included, in an iframe filling the stage), in page mode (`{mode: 'page'}` → `renderPage`): every shot is a tile on one large page and a camera moves between them in time with the narration, so it reads as the page being moved around, not a 9:16 video. The notes (stops, why boxes, drills) sit beside it on wide screens and open from the dock's "notes" (pref `reel.side`). With a map (`content/maps.json`, from `tools/reel/build_map.py`) the page is the lecture map: ideas as rows, claims as columns with their notes and whys under them; the tour's camera visits the node showing each shot. Paused, tapping a node opens its card: hear it, practice (its and its children's drills), why box, learn the mechanism, its slides, your grasp (shaky/solid, pref `mapConf`) and a poke (pref `mapPokes`; listed in the notes with "copy for Claude"). Nodes newer than the version last seen (`mapSeen`) show "new". Without a map the page falls back to tiles. It leads into practice: a tap pauses; paused, drag pans and wheel or pinch zooms the page, and tapping a part offers "from here" and "practice this · n" (a solve session on the items behind that part, `practiceFor`); the dock offers the current part's items; at the end a panel lists each idea's items and "Practice all of it". Drawn at the audio's current time from the reel's timeline (`content/reels.json`, written by `make_reel.py --app`), so captions follow the narration (Chatterbox Turbo) word by word (`content/reels/<id>.mp3`, inlined as a data URL). Before some beats it stops and asks a question (Claude's, answered by a cited slide; 1–4 pick, Space goes on); the last pick per stop is kept in prefs (`reelStops`), not logged as an attempt. Stops can be turned off, which makes it the video. Why boxes (`content/whys.json`, from `tools/reel/build_why.py`): on a trend beat "why?" (or W) pauses and steps through zoomed structures and the reasoning; listed under "Go deeper"; opened boxes kept in prefs (`reelWhy`). A stop may not ask about a lexicon entry parked by an open issue (the generator refuses).
- **atlas**, **forms**: the embedded views (below).
- **stats**: the findings, each with its evidence (one dot per attempt), one fix that starts a session, and "not useful" (kept for the mock check); then mastery against the run-up, one column per assessment. Dates are placeholders until `calendar.json` has them, and say so.
- **log** (since 11 Dec the last section of stats; `#/log` opens it there): every attempt by day, filtered by error class (refiltered in place); open and closed slips; errors.csv.
- Also: a chunk page (`#/chunk/CODE/ID`: facts, its reactions as small schemes, any mechanisms, and its questions in a table), the lexicon (rows with a thumbnail scheme; an open entry shows the scheme, the mechanism if there is one, and the drills) and files, linked from the top right.
- Structures outside practice: a reagent or reaction name marked as a peek (`<x-peek e="id">` in content, `peek()` in code; auto-applied to chunk blurbs, log rows and resolve links) shows its scheme on hover, focus or tap. The home readout previews a hovered organic chunk's first reactions; a Stats confusion finding shows the two chunks' reactions side by side.
- **learn** (since 11 Dec its index is the lexicon's filter "only entries with a mechanism to learn": rows show where you are with each mechanism, the two mechanisms on no entry are listed after them, and the dock starts the next one; `#/learn` opens the lexicon so filtered; walkthroughs `#/learn/<id>` are sub-pages under the lexicon): every mechanism step by step. First run: watch (each arrow with its reason). Later runs hide the arrows of the last k steps (backward fading); draw them on paper, show them one at a time, say why, mark each step had it / partly / missed. All right: k + 1 next time; under half: k − 1. Logged as `kind: "learn"` at guided (watching is not logged; it is remembered in prefs).
- **resolve** (top right, with a count of open problems): the content problems parked by `modules/CM2031/issues.json`, by kind. Items and lexicon drills tied to an unsettled problem are left out of `app.content.items` (so out of practice, naming and the chunk pages; `app.allItems` keeps them) and out of Atlas drills (`__Y2__.parked`). Decisions and notes live in `progress.decisions` and go into the progress file.
- Keys: 1–5 pages (organic has five, physical four) (Alt+1–5 inside Atlas and Forms, which keep 1–5 for themselves); on practice, S start, M module, T practice/name; in a session, Enter checks or logs, Space reveals, Esc goes back.

## Atlas and Forms (embedded views)
- **Atlas** (CM2031, `prototypes/round4/atlas/`) and **Forms** (CM2041, `prototypes/round5/forms/`) are built to single files (`tools/inline_html.py`). `build_app.py` inlines them, and the app shows each in an iframe on its own page (`#/atlas`, `#/forms`).
- `prototypes/bridge.js` connects them:
  - before a view's scripts run, the app writes `window.__Y2__` into it. For Atlas that is the mastery per reaction, computed by `model.js` (`refState`) from every attempt that names the reaction: Atlas drills, and practice items of its lexicon entry;
  - each answer goes back with `Y2.log()` (postMessage) and joins the app's single attempt log.
- Opened on its own, a view keeps its sample data and logs nothing. Embedded, it drops its own "sample data" label, gets the keyboard focus, and forwards Alt+1–5 to the app.
- **What each drill logs:**
  - Atlas product, reagent and rule drills are self-marked on paper, so they log as independent. A miss is a recall error (product, reagent) or an explanation error (rule).
  - Atlas choice drills (translate, disconnect, route) log as guided. A miss is a selection error.
  - Atlas class-map recall logs with `kind: "map"`. Forms triage logs with `kind: "triage"` and `picked` (the chunk its answer implies). Neither moves mastery, because they measure selection, not the chunk.

## One attempt record
Every view writes the same shape: `{id, t, chunk: "CODE/ID", item, score 0..1, stage 0..3, marks, secs, err, kind?, ref?, drill?, src?, errBy?, answer?, picked?, fix?}`. `picked` = the chunk a naming answer chose (null on time-out); `fix` = the Stats finding a session was set up for. `store.addAttempt` rejects anything else.

**errors.csv** (Log or Files page) has one row per attempt that lost marks, with its error class and who assigned it:
- `drill`: the drill's default class;
- `auto`: slip diagnosis;
- `you`.

## Scope
The scope word in the practice sentence limits what the scheduler picks; chunks outside the scope fade:
- **an assessment** (CA1, CA2, final);
- **an area.**

`build_app.py` derives each chunk's assessments from the audits. The held-out blind audit is never used. The rules:
- the final covers every chunk;
- CM2041 goes by area: thermo is CA1, kinetics is CA2;
- CM2031 goes by audit skill, plus a lecturer statement: CA2 covers Qiao's lectures 1–6, which are chunks Q1–Q8.

Once `calendar.json` has dates, the next assessment is marked "(next)".

## Content pack format (`y2s2-content/1`)
- `modules[]`: `{code, name, chunks[]: {id, name, short, marks, kind, blurb}}`. `kind` is one of computation, data, derivation, explanation, transfer, recall. `short` is a short name (`|` marks a line break).
- `items[]`: `{id, chunk: "CODE/ID", type: "numeric" | "self", marks, prompt, hint?, author, source}`.
  - numeric items add: `gen`, `sf`, `unit`, `worked` (templates use `{param}`).
  - self-marked items add: `answer`, `rubric[]`.
