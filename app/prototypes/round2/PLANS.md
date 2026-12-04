# Round 2: design plans (written before building; reviewed below)

## Plan 1: "Plan", the course as a building you walk through

**One-sentence concept.** The screen is a single architect's drawing sheet. Pattern categories are wings and families are rooms, sized by audited marks. You build a session by marking rooms with a highlighter, and the session is drawn as a red route through them.

**Palette (roles)**

| name | hex | role |
|---|---|---|
| paper | `#e9e8f0` | ground |
| blueprint | `#2b2bd6` | the drawing: walls, room names, structure text (7.1:1 on paper) |
| red pen | `#b82a10` | the one action colour: the route, Start, selected handles (5.1:1; white on it 6.2:1) |
| highlighter | `#fff06a` | rooms in the session, laid on with `mix-blend-mode: multiply` |
| graphite | `#1b1a22` | information and reading text: question prose, diagnosis, notes (14:1) |
| pencil | `#7d7a99` | untouched outlines and construction lines only, never text (3.4:1, enough for graphics) |

**Type.**
- Display: Space Grotesk 500/600 for room numbers, wing names and the title block.
- Body: Instrument Sans for reading text.
- Mono: JetBrains Mono for dimensions, counts and keycaps.
- Scale: 12 / 14 / 16 / 20 / 28 / 44 / 72.

**Signature element: the route.**
- Rooms you add get a highlighter sweep, animated left to right with a slightly uneven edge from an SVG mask.
- A red dashed route runs through them in session order, with a numbered stop for each question.
- Changing the ordering re-plans the route: the old path retracts and the new one draws in, with the stop numbers flying to their new rooms.
- During a session, a dot walks the route in the mini key plan.

**Progress on the drawing.**
- Each attempt is one hatch line in its room, drawn in.
- Line weight is mastery.
- Lines fade with `daysAgo`, so a room you haven't visited lately looks faded: decay you can see.
- An open slip is a revision cloud (scalloped outline) with a △ tag.
- Empty rooms (no questions yet) are drawn dashed, as "proposed". Tapping one says "no questions yet · N marks in the audit".

**Interactions.**
- Tap a room: add it to or remove it from the route.
- Tap a wing name: add the whole wing.
- **Selection window, as in CAD.** Drag on empty paper:
  - left to right gives a solid window that selects rooms entirely inside it;
  - right to left gives a dashed crossing window that selects every room it touches.
