"""Draw molecules as small monochrome SVGs for the app (RDKit, computed 2D layout, wedges from the SMILES stereo).

The SVG uses currentColor, so the page decides the ink, and atom labels inherit the page font.
Styling lives in the app's CSS (.mol): path = bond line, path.f = filled wedge, text = atom label.
"""
import re
from rdkit import Chem
from rdkit.Chem import rdDepictor
from rdkit.Chem.Draw import rdMolDraw2D

BOND = 28          # pixels per bond at natural size
LINE = 1.2         # bond line width in pixels
FONT = 0.85        # atom label size relative to RDKit's default


def _num(m):
    return f"{float(m.group(0)):.1f}".rstrip("0").rstrip(".")


def mol_svg(smiles, _explicit_h=False, mark=(), hs=False):
    """mark: atom indices to ring with <circle class="hl"> (drawn first, behind the bonds), e.g. for a zoom.
    hs: draw every hydrogen (atom indices then follow Chem.AddHs order); "written": only the [H] the SMILES writes."""
    if hs == "written":                      # keep the [H] atoms the SMILES writes, add no others
        ps = Chem.SmilesParserParams(); ps.removeHs = False
        m = Chem.MolFromSmiles(smiles, ps)
        hs = False
    else:
        m = Chem.MolFromSmiles(smiles)
    if m is None:
        raise ValueError(f"RDKit cannot parse {smiles}")
    if _explicit_h or hs:
        m = Chem.AddHs(m)
    rdDepictor.Compute2DCoords(m)
    d = rdMolDraw2D.MolDraw2DSVG(-1, -1, -1, -1, True)   # canvas sized to the molecule; text as <text>, not glyph paths
    o = d.drawOptions()
    o.fixedBondLength = BOND
    o.useBWAtomPalette()
    o.clearBackground = False
    o.padding = 0.05
    o.baseFontSize = FONT
    o.addStereoAnnotation = False
    o.bondLineWidth = LINE
    o.multipleBondOffset = 0.18
    rdMolDraw2D.PrepareAndDrawMolecule(d, m)
    d.FinishDrawing()
    raw = d.GetDrawingText()
    if "nan" in raw:
        # RDKit cannot place the radical dot on a two-atom radical such as C[CH2]; drawing the Hs avoids it.
        if not _explicit_h and m.GetNumAtoms() <= 2:
            return mol_svg(smiles, True, mark)
        raise ValueError(f"RDKit could not lay out {smiles} (NaN coordinates)")
    w, h = re.search(r"width='([\d.]+)px' height='([\d.]+)px'", raw).groups()
    out = []
    for i in mark:
        p = d.GetDrawCoords(i)
        out.append(f'<circle class="hl" cx="{p.x:.1f}" cy="{p.y:.1f}" r="{BOND * 0.4:.1f}"/>')
    for el in re.finditer(r"<(path|text|ellipse)\b([^>]*?)(?:/>|>(.*?)</\1>)", raw, re.S):
        tag, attrs, inner = el.group(1), el.group(2), el.group(3)
        style = dict(kv.split(":", 1) for kv in re.findall(r"[\w-]+:[^;']+", re.search(r"style='([^']*)'", attrs).group(1))) if "style=" in attrs else {}
        if tag == "path":
            dpath = re.sub(r"-?\d+\.\d+", _num, re.search(r" d='([^']*)'", attrs).group(1))
            filled = style.get("fill", "none") != "none"
            out.append(f'<path{" class=f" if filled else ""} d="{dpath}"/>')
        elif tag == "text":
            x = _num(re.match(r".*", re.search(r"x='([^']*)'", attrs).group(1)))
            y = _num(re.match(r".*", re.search(r"y='([^']*)'", attrs).group(1)))
            fs = style.get("font-size", "12px").replace("px", "")
            anchor = style.get("text-anchor", "start")
            out.append(f'<text x="{x}" y="{y}" font-size="{fs}"{"" if anchor == "start" else f" text-anchor={anchor}"}>{inner}</text>')
        else:  # radical dots
            cx, cy, rx = (re.search(rf"{k}='([^']*)'", attrs).group(1) for k in ("cx", "cy", "rx"))
            out.append(f'<circle class=f cx="{float(cx):.1f}" cy="{float(cy):.1f}" r="{float(rx):.1f}"/>')
    return f'<svg class="mol" viewBox="0 0 {w} {h}" width="{w}" height="{h}" aria-hidden="true">{"".join(out)}</svg>'


if __name__ == "__main__":
    import sys
    for s in sys.argv[1:]:
        print(len(mol_svg(s)), mol_svg(s))
