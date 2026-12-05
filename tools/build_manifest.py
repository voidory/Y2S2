#!/usr/bin/env python3
"""Build manifest.csv: one row per file on the Sources branch for CM2031 and CM2041.

Run from the repo root:  python3 tools/build_manifest.py [ref]   (default ref: origin/Sources)

Classification is by path rules below; anything the rules can't place gets
module=? so it shows up for a human to fix. The `text` column measures whether
pdftotext gets usable text (scanned and structure-heavy pages need to be read
as images). `held_out` marks the proposed mock papers: don't study from them.
"""
import csv, os, re, subprocess, sys, tempfile

REF = sys.argv[1] if len(sys.argv) > 1 else "origin/Sources"

def git(*a):
    return subprocess.run(["git", *a], capture_output=True, check=True).stdout

# Proposed held-out set: the most recent paper of each kind per module.
HELD_OUT = {
    "AY24 25 Soln.pdf",
    "CA1/CM2041 AY20242025 CA1 with answers.pdf",
    "CA2/Past year CA2 (AY24 25).pdf",
    "CA2/Past year CA2 solution (AY24 25).pdf",
    "Exam/CM2031_AY2425_Sem2_Final_Question [Easy].pdf",
    "Exam/CM2031_AY2425_Sem2_Final_Answer.pdf",
    "CA1/CM2031_AY2526_Sem2_CA1_Question.pdf",
    "CA1/CM2031_AY2526_Sem2_CA1_Answer.pdf",
    "CA2/2025-CA2-Qns.pdf",
    "CA2/2025-CA2-Ans.pdf",
    # Compilations: pp. 1-16 copy CA1 AY20/21-AY24/25; pp. 17-19 are images that match the held-out
    # AY25/26 CA1 (fingerprinted, never read: reports/cm2031-investigation_v1_2026-12-05.md §1.3).
    "CA1/CA1_Questions_Merged.pdf",
    "CA1/CA1_Answers_Merged.pdf",
}

def ay(s):
    """Normalise the many year spellings to AY20/21 form."""
    m = re.search(r"AY20(\d{2})20(\d{2})", s)                 # AY20222023
    if m: return f"AY{m.group(1)}/{m.group(2)}"
    m = re.search(r"AY ?(\d{2}) (\d{2})", s)                   # AY22 23, AY 24 25
    if m: return f"AY{m.group(1)}/{m.group(2)}"
    m = re.search(r"AY(\d{2})(\d{2})(?!\d)", s)                # AY2021, AY2526
    if m: return f"AY{m.group(1)}/{m.group(2)}"
    m = re.search(r"^CA2/20(\d{2})-CA2", s)                    # 2025-CA2 = sat Apr 2025
    if m:
        y = int(m.group(1)); return f"AY{y-1:02d}/{y:02d}"
    return ""

def classify(p):
    b = os.path.basename(p)
    # --- CM2041 ---
    if b.startswith("25S2 CM2041"):
        k = "revision" if "Revision" in b else ("appendix" if "Appendix" in b else "notes")
        return "CM2041", k, "kinetics/interactions (Goto)"
    if re.match(r"AY\d\d \d\d Soln\.pdf", b):
        return "CM2041", "final+soln", "both halves"
    if p.startswith("CA1/CM2041"):
        return "CM2041", "ca1+soln" if "answers" in b else "ca1", "thermo"
    if p.startswith("CA2/Past year CA2 solution"):
        return "CM2041", "ca2-soln", "kinetics (Goto)"
    if p.startswith("CA2/Past year CA2"):
        return "CM2041", "ca2", "kinetics (Goto)"
    if p.startswith("CA2/Solution 8"):
        return "CM2041", "tutorial-soln", "kinetics (Goto)"
    if re.match(r"(I|II|III|IV)\. ", b):
        return "CM2041", "notes", "thermo"
    if p.startswith("Tutorial/") and re.search(r"Law|Gases", b):
        k = "tutorial-soln" if re.search(r"solution|Answers", b) else "tutorial"
        return "CM2041", k, "thermo"
    if b == "Formula.pdf":
        return "CM2041", "appendix", "thermo (printed in paper)"
    # --- CM2031 ---
    if b.startswith("CM2031_Topic") or b in ("CM2031_Introduction.pdf", "CM2031_Cyclohexane.pdf", "4_Cycloalkane_Stereochmeistry.pdf"):
        return "CM2031", "notes-ans" if "Answer" in b else "notes", "Ito"
    if p.startswith("Qiao Yuan Materials/"):
        return "CM2031", "revision" if "revision" in b.lower() else "notes", "Qiao"
    if p.startswith("CA1/CA1_") and "Merged" in b:
        return "CM2031", "compilation", "Ito (contains held-out AY25/26)"
    if p.startswith("CA1/CM2031"):
        return "CM2031", "ca1-soln" if "Answer" in b else "ca1", "Ito"
    if re.match(r"CA2/20\d\d-CA2", p):
        return "CM2031", "ca2-soln" if "Ans" in b else "ca2", "Qiao"
    if p.startswith("CA2/Review 1") or b == "All Reactions.docx":
        return "CM2031", "revision", "Qiao (assumed)"
    if p.startswith("Exam/CM2031_"):
        return "CM2031", "final-soln" if "Answer" in b else "final", "both"
    if p.startswith("Exam/"):
        return "CM2031", "practice", "unknown author"
    if p.startswith("Tutorial/Week") or b.startswith("CM2031 Tutorial"):
        return "CM2031", "tutorial", "both"
    if b in ("HSAB.pdf", "SN_or_E.pdf", "S_P_B_Name.pdf", "Product_Flow.pdf"):
        return "CM2031", "summary-sheet", "unknown author"
    return None

def text_layer(path):
    try:
        pages = int(re.search(rb"Pages:\s+(\d+)", subprocess.run(["pdfinfo", path], capture_output=True).stdout).group(1))
        chars = len(re.sub(rb"\s", b"", subprocess.run(["pdftotext", path, "-"], capture_output=True).stdout))
    except Exception:
        return "", ""
    per = chars // max(pages, 1)
    return pages, ("scan" if per < 20 else "mostly-images" if per < 150 else "text")

rows = []
with tempfile.TemporaryDirectory() as td:
    for p in git("ls-tree", "-r", "--name-only", REF).decode().splitlines():
        c = classify(p)
        if c is None:
            continue
        module, kind, part = c
        pages, text = "", ""
        if p.lower().endswith(".pdf"):
            tmp = os.path.join(td, "f.pdf")
            with open(tmp, "wb") as fh:
                fh.write(git("show", f"{REF}:{p}"))
            pages, text = text_layer(tmp)
        rows.append(dict(module=module, kind=kind, part=part, year=ay(p), pages=pages,
                         text=text, held_out="yes" if p in HELD_OUT else "", path=p))

rows.sort(key=lambda r: (r["module"], r["kind"], r["year"], r["path"]))
with open("manifest.csv", "w", newline="") as fh:
    w = csv.DictWriter(fh, fieldnames=list(rows[0]))
    w.writeheader(); w.writerows(rows)
print(f"{len(rows)} rows -> manifest.csv")
