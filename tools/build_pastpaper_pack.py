"""Build the CM2041 past-paper pack (app/content/cm2041-pastpapers.json) from modules/CM2041/audit.csv.

Each non-held-out audit row becomes one `self` item attached to an existing bundled CM2041 chunk
(T1-T6, K1-K7, S1-S4 defined in app/content/cm2041.json). The text comes from
modules/CM2041/pastpaper/*.json: the question as printed (decision 12 allows past-paper text in the repo),
with figures redrawn as inline SVG, and a model answer written out step by step. Every number in an answer
is recomputed, not copied from the tutor solutions; where a solution is wrong the item uses the corrected
value and says so in its `check` note, which the app shows after the answer is revealed.

BUNDLING: the pack is a normal committed content pack under app/content/, listed in
tools/build_app.py PACKS, so it is inlined into app/index.html like the other bundled packs.

HELD-OUT GUARD (mechanical): the tool reads manifest.csv, builds the set of held-out paper identities
(held_out == 'yes', plus any CA1/CA1_*_Merged.pdf compilation), maps every audit row to the same
(module, kind, year) identity, and ABORTS if a row it is about to emit belongs to a held-out paper.
The CM2041 audit already excludes held-out rows, but the guard still runs so the mechanism is proven.

CM2031 has its own generator: tools/build_cm2031_pastpaper_pack.py.

Usage: python3 tools/build_pastpaper_pack.py
"""
import csv
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "manifest.csv"
AUDIT = ROOT / "modules" / "CM2041" / "audit.csv"
OUT = ROOT / "app" / "content" / "cm2041-pastpapers.json"

MODULE = "CM2041"


from heldout_guard import (  # noqa: E402  shared with the CM2031 generator
    AUDIT_PAPER, HeldOutError, base_kind, check_row, load_held_out, paper_identity,
    audit_identity as _audit_identity,
)


def audit_identity(paper):
    return _audit_identity(paper, MODULE)


# ---------------------------------------------------------------------------
# skill slug -> bundled CM2041 chunk id.
# The chunk ids and their scope are defined in app/content/cm2041.json (T1-T6, K1-K7, S1-S4).
# ERROR on any audit skill not in this map so a new slug is caught, never silently dropped.
# ---------------------------------------------------------------------------
SKILL_TO_CHUNK = {
    # Thermo
    "thermo.rev-adiabatic": "T1",
    "thermo.first-law-by-leg": "T1",
    "thermo.irreversible-adiabatic": "T1",
    "thermo.entropy-by-leg": "T2",
    "thermo.entropy-heat-transfer": "T2",
    "thermo.entropy-two-chamber": "T2",
    "thermo.transition-entropy": "T2",
    "thermo.vdw-series": "T3",
    "thermo.boyle-temperature": "T3",
    "thermo.kirchhoff": "T4",
    "thermo.cycle-efficiency": "T5",
    "thermo.state-vs-path": "T6",
    "thermo.vdw-constants-meaning": "T6",
    "thermo.internal-energy-structure": "T6",
    "thermo.real-gas-pressure": "T6",
    "thermo.cp-cv": "T8",  # T8 lives in cm2041-notes.json (first picked as notes-only; CA1 AY21/22 Q5 examines it)
    # Kinetics
    "kin.integrated-law": "K1",
    "kin.order-from-data": "K2",
    "kin.pressure-stoich": "K3",
    "kin.ssa": "K4",
    "kin.limiting-case": "K4",
    "kin.chain-ssa": "K5",
    "kin.enzyme": "K6",
    "kin.consecutive-max": "K7",
    # Interactions and surfaces
    "surf.young": "S1",
    "int.multipole-sum": "S2",
    "int.power-law-from-graph": "S3",
    "int.london-explain": "S3",
    "surf.double-layer": "S4",
    "surf.langmuir": "S4",
    "surf.tension-minimal-area": "S4",
    "surf.wire-float": "S4",
}


# ---------------------------------------------------------------------------
# Item content: modules/CM2041/pastpaper/<kind>-ay<yyyy>.json, one file per paper, transcribed from the
# source PDFs on the Sources branch (see each file's "source"). Each file has
#   questions: {q: stem shared by the parts of question q (HTML + TeX, may hold an inline SVG figure)}
#   items: {audit q: {prompt, answer, rubric: [[point, marks], ...], check: note on the source or null}}
# The item prompt is the question stem + the part prompt, so each item stands alone. Rubric marks sum to the
# audit's marks for the part: the papers give totals only, so the split per point is Claude's.
# TeX uses the app macros \conc \dd \un \rad (defined in app/src/gen.js TEX_MACROS).
# ---------------------------------------------------------------------------
PAPERS = ROOT / "modules" / MODULE / "pastpaper"


def para(text):
    """Wrap the leading run of text in <p>; a table or figure after it stays a block of its own."""
    if text.lstrip().startswith("<"):
        return text
    m = re.search(r"<(table|figure)\b", text)
    head, tail = (text[:m.start()], text[m.start():]) if m else (text, "")
    return f"<p>{head.strip()}</p>{tail}"


