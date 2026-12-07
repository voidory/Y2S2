"""Mechanisms: check the curved arrows with RDKit and draw each step as a small SVG.

Data: modules/CM2031/mechanisms.json (see tools/MECHANISMS.md). Each step is a SMILES with atom-map numbers on
every atom an arrow touches (explicit [H:n] for a hydrogen that moves), plus arrows written as strings:

  "lp:a>b"    a lone pair on a forms a bond a-b (or one more bond order if a-b exists)
  "a-b>b"     the a-b bond breaks (one order), its electrons go to b
  "a-b>b-c"   the a-b bond's electrons form a bond b-c (or raise its order)
  append " +" or " -" to force the side the arrow bows to (default: away from the molecule)

Single-electron (fishhook) arrows start with "~" and move one electron:

  "~rad:a>b"    the unpaired electron on a goes to make half of a bond a-b
  "~a-b>a"      one electron of the a-b bond goes to a (two such arrows, one to each end, are a homolysis)
  "~a-b>b-c"    one electron of the a-b bond goes to make half of a bond b-c

Electron transfer from a dissolving metal is "e>a": one electron arrives and atom a ends up holding it (a new anion,
or a radical anion's charge). It stands alone in its step. The notes draw only the result, so it is checked by
result, not arrow by arrow: the same skeleton (same atoms, hydrogens and bonded pairs; bond orders may shift), the
charge one lower, one radical more or fewer, and atom a among the atoms that changed.

A bond changes order only when two half-bonds meet (two fishhooks into the same new bond, or out of the same old
one); an odd number is an error. Fishhooks change no charges; the radicals are read off the frozen hydrogen counts
and must move as the arrows say (each electron that lands on an atom alone is a new radical there).

check() applies every arrow to the step's graph (bond orders and formal charges; hydrogen counts held fixed) and
compares the result with the next step, or with `end` after the last one. Stereo is not judged by the arrows: the
end SMILES is compared with the lexicon product separately (build_lexicon.py), stereo included.
"""
import math, re
from rdkit import Chem, RDLogger
RDLogger.DisableLog("rdApp.warning")
from rdkit.Chem import rdDepictor
from rdkit.Geometry import Point2D, Point3D
from rdkit.Chem.Draw import rdMolDraw2D
from molsvg import BOND, LINE, FONT, _num

ARROW = re.compile(r"^(~)?(?:(lp|rad):(\d+)|(\d+)-(\d+))>(?:(\d+)|(\d+)-(\d+))(?: ([+-]))?$")


def parse_arrow(s):
    """(source, destination, side); a fishhook's source is ("rad", a) or ("hbond", a, b), its destination as usual."""
    m = ARROW.match(s.strip())
    if not m:
        raise ValueError(f"cannot read arrow {s!r}")
    hook, kind, lp, a, b, t, t1, t2, side = m.groups()
    if kind == "rad" and not hook or kind == "lp" and hook:
        raise ValueError(f"arrow {s!r}: 'rad:' goes with a fishhook (~), 'lp:' with a full arrow")
    if kind:
        src = (kind, int(lp))
    else:
        src = ("hbond" if hook else "bond", int(a), int(b))
    dst = ("atom", int(t)) if t else ("pair", int(t1), int(t2))
    if kind == "rad" and dst[0] == "atom":           # ~rad:a>c means the half bond a-c
        dst = ("pair", int(lp), dst[1])
    return src, dst, {"+": 1, "-": -1}.get(side)


def is_hook(src):
    return src[0] in ("rad", "hbond")


def hook_effect(src, dst):
    """(half-bond changes {pair: ±1}, unpaired-electron changes {map: ±1}) for one fishhook."""
    half, rad = {}, {}
    key = lambda x, y: (min(x, y), max(x, y))
    if src[0] == "rad":
        a = src[1]; rad[a] = rad.get(a, 0) - 1
        if dst[0] != "pair" or a not in dst[1:]:
            raise ValueError(f"the electron on {a} can only make a bond from {a}")
        c = dst[2] if dst[1] == a else dst[1]
        half[key(a, c)] = half.get(key(a, c), 0) + 1
    else:
        a, b = src[1], src[2]
        half[key(a, b)] = half.get(key(a, b), 0) - 1
        if dst[0] == "atom":
            if dst[1] not in (a, b):
                raise ValueError(f"one electron of {a}-{b} can only go to {a} or {b}, or into a bond from one of them")
            rad[dst[1]] = rad.get(dst[1], 0) + 1
        else:
            if dst[1] not in (a, b):
                raise ValueError(f"one electron of {a}-{b} into pair {dst[1]}-{dst[2]}: the pair must start at {a} or {b}")
            # the electron stays with its atom (dst[1]) and pairs up in the new bond; the atom it left keeps its own
            other = b if dst[1] == a else a
            k2 = key(dst[1], dst[2]); half[k2] = half.get(k2, 0) + 1
    return half, rad


