#!/usr/bin/env python3
"""Build the CM2031 past-paper pack (app/content/cm2031-pastpapers.json).

Source: hand-transcribed question parts in modules/CM2031/pastpaper/*.json, one file per paper,
each keyed to an audit row (paper, q) in modules/CM2031/audit.csv. Structures are SMILES read off the
rendered question and key pages (option 2 of reports/plan-cm2031-pack_v1_2026-12-05.md). Answers are
worked out, not copied from the keys; where a key is wrong or doubtful the item says so.

What the tool checks, and aborts on:
- HELD-OUT GUARD (tools/heldout_guard.py): every item's paper identity and provenance text against
  manifest.csv. Held-out papers and the CA1_*_Merged compilations can never become items.
- Every SMILES parses (RDKit). Every molecule that carries stereo (tetrahedral or double bond) must be
  covered by a `checks` entry, and every claim there is verified: `rel` (cis/trans across a ring, from
  3D embeddings), `cip` (R/S) and `ez` (E/Z). Atom-map numbers in a check's SMILES name the atoms;
  maps are stripped before drawing.
- Every item maps to an audit row, its chunk resolves through the audit skill, marks come from the audit,
  and every `lex` id is a real lexicon entry.

Item file format (one JSON list per paper):
  {"paper": "CA1 AY20/21", "q": "1(1)A", "lex": ["sn1"],
   "schemes": {"a": {"r": [smiles...], "above": "html", "below": "html", "p": [smiles...]}},
   "prompt": "html with <x-scheme e=\"@a\" hide=\"p\"></x-scheme> and <x-mols s=\"smi smi\" c=\"cap|cap\"></x-mols>",
   "answer": "html", "rubric": ["..."],
   "key": "how the lecturer's key marks it (optional)",
   "basis": {"kind": "notes|claude|textbook", "ref": "html"}  (optional; default: the paper's key),
   "textbook": {"says": "html", "ref": "book and topic"}  (optional: where the textbook differs from the course),
   "flag": "chemistry not settled (optional)",
   "checks": [{"smiles": "mapped smiles", "rel": [[a, sa, b, sb, "cis"]], "cip": {"3": "R"}, "ez": {"2,3": "Z"}}]}

Usage: python3 tools/build_cm2031_pastpaper_pack.py
"""
import csv
import html
import json
import pathlib
import re
import sys

import numpy as np
from rdkit import Chem
from rdkit.Chem import AllChem, rdCIPLabeler

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from heldout_guard import AUDIT_PAPER, HeldOutError, base_kind, check_row, load_held_out  # noqa: E402
import cm2031_issues  # noqa: E402
from molsvg import mol_svg  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
MODULE = "CM2031"
AUDIT = ROOT / "modules" / MODULE / "audit.csv"
ITEMS_DIR = ROOT / "modules" / MODULE / "pastpaper"
LEXICON_DIR = ROOT / "modules" / MODULE / "lexicon"
BUNDLED = ROOT / "app" / "content" / "cm2031.json"
OUT = ROOT / "app" / "content" / "cm2031-pastpapers.json"

SCHEME_REF = re.compile(r'<x-scheme e="([^"]+)"')
MOLS_TAG = re.compile(r'<x-mols s="([^"]+)"')


class ChemError(Exception):
    """A structure or stereo claim failed its RDKit check."""


# ---------------------------------------------------------------------------
# Structures
# ---------------------------------------------------------------------------
def parse(smiles):
    """Parse with RDKit. A mapped explicit hydrogen ([H:5]) is kept as an atom, so a check can name it
    (a ring-fusion H, say); every other explicit H is removed as usual."""
    ps = Chem.SmilesParserParams()
    ps.removeHs = False
    m = Chem.MolFromSmiles(smiles, ps)
    if m is not None:
        rp = Chem.RemoveHsParameters()
        rp.removeMapped = False
        m = Chem.RemoveHs(m, rp)
    if m is None:
        raise ChemError(f"RDKit cannot parse {smiles!r}")
    return m


def display_key(smiles):
    """Canonical SMILES with atom maps removed: the key under which the drawing is stored."""
    m = parse(smiles)
    for a in m.GetAtoms():
        a.SetAtomMapNum(0)
    return Chem.MolToSmiles(Chem.RemoveHs(m))


def has_stereo(smiles):
    m = parse(smiles)
    if any(a.GetChiralTag() != Chem.ChiralType.CHI_UNSPECIFIED for a in m.GetAtoms()):
        return True
    return any(b.GetStereo() != Chem.BondStereo.STEREONONE for b in m.GetBonds())


