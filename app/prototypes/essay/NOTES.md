# D: Explorable essay

## The idea
Each module is one long, calm reading column. You scroll down a ladder of abstraction: module map, then chunk, then
one item, then back up to every item of that kind. Figures sit inside the prose, with small sliders under them, and the
coloured words in the text match the coloured marks in the figure. Practice is part of the page: the question comes
first, and your answer drops onto the figure.

## What is on the page (`index.html` + `proto.css` + `proto.js`, served from `app/`)
- **CM2041 map**: one strip of chunks, each as wide as its marks, grouped into thermodynamics, kinetics and surfaces. On a
  phone it folds into three rows at the same marks-per-pixel scale. Ink fill shows sample progress. An action-coloured
  underline means the chunk has a page. Hovering or tapping a block shows its blurb in the lens below the strip.
- **CM2031 map**: a board of five columns: the four Flynn & Ogilvie categories, plus "outside or across" (redox,
  radicals, organometallics). Each entry is a square showing its product, drawn faintly until practised. A black ≠ marks
  course ≠ textbook. On a phone it becomes two columns.
- **Mechanic 1, the slip spectrum** (T1 reversible adiabatic work, T4 Kirchhoff). A number line shows the answer (ink
  bar) and each specific slip (coloured dots), computed live with `GENS[gen].solve` and `candidates()` from
  `src/slips.js`. The V₂, V₁ and T₁ sliders (or T₂ and ΔrCp° for T4) move every mark together. A typed number drops
  onto the line as a triangle, the nearest slip lights up, and the readout uses `diagnose()`. The prose below the figure
  is re-rendered from the live numbers. It notices, for example, when the isothermal shortcut comes within a few per cent
  of the answer. The γ slip has a dashed ring because the sample progress has it open.
  - The figure is gated until you check an answer or open the worked example, so the marks cannot be used as multiple
    choice. A quiet "Show the marks anyway" link opens it.
  - The default scale is linear. A far slip (J + kJ at −20 629) is parked past an axis break. A one-click log option
    puts every mark in place. Sign and ×1000 slips can be added.
- **Small multiples** (the "every item of a kind" rung): one row per V₂ from 2 to 8, each mark divided by that row's
  answer. You can see that the Cp slip is always 5/3 of the answer, the γ slip runs away, and the isothermal shortcut
  converges. Rows where `isClean()` fails are labelled "not drawn". Tapping a row loads it into Figure 1.
- **The practice item** (`items[0]`, and `items[1]` for T4): the prompt is the largest text on the page. An optional
  guided step asks for T₂. The fake check matches the fixture slip numbers within 1%, then falls back to the app's
  generic slips via `diagnose()`. The diagnosis is in ink with a left rule, says "fits", and offers "Not this one".
  Hint and worked example sit behind quiet links.
- **The lexicon entry** `e2-zaitsev-hofmann`: the reaction is drawn large, then the rule, reagent, change and where it was
  seen, then both ≠ entries in ink. Each ≠ entry names its evidence (answer key) and gives Course, Textbook and Write.
- **Mechanic 2, contrasting cases** (the "two entries" rung, a step up from the entry): two entries, each in its own
  accent colour, with reactions drawn vertically so the matching parts line up. A "Highlight" toggle picks which feature
  stays in colour: starting material, reagent, product or rule. Everything else fades. ≠ badges open the
  course/textbook notes inside each case. There are three pairs from the fixture, all from the same family:
  - E2 with t-BuOK against E1 dehydration: same skeleton, different alkene.
  - Kinetic against thermodynamic enolate: same ketone and MeI.
  - PCC dry against PDC wet: same alcohol.
- **The ladder rail**: a fixed rail on the left (≥ 1240 px) shows the rungs and the current place. Below that width a
  thin sticky crumb line does the same job.

## Borrowed from
- ciechanow.ski: the prose column, sliders under figures, coloured words that match the marks, and prose that comments
  on the live state.
- distill.pub: a serif body, figures wider than the text column, figure labels in sans.
- worrydream.com/LadderOfAbstraction: stepping down (map → item) and up (item → all items of a kind) on one page; small
  multiples as the step up.

Palette: warm paper, ink, one cool accent family for figure marks (blue, teal, violet, moss), and vermilion only for
actions (links, Check, slider thumbs, the option buttons, the "has a page" underline). Type: Newsreader for text, IBM
Plex Sans for figure labels and controls, KaTeX for maths.

## Weaknesses, and what I would cut or change
- **It is long.** A whole module as one essay means scrolling past the map and the T1 page to reach T4. A real build
  wants one page per chunk, with the map as its own short page. The ladder rail would stay as the navigation.
- **The slip spectrum is a study figure, not an exam drill.** It teaches what each slip does, but it can also turn
  into a habit of "answer near 5? then it's fine". The gate helps. At the timed stage it should be off.
- **The slip prose is partly hand-written** for these two generators: slip nicknames, plus sentences such as "always
  five thirds of the answer", which is true by construction. Every new generator would need its own paragraph, or a
  generic template.
- **The labels on the line** are placed greedily in rows and drawn with a paper-coloured halo. With "add sign and
  ×1000 slips" on, they stack four or five rows deep on a phone.
- **The CM2031 map sizes nothing.** Entries are equal squares, and only CM2041 encodes marks. Placing "Nu → arene" under
  "outside or across" is my guess, because the brief does not place it. "Acid–base" has no entries in the fixture, so it
  shows Q1 as a ghost.
- **The contrasting-case highlight works on whole parts** (all of the reactant, or all of the product). It does not mark
  the atoms that differ, which would need atom mapping from RDKit. The pair prose is short and written from the
  drawings and `rule` texts: please check it.
- **Two duplications.** The map lens repeats the chunk blurb that heads the chunk page. Figure numbering restarts per
  module.
- **Fonts.** The KaTeX font files come from the CDN named in the vendored `katex.min.css`, not from Google Fonts.
- **Screenshots** were taken with an in-process Node static server rooted at `app/`, because a background
  `python3 -m http.server` was not allowed in this session. The script is outside the repo, at
  `/tmp/claude-0/-home-user-Y2S2/1bcc93c4-a5d7-5fe0-b352-471b2062f6da/scratchpad/essay/shoot.js`.