def load_content(folder=PAPERS):
    content = {}
    for f in sorted(folder.glob("*.json")):
        d = json.loads(f.read_text())
        for q, it in d["items"].items():
            stem = d.get("questions", {}).get(re.match(r"\d+", q).group(0), "")
            content[(d["paper"], q)] = dict(it, stem=stem, file=f.name)
    return content


# ---------------------------------------------------------------------------
# Item id: a stable slug from paper coordinates + question (no past-paper text).
# ---------------------------------------------------------------------------
def kind_tag(kind):
    return {"final": "f", "ca1": "c1", "ca2": "c2"}[base_kind(kind)]


def item_id(paper, q):
    m = AUDIT_PAPER.match(paper.strip())
    yy = m.group("year").replace("AY", "").replace("/", "")  # AY22/23 -> 2223
    tag = kind_tag(m.group("kind"))
    qslug = re.sub(r"[^a-z0-9]+", "", q.lower())
    return f"pp-cm2041-{tag}{yy}-q{qslug}"


def author_of(paper):
    m = AUDIT_PAPER.match(paper.strip())
    kind = {"final": "final", "ca1": "CA1", "ca2": "CA2"}[base_kind(m.group("kind"))]
    return f"CM2041 {kind} {m.group('year')}"


def source_of(paper, q):
    return f"{author_of(paper)} Q{q} (past paper)"


# ---------------------------------------------------------------------------
# Build.
# ---------------------------------------------------------------------------
def build_items(audit_rows, held_out, content=None):
    """Turn non-held-out audit rows into self items. ABORTS on a held-out identity."""
    content = load_content() if content is None else content
    items = []
    seen_ids = set()
    for r in audit_rows:
        paper, q = r["paper"].strip(), r["q"].strip()
        # Mechanical held-out guard (identity + provenance references): see tools/heldout_guard.py.
        check_row(r, MODULE, held_out, emitted=(source_of(paper, q),))
        skill = r["skill"].strip()
        if skill not in SKILL_TO_CHUNK:
            raise KeyError(f"audit skill {skill!r} has no chunk mapping (see app/content/cm2041.json)")
        key = (paper, q)
        if key not in content:
            raise KeyError(f"no authored content for {paper} Q{q}")
        marks = int(float(r["marks"]))
        if marks <= 0:
            raise ValueError(f"{paper} Q{q}: marks must be > 0")
        c = content[key]
        points, weights = [p for p, _ in c["rubric"]], [w for _, w in c["rubric"]]
        if sum(weights) != marks:
            raise ValueError(f"{paper} Q{q}: rubric marks sum to {sum(weights)}, the paper gives {marks}")
        iid = item_id(paper, q)
        if iid in seen_ids:
            raise ValueError(f"duplicate item id {iid}")
        seen_ids.add(iid)
        items.append({
            "id": iid,
            "chunk": f"{MODULE}/{SKILL_TO_CHUNK[skill]}",
            "type": "self",
            "marks": marks,
            "prompt": c["stem"] + para(c["prompt"]),
            "answer": c["answer"],
            "rubric": points,
            "weights": weights,
            "author": author_of(paper),
            "source": source_of(paper, q),
            **({"check": c["check"]} if c.get("check") else {}),
        })
    return items


def build_pack(audit_path=AUDIT, manifest_path=MANIFEST):
    held_out = load_held_out(manifest_path)
    with open(audit_path, newline="") as fh:
        audit_rows = list(csv.DictReader(fh))
    items = build_items(audit_rows, held_out)
    pack = {
        "format": "y2s2-content/1",
        "name": "CM2041 past-paper pack",
        "note": (
            "Real past-paper question parts from non-held-out CM2041 papers "
            "(CA1 AY21/22, AY22/23 & AY23/24; CA2 AY21/22, AY22/23, AY23/24; final AY22/23 & AY23/24), "
            "transcribed in modules/CM2041/pastpaper/*.json, with answers recomputed and rubric marks "
            "per point (Claude's split of each part's marks). Held-out papers are excluded in code."
        ),
        "modules": [
            {
                "code": MODULE,
                "name": "Physical chemistry: thermodynamics, kinetics, surfaces",
                # Empty chunks: store.mergePacks keeps the bundled CM2041 chunks (T1-T6, K1-K7,
                # S1-S4 in app/content/cm2041.json). Items attach by their chunk 'CM2041/<id>' string.
                "chunks": [],
            }
        ],
        "items": items,
    }
    return pack, held_out


def main():
    pack, held_out = build_pack()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(pack, ensure_ascii=False, indent=1))
    print(
        f"Wrote {OUT.relative_to(ROOT)}: {len(pack['items'])} self items from "
        f"{len({i['source'].rsplit(' Q', 1)[0] for i in pack['items']})} non-held-out CM2041 papers. "
        f"Held-out identities excluded: {sorted(held_out)}"
    )


if __name__ == "__main__":
    main()
