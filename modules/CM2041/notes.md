# CM2041 — module notes

## Structure (from the papers in Sources)
- **CA1** (Feb, 60 min, 100 marks): thermodynamics half (gases, first law, thermochemistry). Four papers: AY21/22 (scan, no answers) to AY24/25.
- **CA2** (Apr, 90 min, 5 questions): kinetics, Ch 1–2 (Goto). Four papers AY21/22–AY24/25; solutions are scans.
- **Final**: two halves, 50 marks each. Thermo half has the printed formula appendix (`Formula.pdf`); kinetics/interactions/surfaces half (Goto).
- Weights and exam duration: not yet confirmed (open item from handoff).

## Lecturer scope statements (primary sources, use these over inference)
- `25S2 CM2041 Chapter 3 Appendix.pdf`: no appendix in CA2; **no appendix for Ch 1, 2 or 4 in the final**; Ch 3 appendix is attached to the final.
  So the handoff's "formula recall isn't tested" holds only for the thermo half and Ch 3. Ch 1, 2, 4 formulas must be recalled.
  Young's equation is not in the Ch 3 appendix either.
- Same file: of the Ch 3 expressions, **only charge–dipole and dipole–dipole derivations "may be examined"**. Everything else in Ch 3 is use-only.
- `25S2 CM2041 Revision for Chapters 1 and 2.pdf`: wrong unit −1 mark; wrong significant figures −1 mark (sig figs follow the data given).

## Pilot audit: final AY22/23 (see `audit.csv`)
- 100 marks: compute 45, derive 44, recall 6, explain 5. (Q5b counted as recall.)
- Form: variant 39, routine 37, twisted 24 (Q1c 14, Q3d 5, Q3e 5).
- At least 39 marks (Q2 20, Q4 10, Q5a 9) are taught examples or tutorial exercises with the numbers or geometry changed.
  If this holds across papers, the worked examples and tutorials are the question bank, and "variant" items are the cheapest marks to lock in.
- Twisted marks sit in derivations that apply a taught method to a new system (Diesel cycle; added autocatalytic step). The chunk there is the method, not the system.
- Solution errors found: Q1c drops 1/γ in the final line; Q2 never computes ΔH (≈ −294 J).

## Coding questions to settle after the next paper
- Is `derive` worth keeping apart from `compute`? On this paper the derivations are scripted (SSA, series expansion), so they may train like computations.
- Granularity of skill slugs: `kin.ssa` covers 3a, 3b, 3d. Fine unless the errors differ.
