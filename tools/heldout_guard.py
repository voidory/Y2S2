"""Mechanical held-out guard shared by the past-paper pack generators (CM2041, CM2031).

Held-out papers are the mock exams (`held_out == yes` in manifest.csv). A generator must never turn
one into an item. Two independent checks, both of which abort with HeldOutError:

1. Identity: the audit row's paper ("CA1 AY25/26") maps to a (module, kind, year) identity that a
   held-out manifest row also has.
2. Reference: the row's provenance text (taught_at, notes, and anything the generator is about to
   emit, such as `source`) names a held-out file, by path or basename, or any `*_Merged.pdf`
   compilation. This catches what identity matching cannot: the CA1 compilations have no year, so
   no audit row can ever share their identity, yet they contain the held-out AY25/26 CA1.
"""
import csv
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "manifest.csv"

# An audit `paper` is e.g. "final AY22/23", "CA1 AY22/23", "CA2 AY21/22".
AUDIT_PAPER = re.compile(r"^(?P<kind>final|CA1|CA2)\s+(?P<year>AY\d{2}/\d{2})$", re.IGNORECASE)
MERGED = re.compile(r"_Merged(\.pdf)?\b", re.IGNORECASE)


class HeldOutError(Exception):
    """Raised when a generator is asked to emit an item from a held-out paper."""


class HeldOut(set):
    """Set of held-out (module, kind, year) identities, plus `refs`: held-out paths and basenames."""

    def __init__(self, identities=(), refs=()):
        super().__init__(identities)
        self.refs = set(refs)


def base_kind(kind):
    """Manifest kinds carry suffixes (ca1-soln, final+soln); reduce to ca1 | ca2 | final | ..."""
    k = kind.strip().lower()
    for sep in ("+", "-", " "):
        k = k.split(sep)[0]
    return k


def paper_identity(module, kind, year):
    return (module.strip().upper(), base_kind(kind), (year or "").strip())


def audit_identity(paper, module):
    m = AUDIT_PAPER.match(paper.strip())
    if not m:
        raise ValueError(f"audit paper {paper!r} does not match 'final|CA1|CA2 AYyy/yy'")
    return paper_identity(module, m.group("kind"), m.group("year"))


def load_held_out(manifest_path=MANIFEST):
    """Held-out identities and file references from manifest.csv.

    A row is held out when held_out == 'yes'. CA1_*_Merged.pdf compilations are also treated as
    held out whatever the flag says (belt and braces: they are flagged since 5 Dec 2026).
    """
    held = HeldOut()
    with open(manifest_path, newline="") as fh:
        for row in csv.DictReader(fh):
            path = (row.get("path") or "").strip()
            if (row.get("held_out") or "").strip().lower() == "yes" or MERGED.search(path):
                held.add(paper_identity(row["module"], row["kind"], row.get("year", "")))
                held.refs.update({path, pathlib.PurePosixPath(path).name})
    return held


def check_row(row, module, held, emitted=()):
    """Abort if an audit row, or text about to be emitted for it, touches a held-out paper."""
    paper, q = row["paper"].strip(), row.get("q", "").strip()
    ident = audit_identity(paper, module)
    if ident in held:
        raise HeldOutError(
            f"refusing to emit a held-out paper: {paper} Q{q} maps to {ident}. "
            "Held-out papers must never become items."
        )
    texts = [row.get("taught_at") or "", row.get("notes") or "", *emitted]
    for t in texts:
        hit = MERGED.search(t) or next((r for r in getattr(held, "refs", ()) if r and r in t), None)
        if hit:
            ref = hit.group(0) if hasattr(hit, "group") else hit
            raise HeldOutError(f"refusing {paper} Q{q}: its provenance cites held-out file {ref!r}.")
    return ident
