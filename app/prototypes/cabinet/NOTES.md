# Cabinet (direction E): notes

## The idea in 3 lines
The lexicon is a cabinet of specimen cards: each a small, slightly rotated herbarium-style label with the RDKit
reaction drawing and the reagent, and nothing else. Home is a ring whose sectors are the Flynn & Ogilvie categories
and whose piles are the families (plus one mechanism pile, Hydride → C=O). The ring spins, but its order never changes, so the order is the map to memorise.
The mechanic is a card sort (Galloway, Leung & Flynn 2019): file a dealt hand into five drawers by electron flow, then Check.
Wrong cards get an ink note. "Surface sort" refiles the whole lexicon by what the starting material looks like, so you see the novice sort beside the expert one.

## What is in it
- `index.html`, `proto.css`, `proto.js` (vanilla). Fonts: Newsreader (serif) + Schibsted Grotesk. Action colour: ultramarine `#2140f0`.
  Everything that is information (≠, slip diagnosis, sort notes, right/wrong marks) is black ink with a left rule.
- **CM2031 ring** (`#cm2031/ring`): 14 slots in 5 sectors (acid–base, π nucleophiles, π electrophiles, σ electrophiles, outside).
  Drag (mouse or touch) or scroll to spin; it has inertia and snaps a pile to the fixed pointer. The centre names the sector under the pointer,
  with its definition, families and the audited marks of the chunks those cards belong to. Hover (mouse) or first tap (touch) fans a pile;
  a click or second tap opens the card. The rotation is kept in localStorage, so the ring looks the same between visits.
  Untouched cards draw faint; chunks with sample progress draw in full ink with a tally of attempts.
- **Full card** (`#cm2031/card/e2-zaitsev-hofmann`): one object on white, which you can drag and throw (anywhere with a mouse, by the top strip on touch).
  It shows the reaction with `above` over the arrow, reagent, change, rule, seen, family → category and each `differs` as a black ≠ block
  (evidence: answer key / notes / script + source; course, textbook, write).
- **Pattern sort** (`#cm2031/pattern`): a seeded hand (10 on desktop, 8 on phones; at least two per non-empty category) on a table.
  Drag cards (pointer events, tested with mouse and with CDP touch events) into five drawers. Drawers sit along the bottom; on phones they are a tray,
  and a tap opens one as a sheet. Check marks each filed card right or wrong. A wrong one gets "Belongs in <category> (<pile>). <why>"; a card with a second accepted drawer says so. Cards dealt for sorting hide their chunk id
  and name, which would give the answer away. Cards can be dragged back out. "Deal again" reseeds.
- **Surface sort** (`#cm2031/surface`): all 35 cards filed into halides / alcohols / C=O / alkenes–alkynes / arenes, grouped inside each
  drawer by true pattern; cards in the current hand marked ●. Read-only contrast.
- **CM2041** (`#cm2041/area|marks|kind`): chunks as stamped index cards whose width scales with audited marks. Toggles (after elisabreyer)
  re-file the same cards by area, by marks or by kind, with a FLIP glide. T1/T4 carry their item's formula hint as the "stamped equation";
  T1 shows its open slip from sample progress.
- **Practice** (`#cm2041/item/0`): the card grows out of its index card. The question is the largest text. There is an answer box with its unit, Check, and
  a slip diagnosis ("Your number fits a slip: …", fix, error class, "Not this one"). Other numbers get "No slip I know gives this number". The guided step can be checked,
  and the formula hint and worked example can be revealed.

## Borrowed from
annaley.de (ring of slightly rotated objects that spins), fantasticman.com (index wheel with a fixed pointer, "(Spin the wheel)"),
hannahbohnen.de (single object on white you can throw), elisabreyerarchive.com (plain-text sort toggles that re-file the same things).

