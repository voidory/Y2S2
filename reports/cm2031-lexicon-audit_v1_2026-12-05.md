# CM2031 lexicon audit against the lecture notes, v1 (5 Dec 2026)

I checked all 144 lexicon entries claim by claim against the lecture notes. For each claim I asked two things: does the course teach it (and where), and does it contradict the notes? This follows decisions 11 and 14 (the module is canon; textbook content is labelled) and decision 15 (problems are parked).

## Method and limits

- **Sources read:**
  - Ito: Topic 1–6 notes and answers, the cyclohexane notes and the Introduction.
  - Qiao: Lectures 1–9, the protecting-groups summary and revision 2 p35.
- **How:** I searched the text layer page by page, then read the page images for every claim the text could not settle: structures, tables and anything on image-only pages. I rendered about 130 pages.
- **Not used as course evidence:** the tutorials, CA2 Review 1 and the summary sheets of unknown authorship (Product_Flow, S_P_B_Name, SN_or_E). Where Product_Flow repeats one of Ito's maps, I cite Ito's map.
- **Held-out papers:** no exam or CA file was opened.
- **Limit:** a claim counts as "not in the notes" when it isn't in the text layer or on the pages I viewed for that topic. I did not view every image-only page of every lecture, so a few "beyond the notes" labels could be too cautious.

## What changed in the lexicon

- **Every entry now has `taught`**: the notes pages, or "not in the notes".
  - When an entry is not in the notes, `basis` says what it rests on.
  - **Seven entries rest on a key only:** `socl2-allylic`, `azo-coupling`, `smiles-rearrangement`, `libh4`, `norbornanone`, `clemmensen` (named once by Qiao, never taught) and `kmno4-cleavage`.
  - **Three entries rest on the textbook alone:** `cuprate-conjugate`, `hbr-peroxide` and `nbs-allylic`. These are parked; see below.
- **`rule` now holds only the course version.**
  - The 58 claims that the notes don't make moved into a new `beyond` list. Of these, 52 are labelled textbook (Clayden 2nd ed. / McMurry 8th ed., no page) and 6 are Claude-written examples or reasoning.
  - The app shows them under "Beyond the notes", on the lexicon page and after a drill.
  - The rule-recall drills now mark only course content; a new test checks this.
- **The app** shows the new fields: a Taught line and a Beyond the notes section.
- **The validator** (`tools/build_lexicon.py`) requires `taught`. It rejects an entry that is "not in the notes" but has no `basis`, and it rejects a malformed `beyond` note.

## Rules that contradicted the notes (fixed to the course version)

| Entry | Was | Notes say |
|---|---|---|
| `enone-reduction` | Ito's numbers "on cyclohexenone" | They are for **cyclopent-2-enone** (Topic 5 answer p13); Luche isn't in the notes (now under `beyond`) |
| `baeyer-villiger` | 3° > 2° ≈ aryl > 1° > methyl | **tertiary > secondary > phenyl > primary > methyl** (Topic 6 answer pp12–13) |
| `nitrile-alkylation` | nitrile α-H pKa about 31 | **25** (Qiao L1 p19) |
| `pka-ladder` | a mix of textbook values | The course table: Qiao L1 pp11–20, with Ito's values noted where they differ (NH₃ 36 vs 38; water 15.7 vs 15) |
| `hydride-ladder`, `bh3-acid` | BH₃ reduces esters "only slowly" | Ito's table: **No** for esters |
| `knoevenagel` | piperidine (weak base) | Qiao uses **NaOEt** with malonate (L5 p15); piperidine is under `beyond` |
| `cyanide-conjugate` | "the lecture map" | Qiao L5 p30: NaCN with **CH₃CO₂H**, 1,4 in acid |
| `diazotisation` | 0–5 °C | **below 0 °C** (Topic 3 answer p13). Ito marks the diazonium replacement mechanisms "not tested" (p14) |
| `sear-directing` | a long textbook list and a two-group rule | Ito's table (p10, given as an appendix); the rest is under `beyond` |
| `e2-zaitsev-hofmann` | Zaitsev/Hofmann as course rules | The notes never name them. Ito's SN/E table and quiz (MeO⁻ on a tertiary iodide draws both alkenes); the example now follows Ito's t-BuOK quiz |
| `alkyne-hydroboration` | disiamylborane on a terminal alkyne → aldehyde | Ito shows only BH₃ on an internal alkyne → ketone (Topic 2.5 p12). Example changed; the terminal case is under `beyond` |
| `sn2-cyclohexane` | the equatorial leaving group's backside is "blocked by the ring" | It is the axial H atoms on that face: the nucleophile would have to come in axially (Cyclohexane notes p6) |
| `catalytic-hydrogenation` | "leaves the benzene ring" | The two lecturers differ; parked (below) |

Smaller additions, all from the notes:

- Corey–Chaykovsky: the sulfonium ylide adds 1,2 and the sulfoxonium ylide adds 1,4 (Qiao L7 p33).
- NaBH₄ counts as soft in Ito's notes.
- Na in liquid NH₃ removes a benzyl ether and spares alkenes (Qiao L9 p14).
- Silyl protection rates: TMS > TBS > TBDPS, and 1° > 2° > 3° alcohol (Qiao L9 p18).
- Ozonolysis with a NaBH₄ work-up gives alcohols (Ito Topic 6 p19).
- Nucleophilic epoxidation is "extra reading" (Qiao L5 p37).
- The SNAr requirement of a heteroatom nucleophile (Ito Topic 3 p19).

## A correction to a past-paper item

**Final AY22/23 1(n).** The item kept the aryl Cl under H₂/Pd-C and said "the notes do not cover aryl C–Cl". That was wrong. Qiao L9 p16 uses almost the same molecule and says carbon–halogen bonds other than C–F are easily reduced; there an aryl Br is lost.

- The item now removes the Cl.
- The key's loss of the Cl therefore matches the notes. Its loss of the OBn oxygen still does not.
- The `hydrogenolysis` issue and the audit note are updated to match.

## New and updated issues on the resolve page

New issues (2):

1. **`benzene-hydrogenation`**: does H₂/Pd-C reduce a benzene ring?
   - Ito's Topic 5 p38 draws benzene → cyclohexane.
   - Qiao's L9 p16 says rings need forcing conditions.
   - The lexicon and the items follow Qiao.
   - Parks final AY22/23 1(n) (already parked) and the `catalytic-hydrogenation` drills.
2. **`not-taught-not-examined`**: `cuprate-conjugate`, `hbr-peroxide` and `nbs-allylic`.
   - No notes cover them and no key uses them, so by the minimal-theory rule they earn no marks.
   - Parked until you choose keep or drop.

Updated issues (3):

- **`hydrogenolysis`**: the Cl evidence above.
- **`nacn-enal`**: adds Qiao L5 p30 (cyanide adds 1,4 to an enone in acid). This makes the script's 1,4 answer more defensible than I said before. The item still says 1,2 until you decide.
- **`enone-nabh4`**: corrected substrate (cyclopentenone).

Totals: 31 open issues; 34 past-paper items and 36 drills parked.

## Checks

- `tools/build_lexicon.py`: 144 entries, 136 example reactions, all RDKit-checked.
- The cm2031 and past-paper packs, the Atlas chain and the app all rebuild.
- `npm test` 54/54 (one new test: every entry has `taught`, beyond notes are well formed, and rule drills never mark a beyond claim).
- The Python pack tests pass 8/8; the smoke test and the Atlas drill check pass.
- In the browser (Playwright, file URL), the lexicon entry and the new issue both render with no console errors.
