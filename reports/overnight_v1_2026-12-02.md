# Overnight work — v1 (2 Dec 2026)

You asked for non-UI work while you slept. Everything below is committed and pushed on `claude/admiring-goldberg-vqqo9o`. Nothing was merged to `main`.

## Done
1. **RDKit check for CM2031.** RDKit works for everything the CM2031 drills need: marking drawn answers with part credit (exact / stereo wrong / regio wrong / wrong compound), drawing molecules, finding atom positions for curved arrows, and reaction templates that generate fresh examples. Recommended set-up: draw structures at build time; load the 7.4 MB library only for drawing drills. Report: `reports/rdkit-spike_v1_2026-12-02.md`.
2. **22 new CM2041 items; every chunk now has items.**
   - K5 radical chains (67 marks): 7 items, using the lecturer's convention (initiation 2k₁, termination 2k₄). They include Examples 4 and 5 from the notes, whose derivations are left blank there (solutions mine), and one deliberately twisted variant.
   - K3 (3 items), T5 (4, including the irreversible Carnot cycle from the notes and an Otto cycle as a transfer item), S2 (4: the two derivations the lecturer says may be examined), S3 (4).
   - Every rate law and both dipole derivations were checked symbolically with sympy. The new number generators were checked against values computed independently in Python.
3. **Scheduler fix.** Pressing **Skip** used to bounce between the same two chunks forever. Skipped items are now set aside for the session. A browser test found it; a unit test now guards it.
4. **CM2031 reagent lexicon: 130 entries,** covering Ito Topics 1–6 and Qiao L1–9.
   - Each entry has the reagent, the change, the selectivity rule, an example reaction, where it appeared in the audited papers, how the keys mark it, and flags where a key looks wrong.
   - Every example passes RDKit. Ring cis/trans claims are checked in 3D, and that check caught two of my own stereo mistakes, now fixed.
   - Where a lecturer's notes differ from the usual textbook account, the lexicon follows the notes and says so (see below).
   - Read it in `modules/CM2031/lexicon.md`.
5. **CM2041 thermodynamics exercises: 47 answers computed** (`modules/CM2041/exercises.md`).
   - Sources: the first- and second-law sheets and Tutorials I–III.
   - The given solutions agree everywhere they exist.
   - Found: they omit 2.14(a)'s final pressure (129 kPa) and 2.15(a)'s work (−465 J), and 2.18(a)'s working has a typo.
   - Tutorial II Q2's data aren't self-consistent, so both readings are given. Ask the tutor which is intended.
   - 2.10(a) and 2.15(a) are the ones CA1 reused word for word.

## Things the lecturers teach that I would have got wrong
- **Ito's notes treat LiBEt₃H as a bulky hydride:** 4-tert-butylcyclohexanone gives the axial (cis) alcohol, 96:4. Finals AY20/21 and AY21/22 test exactly this.
- **Ito's notes: NaBH₄ on cyclohexenone gives only the saturated alcohol (0:100);** LiAlH₄ gives the allylic alcohol (85:15).
- **Ito's own hydride table says BH₃ reduces aldehydes too,** yet the AY20/21 key has BH₃ spare a CHO. Flagged in the lexicon.
- **Qiao's map shows cyanide adding 1,4 to cyclohexenone.** So the CA2 AY23/24 key's 1,4-addition follows his teaching, though it applies it to an enal, where 1,2 is usual.

## Corrections
- **Your semester.** I told you mid-way that your semester is Jan–May 2026. That was wrong: the materials include the AY25/26 CA1 with answers, so last year's run is complete, and you're most likely taking the module in Jan–May 2027. The 2026 dates on Qiao's slides (CA2 on 7 April, a "30 min test, TBD", covering lectures 1–6) are last year's. They show the CA2 format can change, so confirm this year's in week 8.
- **My hand-written stereo was wrong 3 times out of about 20 tonight** (one RDKit test pair, two lexicon examples). All three were caught by machine checks. Running every stereo structure through RDKit is now a rule in `CLAUDE.md`.

## Decisions waiting for you
1. **The repo is still public.** That includes `Sources` and now this lexicon and the exercise answers. Make it private, or tell me you accept that? GitHub Pages waits on this.
2. **Blind audit of the held-out papers** (you said yes). To keep my working context clean, the safest way is a subagent that reads them and reports only tags and marks. Your setup asks me not to start subagents unless you ask, so: may I?
3. **Bringing the lexicon into the app** (drawing, lexicon drills) is interface work, so it waits for you.

## Suggested next steps (no interface work)
- Turn the CM2041 tutorial exercises into reference items: the app shows "exercise 2.10(a)" plus my computed answer, and you read the question from the sheet. No question text would be copied.
- Draft CM2031 lexicon drills as data, Ito Topics 1–4 first for CA1: reagent → product, and product → reagent.
- Read Qiao's lecture slides properly (tonight I only used his reaction maps and a keyword scan) to check every lexicon entry against what he actually draws.