def _by_map(m):
    out = {a.GetAtomMapNum(): a.GetIdx() for a in m.GetAtoms() if a.GetAtomMapNum()}
    return out


def ring_side(smiles, a, sa, b, sb, seeds=(7, 11, 23, 42, 97)):
    """'cis' or 'trans': are substituent sa (on ring atom a) and sb (on ring atom b) on the same face?

    The reference ring is the smallest ring holding a and b but neither substituent. Every embedding
    (several random seeds) must agree, else the claim is not decidable and the build stops.
    """
    m = parse(smiles)
    idx = _by_map(m)
    for k in (a, sa, b, sb):
        if k not in idx:
            raise ChemError(f"{smiles}: no atom with map number {k}")
    a, sa, b, sb = (idx[k] for k in (a, sa, b, sb))
    rings = [set(r) for r in m.GetRingInfo().AtomRings() if a in r and b in r and sa not in r and sb not in r]
    if not rings:
        raise ChemError(f"{smiles}: no ring holds atoms {a} and {b} without their substituents")
    ring = sorted(min(rings, key=len))
    mh = Chem.AddHs(m)

    def partner(c, s):
        """The other substituent on ring atom c (outside the reference ring), if it has one."""
        others = [n.GetIdx() for n in mh.GetAtomWithIdx(c).GetNeighbors() if n.GetIdx() not in ring and n.GetIdx() != s]
        return others[0] if len(others) == 1 else None

    def side(pos, normal, c, s):
        # Compare the substituent with its partner on the same carbon: robust even when the substituent
        # lies near the ring's mean plane (a fused epoxide O, a ring-fusion bond).
        up = np.dot(normal, pos[s] - pos[c])
        o = partner(c, s)
        return np.sign(up - np.dot(normal, pos[o] - pos[c])) if o is not None else np.sign(up)

    answers = set()
    for seed in seeds:
        if AllChem.EmbedMolecule(mh, randomSeed=seed) != 0:
            raise ChemError(f"{smiles}: 3D embedding failed")
        pos = mh.GetConformer().GetPositions()
        pts = pos[ring]
        normal = np.linalg.svd(pts - pts.mean(axis=0))[2][2]
        answers.add("cis" if side(pos, normal, a, sa) == side(pos, normal, b, sb) else "trans")
    if len(answers) != 1:
        raise ChemError(f"{smiles}: cis/trans of {a},{b} differs between embeddings")
    return answers.pop()


def cip_labels(smiles):
    m = parse(smiles)
    rdCIPLabeler.AssignCIPLabels(m)
    atoms = {a.GetAtomMapNum(): a.GetProp("_CIPCode") for a in m.GetAtoms() if a.GetAtomMapNum() and a.HasProp("_CIPCode")}
    bonds = {}
    for bd in m.GetBonds():
        i, j = bd.GetBeginAtom().GetAtomMapNum(), bd.GetEndAtom().GetAtomMapNum()
        if i and j and bd.HasProp("_CIPCode"):
            bonds[f"{min(i, j)},{max(i, j)}"] = bd.GetProp("_CIPCode")
    return atoms, bonds


def run_check(chk, where):
    smi = chk["smiles"]
    for a, sa, b, sb, want in chk.get("rel", []):
        got = ring_side(smi, a, sa, b, sb)
        if got != want:
            raise ChemError(f"{where}: {smi} claims {a}/{b} {want} but RDKit finds {got}")
    if chk.get("cip") or chk.get("ez"):
        atoms, bonds = cip_labels(smi)
        for k, want in (chk.get("cip") or {}).items():
            if atoms.get(int(k)) != want:
                raise ChemError(f"{where}: {smi} claims atom {k} is {want}; CIP gives {atoms.get(int(k))}")
        for k, want in (chk.get("ez") or {}).items():
            i, j = sorted(int(x) for x in k.split(","))
            if bonds.get(f"{i},{j}") != want:
                raise ChemError(f"{where}: {smi} claims bond {k} is {want}; CIP gives {bonds.get(f'{i},{j}')}")
    if not (chk.get("rel") or chk.get("cip") or chk.get("ez")):
        raise ChemError(f"{where}: check for {smi} makes no claim")


# ---------------------------------------------------------------------------
# Inputs
# ---------------------------------------------------------------------------
def load_audit(path=AUDIT):
    with open(path, newline="") as fh:
        return {(r["paper"].strip(), r["q"].strip()): r for r in csv.DictReader(fh)}


def load_lexicon():
    out = {}
    for f in sorted(LEXICON_DIR.glob("*.json")):
        if f.name == "lexicon.json":
            continue
        for e in json.loads(f.read_text()):
            out[e["id"]] = e
    return out


