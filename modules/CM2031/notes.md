# CM2031 — module notes

## What exists (supersedes the handoff's "no past papers")
- CA1 (Ito): AY20/21–AY25/26, all with answers. 1 h, 20 marks. Week 5 (9 Feb 2026).
- CA2 (Qiao): AY22/23–AY24/25 question papers; answers AY21/22–AY24/25 (AY21/22 question paper missing; AY23/24 answers are a scan). AY24/25 sat 7 Apr 2025, 1 h. AY25/26 (from Qiao's 2026 lecture slides): 7 Apr 2026, covers lectures 1–6, listed as a 30-min test ("TBD"). So the format can change year to year; confirm this year's in week 8.
- Qiao's lectures (2026 slides): L1 acid/base, electrophiles and nucleophiles, Grignards; L2 organolithium and Grignard reagents; L3 carbonyl additions (acetal, imine/enamine, reductive amination, Wolff–Kishner, Beckmann, Baeyer–Villiger); L4 α-alkylation (LDA, malonic and acetoacetic esters, selenation); L5 aldol, Claisen, Henry, Mannich; L6 Michael, Robinson; L7 Wittig, HWE, Corey–Chaykovsky, dithiane, Stork enamine; L8 radicals; L9 protecting groups. `CA2/All Reactions.docx` holds Qiao's reaction maps for L1–6.
- Finals: AY20/21–AY24/25 with answers; AY24/25 is 2 h, 5 questions.
- Notes: Ito Introduction, Topics 1–6 (several with answer versions), cyclohexane (Japanese), cycloalkane stereochemistry; Qiao Lectures 1–9, protecting alcohols, Revision 2; Review 1 + key; five tutorials.
- Ito's topic list: 1 nucleophilic substitution (revision of CM1002); 2 retrosynthesis; 2.5 alkynes; 3 aromatic compounds (aromaticity, SEAr, SNAr, diazonium, benzyne); 4 alkenes and epoxides; 5 reduction; 6 oxidation. (One outline numbers alkynes 4.5.)
- Unknown author: `Exam/CM2031 Exam Practice Questions [Hard].docx`; summary sheets HSAB, SN_or_E, S_P_B_Name, Product_Flow.
- Not in Sources but cited by Ito's answer keys: AY19/20 sem 1 CA1, AY20/21 sem 1 final. The course apparently ran in semester 1 before. Worth asking seniors or the library for them.

## Scope statements for AY25/26 (found 6 Dec in the coverage check)
- Qiao revision 2 p10, "Final exam format": fill in the box; short answer; (retro)synthesis; "Mechanism question (exclude chapter 8 & 9)". Ambiguous. In Qiao's own topic numbering, 8 = carbonyl and 9 = radicals. His slide titles number the radical lecture 9 and protecting groups 10, but the files are named Lecture 8 and 9. Past finals set a 10-mark Qiao carbonyl mechanism every year (AY20/21 Q6, AY21/22 Q5, AY22/23 3(b), AY23/24 Q5). So "carbonyl excluded" would be a real change. Ask the lecturer.
- Qiao L9 (protecting groups) p5: the goal "Propose mechanism for protecting and deprotecting reactions" is struck through.
- Review 1 p2–3: CA2 AY25/26 is fill-in-the-box and short answer, with "No mechanism drawing".
- Ito Topic 3 p14 and Topic 5 p42: diazonium-salt reactions and ArNO2 reduction are marked "Mechanisms Not Tested". Qiao L7 p14–15 (thioacetal formation and hydrolysis) and p38 (Arbuzov) are marked "not tested". L8 p36: tandem radical additions are "not tested".

## Held-out
Final AY24/25, CA1 AY25/26, CA2 AY24/25, plus the `CA1_*_Merged` compilations.

## Reagent lexicon (built 2 Dec)
`lexicon/*.json` → `tools/build_lexicon.py` → `lexicon.json` and `lexicon.md`: 130 entries (Ito Topics 1–6, Qiao L1–9), each with reagent, change, selectivity rule, an example reaction checked by RDKit, where it appeared in the audited papers, how keys mark it, and flags.
Lecturer teaching that differs from what I would have assumed, and is now followed in the lexicon:
- Ito treats LiBEt3H as a bulky hydride: 4-t-Bu-cyclohexanone → axial (cis) alcohol, 96:4 (NaBH4: 86:14 equatorial). This is what final AY20/21 3(e) and AY21/22 1(f) test.
- Ito's notes: cyclohexenone + NaBH4 → saturated alcohol only (0:100); LiAlH4 → allylic alcohol (85:15).
- Ito: PCC/PDC in dry CH2Cl2 → aldehyde; PDC in wet DMF → acid via the hydrate.
- Qiao's map shows CN⁻ adding 1,4 to cyclohexenone, and Baeyer–Villiger of butanone giving ethyl acetate.

## Audit: 12 papers, 558 marks (see `audit.csv`)
CA1 AY20/21–AY24/25 (5 × 20), CA2 AY21/22–AY23/24 (3 × 20), finals AY20/21–AY23/24 (4 × ~100; AY21/22 sums to 98).

### Paper templates
- **CA1 (Ito, 20):** Q1 6–8 one-mark product/reagent boxes; Q2 two 3–4-mark items (explain or mechanism); Q3 a 5–6-mark synthesis with retrosynthesis (4 of 5 years).
- **CA2 (Qiao, 20):** 10–16 one-mark boxes (reaction schemes, often branched), then 4–6 marks of short ranking/explanation and retrosynthesis (Dieckmann, Robinson, acetoacetic ester, Henry).
- **Finals (100, 2 h):** Q1 = 60 marks of product/reagent boxes (20 × 3 since AY21/22), then four ~10-mark questions: a ranking/explanation (pKa, basicity, radical stability, aromaticity), an explain-the-chemistry item (HWE vs Wittig, PDC dry vs wet), a mechanism (Robinson, Mitsunobu, Wittig) and a synthesis. AY20/21 had a different layout (six questions).
- Finals split roughly evenly between lecturers (Ito 30–56, Qiao 44–60 per paper). **Most of Ito's final marks are Topics 5–6 (reduction 50, oxidation 38 of ~150 Ito marks over four finals), which never appear in CA1.**

### By type (all 558 marks)
predict 319 (57%), explain 102 (18%), propose/synthesis 73 (13%), mechanism 61 (11%), recall 3.
CA1 is the most explanation- and synthesis-heavy; finals are 60% boxes.

### By skill (marks; papers present out of 12)
carbonyl-misc 88 (7: Wittig/HWE, imines and reductive amination, Beckmann, Wolff–Kishner, dithiane, Corey–Chaykovsky, Mannich, α-halogenation, haloform) · synthesis 58 (7) · reduction 51 (5) · oxidation 40 (6) · acid–base/nucleophilicity ranking 44 (9) · SN2 incl. Mitsunobu 34 (7) · aldol/Claisen/Dieckmann/Knoevenagel/Henry 30 (7) · Michael/Robinson 30 (4) · enolate alkylation 25 (5) · aromaticity 22 (4) · radicals 22 (4) · protecting groups 19 (2) · organometallics 14 (6) · diazonium 15 · SNAr 15 · benzyne 11 · smaller: SEAr, alkene additions, epoxide opening/epoxidation, SNi, enol–keto, carbonyl reactivity, SN1, E2.

### Recurrence (the strongest finding)
The same named reactions come back year after year, often on the same substrate:
- Robinson annulation: final AY21/22 Q5, final AY23/24 Q5, CA2 AY22/23 (retro), CA2 AY23/24.
- Baeyer–Villiger: finals AY21/22, AY22/23, AY23/24; CA2 AY21/22, AY23/24.
- Birch: every final from AY21/22. Mitsunobu: finals AY20/21, AY22/23, AY23/24 (10-mark mechanism) and CA1 AY21/22, AY24/25.
- Beckmann ×4, Wolff–Kishner ×3, Dieckmann ×3, Wittig every final, Giese radical ×2, dithiane ×2, Corey–Chaykovsky + Grignard ×2, amino-ketone → 2-methylpiperidine ×2, LiEt3BH on 4-t-Bu-cyclohexanone ×2.
- Cross-assessment reuse: final AY21/22 Q4 (2-phenylpropanoic acid via OTs/CN) became CA1 AY24/25 Q3.

**Form:** routine 504, variant 37, twisted 17. Twisted items are rare (polyketide cyclisation, Smiles rearrangement, intramolecular benzyne trap, chair-controlled SN2).
Caveat: "variant" here only counts repeats *between past papers*. Matching to lecture worked examples is still provisional, because the notes are mostly images. In organic chemistry, "routine" still means a known reaction on a new substrate: the selectivity reasoning is the skill.

### What the marks reward
- Boxes give part marks for the right skeleton with wrong regio- or stereochemistry. So the **lexicon** (reagent → transformation → selectivity) carries most marks: about 57% is product/reagent prediction.
- Curved-arrow mechanisms are 11%, mostly as 8–10-mark single items on a few recurring reactions (Robinson, Mitsunobu, Wittig, SNAr, enolate alkylation).
- Explanations want an explicit chain (structure → stability → property).
- **Implication for the pattern approach (handoff §4):** the exam rewards the lexicon far more than the mechanistic grammar. The grammar is still the best way to compress the lexicon (e.g. most of "carbonyl-misc" is nucleophile addition to C=O, then loss of water or a leaving group). But the training load should sit on reagent → product → selectivity drills, with mechanisms drilled only for the recurring 10-mark items.

### Patterns (grammar layer, first pass)
- Nucleophile + sp³ C with leaving group: SN2 (inversion; Mitsunobu; tosylate retention then SN2), SNi (SOCl2 retention), epoxide opening (basic → less hindered C; acidic → more substituted C), acetylide/enolate/malonate alkylation, N-alkylation.
- Nucleophile + C=O: hydride (chemoselectivity ladder; face selectivity), organometallics, ylides (Wittig/HWE; Corey–Chaykovsky gives epoxide), amines (imine/enamine/iminium → reductive amination, Mannich), enolates (aldol, Claisen/Dieckmann, Knoevenagel, Henry). Then: loss of water or leaving group, or not.
- Nucleophile + C=C–C=O (conjugate): Michael (C, N, S nucleophiles), Robinson = Michael + aldol, nucleophilic epoxidation.
- Nucleophile + aromatic ring: SNAr (EWG o/p; Meisenheimer; Smiles), benzyne (elimination–addition), diazonium as leaving group.
- Electrophile + π: SEAr (directing effects; FC limits), alkene additions (bromonium → anti; halohydrin; halolactonisation), epoxidation (more substituted alkene; allylic-OH directed).
- 1,2-shift to electron-poor O or N: Baeyer–Villiger (more substituted group migrates, retention), Beckmann (anti group migrates).
- Electron transfer: Birch (EDG stays on sp² C; EWG on sp³), Na/NH3 alkyne → E-alkene; Clemmensen/Wolff–Kishner.
- Oxidative cleavage and oxidation: O3, KMnO4, OsO4/NaIO4, PDC (dry vs wet), Pinnick.
- Radicals: Bu3SnH/AIBN (Giese), autoxidation, radical stability.
- Explain-type: acidity/basicity/nucleophilicity rankings (charge, hybridisation, resonance, induction, aromaticity, sterics, solvation); aromaticity (4n+2, planarity, ions); radical stability.

## Chemistry flagged in answer keys
Answer keys are lecturer-made (CA1, finals, CA2 AY21/22–22/23), except CA2 AY23/24, a photographed handwritten script.
- Final AY22/23 Q5: the key acylates aniline (Friedel–Crafts). Course answer, taught as such since 5 Dec; textbook: it fails (N binds AlCl3), so acylate benzene first.
- Final AY22/23 Q1(n) and AY20/21 Q2(h): hydrogenolysis drawn inconsistently (OBn → H instead of OH; alkene kept under H2/Pd-C; TMS ether cleaved). Qiao L9 pp14–16 says OBn → OH and alkenes are reduced; the items follow the notes.
- Final AY23/24 Q1(f): question has N-methyl anilide; key draws the N–H compound.
- Final AY21/22 Q1(b): BH3 drawn reducing an amide but sparing a ketone (doubtful). Q1(i) and Q2(a)ii have no answer; Q2/Q3 keys are swapped.
- Final AY20/21: key's question numbering is shuffled; Q5(a)–(b) labelled (c)–(d).
- Final AY23/24 Q4, Q5: keys give intermediates/products only, not the mechanisms asked for.
- Final AY20/21 Q2(g) (Kharasch, CCl4/hν): key puts CCl3 on the CH3-bearing carbon. Qiao's revision 2 p35 (Question 9) answers the same way, so this is the course version; the textbook gives the reverse. (Marked error earlier on 5 Dec, before the revision slide was found; corrected.)
- Final AY23/24 Q1(i) M: the key's saturated alcohol (NaBH4 on the enone) matches Ito T5's 0:100 figure, so the audit row is now ok. Q3(b): the key counts uracil as aromatic (weakly so at best); in this module it scores.
- CA2 AY23/24 (handwritten): NaCN added 1,4 to an enal (aldehydes usually take 1,2). Q3a's target is heptane-2,6-dione, a 1,5-dione, so the script's acetoacetate + MVK route is right (an earlier note misread it as a 1,4-dione; corrected 5 Dec).
- CA2 AY21/22 C(i): the key also accepted D > C > B > A > E, which puts the β-diketone H above the alcohol; the pKa values support only D > C > A > B > E.
- CA1 AY23/24 Q3: aq H2SO4 on 3-methylbutan-1-ol drawn as giving the terminal alkene, and t-BuONa drawn as giving the trisubstituted alkene. Both are doubtful (primary alcohols dehydrate with rearrangement; bulky bases favour the less substituted alkene). The key accepts any reasonable route. In the exam, prefer a cleaner route.
- CA1 AY23/24 Q1(3): key gives the product without saying whether it's SNAr or benzyne.
- CA1 AY20/21 Q1(1)B and AY24/25 Q2(1): mark-scheme versions (simplified).

## Class-graph gaps (5 Dec 2026)
On 5 Dec, 17 of 39 functional-group classes had no outgoing arrow in the Atlas graph. Checked against the notes (pages viewed as images):
- **Our graph, not the module (6):** acyl chloride, CO2, ylide, phosphonate, imine and 1,3-dicarbonyl took part only as partners. Fixed: partner → product now counts as a move (`moves()` in Atlas `proto.js`).
- **Taught but missing from the lexicon (now added, 14 entries, each with `taught`):**
  - nitrile → acid (Qiao L1 p47), → amine with LiAlH4, → aldehyde with DIBAL (Topic 5 answer p21);
  - tosylate SN2 and azide → amine (Zn/HCl), acid chloride + amine (Topic 2 answer p12 chart);
  - TBAF (L9 p21), SOCl2 then ROH/NEt3 (L9 p37), Boc/TFA and Cbz/H2 (L9 p47);
  - acetal off with H3O+, Raney Ni (protecting summary p3), and LiOH ester hydrolysis (summary p4).
- **Still without an outgoing arrow (6):**
  - phenol;
  - thiol, thioether: the lexicon has no entry that consumes them;
  - lactone: L4 p15 alkylates a lactone with LDA, which is lactone → lactone and not drawn;
  - anhydride: no text hit in the notes;
  - azo: an end product.
  - Not yet checked page by page.
- **Graph limits that remain:** Boc and Cbz carbamates are detected as `amide` (no carbamate class). 75 of 109 arrows rest on one reaction.

## Filings checked against the notes (5 Dec 2026)
`filings.json` holds source, sink and reagent class for all 144 entries:
- 123 are read off the lecturer's arrows or labels in the page images, with the page;
- 21 are `textbook`, because the notes show no mechanism for them.

Only the 47 motif candidates are still provisional. Changes the notes forced:
- **Ito files TsCl and SOCl2 activation as "acyl substitution" at S.** So tosylation and SOCl2 on an acid are filed with CO–LG, not C–LG.
- **Qiao files Baeyer–Villiger, Beckmann and Wolff–Kishner as nucleophilic addition to C=O, then a 1,2-shift or loss of N2.** They were outside the grid and are now n → C=O.
- **NaBH4 on an enone attacks the β-carbon first** (Ito, T5A p13: NaBH4 0:100, LiAlH4 85:15). It is now filed H⁻ → β-C.
- **Mechanisms drawn in the notes that we had put outside the grid:**
  - diazotisation (the amine attacks NO⁺);
  - benzyne (the first arrow is an E2-like deprotonation);
  - Pinnick (chlorite adds to C=O);
  - the nitrile reductions and hydrolysis.
- **The protecting-group entries:**
  - TBAF is F⁻ attacking Si (filed with C–LG, like TBS protection);
  - Cbz removal is hydrogenolysis (outside the grid);
  - Boc removal starts by protonation (H⁺).
- **Slides marked "Mechanism(s) Not Tested":** the diazonium follow-ups (T3A p14), ArNO2 reduction (T5A p42), dithiane hydrolysis (Q7 p15), the Gilman + acid chloride route (Q1 p40), and the sordarin synthesis (T6A p18).
- **Stork enamine:** Q7 p8 alkylates with an alkyl halide (SN2), and Q7 p10 does the Michael version. Our example is the Michael version.

## Next
- Match items to Ito's and Qiao's worked examples and tutorials (page images), to settle routine vs variant.
- Build the reagent lexicon from the audit: every reagent/condition seen, its transformation and its selectivity rule.
- Get the semester-1 papers Ito's keys cite (AY19/20 sem 1 CA1, AY20/21 sem 1 final).

## Open
- Who added the `[Hard]` / `[Easy]` filename labels on the finals?
- All CM2031 papers must be read as page images.
