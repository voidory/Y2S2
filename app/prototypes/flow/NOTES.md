# Direction B: Electron flow

## The idea in 3 lines
The home screen is drawn as the pattern it teaches. Electron sources sit in a left column and electron sinks in a right column, facing each other. The lexicon families sit where the arrows cross, banded by the four Flynn and Ogilvie categories.
Pointing at (or tapping) a source or a sink draws ink curved arrows through every family it takes part in, and those families light up. Tapping a crossing opens its entries in a side index, each with its RDKit product drawing.
CM2041 uses the same layout: what the question gives → chunk → what it asks for. The practice item uses it too: given → guided step → answer, and a slip is drawn as a branch off the last arrow that ends at your number.

## Borrowed from
- andrewtrousdale.com: small geometric node glyphs (circle, triangle, square, hexagon, star), hairline connectors, and an index panel at the side with dashed rules and +/− sections.
- soniabailey.es: two lists, one on each side, reaching toward the centre.
- Organic mechanism arrows: cubic SVG curves with solid heads. Sources get a lone-pair "••" pin and sinks an empty-orbital "○" pin.
- Type: Newsreader for prose and prompts, JetBrains Mono for map labels only. Ink #191714 on paper #f3efe6. The one action colour is vermilion #c8401a: Check, links, hover, and the pinned underline.

## The source → sink mapping (my reading; check it)
| Family (fixture) | Source → sink | Band |
|---|---|---|
| E⁺ → π | C=C/C≡C π → E⁺ | π nucleophiles |
| E⁺ → arene (SEAr) | arene π → E⁺ | π nucleophiles |
| Enolates | enolate → sp³ C–LG (alkylation); enolate → E⁺ (haloform: Br₂) | π nucleophiles |
| Nu → C=O | C–M → C=O (all 3 entries are organometallic) | π electrophiles |
| Reduction | hydride → C=O (Lindlar is H₂/Pd, not hydride: noted in the family) | π electrophiles |
| Nu → C=C–C=O | C–M (cuprate), enolate (Michael), lone pair (hetero-Michael) → C=C–C=O | π electrophiles |
| Nu → arene | lone pair → Ar–LG | π electrophiles, **unsure** |
| Nu → sp3 C–LG | lone pair → sp³ C–LG | σ electrophiles |
| Elimination | lone pair (base, via β-H) → sp³ C–LG | σ electrophiles |
| Oxidation, Radical, Organometallics | margin, labelled "outside the two columns" | — |

Uncertain, and flagged on screen as well:
- **Nu → arene**: its three entries are diazonium chemistry, not SNAr. Diazotisation is an N lone pair attacking NO⁺ (that is lone pair → E⁺). Sandmeyer is usually drawn as one-electron transfer from Cu(I). Balz–Schiemann goes through an aryl cation. I placed the family by its name and marked it "?". It may belong in the margin, or need splitting.
- **Tosylation** sits in "Nu → sp3 C–LG", but in that step the O lone pair attacks S, not C. I added a note rather than moving it.
- **Elimination** shares lone pair → sp³ C–LG with SN2. I kept them on the same arrow on purpose (a contrasting case, after Galloway et al. 2019). Strictly, E2 sends the base's pair into the β-C–H σ*. E1 dehydration starts with OH → H⁺.
- **Haloform** is drawn as enolate → E⁺ (Br₂) only. The later step, hydroxide attacking C=O with CBr₃⁻ leaving, is not drawn.
- **Chunk-only nodes** (dashed, italic) were added where no family in the fixture covers the pattern: Q1 acidity/basicity (lone pair → H⁺), Q7 aldol/Claisen (enolate → C=O) and Q4 carbonyl reactions (lone pair → C=O). They are placed by chunk name and blurb only. Q4's haloform entry also appears under Enolates. Chunks with no place yet (I2, I3, I7, I8, I9, I11, I12, I15, Q3, Q5, Q10) are listed in the index under "Not on the map yet" rather than forced in.
- **CM2041 given/asked labels** are my paraphrase of each chunk blurb, not exam wording. The index says so.

## What works
- The map fits one 1440×900 screen for both modules. The layout is fixed and the same between visits.
- Hover on desktop, tap to pin on a phone. Each arrow runs source → family glyph → sink with a head at the sink. Unrelated nodes fade. Lit wires draw above dim labels and below lit ones.
- The crossing panel shows the source → sink line, notes, a contrasting-case line when two families share an arrow, chunks with marks and sample progress, and entries with product drawings and a ≠ mini badge.
- Entry page: reaction (RDKit, scaled), reagent over the arrow, rule, seen, chunk, and ≠ blocks in ink with the evidence basis. The side column shows a mini flow ("where it sits") and the other entries on the same arrow.
- Practice: the prompt is the largest thing. The flow is given → T₂ step → answer, then Check. A slip number draws a branch from the fork to "24.9 kJ" with the slip label, plus the diagnosis in ink. "Not this one" turns the branch dashed. Hint and worked example sit behind quiet links.
- No console errors. No horizontal overflow at 390 px (checked on map, practice items 1–2, and three entries).

## What I would cut or change
- **CM2041 on a phone is weak.** Twelve given and thirteen asked nodes in a 4-column grid mean every arrow crosses the nodes below its own row. I hid the faint base wires there, so the structure only shows while a node is focused. A per-row "given → chunk → asked" list may serve a phone better than a graph.
- **CM2031 on a phone**: the lone-pair source fans out to 6 families, so the left edge becomes a bundle of near-vertical lines. Edge bundling, or one lane per source, would help.
- On desktop, lit arrows still cross some dim labels. The crossings could be laid out to reduce this (for example, order the two sub-columns by sink).
- The "given" node on the practice flow is a placeholder ("the data above"). Pulling the given quantities out of the prompt would need structured data the fixture does not have.
- The branch always forks at the last arrow, whatever the error class. If the steps recorded where each slip enters, it could fork at that step instead (a recall slip in T₂ would fork before the step).
- The evidence basis is shown as text ("answer key"). DESIGN.md lists notes, key, script, presumably strongest first; I did not draw a strength scale because the order is not stated.
- Glyph ink fill = sample progress (`m`). Only CM2031 I1 shows on the CM2031 map; Q3 has no node.

## Screenshots (shots/)
Desktop 1440×900: 01 CM2031 home, 02 CM2041 home, 03 lone pair focused, 04 Elimination crossing open, 05 CM2041 "a mechanism" focused, 06 practice slip (24.9), 07 after "Not this one", 08 right answer + worked example, 09 entry e2-zaitsev-hofmann.
Phone 390×844: 11–19, the same order.

Screenshots were taken from `file://` because starting a local http server was not permitted in this session. The page uses only script and link tags, so it behaves the same. KaTeX fonts load from the jsdelivr URLs in the vendored CSS.
