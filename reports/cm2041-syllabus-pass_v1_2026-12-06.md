# CM2041 syllabus pass, v1 (6 Dec 2026)

Seven notes-only chunks now sit next to the audited ones. They cover material the notes teach and practise, but no
open paper examines. Pack: `app/content/cm2041-notes.json` (21 Claude-written items, 9 new number generators with slips).

## The rule (mechanical, fixed before choosing)
A notes section becomes a candidate if it has a worked example, or an exercise with an answer. A candidate becomes a
notes-only chunk if no `audit.csv` row cites any of its examples in `taught_at`. The rule ignores lecture text that has
no example or exercise: if the lecturer never practised it, nothing shows how it would be asked.

| chunk | notes basis |
|---|---|
| K8 Rates by species and units of k | Goto Ch 1 Examples 1–2, units slide p 28 |
| T7 Partial derivatives of equations of state | Thermo I Examples 3–8 |
| T8 Heat capacities | Thermo II Examples 3 and 9 |
| T9 Standard reaction enthalpy and entropy | Thermo II Example 10, Thermo III Example 5 |
| T10 Gibbs energy and equilibrium | Thermo IV Examples 1–6 |
| S5 Dipole moments and polarisability | Goto Ch 3 pp 8–9, Examples 1–2 |
| S6 Solution, colloid or suspension | Goto Ch 4 pp 2–4 ("Classify them!"), p 15 |

Excluded by the rule (taught, but with no example or exercise): the BET isotherm (one figure), the hydrophobic effect,
hydrogen bonding, double-layer models, micelles, and non- and uncompetitive inhibition.

## How the items differ from the notes
The user asked for questions that test the same content in a similar, but not identical, form. Each item either
runs a notes example backwards or applies it to a new case:
- Ex 9's ΔH at constant pressure becomes ΔU at constant volume.
- Van't Hoff is solved for K₂, not ΔH.
- K is found from ΔrG°, not the other way round.
- The induced dipole is found from the field, not the field from the dipole.
- An alkane's ΔfH° is found from its ΔcH°.
- Water's dipole is found from partial charges (the notes use formamide).
- The equations of state are new: p(V_m − b) = RT, and the truncated virial.
- Classification is by particle size, not by photos.

All numbers are computed (`app/test/items.test.mjs` holds the Python reference values). The notes contain one slip, in
Thermo II Ex 9: 0.365/2 where 0.366/2 is meant. The items don't copy it.

## Weight
Each chunk is weighted as 4 marks. That figure is nominal and there is no evidence behind it. For comparison, the
smallest audited chunk is S2 at 10 marks. Notes chunks are left out of every "audited marks" tally on the practise page.
They also show "notes only: on no open paper". The scheduler still serves them: unseen chunks count as fully overdue,
and the weekly floor applies, so each one comes up without crowding out the audited chunks.

## Contamination note (read this)
The held-out blind audit (`reports/heldout-blind-audit-CM2041_v1_2026-12-03.md`) names five skills that the open papers
never examined. I had read that report before running this pass. The rule above was written so that this knowledge
could not steer the choice, but it was written by someone who knew. How the rule's output compares with those five skills:
- **Picked up:** partial derivatives (T7). Heat capacity (T8) is close to calorimetry.
- **Missed:** the cycle diagram, BET and the hydrophobic effect.
- **Added:** five chunks not among the five.

Some of the CM2041 mock's score will therefore not be blind. Practice on T7 and T8 will raise scores on held-out parts
worth up to 30 of 300 marks. Read the mock with that in mind. The cleaner fix would be to drop T7 and T8 until after the
mock. I have not done that: the rule picks them up on its own terms, and a real student would study them too. The
decision is yours.
