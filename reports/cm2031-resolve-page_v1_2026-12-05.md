# CM2031: open problems parked on a resolve page, v1 (5 Dec 2026)

You asked for a page that holds every exception and problem, explains what is wrong with each, and keeps the affected questions out of the bank until you decide. Recorded as decision 15 in `CLAUDE.md`.

## What it does

- **The list.** `modules/CM2031/issues.json` holds **29 problems** in six kinds:
  - rules to set first (2);
  - the key contradicts the lecture notes (2);
  - the course does not cover it (1: NaCN on an enal);
  - course and textbook differ (13);
  - no usable key answer, so Claude wrote it (4);
  - not yet checked against the notes (7).
- **What each problem shows.** What's wrong; what the course, the key and the textbook (Clayden 2nd ed. / McMurry 8th ed.) each say; my take; the questions it touches, with their current answers; and your options. One option is always marked "as now": it is what the questions already say.
- **Parking.** **34 past-paper questions and 28 lexicon drills** are held out of practice, naming rounds, the chunk pages and Atlas drills.
  - Picking the "as now" option puts that problem's questions back at once.
  - Any other choice keeps them out until I rewrite them. Save your progress file (it now carries `decisions` and your notes) and hand it to me; I apply each decision and remove the problem from the list.
  - The two rule questions and the script question hold nothing out themselves.
- **Where it is.** The "resolve" link at the top right of the app shows the count of open problems.

## Also fixed while listing them

- Four answers were partly Claude-written but labelled as following the key. They are now labelled Claude-written:
  - final AY21/22 Q3: the key restates the reactions without the explanation the question asks for;
  - final AY21/22 Q4: the reagents are mine; the key draws only the intermediates;
  - final AY20/21 6(a) and 6(c): the arrow-by-arrow steps are mine; the key gives the whole scheme.
- The Atlas data (`modules/CM2031/atlas.json` and the view's data files) was rebuilt from today's lexicon, so its Kharasch example now shows the course version.

## Checks

- `npm test` 53/53: a new test covers parking. Nothing decided means every parked question is out; a choice other than "as now" keeps them out; "as now" brings them back; a note on its own decides nothing.
- The Python suite passes 8/8. A new test checks that `issues.json` is validated: a duplicate id, an unknown question, a held-out paper or a held-out file name each stops the build.
- The browser smoke test passes.
- I opened the resolve page in headless Chromium from the built file. It shows all 29 problems. Picking "as now" on Kharasch settled it, and the held-out count fell from 62 to 59 (its question and two drills). There were no console errors.

## Not done

- The lexicon `rule` texts have still not been checked line by line for unlabelled textbook content. Anything found goes on the list.
