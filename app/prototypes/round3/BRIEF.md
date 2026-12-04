# Round 3: three map structures for the mechanisms

## What the user said after round 2
- **Kept from Index:** "the cleaner animations and UI transition choices". This covers:
  - selection by inversion with an ink sweep;
  - bands that stretch and squeeze;
  - the one-sentence session builder whose words are the controls, plus its queue strip that reorders live (FLIP);
  - family names that re-weight on the results screen;
  - the question view and the ink feedback block.
- **Kept from Plan:** "the way it organises the content". This covers:
  - the whole hierarchy on one sheet at once;
  - fixed positions worth memorising, sized by audited marks;
  - progress drawn on the map itself;
  - direct-manipulation selection (tap, tap the group, drag a selection window);
  - the session shown on the map.
- **Rejected from Plan:** "maybe not in 'rooms' but something else". Find the something else.
- **Earlier rejections:** Electron flow and Essay ("too AI-like because of the way it organised elements around"); Ledger (too cluttered).

## Your job
Research the best visual representation for this content, then design and build one map.
- The content is the electron-flow categories → families → reactions for CM2031, and areas → chunks for CM2041.
- Each of the three builders gets a different lane, given in its task. Stay in your lane, but within it choose the best form the research supports.
- The map is what you design. Everything else starts from Index: copy `app/prototypes/round2/index/` into `app/prototypes/round3/<slug>/` and replace its home map and its navigator (the outline rail).
  - Keep Index's motion language, palette, type, ticket sentence, question view and results flow, unless your map forces a change. If it does, write the reason in NOTES.md.
  - The results screen must animate progress on your map.

## Research (write `round3/<slug>/RESEARCH.md`, at most about 1 page)
- Look at real precedents in three places:
  - information design: Bertin, Tufte, Beck, Lima's *Book of Trees*, Mendeleev and the periodic table variants, isotype, and so on;
  - chemistry education: reaction maps and "road map" posters, Flynn & Ogilvie 2015, Galloway, Leung & Flynn 2019, mechanism classification tables;
  - experimental web: one or two live sites.
- Use WebSearch/WebFetch, and screenshot sites with Playwright where useful.
- The two papers are on branch `Updates-and-Instructions`. Read them with `git show "origin/Updates-and-Instructions:paper reference org.pdf" > /tmp/x.pdf` and its "org 2" sibling, then `pdftotext`.
- For each precedent, give a link and say what you take from it.
- Then state your choice and why it fits three things:
  - the course's structure;
  - memorisation: does position mean something?
  - session building.
- Do not invent sources or quotes. If you could not open a page, say so.

## Data
- `app/prototypes/round2/data.js` (`window.DATA`). Read `app/prototypes/round2/BRIEF.md` § Data for the fields.
  - Each family has `arrow` text, e.g. "Nu → C=O", "enolate → E⁺".
  - Each entry has `cat`, `fam`, `accept` (a second category also counted right) and `catNote`.
  - Families with `entries: []` have marks but no questions yet and must show an honest empty state.
- **Your lane may need extra tags**, e.g. the electron source and sink of each family, or which functional group a reaction goes from and to.
  - Derive them only from the `arrow` text, entry names and reaction SMILES already in DATA.
  - Put them in `round3/<slug>/tags.js` with a comment saying they are Claude's provisional filing.
  - Never invent reactions, reagents or numbers. Where a family doesn't fit your structure cleanly, show that honestly. Don't force it.
- **Generic electron-flow glyphs** at category level (lone pair → H⁺, π bond → E⁺, Nu → π C=O, Nu → σ C–LG) may be drawn as small schematic SVGs. Label them as schematic.
  - Never draw a mechanism for a specific reaction by hand.
- **CM2041** must also work in your structure. It has areas → chunks, and only T1 and T4 have items. If your lane's axes don't apply to physical chemistry, make the structure degrade gracefully and say how.

## Shared rules
All of round 2's rules hold: `round2/BRIEF.md` §§ Screens, Session generation, Shared rules, Deliverable and checks. In particular:
- **Colour:**
  - one action colour, vermilion `#b82a10`;
  - information in ink;
  - WCAG AA, checked with a script.
  - Your lane may justify a small set of muted category inks (lines in a network, for example). If you use one, it must pass contrast, must not use vermilion, and the reason goes in NOTES.md.
- **Never:** pills, side cards, equal-card rows, shadows, gradients, eyebrow labels, emoji, or a centred column with a sidebar.
- **Motion:**
  - every movement shows a change of state;
  - respect `prefers-reduced-motion`;
  - no libraries;
  - only vanilla JS, CSS and SVG, with Google Fonts the only external resource.
- **Phone (390 px):** no overflow, and the map's main mechanic works by touch.
- **Layout:** positions are computed once and frozen (as Plan's `layout.js`), not reflowed by data.

## Deliverable and checks
- **Source:** `app/prototypes/round3/<slug>/`.
- **Build:** `python3 tools/inline_html.py app/prototypes/round3/<slug>/index.html app/prototypes/round3/<slug>.html`.
- **Test the built file** with every non-`file:` request aborted. Template: `app/prototypes/round2/index/shoot.cjs`.
  - Sizes: 1440×900 and 390×844.
  - Shots go to `round3/<slug>/shots/`:
    - home for each module;
    - a selection with the ticket;
    - a whole-category selection;
    - the navigator;
    - each question kind after answering, including a slip number;
    - results mid-animation and settled.
  - No console errors; no overflow at 390; contrast output.
  - Look at every shot and fix what's wrong.
- **Video, `round3/<slug>/demo.webm`,** 30–45 s at 1440×900. The user watches it to understand how the design works, so:
  - show each map interaction slowly enough to follow;
  - add a short caption line at the bottom of the frame for each step (e.g. "Drag across a row to add every family in it"). Inject the captions from the recording script, not the app.
  - Steps:
    1. the entrance;
    2. hover;
    3. select one family;
    4. select a whole category;
    5. select across with your structure's gesture;
    6. change the ordering;
    7. start;
    8. answer three questions, one of them wrong;
    9. results animating on the map;
    10. a few seconds of a phone-sized clip at the end, if you can append it (optional).
- **NOTES.md:**
  - what the map is;
  - what each visual variable encodes;
  - deviations from this brief;
  - known weaknesses.
- Do not commit. Touch only `app/prototypes/round3/<slug>*`, and read anything else.
- **Held-out rule:** do not open any file under `Sources` that `manifest.csv` marks `held_out=yes`, or any `CA1/CA1_*_Merged.pdf`. You shouldn't need any `Sources` file at all.
