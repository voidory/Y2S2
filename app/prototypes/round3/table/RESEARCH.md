# Table: research

Lane: a matrix or periodic table, where position on two axes means something chemical.

## Precedents

### Information design
- **Mendeleev's tables**
  - Sources: [Springer review](https://link.springer.com/article/10.1007/s40828-019-0092-5), [RSC Education feature](https://edu.rsc.org/feature/the-periodic-tables-of-mendeleev/2020258.article), [RSC periodic table "about" page](https://periodic-table.rsc.org/about).
  - Mendeleev left gaps (eka-boron, eka-aluminium, eka-silicon). Gallium, found in 1875, filled one, so the gaps were a claim about chemistry.
  - His early tables ran the groups as rows; later tables turned them into columns. The axes carry the meaning, not the orientation.
  - *I take:* empty cells are information. A cell with nothing in this course should be visible as empty, not closed up.
- **Ptable** ([ptable.com](https://ptable.com/?lang=en#Properties), live; screenshot taken)
  - The lanthanoids and actinoids sit in a detached block below the table. A "57–71" placeholder marks where they belong.
  - Hovering an element fills an inspector panel.
  - *I take:* families with no single coordinate get an honest detached row (the f-block precedent), and the corner of the table becomes a read-out.
- **Bertin's reorderable matrix**
  - Sources: *Semiology of Graphics*, 1967 (English edition, Esri Press 2010); [Bertifier (Perin, Dragicevic & Fekete, VIS 2014)](https://openaccess.city.ac.uk/16706/1/2014_VIS_bertifier.pdf); [HAL record](https://hal-universite-paris-saclay.archives-ouvertes.fr/LISN/hal-01786606).
  - The cells of a table are encoded visually: no boxes, only ruled lines and marks of varying weight. Rows and columns can be reordered to show structure, and marginal rows and columns summarise them.
  - I could not open the aviz.fr diyMatrix page (HTTP 503).
  - *I take:*
    - an open, ruled grid;
    - type weight as the cell encoding;
    - row and column heads weighted by what is in them (marginal summaries);
    - in the navigator, reordering applied to the list: group by category, by source or by sink.
- **Adjacency matrix** ([Bostock, *Les Misérables* co-occurrence](https://bost.ocks.org/mike/miserables/), live; screenshot taken)
  - Hovering highlights the row and column. Reordering exposes clusters.
  - *I take:* the hover crosshair, and the spreadsheet-like rectangular range as the selection gesture.
- **Mosaic displays** ([Friendly 1994](https://datavis.ca/papers/asa92.html); [history](https://www.datavis.ca/papers/moshist.pdf))
  - Tile area equals frequency.
  - *Rejected:* sizing cells by marks turns the table back into the space-filling boxes ("rooms") the user turned down. Marks go into type size inside a fixed grid instead.

### Chemistry education
- **Flynn & Ogilvie 2015**
  - Source: *J. Chem. Educ.* 92, 803, [doi:10.1021/ed500284d](https://doi.org/10.1021/ed500284d); on branch `Updates-and-Instructions`.
  - "All of the reactions taught over two courses can be grouped into four categories: acid−base, π electrophiles, π nucleophiles, and σ electrophiles."
  - "Oxidation reactions are taught with E2 because the electron flow patterns of key steps are identical."
  - *I take:* the categories are themselves defined by where the electrons come from and where they go. So a source × sink grid reproduces them as bands:
    - acid–base and σ electrophiles are sink columns;
    - π electrophiles are four sink columns;
    - π nucleophiles are three source rows.
- **Galloway, Leung & Flynn 2019**
  - Source: *Chem. Educ. Res. Pract.* 20, 30; on branch `Updates-and-Instructions`.
  - In a card sort, students grouped reactions at four levels: identical structural features, properties, reaction type, mechanism type. Many students did not reach the mechanistic level without explicit work on the patterns.
  - *I take:* position should force the mechanistic reading. A reaction's place is its electron flow, not its functional group.
- **Nelson 2000, Nu/E Reaction Guide**
  - Source: [Proc. Okla. Acad. Sci. 80, 71](https://ojs.library.okstate.edu/osu/index.php/OAS/article/view/5688/5312).
  - Two card sheets, nucleophiles against electrophiles, explicitly modelled on the periodic table. The group that used it outside class scored 20% higher.
  - "just as in the original development of the periodic table, with the 'holes' predicting undiscovered elements, users of this guide quickly identified potential reactions that had not been revealed to them."
  - *I take:* this is the closest precedent for nucleophile × electrophile as the two axes, with some evidence that the alignment helps.
- **Master Organic Chemistry carbonyl summary sheet** ([link](https://www.masterorganicchemistry.com/?p=281))
  - Nucleophiles on one axis, electrophiles on the other: "11 classes of nucleophiles and 10 classes of electrophiles, for a total of 110 different combinations." Each cell is a sequence of a few core reactions.
  - *I take:* the same axes work at poster scale. With 7 sinks and 6 sources this course fits on one screen.

## Choice

**A source × sink table.**
- Rows are where the electron pair comes from:
  - lone pair;
  - carbon nucleophile;
  - hydride;
  - alkene/alkyne;
  - arene;
  - enol/enolate.
- Columns are what takes it: H⁺, C–LG, E⁺, C=O, C=O + LG, C=C–C=O at the β-carbon, Ar–LG.
- Each family is written in its cell. A family that covers several cells is drawn across them as a merged cell with a dimension bracket.
- "Outside the four" is a detached row below, f-block style.

How it fits the brief's three tests:
- **Course structure.**
  - The four categories reappear without being imposed: they are bands of columns or rows, marked by brackets.
  - Families that straddle cells show why:
    - elimination spans H⁺ and C–LG;
    - enolates span C–LG and E⁺;
    - conjugate addition runs down the β-carbon column from three different sources.
  - CM2041 has no electron flow, so it degrades to area × question type (recall → transfer) and says so in the corner.
- **Memorisation.**
  - Position *is* the mechanism, so recalling where something sits is recalling its electron flow.
  - The 19 occupied cells out of 42 make a shape worth learning. The gaps are visible, as in Mendeleev's and Nelson's tables.
- **Session building.** The axes are the selection units:
  - tap a row head for everything with that source;
  - tap a column head for everything into that sink;
  - tap a bracket for a category;
  - drag a rectangle for any block of sources × sinks;
  - tap a label for one family.
  - The ticket sentence phrases the selection in the table's own terms ("every enol and enolate reaction and everything into C=O").
