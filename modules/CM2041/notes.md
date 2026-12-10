# CM2041 — module notes

## Structure (from the papers in Sources)
- **CA1** (Feb, 60 min, 100 marks, 5 questions): thermodynamics (gases, first law, thermochemistry). Papers AY21/22 (scan, no answers; coded 10 Dec with my answers) to AY24/25 (held out).
- **CA2** (Apr, 90 min, 100 marks, 5 questions; AY21/22 was 50 marks): kinetics, Ch 1–2 (Goto). Papers AY21/22–AY24/25 (held out); solutions are handwritten scans.
- **Final**: two halves of 50 marks. Thermo half (Q1–2) with the printed formula appendix (`Formula.pdf`); kinetics / interactions / surfaces half (Q3–5, Goto).
- Weights and exam duration: not yet confirmed.

## Lecturer scope statements (primary sources; use these over inference)
- `25S2 CM2041 Chapter 3 Appendix.pdf`: no appendix in CA2; **no appendix for Ch 1, 2 or 4 in the final**; the Ch 3 appendix is attached to the final.
  So formulas are only given for thermo and Ch 3. Kinetics formulas and Young's equation must be recalled.
- Same file: of the Ch 3 expressions, **only the charge–dipole and dipole–dipole derivations "may be examined"**.
- `25S2 CM2041 Revision for Chapters 1 and 2.pdf`: wrong unit −1 mark; wrong significant figures −1 mark.
  A marker's note on CA2 AY23/24 Q1 accepts both 760 s and 762 s, so the rule bites on wrong precision, not on rounding paths.

## Audit so far: 7 papers, 750 marks (see `audit.csv`)
Every open paper is coded. CA1 AY21/22 (scan, no answers) was coded on 10 Dec with my own answers; the scan lost the equation objects in Q1 and Q2, so their targets are reconstructed from the lecture and tutorial they match. Held out: final, CA1, CA2 of AY24/25.

| paper | variant | routine | twisted |
|---|---|---|---|
| final AY22/23 | 39 | 37 | 24 |
| final AY23/24 | 12 | 56 | 32 |
| CA1 AY21/22 | 60 | 40 | 0 |
| CA1 AY22/23 | 75 | 25 | 0 |
| CA1 AY23/24 | 50 | 50 | 0 |
| CA2 AY21/22 (/50) | 0 | 50 | 0 |
| CA2 AY22/23 | 45 | 55 | 0 |
| CA2 AY23/24 | 27 | 73 | 0 |

What this says:
1. **The midterms are the taught material, with nothing new.** No twisted marks in any CA. CA1 reuses tutorial exercises word for word every year (1st-Law exercises 2.14(a) and 2.15(a) in AY21/22, 20 marks each; 2.10(a) in AY22/23 and 2.15(a) again in AY23/24, 30 marks each). CA1 AY21/22 is also 60% derivation: pV^γ = const (Lecture II slides 85–87), T_B = a/(bR) (Tutorial I Q4) and C_p − C_V = nR. Kirchhoff and the vdW-series question are tutorial items with the numbers changed.
2. **CA2 has a fixed template**: Q1 integrated rate law, Q2 order from data, Q3 one of {pressure stoichiometry, consecutive max, half-life plot}, Q4 radical chain by SSA (Ch2 Ex 4–5 pattern), Q5 enzyme kinetics (Ch2 Ex 6 / Michaelis–Menten). Same five slots in AY22/23 and AY23/24.
3. **The finals carry all the transfer**: 24–32 marks per paper need a taught method applied to a new system (Diesel cycle; added autocatalytic step; two-chamber entropy; stoichiometric feed turning a rate law third order; reading power laws off a graph). Finals also reuse CA2 schemes (final AY23/24 Q3 = CA2 AY21/22 Q4 renamed).
4. **The hypothesis "a few skills unlock the paper" holds for CM2041, with a tail.** 32 skill slugs; the top 8 carry 451/750 marks (60%): thermo.rev-adiabatic (100), kin.chain-ssa, thermo.vdw-series, kin.enzyme, kin.order-from-data, kin.integrated-law, thermo.irreversible-adiabatic, thermo.kirchhoff. (Before AY21/22 was coded: 377/650.) The tail is mostly single-paper items in the finals plus short explain/recall items (Stern layer, Langmuir sketch, state vs path, meaning of a and b), which suit spaced retrieval.
5. **Explanation marks sit mainly in the thermo half** (CA1: 25 and 40 marks of "explain"). The expected answers are short and textbook-shaped.

Training implication (my inference, not yet tested): for the CAs, drilling every worked example and tutorial exercise to fluency covers nearly all the marks. For the finals, add a transfer drill per high-yield method: take the method and apply it to a system it wasn't taught on.

## Solution errors found (solutions are tutor- or student-made)
- Final AY22/23 Q1c: final line drops 1/γ. Q2: ∆H asked but never computed (≈ −294 J).
- Final AY23/24 Q1b: "∆H internal = 358 J" should be 19.25 kJ; the question says "copper" for iron blocks. Q2a: Cv not stated in the question text; the answer assumes 3/2 R.
- CA1 AY23/24 Q4: printed formula exponent γ should be 1/γ (numbers right). Q5: no worked solution (mine: −40.5 kJ/mol).
- CA2 AY23/24 Q2: k at 60 s is 1.17×10⁻², not 1.16×10⁻² s⁻¹.

## Coding questions still open
- `derive` vs `compute`: CM2041 derivations are scripted (SSA, series expansion), so they may train like computations. Keep separate until error data says otherwise.
- `variant` is generous where the method and structure match but the molecules differ (e.g. H2 + Cl2 vs H2 + Br2). Treated as variant only when the scheme is the same shape.
