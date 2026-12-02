# Chunks and skillsets: state, and what it means for the app — v1 (2 Dec 2026)

Basis: the CM2041 audit (`modules/CM2041/audit.csv`, 6 papers, 650 marks) and the corrected handoff (v2).
Where a line is my inference rather than something the audit counted, it says so.

## Bottom line
- **No chunk library exists yet.** What exists is 31 candidate skills for one module, CM2041, taken from real papers. CM2031, the priority module, has not been audited, and CM2062 is parked.
- **CM2041 compresses well.** The 31 skills merge into 17 chunks of 6 kinds, and 8 skills carry 58% of the marks.
- **The app's core can be built now because it doesn't depend on the module**: item bank, tagging, attempt log, error classes, scheduler.
- **CM2041 justifies two module-specific features**: a generator that produces fresh numbers for computation questions, with the answers checked by code, and stepwise checking for scripted derivations.
- **Hold off on anything shaped by organic chemistry** until CM2031 is audited. How you enter a mechanism into the app is the biggest open design question, and only that audit can settle it.

## 1. State of the chunks

| module | state | evidence |
|---|---|---|
| CM2041 | 31 candidate skills → 17 proposed chunks (below); not yet written up as chunk cards | 2 finals, 2 CA1, 3 CA2 coded; CA1 AY21/22 not coded; AY24/25 held out |
| CM2031 | design hypothesis only: pattern grammar + reagent/selectivity lexicon (handoff §4) | none yet; 5 finals, 6 CA1, 3 CA2 available |
| CM2062 | parked | exam format unresolved |

### CM2041: proposed chunks
Marks are totals across the 650 audited marks. "Form" is the share of those marks that are variant / routine / twisted (V/R/T).

| # | chunk | marks | V/R/T | kind |
|---|---|---|---|---|
| K5 | radical chain mechanisms by SSA (add the radical equations: initiation = termination) | 67 | 27/40/0 | scripted derivation |
| K6 | enzyme kinetics (Michaelis–Menten; competitive inhibition) | 50 | 25/25/0 | scripted derivation |
| K2 | reaction order from data (initial rates, half-life trend, linear plots) | 48 | 0/48/0 | data → model |
| K1 | integrated rate laws and half-lives, any order | 46 | 0/38/8 | computation (formulas not given) |
| K4 | single-intermediate SSA + limiting cases | 43 | 6/27/10 | scripted derivation |
| K3 | pressure stoichiometry at constant V | 20 | 20/0/0 | computation |
| K7 | consecutive reactions: time of maximum [B] | 16 | 0/16/0 | scripted derivation |
| T1 | first-law bookkeeping: reversible/irreversible adiabatic, per-leg w, q, ΔU, ΔH | 88 | 80/8/0 | computation |
| T6 | thermo explanations (state vs path, meaning of a and b, real-gas pressure, U and structure) | 65 | 0/65/0 | short explanation |
| T3 | real-gas series (vdW → virial; Z; Boyle temperature) | 55 | 30/25/0 | scripted derivation |
| T2 | entropy of processes (heating, isothermal, phase transition, heat transfer, two-chamber) | 43 | 0/28/15 | computation |
| T4 | Kirchhoff's law | 35 | 35/0/0 | computation |
| T5 | cycle efficiency derivation | 14 | 0/0/14 | transfer |
| S1 | Young's equation; surface-tension force balance | 20 | 15/5/0 | computation (Young's equation not given) |
| S3 | interaction power laws (read off graph; London explanation) | 15 | 0/6/9 | explanation / transfer |
| S4 | surfaces recall (Stern/diffuse layer, Langmuir sketch, why droplets are spherical) | 15 | 0/15/0 | recall / explanation |
| S2 | dipole multipole derivation (charge–dipole, dipole–dipole) | 10 | 10/0/0 | scripted derivation |

Totals: kinetics 290, thermo 300, interactions/surfaces 60. Each audit skill maps to exactly one chunk, and the V/R/T split is computed from `audit.csv`. T1's 88 marks include the 20-mark irreversible-adiabatic question, which also contains an entropy calculation.

### What the numbers say
- **CAs: 450 marks, of which 197 variant, 253 routine, 0 twisted.** Every CA mark is a taught method applied as taught, and 44% are taught items with the numbers changed. Two CA1 questions reuse a tutorial exercise word for word.
- **Finals: 200 marks, of which 51 variant, 93 routine, 56 twisted.** Transfer is a final-exam phenomenon, about 28% of each final.
- **By type, over all 650 marks:** compute 294, derive 261, explain 85, recall 10. Pure recall is rare, but recall is hidden inside computation: the kinetics formulas and Young's equation aren't printed on the paper.
- **The evidence is thin in places.** Chapters 3–4 (interactions, surfaces, self-assembly) appear in only two finals (60 marks), and lecturer changes for 26S2 are unknown. Treat the S-chunk weights as provisional.

