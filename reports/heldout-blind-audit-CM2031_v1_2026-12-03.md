# CM2031 held-out papers: blind audit — v1 (3 Dec 2026)

This summary is spoiler-safe. It gives aggregates only: no question numbers, question text, structures, substances, reagents, named reactions or answers.
The per-part tags are in `modules/CM2031/audit_heldout_blind.csv`, which holds tags and marks only.

## Scope and method
- **Papers:** CA1 AY25/26 (Ito), CA2 AY24/25 (Qiao) and final AY24/25 (both halves): 140 marks in all.
  - Every page was read as an image, because the text layer omits the structures.
  - The answer keys were read only to confirm what each part asks and how its marks are split.
  - The `CA1/CA1_*_Merged.pdf` compilations were not opened.
- **Rows:** 49, one per answer box or separately marked part.
  - Where one stated allocation covers a group of boxes, it was split evenly across them (3 groups).
  - One 10-mark part with two answer areas is a single row.
  - All 18 slugs used come from the existing list. No new slugs were needed.
- **Form** was judged against non-held-out material only: the 12 earlier papers and their keys (as tagged in `audit.csv`), the recurrence list in `notes.md`, the reagent lexicon, and the lecture notes (Ito Topics 1–6, Qiao Lectures 1–9, the CA2 review sheet).
  - `variant`: the same reaction type on a closely similar substrate as an earlier paper item, a lecture example or a tutorial.
  - `routine`: a known reaction on a new substrate.
  - `twisted`: needs transfer to a case that was not taught.
- **Comparability:** the earlier audit counted `variant` only for repeats between past papers (37 of 558 marks). The form table below gives both conventions.
  - The held-out papers are the newest, so all 12 earlier papers can serve as precedents. Part of the higher variant share is therefore structural.
- **Lecturer:** CA1 is Ito's and CA2 is Qiao's. In the final, the split was inferred from the topic labels in the answer key and from which lecturer's notes cover each part.
- **Key problem:** in CA2, the key for one of the 2-mark explanation parts answers a different question from the one printed. That part was tagged from the question paper.

## Marks check
| paper | parts sum to | stated on the paper |
|---|---|---|
| CA1 AY25/26 | 20 | per-question marks only; they sum to 20 |
| CA2 AY24/25 | 20 | 20 on the cover |
| final AY24/25 | 100 | per-question marks only; they sum to 100 |

## Form split per paper (marks)
| paper | total | variant | routine | twisted | of the variants: past-paper precedent |
|---|---|---|---|---|---|
| CA1 AY25/26 | 20 | 6 | 11 | 3 | 4 |
| CA2 AY24/25 | 20 | 9 | 11 | 0 | 7 |
| final AY24/25 | 100 | 54 | 46 | 0 | 34 |
| all three | 140 | 69 (49%) | 68 (49%) | 3 (2%) | 45 (32%) |

The last column counts variants whose closest precedent is an earlier paper. The other 24 variant marks rest on a lecture example only.
Under the earlier past-paper-only convention, those 24 marks become routine:
- Variant / routine / twisted: CA1 4 / 13 / 3, CA2 7 / 13 / 0, final 34 / 66 / 0.
- All three: 45 / 92 / 3. That is 32% variant, against 7% (37 of 558) in the earlier audit.
- Twisted is comparable under both conventions: 2% here, against 3% (17 of 558) before.

## Marks by type
| paper | predict | explain | propose | mechanism | recall |
|---|---|---|---|---|---|
| CA1 AY25/26 | 9 | 4 | 5 | 0 | 2 |
| CA2 AY24/25 | 12 | 4 | 0 | 4 | 0 |
| final AY24/25 | 68 | 4 | 10 | 18 | 0 |
| all three (140) | 89 (64%) | 12 (9%) | 15 (11%) | 22 (16%) | 2 (1%) |
| earlier 12 papers (558) | 57% | 18% | 13% | 11% | 3 marks |

What the paper supplies (`given`): none 120 marks, hint 20 (all in the final), data 0.

## Marks by skill (all three papers)
| skill | marks | share | earlier share (558 marks) |
|---|---|---|---|
| `org.oxidation` | 19 | 14% | 7% |
| `org.carbonyl-misc` | 15 | 11% | 16% |
| `org.organometallic` | 15 | 11% | 3% |
| `org.synthesis` | 15 | 11% | 10% |
| `org.radical` | 14 | 10% | 4% |
| `org.michael-robinson` | 10 | 7% | 5% |
| `org.sni` | 9 | 6% | <1% |
| `org.diazonium` | 8 | 6% | 3% |
| `org.reduction` | 8 | 6% | 9% |
| `org.enolate-alkylation` | 6 | 4% | 4% |
| `org.alkene-addition` | 5 | 4% | 1% |
| `org.acid-base-rank` | 4 | 3% | 8% |
| `org.aldol-claisen` | 4 | 3% | 5% |
| `org.aromaticity` | 4 | 3% | 4% |
| `org.elimination` | 1 | <1% | <1% |
| `org.sn1` | 1 | <1% | <1% |
| `org.sn2` | 1 | <1% | 6% |
| `org.snar` | 1 | <1% | 3% |
| 7 other slugs | 0 | 0% | 10% |

The 7 slugs with no marks are `org.protecting-group`, `org.benzyne`, `org.sear`, `org.epoxide-opening`, `org.epoxidation`, `org.enol-keto` and `org.carbonyl-reactivity`.

Caveats:
- 140 marks is a small sample: a single 4-mark box moves a share by about 3 points.
- One 4-mark part lets the candidate choose between two skills. It is counted under one of them.

## Final: Ito vs Qiao
| lecturer | marks |
|---|---|
| Ito | 52 |
| Qiao | 48 |

This is within the earlier per-paper ranges (Ito 30–56, Qiao 44–60).

## Comparison with the earlier patterns in notes.md
| check | answer |
|---|---|
| CA1 template: one-mark boxes, two explain/mechanism items, a synthesis | Yes, 3 of 3 slots: 6 one-mark boxes; 2 middle items (5 and 4 marks; 0 marks of mechanism); a 5-mark synthesis. |
| CA2 template: one-mark boxes, then short ranking/explanation and retrosynthesis | Partly, 2 of 3 slots: 10 one-mark boxes and 4 marks of ranking/explanation are there. Retrosynthesis gets 0 marks; its place holds 2 more one-mark boxes and a 4-mark mechanism. |
| Final template: a big box question, then four ~10-mark questions | Yes for the frame: one 60-mark box question (15 boxes × 4 marks, not 20 × 3) and 4 questions of 10 marks. Within them, the ranking/explanation slot is missing (0 of 4 questions), and mechanism takes 18 marks across 2 questions. |
| Recurring named reactions (13 listed) | 7 of 13 appear again. 9 of 13 if two close relatives (same reaction, different substrate) are counted. |
| Are Ito's final marks again mostly reduction and oxidation? | No: 22 of 52 (42%), against about 88 of 150 (59%) over the four earlier finals. |
| Is predict still the largest type? | Yes: 89 of 140 (64%), against 57% before. It is also the largest type in each paper (CA1 45%, CA2 60%, final 68%). |

## What breaks the earlier pattern
`org.organometallic` (11% vs 3%), `org.radical` (10% vs 4%), `org.oxidation` (14% vs 7%) and `org.sni` (6% vs under 1%) rise; `org.sn2` (under 1% vs 6%), `org.acid-base-rank` (3% vs 8%, and 0 in the final) and `org.reduction` (6% vs 9%) fall; `org.protecting-group`, `org.benzyne` and `org.sear` score 0.
