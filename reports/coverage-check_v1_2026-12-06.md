# Coverage check, v1 (6 Dec 2026)

The question: are all the provided questions, and all the mechanisms drawn in the notes, already in the app?
Answer: **all the past papers are; most of the rest is not.**

## Method and how sure
- **Questions:** compared `manifest.csv` with the sources of every app item. Past papers were checked part by part against
  both audits (rows and marks). Certain.
- **Mechanisms:**
  - Rendered every page of the Ito answer notes (T1–T6, plus T2.5), Qiao L1–L9, revision 2, Review 1 key and the five
    tutorials. That is about 600 pages, 12 per tile, at 40 dpi.
  - Listed every page that shows curved arrows doing chemistry (not resonance only).
  - At that resolution I can miss a small arrow inside a busy slide, or tell resonance arrows from mechanism arrows
    wrongly. I'd expect the list to be about 90 % complete.
  - I did not re-read the blank Ito notes where an answer version exists.
  - Held-out files were not opened.

## 1. Provided questions

| source | in the app? |
|---|---|
| CM2041 past papers (7 open papers, 53 parts, 650 marks) | yes, every part and every mark |
| CM2031 past papers (12 open papers, 181 parts, 558 marks) | yes, every part and every mark |
| CM2041 CA1 AY21/22 (question paper, no solutions) | **no** |
| CM2041 tutorials I–III, 1st/2nd-Law exercise sheets (47 answers computed in `exercises.csv`) | **no**: catalogued, not turned into items |
| CM2041 Revision for Ch 1–2 + Solution 8 (20 pp) | **no** |
| CM2041 worked examples in the notes | partly: the 7 notes-only chunks ask them another way; the examples themselves are not items |
| CM2031 tutorials 1–5 (10 questions: synthesis, product prediction, 2 mechanisms; no answers given) | **no** |
| CM2031 Review 1 + key (CA2 debrief items, pKa ranking, 10 MCQs with answers) | **no** |
| CM2031 revision 2 (CA2 AY25/26 debrief with marking notes, 9 MCQs with answers) | **no** (only Q9 is cited, as a basis) |
| `Exam Practice Questions [Hard].docx` (4 parts: LiBEt3H, double reductive amination, a 4-box aldol scheme, alkyne/Birch) | **no** |
| In-lecture quizzes (Wooclap) and "home practice" slides, both lecturers, ~40 items | **no** as items; their reactions are mostly in the lexicon drills |
| `All Reactions.docx` | not questions: Qiao's reaction maps, already used for the lexicon |

Two cautions before any of this goes in:
- Some Review 1 and `[Hard]` items look lifted from exam papers. Review 1 p17 shows "Question 4 (a) … (5 marks)". Neither
  file says which paper. If one is the held-out CA2 AY24/25 or final AY24/25, adding it would unblind a mock. I can't
  check without opening the held-out paper. Your call: open a held-out paper only to compare, or add these files only
  after the mocks.
- The tutorials and most quizzes have no key. Their items would be `basis: claude`.

## 2. Mechanisms drawn in the notes

### Already in the app (25)
SN2, SN1, E2, SNi (SOCl2/ether), Mitsunobu, HX addition, acid hydration/E1, epoxidation, both epoxide openings, nitration,
SNAr, benzyne, NaBH4, Grignard addition, acid α-bromination, aldol, Claisen, Michael. Also, from past-paper keys:
Robinson, Wittig, kinetic enolate alkylation, Smiles rearrangement, polyketide ×2.

### Missing, by examinability

**A. In scope, drawn with full arrows in the notes, and the kind of thing a final asks (about 35):**
- **Ito T1** (all seven added on 6 Dec, after this report; on the learn page and as drills):
  - amine over-alkylation (p23)
  - Gabriel synthesis (p24)
  - tosylation + SN2 (p27)
  - acyl substitution via the tetrahedral intermediate (p28)
  - SOCl2/pyridine (p29)
  - PBr3 (p31)
  - SN1 of t-BuOH + HBr (p44)
- **T2.5** (6 Dec: Hg(II) hydration and acetylide SN2 added. Alkyne hydroboration has no arrows in the notes (p12 shows only enol → ketone), so nothing was added. Na/NH3 added 7 Dec, see C2):
  - Hg(II) hydration + tautomerism (p11)
  - alkyne hydroboration → enol → ketone (p12)
  - Na/NH3 reduction of an alkyne (p16; T5 p37)
  - acetylide SN2 (p19)
- **T4** (all three added on 6 Dec; the hydroboration one is the B–H addition step only, as in the notes):
  - bromonium dibromination (p3)
  - hydroboration transition state (p6)
  - directed epoxidation of an allylic alcohol (p9)
