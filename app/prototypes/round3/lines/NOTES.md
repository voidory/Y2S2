# Lines: notes

Round 3, "Lines" lane. Built file: `app/prototypes/round3/lines.html` (from `lines/index.html` with
`python3 tools/inline_html.py`). Data: `round2/data.js` (unchanged). Research: `RESEARCH.md`.

## What the map is

A transit schematic of the module. **Each mechanism category is a line; each family is a station.** In CM2031 that
makes five lines (A acid–base, B π nucleophiles, C π electrophiles, D σ electrophiles, E outside the four) and 25
stations. An entry that DATA files under one category but whose `accept` also names another becomes an
**interchange**: a ring on the other line, joined to its home station by a vertical connector. There are four:
NaBH₄ · LiAlH₄ (C1 → E), haloform (B3 → C), diazotisation and Balz–Schiemann (E5 → C and D). Diazonium salts is the
one station on three lines. Nothing is drawn between stations except the line itself, so there is no web of edges.

- **Station order = course-code order.** Stations run left to right (CM2041: top to bottom) in DATA's family order
  (CM2041: chunk order), so a station's code is its position, as in Index. The legend says "stations in course-code
  order". The order is a listing, not a chemical sequence; nothing on the map claims you travel B1 → B6.
- **Moved stations: none.** The layout was built around the code order, so no station had to leave it. `tags.js`
  has an empty `MOVED` list for this; `make_layout.mjs` refuses any layout whose order differs from DATA except for
  stations listed there (with a reason).
- **Layout (revision round).** Four straight horizontal lines stacked D / E / C / B, with A as a one-station stub at
  the top left. E runs the full width; D sits to the right above it and B, C to the right below, so each line name
  sits at its line's left end. The rings line up vertically with their home stations (C1 over E, B3 under C, E5 over
  C and under D), so every connector is a short vertical. No bends at all.
- `make_layout.mjs` writes `layout.js` once (positions are frozen) and refuses a layout if a segment is not
  octilinear, capsules overlap or sit on a bend, the station order differs from DATA (less `MOVED`), a unit is
  unplaced, or the rings differ from the `accept` pairs in DATA.
- `tags.js` adds no chemistry, no order and no interchanges. It holds only the legend note and the empty `MOVED`.

**Size and labels (revision round).** The geometry scales with the window; the labels do not. Station names are
15 px, codes 11 px mono, line names `--t5` (24–36 px, as before), capped at 36 px × scale so they shrink only when the
map is small. The scale comes from the window, not from the dock, so the map does not jump when the ticket changes
height: scale = min(width fit, height fit after a 196 px dock reserve and a 44 px legend row, 1.6). The network is
top-aligned and fills the map area (1100 × 510 units: about 1300 × 600 px at 1440 × 900).

- **Network or strips.** The network shows when the window is at least 984 px wide and the scale is at least 0.78;
  otherwise the strips. In practice: the network at 1000 × 700, 1280 × 800, 1366 × 768, 1280 × 700, 1366 × 700 and
  up; strips below about 984 px wide or below about 694 px tall.
- **Collisions are checked by code.** `collide.cjs` renders the built file at nine window sizes (1000 × 700 to
  1920 × 1080, plus four short laptop windows), puts every name in its widest state (weight 900), then checks every
  label box against every other, against sampled points of every line and connector, against capsules and rings,
  and against the map edge. A second pass adds a "−0.10" results delta to every station. Result: no collisions at
  any size, in either pass, for both modules (`shots/collide.txt`). It found and drove about ten fixes, including one
  the eye missed: at 1280 × 700 the line names (sized by window width) touched while the map was at 0.79; hence the cap.
- **No stop numbers on the network labels.** With fixed-size labels a row of stop numbers under each name collided
  vertically. They are on the journey strip (and beside each row in the phone strips) instead. On the results
  screen the delta takes the place of the station code.

