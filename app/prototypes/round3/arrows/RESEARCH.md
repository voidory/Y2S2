# Arrows — research

What each precedent gives this map. Only pages I opened are cited; those I could not open are listed at the end.
Screenshots of three live sites are in `shots/research/`.

## Flow graphics

- **Sankey diagram** (Wikipedia, https://en.wikipedia.org/wiki/Sankey_diagram; live builder SankeyMATIC, https://sankeymatic.com/build/, shot `sankeymatic.png`).
  - Band width is proportional to the quantity that flows. Here that quantity is audited marks.
  - Flows split and merge at nodes. A source feeds several families, and several families drain into one sink.
  - SankeyMATIC shows the convention I kept: node labels set as plain words beside thin node bars, with no boxes.
- **Minard's 1869 Russian campaign map** (https://en.wikipedia.org/wiki/Charles_Joseph_Minard, shot `minard-wiki.png`).
  - The band is drawn at a fixed scale (1 mm per 10,000 men), so width can be read and not merely ranked. I froze one scale, k px per mark, for each module and screen size.
  - A second quantity rides on the same band (Minard used colour for the direction of travel). Here the second quantity is mastery: graphite ink filled along the ribbon from the source end.
  - Tufte's line that it "may well be the best statistical graphic ever drawn" is quoted on that page.
- **Hive plots** (Krzywinski et al., *Briefings in Bioinformatics* 13(5), 2012, https://academic.oup.com/bib/article/13/5/627/412507; project page https://mk.bcgsc.ca/linnet).
  - Nodes are placed "on radially oriented linear axes according to a well-defined coordinate system", so "for a given set of rules, the same structures always have the same layout". The paper argues that force layouts give "hairballs".
  - Edges are Bézier curves, and an axis "may be divided into segments".
  - This is the rule behind the frozen positions. There are three straight, parallel axes: source, family and sink. The family axis is in course order and segmented by category. Each source or sink sits at the marks-weighted centre of the rows it serves, moved only as far as needed to clear its neighbours.
  - Nothing moves when the user selects or answers, so position can be memorised.
- **Arc diagrams** (https://en.wikipedia.org/wiki/Arc_diagram; Chris Harrison's Bible cross-reference graphic, https://www.chrisharrison.net/index.php/Visualizations/BibleViz, shot `harrison-bibleviz.png`).
  - The order of the vertices decides how many arcs cross.
  - Wikipedia cites Heer et al.: arc diagrams "may not convey the overall structure" as well as a 2-D layout. Harrison's 63,779 unlabelled arcs show the failure: it is beautiful, but you cannot read it.
  - Lesson taken: keep the course order on the middle axis (it is the order the student revises in), and spend the freedom on the outer axes to cut crossings. Label every node in words.

## Arrow pushing

- **Flynn & Ogilvie 2015**, "Mechanisms before Reactions", *J. Chem. Educ.* 92, 803 (DOI 10.1021/ed500284d), on the `Updates-and-Instructions` branch.
  - "When drawing curved arrows, the arrows must start from electrons and point to an atom or bond."
  - "All of the reactions taught over two courses can be grouped into four categories: acid−base, π electrophiles, π nucleophiles, and σ electrophiles."
  - "In all of the reactions in Figure 2, the pattern of electron movement is the same in the key step."
  - The paper colour-codes "nucleophile in blue, electrophile in green, curved arrows in red". I did not: vermilion is reserved for action. Sides of the page carry the roles instead.
  - This gives the map its two outer axes (electron-rich source → electron-poor sink), its four bundles, and an honest fifth block. Some course families have no single source-to-sink pair, so they sit off the map with their own arrow text.
- **Galloway, Leung & Flynn 2019**, "Patterns of reactions: a card sort task…", *Chem. Educ. Res. Pract.* 20, 30 (DOI 10.1039/c8rp00120k).
  - Students sorted reactions at four levels: identical structural features, properties of structure, type of reaction, type of mechanism. The expert level is the last.
  - Their example student "identified similar electron sources and sinks in each of the three reactions".
  - The implications include showing the underlying pattern, contrasting cases, and asking "Where are areas of high and low electron density?"
  - So selecting by source or by sink is a study act, not just a filter: "everything into C=O" is a contrast set. The pattern question in the drill is the same sort task.
- **Iverson, UT Austin, Mechanism Basics** (https://iverson.cm.utexas.edu/courses/310N/Mechanism%20Sheets/MechanismBasics.html): "Arrows always start at an electron source and end at an electron sink." This is the same rule in a second course's words.
- **Iverson's Roadmaps** (https://iverson.cm.utexas.edu/courses/310M/MainPagesSp06/Roadmaps.html): functional groups as nodes and reactions as arrows, with reagents written above. This is the familiar reaction map. I rejected it as the structure: it organises by functional group, which is what Flynn's curriculum moves away from.
- **Hans Reich, electron pushing** (https://organicchemistrydata.org/hansreich/resources/electron_pushing/) and **Master Organic Chemistry, the four classes** (https://www.masterorganicchemistry.com/2012/05/21/the-4-major-classes-of-reactions-in-org-1/): conventional source-to-sink teaching. I used them to check the source and sink vocabulary (lone pair, π bond, σ\* C–LG, and so on).
- Clayden's n / π / σ framing of electron sources is from memory and was not opened. The source kinds in `tags.js` (n, π, σ) follow it and are labelled provisional.

## Could not open

- Compound Interest's organic reaction map (403).
- Bhattacharyya's "From source to sink" (not found).
- The Flynn group's pattern map (Moodle login only).
- mkweb.bcgsc.ca (503; the mk.bcgsc.ca mirror worked).

## Conclusion

A three-axis alluvial (source → family → sink) with Sankey widths, a Minard fixed scale and hive-plot frozen rules fits this course unusually well. The course itself is organised by where the electron pair comes from and where it goes (Flynn & Ogilvie), and the expert move it trains is to see shared sources and sinks (Galloway et al.).

The map therefore does three jobs at once:
- It is a memory aid: one fixed picture of the course, with marks as width.
- It is a selector: tap a family, bundle, source or sink, or draw the arrow itself.
- It is a progress display: ink travels along each ribbon.

CM2041 has no electron flow, so there the same form is only a three-column alluvial. NOTES.md covers it.
