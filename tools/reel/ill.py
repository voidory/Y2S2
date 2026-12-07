"""Custom illustrations for the reels (drawn by Claude, not taken from the slides).

Molecules are RDKit 2D drawings (tools/molsvg.py). The chair is projected from an RDKit 3D conformer of
4-tert-butylcyclohexanone, so the axial and equatorial directions are the molecule's own, not hand-placed.
reel.html animates the parts by their class names.
"""
import math
import sys
import pathlib

import numpy as np
from rdkit import Chem
from rdkit.Chem import AllChem

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from molsvg import mol_svg  # noqa: E402


def cis_trans_14(smiles):
    """'cis' or 'trans' for the two non-H substituents on a 1,4-disubstituted cyclohexane, from a 3D embedding."""
    m = Chem.AddHs(Chem.MolFromSmiles(smiles))
    AllChem.EmbedMolecule(m, randomSeed=7)
    AllChem.MMFFOptimizeMolecule(m)
    c = m.GetConformer().GetPositions()
    ring = next(r for r in m.GetRingInfo().AtomRings() if len(r) == 6)
    P = c[list(ring)]
    n = np.linalg.svd(P - P.mean(0))[2][2]
    sides = [np.sign(np.dot(c[nb.GetIdx()] - c[a], n)) for a in ring for nb in m.GetAtomWithIdx(a).GetNeighbors()
             if nb.GetIdx() not in ring and nb.GetSymbol() != "H"]
    if len(sides) != 2:
        raise ValueError(f"{smiles}: expected two ring substituents")
    return "cis" if sides[0] == sides[1] else "trans"