def load_entries(items_dir=ITEMS_DIR):
    entries = []
    for f in sorted(items_dir.glob("*.json")):
        for e in json.loads(f.read_text()):
            e["_file"] = f.name
            entries.append(e)
    return entries


def skill_to_chunk(bundled=BUNDLED):
    mod = json.loads(bundled.read_text())["modules"][0]
    return {c["skill"]: f"{mod['code']}/{c['id']}" for c in mod["chunks"]}


# ---------------------------------------------------------------------------
# Item text
# ---------------------------------------------------------------------------
def item_id(paper, q):
    m = AUDIT_PAPER.match(paper)
    tag = {"final": "f", "ca1": "c1", "ca2": "c2"}[base_kind(m.group("kind"))]
    yy = m.group("year").replace("AY", "").replace("/", "")
    return f"pp-cm2031-{tag}{yy}-q{re.sub(r'[^a-z0-9]+', '', q.lower())}"


def author_of(paper):
    m = AUDIT_PAPER.match(paper)
    kind = {"final": "final", "ca1": "CA1", "ca2": "CA2"}[base_kind(m.group("kind"))]
    return f"{MODULE} {kind} {m.group('year')}"


def source_of(paper, q):
    return f"{author_of(paper)} Q{q} (past paper)"


def lex_links(ids, lexicon):
    links = ", ".join(
        f'<a class="link" href="#/lexicon" data-a="lex-show" data-entry="{html.escape(i)}">{html.escape(lexicon[i]["name"])}</a>' for i in ids)
    return f'<p class="sm">Lexicon: {links}.</p>' if ids else ""


# Every answer says what it rests on (decision 11: the course first; the textbook only where the course is silent).
SCRIPT_PAPERS = {"CA2 AY23/24"}   # the only "key" that is a handwritten, unofficial script
BASIS_KINDS = ("key", "notes", "claude", "textbook")


def basis_of(e):
    b = e.get("basis") or {"kind": "key"}
    if b.get("kind") not in BASIS_KINDS or (b["kind"] != "key" and not b.get("ref")):
        raise ValueError(f"{e['paper']} Q{e['q']}: bad basis {b}")
    t = e.get("textbook")
    if t is not None and (set(t) != {"says", "ref"} or not all(t.values())):
        raise ValueError(f"{e['paper']} Q{e['q']}: textbook needs exactly 'says' and 'ref'")
    return b


def source_html(e):
    b = basis_of(e)
    if b["kind"] == "key":
        what = ("the handwritten script for this paper (unofficial, not the lecturer's)" if e["paper"] in SCRIPT_PAPERS
                else "the lecturer's answer key")
        text = f"Course answer: follows {what}."
    elif b["kind"] == "notes":
        text = f"Course answer: follows the lecture notes ({b['ref']}). The key differs; see below."
    elif b["kind"] == "textbook":
        text = f"Textbook answer, because the course does not cover this case: {b['ref']}."
    else:
        text = f"Claude-written: {b['ref']}."
    return f'<p class="sm basis">{text}</p>'


def answer_html(e, lexicon):
    out = e["answer"] + source_html(e)
    if e.get("textbook"):
        t = e["textbook"]
        out += ('<section class="differs"><h3><span class="neq" aria-hidden="true">≠</span>Textbook differs</h3>'
                f'<p>{t["says"]}</p><p class="sm">{t["ref"]}</p></section>')
    if e.get("key"):
        out += f'<p class="open-h">How the key marks it</p><p>{e["key"]}</p>'
    if e.get("flag"):
        out += ('<section class="unsettled"><h3><span class="qm" aria-hidden="true">?</span>Not settled</h3>'
                f'<p>{e["flag"]}</p></section>')
    return out + lex_links(e.get("lex", []), lexicon)


