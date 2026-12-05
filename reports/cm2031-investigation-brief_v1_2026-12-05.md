# Investigation brief for Claude: CM2031 past-paper pack feasibility

**Purpose.** Resolve the open questions that block building the CM2031 past-paper content pack, so a later session can author it with confidence. This is an **investigation and findings** task: produce answers and a short report, do **not** author pack items or change app code yet. The held-out boundary (Q1) is a correctness/integrity gate — settle it before anyone writes a single CM2031 item.

**Read first.** `reports/plan-cm2031-pack_v1_2026-12-05.md` (the full plan this brief serves) and `CLAUDE.md` (operating rules, held-out policy, accuracy rules). Background on how the current CM2041 pack was built is in `tools/PASTPAPER_PACK.md` and `tools/build_pastpaper_pack.py` — the CM2031 pack will mirror it.

**Where things are.** Work from `main` (the trunk). Source course PDFs are on the `Sources` branch (read with `git show origin/Sources:"<path>"`). The audit is `modules/CM2031/audit.csv`; the lexicon is `modules/CM2031/lexicon/*.json`; the existing public pack is `app/content/cm2031.json`; the structure/drawing tools are `tools/build_cm2031_pack.py`, `tools/build_lexicon.py`, `tools/molsvg.py`.

---

## Q1 (GATE) — Confirm the held-out boundary for CM2031

**Preliminary finding (verify, don't just trust).** I read `manifest.csv` and the CM2031 audit. The manifest marks exactly these CM2031 files `held_out=yes`:
- `ca1` / `ca1-soln` **AY25/26** (Ito) — `CA1/CM2031_AY2526_Sem2_CA1_*.pdf`
- `ca2` / `ca2-soln` **AY24/25** (Qiao) — `CA2/2025-CA2-*.pdf`
- `final` / `final-soln` **AY24/25** (both) — `Exam/CM2031_AY2425_Sem2_Final_*.pdf`

Every CM2031 **CA1 AY24/25** row is `held_out=''` (NOT held out). The audit's distinct paper labels are: CA1 AY20/21–AY24/25, CA2 AY21/22–AY23/24, finals AY20/21–AY23/24 — i.e. the audit contains no AY24/25 final, no AY24/25 CA2, and no AY25/26 CA1. So on the manifest's authority, **CA1 AY24/25 is usable and there is no mislabel** — the held-out CA1 (AY25/26) simply was never audited into `audit.csv`.

**Why confirm anyway.** The original handoff said "hold out the most recent paper *of each kind*," and an earlier note guessed the held-out CM2031 CA1 might be AY24/25. The manifest (source of truth) says AY25/26. Also, `CLAUDE.md` warns the `CA1/CA1_*_Merged.pdf` compilations "probably contain the held-out AY25/26 CA1" and must be treated as held-out.

**Do this:**
1. Re-derive the held-out set straight from `manifest.csv` (`held_out=yes`) and list the `(kind, year)` identities. Confirm it matches the preliminary finding above.
2. Intersect those identities with the audit's distinct `paper` values. Confirm no held-out paper appears in `audit.csv`.
3. Open the two `CA1/CA1_*_Merged.pdf` compilations enough to decide whether they contain the AY25/26 CA1 (the held-out one). If they do, confirm they are flagged/treated held-out and that nothing in the audit was sourced from them. (You can read these from `Sources`; see Q2 about whether you can render them.)
4. **Deliverable:** a one-paragraph ruling — exactly which CM2031 papers are safe to author from, and explicit confirmation that CA1 AY24/25 is or isn't in scope. If anything contradicts the manifest, say so loudly; do not resolve it by assumption.

## Q2 — Can the papers actually be read in your environment, and is RDKit installable?

The sandbox I planned in had **no PDF tooling** (`pdftoppm`, `pdftotext`, `pdfimages`, `mutool`, `gs` all missing; no PyMuPDF/pdfplumber/Pillow) and **no RDKit**, and `pip` could not install into the default (read-only) prefix. Your environment may differ — check, don't assume.

**Do this:**
1. Report what's available: `command -v pdftoppm pdftotext pdfimages mutool gs`; `python3 -c "import fitz"` / `pdfplumber` / `PIL`; `python3 -c "import rdkit; print(rdkit.__version__)"`.
2. If RDKit is missing, test whether it installs **to a writable target dir**: `pip install --target /tmp/pylibs rdkit` then `PYTHONPATH=/tmp/pylibs python3 -c "import rdkit; from rdkit import Chem; print(Chem.MolToSmiles(Chem.MolFromSmiles('CCO')))"`. Report success/failure. (A `--dry-run` resolved in my sandbox but did not prove a real download — actually run it.)
3. If PDF tooling is missing, test installing poppler or PyMuPDF similarly, OR confirm you can render a `Sources` PDF to images some other way. The CM2031 papers are scans/structure images; the text layer omits structures, so page-image rendering (`pdftoppm -r 70 -png`, tile 4-up per `CLAUDE.md`) is the only faithful read.
4. **Deliverable:** a yes/no on each of — (a) can you render the CM2031 PDFs to read them; (b) can you run RDKit to validate/draw SMILES. These decide which plan option is open (see the plan's §"three options").

## Q3 — Lexicon coverage of the audited questions

The plan's recommended first pass (option 1) authors only questions whose reaction already exists in the lexicon, reusing its SMILES/`<x-scheme>` drawings — no new structures, no RDKit-authoring. Quantify how far that gets.

**Do this:**
1. The lexicon has 144 entries, 136 with a SMILES `ex`, 116 citing ≥1 paper in `seen`. For each non-held-out audited question part (`modules/CM2031/audit.csv`), determine whether a lexicon entry's `seen` list cites that exact paper+question (the `seen` strings look like `"final AY22/23 1(i)"`, `"CA2 AY23/24 1 box 5"`).
2. Produce a coverage table: per paper, how many audited parts (a) map to an existing lexicon entry (authorable now, option 1), (b) are `explain`/`recall`/`propose` text-only (authorable now regardless of RDKit), (c) need a NEW structure/SMILES (needs RDKit — option 2, or deferred option 3). Use the audit `type` column (`compute/derive/explain/recall/propose/predict/mechanism`).
3. **Deliverable:** the coverage table + a count of how many items the option-1 first pass would yield and which audit rows fall into the "needs new SMILES" TODO bucket.

---

## Output

Write findings to `reports/cm2031-investigation_v1_<date>.md` (same naming scheme). It should let the next session either start authoring the option-1 pack immediately or know exactly what's blocked and why. Do not author pack items, add SMILES, or change `build_app.py`/`PACKS` in this task — investigation only. Keep the mechanical held-out guard idea intact for whoever builds the generator: it reads `manifest.csv` and refuses any held-out identity, exactly as `tools/build_pastpaper_pack.py` does for CM2041.

## Accuracy rules (from CLAUDE.md, non-negotiable)
Never invent exam content, mark-scheme wording, or numbers. Compute rather than trust tutor/student solutions (several CM2041 ones had errors; assume CM2031's can too). Say what each claim rests on. Flag uncertain chemistry (mechanisms, stereochemistry, spectra). Never read, quote, or author from a held-out paper.