def chair_svg(turn_deg=-40, tilt_deg=15):
    """4-tert-butylcyclohexanone as a chair, seen from the side and a little above, with the two attack paths.

    Classes: .ring (ring bonds), .sub (C=O and t-Bu), .axh (the axial H on C3 and C5, same face as axial attack),
    .ax / .eq (attack arrows; their labels are text.lab), and highlight rings circle.hl.hl-c1 (C1), .hl-c26 (C2, C6),
    .hl-axh (the C3/C5 axial H) for the why boxes' zoom. Coordinates are in a 900 x 560 box.
    """
    m = Chem.AddHs(Chem.MolFromSmiles("O=C1CCC(C(C)(C)C)CC1"))
    cids = list(AllChem.EmbedMultipleConfs(m, 20, randomSeed=11))
    E = [e for _, e in AllChem.MMFFOptimizeMoleculeConfs(m)]
    X = m.GetConformer(cids[int(np.argmin(E))]).GetPositions()   # lowest-energy conformer: chair, t-Bu equatorial
    ring = list(next(r for r in m.GetRingInfo().AtomRings() if len(r) == 6))
    c1 = next(a for a in ring if any(nb.GetSymbol() == "O" for nb in m.GetAtomWithIdx(a).GetNeighbors()))
    o = next(nb.GetIdx() for nb in m.GetAtomWithIdx(c1).GetNeighbors() if nb.GetSymbol() == "O")
    nbr = lambda a: [nb.GetIdx() for nb in m.GetAtomWithIdx(a).GetNeighbors()]
    # ring order starting at C1
    order = [c1]
    while len(order) < 6:
        order.append(next(b for b in nbr(order[-1]) if b in ring and b not in order))
    c4 = order[3]
    tbu = next(b for b in nbr(c4) if b not in ring and m.GetAtomWithIdx(b).GetSymbol() == "C")
    P = X[order]
    cen = P.mean(0)
    n = np.linalg.svd(P - cen)[2][2]
    # axial H on C3 and C5: the H whose bond is most parallel to the ring normal
    def axial_h(a):
        hs = [b for b in nbr(a) if m.GetAtomWithIdx(b).GetSymbol() == "H"]
        return max(hs, key=lambda h: abs(np.dot(X[h] - X[a], n)))
    h3, h5 = axial_h(order[2]), axial_h(order[4])
    up = np.sign(np.dot(X[h3] - X[order[2]], n)) * n   # the face the C3/C5 axial H atoms point to
    # camera: x roughly along C4 -> C1, turned 40 degrees about the up axis so the near and far edges separate,
    # and tilted 15 degrees so the top face shows (the usual textbook chair view)
    ex = X[c1] - X[c4]; ex -= np.dot(ex, up) * up; ex /= np.linalg.norm(ex)
    ez = np.cross(ex, up)
    turn = math.radians(turn_deg)
    ex, ez = ex * math.cos(turn) + ez * math.sin(turn), -ex * math.sin(turn) + ez * math.cos(turn)
    tilt = math.radians(tilt_deg)
    ey = up * math.cos(tilt) + ez * math.sin(tilt)
    proj = lambda p: np.array([np.dot(p - cen, ex), -np.dot(p - cen, ey)])
    pts = {i: proj(X[i]) for i in order + [o, tbu, h3, h5]}
    # fit to the box (ring + substituents), leaving room above for the axial arrow and at the right for the side one
    allp = np.array(list(pts.values()))
    lo, hi = allp.min(0), allp.max(0)
    s = min(520 / (hi[0] - lo[0]), 260 / (hi[1] - lo[1]))
    off = np.array([90 - lo[0] * s, 230 - lo[1] * s])
    q = {i: p * s + off for i, p in pts.items()}
    f = lambda p: f"{p[0]:.1f},{p[1]:.1f}"
    line = lambda a, b, cls="": f'<path class="{cls}" d="M{f(a)} L{f(b)}"/>'
    ring_d = " ".join(("M" if k == 0 else "L") + f(q[a]) for k, a in enumerate(order)) + " Z"
    # C=O double bond: two parallel lines
    d = q[o] - q[c1]; nrm = np.array([-d[1], d[0]]) / np.linalg.norm(d) * 5
    parts = [f'<path class="ring" d="{ring_d}"/>',
             f'<g class="sub">{line(q[c1] + nrm, q[o] + nrm)}{line(q[c1] - nrm, q[o] - nrm)}<text x="{q[o][0] + 14:.0f}" y="{q[o][1] + 10:.0f}">O</text>',
             f'{line(q[c4], q[tbu])}<text x="{q[tbu][0] - 70:.0f}" y="{q[tbu][1] + 12:.0f}">t-Bu</text></g>',
             f'<g class="axh">{line(q[order[2]], q[h3])}{line(q[order[4]], q[h5])}'
             f'<text x="{q[h3][0] - 10:.0f}" y="{q[h3][1] - 12:.0f}">H</text><text x="{q[h5][0] - 10:.0f}" y="{q[h5][1] - 12:.0f}">H</text></g>']
    ring_hl = lambda p, cls, r=26: f'<circle class="hl {cls}" cx="{p[0]:.1f}" cy="{p[1]:.1f}" r="{r}"/>'
    parts.insert(0, ring_hl(q[c1], "hl-c1") + ring_hl(q[order[1]], "hl-c26") + ring_hl(q[order[5]], "hl-c26")
                 + ring_hl(q[h3], "hl-axh", 22) + ring_hl(q[h5], "hl-axh", 22))
    # attack paths onto C1: axial = straight down the up-axis; equatorial = in from the side, outward along C4 -> C1
    c = q[c1]
    ax0 = c + np.array([0, -200]); parts.append(f'<g class="ax"><path class="arr" d="M{f(ax0)} L{f(c + np.array([0, -18]))}"/>'
                                                f'<text class="lab" x="{ax0[0] + 16:.0f}" y="{ax0[1] + 30:.0f}">small H⁻: axial</text></g>')
    eq0 = c + np.array([190, 70]); parts.append(f'<g class="eq"><path class="arr" d="M{f(eq0)} L{f(c + np.array([18, 6]))}"/>'
                                                f'<text class="lab" x="{eq0[0] - 150:.0f}" y="{eq0[1] + 42:.0f}">bulky H⁻: equatorial</text></g>')
    return ('<svg class="chair" viewBox="0 0 900 560" width="900" height="560"><defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" '
            'markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="ahd"/></marker></defs>'
            + "".join(parts) + "</svg>")


if __name__ == "__main__":
    out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "chair.svg")
    out.write_text(chair_svg())
    for s in ("CC(C)(C)[C@H]1CC[C@H](O)CC1", "CC(C)(C)[C@H]1CC[C@@H](O)CC1"):
        print(s, cis_trans_14(s))
