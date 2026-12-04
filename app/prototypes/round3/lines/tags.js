/* Lines: extra tags for the transit-map structure.
   CLAUDE'S PROVISIONAL FILING, kept as small as possible.
   - Station order: NOT tagged. Stations run along each line in DATA's family order (CM2031) or chunk order (CM2041),
     so a station's code (B3, C1, T4 …) is its position, as in Index. The order is the course listing, not a chemical
     sequence: travelling B1 → B6 means nothing.
   - MOVED lists any station the layout had to put out of code order, with the reason. It is empty: no station moved.
     make_layout.mjs refuses a layout whose order differs from DATA except for the stations listed here.
   - Interchanges are NOT tagged either: they are read at run time from DATA (an entry whose `accept` names a second
     category becomes a ring on that category's line). layout.js only says where each ring sits.
   No reactions, reagents or numbers are added. */
window.TAGS = {
  note: "Stations in course-code order (DATA's order). Interchanges come from DATA's `accept`. Line inks and layout are Claude's.",
  MOVED: { cm2031: {}, cm2041: {} },
};
