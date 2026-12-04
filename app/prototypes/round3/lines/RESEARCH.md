# Lines: research

What each precedent gives this design, and what it rules out. Search results were read at abstract or summary level
unless a page is marked "read"; nothing below goes beyond what those pages say.

## Transit schematics

- **Beck's Underground diagram (1933).** Lines run only horizontally, vertically or at 45°; stations are evenly spaced
  ticks; geography is dropped because riders need the order of stops and where to change, not distances
  ([Tube map, Wikipedia, read](https://en.wikipedia.org/wiki/Tube_map); [TfL: Harry Beck's Tube map](https://tfl.gov.uk/corporate/about-tfl/culture-and-heritage/art-and-design/harry-becks-tube-map)).
  Beck marked interchanges with diamonds, later circles; the joined rings of today's map came later.
  *Gives:* octilinear segments, even station spacing, ticks for stops, rings for changes, and the licence to discard
  "where things are" for "what follows what".
- **Nöllenburg & Wolff, metro-map layout by mixed-integer programming** ([IEEE TVCG manuscript](https://i11www.iti.kit.edu/extra/publications/nw-dlhqm-10.pdf);
  [Wu, Niedermann, Takahashi, Roberts & Nöllenburg 2020 survey](https://www.ac.tuwien.ac.at/files/pub/metromapsurvey-2020.pdf)).
  Hard constraints: octilinearity, preserved topology; soft: few bends, balanced spacing; labels must not cross lines.
  *Gives:* the checks `make_layout.mjs` runs on the frozen layout (segments octilinear, capsules never on a bend, no
  capsule overlaps, order kept). Labels must not cross lines is checked by code too, in the browser: `collide.cjs`
  measures every label box against the others and against the drawn lines at nine window sizes.
- **Roberts on octilinearity** ([Roberts et al., IJHCS 2013](https://openresearch.lsbu.ac.uk/download/ea4a7320b1c525cbe421b447da9b1cd37904d8951bd92d1a5ee36393fd8a5aca/862003/Roberts_etal_IJHCS_2013.pdf)):
  a curvilinear Paris map gave faster journey planning than the official octilinear one, and preference did not track
  performance. *Gives:* a warning. Octilinear is not automatically more usable; what helps is few bends and simple
  line shapes. So each line here has at most one bend.
- **Cerovic's INAT maps** ([Boing Boing summary](https://boingboing.net/2014/04/15/universal-subway-map-design-ru.html); inat.fr itself would not open):
  one symbol set for every city, lines at 0/45/90°, most lines with no more than five bends, dense centres enlarged.
  *Gives:* the enlarged "centre" (the E/C corridor where three lines meet) and one symbol set across both modules.
- **Vignelli's New York diagram (1972)** ([NY Transit Museum](https://nytransitmuseum.org/vignelli)): admired by
  designers, dropped after riders objected to its abstraction. *Gives:* the limit of the metaphor. A schematic works
  when readers want a sequence; this one only makes sense if a line's order means something (see the choice below).

## Networks and reaction maps

- **Lima, *Visual Complexity* (2011)** ([Wikipedia](https://en.wikipedia.org/wiki/Manuel_Lima)) and the "hairball"
  criticism of force-directed graphs. *Gives:* the reason not to draw every reagent-to-product edge.
- **Arc diagrams** (Wattenberg 2002; [Arc diagram, Wikipedia](https://en.wikipedia.org/wiki/Arc_diagram)): nodes on one
  line, links as arcs; crossings are unavoidable and minimising them is NP-hard. *Gives:* the phone fallback idea
  of one straight line per category, without arcs: the rings carry the only cross-links.
- **Functional-group road maps** ([Compound Interest, read](https://www.compoundchem.com/2014/02/17/organic-chemistry-reaction-map/);
  [Iverson road maps](https://iverson.cm.utexas.edu/courses/310M/MainPagesSp06/Roadmaps.html);
  Murov, *J. Chem. Educ.* 2007, 84, 1224, doi:10.1021/ed084p1224, not opened). Groups are places and reactions are
  roads; Compound Interest says its layout "took considerable rearranging" and is not comprehensive. *Gives:* reading (b), and why I did not pick it.
- **Flynn & Ogilvie 2015** (*J. Chem. Educ.* 92, 803) and **Galloway, Leung & Flynn 2019** (*Chem. Educ. Res. Pract.* 20, 30),
  both on the `Updates-and-Instructions` branch. The curriculum groups reactions by pattern of electron flow
  (acid–base, π electrophiles, π nucleophiles, σ electrophiles), not by functional group. In the card sort, a reaction
  students filed under many categories showed up as the node with the highest betweenness centrality, a bridge
  between communities. *Gives:* the case for lines = patterns, and for drawing cross-filed entries as interchanges.

## The choice: reading (a), lines = categories

- **Course structure.** The module's categories are the four patterns plus "outside the four", and DATA files every
  entry under one of them. Lines = categories is the course's own structure. Reading (b) (functional groups as
  stations) would need new tags for every reagent, which would be Claude's chemistry, not the course's, and it
  draws a road map of many edges: the hairball Lima warns about.
- **Interchanges are data, not drawing.** An entry whose `accept` names a second category is a ring on that line,
  joined to its home station. There are four (NaBH₄/LiAlH₄, haloform, diazotisation, Balz–Schiemann), so the map has
  four transfers, not a web. Diazonium salts touches three lines. That is the same bridge effect Galloway et al.
  measured, and it is shown here, not computed.
- **Memorisation.** Each family has one fixed place (letter + position: B3, C1). Stations run in course-code order
  (DATA's order), so the code is the position. The order is a listing, not a chemical sequence, and the legend says
  so ("stations in course-code order"): a line does not claim you travel B1 → B6. (Revision round: the first build
  used Claude's own order, which a line implies is a sequence; dropped.) Positions are computed once and frozen, so
  the picture stays the same between sessions.
- **Session building.** A transit map's verbs fit: a stop (one family), a whole line (one category), a stretch
  (drag along a line). The session is drawn as a journey: a strip of numbered stop capsules under the map.