## Sort truth: family map plus per-entry overrides (round 2)
Check marks a card right if it sits in its category or in an accepted second drawer. Both the map and the "why" lines are Claude-written.
- **Family → category** (from BRIEF.md): Enolates, E⁺ → π, E⁺ → arene (SEAr) → π nucleophiles. Nu → C=O, Nu → C=C–C=O → π electrophiles.
  Nu → sp3 C–LG, Elimination → σ electrophiles. Reduction, Oxidation, Radical, Organometallics, Nu → arene → outside.
- **Per-entry overrides** (`ENTRY` in `proto.js`). On the ring, the first two get their own pile, "Hydride → C=O", in the π electrophiles sector:
  - `nabh4` → **π electrophiles** (hydride adds to C=O). Outside is also accepted, because it is a reduction too.
  - `lialh4` → **π electrophiles** (same reason). Outside is also accepted.
  - `lindlar` → **outside** (H₂ on a metal catalyst). It stays alone in the Reduction pile.
  - `diazotisation` → **outside**. The why line says the diazonium cards are mixed: diazotisation, amine N attacks NO⁺; Sandmeyer, electron transfer (radical);
    Balz–Schiemann, loss of N₂ to an aryl cation. **π electrophiles is also accepted** (the amine N attacks NO⁺).
  - `sandmeyer` → **outside**, with the same mixed-group why line. Only one drawer is accepted: the radical/SET step is clear.
  - `balz-schiemann` → **outside**, with the same why line. **σ electrophiles is also accepted** (N₂ leaves and F⁻ captures the aryl cation).
  - `haloform` → π nucleophiles (by family, Enolates). **π electrophiles is also accepted** (hydroxide adds to C=O and CBr₃⁻ leaves).
- After Check, any card with a second drawer says "Either drawer accepted: X or Y; <reason>". The note shows whichever of the two drawers the card is in.
  The full card says the same, and so does the line on an override saying it is filed by mechanism, not by family.
- I left these alone, though they are arguable: enolate alkylations (the deprotonation step is acid–base), E1 dehydration (protonation first), tosylation (O attacks S–Cl).
- **Acid–base has no lexicon entry.** The drawer and ring slot stay empty and point to chunk Q1 (44 marks). Mapping Q1 to acid–base is my reading of its name.
- **Surface classes** (`SURF_OF`) are my reading of each reactant drawing. Judgement calls: li-halogen-exchange (aryl bromide) → halides, and
  the cuprate / Michael enones → C=O rather than alkene.

## Phone ring (≤ 480 px, round 2)
The ring is larger than the screen. Its radius is set so the neighbouring piles sit at the screen edges, partly off-screen, and the pile under the
pointer is drawn large as a stack. The front card is fully readable, with the reaction drawn vertically: reactants, ↓ reagent, product. The back cards
show their strip (number and reagent). A tap on a back card brings it forward; a tap on the front card opens it. A tap on an edge card turns the ring
to bring that pile to the pointer. A sideways drag spins the ring, and the large pile returns when it snaps. The first screen always lands on a pile.
Every one of the 35 entries draws its product at least 90 px wide on its large card (checked in the screenshot script). The sector and pile name sit straight above
the pointer, and the sector summary sits below the stack.

## What I would cut or change
- On desktop the ring is dense: 35 cards in 14 piles, and the drawings are about 0.4–0.6× RDKit scale. Fine for recognition, too small to read stereo
  until a pile is fanned or opened. On phones only one pile is large at a time, so you see the ring as a whole only by spinning.
- The sort leaves the upper table empty once cards are filed. A tighter table, or dealing the next card in automatically, would be better.
- Sort results do not feed the scheduler or the error log yet. A wrong drawer should count as a *selection* error on that chunk.
- CM2041 index cards: only T1 and T4 have an equation to stamp (the fixture has hints only for its two items), so the other cards are plain.
  The ruled lines are decorative and do not align with the text.
- KaTeX inline maths can break after an opening "(" at 390 px (prompt line "( C_V,m"). This needs a no-break wrapper in content.
- On a touch device, dragging the full card only works from its top strip, so the overlay can still scroll. On phones the throw is mostly cosmetic.
- I would drop the "surface sort" as a separate mode and show it as a one-time contrast after the first Check.