- **T5** (6 Dec: amide → iminium → amine with LiAlH4, DIBAL on an ester and on a Weinreb amide, BH3 on the acyl borate, the Birch enol-ether hydrolysis and its conjugation in strong acid. Not added: LiAlH4 on a ketone (p11, the same arrows as the NaBH4 one already in), nitriles (p21 shows intermediates, no arrows), axial/equatorial attack (3D reasoning, not arrows), Li/NH3 on the decalone (p36, see C2). Birch added 7 Dec, see C2):
  - hydride reduction of an amide via the iminium (p7)
  - LiAlH4 (p11)
  - DIBAL with a ketone or ester (p18)
  - Weinreb amide (p19)
  - nitrile reduction (p21)
  - BH3 with an acid (p23)
  - axial vs equatorial hydride attack (pp25–26, stereo)
  - Birch reduction (pp39, 41, 43)
  - enol-ether hydrolysis (p40)
- **T6** (all eight added on 6 Dec. The chromate ester and periodate ester are drawn already formed, as in the notes; the OsO4 and ozonide work-ups have no arrows and are not drawn. Claude-added steps: the proton return in the chromate cases, the O–H deprotonation before the Swern ylide, the proton transfers in Baeyer–Villiger. Chlorite is drawn charge-separated and periodate's charge sits on I, because that is how RDKit accepts them):
  - chromate ester (p4)
  - PDC via the hydrate (p6)
  - Swern (p9)
  - Pinnick (p10)
  - Baeyer–Villiger (p11; Qiao L3 p11)
  - OsO4 (pp15–16)
  - periodate cleavage (p17)
  - ozonolysis (p20)
- **Qiao L1** (6 Dec: ester + 2 RMgX and the nitrile hydrolysis added; the notes' unarrowed tautomerisation and H⁺ transfer are given Claude's arrows. Gilman + acid chloride (p49, not p48) not added: p40 marks it "Not tested"):
  - ester + 2 RMgX (p39)
  - acid hydrolysis of a nitrile (p47)
  - Gilman reagent + acid chloride (p49)
- **L3** (6 Dec: acetal, imine (acetone + ethylamine, Claude's arrows: the notes set it as practice without an answer), Wolff–Kishner, Beckmann (notes' cyclohexanone oxime; the cation drawn as C⁺=N, the notes show both it and the nitrilium form) and haloform (notes' acetophenone, all three brominations) added. Hydrazone and oxime are the imine's arrows and were not drawn again. Acid tautomerism (p27) is already steps 1–2 of the α-bromination mechanism, now credited to p27; base tautomerism is the enolate step in the aldol and Claisen mechanisms):
  - acetal formation and hydrolysis (p10)
  - imine, enamine, hydrazone and oxime condensations (p13, set as "draw the mechanism" home practice)
  - Wolff–Kishner (p16)
  - Beckmann (p17)
  - acid- and base-catalysed tautomerism (p27)
  - haloform (pp32–33)
- **L4** (6 Dec: added as the notes' p13 acetoacetic alkylation (enolate + SN2, Claude's arrows: the notes draw none) and the cyclic decarboxylation (notes' arrows, then Claude's two acid tautomerisation steps to the ketone); the ester hydrolysis between them has no arrows in the notes and is not drawn. Selenoxide syn elimination added, starting at the selenoxide as the notes do):
  - malonate alkylation + decarboxylation (pp10, 13)
  - selenoxide elimination (p17)
- **L5** (6 Dec: all added. The intramolecular aldol is the notes' 'Mechanism??' and Tutorial 5 Q1, with no answer anywhere, so the arrows are Claude's; it uses the notes' hexane-2,5-dione, while the lexicon drill uses octane-2,7-dione. The LDA cross-aldol (cyclohexanone + MeCHO), Henry (MeNO2 + PhCHO), Mannich (pentan-3-one), thiol (BnSH + methyl acrylate) and cyanide (cycloheptenone) cases use the notes' own substrates. The Dieckmann drawing uses the lexicon's 1,6-diester, five-membered ring; the notes draw the 1,7 case. The cyanide drill is parked under the NaCN/enal issue (75 held out)):
  - intramolecular aldol (p13, which is also a tutorial question)
  - LDA cross-aldol (p17)
  - Dieckmann (p21)
  - Henry (p23)
  - Mannich (p24)
  - amine, thiol and cyanide conjugate additions (pp29–30)
- **L6** (6 Dec: the nitro Michael with tetramethylguanidine added, the notes' own arrows. Robinson: the existing mechanism has exactly the notes' pp10–11 arrows, so it is now credited to the notes and is a drill):
  - nitroalkane Michael with an amidine base (p7)
  - Robinson in the notes' own version (pp10–13; the app has only the key version, which is not a drill)
- **L7** (6 Dec: all added on the notes' own substrates where the notes give one. Enamine formation (acetone + Et2NH), Stork alkylation and Michael (each ends at the iminium ion: the proton shift and the hydrolysis have no arrows in the notes), dithiane (BuLi arrow Claude's), Wittig on cyclohexanone, HWE (E product; the drill is parked under the HWE pKa issue, 76 held out), the sulfonium ylide epoxide and the sulfoxonium 1,4 cyclopropane):
  - enamine formation (p7)
  - Stork alkylation and Michael (pp8, 10)
  - dithiane alkylation (pp13, 18)
  - Wittig in the notes' own version (p23; the app has only the past-paper case)
  - HWE (pp29, 39)
  - sulfur ylides: epoxide, and cyclopropane by 1,2 vs 1,4 addition (pp32–33, 40)

**B. Drawn, but the lecturer flags them as out of scope:**
- **L9 protecting groups (about 14 mechanisms):** MOM, THP, silyl on/off, Fischer, Steglich, t-Bu ester, Boc/Cbz. The
  goal "propose mechanism for protecting and deprotecting reactions" is struck through on p5.
- **Marked "not tested":**
  - T3 diazonium reactions
  - T5 ArNO2 reduction
  - L7 thioacetal formation and hydrolysis, Arbuzov
  - L8 tandem radical additions
- **Labelled "extra reading" or beyond:** L7 Julia and Peterson; L5 p37 nucleophilic epoxidation.

**C2. Dissolving metals (done 7 Dec):** electron-transfer steps (`e>n`, checked by result) added to `mechsvg`. Added: Birch on anisole (Ito T5 p39, ortho–meta), Birch on benzoic acid (p41, ipso–para), Na/NH3 on an alkyne to the E-alkene (T2.5 p17, drawn on hex-3-yne). Not added: Li/NH3 reduction of the decalone C=O (T5 p36): its point is which face the second protonation takes (conformational, not arrows), and no lexicon entry carries it.

**C. Radicals (L8, about 6):**
- the steps: homolysis, abstraction, addition and combination
- methane chlorination chain
- Bu3SnH reduction
- cumene → phenol
- Giese addition
- 5-exo cyclisation

These need half-headed (fishhook) arrows. `mechsvg` cannot draw them yet.

- **Done (6 Dec):** `mechsvg` now draws and checks fishhook arrows. Added from Qiao L8: methane chlorination (p18, new lexicon entry `radical-chlorination`), Bu3SnH/AIBN on iodocyclohexane (p19), Giese with ethyl acrylate (p26), the 5-exo cyclisation (p31), cumene autoxidation with BPO (pp21–22) and the cumene hydroperoxide rearrangement to phenol + acetone (two proton-transfer steps there are Claude's). The generic step types (p16) are not drawn separately; each mechanism shows them. Birch and Na/NH3 were added on 7 Dec (below).

## 3. A scope statement that changes the picture (new, needs you)
Qiao's revision 2 (p10) lists the AY25/26 final format: "Mechanism question (exclude chapter 8 & 9)".
- **Reading 1:** in Qiao's own numbering, Topic 8 = carbonyl and Topic 9 = radicals. That would remove most of group A's
  Qiao half.
- **Reading 2:** it means lectures 8 and 9 by file name, i.e. radicals and protecting groups. That matches the struck
  goal in L9.
- **Evidence against reading 1:** every open final set a 10-mark Qiao carbonyl mechanism (AY20/21 Q6, AY21/22 Q5,
  AY22/23 3(b), AY23/24 Q5).

I can't settle this from the files. It is worth one email to Qiao. Until then I would build group A, Ito's half first:
it is in scope on both readings.

Recorded in `modules/CM2031/notes.md` (Scope statements for AY25/26). On the resolve page since 7 Dec (`scope-qiao-ch8-9`); nothing is parked meanwhile.

## Found while adding mechanisms (6 Dec)
- The lexicon's cis/trans check (`ring_relation` in `tools/build_lexicon.py`) used the side of the ring's mean plane.
  Equatorial substituents lie almost in that plane, so the sign was unreliable. It now uses the local side at each
  stereocentre (ring order). Rerunning it over all 146 entries flipped one: the **bromohydrin** example was drawn
  **cis** under a trans rule since the lexicon was built. Fixed. The past-paper checker (`ring_side`) compares each
  substituent with its geminal partner over five embeddings and was not affected (rechecked on this case).
- The Atlas data had not been rebuilt since the lexicon audit, so it lacked every mechanism added since. Rebuilt.