def load(smiles):
    p = Chem.SmilesParserParams(); p.removeHs = False; p.sanitize = False
    m = Chem.MolFromSmiles(smiles, p)
    if m is None:
        raise ValueError(f"RDKit cannot parse {smiles}")
    Chem.SanitizeMol(m, KEEP_KEKULE)                # a ring written in Kekulé form keeps its double bonds where written
    return m


KEEP_KEKULE = Chem.SanitizeFlags.SANITIZE_ALL ^ Chem.SanitizeFlags.SANITIZE_SETAROMATICITY


def maps(m):
    out = {}
    for a in m.GetAtoms():
        if a.GetAtomMapNum():
            if a.GetAtomMapNum() in out:
                raise ValueError(f"map number {a.GetAtomMapNum()} used twice")
            out[a.GetAtomMapNum()] = a.GetIdx()
    return out


def canon(m):
    """Canonical SMILES without maps, explicit H or stereo. P+–X− and S+–X− are written as P=X and S=X, so an
    ylide or Ph3P=O counts the same in either resonance form."""
    m = Chem.RWMol(m)
    for a in m.GetAtoms():
        a.SetAtomMapNum(0)
    for b in m.GetBonds():
        x, y = b.GetBeginAtom(), b.GetEndAtom()
        for p, q in ((x, y), (y, x)):
            if p.GetSymbol() in ("P", "S") and p.GetFormalCharge() == 1 and q.GetFormalCharge() == -1 and b.GetBondType() == Chem.BondType.SINGLE:
                b.SetBondType(Chem.BondType.DOUBLE); p.SetFormalCharge(0); q.SetFormalCharge(0)
                break
    m = m.GetMol(); m.UpdatePropertyCache(strict=False)
    m = Chem.RemoveHs(m, sanitize=True)
    Chem.RemoveStereochemistry(m)
    return Chem.MolToSmiles(m)


def canon_smiles(s):
    return canon(load(s))


def bond_effect(src, dst):
    """(atom pairs losing one order, atom pairs gaining one order, charge change per map) for one arrow."""
    lose, gain, q = [], [], {}
    if src[0] == "lp":
        a = src[1]
        c = dst[1] if dst[0] == "atom" else (dst[2] if dst[1] == a else dst[1] if dst[2] == a else None)
        if c is None:
            raise ValueError(f"a lone pair on {a} can only form a bond to {a}")
        gain.append((a, c)); q[a] = q.get(a, 0) + 1; q[c] = q.get(c, 0) - 1
    else:
        a, b = src[1], src[2]
        lose.append((a, b)); q[a] = q.get(a, 0) + 1
        if dst[0] == "atom":
            if dst[1] != b:
                raise ValueError(f"bond {a}-{b} to atom {dst[1]}: write it as {a}-{b}>{b}-{dst[1]} (which end forms the bond)")
            q[b] = q.get(b, 0) - 1
        else:
            if dst[1] != b:
                raise ValueError(f"bond {a}-{b} to pair {dst[1]}-{dst[2]}: the pair must start at {b}")
            gain.append((b, dst[2])); q[dst[2]] = q.get(dst[2], 0) - 1
    return lose, gain, q