**Interactions.** Tap a station for that family. Tap a line's name or its letter bullet for the whole line,
interchanges included (tap again to drop it). Drag along a line to take a stretch: the pointer is projected onto the
line, a wide translucent band in the line's ink previews the span, and dashed outlines mark the stations it will take.
Releasing toggles them. Hover or focus writes a one-line readout in the header (code, name, pattern, questions, marks,
mastery). Arrow keys walk the stations.

**Session as a journey.** The dock's queue becomes a journey strip of stop capsules in each line's ink, with ✓/✗ after answering. On the results
screen the visited stations refill on the map one after another in journey order: the capsule's fill slides to its new
mastery, the outline pulses, the name's weight changes, the delta prints beside the label, and the line names and rail
bullets re-weight.

**Phone and narrow or short windows (strip mode).** Below 984 px wide or scale 0.78 (see above), the network becomes a small key map plus **one straightened strip
per line**, stacked: the same stations in the same order, the rings as side stubs, and the track column as the drag
zone. The selected rows show their stop numbers. The "Lines" drawer (the navigator) is the same strips, collapsible, sharing the selection.

**CM2041 (degraded form).** Three straight vertical lines (T thermodynamics, K kinetics, S surfaces), stations = chunks
in course order, no interchanges (the legend says why: no chunk is filed under two areas). Only T1 and T4 have items,
so most stations are dashed. The same gestures and the same journey and results flow apply. It is honest but sparse.

## Visual variables

| Variable | Encodes |
|---|---|
| Line ink (5 muted inks, kept) | Which line, and nothing else. Never state, never action. Wherever ink carries the line in text (rail bullets, strip headers, journey-strip codes), the letter is printed too. |
| Letter bullet (A–E, T/K/S) | Which line, without colour. Also the "take the whole line" button. |
| Station code (B6, C1 …) | The station's fixed address: line letter + position. |
| Capsule length (12 + 0.5 × marks) | Audited marks for the family. |
| Capsule fill in the line's ink | Mastery (0–1). |
| Station name weight (300 → 900) | Mastery, the same value as the fill, so it reads without colour. |
| Dashed grey capsule, grey condensed name | No questions yet. |
| Line name width (font-stretch) and weight | The line's marks (relative to the largest) and its mastery. |
| Ring + double connector | An interchange: an entry filed elsewhere that also counts on this line. |
| Black sleeve on the capsule + inverted label | Selected. |
| Stop numbers beside a strip row (phone) | Where this station falls in the coming session. |
| Journey strip capsules | The session's stops, in order, in their line's ink. |
| Vermilion #b82a10 | Action only: Start/Next, focus, the current-question marker. |

**Stroke pattern as the alternative.** I weighed dashes and dots for line identity instead of colour. I rejected
them because dashes already mean "no questions yet", patterns break up at the phone strip's 6 px track, and patterns
fight the mastery fill inside the capsules. The non-colour channel is the letter instead: bullet, station codes, and
the line name at every station's first mention.

**Ink checks** (`contrast.cjs`, output in `shots/contrast.txt`). Each ink is ≥ 5.38:1 on bone, and bone letters on
each ink are the same ratio. Under simulated deuteranopia, protanopia and tritanopia (Machado 2009) the lines stay
≥ 13 ΔE76 apart. Rendered type: every case, including empty station names at drawn size, is ≥ 4.5:1 at the stroke
core.

## Deviations from Index

