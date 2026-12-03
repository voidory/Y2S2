# CM2041 held-out papers: blind audit — v1 (3 Dec 2026)

This summary is spoiler-safe. It gives aggregates only: no question numbers, question text, values, substances or answers.
The per-part tags are in `modules/CM2041/audit_heldout_blind.csv`, which holds tags and marks only.

## Scope and method
- **Papers:** CA1 AY24/25, CA2 AY24/25 and final AY24/25 (both halves): 300 marks in all.
  - The scanned solutions were read only to confirm what each part asks.
  - The `CA1/CA1_*_Merged.pdf` compilations were not opened.
- **Rows:** one per labelled part. Skill slugs reuse the existing list; 5 new slugs were added where nothing fitted.
- **Form** was judged against non-held-out material only: lecture notes (thermo I–IV, Goto Ch 1–4), the tutorial and exercise sheets, the Ch 1–2 revision sheet, and the earlier CAs and finals.
  - `variant`: a lecture example, a tutorial or revision exercise, or an earlier past-paper item, with numbers, species or parameters changed. Verbatim reuse counts as variant.
  - `twisted`: the case is not found anywhere in that material.
- **Comparability:** the earlier audit matched mostly against lecture examples and tutorial sheets. This audit also counts the revision sheet and earlier papers as sources of variants, as the brief asked.
  - This only changes CA2. Under the earlier standard, CA2 would split 35 variant / 65 routine / 0 twisted instead of 70 / 30 / 0.
  - The twisted column is fully comparable.
- **Sketches:** parts answered with a sketch are typed `recall`, as in the earlier audit. `predict` stays reserved for CM2031 structures.

## Marks check
| paper | parts sum to | stated on the paper |
|---|---|---|
| CA1 AY24/25 | 100 | per-question marks only (no total printed); they sum to 100 |
| CA2 AY24/25 | 100 | 100 on the cover; every question's parts sum to its stated marks |
| final AY24/25 | 100 | per-part marks only (no cover in this file); 50 + 50 across the two halves, as in earlier finals |

## Form split per paper (marks)
| paper | total | variant | routine | twisted |
|---|---|---|---|---|
| CA1 AY24/25 | 100 | 80 | 20 | 0 |
| CA2 AY24/25 | 100 | 70 | 30 | 0 |
| final AY24/25 | 100 | 42 | 43 | 15 |
| all three | 300 | 192 | 93 | 15 |

## Marks by type (all three papers)
| type | marks |
|---|---|
| compute | 136 |
| derive | 114 |
| explain | 27 |
| recall | 23 |
| propose, predict, mechanism | 0 |

What the paper supplies (`given`):

| given | marks | meaning |
|---|---|---|
| none | 158 | formulas must be recalled |
| appendix | 112 | formula printed in the appendix |
| hint | 20 | a hint in the question |
| data | 10 | auxiliary values supplied |

## Marks by skill (all three papers)
| skill | marks | in the notes.md top 8 |
|---|---|---|
| kin.integrated-law | 35 | yes |
| kin.chain-ssa | 30 | yes |
| thermo.kirchhoff | 30 | yes |
| kin.ssa | 29 | yes |
| thermo.first-law-by-leg | 26 | |
| thermo.internal-energy-structure | 23 | |
| thermo.partial-derivatives (new) | 20 | |
| thermo.rev-adiabatic | 20 | yes |
| kin.pressure-stoich | 16 | |
| thermo.cycle-diagram (new) | 15 | |
| int.multipole-sum | 10 | |
| kin.limiting-case | 10 | |
| thermo.calorimetry (new) | 10 | |
| surf.young | 8 | |
| int.hydrophobic-effect (new) | 7 | |
| thermo.entropy-by-leg | 6 | |
| surf.bet (new) | 5 | |

There are 17 slugs in all. The 5 new ones carry 57 marks:
- `thermo.partial-derivatives`: partial derivatives of an equation of state.
- `thermo.calorimetry`: calorimetry.
- `thermo.cycle-diagram`: drawing a thermodynamic cycle on a pair of state axes.
- `surf.bet`: the BET multilayer adsorption isotherm (Ch 3).
- `int.hydrophobic-effect`: the origin of the hydrophobic effect (Ch 3).

## Comparison with the earlier-year patterns in notes.md
| check | answer |
|---|---|
| Did the CAs again have 0 twisted marks? | Yes (CA1 0, CA2 0). |
| Did CA2 keep its five-slot template? | No, only 3 of 5 slots. See below. |
| Did CA1 again reuse a tutorial exercise word for word? | Yes. |
| What is the final's twisted share? | 15% (15 of 100 marks), against 24% and 32% in the two earlier finals. |
| Do the top 8 skills still carry most of the marks? | No, just under half (48%). See below. |

CA2 template:
- Kept: the integrated-law slot, a third kinetics item (`kin.pressure-stoich`) and the radical chain by SSA.
- Missing: order from data and enzyme kinetics. Their marks went to a second `kin.integrated-law` item and a non-chain `kin.ssa` item.

Top 8 skills:
- They carry 144 of 300 marks (48%), against 377 of 650 (58%) before.
- By paper (of 100 each): CA1 40, CA2 78, final 26.
- Three of the eight score 0 here: `kin.enzyme`, `kin.order-from-data`, `thermo.vdw-series`.
- Pooled over all 950 audited marks, the same 8 slugs are still the top 8, with 521 marks (55%).

Side note on a non-held-out paper: CA1 AY21/22, not yet in `audit.csv`, also reuses first-law exercise items word for word. So CA1 has done this in every year on file.

## What breaks the earlier pattern
Three top-8 slugs (`kin.enzyme`, `kin.order-from-data`, `thermo.vdw-series`) score 0, while five new slugs (`thermo.partial-derivatives`, `thermo.cycle-diagram`, `thermo.calorimetry`, `int.hydrophobic-effect`, `surf.bet`) take 57 marks; in CA2, `kin.enzyme` and `kin.order-from-data` give way to a second `kin.integrated-law` item and a `kin.ssa` item.
