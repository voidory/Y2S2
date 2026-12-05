# Design round 5: Forms, the CM2041 representation — v1 (5 Dec 2026)

Built file: `app/prototypes/round5/forms.html`, one offline file. Source: `app/prototypes/round5/forms/`.
The organic direction (Atlas, round 4) is locked in, as the user decided on 5 Dec.

## The user's idea
Show the equations next to the topic name. Playing with an equation then shows which form, or which angle of it, the question needs.

## Verdict: keep the target, move the handle
**The target is right.** Choosing the form is where CM2041 marks go, and selection is a trainable skill:
- Experts sort problems by principle, novices by surface (Chi, Feltovich & Glaser 1981).
- Making novices do a principle → conditions → procedure analysis before solving shifted how they sorted problems toward experts' sorting and improved their solving (Dufresne et al. 1992; Mestre et al. 1993).
- Sorting tasks can also teach, not only assess (Mason & Singh 2016).
- The cue that picks the approach is the situation, not the formula (Savelsbergh, de Jong & Ferguson-Hessler 2011).

**Three parts of the idea don't fit the evidence or this course.**
1. **Equation next to topic name puts the formula first.**
   - That is the entry point of "recursive plug-and-chug", where symbols are used without their conditions (Tuminaro & Redish, as summarised in Kustusch et al. 2014).
   - Physical-chemistry students already struggle to read meaning off expressions (Becker & Towns 2012; review: Bain et al. 2014).
2. **It ignores what each paper gives you.**
   - The thermo formula sheet is printed with CA1 and the final. Every thermo compute row in the audit is marked "appendix". So recalling thermo equations is barely tested; picking the right line, and chaining two lines, is.
   - Kinetics has no sheet (lecturer's note). So an equation shown beside its name would remove the recall that CA2 and half of the final test.
3. **Manipulating the algebra is the wrong skill to drill.**
   - The evidence for dynamic algebra tools (Graspable Math, "From Here to There!") is for school-age learners of algebra moves (Chan et al. 2022; Ottmar & Landy 2016). Even there, concreteness fading suggests the manipulation should be withdrawn over time.
   - Your algebra is not the bottleneck in the audit. Your marks are lost in choosing the form and in multi-step derivations.

**The largest block of marks is not "pick a form".**
- Steady state, chains, enzymes and limiting cases carry about 160 of 650 audited marks. These are derivations, step sequences, not single equations.
- The best-supported representation for those is a worked example with subgoal labels: steps grouped and named (Catrambone 1998; also in chemistry, Margulieux et al. 2018).
- It works best when steps are presented one at a time (Atkinson & Derry), then faded to independent practice.

## The proposal (built in the sample)
1. **A family is a condition tree.**
   - The parent principle sits at the top. Its forms sit below, each labelled with the conditions it needs and whether it is on the sheet.
   - When a form is on the sheet, its line is quoted exactly as printed. When it is not, the card says what to combine.
2. **The situation is a sentence, and its blanks are the conditions.**
   - Example: "A perfect gas changes state [reversibly] [adiabatically]."
   - Setting the blanks lights the forms that apply. Clicking a form sets the sentence to its conditions, so it works in both directions.
   - This is your "play with it to see which form", moved from the algebra to the conditions, which is where the choice is actually made.
3. **Triage: read the situation, don't solve it.**
   - A stem appears ("sealed in a rigid steel vessel"). You set the sentence, then check.
   - The feedback marks the cue words in the stem and maps each one to its condition. Then it shows the form.
   - For recalled families, the form is covered until you have written it on paper.
   - Each attempt is logged, so a wrong pick counts as a selection error.
4. **Graph ↔ equation for rate laws.** Each integrated law carries its straight-line plot and slope, because order-from-data (48 marks) is read off plots. Building and reading graphs helps students link the maths to the physics (Van den Eynde et al. 2022).
5. **Steady state is a ladder.**
   - Six subgoal labels in the gutter, one derivation step per rung.
   - Show it all at once, one step at a time, or only after you write each step.
   - Switching mechanism (the HBr chain ↔ A ⇌ I → P) keeps the labels and changes the algebra, which is the point of subgoal learning.
6. **Same design language as Atlas.** Bone and ink, one action colour, a sentence dock whose words are the controls, and no cards or pills.

## What the sample contains
- **First law:** 6 forms and 6 triage stems.
- **Entropy:** 8 forms and 7 stems.
- **Rate laws:** 5 forms and 5 stems.
- **Steady state:** 2 ladders. HBr is lecture Example 5, with steps written by Claude and the algebra re-derived. The pre-equilibrium ladder is a Claude-written item.
- **Where the content comes from:**
  - Sheet names are quoted from `Formula.pdf`.
  - The triage stems are Claude-written and labelled as such.
  - The slip lines are the existing named slips in `app/src/slips.js`.
- **Checks run:**
  - every stem's answer and every form's conditions refer to real sentence options;
  - every cue word appears in its stem;
  - no console errors, no external requests and no horizontal overflow at 1440, 1366 and 390 px.

## Not in the sample (on purpose)
- **The real-gas derivations** (vdW → virial, Boyle temperature, 55 marks). They would get a ladder like steady state's.
- **Enzymes:** a third ladder, using the same labels.
- **Numbers.** The numeric drills already exist in the app. The sample covers selection and derivation only.
- **Explanation items** (65 marks). They suit spaced retrieval, not a representation.
- **Tracking.** There is no scheduler wiring; triage results only go to localStorage.

## Weak points (my view)
- **The sentence can give the answer away.** Once the sentence is set, the matching form follows mechanically. The skill being trained is reading the stem into the sentence, so triage hides the forms until you check. In map mode the sentence is a lookup aid, not practice.
- **Entropy's "what changes" blank has 7 options.** That is a long menu. It may need splitting into "what changes" and "how".
- **The stems are mine.** Real tutorial and past-paper stems (not held out) would be better triage material, and would need the private pack.

## Decisions for you
1. Is this the CM2041 structure to build out (real-gas and enzyme ladders, the rest of the families)?
2. Should triage stems come from the tutorial sheets and the non-held-out papers? They are private, so they would load in the browser only, like the past-paper pack.