## 2. Chunk kinds and how to train them (draft of the step 2–3 table)
This is my proposal, built from the CM2041 kinds only. CM2031 will add kinds (mechanism drawing, product prediction, synthesis planning) that this table doesn't cover yet.

| kind | CM2041 chunks | training format | what checks the answer |
|---|---|---|---|
| computation | K1, K3, T1, T2, T4, S1 | worked → fresh-number variants → timed; then mixed sets | code: computes the answer, units, significant figures (each wrong one costs a mark) |
| data → model | K2 | given a table: choose the plot, fit, state the order and k | code: fits, r², k |
| scripted derivation | K4, K5, K6, K7, T3, S2 | step scaffold (write each d[X]/dt → apply SSA → combine → solve → limiting case), then the scaffold is removed | final expression checked symbolically (e.g. sympy); steps marked by Claude |
| transfer | T5, parts of T2/K1/S3 (all 56 final-only twisted marks) | apply a known method to a system it wasn't taught on, e.g. Diesel → Otto → Brayton cycles | Claude writes the problem (labelled), code computes the answer |
| short explanation | T6, S3, S4 | model answers → retrieval from blank → write within the word limit | Claude marks against key points |
| formula lexicon | formulas not printed: integrated laws, half-lives, Young's equation, SSA conventions | spaced-repetition cards | self-check / code |
| triage (all kinds) | every audited item | see the question, name the chunk without solving it | code, from audit tags |

## 3. What this means for the app

### Build now (doesn't depend on the module)
1. **Item bank.** Each item is a real question part with its source, marks, chunk and form, taken from `audit.csv` and `manifest.csv`.
   - Missing data: tutorial exercises and worked examples aren't catalogued as items yet. The audit shows they are what the CAs reuse, so cataloguing them is the next data task.
2. **Attempt log with the five error classes** (selection, execution, recall, explanation, time), plus a "repeat error" flag.
3. **Scheduler**: spacing plus interleaving once a chunk is stable, with priority weighted by marks (the "marks" column above).
4. **Coverage view**: which chunks are drilled, stable, or timed-ready, weighted by marks.
5. **Triage drill.** Cheapest high-value feature: the audit tags already contain the answers.

### Build next (CM2041-specific, justified by the audit)
6. **Generator for computation chunks.** It's worth it because the CAs reuse taught items with changed numbers. Each template is parameterised from a real item, and code computes the answer, units and significant figures. This follows the "compute, don't trust" rule; the solution files had six errors in six papers.
7. **Derivation checker**: compares the final expression symbolically, so marking doesn't depend on algebra being written one particular way.
8. **Transfer drill pack** for the finals' twisted share. Problems are written by Claude and labelled as such; answers are computed by code.

### Wait for the CM2031 audit
9. **Mechanism input.** Drawing curved arrows and structures is the organic core skill, and nothing above handles it. The realistic options:
   - paper plus a photo, marked by Claude;
   - an embedded structure editor (e.g. Ketcher/JSME);
   - name-the-pattern and predict-the-product questions only.

   Which one depends on how much of CM2031's marks are drawing versus prediction versus synthesis. Only the audit can tell.

### Decisions for you
- **Platform.** Three options:
  - plain files plus Claude sessions, with no app;
  - a web page (Artifact) with a shared database, reading the repo data;
  - a local app.

  My recommendation: keep the data as files in the repo whatever you choose, so the platform can change. Then start with a thin web page for drills and logging, and leave the marking to Claude.
- **Order of work.** CA1s come first in the semester (CM2031 around 9 Feb, CM2041 in February). That argues for CM2041 thermo chunks (T1, T3, T4, T6) and the CM2031 Ito audit before anything else.

## 4. Doubts worth keeping in view
- **Drilling reused items is close to the fluency-only approach that failed before.** The audit says it would carry the CAs, but the finals' roughly 28% transfer share is where it would fail. So transfer drills (row 8) belong in the first version, not later. This is an inference; the diagnosis of what went wrong last time is still missing and would sharpen it.
- **The variant pattern comes from two to three years per paper type.** A lecturer change for 26S2 could break it. The held-out AY24/25 papers are the test, and a blind audit of them would show whether the pattern held one more year without spoiling them as mocks.
- **The 17 chunks are my grouping.** Error data may split or merge them, for example if K4 and K5 fail differently. The audit slugs stay underneath, so regrouping is cheap.
