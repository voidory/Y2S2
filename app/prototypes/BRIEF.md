# Style prototypes: shared brief

Each prototype is a static mock of the drill app in one direction of style. It is for judging the look and the
interaction model, not for shipping. One folder per direction: `app/prototypes/<slug>/index.html` (+ optional `proto.js`/`proto.css`).

## What every prototype must show (real content only)
Load `../fixture.js` (sets `window.FIXTURE`) and `../../vendor/katex/katex.min.css`. TeX in the fixture is already rendered
KaTeX HTML; insert it with innerHTML. Molecule SVGs are RDKit drawings; style them with
`.mol path{fill:none;stroke:currentColor;stroke-width:1.2;stroke-linecap:round;stroke-linejoin:round} .mol .f{fill:currentColor;stroke:none} .mol text{fill:currentColor}`.
Never invent chemistry, exam content or numbers: use only what is in FIXTURE.

1. **Home / map** for both modules (a switch between CM2041 and CM2031). CM2041 chunks have `marks`; CM2031 lexicon entries
   have `family`. The map is the "mind" the user carries into the exam (see the goal below), so its layout should stay fixed
   between visits and encode structure, not just list things. `FIXTURE.sampleProgress` is made-up progress for showing a used
   state: label it as sample data somewhere small.
2. **A CM2041 practice item** (`FIXTURE.cm2041.items[0]`): the prompt (largest thing on the screen), an answer box with unit,
   a Check action. Wire a fake check: typing `items[0].answer` is right; typing a number from `items[0].slips[i].number` gives the
   slip diagnosis: "Your number fits a slip: <label>" + the fix + a "Not this one" control. Any other number: "No slip I know gives
   this number". Show the guided step (`items[0].steps`) somewhere. The worked example (`worked`) can be revealed.
3. **A CM2031 lexicon entry** with its reaction drawn (reactant SVG(s) → product SVG(s), reagent text `above` over the arrow),
   the `rule`, where it was `seen`, and if `differs` is present, the course ≠ textbook marker. Use entry `e2-zaitsev-hofmann`
   (has two `differs`) as the showcase.
4. **The direction's own exploration mechanic** (described in your direction brief). It must be playable, not a picture.

## Goal of the app (why the map matters)
The user wants the app to be a visualiser of concepts after Flynn & Ogilvie 2015 (J. Chem. Educ. 92, 803): organic reactions
grouped by the pattern of electron flow, not by functional group. Their four categories: acid–base, π nucleophiles
(+ electrophiles: E⁺ → π, E⁺ → arene, enolates), π electrophiles (Nu → C=O, Nu → C=C–C=O), σ electrophiles (Nu → sp³ C–LG,
elimination). Redox, radicals and organometallics sit outside or across these. Galloway, Leung & Flynn 2019: experts sort
reactions by mechanism (deep features), novices by surface (functional groups); card sorts and contrasting cases train the
switch. The user calls the module structure "the mind I try to import into the exam": the app's spatial layout should be
something worth memorising.

## Rules carried over from app/DESIGN.md
- One colour means "act here" (you may change which colour). Information (the ≠ marker, slip diagnosis) is shown in ink
  (black/plain rule or badge), never in the action colour. A diagnosis says "fits", never "you did", and offers "Not this one".
- On the practice view the question is the largest thing. No hero image above a question.
- Maths: KaTeX only. Body text must be comfortable to read at 390 px wide.
- No locked/greyed states for untouched content: untouched shows faintly; attempts add ink.

## Not allowed
- Generic web-app furniture as the main structure: top tab bar + rounded cards + pill buttons + centred column. (That is what
  the user calls "AI-like".) Emoji as icons. Gradients-for-decoration. Lorem ipsum.
- Frameworks or build steps. Vanilla JS/CSS only. External: Google Fonts only.
- Do not read or touch anything outside `app/prototypes/` except `app/vendor/katex/` and `app/DESIGN.md`. Never open anything
  under `Sources` or any past-paper file.

## Check before you finish
- Screenshot with Playwright (`require('playwright')`, `chromium.launch()`), serve over `python3 -m http.server` from `app/`
  (fixture paths are relative), at 1440×900 and 390×844 (deviceScaleFactor 1): home of each module, the practice item after
  typing a slip number, the lexicon entry, and the exploration mechanic mid-use. Save to `app/prototypes/<slug>/shots/NN-name.png`.
  Look at every screenshot and fix what is broken: overflow at 390 px, overlapping text, unreadable maths, console errors.
- Write `app/prototypes/<slug>/NOTES.md`: the idea in 3 lines, the sources it borrows from, what you would cut or change.
