"""Rank mechanism steps by crowding: the closest pair of atoms that are neither bonded nor 1,3-related (or that sit in
different species), in RDKit layout units (one bond is about 1.5). Under ~0.5 is an overlap; under ~0.9 is worth a
look. Usage: python3 tools/mech_crowding.py [N]  (prints the N most crowded steps, default 20)."""
import json, math, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import mechsvg
from rdkit import Chem

ROOT = pathlib.Path(__file__).resolve().parent.parent


def worst_gaps(mech):
    mols, orig = [], mechsvg.draw
    mechsvg.draw = lambda m, a: (mols.append(Chem.Mol(m)), "")[1]
    try:
        mechsvg.render(mech)
    finally:
        mechsvg.draw = orig
    for i, m in enumerate(mols):
        c, dm = m.GetConformer(), Chem.GetDistanceMatrix(m)
        frag = {a: k for k, f in enumerate(Chem.GetMolFrags(m)) for a in f}
        best = 9.0
        for a in range(m.GetNumAtoms()):
            pa = c.GetAtomPosition(a)
            for b in range(a + 1, m.GetNumAtoms()):
                if frag[a] == frag[b] and dm[a][b] < 3:
                    continue
                pb = c.GetAtomPosition(b)
                best = min(best, math.hypot(pa.x - pb.x, pa.y - pb.y))
        yield i + 1, best


if __name__ == "__main__":
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 20
    rows = sorted((g, m["id"], s) for m in json.loads((ROOT / "modules/CM2031/mechanisms.json").read_text())
                  for s, g in worst_gaps(m))
    for g, mid, s in rows[:n]:
        print(f"{g:.2f}  {mid} step {s}")
