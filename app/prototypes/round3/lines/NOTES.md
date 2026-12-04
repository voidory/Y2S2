# Lines: notes

Round 3, "Lines" lane. Built file: `app/prototypes/round3/lines.html` (from `lines/index.html` with
`python3 tools/inline_html.py`). Data: `round2/data.js` (unchanged). Research: `RESEARCH.md`.

## What the map is

A transit schematic of the module. **Each mechanism category is a line; each family is a station.** In CM2031 that
makes five lines (A acid–base, B π nucleophiles, C π electrophiles, D σ electrophiles, E outside the four) and 25
stations. An entry that DATA files under one category but whose `accept` also names another becomes an
**interchange**: a ring on the other line, joined to its home station. There are four: NaBH₄ · LiAlH₄ (C1 → E),
haloform (B6 → C), diazotisation and Balz–Schiemann (E8 → C and D). Diazonium salts is the one station on three
lines. Nothing is drawn between stations except the line itself, so there is no web of edges.

- Layout: lines E and C run as a horizontal corridor; B climbs diagonally from the bottom left into C's haloform ring;
  D drops at the right into Diazonium salts; A is a one-station stub. Every segment is 0/45/90°, each line has at most
  one bend, and stations never sit on a bend.
- `make_layout.mjs` writes `layout.js` once (positions are frozen) and refuses a layout if a segment is not octilinear,
  capsules overlap or sit on a bend, the station order differs from `tags.js`, a unit is unplaced, or the rings differ
  from the `accept` pairs in DATA.
- `tags.js` holds Claude's **provisional** station order along each line, with the reason for each. It adds no
  chemistry and no interchanges.

**Interactions.** Tap a station for that family. Tap a line's name or its letter bullet for the whole line,
interchanges included (tap again to drop it). Drag along a line to take a stretch: the pointer is projected onto the
line, a wide translucent band in the line's ink previews the span, and dashed outlines mark the stations it will take.
Releasing toggles them. Hover or focus writes a one-line readout in the header (code, name, pattern, questions, marks,
mastery). Arrow keys walk the stations.

**Session as a journey.** The selected stations show their stop numbers (question indices) beside their labels. The
dock's queue becomes a journey strip of stop capsules in each line's ink, with ✓/✗ after answering. On the results
screen the visited stations refill on the map one after another in journey order: the capsule's fill slides to its new
mastery, the outline pulses, the name's weight changes, the delta prints beside the label, and the line names and rail
bullets re-weight.

**Phone and narrow or short windows (strip mode).** Below the scale at which labels stay legible (estimated network
scale under 0.8, about 1440 × 860 with the dock), the network becomes a small key map plus **one straightened strip
per line**, stacked: the same stations in the same order, the rings as side stubs, and the track column as the drag
zone. The "Lines" drawer (the navigator) is the same strips, collapsible, sharing the selection.

**CM2041 (degraded form).** Three straight vertical lines (T thermodynamics, K kinetics, S surfaces), stations = chunks
in course order, no interchanges (the legend says why: no chunk is filed under two areas). Only T1 and T4 have items,
so most stations are dashed. The same gestures and the same journey and results flow apply. It is honest but sparse.

## Visual variables

| Variable | Encodes |
|---|---|
| Line ink (5 muted inks) | Which line, and nothing else. Never state, never action. |
| Letter bullet (A–E, T/K/S) | Which line, without colour. Also the "take the whole line" button. |
| Station code (B6, C1 …) | The station's fixed address: line letter + position. |
| Capsule length (12 + 0.5 × marks) | Audited marks for the family. |
| Capsule fill in the line's ink | Mastery (0–1). |
| Station name weight (300 → 900) | Mastery, the same value as the fill, so it reads without colour. |
| Dashed grey capsule, grey condensed name | No questions yet. |
| Line name width (font-stretch) and weight | The line's marks (relative to the largest) and its mastery. |
| Ring + double connector | An interchange: an entry filed elsewhere that also counts on this line. |
| Black sleeve on the capsule + inverted label | Selected. |
| Stop numbers beside a label | Where this station falls in the coming session. |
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
- Labels scale with the network about their anchor point, so the frozen layout cannot collide at any size. The
  mode switch (network ↔ strips) is therefore by estimated scale, not by width alone.
- Fixed in this copy: the ordering wheel's 3D drum let the front word's box swallow clicks on its neighbours, so
  clicking "by line" chose "interleaved". The click is now hit-tested against the drawn rows. The same handler is
  unchanged in `round2/index/proto.js` and the other round-3 lanes.
- `demo.webm` captions and the pointer ring are injected by `video.cjs`. The app is given the frame above the
  44 px caption bar.

## Known weaknesses

- **The station order is Claude's.** Its value as a mnemonic sequence rests on `tags.js`, which no course source
  backs. If the order is wrong, the map teaches a wrong sequence.
- **Hand-tuned layout.** `make_layout.mjs` checks the geometry but places lines by hand-set coordinates. A new family
  or a new `accept` pair needs a person to move things, then a re-run of the checks. Label collisions are checked by
  eye, not by code.
- **Size floor.** The network needs about 1440 × 860; at 1280 × 800 or 1366 × 768 you get the strips. Inside the
  network, a wrapped ticket or the one-line warning shrinks the map a little (to about 0.85 at 1440 × 900).
- **Empty space.** The top band between A and D is mostly empty, and the CM2041 map is mostly dashed stations.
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
- `video.cjs` → `demo.webm`, 43 s at 1440 × 900, no errors. It shows:
  - the entrance and hover (a station, then an interchange);
  - one station, a whole line, and a drag along line D;
  - changing the ordering to "by line", then Start;
  - three predict questions, the second self-marked wrong;
  - the results refilling on the map.

  No phone clip.
- Also looked at: 1024 × 700 (labels collided before scaling them with the network: fixed), 1180 × 740 and
  1280 × 800 (now strips), 1536 × 864 and 1920 × 1080 (network).
