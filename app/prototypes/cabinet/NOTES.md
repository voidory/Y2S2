# Cabinet (direction E): notes

## The idea in 3 lines
The lexicon is a cabinet of specimen cards: each a small, slightly rotated herbarium-style label with the RDKit
reaction drawing and the reagent, and nothing else. Home is a ring whose sectors are the Flynn & Ogilvie categories
and whose piles are the families. The ring spins, but its order never changes, so the order is the map to memorise.
The mechanic is a card sort (Galloway, Leung & Flynn 2019): file a dealt hand into five drawers by electron flow, then Check.
Wrong cards get an ink note. "Surface sort" refiles the whole lexicon by what the starting material looks like, so you see the novice sort beside the expert one.

## What is in it
- `index.html`, `proto.css`, `proto.js` (vanilla). Fonts: Newsreader (serif) + Schibsted Grotesk. Action colour: ultramarine `#2140f0`.
  Everything that is information (≠, slip diagnosis, sort notes, right/wrong marks) is black ink with a left rule.
- **CM2031 ring** (`#cm2031/ring`): 13 slots in 5 sectors (acid–base, π nucleophiles, π electrophiles, σ electrophiles, outside).
  Drag (mouse or touch) or scroll to spin; it has inertia and snaps a pile to the fixed pointer. The centre names the sector under the pointer,
  with its definition, families and the audited marks of the chunks those cards belong to. Hover (mouse) or first tap (touch) fans a pile;
  a click or second tap opens the card. The rotation is kept in localStorage, so the ring looks the same between visits.
  Untouched cards draw faint; chunks with sample progress draw in full ink with a tally of attempts.
- **Full card** (`#cm2031/card/e2-zaitsev-hofmann`): one object on white, which you can drag and throw (anywhere with a mouse, by the top strip on touch).
  It shows the reaction with `above` over the arrow, reagent, change, rule, seen, family → category and each `differs` as a black ≠ block
  (evidence: answer key / notes / script + source; course, textbook, write).
- **Pattern sort** (`#cm2031/pattern`): a seeded hand (10 on desktop, 8 on phones; at least two per non-empty category) on a table.
  Drag cards (pointer events, tested with mouse and with CDP touch events) into five drawers. Drawers sit along the bottom; on phones they are a tray,
  and a tap opens one as a sheet. Check marks each filed card right or wrong. A wrong one gets "Belongs in <category> (<family>). <why>". Cards dealt for sorting hide their chunk id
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

## Mapping decisions to check (family → Flynn & Ogilvie category)
Truth for Check is the fixture `family`, mapped as follows. The mapping and every "why" line are Claude-written.
- Enolates, E⁺ → π, E⁺ → arene (SEAr) → π nucleophiles. Nu → C=O, Nu → C=C–C=O → π electrophiles. Nu → sp3 C–LG, Elimination → σ electrophiles.
  Oxidation, Radical, Organometallics → outside. These follow BRIEF.md directly.
- **Uncertain: Reduction → outside.** BRIEF puts redox outside or across the scheme, but NaBH₄ / LiAlH₄ are hydride → C=O, so a
  mechanism-minded user could fairly drop them into π electrophiles and be marked wrong. The note says so. Lindlar (H₂ on a metal) does not fit there, so a family-level
  rule cannot be right for all three. A per-entry override would fix it.
- **Uncertain: Nu → arene → outside.** The family's three cards are diazotisation (amine N attacks NO⁺), Sandmeyer (Cu, one-electron)
  and Balz–Schiemann (loss of N₂ from Ar–N₂⁺). They do not share one pattern. SNAr (chunk I7) would be π electrophile-like, but no SNAr card exists.
- **Acid–base has no lexicon entry.** The drawer and ring slot stay empty and point at chunk Q1 (44 marks, ranking questions). Mapping Q1 to
  acid–base is my reading of its name.
- Tosylation is filed by its family (Nu → sp3 C–LG) although the step itself is O attacking S–Cl. The family is the truth here.
- Surface classes (`SURF_OF`) are my reading of each reactant drawing. Some are judgement calls: li-halogen-exchange (aryl bromide) → halides,
  cuprate / Michael enones → C=O rather than alkene.

## What I would cut or change
- The ring is dense: 35 cards in 13 piles. On phones the side piles are clipped (annaley-style) and you have to spin to read them, and family labels are
  hidden on the wheel (the centre lists them). Drawings on ring cards are small, about 0.4–0.6× RDKit scale. Fine for recognition, too small to read stereo.
- The sort leaves the upper table empty once cards are filed. A tighter table, or dealing the next card in automatically, would be better.
- Sort results do not feed the scheduler or the error log yet. A wrong drawer should count as a *selection* error on that chunk.
- CM2041 index cards: only T1 and T4 have an equation to stamp (the fixture has hints only for its two items), so the other cards are plain.
  The ruled lines are decorative and do not align with the text.
- KaTeX inline maths can break after an opening "(" at 390 px (prompt line "( C_V,m"). This needs a no-break wrapper in content.
- On a touch device, dragging the full card only works from its top strip, so the overlay can still scroll. On phones the throw is mostly cosmetic.
- I would drop the "surface sort" as a separate mode and show it as a one-time contrast after the first Check.
