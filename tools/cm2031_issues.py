"""Open problems in the CM2031 content, parked until the user decides (modules/CM2031/issues.json).

Each issue says what is wrong (key against notes, course against textbook, no key answer, not yet checked)
and lists the past-paper items and lexicon entries it touches. Items and lexicon drills of a parked issue are
marked `parked: [issue ids]`; the app keeps them out of practice until the user picks an option marked
`asIs` (the item already says that) on the Resolve page. Any other choice waits for Claude to rewrite the item.

Issue: {id, category, title, problem, items: [[paper, q]], lex: [ids], course?, key?, textbook?, take?,
        options: [{id, label, asIs?}], park}
"""
import json
import pathlib

from heldout_guard import MERGED, HeldOutError, audit_identity

ROOT = pathlib.Path(__file__).resolve().parent.parent
ISSUES = ROOT / "modules" / "CM2031" / "issues.json"
CATEGORIES = {
    "rule": "Rules to set first",
    "key-vs-notes": "The key contradicts the lecture notes",
    "course-silent": "The course does not cover it",
    "course-vs-textbook": "Course and textbook differ",
    "key-gap": "No usable key answer (Claude-written)",
    "unchecked": "Not yet checked against the notes",
}
TEXT_FIELDS = ("title", "problem", "course", "key", "textbook", "take")


def load(path=ISSUES):
    return json.loads(pathlib.Path(path).read_text())


def resolve(issues, item_id, item_ids, lexicon_ids, held, module="CM2031"):
    """Validate and return (issues for the pack, {item id: [issue ids]}, {lexicon id: [issue ids]})."""
    seen, out, parked_items, parked_lex = set(), [], {}, {}
    for i in issues:
        where = f"issues.json {i.get('id')!r}"
        if not i.get("id") or i["id"] in seen:
            raise ValueError(f"{where}: missing or duplicate id")
        seen.add(i["id"])
        if i.get("category") not in CATEGORIES:
            raise ValueError(f"{where}: unknown category {i.get('category')!r}")
        if not i.get("title") or not i.get("problem"):
            raise ValueError(f"{where}: needs a title and a problem")
        opts = i.get("options") or []
        if len(opts) < 2 or len({o["id"] for o in opts}) != len(opts) or sum(bool(o.get("asIs")) for o in opts) != 1:
            raise ValueError(f"{where}: needs two or more options with distinct ids, exactly one marked asIs")
        for t in [i.get(k) or "" for k in TEXT_FIELDS] + [o["label"] for o in opts]:
            hit = MERGED.search(t) or next((r for r in held.refs if r and r in t), None)
            if hit:
                raise HeldOutError(f"{where}: cites a held-out file")
        ids = []
        for paper, q in i.get("items", []):
            if audit_identity(paper, module) in held:
                raise HeldOutError(f"{where}: {paper} is held out")
            iid = item_id(paper, q)
            if iid not in item_ids:
                raise KeyError(f"{where}: no item for {paper} Q{q}")
            ids.append(iid)
            if i.get("park", True):
                parked_items.setdefault(iid, []).append(i["id"])
        for lx in i.get("lex", []):
            if lx not in lexicon_ids:
                raise KeyError(f"{where}: unknown lexicon entry {lx!r}")
            if i.get("park", True):
                parked_lex.setdefault(lx, []).append(i["id"])
        refs = [f"{p} Q{q}" for p, q in i.get("items", [])]
        out.append({**{k: v for k, v in i.items() if k != "items"}, "items": ids, "refs": refs,
                    "categoryName": CATEGORIES[i["category"]], "park": i.get("park", True)})
    order = list(CATEGORIES)
    out.sort(key=lambda x: order.index(x["category"]))
    return out, parked_items, parked_lex
