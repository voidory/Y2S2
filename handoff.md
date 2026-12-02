# Y2S2 Finals Programme: Master Handoff (updated)

Original: `Y2S2_finals_programme_handoff.pdf` on branch `Updates-and-Instructions`, written in the claude.ai Project "Y2S2 Finals Prep" on 2 Dec 2026.
This version checks the original against the repository. Passages marked **[Updated]** replace what the original said; the original wording is quoted where it was wrong. Unmarked text is unchanged in substance.

## What changed, in short
- CM2031 has a full set of past papers (6 CA1, CA2 2022–2025, 5 finals). The original said it had none, and that is the biggest change.
- CM2041 thermodynamics files are present, so that open item is closed. "Formula recall isn't tested" holds only for the thermo half and Ch 3.
- The CM2062 final described in the original (critical reading of articles) is not what the only past paper shows. The format is unresolved and the module is parked.
- Files now live in this repository and Claude reads them directly. The claude.ai Project files and the "five files per message" workflow no longer apply.
- First CM2041 audit done (6 papers). Held-out set confirmed.

---

## 1. How to work with the user
- Act as a critical peer. Raise doubts as soon as you notice them and suggest a fix. If you disagree with a clear request, do it anyway and say that you disagree. Skip compliments.
- When you go beyond what was asked, say so and why. Ask only about real ambiguities, and only up front if the rest of the work depends on the answer.
- Say where each claim comes from: consensus, a named source, your own reasoning. Never invent references, quotes or numbers.
- Write in prose by default. Use structure only where it actually helps; the user dislikes heavily formatted responses. Pitch explanations at the level they've shown, not at a beginner.
- Background: NTU Y2 chemistry and biological chemistry major, minoring in philosophy and psychology. Previously studied quantum physics. A theorist by inclination who rates critical analysis as their strongest skill.
- Study history: in a previous semester, training only for exam fluency gave poor chemistry marks. Switching to depth-first study was then judged an overcorrection, because undergrad chemistry assessment rewards something else. This programme is meant to be the synthesis of the two. Known failure mode: spiralling into the course's broad theory instead of finding the minimal theory the exam actually uses.

## 2. The programme: spirit and refined principles
Original project description, in essence: reach near-ceiling finals performance by rigorously cutting and chunking the required skills, until a small set of well-trained chunks makes the paper easy. Learn theory only as far as the exam needs it, both to compute and to explain "what is thought to be" the relevant theory. Real exploration happens separately.

Refinements agreed in conversation:
- **The module defines what counts.** This is a claim about the assessment, not about chemistry. The user's standing critique of chemistry's theoretical standards is deliberately set aside; it is not evidence about what chemistry is.
- **Audit first.** Code past-paper questions by skill, marks, type and form. The claim that a few skills unlock the paper is a hypothesis the audit tests per module, not a premise. A long tail of recall needs a spaced-retrieval component.
  **[Updated]** Coding scheme as used: type = compute / derive / explain / recall / propose (`derive` added, because CM2041 has 10–14-mark derivations); form = variant / routine / twisted (`variant` added for a taught example or tutorial with the numbers or parameters changed, which turned out to be common). Full schema in `CLAUDE.md`.