- Double-tap a room, or use its ⤢ handle: zoom in to see its fixtures (each entry's reaction drawing).
- Wheel or pinch zooms. The level switch (CM2031 = Level 1, CM2041 = Level 2) is two tiny key plans, top right.

**Title block** (bottom right on desktop; bottom sheet on phone): the session builder.
- Ordering: five options, each a drawn tick box with a 24 px mini route diagram of what it does:
  - zig-zag = interleaved;
  - wing by wing = by group;
  - falling line = weakest first;
  - clock = due;
  - scatter = shuffled.
- Length: a drafting scale bar you drag (5 / 10 / 20 / all stops).
- Readout: "4 rooms · 12 stops".
- Primary: a red-pen stamp, "Walk the route".

**Grouped navigator: the room schedule.**
- A drawing's schedule table that slides in from the left edge.
- Wings collapse; each room row has a tick box and a tiny hatched square showing its progress.
- Ticking a row highlights the room on the plan, and the reverse.

**Question view: the room sheet.**
- The plan zooms into the current room, then the sheet slides up over it, so you keep your place.
- The question is the largest type on the sheet.
- The title block carries the room number, the stop ("stop 3 of 12"), the keycaps and the mini plan with the walking dot.

**Results.**
- The sheet slides away and the plan frames the route.
- Each stop gets a ✓ or ✗ stamp in sequence, and the new hatch lines draw into their rooms.
- Primary: "Walk the misses".

**Wireframe, home (desktop)**
```
┌──────────────────────────────────────────────────────────────── ▢L2 ▣L1 ┐
│ ≡ schedule                                                               │
│  A σ ELECTROPHILES            B π ELECTROPHILES          C π NUCLEOPHILES  │
│  ┌──────────┬──────┐  ┌────────────┬────────┬────┐  ┌──────┬───────┬────┐ │
│  │A1 ////// │A2    │  │B1 ░░░░░░░░ │B2 ░░░░ │B3  │  │C1 // │C2     │C3  │ │
│  │ ///●─ ─ ─┼─ ─ ─ ┼─ ┼─ ─②░░░░░░ ─┼─③░░░░ │    │  │      │       │    │ │
│  ├─────┬────┴──┬───┘  ├┄┄┄┄┄┄┬─────┴────────┴────┘  └──────┴───────┴────┘ │
│  │A3   │A4 ┄┄┄ │      ┆B4    ┆   D ACID–BASE ┌┄┄┄┐   E OUTSIDE THE FOUR    │
│  └─────┴───────┘      └┄┄┄┄┄┄┘               ┆D1 ┆   ┌────┬────┬────┐      │
│                                               └┄┄┄┘   │E1  │E2  │E3 ⌒△│     │
│                                         ┌──────────── title block ───────┐ │
│                                         │ ROUTE  4 rooms · 12 stops      │ │
│                                         │ ☒〰 interleaved ☐▭ by wing ...  │ │
│                                         │ scale ├──┼──●──┼──┤ 12         │ │
│  sample data · 1:100                    │ [■ WALK THE ROUTE]             │ │
└─────────────────────────────────────────┴────────────────────────────────┘
```
**Wireframe, home (phone).** The plan fills the screen and pans and zooms. A collapsed title-block strip sits at the bottom ("4 rooms · 12 stops · Walk ▸"); drag it up for ordering and length. The schedule comes in from the left edge.

## Plan 2: "Index", the course as living type

**One-sentence concept.** The chunk hierarchy is set as one full-bleed typographic index whose type is the data:
- a category's width is its marks;
- a family's weight is its mastery, a hairline when untouched and black when mastered;
- bands stretch open and squeeze the others as you move through them.

**Palette (roles)**

| name | hex | role |
|---|---|---|
| bone | `#f1ede4` | ground |
| ink | `#111111` | type, rules, structure (16:1) |
| vermilion | `#b82a10` | the one action colour: Start, the queue's current marker, focus ring (5.3:1) |
| graphite | `#6b665c` | secondary text: arrows, counts (4.9:1) |
| inversion | ink ground with bone text | selected rows (selection is shown by inversion, not colour) |

**Type.**
- Display: Anybody, variable `wdth` 50–150 and `wght` 100–900, for category and family names.
- Body: Hanken Grotesk.
- Mono: JetBrains Mono for keycaps and counts.
- Scale: 12 / 15 / 18 / 24 / 36 / 60 / 112 (fluid with `clamp`).

**Signature element: living type.**
- Every family name is set at `wght = 100 + 800 × mastery`; an untouched family is a hairline.
- After an answer, the name animates to its new weight.
- On the results screen, every family in the session re-weights in sequence with its delta (+0.08) beside it.
- Category headers are set at `wdth` scaled to the category's marks, so the heaviest category is the widest word on the page.

**Flow grouping (kept from Electron flow).**
- Each category band has its electron-flow arrow drawn as one bold curved stroke, from a source word to a sink word, e.g. "π bond ⌒→ E⁺". It draws itself when the band opens.
- Each family row shows its own arrow text (`arrow`) in graphite.

**Interactions.**
- Tap a category word: the band stretches open (the others squeeze to single lines, after muda / Atelier Gassner) and shows its families.
- Tap a family row: it inverts with a left-to-right ink sweep, which adds it to the session.
- Tap the category word again while it is open: all its families are added.
- Arrow keys move through the rows; Space toggles.

**The ticket: a single line of large type at the bottom of the screen**, the session builder.
- It reads like a sentence: "Enolates and Nu → C=O · 14 questions · interleaved · Start".
- "14", "interleaved" and "Start" are the controls:
  - tapping "interleaved" opens a small rotating list (Fantastic Man wheel) of the five orderings;
  - "14" is a number you scrub by dragging left and right.
- Opening the ticket lifts a queue strip of the first questions above it. When the ordering changes, they move into the new order (FLIP).

**Progress.**
- The type weight, plus a strip of attempt ticks after each family (last 10: tall = right, short = wrong).
- A due marker, a small ring that empties as `daysAgo` grows.
- Empty families (no questions yet) are set as hairline outlines with "no questions yet · 44 marks" and cannot be inverted.

**Grouped navigator: the outline rail.**
- A narrow left rail of the category initials, each with a vertical bar filled to its mastery.
- It follows your scroll, and tapping it jumps there. On phone it is a top strip.

**Question view.**
- The first selected row grows to fill the screen, and the question is set in large type.
- A thin queue line at the top shows the session as segments, one per question, coloured by family.
- Keycaps sit at the bottom right.
- Feedback rises as an ink block (inverted); the slip diagnosis is set in it.

**Results.** The page returns to the index, scrolled to the session's families, and they re-weight in turn. Primary: "Again, misses only".

**Wireframe, home (desktop)**
```
┌──────────────────────────────────────────────────────────────────────────┐
│ A │ CM2031  CM2041                                          sample data │
│ π │ ACID–BASE                                                 44 marks   │
│ π │ π  NUCLEOPHILES   π bond ⌒→ E⁺                            43 marks   │
│ σ │    E⁺ → π           C=C, C≡C → E⁺           ▮▮▯▮▮  ◔   6 q          │
│ O │    E⁺ → arene        arene π → E⁺            ▮▯     ○   6 q          │
│   │ ███ ENOLATES ███████ enolate → E⁺ ██████████ ▮▮▮▯ ███ 6 q ████████   │
│   │    Epoxidation       C=C → O        no questions yet · 4 marks       │
│   │ π ELECTROPHILES …                                                    │
│   │ σ ELECTROPHILES …                                                    │
│   │ OUTSIDE THE FOUR …                                                   │
├───┴──────────────────────────────────────────────────────────────────────┤
│  Enolates and Nu → C=O · 14 questions · interleaved ·  START ▶           │
└──────────────────────────────────────────────────────────────────────────┘
```

## Review: what I changed because it would come out generic
- **Plan 1, title block.** As drafted, it was a form panel: segmented control, slider, button. That is a settings card wearing a costume.
  - The orderings are now drawn tick boxes, each with its own route diagram. Length is a drafting scale bar. Start is a stamp.
- **Plan 1, section rule** (from round 1). Dropped: two direct-manipulation tools on one screen is clutter. The CAD selection window replaces it because it does a job, building the session.
- **Plan 2, progress.** The first draft had a progress bar per row: the most generic dashboard element there is.
  - Mastery is now carried by the type weight itself. The tick strip stays only because it shows right versus wrong history, which weight can't.
- **Plan 2, session bar.** The first draft was a bottom bar with dropdowns, which reads as a cookie banner.
  - It is now one sentence of large type whose words are the controls.
- **Both, removed:** the eyebrow labels round 1 kept producing (": electron flow", "SOURCES ↓"), italic subtitles under titles, and side index cards.
- **Both, motion.** The other AI's prompt said "one orchestrated entrance plus state-change transitions only". The user asked for more dynamic motion, so motion is used more, but every movement still shows a change of state or of data: selecting, reordering, progress, keeping your place. Nothing moves for decoration.
