# Inefficiencies, bad practice and deletable weight — Y2S2

Read-only review of the working tree on `claude/admiring-goldberg-vqqo9o`. Scope: `app/src/*.js` (the app), `tools/*` (build/content), `app/content/*.json`, and the `app/prototypes/` tree. No code was changed and nothing was deleted; this is diagnosis only. All 43 tests pass (`npm test` from `app/`).

The app code is in good shape: pure, DOM-free modules (`model`, `plan`, `detect`, `gen`, `slips`) with real test coverage, one consistent attempt record, no import cycles, and a build that fails if a module imports a name another doesn't export. HTML is escaped at the boundary (`esc`) and KaTeX runs with `throwOnError: false`. The findings below are mostly about weight that can be removed and a handful of stale references, not structural problems.

**Watch for:** the biggest item by far is `app/prototypes/` (15 MB) — rounds 2, 3, 6, 7 and the six single-folder sketches are superseded design trail that the shipped build never reads (confirmed); only `round4/atlas.html` and `round5/forms.html` are consumed. Also: `build_atlas.py` (1,214 lines) is a staged content generator whose output is already baked into committed files, so it isn't part of the one-command app build (likely source of confusion). A scatter of stale back-compat references to removed features (the "lattice" toy, a `guess` field) is cheap to retire.

**Verdict**: NEEDS_CHANGES

## High-level view

The prototype tree is the dominant deletable mass. The app build (`tools/build_app.py`) inlines exactly two prototype artifacts — `app/prototypes/round4/atlas.html` and `app/prototypes/round5/forms.html` — into `app/index.html`. Everything else under `app/prototypes/` is the design trail that led to the round-7 layout now rebuilt into `app/src/`. It is not read at app build time and is safe to archive or delete once the author agrees the design history can move out of the working tree.

The seeds `build_atlas.py` reads from (`round2/data.js`, `round3/table/tags.js`, `round3/arrows/tags.js`) are the only reason parts of rounds 2–3 can't be deleted blindly: they feed the atlas content generator. But that generator is a separate, manually-run data stage, not part of the app build, and its outputs (`modules/CM2031/atlas.json`, `atlas.md`, and the baked `round4/atlas/data/atlas.js`) are already committed. So the dependency is a build-time-only one that most readers won't expect from the single-command `build_app.py` story.

A few references point at features the handoff says were removed. `main.js` still aliases the old `/lattice` URL, and `detect.js` still reads an old `guess` field "the old lattice" wrote. These are small and partly defensible as data migration, but they describe a feature that no longer exists.

The content packs are generated and fine, with one cosmetic inconsistency: the two JSON files use different key spacing, which points at two different writers.

<details>
<summary>Issues (7)</summary>