- **Start from the questions; use the notes only to look things up.** Questions → skills → the minimal theory each skill uses. A piece of theory is in if some question's solution or expected explanation uses it; if deleting it loses nothing, it's out. This is the stopping rule against the spiral.
- **Rank theory by exam leverage.** First, principles that compress many question types into one. Second, conditions of applicability, where the paper tests transfer to unseen cases. Third, whatever explanation questions ask for. Drop unexamined derivations, foundational justifications and caveats that markers don't reward.
- **Firewall between fluency and exploration.** Fluency mode is the default. Tangents go into a one-line parking lot (`parking-lot.md`) and re-enter fluency time only if the audit shows they earn marks. Criticising the method itself is in scope; criticising chemistry's foundations is parked.
- **Mark-scheme honesty.** Where the expected explanation is a simplification or wrong, teach the version that scores, label it as the mark-scheme version, and add at most one line on what's off. Never present it as the truth.
- **Measurable targets.** The "top 99.999%" target stays in spirit but becomes an agreed score on held-out, timed, strictly marked papers. Stopping rule: once scores plateau at target, move the hours elsewhere.
- **Training:** worked example, then guided, then independent, then timed. Interleave chunks once each is stable, because choosing the right chunk is itself a skill. Triage drills: name the chunk each question needs without solving it. Space out reviews. Prefer real problems; label any Claude-written problem as Claude's.
- **Testing:** sit full timed papers. Classify every error as selection (wrong chunk), execution, recall gap, explanation gap, or time. Zero repeat errors; a recurring error means the chunk or how it's trained must change.
- **Held-out papers.** **[Updated, confirmed by the user]** Original: "hold out the most recent paper per module". Now: the most recent paper *of each kind* per module (final, CA1, CA2), because the midterms are separate assessments.
  - CM2041: final AY24/25, CA1 AY24/25, CA2 AY24/25.
  - CM2031: final AY24/25, CA1 AY25/26, CA2 AY24/25, plus the `CA1_*_Merged` compilations, which probably contain the AY25/26 CA1.

  Claude can audit these blind and report only tags and marks. (Claude saw the first sub-question of the CM2041 AY24/25 final while classifying files. The user has not, so the paper is still a clean mock for them. Claude won't write practice problems that resemble it.)
- **Accuracy.** Never invent exam content or mark-scheme wording. Say what each claim about "what the examiner wants" rests on. Compute numerical answers rather than trusting them. Flag uncertain chemistry, especially mechanisms and spectra.
  **[Updated]** This has already paid off: the solution files for CM2041 contain at least five errors (listed in `modules/CM2041/notes.md`).

## 3. The user's working plan (current)
- **Step 1, scope:** from the exam questions (and the notes only for lookup), work out which skills are tested and the minimal theory they need.
- **Step 2, chunk:** split into learnable chunks by type, co-designing how to study each type through a digital medium. Draw chunk boundaries around how questions use the material, not around lecture chapters.
- **Step 3, bridge:** identify which kind of skill-building turns knowledge into exam fluency, and build the programme around it. Development starts once a good first draft of what the programme should do exists. Suggestion: settle steps 2 and 3 together as one table mapping chunk type to training format.
- **Build window:** about one month (December 2026, before the semester starts in mid-January). Overengineering is acceptable. Reusability across semesters was raised, then deprioritised.
- **Execution.** **[Updated]** Original: "The user feeds a module's files about five per message", with the caveat to feed past papers first. Now all course files are on the `Sources` branch of this repository and Claude reads them directly. The ordering principle still holds for Claude's own reading: papers, then the audit, then only the lecture material the audit points to.
- **Split of work:** Claude handles judgement (coding questions, drafting chunks, marking); code handles bookkeeping (coverage, review scheduling, error statistics).
  **[Updated]** State lives in plain files on `main`: `manifest.csv` (every source file, classified, with held-out flags), `modules/<code>/audit.csv`, `modules/<code>/notes.md`, later `chunks.md` and `errors.csv`, plus a shared `parking-lot.md`.

## 4. Main focus: organic chemistry (CM2031) by pattern
The user's priority is to feel able to hold the organic concepts and study them effectively. The plan is to chunk reaction mechanisms by pattern, study them by pattern, and explore the reaction space by pattern. This fits the programme: patterns are the top-ranked kind of theory, a principle that compresses many question types. Supporting precedent: the University of Ottawa "Patterns of Mechanisms" curriculum (Flynn and Ogilvie, J. Chem. Educ., 2015), which teaches the electron-pushing formalism before any reactions and then groups reactions by governing mechanistic pattern. Caveat: the follow-up studies mostly measure expert-like organisation (e.g. Galloway, Stoyanovich and Flynn, Chem. Educ. Res. Pract. 2017; the card-sort study, Galloway, Leung and Flynn, CERP 2019). Whether the approach improves exam scores is unverified.
**[Updated]** Both Flynn papers named above (2015, 2019) are on `Updates-and-Instructions`. Not yet read in full for this update.

Design implications:
- **Translation layer, both directions.** The course is taught by topic: Ito, then Qiao. Map each lecture reaction to its pattern, and map a given substrate and reagent to the pattern that applies.
- **Two layers.** A grammar of mechanism patterns, plus a lexicon of reagents, conditions, selectivity outcomes and stereochemistry conventions. Patterns don't supply the lexicon, so it needs spaced retrieval.
- **Exam-shaped exploration.** Swap substrate, nucleophile or conditions within a pattern and predict the product and stereochemistry; this counts as practice. Asking where a pattern breaks beyond the course goes to the parking lot.
- **Keep CM2041 and CM2062 lighter.** CM2062 especially, since the user is already strong at its core skill.
  **[Updated]** CM2062 is now parked entirely (see §5). CM2041's audit suggests "lighter" is realistic: the midterms are almost entirely taught material.

## 5. Module intakes

### CM2031: Organic and Bioorganic Chemistry
| Component | Who | Weight | Notes |
|---|---|---|---|
| CA1 paper test | Ito Shingo | 20% | Week 5 (9 Feb 2026 last year), 1 h |
| CA2 paper test | Qiao Yuan | 20% | Around 6 April (7 Apr 2025), 1 h |
| Team problem-solving presentation | Both | 10% | In tutorial slots |
| Attendance (Wooclap) | | 5% | Spot checks |
| Final paper | Both | 45% | No make-up; 2 h, 5 questions (AY24/25) |

- Course outcomes: predict reaction outcomes (product, selectivity, stereochemistry), draw mechanisms, devise multi-step syntheses. Retrosynthesis is part of the course aims. Texts: Clayden 2nd ed., McMurry 8th ed. Runs once a year.
- The midterms are 40% and the same kind of paper as the final, so the programme must cover CA1 and CA2, not just the final.
- **[Updated] Materials.** Original: "Possibly incomplete: no Topic 2 or 3." Now: Ito's Introduction, Topics 1–6 (Topics 1, 2-revised, 3, 4, 5, 6 with answer versions), Topic 2.5, cyclohexane, cycloalkane stereochemistry; Qiao's Lectures 1–9, protecting-alcohols summary, Revision 2, Review 1 with answer key; five tutorials (Weeks 3, 5, 8, 10, 12). "All Reactions.docx" yields only headings as text; view it as pages. Summary sheets of unknown authorship: HSAB, SN_or_E, S_P_B_Name, Product_Flow; also "CM2031 Exam Practice Questions [Hard].docx".
- **[Updated] Past papers.** Original: "Gap: no past papers at all … the audit uses tutorials, topic notes with answers and the revision lectures as proxy questions. Getting past papers is a task in itself." This no longer holds:
  - CA1 (Ito): AY20/21–AY25/26, all with answers.
  - CA2 (Qiao): question papers AY22/23–AY24/25; answers AY21/22–AY24/25 (the AY21/22 question paper is missing).
  - Finals: AY20/21–AY24/25, all with answers.

  The proxy audit is dropped; audit the real papers. The finals' filenames carry `[Hard]` (to AY22/23) and `[Easy]` (AY23/24 onward). Who wrote those labels is unknown. If they mark a real change in format or lecturer, weight recent papers more.
- **[Updated]** All CM2031 papers must be read as page images: the text layer omits the structures.

### CM2041: Physical Chemistry (thermodynamics; kinetics, interactions, surfaces)
- **[Updated] Past papers.** Finals AY22/23, AY23/24, AY24/25 (held out), with tutor- or student-made solutions. Also CA1 AY21/22–AY24/25 (thermo) and CA2 AY21/22–AY24/25 (kinetics, Ch 1–2), which the original didn't mention.
- AY22/23 structure: two halves. Thermodynamics: Q1, Diesel cycle, 30 marks (work and entropy change per step, efficiency derivation 14 marks); Q2, irreversible adiabatic expansion, 20 marks. Kinetics, interactions and surfaces (Goto): Q3, steady-state approximation on a Lindemann-type mechanism with an autocatalytic step, 20 marks; Q4, dipole-dipole potential derivation, 10 marks; Q5, contact angle from Young's equation plus two short explanations, 20 marks.
- The original noted the dropped 1/γ in AY22/23 Q1(c). Confirmed, and more errors were found (see `modules/CM2041/notes.md`).
- **[Updated] Formula appendix.** Original: "The formula appendix is printed in the paper, so formula recall isn't tested." Partly wrong. The lecturer's Ch 3 appendix file states: no appendix in CA2; no appendix for Ch 1, 2 or 4 in the final; the Ch 3 appendix is attached to the final. So recall *is* tested for kinetics formulas and Young's equation. The thermo half and CA1 print the thermo appendix (`Formula.pdf`). The same file lists the only examinable Ch 3 derivations: charge–dipole and dipole–dipole.
- **[Updated] Thermodynamics files.** Original: "Thermodynamics lecture files were removed … Re-upload them, or confirm 26S2 drops thermodynamics." The four thermo lectures (I–IV), the General Introduction, and the thermo tutorials and exercises are present on `Sources`. Item closed. Whether 26S2 keeps thermodynamics is still unconfirmed, but nothing suggests it doesn't.
- **[Updated] First audit result** (6 papers, 650 marks; details in `modules/CM2041/notes.md`):
  - The midterms contain no transfer. CA1 reuses a tutorial exercise word for word each year (30 marks). CA2 follows a fixed five-slot template.
  - The finals carry 24–32 marks of transfer per paper and reuse CA2 schemes.
  - The top 8 of 31 skills cover 58% of marks, so "a few skills unlock the paper" holds, with a tail of short recall and explanation items.
- "This is the cleanest module for chunking and the best first audit." Confirmed.

### CM2062: Chemistry and Biological Chemistry Laboratory 2 — **[Updated] parked**
- Assessment: in-lab performance 30%, lab reports 30%, final 40%. Must complete 8 of 9 experiments to sit the final. Instructor (AY25-26): Assoc. Prof. Loh Zhi Heng.
- **[Updated] Final format unresolved.** The original said: "The final is critical reading, not computation: short research articles using related techniques." That description comes from the AY25-26 course outline. The only past paper (AY24/25, scanned library copy) is different:
  - 35 MCQs (70 marks) grouped by experiment, mostly computation and lab-manual data processing (Λ₀ extrapolation, Nernst, ISE calibration, Beer–Lambert, particle in a box, Gaussian input geometry, bomb-calorimetry ΔT extrapolation, HPLC retention vs pKa);
  - two short-answer questions (30 marks) on quinine fluorescence, contact angle/CMC, bomb calorimetry and indicator pKa.

  All nine experiments appear. The user has parked CM2062 until the format is known.
- Techniques: Gaussian computational chemistry; bomb calorimetry; conductivity and electrochemical cells; absorption spectroscopy of conjugated dyes; fluoride ISE; spectrophotometric indicator pKa; halide quenching of quinine fluorescence; surfactant CMC by contact angle; HPLC.
- Working chunk hypothesis (for the article format): per technique, what it measures, its key fit and that fit's assumptions, failure modes and controls, and what the data can and cannot support; plus general critique moves and an answer format matched to marks. (If the AY24/25 format holds instead, the chunks are per-experiment computations, several shared with CM2041.)
- **[Updated] Files.** Original: "All CM2062 files were removed from the project; re-upload the past paper and lab manual." The past paper, lab manual, course outline and lab guidelines are on `Sources`.
- Open question: is the 60% coursework in scope? Course policy: the first draft is the student's own and AI only refines it, with a declaration; copying a senior's report counts as plagiarism.
  **[Updated]** `Sources` contains finished reports, notebooks and evaluations for Labs 1–9 under one named student. Whose they are is unconfirmed. If they are a senior's, they fall under that plagiarism rule and should not be mined.
- Theory sources for critique: CM2041, and CM2011 (analytical chemistry, taken in Y2S1, not examined this semester). Pull in only the CM2011 parts an audit shows are needed.

## 6. Files and state
**[Updated]** Original: project docs in the claude.ai Project (`claude/finals-programme-instructions.md`, three intake files), with project storage about 45% full. Those live in the claude.ai Project, not here, and this file supersedes them. The repository layout:
- `Sources` branch: raw course files (read-only).
- `Updates-and-Instructions` branch: the original handoff PDF and the two Flynn papers.
- Working state (`claude/…` branch, to be merged to `main`):
  - `CLAUDE.md` (operating rules), this `handoff.md`, `manifest.csv` with `tools/build_manifest.py`;
  - `modules/CM2041/{audit.csv, notes.md}`, `modules/CM2031/notes.md`;
  - `parking-lot.md`.

## 7. Open items and next steps
- ~~Confirm whether removing the CM2041 thermodynamics files was intentional.~~ Files present.
- ~~Find CM2031 past papers and any missing Ito topics.~~ Found; the only gap is the CA2 AY21/22 question paper.
- Decide whether CM2062 coursework is in scope (parked with CM2062). Confirm whose lab reports are on `Sources`.
- For each module, settle: exam duration (partly known from the papers), choice of questions, dates, lecturer changes for 26S2, current standing.
- Who labelled the CM2031 finals `[Hard]`/`[Easy]`?
- Diagnose concretely why the earlier fluency-only attempt failed, and design against it. Needs the user's examples of lost marks.
- Draft the chunk-type → training-format table, starting with organic chemistry (grammar and lexicon). CM2041's audit already suggests two formats: drill-to-fluency for variant/routine items, and transfer drills for the finals' twisted items.
- ~~First audit: CM2041 AY22/23 and AY23/24, holding out AY24/25.~~ Done, plus CA1 ×2 and CA2 ×3. Remaining: CA1 AY21/22 (scan). Next: the CM2031 audit, on the real papers.
- Optional validation, suggested by Claude: run CM2011 (already examined) through the audit and check the predicted chunks against the exam the user actually sat.