- Index's band list is replaced by the map (wide windows) or the strips (phone). The motion language, palette, type,
  ticket sentence, question view and results flow are Index's, with these changes:
  - the queue becomes the journey strip (stop capsules in line ink, ↔ marks interchange questions);
  - the rail becomes line bullets with a mastery bar, plus a "Lines" toggle that opens the straightened-lines drawer
    (this replaces Index's outline);
  - the ordering "by group" is renamed "by line";
  - the pattern-question feedback names the station ("sits at C1 Nu → C=O, on line C …");
  - the results animation stagger is 520 ms per station and runs on the map instead of in a band;
  - Esc from the question view says "map".
- Interchange entries are queued with their home family (tagged so the stop shows ↔), and their answers move the home
  family's mastery. A ring has no mastery of its own.
- Labels are a fixed px size and the geometry scales; collisions are checked by `collide.cjs` (above). The mode
  switch (network ↔ strips) is by width and scale together.
- Fixed in this copy: the ordering wheel's 3D drum let the front word's box swallow clicks on its neighbours, so
  clicking "by line" chose "interleaved". The click is now hit-tested against the drawn rows. The same handler is
  unchanged in `round2/index/proto.js` and the other round-3 lanes.
- `demo.webm` captions and the pointer ring are injected by `video.cjs`. The app is given the frame above the
  44 px caption bar.

## Known weaknesses

- **Real laptop windows are shorter than the screen.** The network needs a window about 694 px tall. A 1366 × 768
  screen gives a browser window of roughly 1366 × 640–670 once tabs, address bar and taskbar are taken, and that gets
  the strips. A 1280 × 800 MacBook gives about 1280 × 700: the network, just. Full screen (F11) or browser zoom at 90%
  brings the network back. I tested forcing the network at 1366 × 660 (scale 0.71): 12 label collisions, so the
  threshold stays; going lower would need a flatter layout or smaller station names. Most of the gap is the 196 px
  dock reserve: it is the dock at its tallest (two-line ticket plus warning), kept fixed so the map does not jump.
- **Cramped at the floor.** At scale 0.79 (1000 × 700, 1280 × 700) nothing collides, but the wrapped names under
  short capsules sit close together and the map reads busier than at 1440 × 900.
- **Hand-tuned layout.** `make_layout.mjs` checks the geometry but places lines by hand-set coordinates. A new family
  or a new `accept` pair needs a person to move things, then a re-run of `make_layout.mjs` and `collide.cjs`.
- **Empty space.** At large windows the dock reserve leaves a band under the legend when the ticket is short. The
  CM2041 map is mostly dashed stations.
- **Drag on short lines.** Line A has one station, so dragging there means nothing. On the phone the drag works only
  in the track column (on purpose, so the page still scrolls).
- **Vermilion against the inks under CVD.** Under protanopia and deuteranopia the nearest ink (olive or ochre) is
  only about 8.5 ΔE76 from vermilion, at the same lightness. Vermilion is never drawn on a line, so I left the inks as
  they are; the check prints this as a note, not a pass.
- **The results replay only moves stations you visited.** With a one-family session, one station changes on the map,
  so the journey reads better in the strip than on the map.
- **Interchange mastery.** It is folded into the home family. A ring shows no fill of its own, so you cannot see
  whether you know haloform as π-electrophile chemistry.

## Checks run (on the built file, every non-file request aborted)

- `shoot.cjs`: 18 shots each at 1440 × 900 (`d-`) and 390 × 844 (`p-`), covering:
  - home for each module;
  - one station; a whole line; the drag preview and the selected stretch;
  - the ordering wheel; the navigator;
  - predict and pattern questions before and after answering; a CM2041 slip number (24.9) and a right answer;
  - results mid-animation and settled, for both modules.

  Results: 0 px overflow in every shot, no console errors, 0 external requests, all fonts loaded.
- `contrast.cjs`: all colour roles, inks and rendered cases pass; the two CVD notes are described above.
- `collide.cjs`: no label collisions at 1000 × 700, 1280 × 800, 1366 × 768, 1440 × 900, 1920 × 1080, 1280 × 700,
  1366 × 700, 1440 × 760 and 1536 × 730, both modules, with and without results deltas (`shots/collide.txt`).
- `video.cjs` → `demo.webm`, 45 s at 1440 × 900, no errors. It shows:
  - the entrance and hover (a station, then an interchange);
  - one station, a whole line, and a drag along line D;
  - changing the ordering to "by line", then Start;
  - three predict questions, the second self-marked wrong;
  - the results refilling on the map;
  - then about 7 s of the phone strips (the same file in a 390 × 844 frame): jump to line B and tap its name for the
    whole line, then jump to line E and drag along its track from E1 to E3 for a stretch.
- Also looked at by eye: 1280 × 700 (network at 0.79, tight but clear).