# ---------------------------------------------------------------------------
# Build
# ---------------------------------------------------------------------------
def build(entries, audit, held, lexicon, chunks):
    items, schemes, molecules = [], {}, {}
    seen_ids = set()

    def mol(smi, where):
        key = display_key(smi)
        if key not in molecules:
            molecules[key] = mol_svg(key)
        return key

    for e in entries:
        paper, q = e["paper"].strip(), e["q"].strip()
        where = f"{e.get('_file', '?')}: {paper} Q{q}"
        row = audit.get((paper, q))
        if row is None:
            raise KeyError(f"{where}: no audit row")
        iid = item_id(paper, q)
        # Held-out guard first, on everything the item will show.
        check_row(row, MODULE, held, emitted=(source_of(paper, q), e["prompt"], e["answer"], e.get("key", ""), e.get("flag", ""),
                                                 json.dumps(e.get("basis", {})), json.dumps(e.get("textbook", {}))))
        if iid in seen_ids:
            raise ValueError(f"{where}: duplicate item {iid}")
        seen_ids.add(iid)
        for lx in e.get("lex", []):
            if lx not in lexicon:
                raise KeyError(f"{where}: unknown lexicon entry {lx!r}")
        skill = row["skill"].strip()
        if skill not in chunks:
            raise KeyError(f"{where}: audit skill {skill!r} has no chunk in cm2031.json")

        # Molecules used by this item, and the stereo checks that cover them.
        used = []
        local = {}
        for name, s in (e.get("schemes") or {}).items():
            gid = f"{iid}-{name}"
            local[name] = gid
            schemes[gid] = {
                "r": [mol(x, where) for x in s.get("r", [])],
                "p": [mol(x, where) for x in s.get("p", [])],
                "above": s.get("above", ""),
                "below": s.get("below", ""),
            }
            used += s.get("r", []) + s.get("p", [])

        def fix_text(t):
            def scheme_sub(m):
                ref = m.group(1)
                if ref.startswith("@"):
                    if ref[1:] not in local:
                        raise KeyError(f"{where}: unknown scheme {ref}")
                    return f'<x-scheme e="{local[ref[1:]]}"'
                raise KeyError(f"{where}: past-paper items must use their own schemes, not {ref!r}")

            def mols_sub(m):
                smis = m.group(1).split()
                used.extend(smis)
                return f'<x-mols s="{" ".join(mol(x, where) for x in smis)}"'

            return MOLS_TAG.sub(mols_sub, SCHEME_REF.sub(scheme_sub, t))

        prompt, answer = fix_text(e["prompt"]), fix_text(answer_html(e, lexicon))
        checked = set()
        for chk in e.get("checks", []):
            run_check(chk, where)
            checked.add(display_key(chk["smiles"]))
        for smi in used:
            if has_stereo(smi) and display_key(smi) not in checked:
                raise ChemError(f"{where}: {smi} carries stereo but no check covers it")
        marks = int(float(row["marks"]))
        items.append({
            "id": iid,
            "chunk": chunks[skill],
            "type": "self",
            "marks": marks,
            "prompt": prompt,
            "answer": answer,
            "rubric": list(e["rubric"]),
            "author": author_of(paper),
            "source": source_of(paper, q),
            "lex": list(e.get("lex", [])),
        })
    return items, schemes, molecules


def build_pack(items_dir=ITEMS_DIR, audit_path=AUDIT, manifest_path=None):
    held = load_held_out(manifest_path) if manifest_path else load_held_out()
    audit = load_audit(audit_path)
    lexicon = load_lexicon()
    items, schemes, molecules = build(load_entries(items_dir), audit, held, lexicon, skill_to_chunk())
    # Open problems (modules/CM2031/issues.json): their items stay out of practice until the user decides.
    issues, parked, _ = cm2031_issues.resolve(cm2031_issues.load(), item_id, {i["id"] for i in items}, set(lexicon), held, MODULE)
    for it in items:
        if it["id"] in parked:
            it["parked"] = parked[it["id"]]
    papers = sorted({i["author"] for i in items})
    todo = sorted(k for k in audit if item_id(*k) not in {i["id"] for i in items})
    pack = {
        "format": "y2s2-content/1",
        "name": "CM2031 past-paper pack",
        "note": ("Real question parts from non-held-out CM2031 papers (" + ", ".join(papers) + "), with the "
                 "structures transcribed from the papers as SMILES and checked by RDKit. Each answer says what it rests "
                 "on: the course (key or lecture notes), the textbook where the course is silent, or Claude. Where the "
                 "textbook differs from the course, the item says so and names the book. Held-out papers are excluded in code."),
        "modules": [{"code": MODULE, "name": "Organic and bioorganic chemistry", "chunks": []}],
        "items": items,
        "schemes": schemes,
        "molecules": molecules,
        "issues": issues,
    }
    return pack, held, todo


def main():
    pack, held, todo = build_pack()
    OUT.write_text(json.dumps(pack, ensure_ascii=False, indent=1))
    n_papers = len({i["author"] for i in pack["items"]})
    print(f"Wrote {OUT.relative_to(ROOT)}: {len(pack['items'])} items from {n_papers} papers, "
          f"{len(pack['schemes'])} schemes, {len(pack['molecules'])} molecules. "
          f"Audit rows not yet authored: {len(todo)}. Open issues: {len(pack['issues'])}, "
          f"parking {sum(1 for i in pack['items'] if i.get('parked'))} items.")


if __name__ == "__main__":
    try:
        main()
    except (HeldOutError, ChemError) as err:
        sys.exit(f"ABORT: {err}")
