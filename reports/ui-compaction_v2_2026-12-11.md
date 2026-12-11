# UI compaction, follow-up: fixing what v1 left (v2, 11 Dec 2026)

User, 11 Dec: "find ways to optimise such that the problems you encountered are fixed in favour of better UI whilst sticking to disciplined developing principles (state them and justify)".

v1 (`ui-compaction_v1_2026-12-11.md`) listed its costs. This round fixes them where a fix pays, and says why where it does not.

## Principles followed

1. **Find the cause before changing anything.** A symptom fixed without its cause comes back, or hides something real. This rule is why the baseline problem below ended in a build fix and not a looser test.
2. **Evidence before change; each fix tied to an observed problem.** Every change here answers something seen in a screenshot, a measurement, or v1's cost list. Nothing is speculative (YAGNI), because each unrequested feature is code to keep working.
3. **Smallest change that removes the problem.** Small diffs are easy to review, test and undo.
4. **Make the build reproducible.** The same source must give the same output. Otherwise the tests compare noise, and real regressions go unnoticed or get waved through.
5. **Don't weaken a test to silence it; test the test.** A test that cannot fail proves nothing. Each new check was run against a deliberately broken build and failed as it should.
6. **Keep old behaviour working.** Links and routes stay valid. Users and documents depend on them.
7. **One concern per commit, with the reason in the message.** History can then be read, reverted and bisected one cause at a time.
8. **Correct the record when wrong.** Earlier reports said something false (below). Leaving it would mislead later work.

## What was fixed

### 1. Screenshot drift was a build problem, not antialiasing (commit 4fb6685)

- **What I had said.** In several earlier rounds I updated baselines that had drifted by 0.03–0.09% and said it was "RDKit antialiasing". That was wrong.
- **How it was found.**
  - Two reruns of unchanged code differ by exactly 0.000% on all eight views, so the browser render is deterministic.
  - Rebuilding the organic pack from unchanged sources gives an identical file.
  - The pixels that moved in the old updates sit in body text, KaTeX lines and molecule labels.
  - Hashing the fonts embedded in each committed `index.html` showed the cause: in one build, Google Fonts had served different Hanken Grotesk and JetBrains Mono files for the same URLs.
- **Fix.**
  - Every remote file the build embeds is now pinned in `tools/fetched/` (39 files, 0.8 MB, each checked by sha256).
  - `tools/inline_html.py` reads them instead of downloading. Downloading happens only for a URL not yet pinned, or when `Y2S2_REFETCH=1` is set on purpose.
  - The pinned copies are the same files the committed app already embedded, so nothing visible changed.
- **Result.**
  - Two builds give the same sha256 for `index.html`, one of them with the network blocked.
  - In the final baseline update, six of the eight views were rewritten byte-identical.
  - The test threshold is unchanged. Loosening it would also have hidden real one-word changes, which are about 0.03%.

### 2. The learn index had become two clicks; now one

- **Problem.** The old learn index went straight to a walkthrough. In v1's lexicon filter you had to open the entry first, then click "learn it step by step".
- **Fix.** With the mechanism filter on, each row carries a "learn ›" link to its next unfinished mechanism, beside the button that opens the entry.

### 3. The log was below the fold on a longer Stats page

- **Problem.** After v1, the log sat at the bottom of a long page with nothing at the top to show it was there.
- **Fix.** A one-line contents bar at the top of Stats: patterns · run-up · is the scheduler right · every attempt (n). Each jumps to its section, smoothly unless reduced motion is set.
- **Why buttons.** The jumps are buttons rather than `#anchor` links, because the hash belongs to the router.
- **Not a tab bar.** It is a shortcut within one scrolling page; nothing is hidden behind it.

### 4. Counts that didn't agree

- **Problem.** The log heading said "74 attempts" while its summary said "18 of 70 attempts lost marks". The other 4 were naming (triage) answers. I introduced this in v1.
- **Fix.** The heading now says "70 attempts and 4 naming answers".

### 5. Phone log rows

- **Problem.** On phones the error class ("recall") wrapped under the time column. This predated v1.
- **Fix.** It now sits on purpose under the name, and takes no space when the attempt had no error.

## What was not changed, and why

- **Number keys shift** (organic lexicon 5→4, stats 6→5). This is a one-time relearning cost, and the keys are printed next to each page name. Keeping fixed key numbers would mean gaps or special cases in the key map for a cost paid once. Not worth it (principle 2).
- **Rows with two mechanisms show a summary** ("2 mechanisms, k predicted in full"). "learn ›" now goes to the next unfinished one, and the open entry lists each with its status. Per-mechanism sublines would lengthen every row for 12 of 72 entries. Revisit if it gets in your way.
- **The calibration section's placeholder.** It is two lines long. Shrinking it would be cosmetic, with no observed problem.

## Checks

- `npm test`: 70/70.
- New smoke checks:
  - a row's "learn ›" opens its walkthrough in one click;
  - "every attempt" in the contents line brings the log into view.
- **Mutation test.** With the jump action disabled and the learn link pointed elsewhere, smoke failed on exactly those two checks. Both were then restored.
- Smoke: all checks pass.
- Baselines: stats and log updated after review; the other six unchanged byte for byte.