def push(m, arrows):
    """Apply the arrows to a copy of m; returns the new molecule (sanitised)."""
    rw = Chem.RWMol(m)
    for a in rw.GetAtoms():                        # freeze hydrogen counts: only mapped [H] atoms move
        a.SetNumExplicitHs(a.GetTotalNumHs()); a.SetNoImplicit(True)
    Chem.Kekulize(rw, clearAromaticFlags=True)
    idx = maps(rw)
    ORD = {1: Chem.BondType.SINGLE, 2: Chem.BondType.DOUBLE, 3: Chem.BondType.TRIPLE}
    halves, rads = {}, {}
    full = []
    for s in arrows:
        src, dst, _ = parse_arrow(s)
        if is_hook(src):
            h, r = hook_effect(src, dst)
            for k, v in h.items():
                halves[k] = halves.get(k, 0) + v
            for k, v in r.items():
                rads[k] = rads.get(k, 0) + v
        else:
            full.append(s)
    for pr, v in halves.items():
        if v % 2:
            raise ValueError(f"fishhooks leave half a bond {pr[0]}-{pr[1]}: an electron needs a partner")
    hook_lose = [pr for pr, v in halves.items() for _ in range(-v // 2) if v < 0]
    hook_gain = [pr for pr, v in halves.items() for _ in range(v // 2) if v > 0]
    before = {n: rw.GetAtomWithIdx(i).GetNumRadicalElectrons() for n, i in idx.items()}
    for s in full + (["~"] if hook_lose or hook_gain else []):
        if s == "~":
            lose, gain, q = hook_lose, hook_gain, {}
        else:
            src, dst, _ = parse_arrow(s)
            lose, gain, q = bond_effect(src, dst)
        for n in [x for pr in lose + gain for x in pr]:
            if n not in idx:
                raise ValueError(f"arrow {s!r}: no atom mapped {n}")
        for x, y in lose:
            b = rw.GetBondBetweenAtoms(idx[x], idx[y])
            if b is None:
                raise ValueError(f"arrow {s!r}: there is no bond {x}-{y} to break")
            o = int(b.GetBondTypeAsDouble())
            if o == 1:
                rw.RemoveBond(idx[x], idx[y])
            else:
                b.SetBondType(ORD[o - 1])
        for x, y in gain:
            b = rw.GetBondBetweenAtoms(idx[x], idx[y])
            if b is None:
                rw.AddBond(idx[x], idx[y], Chem.BondType.SINGLE)
            else:
                b.SetBondType(ORD[int(b.GetBondTypeAsDouble()) + 1])
        for n, d in q.items():
            at = rw.GetAtomWithIdx(idx[n]); at.SetFormalCharge(at.GetFormalCharge() + d)
    for a in rw.GetAtoms():
        a.SetNumRadicalElectrons(0)                 # recomputed by sanitising from the frozen H counts
    out = rw.GetMol()
    Chem.SanitizeMol(out, KEEP_KEKULE)
    if rads:
        o = maps(out)
        for n in set(before) | set(rads):
            want = before.get(n, 0) + rads.get(n, 0)
            got = out.GetAtomWithIdx(o[n]).GetNumRadicalElectrons()
            if got != want:
                raise ValueError(f"atom {n} ends with {got} unpaired electron(s), but the fishhooks leave it {want}")
    return out


ET = re.compile(r"^e>(\d+)$")


def et_target(arrows):
    """The atom an electron-transfer step's electron lands on, or None for an ordinary step."""
    hits = [ET.match(x.strip()) for x in arrows]
    if not any(hits):
        return None
    if len(arrows) != 1:
        raise ValueError("an electron transfer (e>n) stands alone in its step")
    return int(hits[0].group(1))


def et_check(m, nxt, a):
    """m + one electron -> nxt, judged by result (see the module docstring). nxt: the next species, joins removed."""
    def skel(x):
        idx = maps(x)
        q = {n: (x.GetAtomWithIdx(i).GetSymbol(), x.GetAtomWithIdx(i).GetTotalNumHs()) for n, i in idx.items()}
        pairs = {tuple(sorted((x.GetAtomWithIdx(b.GetBeginAtomIdx()).GetAtomMapNum(), x.GetAtomWithIdx(b.GetEndAtomIdx()).GetAtomMapNum())))
                 for b in x.GetBonds()}
        return q, pairs
    for x in (m, nxt):
        for at in x.GetAtoms():
            if not at.GetAtomMapNum():
                raise ValueError("an electron-transfer step needs every atom mapped")
    if skel(m) != skel(nxt):
        raise ValueError("electron transfer changed the skeleton (atoms, hydrogens or bonded pairs)")
    q0, q1 = Chem.GetFormalCharge(m), Chem.GetFormalCharge(nxt)
    if q1 != q0 - 1:
        raise ValueError(f"electron transfer should lower the charge by one, not {q0} -> {q1}")
    r0 = sum(x.GetNumRadicalElectrons() for x in m.GetAtoms()); r1 = sum(x.GetNumRadicalElectrons() for x in nxt.GetAtoms())
    if abs(r1 - r0) != 1:
        raise ValueError(f"electron transfer should add or pair one unpaired electron, not {r0} -> {r1}")
    i0, i1 = maps(m), maps(nxt)
    A0, A1 = m.GetAtomWithIdx(i0[a]), nxt.GetAtomWithIdx(i1[a])
    if (A0.GetFormalCharge(), A0.GetNumRadicalElectrons()) == (A1.GetFormalCharge(), A1.GetNumRadicalElectrons()):
        raise ValueError(f"the electron lands on atom {a}, but atom {a} is unchanged")


def frags(m):
    return sorted(canon(f) for f in Chem.GetMolFrags(m, asMols=True, sanitizeFrags=False))


def frags_smiles(smiles_list):
    return sorted(x for s in smiles_list for x in frags(load(s)))


def check(mech):
    """Problems with one mechanism (a list of strings; empty = the arrows turn each step into the next).
    A step may list `leaves` (species its arrows make that are set aside, not drawn again) and the next step
    `joins` (species that come in fresh, e.g. EtOH as the proton source)."""
    probs, mid = [], mech.get("id", "?")
    steps = mech["steps"]
    for i, st in enumerate(steps):
        try:
            m = load(st["smiles"])
            maps(m)
            e = et_target(st["arrows"])
            if e is not None:
                if i + 1 >= len(steps):
                    raise ValueError("an electron transfer cannot be the last step")
                nxt = Chem.RWMol(load(steps[i + 1]["smiles"]))
                gone = frags_smiles(steps[i + 1].get("joins", []))
                keep = [f for f in Chem.GetMolFrags(nxt, asMols=True, sanitizeFrags=False) if not (canon(f) in gone and not gone.remove(canon(f)))]
                if gone:
                    raise ValueError(f"step {i + 2} joins {gone}, which it does not have")
                whole = keep[0]
                for f in keep[1:]:
                    whole = Chem.CombineMols(whole, f)
                et_check(m, whole, e)
                continue
            got = frags(push(m, st["arrows"]))
            for x in frags_smiles(st.get("leaves", [])):
                if x not in got:
                    raise ValueError(f"leaves {x}, which the arrows do not make")
                got.remove(x)
            if i + 1 < len(steps):
                got = sorted(got + frags_smiles(steps[i + 1].get("joins", [])))
                want = frags(load(steps[i + 1]["smiles"]))
            else:
                want = frags_smiles(mech["end"])
        except Exception as e:  # noqa: BLE001
            probs.append(f"{mid} step {i + 1}: {e}")
            continue
        if got != want:
            probs.append(f"{mid} step {i + 1}: the arrows give {'.'.join(got)}, but {'step ' + str(i + 2) if i + 1 < len(steps) else 'the end'} has {'.'.join(want)}")
    return probs


# ---------- drawing ----------

from rdkit.Chem import rdAbbreviations
ABBREV = rdAbbreviations.ParseAbbreviations(
    "Ph *-[#6;R1]1~[#6;H1]~[#6;H1]~[#6;H1]~[#6;H1]~[#6;H1]~1\n"
    "CO<sub>2</sub>Et *-C(=O)OCC\n")


def condense(m):
    """Phenyl and CO2Et written as labels in the drawing (never an atom an arrow touches)."""
    before = set(maps(m))
    # Label every match, drop the ones that would hide a mapped atom (an arrow may touch it), condense the rest.
    lab = rdAbbreviations.LabelMolAbbreviations(m, ABBREV, maxCoverage=0.95)
    mapped = {a.GetIdx() for a in lab.GetAtoms() if a.GetAtomMapNum()}
    keep = [(list(sg.GetAtoms()), list(sg.GetBonds()), sg.GetProp("LABEL"), [(a.aIdx, a.lvIdx, a.id) for a in sg.GetAttachPoints()])
            for sg in Chem.GetMolSubstanceGroups(lab) if not set(sg.GetAtoms()) & mapped]
    Chem.ClearMolSubstanceGroups(lab)
    for atoms, bonds, label, attach in keep:
        sg = Chem.CreateMolSubstanceGroup(lab, "SUP")
        for i in atoms:
            sg.AddAtomWithIdx(i)
        for b in bonds:
            sg.AddBondWithIdx(b)
        sg.SetProp("LABEL", label)
        for a, lv, i in attach:
            sg.AddAttachPoint(a, lv, i)
    c = rdAbbreviations.CondenseAbbreviationSubstanceGroups(lab)
    if set(maps(c)) != before:
        raise ValueError("an abbreviation swallowed a mapped atom")
    return c


def _frag_of(m):
    frag = [0] * m.GetNumAtoms()
    for k, f in enumerate(Chem.GetMolFrags(m)):
        for i in f:
            frag[i] = k
    return frag


def layout(m, like=None, place=(), swing=()):
    """2D coordinates: RDKit's own, or with atoms pinned where they were in `like` ({map: (x, y)}). `place` moves a
    whole fragment so its atom `atom` sits `dist` bond lengths from atom `at`, on the open side of `at`."""
    idx = maps(m)
    cmap = {idx[n]: Point2D(*xy) for n, xy in (like or {}).items() if n in idx}
    if cmap:
        rdDepictor.Compute2DCoords(m, coordMap=cmap)
    else:
        rdDepictor.Compute2DCoords(m)
    c = m.GetConformer()
    frag = _frag_of(m)
    for pl in place:
        a, t = idx[pl["atom"]], idx[pl["at"]]
        members = [i for i in range(m.GetNumAtoms()) if frag[i] == frag[a]]
        others = [i for i in range(m.GetNumAtoms()) if frag[i] != frag[a]]
        T = c.GetAtomPosition(t)
        nb = [c.GetAtomPosition(x.GetIdx()) for x in m.GetAtomWithIdx(t).GetNeighbors()]
        if "away" in pl:
            A = c.GetAtomPosition(idx[pl["away"]]); ux0, uy0 = T.x - A.x, T.y - A.y
        elif nb:
            ux0, uy0 = T.x - sum(p.x for p in nb) / len(nb), T.y - sum(p.y for p in nb) / len(nb)
        else:
            ux0, uy0 = 1.0, 0.0
        L = math.hypot(ux0, uy0) or 1; ux0, uy0 = ux0 / L, uy0 / L
        dist = pl.get("dist", 2.2)
        P0 = {i: (c.GetAtomPosition(i).x, c.GetAtomPosition(i).y) for i in members}
        Px, Py = P0[a]
        cx = sum(p[0] for p in P0.values()) / len(members); cy = sum(p[1] for p in P0.values()) / len(members)
        vx, vy = cx - Px, cy - Py
        fixed_turn = "turn" in pl or "away" in pl
        best = None
        for turn in ([pl.get("turn", 0)] if fixed_turn else [0, 20, -20, 40, -40, 60, -60]):
            ang = math.radians(turn)
            ux, uy = ux0 * math.cos(ang) - uy0 * math.sin(ang), ux0 * math.sin(ang) + uy0 * math.cos(ang)
            goal = (T.x + ux * dist, T.y + uy * dist)
            base = math.atan2(uy, ux) - math.atan2(vy, vx) if math.hypot(vx, vy) > 1e-3 else 0
            for spin in [0, 30, -30, 60, -60, 90, -90]:
                rot = base + math.radians(spin)
                cr, sr = math.cos(rot), math.sin(rot)
                pos = {i: (goal[0] + (x - Px) * cr - (y - Py) * sr, goal[1] + (x - Px) * sr + (y - Py) * cr) for i, (x, y) in P0.items()}
                gap = min((math.hypot(pos[i][0] - c.GetAtomPosition(j).x, pos[i][1] - c.GetAtomPosition(j).y)
                           for i in members for j in others if not (i == a and j == t)), default=9)
                score = min(gap, 1.6) - 0.02 * abs(turn) / 20 - 0.01 * abs(spin) / 30
                if best is None or score > best[0]:
                    best = (score, pos)
        for i, (x, y) in best[1].items():
            c.SetAtomPosition(i, Point3D(x, y, 0))
    for sw in swing:                                # open a ring-closing gap: turn a chain end about one atom
        O = c.GetAtomPosition(idx[sw["about"]]); ang = math.radians(sw["deg"]); cr, sr = math.cos(ang), math.sin(ang)
        moved = {idx[n] for n in sw["atoms"]}
        moved |= {x.GetIdx() for i in list(moved) for x in m.GetAtomWithIdx(i).GetNeighbors() if x.GetAtomicNum() == 1}
        for i in moved:
            Q = c.GetAtomPosition(i); dx, dy = Q.x - O.x, Q.y - O.y
            c.SetAtomPosition(i, Point3D(O.x + dx * cr - dy * sr, O.y + dx * sr + dy * cr, 0))
    for at in m.GetAtoms():                         # a carbon left at 180° by pinned atoms gets a "C" label: bend it
        nb = [x.GetIdx() for x in at.GetNeighbors()]
        if at.GetSymbol() != "C" or len(nb) != 2 or any(b.GetBondType() == Chem.BondType.TRIPLE for b in at.GetBonds()):
            continue
        if all(b.GetBondType() == Chem.BondType.DOUBLE for b in at.GetBonds()):
            continue                                # allene/ketene: linear on purpose
        O, A, B = (c.GetAtomPosition(i) for i in (at.GetIdx(), *nb))
        ax, ay, bx, by = A.x - O.x, A.y - O.y, B.x - O.x, B.y - O.y
        cos = (ax * bx + ay * by) / ((math.hypot(ax, ay) * math.hypot(bx, by)) or 1)
        if cos < -0.985:
            L = math.hypot(ax, ay) or 1
            c.SetAtomPosition(at.GetIdx(), Point3D(O.x - ay / L * 0.45, O.y + ax / L * 0.45, 0))
    return {n: (c.GetAtomPosition(i).x, c.GetAtomPosition(i).y) for n, i in idx.items()}


def _svg_parts(raw):
    out = []
    for el in re.finditer(r"<(path|text|ellipse)\b([^>]*?)(?:/>|>(.*?)</\1>)", raw, re.S):
        tag, attrs, inner = el.groups()
        style = dict(kv.split(":", 1) for kv in re.findall(r"[\w-]+:[^;']+", re.search(r"style='([^']*)'", attrs).group(1))) if "style=" in attrs else {}
        if tag == "path":
            dp = re.sub(r"-?\d+\.\d+", _num, re.search(r" d='([^']*)'", attrs).group(1))
            out.append(f'<path{" class=f" if style.get("fill", "none") != "none" else ""} d="{dp}"/>')
        elif tag == "text":
            x = re.search(r"x='([^']*)'", attrs).group(1); y = re.search(r"y='([^']*)'", attrs).group(1)
            a = style.get("text-anchor", "start")
            out.append(f'<text x="{float(x):.1f}" y="{float(y):.1f}" font-size="{style.get("font-size", "12px")[:-2]}"{"" if a == "start" else f" text-anchor={a}"}>{inner}</text>')
        else:
            cx, cy, rx = (re.search(rf"{k}='([^']*)'", attrs).group(1) for k in ("cx", "cy", "rx"))
            out.append(f'<circle class=f cx="{float(cx):.1f}" cy="{float(cy):.1f}" r="{float(rx):.1f}"/>')
    return out


def draw(m, arrows):
    """SVG of molecule m (coordinates already set) with the curved arrows."""
    d0 = Chem.Mol(m)
    idx = maps(d0)
    nrad = {}
    for a in d0.GetAtoms():
        a.SetAtomMapNum(0)
        if a.GetNumRadicalElectrons():              # drawn as our own dots; RDKit's would double them
            nrad[a.GetIdx()] = a.GetNumRadicalElectrons()
            a.SetNoImplicit(True); a.SetNumExplicitHs(a.GetTotalNumHs()); a.SetNumRadicalElectrons(0)
    d = rdMolDraw2D.MolDraw2DSVG(-1, -1, -1, -1, True)
    o = d.drawOptions()
    o.fixedBondLength = BOND; o.useBWAtomPalette(); o.clearBackground = False; o.padding = 0.14
    o.baseFontSize = FONT; o.addStereoAnnotation = False; o.bondLineWidth = LINE; o.multipleBondOffset = 0.18
    rdMolDraw2D.PrepareAndDrawMolecule(d, d0, kekulize=True)
    d.FinishDrawing()
    raw = d.GetDrawingText()
    P = {n: (lambda p: (p.x, p.y))(d.GetDrawCoords(i)) for n, i in idx.items()}
    allP = [(lambda p: (p.x, p.y))(d.GetDrawCoords(i)) for i in range(d0.GetNumAtoms())]
    labelled = {n for n, i in idx.items() if d0.GetAtomWithIdx(i).GetSymbol() != "C" or d0.GetAtomWithIdx(i).GetFormalCharge()}
    w, h = (float(v) for v in re.search(r"width='([\d.]+)px' height='([\d.]+)px'", raw).groups())
    out = [x for x in _svg_parts(raw) if not x.startswith("<circle")]   # RDKit's radical dots are too small: ours below

    def crowd(x, y):
        return sum(1 / (0.5 + math.hypot(x - p[0], y - p[1]) / BOND) ** 2 for p in allP)

    def outward(n):
        i = idx[n]; nb = [allP[x.GetIdx()] for x in d0.GetAtomWithIdx(i).GetNeighbors()]
        x, y = P[n]
        if not nb:
            return (0.0, -1.0)
        vx, vy = x - sum(p[0] for p in nb) / len(nb), y - sum(p[1] for p in nb) / len(nb)
        L = math.hypot(vx, vy) or 1
        return (vx / L, vy / L)

    dots = {}                                       # radical electrons: a dot on the open side of the atom
    for at in d0.GetAtoms():
        k = nrad.get(at.GetIdx(), 0)
        if not k:
            continue
        i = at.GetIdx(); x, y = allP[i]
        nb = [allP[b.GetIdx()] for b in at.GetNeighbors()]
        if nb:
            vx, vy = x - sum(p[0] for p in nb) / len(nb), y - sum(p[1] for p in nb) / len(nb)
            L = math.hypot(vx, vy)
            vx, vy = (vx / L, vy / L) if L > 1e-3 else (0.0, -1.0)
        else:
            vx, vy = 0.0, -1.0                      # a lone atom: the dot above its label
        lab = at.GetSymbol() != "C" or at.GetFormalCharge() or at.HasProp("atomLabel")
        r = (11 if len(at.GetSymbol()) > 1 or at.HasProp("atomLabel") or at.GetTotalNumHs() else 9) if lab or not nb else 6
        for j in range(k):                          # two dots (a biradical carbon) side by side
            off = (j - (k - 1) / 2) * 5
            X, Y = x + vx * r - vy * off, y + vy * r + vx * off
            out.append(f'<circle class=f cx="{X:.1f}" cy="{Y:.1f}" r="2.2"/>')
            dots.setdefault(i, (X, Y))
    for s in arrows:
        if ET.match(s.strip()):                     # electron from the metal: "e⁻" outside the atom, a fishhook in
            t = int(ET.match(s.strip()).group(1)); ox, oy = outward(t)
            best = None
            for k in range(12):                     # the emptiest direction near "outward"
                ang = math.atan2(oy, ox) + (k // 2) * 0.4 * (1 if k % 2 else -1)
                vx, vy = math.cos(ang), math.sin(ang)
                c = crowd(P[t][0] + vx * 34, P[t][1] + vy * 34)
                if best is None or c < best[0] - 1e-9:
                    best = (c, vx, vy)
            _, vx, vy = best
            T = (P[t][0] + vx * 38, P[t][1] + vy * 38)
            S = (P[t][0] + vx * 30, P[t][1] + vy * 30)
            stop = 9 if t in labelled else 6
            E = (P[t][0] + vx * stop, P[t][1] + vy * stop)
            nx, ny = -vy, vx
            C = ((S[0] + E[0]) / 2 + nx * 8, (S[1] + E[1]) / 2 + ny * 8)
            hx, hy = E[0] - C[0], E[1] - C[1]; HL = math.hypot(hx, hy) or 1; hx, hy = hx / HL, hy / HL
            a1 = (E[0] - hx * 7 - hy * 3.2, E[1] - hy * 7 + hx * 3.2); a2 = (E[0] - hx * 7 + hy * 3.2, E[1] - hy * 7 - hx * 3.2)
            barb = a1 if (a1[0] - E[0]) * nx + (a1[1] - E[1]) * ny > 0 else a2
            out.append(f'<g class="ar"><text x="{T[0]:.1f}" y="{T[1] + 4:.1f}" font-size="14" text-anchor="middle">e⁻</text>'
                       f'<path class="arw hk" d="M{S[0]:.1f},{S[1]:.1f} Q{C[0]:.1f},{C[1]:.1f} {E[0]:.1f},{E[1]:.1f}"/>'
                       f'<path class="arw" d="M{E[0]:.1f},{E[1]:.1f} L{barb[0]:.1f},{barb[1]:.1f}"/>'
                       f'<path d="M{T[0] - 8:.1f},{T[1] - 8:.1f} L{T[0] + 8:.1f},{T[1] + 8:.1f}" visibility="hidden"/></g>')
            continue
        src, dst, side = parse_arrow(s)
        hook = is_hook(src)
        rad_src = src[0] == "rad"
        if hook:
            src = ("lp", src[1]) if src[0] == "rad" else ("bond", src[1], src[2])
        if src[0] == "lp" and rad_src and idx[src[1]] in dots:
            S = dots[idx[src[1]]]                  # a radical's fishhook starts at its dot
        elif src[0] == "lp":
            a = src[1]; ox, oy = outward(a)
            r = 8 if a in labelled else 4
            S = (P[a][0] + ox * r, P[a][1] + oy * r)
        else:
            S = ((P[src[1]][0] + P[src[2]][0]) / 2, (P[src[1]][1] + P[src[2]][1]) / 2)
        if dst[0] == "atom":
            t = dst[1]
            own = src[0] == "bond" and t in src[1:]
            if own:                                     # bond to one of its own atoms: land just beside that atom
                E = P[t]
            else:
                vx, vy = P[t][0] - S[0], P[t][1] - S[1]; L = math.hypot(vx, vy) or 1
                stop = 9 if t in labelled else 5
                E = (P[t][0] - vx / L * stop, P[t][1] - vy / L * stop)
        else:
            x, y = dst[1], dst[2]
            bonded = d0.GetBondBetweenAtoms(idx[x], idx[y]) is not None
            if bonded:                                  # makes a pi bond: point at the bond's middle
                E = ((P[x][0] + P[y][0]) / 2, (P[x][1] + P[y][1]) / 2)
            else:                                       # makes a new bond: point at the far atom
                vx, vy = P[y][0] - S[0], P[y][1] - S[1]; L = math.hypot(vx, vy) or 1
                stop = 9 if y in labelled else 5
                E = (P[y][0] - vx / L * stop, P[y][1] - vy / L * stop)
        vx, vy = E[0] - S[0], E[1] - S[1]; L = math.hypot(vx, vy) or 1
        nx, ny = -vy / L, vx / L
        bow = max(0.42 * L, 15)
        if side is None:                                # bow to the emptier side
            side = 1 if crowd(S[0] + E[0] / 2 - S[0] / 2 + nx * bow, (S[1] + E[1]) / 2 + ny * bow) <= crowd((S[0] + E[0]) / 2 - nx * bow, (S[1] + E[1]) / 2 - ny * bow) else -1
        nx, ny = nx * side, ny * side
        if src[0] == "bond":                            # start a little off the bond, on the bowing side
            S = (S[0] + nx * 3, S[1] + ny * 3)
        if dst[0] == "atom" and src[0] == "bond" and dst[1] in src[1:]:
            E = (E[0] + nx * 10, E[1] + ny * 10)
        if dst[0] == "pair" and d0.GetBondBetweenAtoms(idx[dst[1]], idx[dst[2]]) is not None:
            E = (E[0] + nx * 4, E[1] + ny * 4)
        Lr = math.hypot(E[0] - S[0], E[1] - S[1])
        bow = max(0.42 * Lr, 15)
        C = ((S[0] + E[0]) / 2 + nx * bow, (S[1] + E[1]) / 2 + ny * bow)
        hx, hy = E[0] - C[0], E[1] - C[1]; HL = math.hypot(hx, hy) or 1; hx, hy = hx / HL, hy / HL
        a1 = (E[0] - hx * 7 - hy * 3.2, E[1] - hy * 7 + hx * 3.2); a2 = (E[0] - hx * 7 + hy * 3.2, E[1] - hy * 7 - hx * 3.2)
        if hook:                                    # fishhook: one barb, on the outside of the curve
            barb = a1 if (a1[0] - E[0]) * nx + (a1[1] - E[1]) * ny > 0 else a2
            head = f'<path class="arw" d="M{E[0]:.1f},{E[1]:.1f} L{barb[0]:.1f},{barb[1]:.1f}"/>'
        else:
            head = f'<path class="f" d="M{E[0]:.1f},{E[1]:.1f} L{a1[0]:.1f},{a1[1]:.1f} L{a2[0]:.1f},{a2[1]:.1f}Z"/>'
        # Each arrow is its own group, so the learn page can show them one at a time.
        out.append(f'<g class="ar"><path class="arw{" hk" if hook else ""}" d="M{S[0]:.1f},{S[1]:.1f} Q{C[0]:.1f},{C[1]:.1f} {E[0]:.1f},{E[1]:.1f}"/>{head}</g>')
        for X, Y in (S, C, E):                          # grow the canvas if an arrow bows past the edge
            pass
    xs = [float(v) for v in re.findall(r"[MQL ](-?[\d.]+),", " ".join(out[-len(arrows):]))] if arrows else []
    ys = [float(v) for v in re.findall(r",(-?[\d.]+)", " ".join(out[-len(arrows):]))] if arrows else []
    x0, y0 = min([0] + [x - 4 for x in xs]), min([0] + [y - 4 for y in ys])
    x1, y1 = max([w] + [x + 4 for x in xs]), max([h] + [y + 4 for y in ys])
    vw, vh = x1 - x0, y1 - y0
    return f'<svg class="mol" viewBox="{x0:.0f} {y0:.0f} {vw:.0f} {vh:.0f}" width="{vw:.0f}" height="{vh:.0f}" aria-hidden="true">{"".join(out)}</svg>'


def labelled(m, labels):
    """Dummy atoms get their label from the mechanism's `labels` ({map: text}); a base drawn as B shows B: when
    neutral and B+ when protonated."""
    for a in m.GetAtoms():
        t = labels.get(str(a.GetAtomMapNum()))
        if a.GetAtomicNum() == 0 and t:
            if t == "B":
                t = "B<sup>+</sup>" if a.GetFormalCharge() > 0 else "B:"
            a.SetProp("atomLabel", t)
        elif t:                                     # a real atom drawn with a written label (methane's CH3)
            a.SetProp("atomLabel", t)
    return m


def end_svgs(mech):
    """The end species, drawn like the steps (labels kept), without arrows."""
    out = []
    for s in mech["end"]:
        m = labelled(condense(load(s)), mech.get("labels", {}))
        for a in m.GetAtoms():                      # an unmapped dummy in an end species is the rest of the chain
            if a.GetAtomicNum() == 0 and not a.HasProp("atomLabel"):
                a.SetProp("atomLabel", "R")
        rdDepictor.Compute2DCoords(m)
        out.append(draw(m, []))
    return out


def start_svgs(mech):
    """The starting structures, without arrows: step 1 as laid out there, then each species a later step brings in
    (its `joins`), drawn on its own. Used as the prompt of a mechanism drill."""
    st = mech["steps"][0]
    m = labelled(condense(load(st["smiles"])), mech.get("labels", {}))
    layout(m, None, st.get("place", ()), st.get("swing", ()))
    out, seen = [draw(m, [])], set()
    for later in mech["steps"][1:]:
        for j in later.get("joins", []):
            jm = labelled(condense(load(j)), mech.get("labels", {}))
            km = load(j)
            for a in km.GetAtoms():
                a.SetAtomMapNum(0)
            key = Chem.MolToSmiles(Chem.RemoveHs(km))
            if key in seen:
                continue
            seen.add(key)
            rdDepictor.Compute2DCoords(jm)
            out.append(draw(jm, []))
    return out


def template_coords(smiles):
    """{map: (x, y)} from RDKit's layout of a stand-in species. For an intramolecular proton transfer, close a ring
    through the moving H (written as [C:n] in the template), so the H is drawn between donor and acceptor."""
    t = load(smiles)
    rdDepictor.Compute2DCoords(t)
    c = t.GetConformer()
    return {a.GetAtomMapNum(): (c.GetAtomPosition(a.GetIdx()).x, c.GetAtomPosition(a.GetIdx()).y)
            for a in t.GetAtoms() if a.GetAtomMapNum()}


def render(mech):
    """{steps: [{svg, say, label}], end: [smiles]} for the pack. Steps share coordinates through their map numbers:
    each step starts from the previous one's layout unless it says "layout": "fresh" or "like": <step number>."""
    coords, mols = {}, {}
    steps = mech["steps"]

    def get(i, stack=()):
        if i in coords:
            return coords[i]
        st = steps[i]
        m = labelled(condense(load(st["smiles"])), mech.get("labels", {}))
        like = None
        if "like" in st:
            j = st["like"] - 1
            if j in stack:
                raise ValueError(f"{mech['id']}: layout loop at step {i + 1}")
            like = get(j, stack + (i,))
        elif "template" in st:
            like = template_coords(st["template"])
        elif st.get("layout") != "fresh" and i > 0:
            like = get(i - 1, stack + (i,))
        coords[i] = layout(m, like, st.get("place", ()), st.get("swing", ()))
        mols[i] = m
        return coords[i]

    for i in range(len(steps)):
        get(i)
    return [{"svg": draw(mols[i], st["arrows"]), "say": st["say"], **({"label": st["label"]} if st.get("label") else {})}
            for i, st in enumerate(steps)]
