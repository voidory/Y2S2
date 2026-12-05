# Design round 6: the app shell in the Atlas/Forms language — v1 (5 Dec 2026)

**Built files:** `app/prototypes/round6/{index,bench,runup}.html`, each one offline file. The source is in `round6/<name>/` and `round6/shared/`; the data comes from `make_data.mjs`.

**Why.** After the port, Atlas and Forms sit inside a shell that still uses the older design: IBM Plex, pink pills and the LCD lattice. This round redraws the shell in the language the user chose:
- bone ground, ink type, one vermilion action colour;
- weight = mastery, inversion = selected;
- the nav as a sentence of words (as Atlas's "Arrange by…");
- a sentence dock whose words are the controls;
- no pills, cards, shadows or gradients.

## Shared by all three
- **Top line:** `Y2S2  home / practise / atlas / forms / log` (keys 1–5). In the app, Atlas and Forms put their own words on this same line, so there is one header instead of two. Keys go to the view as soon as its page opens.
- **Practise:** a session line, the chunk name with its weight set by mastery, and the stage as words. The question is the largest thing on the page. Help (hint, intermediate step, worked solution) sits in the right column. The answer and Check are in the dock.
  - A wrong number is matched to a named slip, shown with an ink rule and a "Not this one" control. The error class is a sentence of words.
  - A CM2031 product drill draws the reaction large. The product slot is a dashed box until Space reveals it; then you self-mark with 1 or 2.
- **Log:** the error summary is a sentence whose counts filter the log. Rows are grouped by day. Every attempt shows its source (practice, Atlas, Forms, triage).

## The three homes
| | home page | strength | risk |
|---|---|---|---|
| **A. Index** | A typographic index of the chunks. Size = audited marks, weight = mastery, ▸ = the scheduler's pick. Dock: "Practise *ten* questions from *everything*, *the scheduler's order*, starting with …". Clicking chunks narrows the session to them. | The closest to Atlas's own Index; scales to 25 chunks; the page visibly darkens as you learn. | No toy. Low marks on high-mark chunks are loud, which is intended but can feel heavy. |
| **B. Bench** | The lattice kept as the front door, redrawn in ink. Bonds close as mastery rises; a ring appears at the target; the scheduler's pick has a vermilion rim. The triage ring is a drawn benzene with plain counters. | Keeps the toy (triage by tapping hexagons), now in the new language. The triage question sits in the right column, so the lattice never moves. | Hexagons carry little text; reading mastery means hovering or reading percentages. |
| **C. Run-up** | Organised by the assessments ahead: a time ruler (today → CA1 → CA2 → final, mocks as dashed lines 7 days before each). Under it, one column per assessment lists its chunks with a mastery stroke against the target tick. Choosing a column sets the scope. | Makes scope and the calendar the main structure: "what is due for CA1" becomes one glance. | Depends on dates: every date is a placeholder until calendar.json is filled. The final's column repeats every chunk. |

## Honesty
- **Real:** the chunks, marks, scopes and the two items are from the app's packs.
- **Sample:** progress and the log are made up, and labelled "sample data" on every page.
- **Placeholder dates:** CM2031's CA dates sit where last year's did. CM2041's follow the months in its notes. Both finals are guesses. Run-up says all of this.
- **Bench triage stems** are the chunks' own descriptions (demo only); the app uses real question text.

## Checks
No console errors and no external requests at 1440×900, 1366×660 and 390×844. No horizontal overflow at any of those sizes. Shots are in `round6/shots/`.
