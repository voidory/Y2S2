# Design survey and style prototypes — v1 (3 Dec 2026)

## 1. What was sampled
On 3 Dec, 46 sites were opened in headless Chromium and screenshotted at 1440×900 (top of the page, then after one scroll) and at 390×844:
- 37 from the [hoverstat.es archive](https://www.hoverstat.es/archive/), which curates experimental sites. These were picked for navigation and structure ideas; video-only portfolios were skipped.
- 6 explorable explanations: [Ciechanowski](https://ciechanow.ski/) (Moon, Airfoil), [Parable of the Polygons](https://ncase.me/polygons/), [Ladder of Abstraction](https://worrydream.com/LadderOfAbstraction/), [Distill: Momentum](https://distill.pub/2017/momentum/) and [The Pudding](https://pudding.cool/).
- 3 others: [Are.na](https://www.are.na/), [brutalistwebsites.com](https://brutalistwebsites.com/), and the original reference, [yifanzhuang.com](https://www.yifanzhuang.com/).

Two of the planned sites could not be judged: 2022.ccncn.eu was suspended, and formandagency.net was blocked by its host.

Limits:
- Screenshots only catch the first seconds of motion. Hover, drag and sound behaviours come from the archive's one-line descriptions, not from use.
- The sample is curated by one archive, which leans towards European studios and portfolios.

## 2. What makes those sites feel made by someone (and ours not)
Each point gives the pattern, then the sites in the sample that show it.

1. **One concept carried through the whole structure, borrowed from the subject's own world.** The metaphor is the navigation, not a skin.
   - [LIDO site plan](https://siteplan.lidofestival.co.uk/): a festival as a site map with a slide-rule cursor.
   - [Studio 12](https://studio12.paris/): a studio hire site with a floor plan of where you are.
   - [Beckmans](https://beckmans.college/2024/sv): a design school's degree show built as a spreadsheet.
   - [Lonalih](https://lonalih.com/): a musician's page stacked like a cairn.
   - [Fantastic Man](https://www.fantasticman.com/): a magazine with an index wheel.
   - [c0da](https://c0da.org/): a text collective whose breadcrumbs look like an email chain.
2. **Navigation drawn as a diagram.**
   - [Andrew Trousdale](https://andrewtrousdale.com/): a node graph plus an index panel.
   - [Simon Denny](https://simondenny.net/): a node-linked list.
   - c0da and Form & Agency: thin tree rules.
3. **Raw, few materials.**
   - [Eilidh Duffy](https://eilidhduffy.com/): centred Times, blue links and unstyled `<select>`.
   - [Swiss Books](https://themostbeautifulswissbooks.com/): stacked lower-case serif.
   - [West Space](https://westspace.org.au/): one flat orange field.
4. **Type as image.**
   - [Julien von Schultzendorff](https://julienvonschultzendorff.com/): squeezed type.
   - [Vera van de Seyp](https://veravandeseyp.com/): stretched variable type.
   - [Three Zero Five](https://threezerofive.studio/): type blurred by live wind data.
5. **Things you can touch, and progress through exploring.**
   - [Anna Ley](https://annaley.de/): a ring of objects.
   - [Hannah Bohnen](https://hannahbohnen.de/): a rock you throw.
   - [Rootling](https://rootling.place/): drag and nudge to uncover content.
   - [RISD MFA](https://mfabiennial2023.risd.gd/): a grid world with "spaces visited 1/378".
   - [Kepler](https://robyn-lynch.kepler-interactive.com/): "Achievements 1/20".
   - [Elisa Breyer](https://www.elisabreyerarchive.com/): toggles (chronological / size / random) that rearrange the same works.
6. **Explanations you can play.**
   - Ciechanowski and Distill: a prose column with live figures and sliders, and coloured words that match the figure.
   - Polygons: drag-and-drop inside the argument.
   - Ladder of Abstraction: stepping between levels.

**What reads as "AI-like" in the current app.** Most of it is the generic web-app shell: a top tab bar, pill buttons, uniform rounded radii, a safe accent colour, a centred column, every page built the same way, and a lot of explanatory microcopy.
- The lattice is the one bespoke piece, and it borrows the reference's instrument look.
- In none of the sampled sites is the structure a tab bar.

## 3. How the prototypes are judged
A prototype passes only if all 7 hold (one minor fixable issue allowed):
1. **Not generic.** It has a nameable concept that drives the structure; no tab-bar, card-stack or pill shell.
2. **Invites exploration.** Something can be touched on the first screen, and doing so reveals more.
3. **Serves the "mind".** The layout encodes the course's structure: the electron-flow categories for CM2031 and the chunk structure for CM2041. Positions are stable, so they are worth memorising.
4. **Readable.** The question is the largest thing on the practice view, and the maths and molecules are clear.
5. **Phone.** At 390 px there is no page overflow, and the main mechanic works by touch.
6. **Feasible.** It can be ported onto the existing `main.js`/`model.js` as new views and CSS, with no framework.
7. **House rules.** Information is in ink, actions in one colour; the diagnosis says "fits" and offers "Not this one".

## 4. Directions built first, and why

| | direction | borrows from | why it might suit this app |
|---|---|---|---|
| A | Site plan | LIDO, Studio 12, Archive for Space | Method of loci made literal: categories are wings, families are rooms, entries are fixtures. Rooms keep fixed places. |
| B | Electron flow | Sonia Bailey, Trousdale | Flynn & Ogilvie's own organising idea (source → sink) is the navigation. Tapping a nucleophile draws arrows to its electrophiles. |
| C | Ledger | Beckmans | Honest bookkeeping. The grid re-sorts from a surface (functional-group) order to a pattern order, so it is a card sort you watch happen. |
| D | Explorable essay | Ciechanowski, Distill, Ladder | A concept visualiser in the plain sense. CM2041's slip spectrum (where each slip's number lands) is a figure you play with. |
| E | Cabinet | Anna Ley, Fantastic Man, Hannah Bohnen, Elisa Breyer | Galloway et al.'s card sort as a physical toy: drag specimen cards into pattern drawers. |
| F | Plain | Eilidh Duffy, Swiss Books, West Space, c0da | The cheapest way to look hand-made. Tree rules make the hierarchy visible, and Times sits well next to KaTeX. |

Held in reserve:
- **G, typographic poster** (von Schultzendorff, van de Seyp): chunk names whose width and weight encode marks and mastery.
- **H, game board** (RISD MFA, Kepler): too close to the current lattice and to the reference.

## 5. Results
Six directions were built by subagents and judged against §3 from their screenshots (1440×900 and 390×844).
Each prototype is a folder in `app/prototypes/<slug>/` with `NOTES.md`; screenshots are gitignored.

| | direction | rounds | verdict | what decided it |
|---|---|---|---|---|
| A | Site plan (`siteplan`) | 1 | **pass, final 5** | Strongest identity: one blueprint ink, red-pen controls, every entry has an address (A2.1). The section rule and zoom are playable. Phone works through a bottom dock. |
| B | Electron flow (`flow`) | 2 | **pass, final 5** | Round 1 failed on the phone (tangled CM2041 grid, bunched arrows), prompt order and 9–10 px labels. Round 2 fixed all three: chunk rows on phone, routed arrows 7 px apart, 12 px minimum. |
| C | Ledger (`ledger`) | 1 | **pass, final 5** | The rows re-sort from surface to pattern order, and the card-sort dropdowns turn it into a drill. Weak spots: unreadable thumbnails, ~0.5 s of overlap mid-sort. Both can be fixed when porting. |
| D | Explorable essay (`essay`) | 1 | **pass, final 5** | Best concept visualiser for CM2041: the slip spectrum, small multiples over V₂, and contrasting cases. It is long as one page per module, so a real build would split it per chunk. |
| E | Cabinet (`cabinet`) | 2 | **pass, final 5** | Most inviting first screen (the spinning ring). Round 1 failed because the sort's truth marked hydride reductions wrong, and the phone ring was unreadable. Round 2 added per-card truth with second drawers, and a full-size card on phone. |
| F | Plain (`plain`) | 2 | pass, **runner-up** | Round 1 failed on first-screen play and colour contrast; round 2 passed. It is dropped from the five because it is the least creative or exploratory of the six, and creativity is what the brief asked for. Its practice page is the best reading page of the six and is worth reusing. |

Reserves G (typographic poster) and H (game board) were not needed.

### Findings that cut across all six
- **Category of each reaction.** The prototypes filed reactions by family, and they disagree where the family is mixed:
  - **Hydride reductions:** Flow and Cabinet (after round 2) file NaBH₄ and LiAlH₄ under π electrophiles (hydride → C=O). The other four file them as "outside".
  - **Diazonium ("Nu → arene"):** Site plan puts it in π electrophiles; the others put it "outside". It is really three different mechanisms: diazotisation, Sandmeyer (electron transfer) and Balz–Schiemann (aryl cation).
  - **Fix:** a per-entry `pattern` field in the lexicon, decided once and labelled where there is doubt, before any of these is ported. This is a chemistry decision, not a design one.
- **KaTeX at 390 px.** Inline maths can break after an opening "(" at 390 px. A no-break span around a parenthesis next to the maths fixes it, and belongs in the app's renderer, not in each prototype.
- **Frozen positions.** Several layouts (the Site plan treemap, the ring order) are computed from marks. For a layout meant to be memorised, the coordinates should be frozen once chosen.
