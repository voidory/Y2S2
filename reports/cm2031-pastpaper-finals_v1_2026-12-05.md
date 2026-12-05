# CM2031 past-paper pack: finals batch, v1 (5 Dec 2026)

This batch follows `reports/cm2031-pastpaper-ca2_v1_2026-12-05.md` and uses the same method: transcribe from the rendered pages, check stereo with RDKit, and guard against held-out papers. With it the pack is complete.

## What was done

- **Items.** All **94 finals rows** are now items: AY20/21 26, AY21/22 20, AY22/23 24, AY23/24 24, 398 marks in all.
  - The pack now holds **181 items** (every non-held-out audit row), 212 schemes and 393 molecules.
  - Every one of the 25 chunks (I1–I15, Q1–Q10) now has at least one past-paper item. Q3, Q5, Q9 and Q10, which CA2 does not examine, get theirs from the finals (Q3 2, Q5 2, Q9 6, Q10 5).
  - Finals chunks by count: I13 17, Q4 15, I14 9, Q1 6, Q9 6, I1 5, Q7 5, Q10 5, then 3 or fewer each.
- **Sources.** Read: the four finals question papers and their lecturer-made keys (AY20/21–AY23/24), rendered as images. Not read: the held-out final AY24/25.
- **Generator.** No logic change. `tools/molsvg.py` now draws a two-atom radical (the ethyl radical in AY23/24 Q2(b)) with its hydrogens shown, because RDKit returns NaN coordinates for its radical dot otherwise. Nothing else changes; `cm2031.json` rebuilds identical.
- **Tests.**
  - The Python test now requires every audit row to have an item and checks the two-atom radical drawing.
  - The app test requires at least 181 items.
  - All pass: `npm test` 52/52, the Python suite 6/6.

**Not checked:** I didn't see these items rendered in the app, for the same reason as before: a browser check needs a local server, which this session's permissions blocked. I did render the harder structures with RDKit and compared them with the papers by eye.

## Corrections to the audit

- **Final AY20/21 2(g) R (Kharasch).** Marked `error`. The key puts CCl₃ on the CH₃-bearing carbon and Cl on the CH. •CCl₃ adds to the less substituted carbon (giving the tertiary radical), so Cl ends up on the tertiary carbon. The item teaches the course rule (lexicon `kharasch`) and shows the key's product.
- **Final AY23/24 1(i) M.** Was `not checked`; now `ok`. The key draws the saturated alcohol for NaBH₄ on an enone, which is what Ito's Topic 5 notes give (0:100). Textbooks usually say NaBH₄ gives a mixture; the item says which version scores.

## Flags in the items

Where a key conflicts with the course rule, the item teaches what the lexicon `use` line says, shows the key's answer, and flags it.

- **AY20/21 2(g)**: Kharasch regiochemistry, above.
- **AY20/21 2(h), AY22/23 1(n)**: hydrogenolysis. The keys turn OBn into H (and in AY22/23 remove an aryl Cl; in AY20/21 also remove TMS and keep the C=C under H₂/Pd-C). The items write the textbook outcome (OBn → OH), as the lexicon entry `benzyl-ether` says.
- **AY20/21 3(a), AY21/22 1(b)**: BH₃ sparing an aldehyde or ketone. These are mark-scheme versions (lexicon `bh3-acid` says to write them). Borane reduces aldehydes and ketones quickly too.
- **AY22/23 5**: the key does a Friedel–Crafts acylation on aniline, which fails (the NH₂ binds AlCl₃). The item acylates benzene first, reduces, then nitrates and reduces.
- **AY23/24 1(f)**: the exam paper has the *N*-methyl anilide, but the key's copy of the question has PhNH⁻Li⁺ and draws the N–H product. The item keeps the CH₃.
- **AY23/24 3(b)**: the key counts uracil as aromatic. It is weakly aromatic at best, but in this module it scores.

## Claude-written answers (labelled in the items)

- **AY21/22 1(i) M** (crossed aldol) and **2(a)ii**: the key has no answer.
- **AY23/24 Q4** (Mitsunobu, 10 marks) and **Q5** (Robinson, 10 marks): the keys give the structure only, not the mechanism asked for. The mechanisms are Claude-written. Q4's stereochemistry was checked by RDKit: ethyl (*S*)-lactate gives the (*R*)-aryl ether.

## Your decisions still open

1. **NaCN on an enal** (CA2 AY23/24 box 6; carried over from the CA2 report). The item says 1,2 (the cyanohydrin); the handwritten script says 1,4.
2. **Kharasch, final AY20/21 2(g).** The item teaches the rule against the lecturer's key. If you know that Ito marks the key's version, switch the item.

The rest is done. Next comes the app work (decision 13).