1. **Superseded prototype rounds (≈13–14 MB)** — rounds 2, 3, 6, 7 and the six top-level sketch folders (`cabinet`, `essay`, `flow`, `ledger`, `plain`, `siteplan`) plus `fixture.js` are not read by `build_app.py`; keep only what `build_atlas.py` seeds from, and move the rest to an archive branch or delete.
2. **`build_atlas.py` is an off-pipeline staged generator** — 1,214 lines whose output is already committed and not run by the app build; document it as a content-regeneration stage or retire it if the atlas content is now frozen.
3. **Stale "lattice" / "guess" back-compat** — `main.js` `ALIAS.lattice` and `detect.js` `pickedOf`'s `a.guess` fallback refer to a removed toy; drop them unless a real pre-rebuild progress file must still load (decide and document which).
4. **Two un-rebuilt prototype rounds still carry `bridge.js` wiring they no longer need as prototypes** — the round4/round5 *source* dirs (not the `.html` artifacts) are only needed to regenerate the two artifacts; confirm whether the author still regenerates them, else they are archivable too.
5. **Content JSON key-spacing mismatch** — `cm2031.json` emits `"kind":"x"` (no space) while `cm2041.json` emits `"kind": "x"`; normalize the two generators' JSON output for clean diffs.
6. **`modules/CM2031/atlas.json` / `atlas.md` are generated artifacts in the tree** — 273 KB of build output committed alongside source; confirm they are meant to be committed (reasonable for the file:// workflow) or gitignore them.
7. **`embed.js` writes `srcdoc` with a trusted-content assumption** — the inlined view HTML is first-party and state is JSON-escaped for `<`, which is correct today; note the assumption so a future user-supplied view can't be injected the same way.

</details>

<details>
<summary>Details</summary>

### The prototype tree is the deletable mass, and the build proves which parts

`tools/build_app.py` names exactly two prototype files:

```python
VIEWS = {"atlas": APP/"prototypes"/"round4"/"atlas.html",
         "forms": APP/"prototypes"/"round5"/"forms.html"}
```

Those two are pre-built single-file pages (1.9 MB and 1.0 MB, fonts inlined as data URIs — which is why the directory totals 15 MB with zero image/video files). Nothing else in `app/prototypes/` is referenced by `build_app.py`, `inline_html.py`, or `app/src/` (confirmed by grep across `tools/` and `app/src/`). `CLAUDE.md` decision 13 states the round-7 layout "rebuilt into the real app" and that "the lattice toy and the plates gallery are removed", which matches: the round-7 source now lives in `app/src/`, so `app/prototypes/round7/` is frozen history.

Removable as superseded design trail (≈13–14 MB): `round2/`, `round3/`, `round6/`, `round7/`, and the six single-folder sketches `cabinet/`, `essay/`, `flow/`, `ledger/`, `plain/`, `siteplan/`, plus the 174 KB `fixture.js`. The one caveat, below, is the round-2/3 seeds.

Recommendation: move the design trail to an archive branch (it is genuine history worth keeping in git, just not in the working tree) or delete it outright. This is the single highest-value cleanup.

### The round-2/3 seeds are the only thing tying old rounds to a live tool

`build_atlas.py` reads three files from the old rounds:

```python
R2          = app/prototypes/round2/data.js            # per-entry category
SEED_TABLE  = app/prototypes/round3/table/tags.js      # source/sink filing
SEED_ARROWS = app/prototypes/round3/arrows/tags.js     # source/sink filing
```

So a blanket "delete rounds 2 and 3" would break that tool. The pipeline is: `lexicon.json` + `cm2031.json` + these three seeds → `build_atlas.py` → `modules/CM2031/atlas.json`/`atlas.md` → `make_data.mjs` → `round4/atlas/data/atlas.js` → inlined into the committed `round4/atlas.html`. If the author wants to keep regenerating the atlas, preserve those three seed files (or fold their content into the lexicon/pack so the dependency on dead rounds disappears). If the atlas content is now frozen (its outputs are already committed and baked into `atlas.html`), the seeds and the generator can all go.

### `build_atlas.py` is a separate content stage, not part of the app build

At 1,214 lines it is by far the largest script. The concern is not the code (its size suits the RDKit/SMARTS analysis it does) but the mental model: the README presents the app build as one command (`python3 tools/build_app.py`), while `build_atlas.py` is an off-to-the-side data generator whose output is already committed (`modules/CM2031/atlas.json` is 223 KB, `atlas.md` 50 KB) and whose downstream `data/atlas.js` is already baked into `atlas.html`. Nothing re-runs it as part of shipping the app, so a reader tracing "how is the atlas built" from `build_app.py` will not find it.

Recommendation: either add one line to `app/README.md` placing `build_atlas.py` in the content-regeneration stage (alongside `build_cm2031_pack.py`, which the README does mention), or, if the atlas content is frozen, retire the generator and its seeds together. Right now it reads as a large script of uncertain liveness.

### Stale references to removed features

Two spots still describe the removed "lattice" toy:

- `main.js`: `const ALIAS = { '': 'practise', lattice: 'practise', chunks: 'practise', practice: 'session' };` — the `lattice` alias redirects a URL for a page that no longer exists.
- `detect.js`: `export const pickedOf = a => a.picked ?? a.guess ?? null;` with the comment "`picked` (since the round 7 rebuild) or `guess` (the old lattice)."

The `guess` fallback is partly defensible: a progress file saved before the round-7 rebuild could carry `guess` instead of `picked`, and silently migrating it is better than dropping triage history. But `CLAUDE.md` frames the lattice as removed, so this is reading a format the current app never writes. Decide explicitly: if no real pre-rebuild progress file exists (this is a single-user app that had not shipped), drop both the alias and the `guess` fallback; if one might, keep the `guess` read and delete only the `lattice` URL alias, and leave a one-line note that `guess` is a legacy-import shim.

### Content pack JSON is generated by two writers with different formatting

Chunk-kind keys appear as `"kind":"x"` (no space) in `cm2031.json` and `"kind": "x"` (with space) in `cm2041.json`. Both parse fine and the app reads them identically, but the inconsistency means the two packs come out of differently-configured serializers (`build_cm2031_pack.py` vs. the CM2041 path). It makes diffs noisier than they need to be. Normalize both generators to the same `json.dumps` separators.

For reference, every `kind` value in the packs maps to an entry in `core.js`'s `KIND` table (`computation`, `data`, `derivation`, `explanation`, `mechanism`, `predict`, `recall`, `synthesis`, `transfer`), and `synthesis` — which looked like a candidate dead entry — is in fact used by one CM2031 chunk. No dead `KIND`/`ASK`/`WORD` constants were found; every exported helper in `core.js` has a call site.

### `embed.js` iframe injection is first-party today

`buildFrame` builds each view with:

```js
el.srcdoc = html.replace('<head>', `<head><style>${fontFaces()}</style><script>window.__Y2__ = ${JSON.stringify(viewState(name)).replace(/</g, '\\u003c')};<\/script>`);
```

The injected state is JSON with `<` escaped to `\u003c`, which blocks the `</script>` break-out, and `html` is a build-time-inlined first-party artifact, so there is no untrusted input today. The forward-looking risk: the content-pack system lets a user load packs in the browser, and if an embedded view ever became user-supplied the same `srcdoc` path would need review. Not a current bug; flagged because it sits on the one trust boundary the app has (user-loaded packs).

</details>

<details>
<summary>File map</summary>

- `tools/build_app.py` — the app build; inlines CSS/JS/fonts/packs and the two view artifacts into `app/index.html`. Reference point for what is live.
- `tools/build_atlas.py` — off-pipeline atlas content generator (1,214 lines); output already committed.
- `tools/inline_html.py` — turns a prototype into a single file; used to build the two view artifacts.
- `app/src/*.js` — the app (~2,083 lines, 15 files + `app.css`). Clean; pure modules tested in `app/test/`.
- `app/src/main.js` — router; holds the stale `lattice` URL alias.
- `app/src/detect.js` — pattern detectors; holds the legacy `guess` fallback.
- `app/src/embed.js` — iframe hosting of the two views; first-party `srcdoc` injection.
- `app/content/{cm2031,cm2041}.json` — generated packs; inconsistent key spacing between the two.
- `app/prototypes/round4/atlas.html`, `round5/forms.html` — the only two prototype files the app build consumes.
- `app/prototypes/{round2,round3,round6,round7,cabinet,essay,flow,ledger,plain,siteplan}/`, `fixture.js` — design trail, not read by the app build (≈13–14 MB). Primary deletion candidate; keep the round-2/3 seeds only if `build_atlas.py` is kept.
- `modules/CM2031/atlas.json`, `atlas.md` — committed generator output (273 KB).

Full picture from `git diff` is not applicable (review is of the tree, not a diff); use `git ls-files app/prototypes | wc -l` and `du -sh app/prototypes/*` to size the cleanup.

</details>
