# Design round 7: Practise home and Stats with pattern detection (v1, 5 Dec 2026)

Prototype: `app/prototypes/round7/stats.html` (single offline file). Built from `round7/app/` with
`python3 ../../../tools/inline_html.py app/index.html stats.html`. Shots in `round7/shots/`.

## What it is
Five tabs: **practise** (the round-6 Index home), **atlas**, **forms**, **stats**, **log**.
- Practise keeps question selection as the main thing. Its right column shows the top two Stats findings,
  each with a fix button that starts a session set up for that fix.
- Stats shows the findings list (each with evidence, one fix and a "not useful" dismiss), then the Run-up
  ruler and mastery columns. Chunks with findings are marked `!`. The right column says how each detector
  decides and its status.

## Warm-up gate
Nothing is looked for until the log holds `minTotal` attempts (default 40). Each comparison also needs
`minSide` attempts on each side (default 3). Both can be changed in the Stats dock sentence
("Look for patterns after [40] attempts, with [3] on each side"). The history menu replays the sample at
3 days (12 attempts: warming up), 1 week (53: watching, nothing found) and 3 weeks (172: 8 found).

## Detectors (`shared/detect.js`)
| key | finding | compares | fix |
|---|---|---|---|
| scaffold | right with help, wrong without | stage ≤1 vs ≥2, last 12 on a chunk | five independent-stage items, mixed |
| decay | right on the day, gone days later | repeat < 6 h vs ≥ 2 d gap | one a day for four days |
| spot | can do it, can't spot it (or reverse) | triage vs solved | triage drill, or worked → guided |
| confusion | two chunks you mix up | triage picks of the other chunk | contrast drill |
| habit | same slip in different chunks | one slip key in ≥ 2 chunks, 30 days | one-check-across-chunks |
| slow | right but too slow | err `time`, last 12 | timed set |

Each is a proxy chosen by Claude from general findings on scaffolding, spacing and overconfidence. None is
validated against this user's marks. Plan: after each mock, check which findings predicted lost marks and
drop or retune the rest.

## Honesty notes
- All attempts are SAMPLE data (`make_data.mjs`): background noise plus six planted patterns. Tests
  (`test_detect.mjs`) check that all planted patterns are found, the background gives no false positives,
  the gate silences everything below 40, and dismissals persist.
- Assessment dates are placeholders.
- Fix sessions show a plan banner; the questions in them are the prototype's two sample items.

## What the real app still needs
- Triage attempts must record what was **picked** (the confusion detector needs it).
- Error class `time` must be set (the slow detector needs it).
- Optional: routine / variant / twisted tags on items, for a future "can't transfer" detector.

## Known small issues
- Long heavy chunk names hyphenate badly in headless Chromium ("Thermodynami-cs"); check in a real browser.
- Keys do not reach embedded Atlas/Forms (carried over from the port; fix in the app rebuild).
