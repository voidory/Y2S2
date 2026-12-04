# Round 2: two designs built on the chunk structure

The user picked two ideas from round 1:
- **Site plan:** progress tracked visually on a fixed spatial layout.
- **Electron flow:** grouping by electron-flow pattern.

The user rejected:
- **Electron flow and Essay as laid out:** "too AI-like because of the way it organised elements around".
- **Ledger:** too cluttered.

Now: two designs of professional quality, both organised around the chunk hierarchy, with motion and visuals that are more dynamic and interactive.

## What both designs must do

### Data
Load `../data.js` (`window.DATA`; built by `build_data.mjs`; read the `note` field).
- **CM2031 hierarchy:** `categories` (5) → `families` (25) → `entries` (35).
  - Each entry has `cat`, `fam`, `accept` (a second category also counted right) and `catNote`.
  - A family with `entries: []` has marks but no questions yet. Show this as an honest empty state: visible, but it cannot be added to a session.
- **CM2041 hierarchy:** `areas` (3) → `chunks` (17) → `items`. Only T1 and T4 have items.
- **Sample progress:** `sample` (`m` = mastery 0–1, `n` = attempts, `daysAgo`, and `openSlip` on CM2041) is made-up progress. Label it "sample data" once, small.
- **Maths:** TeX in the data is pre-rendered KaTeX HTML. Link `../../../vendor/katex/katex.min.css`.
- **Molecules:** RDKit SVGs. Style them with `.mol path{fill:none;stroke:currentColor;stroke-width:1.2;stroke-linecap:round;stroke-linejoin:round} .mol .f{fill:currentColor;stroke:none} .mol text{fill:currentColor;font-family:<your sans>}`.

### Screens
These come from the user's list.

1. **Map + session builder (home).**
   - The hierarchy is shown with visual progress for every family or chunk.
   - Selecting builds a session: one family; a whole category, e.g. "all π electrophiles"; or any mix, e.g. "Enolates + Nu → C=O".
   - Controls:
     - Ordering: by group, weakest first, due, shuffled, interleaved. Interleaved is the default; the reason is in the user's notes.
     - Length.
     - One primary action: Start.
2. **Grouped navigator.**
   - Units collapse and expand, each with a small progress indicator.
   - It is a second way into the same selection: it shares state with the map.
3. **Question view.** There are three question kinds, all from real data:
   - **CM2031 "predict the product":**
     - Show the reactant(s) and the reagent (`above`) over the arrow. The product is hidden as a dashed empty box: "Draw it on paper, then reveal".
     - Reveal draws the product. Self-mark with ✓ (key 1) or ✗ (key 2).
   - **CM2031 "name the pattern":**
     - Show the whole reaction. Pick one of the 5 categories (keys A–E).
     - Mark it against `cat`, also accepting `accept`. Show `catNote` after marking.
   - **CM2041 numeric** (items[0] and items[1]):
     - The prompt is the largest thing. An answer box with its unit; Enter checks.
     - The slip diagnosis is the same as in round 1:
       - The answer → right.
       - A `slips[i].number` → "Your number fits a slip: <label>", then the fix, then a "Not this one" control.
       - Any other number → "No slip I know gives this number".
     - The guided step (`steps`) and the worked example (`worked`) can be revealed.
   - **Keyboard hints:** visible on desktop. Enter = check/next, Space = reveal, 1/2 = self-mark, A–E = pattern, Esc = back to the map.
   - **Progress:** session progress stays visible throughout.
4. **Session results.**
   - Per question right or wrong. The map animates the progress change for the families in the session.
   - One primary action: run again with only the misses.

### Session generation (fake, but honest)
- **Pool:** for every selected CM2031 family, each entry gives one "predict" and one "pattern" question. Selected CM2041 chunks give their items.
- **Orderings:**
  - **By group:** hierarchy order.
  - **Weakest first:** `sample.m` ascending; unseen counts as 0.5.
  - **Due:** `daysAgo` descending; unseen comes first.
  - **Shuffled:** seeded.
  - **Interleaved:** round-robin across the selected families, so neighbours differ.
- **Length:** cap with 5, 10, 20 or all.
- **Progress:** within the page, answers update an in-memory progress copy. That is what the results animation shows.

## Shared rules: these are what "AI-like" meant
- No eyebrow labels (small caps or monospace words above titles), no italic subtitle under every title, no side panel of "+" expanders in a bordered card, no pill tags, no rows of equal cards, no rounded-rectangle containers, no drop shadows, no gradients, no emoji.
- The structure fills the viewport. It is not a centred column with a sidebar card.
- Few type sizes, used with conviction.
- Define a type scale and a spacing scale as CSS variables and use only those.
- Colours are CSS variables with roles. Body text meets WCAG AA (4.5:1); check it with a script.
- One action colour. Information (the slip diagnosis, a category note, ≠) is in the ink colour, never the action colour.
- States: hover, focus-visible (a clear outline, not the browser default), selected, empty and disabled must all be designed.
- **Motion** is dynamic, but every movement means something:
  - an entrance that builds the structure;
  - selection, reordering and progress shown as motion;
  - transitions between map and question that keep your place (the selected group grows into the question view; on return you land where you were).
  - No ambient loops or decorative parallax.
  - Respect `prefers-reduced-motion`.
  - Use CSS transitions and the Web Animations API. No libraries. Keep it smooth on a phone (transform and opacity, no layout thrash).
- Vanilla JS and CSS. External: Google Fonts only. Never invent chemistry or numbers; use only DATA.

## Deliverable and checks
- **Source:** `app/prototypes/round2/<slug>/index.html` (+ `proto.css`, `proto.js`).
- **Build:** `python3 tools/inline_html.py app/prototypes/round2/<slug>/index.html app/prototypes/round2/<slug>.html`. This gives one self-contained file the user opens in the Claude app, with no server and no network.
- **Test the built file** with Playwright, aborting every non-`file:` request (see `/tmp/claude-0/-home-user-Y2S2/1bcc93c4-a5d7-5fe0-b352-471b2062f6da/scratchpad/inl/chk.cjs`):
  - Sizes: 1440×900 and 390×844 (deviceScaleFactor 1).
  - Screenshots to `round2/<slug>/shots/`:
    - home, each module;
    - a group selected with the builder showing;
    - the navigator open;
    - each question kind, after answering (including a slip number);
    - results.
  - Check: no console errors, no horizontal overflow at 390, contrast script output.
  - Look at every screenshot and fix what is wrong.
- **Video:** record a 20–40 s video of the main interactions at 1440×900 with Playwright `recordVideo` (select groups, change ordering, start, answer three questions, results). Save it as `round2/<slug>/demo.webm`.
- **NOTES.md:** what the design is, what changed from the plan and why, and known weaknesses.
- Do not commit. Do not touch files outside `app/prototypes/round2/<slug>*`, except to read.
