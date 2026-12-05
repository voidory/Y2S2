"""Build the CM2031 reaction atlas (round 4, data stage A).

Reads modules/CM2031/lexicon.json (the reactions), app/content/cm2031.json (chunks, marks, items),
app/prototypes/round2/data.js (per-entry category) and the two round-3 source/sink filings
(app/prototypes/round3/table/tags.js, app/prototypes/round3/arrows/tags.js), and writes:
  modules/CM2031/atlas.json  (the schema in app/prototypes/round4/BRIEF.md, plus a few documented extras)
  modules/CM2031/atlas.md    (every rule and table, the per-entry table, the "needs a chemist's check" list)

What is computed and what is Claude's:
  computed (RDKit + SMARTS on each entry's example reaction `ex`): functional groups lost/gained (from/to),
    oxidation-level change (dOx), C–C bond formed (cc, heuristic + listed overrides), motif confirmation.
  Claude's, flagged `provisional`: source/sink, reagentClass, motif *candidates* (a candidate only stands when its
    SMARTS matches the product at a bond the reaction made), the group table's oxidation levels.
Every reaction comes from the lexicon; nothing here adds one.

Usage: python3 tools/build_atlas.py           build and write both files
       python3 tools/build_atlas.py --check   build in memory and fail (exit 1) if any `ex` does not parse, any
                                              group or motif SMARTS does not compile, or a motif tag is
                                              unconfirmed without a flag. Writes nothing.
Needs: rdkit (pip install rdkit), node (to read the round-2/3 .js files).
"""
import datetime, json, pathlib, re, subprocess, sys
from collections import Counter
from fractions import Fraction
from rdkit import Chem, RDLogger
from rdkit.Chem import rdFMCS

RDLogger.DisableLog("rdApp.*")
ROOT = pathlib.Path(__file__).resolve().parent.parent
LEX = ROOT / "modules" / "CM2031" / "lexicon.json"
PACK = ROOT / "app" / "content" / "cm2031.json"
R2 = ROOT / "app" / "prototypes" / "round2" / "data.js"
SEED_TABLE = ROOT / "app" / "prototypes" / "round3" / "table" / "tags.js"
SEED_ARROWS = ROOT / "app" / "prototypes" / "round3" / "arrows" / "tags.js"
OUT_JSON = ROOT / "modules" / "CM2031" / "atlas.json"
OUT_MD = ROOT / "modules" / "CM2031" / "atlas.md"
# Filings checked against the lecture notes (page images): source, sink and reagent class per entry, with the page.
# A field present here is no longer provisional. Source/sink are read off the lecturer's arrows; a filing that
# leaves source/sink out (arrows not drawn) settles only the reagent class.
FILINGS = ROOT / "modules" / "CM2031" / "filings.json"

# ───────────────────────────── functional groups ─────────────────────────────
# Oxidation level (ox) = Clayden's scheme as Claude remembers it: the number of bonds from the functional carbon to
# electronegative heteroatoms (N, O, S, halogen): 0 hydrocarbon, 1 alcohol, 2 aldehyde/ketone, 3 acid, 4 CO2.
# Groups whose functional unit is two carbons (alkene, alkyne, epoxide, 1,2-diol, enone) are given the level of the
# unit, as Clayden does for alkenes ("an alkene is at the alcohol level: adding H–OH needs no redox").
# CLAUDE'S TABLE; CHECK.
BANDS = [
    ("CH", "hydrocarbon C–H"), ("pi", "C=C, C≡C"), ("arene", "arenes"), ("X", "halides and sulfonates (leaving groups)"),
    ("O", "alcohols, ethers, acetals"), ("CO", "carbonyl compounds and acid derivatives"),
    ("N", "nitrogen groups"), ("S", "sulfur groups"), ("M", "C–metal, C–P (organometallics, ylides)"),
]
# kind: claim = counted, and its `claim` atoms cannot be used by a later group; overlay = counted, claims nothing and
# is left out of sums; pseudo = never detected, only used as from/to when a C–H bond is what changes.
# key = atoms (match indices) that identify one instance; claim defaults to key.
FG = [
    dict(id="ch", name="C–H (alkane carbon)", short="C–H", ox=0, band="CH", kind="pseudo",
         smarts="[CX4;!$([#6]~[!#6;!#1])]", key=(0,),
         note="Not detected (nearly every molecule has one). Used as `from` when a C–H bond is functionalised and nothing else is lost, and as `to` when a group is removed and replaced by H."),
    dict(id="alkene", name="alkene", short="C=C", ox=1, band="pi", kind="claim",
         smarts="[CX3;!$(C-[CX3;$([CX3H1]=O),$([CX3](=O)([#6])[#6])]);!$(C-[NX3;!$(N-C=O);!$([N+])])]=[CX3;!$(C-[CX3;$([CX3H1]=O),$([CX3](=O)([#6])[#6])]);!$(C-[NX3;!$(N-C=O);!$([N+])])]",
         key=(0, 1),
         note="Level of the C=C unit (two carbons), as Clayden: hydration gives an alcohol with no redox. Excludes C=C conjugated to an aldehyde or ketone (that is `enone`) and C=C–N (that is `enamine`); C=C conjugated to an ester or acid stays an alkene."),
    dict(id="alkyne", name="alkyne", short="C≡C", ox=2, band="pi", kind="claim", smarts="C#C", key=(0, 1),
         note="Level of the C≡C unit: hydration gives a ketone with no redox."),
    dict(id="arene", name="arene (benzene ring)", short="Ar", ox=0, band="arene", kind="claim", smarts="c1ccccc1",
         key=(0, 1, 2, 3, 4, 5), claim=(),
         note="Choice: 0, the level of an arene C–H carbon. Arenes react by substitution and keep the ring, so a ring carbon behaves like an alkane C–H: SEAr (C–H → C–X, C–N) then reads as +1, which is what it is formally. Cost: Birch reduction (arene → diene) reads as a rise on this axis although it is a reduction; dOx (computed per carbon) says −1 and the entry is flagged. Rings bonded to P, Si or SO2 (PPh3, Ts) are reagent ligands and are not counted. One per six-membered carbocyclic aromatic ring."),
    dict(id="alkylhalide", name="alkyl halide", short="R–X", ox=1, band="X", kind="claim", smarts="[CX4][F,Cl,Br,I]", key=(0,),
         note="One per carbon (CHBr3 and CCl3 count once; their carbon is at level 3, which dOx sees)."),
    dict(id="arylhalide", name="aryl halide", short="Ar–X", ox=1, band="X", kind="claim", smarts="c[F,Cl,Br,I]", key=(0,), note=""),
    dict(id="sulfonate", name="tosylate / mesylate", short="ROTs", ox=1, band="X", kind="claim",
         smarts="[#6][OX2]S(=O)(=O)[#6]", key=(1,), claim=(1, 2), note="A leaving group made from an alcohol; same level as the alcohol."),
    dict(id="diol12", name="1,2-diol", short="1,2-diol", ox=2, band="O", kind="claim",
         smarts="[OX2H1][CX4][CX4][OX2H1]", key=(0, 3), note="Level of the two-carbon unit (each carbon at 1), so alkene → diol reads +1. Claims both OH, so they are not also counted as alcohols."),
    dict(id="epoxide", name="epoxide", short="epoxide", ox=2, band="O", kind="claim", smarts="[#6]1[OX2][#6]1", key=(1,), claim=(0, 1, 2),
         note="Choice: 2, the level of the two-carbon unit (each carbon has one C–O bond, like the 1,2-diol it opens to). So alkene → epoxide reads +1 (an oxidation, correct). Cost: epoxide → single alcohol arrows read −1 although opening is not a reduction; dOx is computed per carbon and is right."),
    dict(id="acetal", name="acetal / ketal", short="acetal", ox=2, band="O", kind="claim",
         smarts="[CX4]([OX2][#6])[OX2][#6]", key=(0,), claim=(0, 1, 3), note="Aldehyde/ketone level (two C–O bonds). THP ethers are acetals."),
    dict(id="silylether", name="silyl ether", short="ROSiR₃", ox=1, band="O", kind="claim", smarts="[#6][OX2][Si]", key=(1,), note="Protected alcohol."),
    dict(id="alcohol", name="alcohol", short="ROH", ox=1, band="O", kind="claim", smarts="[CX4][OX2H1,OX1-]", key=(1,), note="sp3 carbon only."),
    dict(id="phenol", name="phenol", short="ArOH", ox=1, band="O", kind="claim", smarts="c[OX2H1,OX1-]", key=(1,), note=""),
    dict(id="ether", name="ether", short="ROR", ox=1, band="O", kind="claim",
         smarts="[#6;!$([#6]=[O,N,S])][OX2;!r3][#6;!$([#6]=[O,N,S])]", key=(1,), note="Not ester O, not acetal O (claimed), not epoxide. Includes aryl and enol ethers."),
    dict(id="thiol", name="thiol", short="RSH", ox=1, band="S", kind="claim", smarts="[#6][SX2H1]", key=(1,), note=""),
    dict(id="thioacetal", name="thioacetal (dithiane)", short="dithiane", ox=2, band="S", kind="claim",
         smarts="[CX4]([SX2])[SX2]", key=(0,), claim=(0, 1, 2), note="A masked aldehyde/ketone: same level."),
    dict(id="thioether", name="thioether", short="RSR", ox=1, band="S", kind="claim", smarts="[#6][SX2][#6]", key=(1,), note=""),
    dict(id="enone", name="α,β-unsaturated aldehyde/ketone (enone)", short="enone", ox=3, band="CO", kind="claim",
         smarts="[CX3]=[CX3]-[CX3;$([CX3H1]=O),$([CX3](=O)([#6])[#6])]=[OX1]", key=(2,), claim=(0, 1, 2),
         note="Choice: 3 = carbonyl (2) + C=C unit (1). Then enone → ketone (hydrogenation) reads −1, ketone → enone (selenoxide) +1, enone → saturated alcohol −2, all matching dOx. It sits with the acids on the axis, which looks odd. Claims the carbonyl and both alkene carbons."),
    dict(id="aldehyde", name="aldehyde", short="RCHO", ox=2, band="CO", kind="claim", smarts="[CX3;H1,H2]=[OX1]", key=(0,), note="Includes formaldehyde."),
    dict(id="ketone", name="ketone", short="R₂CO", ox=2, band="CO", kind="claim", smarts="[#6][CX3](=[OX1])[#6]", key=(1,), note=""),
    dict(id="acid", name="carboxylic acid", short="RCOOH", ox=3, band="CO", kind="claim", smarts="[#6][CX3](=O)[OX2H1,OX1-]", key=(1,), claim=(1, 3), note="Includes carboxylate. The SMARTS includes the α-carbon."),
    dict(id="lactone", name="lactone", short="lactone", ox=3, band="CO", kind="claim", smarts="[#6][CX3;R](=O)@[OX2;R][#6]", key=(1,), claim=(1, 3), note="Cyclic ester."),
    dict(id="anhydride", name="anhydride", short="(RCO)₂O", ox=3, band="CO", kind="claim", smarts="[CX3](=O)[OX2][CX3](=O)", key=(0, 3), claim=(0, 2, 3), note=""),
    dict(id="ester", name="ester", short="RCO₂R", ox=3, band="CO", kind="claim", smarts="[#6][CX3](=O)!@[OX2][#6;!$([#6]=O)]", key=(1,), claim=(1, 3), note="Acyclic C(=O)–O."),
    dict(id="acylchloride", name="acyl chloride", short="RCOCl", ox=3, band="CO", kind="claim", smarts="[CX3](=O)[Cl,Br]", key=(0,), claim=(0, 2), note=""),
    dict(id="amide", name="amide", short="RCONR₂", ox=3, band="CO", kind="claim", smarts="[CX3](=O)[NX3]", key=(0,), claim=(0, 2), note="Includes Weinreb amides and lactams."),
    dict(id="co2", name="carbon dioxide", short="CO₂", ox=4, band="CO", kind="claim", smarts="[CX2](=O)=O", key=(0,), note=""),
    dict(id="dicarbonyl13", name="1,3-dicarbonyl", short="1,3-diC=O", ox=None, band="CO", kind="overlay",
         smarts="[CX3](=O)[CX4][CX3]=O", key=(0, 3),
         note="An overlay on two carbonyl groups, not a carbon of its own: ox is null and it is left out of sums. Counted alongside the ketone/ester groups it spans."),
    dict(id="nitrile", name="nitrile", short="RCN", ox=3, band="N", kind="claim", smarts="[#6][CX2]#[NX1]", key=(1,), note="Acid level. The SMARTS includes the α-carbon so that changes there are seen."),
    dict(id="imine", name="imine / iminium", short="C=N", ox=2, band="N", kind="claim", smarts="[CX3]=[NX2,NX3+]", key=(0,), note=""),
    dict(id="enamine", name="enamine", short="enamine", ox=2, band="N", kind="claim",
         smarts="[NX3;!$(N-C=O);!$([N+]);!$(N-[N,O])]-[CX3]=[CX3]", key=(1, 2), claim=(0, 1, 2),
         note="Level of the C=C–N unit, as for an enol: it is the tautomer of an imine (level 2)."),
    dict(id="amine", name="amine", short="RNH₂", ox=1, band="N", kind="claim",
         smarts="[#6]-[NX3;!$(N-[#6,#16]=[#8,#7,#16]);!$(N-[#7,#8]);!$([N+])]", key=(1,), note="Any degree, alkyl or aryl. One per N."),
    dict(id="nitro", name="nitro", short="RNO₂", ox=1, band="N", kind="claim", smarts="[#6][N+](=O)[O-]", key=(1,),
         note="Level of the carbon (one C–N bond). The N itself is highly oxidised: nitro → amine is a reduction at N and dOx at carbon is 0 (flagged)."),
    dict(id="diazonium", name="diazonium", short="ArN₂⁺", ox=1, band="N", kind="claim", smarts="[#6][N+]#N", key=(1,), note=""),
    dict(id="azo", name="azo", short="ArN=NAr", ox=1, band="N", kind="claim", smarts="[#6]N=N[#6]", key=(1, 2), note=""),
    dict(id="azide", name="azide", short="RN₃", ox=1, band="N", kind="claim", smarts="[#6]N=[N+]=[N-]", key=(1,), note=""),
    dict(id="organometallic", name="organometallic (C–M or carbanion)", short="C–M", ox=0, band="M", kind="overlay",
         smarts="[#6;$([#6][Li,Na,K,Mg,Cu,Zn,Al,B,Sn]),$([#6-])]", key=(0,),
         note="Level 0: the metal is less electronegative than carbon, so it adds no heteroatom bond. An overlay: it does not hide the ring or alkyne it sits on. Reagents not drawn in SMILES (Bu3SnH, 9-BBN) are not seen."),
    dict(id="ylide", name="phosphorus ylide", short="P=C", ox=0, band="M", kind="claim",
         smarts="[#6;$([#6]=[PX4]),$([#6-][PX4+])]", key=(0,), note="C–P adds no heteroatom bond (P is less electronegative than C)."),
    dict(id="phosphonate", name="phosphonate (HWE reagent)", short="P(O)(OR)₂", ox=0, band="M", kind="claim",
         smarts="[#6][PX4](=O)([OX2])[OX2]", key=(1,), note="The P-bearing carbon is at level 0."),
]
FG_BY_ID = {g["id"]: g for g in FG}
LIGAND_RING_ATTACH = Chem.MolFromSmarts("[c;$(c[P,Si]),$(cS(=O)=O)]")  # aryl rings on P, Si or SO2 are reagent ligands

# ───────────────────────────── motifs ─────────────────────────────
# A motif is a pattern in the product that points to a disconnection. Atom maps (:1, :2, ...) mark the atoms the
# check looks at. `bond`: which bond the reaction must have made (or broken) for the tag to stand:
#   CC     – some listed atom pair must be a C–C bond the reaction formed;
#   any    – some listed atom pair must be a bond (any elements) the reaction formed;
#   CX     – some listed atom must have gained a bond to a heteroatom;
#   ring   – some listed (ring) atom must be in a C–C bond the reaction formed (the ring was built here; which
#            ring bond is new can be ambiguous, e.g. in a Robinson product either ring can be read as the old one);
#   broken – the listed pair were bonded in the substrate and are not in the product (a reconnection).
MOTIFS = [
    dict(id="cyclohexenone", name="cyclohexenone", short="cyclohexenone", bond="ring", pairs=[(1,), (2,), (3,), (4,), (5,), (6,)],
         smarts="[#8]=[#6:1]1[#6:2]=[#6:3][#6:4][#6:5][#6:6]1", glyph="O=C1–C=C–C–C–C1",
         disconnection="Robinson annulation: disconnect the ring C=C (aldol) and then the Michael bond: ketone + methyl vinyl ketone. Checked only as 'a ring atom is in a new C–C bond': by bond count alone the atom map cannot tell which ring of the product is the old one."),
    dict(id="dicarbonyl15", name="1,5-dicarbonyl", short="1,5-diC=O", bond="CC", pairs=[(2, 3), (3, 4)],
         smarts="[#8]=[#6:1]~[#6:2]~[#6:3]~[#6:4]~[#6:5]=[#8]", glyph="O=C–C–C–C–C=O",
         disconnection="Michael: disconnect C2–C3 (or C3–C4): an enolate (or enamine) + an enone."),
    dict(id="abunsat", name="α,β-unsaturated carbonyl", short="C=C–C=O", bond="CC", pairs=[(1, 2)],
         smarts="[#6:1]=[#6:2]-[$([#6]=[#8]),$([#7+](=[#8])[#8-]),$([#6]#[#7])]", glyph="C=C–C=O",
         disconnection="Aldol (or Knoevenagel, Henry) condensation: disconnect the C=C: a carbonyl + an enolate. The SMARTS also accepts a nitro or nitrile as the acceptor."),
    dict(id="dioxy13", name="1,3-dioxygenated (β-hydroxy carbonyl, 1,3-dicarbonyl)", short="1,3-diO", bond="CC", pairs=[(1, 2), (2, 3)],
         smarts="[#8]=[#6:1][#6:2][#6:3]~[#8]", glyph="O=C–C–C–O",
         disconnection="Aldol (β-hydroxy carbonyl) or Claisen (1,3-dicarbonyl): disconnect between the α-carbon and the carbon bearing the second O."),
    dict(id="amino13", name="β-amino carbonyl (Mannich base)", short="1,3-N,O", bond="CC", pairs=[(1, 2)],
         smarts="[#8]=[#6][#6:1][#6:2][#7]", glyph="O=C–C–C–N",
         disconnection="Mannich: disconnect the α-carbon from the CH2–N: enol + iminium (CH2O + R2NH)."),
    dict(id="alcohol11", name="alcohol from a C nucleophile + C=O", short="R–C–OH", bond="CC", pairs=[(1, 2)],
         smarts="[#6:1]-[CX4:2]-[OX2H1]", glyph="R–C–OH",
         disconnection="1,1 C–C: disconnect next to the carbinol carbon: R⁻ (Grignard, RLi, acetylide) + aldehyde, ketone or ester."),
    dict(id="alcohol12", name="alcohol from a C nucleophile + epoxide", short="R–C–C–OH", bond="CC", pairs=[(1, 2)],
         smarts="[#6:1]-[CX4:2]-[CX4]-[OX2H1]", glyph="R–C–C–OH",
         disconnection="1,2 C–C: disconnect β to the OH: R⁻ (or CN⁻) + epoxide."),
    dict(id="alkeneCO", name="alkene from C=O", short="C=C from C=O", bond="CC", pairs=[(1, 2)],
         smarts="[#6:1]=[#6:2]", glyph="C=C",
         disconnection="Wittig or HWE: disconnect the C=C: a carbonyl + a phosphorus ylide (or phosphonate)."),
    dict(id="epoxideCO", name="epoxide from C=O", short="epoxide from C=O", bond="CC", pairs=[(1, 2)],
         smarts="[#6:1]1-[#6:2]-[#8]1", glyph="C(–O–)C",
         disconnection="Corey–Chaykovsky: disconnect a C–C of the epoxide: ketone + sulfur ylide."),
    dict(id="alphasub", name="α-substituted carbonyl", short="α-R C=O", bond="CC", pairs=[(1, 2)],
         smarts="[$([#6]=[#8]),$([#6]#[#7])]-[#6:1]-[#6:2]", glyph="O=C–C–R",
         disconnection="Enolate alkylation: disconnect the α-carbon from the new group: enolate (or malonate, acetoacetate, nitrile anion) + alkyl halide."),
    dict(id="betasub", name="β-substituted carbonyl (conjugate addition)", short="β-R C=O", bond="any", pairs=[(1, 2)],
         smarts="[!#1:2]-[CX4:1]-[CX4]-[$([#6]=[#8]),$([#6]#[#7])]", glyph="R–C–C–C=O",
         disconnection="Conjugate addition: disconnect the β-carbon from its new group: an enone (or acrylonitrile) + cuprate, CN⁻, amine or radical."),
    dict(id="ketoneacyl", name="ketone from an acyl electrophile", short="R–C(=O)–R", bond="CC", pairs=[(1, 2)],
         smarts="[#6:1]-[#6:2](=[#8])-[#6]", glyph="R–C(=O)R",
         disconnection="Disconnect next to the C=O: an acyl electrophile (Weinreb amide, acylium) + a C nucleophile (RMgBr, arene)."),
    dict(id="acidCO2", name="carboxylic acid from R⁻ + CO₂", short="R–CO₂H", bond="CC", pairs=[(1, 2)],
         smarts="[#6:1]-[#6:2](=[#8])[OX2H1,OX1-]", glyph="R–CO2H",
         disconnection="Disconnect R–CO2H: an organometallic + CO2."),
    dict(id="nitrileC", name="nitrile (one more carbon)", short="R–CN", bond="CC", pairs=[(1, 2)],
         smarts="[#6:1]-[#6:2]#[#7]", glyph="R–C≡N",
         disconnection="Disconnect R–CN: R–X (or ArN2+) + cyanide. The CN later becomes CO2H, CH2NH2 or CHO."),
    dict(id="arylC", name="aryl–C bond (Friedel–Crafts)", short="Ar–C", bond="CC", pairs=[(1, 2)],
         smarts="[c:1]-[#6:2]", glyph="Ar–C",
         disconnection="Disconnect the aryl–alkyl bond: arene + carbocation (R–Cl, AlCl3)."),
    dict(id="alkyneC", name="alkyne C–C (acetylide alkylation)", short="C≡C–R", bond="CC", pairs=[(1, 2)],
         smarts="[#6:1]-[#6:2]#[#6]", glyph="R–C≡C",
         disconnection="Disconnect next to the alkyne: acetylide + primary alkyl halide."),
    dict(id="umpolung", name="masked carbonyl next to the new C–C (dithiane)", short="dithiane–R", bond="CC", pairs=[(1, 2)],
         smarts="[#6:2]-[#6:1]1[#16][#6][#6][#6][#16]1", glyph="R–C(S)S",
         disconnection="Umpolung: the target C(=O)–C bond comes from a dithiane anion (acyl anion equivalent) + R–X."),
    dict(id="dioxy12", name="1,2-dioxygenated (diol, epoxide)", short="1,2-diO", bond="CX", pairs=[(1,), (2,)],
         smarts="[#6;$(*-[#8]):1]-[#6;$(*-[#8]):2]", glyph="O–C–C–O",
         disconnection="FGI back to an alkene: dihydroxylation or epoxidation (then opening)."),
    dict(id="dicarbonyl16", name="1,6-dicarbonyl", short="1,6-diC=O", bond="broken", pairs=[(1, 2)],
         smarts="[#8]=[#6:1]~[#6]~[#6]~[#6]~[#6]~[#6:2]=[#8]", glyph="O=C–C4–C=O",
         disconnection="Reconnect C1 to C6: a cyclohexene, cleaved by ozonolysis or OsO4/NaIO4."),
]
MOTIF_BY_ID = {m["id"]: m for m in MOTIFS}

# Motif candidates: Claude's tagging, entry → motif. A tag stands only if the motif's SMARTS matches the example
# product at a bond the reaction made (see MOTIFS `bond`). Entries not listed get no motif.
MOTIF_TAG = {
    "robinson": "cyclohexenone",
    "michael": "dicarbonyl15", "stork-enamine": "dicarbonyl15",
    "aldol": "abunsat", "crossed-aldol": "abunsat", "intramolecular-aldol": "abunsat", "knoevenagel": "abunsat", "henry": "abunsat",
    "claisen": "dioxy13", "dieckmann": "dioxy13",
    "mannich": "amino13",
    "grignard-carbonyl": "alcohol11", "grignard-ester": "alcohol11", "acetylide-carbonyl": "alcohol11",
    "epoxide-grignard": "alcohol12", "epoxide-opening-basic": "alcohol12",
    "wittig": "alkeneCO", "hwe": "alkeneCO",
    "corey-chaykovsky": "epoxideCO",
    "kinetic-enolate": "alphasub", "thermodynamic-enolate": "alphasub", "enolate-alkylation": "alphasub",
    "nitrile-alkylation": "alphasub", "malonic-ester": "alphasub", "acetoacetic-ester": "alphasub",
    "cuprate-conjugate": "betasub", "cyanide-conjugate": "betasub", "giese": "betasub", "hetero-michael": "betasub",
    "weinreb-ketone": "ketoneacyl", "fc-acylation": "ketoneacyl",
    "grignard-co2": "acidCO2",
    "sn2-cyanide": "nitrileC", "sn2-chemoselectivity": "nitrileC", "sandmeyer": "nitrileC",
    "fc-alkylation": "arylC",
    "acetylide-alkylation": "alkyneC",
    "dithiane": "umpolung",
    "oso4-diol": "dioxy12", "anti-diol": "dioxy12", "epoxidation": "dioxy12", "henbest": "dioxy12",
    "nucleophilic-epoxidation": "dioxy12", "epoxide-opening-acidic": "dioxy12",
    "naio4-cleavage": "dicarbonyl16", "lemieux-johnson": "dicarbonyl16", "selective-ozonolysis": "dicarbonyl16",
}
MOTIF_NOTE = {
    "henry": "The product is a nitroalkene, not a carbonyl; the motif SMARTS accepts NO2 as the acceptor.",
    "hetero-michael": "The new bond is C–N, not C–C; the β-substituted motif is checked for any new bond.",
    "epoxide-opening-acidic": "The product was already 1,2-dioxygenated (as the epoxide); the reaction adds a new C–O bond, which is what the check sees.",
    "nucleophilic-epoxidation": "Also an enone → epoxy ketone; the 1,2-dioxygenated tag refers to the epoxide.",
}

# ───────────────────────────── C–C bond: heuristic overrides ─────────────────────────────
# cc heuristic: the main product's largest carbon-only connected component has more carbons than every carbon-bearing
# reactant's, or it has more carbocyclic rings than any reactant (catches intramolecular ring closures).
# Overrides: entries where Claude judges the heuristic wrong. Filled in after reading the heuristic against the
# MCS-based second opinion (see `ccMap` in the per-entry data); each has a reason.
CC_OVERRIDE = {
    "tosylation": (False, "The tosyl group's aryl and methyl carbons come in with TsCl, which is not drawn as a reactant, so the "
                          "product's largest carbon component grows without any C–C bond being made. The atom map agrees (no new C–C)."),
}

# ───────────────────────────── reagent classes ─────────────────────────────
# Keyword rules, tried in this order on the example's reagent text (exReagent, with H3O+ work-ups removed); if nothing
# matches, on the entry's `reagent` text. First match wins. Provisional.
REAGENT_CLASSES = [
    ("radical", "radical initiator", r"AIBN|hν|ROOR|peroxide|initiator|\blight\b"),
    ("ylide", "ylide or phosphonate", r"Ph3P=|ylide|Me3S\+|\(EtO\)2P|phosphonate"),
    ("pg", "protecting-group reagent", r"TBSCl|TBDMS|\bDHP\b|Dihydropyran|TMSCl"),
    ("organometallic", "organometallic", r"Mg[BI]r|\bRMg|RLi\b|n-BuLi|t-BuLi|CuLi|cuprate|Grignard|\bMg\b"),
    ("electrophile", "halogen / electrophile", r"\bBr2\b|\bCl2\b|\bI2\b|NBS|HNO3|AlCl3|FeBr3|NaNO2|HBr|Hg\(OAc\)2|HgSO4|HgCl2|PhSeCl|TsCl|MsCl|PBr3|SOCl2"),
    ("hydride", "hydride", r"NaBH4|LiAlH4|LiBH4|DIBAL|BH3|9-BBN|LiBEt3H|Selectride|NaBH3CN|borane"),
    ("h2metal", "H₂ / metal catalyst", r"H2,\s*(Pd|Pt|Ni|Lindlar)|Lindlar"),
    ("dissolving", "dissolving metal", r"\b(Li|Na|K)\b,?\s*(liquid )?NH3|Zn\(Hg\)|\bSn\b,?\s*HCl|\bFe\b,?\s*HCl"),
    ("oxidant", "oxidant", r"KMnO4|PCC|PDC|CrO3|Jones|OsO4|NaIO4|HIO4|\bO3\b|mCPBA|peracid|H2O2|NaClO2|NMO|\bO2\b|Swern|Dess"),
    ("base", "base", r"NaOH|KOH|NaOEt|NaOMe|t-BuOK|\bLDA\b|\bNaH\b|NaNH2|LiNH2|K2CO3|NaHCO3|pyridine|Et3N|piperidine|imidazole|DBU|\bbase\b|Base"),
    ("acid", "acid", r"H2SO4|H3PO4|\bHCl\b|TsOH|H3O\+|AcOH|\bH\+|HBF4|BF3"),
    ("nucleophile", "nucleophile (Claude's addition)", r"NaN3|NaCN|KCN|CuCN|CuCl|CuBr|\bKI\b|NaI|HNMe2|amine|\bH2O\b|MeOH|N2H4|NH2OH"),
    ("other", "other", r""),
]

# ───────────────────────────── categories and families (round 2) ─────────────────────────────
# lexicon family → round-2 family id, refined by skill. None = the family is not in round 2.
def r2_family(e):
    fam, skill = e["family"], e["skill"]
    if fam == "Nu → sp3 C–LG":
        return {"org.sn1": "sn1", "org.sni": "sni", "org.epoxide-opening": "epop"}.get(skill, "sn2")
    if fam == "E⁺ → π":
        return "epox" if skill == "org.epoxidation" else "epi"
    if fam == "Nu → arene":
        return {"org.diazonium": "diaz", "org.snar": "snar", "org.benzyne": "bz"}[skill]
    if fam == "Explain":
        return {"org.aromaticity": "arom", "org.acid-base-rank": "q1", "org.carbonyl-reactivity": "coreact",
                "org.michael-robinson": "conj", "org.radical": "rad", "org.sn2": "sn2"}[skill]
    if fam == "Enolates":
        return "aldol" if skill == "org.aldol-claisen" else "enol"
    return {"Elimination": "elim", "Acid–base": "q1", "Nu → C=O": "nuco", "Reduction": "red", "Electron transfer": "red",
            "E⁺ → arene (SEAr)": "sear", "Oxidation": "ox", "Organometallics": "om", "Nu → C=C–C=O": "conj",
            "Radical": "rad", "Protecting group": "pg"}.get(fam)

# Round 2's own override, extended: hydride reductions of C=O are filed as Nu (H⁻) → C=O, with "outside" accepted.
HYDRIDE_TO_NUCO = {"lialh4-acid-ester", "libh4", "bh3-acid", "dibal", "small-hydride-axial", "bulky-hydride-equatorial",
                   "norbornanone", "enone-reduction"}
CAT_OVERRIDE = {
    "benzyl-ether": ("out", "Its example is the removal (H2, Pd/C hydrogenolysis), not a Nu → C=O step: filed outside, not with protecting groups' π-electrophile category."),
}

# ───────────────────────────── source / sink ─────────────────────────────
# Vocabulary: the round-3 Table's rows (sources) and columns (sinks), which the mechanism view is built from.
SOURCES = [("n", "n:", "lone pair"), ("C", "C⁻", "carbon nucleophile"), ("Hm", "H⁻", "hydride"),
           ("pi", "C=C", "alkene, alkyne"), ("ar", "Ar", "arene"), ("en", "enol", "enol, enolate")]
SINKS = [("H", "H⁺", "H–A, an acid"), ("LG", "C–LG", "σ bond to a leaving group"), ("E", "E⁺", "electrophile (Br₂, NO₂⁺, Hg²⁺, B)"),
         ("CO", "C=O", "aldehyde, ketone"), ("COLG", "CO–LG", "C=O with a leaving group (ester, amide)"),
         ("BC", "β-C", "C=C–C=O, at the β-carbon"), ("ARLG", "Ar–LG", "electron-poor arene")]
# Claude's filing for entries the Table seed does not cover at entry level (or where it is overridden). Provisional.
# (source, sink, note). None, None = outside the source × sink grid (redox, radical, metal, pericyclic).
SS_EXT = {
    "mitsunobu": ("n", "LG", "The carboxylate attacks the carbon of the activated (O–P⁺) alcohol."),
    "pbr3": ("n", "LG", "Filed like tosylation: O attacks P first, then Br⁻ does the SN2 (inversion)."),
    "n-alkylation": ("n", "LG", ""),
    "sn2-chemoselectivity": ("C", "LG", "Cyanide is the nucleophile."),
    "sn2-cyclohexane": ("n", "LG", ""),
    "acetylide-alkylation": ("C", "LG", ""),
    "epoxide-opening-basic": ("C", "LG", "Its example uses CN⁻, a carbon nucleophile; the family placement (n) is overridden."),
    "epoxide-grignard": ("C", "LG", "RMgBr is a carbon nucleophile; the family placement (n) is overridden."),
    "acetylide-formation": ("n", "H", "NH₂⁻ takes the alkyne's H."),
    "fc-alkylation": ("ar", "E", ""), "fc-acylation": ("ar", "E", ""),
    "azo-coupling": ("ar", "E", "The diazonium ion is the E⁺."),
    "smiles-rearrangement": ("n", "ARLG", ""),
    "heteroaromatic-basicity": ("n", "H", ""),
    "halolactonisation": ("pi", "E", ""), "oxymercuration": ("pi", "E", ""), "hydroboration": ("pi", "E", "Borane is the electrophile."),
    "hx-addition": ("pi", "H", "H⁺ is the electrophile: filed under H⁺, not E⁺."),
    "anti-diol": ("pi", "E", "First step (epoxidation)."),
    "hydride-ladder": ("Hm", "CO", "The seed files this explain entry under C=O and C=O+LG with no source."),
    "lialh4-acid-ester": ("Hm", "COLG", ""), "libh4": ("Hm", "COLG", ""),
    "bh3-acid": ("Hm", "COLG", "Borane first coordinates the acid as a Lewis acid, so 'hydride source' is a simplification."),
    "dibal": ("Hm", "COLG", ""), "small-hydride-axial": ("Hm", "CO", ""), "bulky-hydride-equatorial": ("Hm", "CO", ""),
    "norbornanone": ("Hm", "CO", ""),
    "enone-reduction": ("Hm", "CO", "The example shows both C=O and C=C reduced; filed under the 1,2-attack."),
    "pka-ladder": ("n", "H", ""), "base-vs-nucleophile": ("n", "H", "About H⁺ against C–LG competition."),
    "grignard-co2": ("C", "CO", "CO2 is filed under C=O."), "weinreb-ketone": ("C", "COLG", ""),
    "acetal": ("n", "CO", ""), "imine": ("n", "CO", ""), "enamine": ("n", "CO", ""),
    "reductive-amination": ("n", "CO", "First step (imine formation); the hydride step is not drawn."),
    "alpha-halogenation-acid": ("en", "E", "The enol attacks Br2."),
    "enolate-alkylation": ("en", "LG", "Filed as the Table seed files kinetic-enolate: the alkyl halide is a C–LG sink, not the family's E⁺."), "nitrile-alkylation": ("en", "LG", "A nitrile anion, filed with enolates; C–LG sink as for kinetic-enolate."),
    "malonic-ester": ("en", "LG", "Filed as the Table seed files kinetic-enolate: the alkyl halide is a C–LG sink, not the family's E⁺."), "acetoacetic-ester": ("en", "LG", "Filed as the Table seed files kinetic-enolate: the alkyl halide is a C–LG sink, not the family's E⁺."),
    "decarboxylation": (None, None, "Pericyclic (six-membered transition state): no single source and sink."),
    "selenoxide-elimination": ("en", "E", "First step (enolate + PhSeCl); the C=C forms in a later syn elimination."),
    "claisen": ("en", "COLG", "The sink is an ester: C=O+LG, not the family's C=O."),
    "dieckmann": ("en", "COLG", "The sink is an ester: C=O+LG, not the family's C=O."),
    "mannich": ("en", "CO", "The sink is an iminium ion, filed under C=O."),
    "cyanide-conjugate": ("C", "BC", ""), "nucleophilic-epoxidation": ("n", "BC", "HOO⁻ adds at the β-carbon."),
    "robinson": ("en", "BC", "First step (Michael)."), "hard-soft-addition": ("C", "BC", "About 1,4 against 1,2 (C=O) attack."),
    "stork-enamine": ("en", "BC", "The enamine is filed as an enol equivalent."),
    "wittig": ("C", "CO", "The ylide carbon is the nucleophile."),
    "hwe": ("C", "CO", "A phosphonate-stabilised carbanion; it could be filed with enolates."),
    "corey-chaykovsky": ("C", "CO", "The sulfur ylide carbon is the nucleophile."),
    "dithiane": ("C", "LG", "Dithiane anion + R–X."),
    "dithiane-hydrolysis": ("n", "E", "S lone pair → Hg²⁺ (a thiophile)."),
    "silyl-ether": ("n", "LG", "O attacks Si–Cl: filed with C–LG as tosylation is (O attacks S), not under C=O as the protecting-group family is placed."),
    "thp-ether": ("n", "CO", "ROH adds to the protonated DHP (an oxocarbenium ion), filed under C=O."),
}

# ───────────────────────────── helpers ─────────────────────────────
HETERO = {7, 8, 9, 16, 17, 35, 53}


def js_object(path, var):
    """Evaluate a round-2/3 .js data file with node and return window.<var> as Python data."""
    code = f"global.window={{}};require({json.dumps(str(path))});process.stdout.write(JSON.stringify(window.{var}))"
    return json.loads(subprocess.run(["node", "-e", code], capture_output=True, text=True, check=True).stdout)


def has_carbon(m):
    return any(a.GetAtomicNum() == 6 for a in m.GetAtoms())


def find_groups(m):
    """Instances of each functional group in m: list of (fg id, frozenset key atoms, match tuple)."""
    claimed, out = set(), []
    ligand = {a for (a,) in m.GetSubstructMatches(LIGAND_RING_ATTACH)}
    for g in FG:
        if g["kind"] == "pseudo":
            continue
        seen = set()
        for match in m.GetSubstructMatches(g["_q"], uniquify=False):
            key = frozenset(match[i] for i in g["key"])
            if key in seen:
                continue
            claim = {match[i] for i in g.get("claim", g["key"])}
            if g["kind"] == "claim" and (key & claimed or claim & claimed):
                continue
            if g["id"] == "arene":
                ring_atoms = set(match)
                if ring_atoms & ligand:
                    continue
            seen.add(key)
            out.append((g["id"], key, match))
            if g["kind"] == "claim":
                claimed |= claim
    return out


def _typed(m, mask, typing):
    """Copy of m for MCS: masked atoms become unmatchable dummies; typing 'hyb' puts element+hybridisation in the isotope."""
    rw = Chem.RWMol(m)
    for at in rw.GetAtoms():
        if at.GetIdx() in mask:
            at.SetAtomicNum(0)
            at.SetFormalCharge(0)
            at.SetIsotope(900 + at.GetIdx())
        elif typing == "hyb":
            at.SetIsotope(at.GetAtomicNum() * 10 + int(m.GetAtomWithIdx(at.GetIdx()).GetHybridization()))
    mm = rw.GetMol()
    mm.UpdatePropertyCache(strict=False)
    Chem.FastFindRings(mm)
    return mm


MCS_VARIANTS = [  # (atom typing, bond comparison, ring atoms only match ring atoms)
    ("elem", rdFMCS.BondCompare.CompareAny, False),
    ("elem", rdFMCS.BondCompare.CompareAny, True),
    ("elem", rdFMCS.BondCompare.CompareOrderExact, False),
    ("hyb", rdFMCS.BondCompare.CompareAny, False),
]


def edit_cost(a, b, mp, used_b):
    """How plausible a mapping of a onto b is (smaller = better): bonds made or broken at the mapped atoms, a C–C bond
    counting double (C–C bonds are rarely made or broken), plus one per carbon left unmapped while b still has an
    unmapped carbon it could have gone to. Ties: more atoms mapped, then more bond orders and H counts kept."""
    img = set(mp.values()) | set(used_b)
    inv = {v: k for k, v in mp.items()}

    def w(m, i, j):
        return 2 if m.GetAtomWithIdx(i).GetAtomicNum() == 6 and m.GetAtomWithIdx(j).GetAtomicNum() == 6 else 1
    cost = 0
    for x in mp:
        for bd in a.GetAtomWithIdx(x).GetBonds():
            y = bd.GetOtherAtomIdx(x)
            if y not in mp:
                cost += w(a, x, y)
            elif b.GetBondBetweenAtoms(mp[x], mp[y]) is None:
                cost += w(a, x, y) / 2
    for x in inv:
        for bd in b.GetAtomWithIdx(x).GetBonds():
            y = bd.GetOtherAtomIdx(x)
            if y not in inv:
                cost += w(b, x, y)
            elif a.GetBondBetweenAtoms(inv[x], inv[y]) is None:
                cost += w(b, x, y) / 2
    free_a = sum(1 for at in a.GetAtoms() if at.GetAtomicNum() == 6 and at.GetIdx() not in mp)
    free_b = sum(1 for at in b.GetAtoms() if at.GetAtomicNum() == 6 and at.GetIdx() not in img)
    cost += min(free_a, free_b)
    agree = sum(1 for x in mp for y in mp if x < y and a.GetBondBetweenAtoms(x, y) and b.GetBondBetweenAtoms(mp[x], mp[y])
                and a.GetBondBetweenAtoms(x, y).GetBondType() == b.GetBondBetweenAtoms(mp[x], mp[y]).GetBondType())
    hs = sum(1 for x in mp if a.GetAtomWithIdx(x).GetTotalNumHs() == b.GetAtomWithIdx(mp[x]).GetTotalNumHs())
    return (cost, -len(mp), -agree, -hs)


def edit_cost_masked(a, b, mp, mask_a, mask_b):
    """edit_cost with atoms of a that are already mapped elsewhere (mask_a) removed from consideration."""
    if not mask_a:
        return edit_cost(a, b, mp, mask_b)
    rw = Chem.RWMol(a)
    keep = [i for i in range(a.GetNumAtoms()) if i not in mask_a]
    for i in sorted(mask_a, reverse=True):
        rw.RemoveAtom(i)
    new = {old: n for n, old in enumerate(keep)}
    return edit_cost(rw.GetMol(), b, {new[k]: v for k, v in mp.items()}, mask_b)


def mcs_map(a, b, mask_a=(), mask_b=()):
    """Map atoms of a onto b. Candidates come from several MCS variants (and every embedding of each); the one that
    makes or breaks the fewest bonds wins (minimum chemical distance). Masked atoms take no part. Returns {a_idx: b_idx}."""
    best, best_score = {}, None
    for typing, bond_cmp, ring_only in MCS_VARIANTS:
        ma, mb = _typed(a, set(mask_a), typing), _typed(b, set(mask_b), typing)
        p = rdFMCS.MCSParameters()
        p.AtomTyper = rdFMCS.AtomCompare.CompareIsotopes if typing == "hyb" else rdFMCS.AtomCompare.CompareElements
        p.BondTyper = bond_cmp
        p.BondCompareParameters.RingMatchesRingOnly = ring_only
        p.BondCompareParameters.CompleteRingsOnly = False
        p.AtomCompareParameters.MatchChiralTag = False
        p.Timeout = 5
        res = rdFMCS.FindMCS([ma, mb], p)
        if not res.numAtoms:
            continue
        q = Chem.MolFromSmarts(res.smartsString)
        ias = [m for m in ma.GetSubstructMatches(q, uniquify=False, useChirality=False, maxMatches=200)
               if not any(i in mask_a for i in m)]
        ibs = [m for m in mb.GetSubstructMatches(q, uniquify=False, useChirality=False, maxMatches=400)
               if not any(i in mask_b for i in m)]
        for ia in ias[:40]:
            for ib in ibs:
                mp = dict(zip(ia, ib))
                sc = edit_cost_masked(a, b, mp, mask_a, mask_b)
                if best_score is None or sc < best_score:
                    best, best_score = mp, sc
    return best


def carbon_components(m):
    """Sizes of carbon-only connected components, and the number of all-carbon rings."""
    cs = [a.GetIdx() for a in m.GetAtoms() if a.GetAtomicNum() == 6]
    seen, sizes = set(), []
    for c in cs:
        if c in seen:
            continue
        stack, n = [c], 0
        seen.add(c)
        while stack:
            x = stack.pop()
            n += 1
            for nb in m.GetAtomWithIdx(x).GetNeighbors():
                if nb.GetAtomicNum() == 6 and nb.GetIdx() not in seen:
                    seen.add(nb.GetIdx())
                    stack.append(nb.GetIdx())
        sizes.append(n)
    rings = sum(1 for r in m.GetRingInfo().AtomRings() if all(m.GetAtomWithIdx(i).GetAtomicNum() == 6 for i in r))
    return max(sizes or [0]), rings


def clayden_level(m, idx):
    """Per-carbon oxidation level: bonds to N, O, S or halogen (by bond order), plus half of each C–C π bond
    (so a C=C unit totals 1 and a C≡C unit 2, as Clayden counts them). Exact fraction."""
    a = m.GetAtomWithIdx(idx)
    lv = Fraction(0)
    for b in a.GetBonds():
        o = Fraction(b.GetBondTypeAsDouble()).limit_denominator(2)
        nb = b.GetOtherAtom(a)
        if nb.GetAtomicNum() in HETERO:
            lv += o
        elif nb.GetAtomicNum() == 6:
            lv += (o - 1) / 2
    return lv


# Where the keyword rules give the wrong class: id → (class, reason). Provisional like the rest.
REAGENT_OVERRIDE = {
    "hwe": ("ylide", "The example's reagent text is only 'NaH, THF'; the phosphonate is drawn as a reactant."),
    "mitsunobu": ("other", "PPh3/DEAD is a redox pair that activates the OH; none of the classes fits."),
}


def classify_reagent(e):
    if e["id"] in REAGENT_OVERRIDE:
        return REAGENT_OVERRIDE[e["id"]][0], "override", REAGENT_OVERRIDE[e["id"]][1]
    texts = [re.sub(r"H3O\+", "", e.get("exReagent", "")), re.sub(r"H3O\+", "", e.get("reagent", ""))]
    for t in texts:
        for cid, _, rx in REAGENT_CLASSES[:-1]:
            if re.search(rx, t):
                return cid, ("exReagent" if t is texts[0] else "reagent"), re.search(rx, t).group(0)
    return "other", None, None


# ───────────────────────────── per-reaction analysis ─────────────────────────────
def analyse(e):
    """Groups, mapping, dOx, cc and motif checks for one entry with an example reaction."""
    flags = []
    left, right = e["ex"].split(">>")
    R = [Chem.MolFromSmiles(s) for s in left.split(".")]
    P = [Chem.MolFromSmiles(s) for s in right.split(".")]
    if any(m is None for m in R + P):
        raise ValueError(f"{e['id']}: example does not parse")
    rx = [i for i, m in enumerate(R) if has_carbon(m)]          # carbon-bearing reactants (counter-ions dropped)
    px = [i for i, m in enumerate(P) if has_carbon(m)]
    # main product: the first listed, unless it has at most one carbon (then the largest)
    main = px[0]
    if sum(1 for a in P[main].GetAtoms() if a.GetAtomicNum() == 6) <= 1 and len(px) > 1:
        main = max(px, key=lambda i: P[i].GetNumHeavyAtoms())
        flags.append(f"main product: the first product has one carbon, so the largest ({Chem.MolToSmiles(P[main])}) is used")
    sub = rx[0]  # substrate: the first listed reactant (the lexicon's convention; checked by hand for every 2-partner example)

    # atom mapping: substrate first, then the other reactants, into the main product, then into the other products
    amap = {}  # (r, ra) -> (p, pa)
    used = {i: set() for i in range(len(P))}
    order_p = [main] + [i for i in px if i != main]
    for pj in order_p:
        # pass 1: one fragment per reactant (substrate first); pass 2: further fragments of each (a migrating group),
        # so a substrate's leftover atoms cannot take the place of a partner's
        for rnd in (1, 2):
            for ri in [sub] + [i for i in rx if i != sub]:
                while True:
                    done = {ra for (r, ra) in amap if r == ri}
                    if len(done) == R[ri].GetNumAtoms():
                        break
                    mp = mcs_map(R[ri], P[pj], mask_a=done, mask_b=used[pj])
                    carbons = [ra for ra in mp if R[ri].GetAtomWithIdx(ra).GetAtomicNum() == 6]
                    # a first fragment of one carbon is kept (MeI, a CO2 by-product); later fragments need two atoms
                    if not mp or (len(mp) < 2 and not (rnd == 1 and carbons)):
                        break
                    for ra, pa in mp.items():
                        amap[(ri, ra)] = (pj, pa)
                        used[pj].add(pa)
                    if rnd == 1:
                        break
    inv = {v: k for k, v in amap.items()}

    def bonded_in_reactant(p1, p2):
        a, b = inv.get(p1), inv.get(p2)
        return bool(a and b and a[0] == b[0] and R[a[0]].GetBondBetweenAtoms(a[1], b[1]) is not None)

    new_bonds = set()   # (p, a1, a2) product bonds that did not exist in one reactant
    for pj in px:
        for b in P[pj].GetBonds():
            x, y = b.GetBeginAtomIdx(), b.GetEndAtomIdx()
            if (pj, x) not in inv and (pj, y) not in inv:
                continue  # both atoms came in with a reagent not drawn in the example (Ts, TBS, CN): not made here
            if not bonded_in_reactant((pj, x), (pj, y)):
                new_bonds.add((pj, min(x, y), max(x, y)))
    broken = set()      # (r, a1, a2) reactant bonds between mapped atoms that are absent in the products
    for ri in rx:
        for b in R[ri].GetBonds():
            x, y = b.GetBeginAtomIdx(), b.GetEndAtomIdx()
            mx, my = amap.get((ri, x)), amap.get((ri, y))
            if mx and my and (mx[0] != my[0] or P[mx[0]].GetBondBetweenAtoms(mx[1], my[1]) is None):
                broken.add((ri, min(x, y), max(x, y)))
            elif (mx is None) != (my is None):
                broken.add((ri, min(x, y), max(x, y)))
    new_cc = [(p, x, y) for (p, x, y) in new_bonds if P[p].GetAtomWithIdx(x).GetAtomicNum() == 6 and P[p].GetAtomWithIdx(y).GetAtomicNum() == 6]
    broken_cc = [(r, x, y) for (r, x, y) in broken if R[r].GetAtomWithIdx(x).GetAtomicNum() == 6 and R[r].GetAtomWithIdx(y).GetAtomicNum() == 6]
    touched_p = {(p, a) for (p, x, y) in new_bonds for a in (x, y)}
    near_p = touched_p | {(p, nb.GetIdx()) for (p, a) in touched_p for nb in P[p].GetAtomWithIdx(a).GetNeighbors()}
    # atoms whose H count changed also count as touched (deprotonation, C–H substitution)
    for (ri, ra), (pj, pa) in amap.items():
        if R[ri].GetAtomWithIdx(ra).GetTotalNumHs() != P[pj].GetAtomWithIdx(pa).GetTotalNumHs():
            touched_p.add((pj, pa))
    near_p |= touched_p

    # partners: other carbon reactants with at least one atom in the main product
    partners = [ri for ri in rx if ri != sub and any(amap.get((ri, a), (None,))[0] == main for a in range(R[ri].GetNumAtoms()))]
    spectators = [ri for ri in rx if ri != sub and ri not in partners]

    # functional groups
    G = {ri: find_groups(R[ri]) for ri in rx}
    GP = find_groups(P[main])
    cS = Counter(g for g, _, _ in G[sub])
    cPart = Counter(g for ri in partners for g, _, _ in G[ri])
    cP = Counter(g for g, _, _ in GP)
    cAllP = Counter(g for pj in px for g, _, _ in (GP if pj == main else find_groups(P[pj])))
    lost = (cS + cPart) - cAllP   # a group that leaves intact in a by-product (Bn → toluene) is not consumed
    gained = cP - (cS + cPart)
    lostS = Counter({g: min(n, cS[g]) for g, n in lost.items() if cS[g]})
    lostP = lost - lostS
    from_ = list(dict.fromkeys(g for g, _, _ in G[sub] if lostS[g]))
    from_partner = list(dict.fromkeys(g for ri in partners for g, _, _ in G[ri] if lostP[g]))
    to = list(dict.fromkeys(g for g, _, _ in GP if gained[g]))
    basis = []
    if not from_:
        hit = []
        for zone in (touched_p,):  # the substrate's groups at the change (a new bond or a changed H count)
            for g, key, match in G[sub]:
                imgs = [amap.get((sub, a)) for a in match]
                if any(im in zone for im in imgs if im) or any((sub, min(x, y), max(x, y)) in broken for x in match for y in match):
                    hit.append(g)
            if hit:
                break
        from_ = list(dict.fromkeys(hit)) or ["ch"]
        basis.append("from: nothing lost from the substrate; " + ("its groups at the change are listed" if hit else "a C–H bond reacts, so C–H"))
    if not to:
        hit = []
        for zone in (touched_p, near_p):
            hit = [g for g, key, match in GP if any((main, a) in zone for a in match)]
            if hit:
                break
        to = list(dict.fromkeys(hit)) or ["ch"]
        basis.append("to: nothing gained; " + ("the product's groups at the change (or one bond from a new bond) are listed" if hit else "the group is replaced by H, so C–H"))
    if not (cS or cP):
        flags.append("no functional groups detected")

    # cc heuristic
    pc, pr = carbon_components(P[main])
    rcs = [carbon_components(R[ri]) for ri in rx]
    cc_heur = pc > max(c for c, _ in rcs) or pr > sum(r for _, r in rcs)
    cc_map = bool(new_cc)

    # dOx: per-carbon Clayden level, summed over every reactant carbon that maps into a product
    before = after = Fraction(0)
    for (ri, ra), (pj, pa) in amap.items():
        if R[ri].GetAtomWithIdx(ra).GetAtomicNum() == 6 and ri in rx:
            before += clayden_level(R[ri], ra)
            after += clayden_level(P[pj], pa)
    d = after - before
    dox_carbon = int(d) if d.denominator == 1 else None
    if d.denominator != 1:
        flags.append(f"dOx: per-carbon sum is {d}, not a whole number (a carbon was not mapped)")
    unmapped = [a.GetIdx() for a in R[sub].GetAtoms() if a.GetAtomicNum() == 6 and (sub, a.GetIdx()) not in amap]
    # group-level displacement on the functional-group axis (claim groups only)
    def oxsum(ids):
        vals = [FG_BY_ID[g]["ox"] for g in ids if FG_BY_ID[g]["kind"] != "overlay"]
        return None if any(v is None for v in vals) else sum(vals)
    # the substrate's arrow only (partners have their own arrows): from → to, with multiplicity where known
    lost_ids = list(lostS.elements()) or list(from_)
    gain_ids = list(gained.elements()) or list(to)
    shift = None
    if oxsum(gain_ids) is not None and oxsum(lost_ids) is not None:
        shift = oxsum(gain_ids) - oxsum(lost_ids)

    # motif: every motif's SMARTS against the main product, checked against the new/broken bonds
    def motif_ok(mo):
        q = mo["_q"]
        amap_idx = {a.GetAtomMapNum(): a.GetIdx() for a in q.GetAtoms() if a.GetAtomMapNum()}
        for match in P[main].GetSubstructMatches(q, uniquify=False):
            at = {n: match[i] for n, i in amap_idx.items()}
            for pair in mo["pairs"]:
                if mo["bond"] in ("CC", "any") and len(pair) == 2:
                    x, y = at[pair[0]], at[pair[1]]
                    if P[main].GetBondBetweenAtoms(x, y) is None:
                        continue
                    key = (main, min(x, y), max(x, y))
                    if key in new_bonds and (mo["bond"] == "any" or key in new_cc):
                        return True
                elif mo["bond"] == "ring":
                    x = at[pair[0]]
                    if any((main, min(x, y), max(x, y)) in new_cc for y in [nb.GetIdx() for nb in P[main].GetAtomWithIdx(x).GetNeighbors()]):
                        return True
                elif mo["bond"] == "CX":
                    x = at[pair[0]]
                    for nb in P[main].GetAtomWithIdx(x).GetNeighbors():
                        if nb.GetAtomicNum() in HETERO and (main, min(x, nb.GetIdx()), max(x, nb.GetIdx())) in new_bonds:
                            return True
                elif mo["bond"] == "broken":
                    x, y = at[pair[0]], at[pair[1]]
                    a, b = inv.get((main, x)), inv.get((main, y))
                    if a and b and a[0] == b[0] and R[a[0]].GetBondBetweenAtoms(a[1], b[1]) is not None and P[main].GetBondBetweenAtoms(x, y) is None:
                        return True
        return False

    def motif_matches(mo):
        return P[main].HasSubstructMatch(mo["_q"])

    confirmed = [mo["id"] for mo in MOTIFS if motif_ok(mo)]
    return dict(
        R=R, P=P, sub=sub, main=main, partners=partners, spectators=spectators,
        groupsSub=[g for g, _, _ in G[sub]], groupsPartners=[g for ri in partners for g, _, _ in G[ri]], groupsProd=[g for g, _, _ in GP],
        from_=from_, from_partner=from_partner, to=to, basis=basis,
        cc_heur=cc_heur, cc_map=cc_map, new_cc=len(new_cc), broken_cc=len(broken_cc),
        dox_carbon=dox_carbon, shift=shift, unmapped_sub_c=len(unmapped),
        motifs_confirmed=confirmed, motif_matches=motif_matches, motif_ok=motif_ok, flags=flags,
    )


# ───────────────────────────── build ─────────────────────────────
def compile_all(problems):
    for g in FG:
        g["_q"] = Chem.MolFromSmarts(g["smarts"])
        if g["_q"] is None:
            problems.append(f"group {g['id']}: SMARTS does not compile: {g['smarts']}")
    for mo in MOTIFS:
        mo["_q"] = Chem.MolFromSmarts(mo["smarts"])
        if mo["_q"] is None:
            problems.append(f"motif {mo['id']}: SMARTS does not compile: {mo['smarts']}")
    for cid, _, rx in REAGENT_CLASSES:
        re.compile(rx)
    for eid, mid in MOTIF_TAG.items():
        if mid not in MOTIF_BY_ID:
            problems.append(f"MOTIF_TAG {eid}: unknown motif {mid}")


def seed_table(tags, fam):
    t = tags["cm2031"]
    return t["entry"].get(fam[0]) if fam[0] in t["entry"] else t["place"].get(fam[1])


def build(problems):
    compile_all(problems)
    if problems:
        return None
    lex = json.loads(LEX.read_text())
    filings = {f["id"]: f for f in json.loads(FILINGS.read_text())}
    rc_ids = {c[0] for c in REAGENT_CLASSES}
    src_ids, snk_ids = {x[0] for x in SOURCES}, {x[0] for x in SINKS}
    for fid in filings:
        if fid not in {e["id"] for e in lex}:
            problems.append(f"filing names unknown entry {fid}")
    pack = json.loads(PACK.read_text())
    r2 = js_object(R2, "DATA")["cm2031"]
    t_table = js_object(SEED_TABLE, "TAGS")
    t_arrows = js_object(SEED_ARROWS, "TAGS")
    r2_entries = {x["id"]: x for x in r2["entries"]}
    r2_famcat = {f["id"]: f["cat"] for f in r2["families"]}
    r2_famname = {f["id"]: f["name"] for f in r2["families"]}
    chunks = pack["modules"][0]["chunks"]
    chunk_by_skill = {c["skill"]: c for c in chunks}
    n_in_chunk = Counter(e["skill"] for e in lex)
    items_by_entry = {}
    for it in pack["items"]:
        if it.get("entry"):
            items_by_entry.setdefault(it["entry"], []).append(it["id"])
    ids = {e["id"] for e in lex}
    for eid in list(MOTIF_TAG) + list(SS_EXT) + list(CC_OVERRIDE):
        if eid not in ids:
            problems.append(f"rule names unknown entry {eid}")

    # seeds in one vocabulary (the Table's), so the two can be compared
    A2T_SRC = {"lp": "n", "nu": "n|C", "roh": "n", "base": "n", "hm": "Hm", "cc": "pi", "ar": "ar", "enolate": "en", "enol": "en"}
    A2T_SNK = {"hp": "H", "ep": "E", "co": "CO|COLG", "enone": "BC", "arlg": "ARLG", "clg": "LG", "hc": "H", "cox": "LG", "s": "S (no Table column)"}
    reactions, seed_diffs = [], []
    for e in lex:
        eid = e["id"]
        flags, prov = [], ["source", "sink", "reagentClass"]
        fam = r2_entries[eid]["fam"] if eid in r2_entries else r2_family(e)
        # category
        if eid in CAT_OVERRIDE:
            cat, accept, catnote = CAT_OVERRIDE[eid][0], [], CAT_OVERRIDE[eid][1]
            flags.append("cat: Claude's override of the family-derived category")
        elif eid in r2_entries:
            x = r2_entries[eid]
            cat, accept, catnote = x["cat"], x["accept"], x["catNote"]
        elif eid in HYDRIDE_TO_NUCO:
            fam, cat, accept = "nuco", "piel", ["out"]
            catnote = "Hydride is the nucleophile, C=O the sink. It is also a reduction, so \"outside\" is accepted. (Round 2's rule for nabh4/lialh4, extended.)"
            flags.append("cat: round 2's hydride rule extended to this entry")
        elif fam:
            cat, accept, catnote = r2_famcat[fam], [], None
            flags.append(f"cat: derived from family ({r2_famname[fam]}), not filed in round 2")
        else:
            cat, accept, catnote = None, [], None  # set below from the source/sink rule
        # source / sink
        tseed = seed_table(t_table, (eid, fam))
        aseed = t_arrows["cm2031"]["fam"].get(fam) if fam else None
        if eid in SS_EXT:
            src, snk, ssnote = SS_EXT[eid]
            ssbasis = "Claude (atlas)"
        elif tseed is not None:
            src, snk = tseed[0], tseed[1]
            ssnote = ""
            ssbasis = "Table seed (entry)" if eid in t_table["cm2031"]["entry"] else "Table seed (family)"
        else:
            src = snk = None
            ssnote = "Outside the source × sink grid (redox, radical, metal or a property)."
            ssbasis = "Table seed (detached)"
        sink2 = None
        if isinstance(snk, list):
            snk, sink2 = snk[0], snk[1]
            ssnote = (ssnote + " " if ssnote else "") + f"The seed spans two sinks ({snk} and {sink2}); the first is used."
        if src == "*":
            src = None
        if cat is None:
            cat = ("pinu" if src in ("pi", "ar", "en") else {"H": "acid", "LG": "sigma", "CO": "piel", "COLG": "piel", "BC": "piel", "ARLG": "piel"}.get(snk, "out"))
            flags.append(f"cat: family '{e['family']}' is not in round 2; derived from source/sink ({src}→{snk})")
        # seed comparison
        tv = None if tseed is None else (tseed[0], tseed[1] if not isinstance(tseed[1], list) else "+".join(tseed[1]))
        av = None
        if aseed:
            av = ("+".join(A2T_SRC[s["id"]] for s in aseed["src"]) or "none", A2T_SNK[aseed["snk"]["id"]])
        def overlap(t, a):  # do the two seeds' values share any reading?
            ts, as_ = set(re.split(r"[|+]", str(t))), set(re.split(r"[|+]", str(a)))
            return bool(ts & as_) or (t == "*" and a == "none")
        if tv and av and not (overlap(tv[0], av[0]) and overlap(tv[1], av[1])):
            seed_diffs.append(dict(id=eid, fam=fam, table=tv, arrows=av, used=(src, snk), kind="disagree"))
        if eid in SS_EXT and (tv or av):
            ref = tv or av
            if not (overlap(ref[0], src) and overlap(ref[1], snk)):
                seed_diffs.append(dict(id=eid, fam=fam, table=tv, arrows=av, used=(src, snk), kind="departs", why=SS_EXT[eid][2]))
        # reagent class
        rc, rc_from, rc_hit = classify_reagent(e)
        # marks and items
        ch = chunk_by_skill.get(e["skill"])
        marks = round(ch["marks"] / n_in_chunk[e["skill"]], 2) if ch else None
        if not ch:
            flags.append(f"no app chunk for skill {e['skill']}")
        rec = dict(id=eid, name=e["name"], family=e["family"], fam=fam, skill=e["skill"], cat=cat,
                   catAccept=accept, catNote=catnote, chunk=f"CM2031/{ch['id']}" if ch else None, marks=marks,
                   **{"from": [], "to": []}, fromPartner=[], dOx=None, cc=None, ccBroken=None,
                   source=src, sink=snk, sink2=sink2, ssNote=ssnote or None, ssBasis=ssbasis,
                   reagentClass=rc, reagentRule=(f"override: {rc_hit}" if rc_from == "override" else f"{rc_hit!r} in {rc_from}") if rc_hit else "no keyword matched",
                   motif=None, motifStatus=None, motifsMatched=[],
                   items=items_by_entry.get(eid, []), ex=e.get("ex"), exReagent=e.get("exReagent"),
                   reactants=e.get("reactants", []), products=e.get("products", []),
                   substrate=None, partners=[], mainProduct=None, oxShift=None, ccHeuristic=None, ccMapped=None,
                   flags=flags, provisional=prov)
        fil = filings.get(eid)
        if fil:
            if fil["reagentClass"] not in rc_ids:
                problems.append(f"filing {eid}: unknown reagent class {fil['reagentClass']}")
            for k, vocab in (("source", src_ids), ("sink", snk_ids)):
                if k in fil and fil[k] is not None and fil[k] not in vocab:
                    problems.append(f"filing {eid}: unknown {k} {fil[k]}")
            if fil["reagentClass"] != rec["reagentClass"]:
                rec["reagentRule"] = f"notes ({fil['ref']}); keyword rule gave {rec['reagentClass']}"
            rec["reagentClass"] = fil["reagentClass"]
            prov.remove("reagentClass")
            if "source" in fil and "sink" in fil:
                changed = (fil["source"], fil["sink"]) != (rec["source"], rec["sink"])
                if changed:
                    flags.append(f"source/sink: notes ({fil['ref']}) give {fil['source']}→{fil['sink']}; was {rec['source']}→{rec['sink']} ({rec['ssBasis']})")
                    if fil["source"] is None:
                        rec["sink2"] = None
                rec["source"], rec["sink"] = fil["source"], fil["sink"]
                rec["ssNote"], rec["ssBasis"] = fil["note"], f"notes: {fil['ref']}"
                prov.remove("source"); prov.remove("sink")
                if fil.get("sink2"):
                    rec["sink2"] = fil["sink2"]
                if fil.get("cat"):
                    if fil["cat"] != rec["cat"]:
                        flags.append(f"cat: {rec['cat']} → {fil['cat']}, set with the notes filing")
                    rec["cat"] = fil["cat"]
                elif changed and eid not in r2_entries and eid not in CAT_OVERRIDE:
                    s_, k_ = fil["source"], fil["sink"]
                    newcat = "pinu" if s_ in ("pi", "ar", "en") else {"H": "acid", "LG": "sigma", "CO": "piel", "COLG": "piel", "BC": "piel", "ARLG": "piel"}.get(k_, "out")
                    if newcat != rec["cat"]:
                        flags.append(f"cat: {rec['cat']} → {newcat}, re-derived from the notes' source/sink")
                        rec["cat"] = newcat
            else:
                rec["ssNote"] = ((rec["ssNote"] or "") + f" Notes ({fil['ref']}): {fil['note']}").strip()
            rec["notesRef"] = fil["ref"]
            rec["filingBasis"] = fil.get("basis", "notes")
            if rec["filingBasis"] == "textbook":
                rec["ssBasis"] = f"textbook (notes: {fil['ref']})"
        if not e.get("ex"):
            flags.append("explain-type: no example reaction; from/to, dOx, cc and motif left empty")
            reactions.append(rec)
            continue
        try:
            a = analyse(e)
        except ValueError as err:
            problems.append(str(err))
            continue
        rec["substrate"] = Chem.MolToSmiles(a["R"][a["sub"]])
        rec["partners"] = [Chem.MolToSmiles(a["R"][i]) for i in a["partners"]]
        rec["mainProduct"] = Chem.MolToSmiles(a["P"][a["main"]])
        rec["from"], rec["to"], rec["fromPartner"] = a["from_"], a["to"], a["from_partner"]
        flags.extend(a["flags"])
        flags.extend(a["basis"])
        if a["spectators"]:
            flags.append("not counted as partner (no atom in the main product): " + ", ".join(Chem.MolToSmiles(a["R"][i]) for i in a["spectators"]))
        # cc
        rec["ccHeuristic"], rec["ccMapped"] = a["cc_heur"], a["cc_map"]
        cc = a["cc_heur"]
        if eid in CC_OVERRIDE:
            cc = CC_OVERRIDE[eid][0]
            flags.append(f"cc override ({'formed' if cc else 'not formed'}): {CC_OVERRIDE[eid][1]}")
        elif a["cc_heur"] != a["cc_map"]:
            flags.append(f"cc: heuristic says {a['cc_heur']}, atom mapping says {a['cc_map']}; no override recorded")
        rec["cc"] = cc
        rec["ccBroken"] = a["broken_cc"] > 0
        # dOx
        rec["oxShift"] = a["shift"]
        if cc:
            rec["dOx"] = None
            flags.append(f"dOx null: a C–C bond forms, so the change in level reflects the new C–C bond, not redox (per-carbon sum would be {a['dox_carbon']})")
        elif rec["ccBroken"]:
            # Summing per-carbon levels over a broken C–C bond counts both new C–heteroatom ends
            # (Baeyer–Villiger +2, haloform +4, ozonolysis +3), which reads as several redox steps.
            # Leave it null; the from → to classes carry the change.
            rec["dOx"] = None
            flags.append(f"dOx null: a C–C bond is broken, so the per-carbon sum ({a['dox_carbon']}) overcounts; read the from → to classes instead")
        else:
            rec["dOx"] = a["dox_carbon"]
            if a["dox_carbon"] is not None and a["shift"] is not None and a["shift"] != a["dox_carbon"]:
                flags.append(f"axis: from → to moves {a['shift']:+d} on the oxidation axis but dOx (per carbon) is {a['dox_carbon']:+d}")
            if a["dox_carbon"] == 0 and rc in ("hydride", "h2metal", "dissolving", "oxidant"):
                flags.append(f"dOx 0 at carbon with a redox reagent ({rc}): the change is at a heteroatom, or carbon levels cancel")
        if rec["ccBroken"]:
            flags.append("a C–C bond is broken")
        # motif
        rec["motifsMatched"] = a["motifs_confirmed"]
        cand = MOTIF_TAG.get(eid)
        if cand:
            mo = MOTIF_BY_ID[cand]
            needs_cc = mo["bond"] == "CC"
            if needs_cc and not cc:
                rec["motif"], rec["motifStatus"] = None, "unconfirmed"
                flags.append(f"motif {cand} unconfirmed: the motif needs a new C–C bond and cc is false")
            elif cand in a["motifs_confirmed"]:
                rec["motif"], rec["motifStatus"] = cand, "confirmed"
            else:
                rec["motif"], rec["motifStatus"] = None, "unconfirmed"
                why = "the SMARTS matches the product but not at a bond the reaction made" if a["motif_matches"](mo) else "the SMARTS does not match the product"
                flags.append(f"motif {cand} unconfirmed: {why}")
            rec["motifCandidate"] = cand
            if eid in MOTIF_NOTE:
                flags.append("motif note: " + MOTIF_NOTE[eid])
            prov.append("motif")
        elif cc:
            flags.append("C–C bond formed but no motif assigned")
        reactions.append(rec)

    data = dict(
        note=("CM2031 atlas, data stage A. Computed by tools/build_atlas.py from modules/CM2031/lexicon.json with RDKit: "
              "from/to (functional groups by SMARTS), dOx, cc (heuristic plus listed overrides), motif confirmation. "
              "Claude's provisional tags: source, sink, reagentClass, motif candidates, the oxidation levels in `fg`. "
              "Each reaction's `provisional` lists its Claude-filed fields; `flags` lists every rule applied and every doubt."),
        built=datetime.date.today().isoformat(),
        bands=[dict(id=b, name=n) for b, n in BANDS],
        fg=[dict(id=g["id"], name=g["name"], short=g["short"], ox=g["ox"], band=g["band"], smarts=g["smarts"],
                 kind=g["kind"], note=g["note"]) for g in FG],
        sources=[dict(id=i, short=s, name=n) for i, s, n in SOURCES],
        sinks=[dict(id=i, short=s, name=n) for i, s, n in SINKS],
        cats=[dict(id=c["id"], name=c["name"], arrow=c["arrow"]) for c in r2["categories"]],
        families=[dict(id=f["id"], name=f["name"], arrow=f["arrow"], cat=f["cat"]) for f in r2["families"]],
        reagentClasses=[dict(id=c, name=n, rule=rx) for c, n, rx in REAGENT_CLASSES],
        motifs=[dict(id=m["id"], name=m["name"], short=m["short"], smarts=m["smarts"], disconnection=m["disconnection"],
                     glyph=m["glyph"], bond=m["bond"]) for m in MOTIFS],
        detached=[dict(name=d["name"], fams=d["fams"]) for d in t_table["cm2031"]["detached"]],
        reactions=reactions,
    )
    return data, seed_diffs


# ───────────────────────────── markdown ─────────────────────────────
def md_escape(s):
    return str(s).replace("|", "\\|")


def markdown(data, seed_diffs):
    R = data["reactions"]
    L = ["# CM2031 atlas: review", "",
         f"Generated by `tools/build_atlas.py` on {data['built']} from `modules/CM2031/lexicon.json`. Edit the script or the lexicon, not this file.",
         "Feeds the round-4 Atlas prototype (`app/prototypes/round4/BRIEF.md`, data stage A).", "",
         "**What is computed and what is mine.** Functional groups, `from`/`to`, `dOx`, `cc` and the motif check are computed by RDKit from each entry's example reaction. "
         "Source/sink, reagent class, motif candidates and the oxidation-level table are Claude's filing: provisional, and listed for checking below. "
         "No reaction is added here; every one comes from the lexicon.", ""]

    # coverage
    with_ex = [r for r in R if r["ex"]]
    L += ["## Coverage", "",
          "| count | what |", "|---:|---|",
          f"| {len(R)} | lexicon entries |",
          f"| {len(with_ex)} | with an example reaction (`ex`) |",
          f"| {sum(1 for r in with_ex if r['from'] and r['to'])} | with both `from` and `to` |",
          f"| {sum(1 for r in with_ex if r['from'] == ['ch'] or r['to'] == ['ch'])} | where `from` or `to` is the C–H pseudo-group |",
          f"| {sum(1 for r in with_ex if 'no functional groups detected' in r['flags'])} | with no groups detected at all |",
          f"| {sum(1 for r in with_ex if r['dOx'] is not None)} | with `dOx` computed ({sum(1 for r in with_ex if r['dOx'] is None and r['cc'])} null because a C–C bond forms) |",
          f"| {sum(1 for r in with_ex if r['cc'])} | forming a C–C bond (`cc`); {sum(1 for r in with_ex if r['ccBroken'])} breaking one |",
          f"| {sum(1 for r in R if r['motif'])} | with a confirmed motif; {sum(1 for r in R if r['motifStatus'] == 'unconfirmed')} unconfirmed |",
          f"| {sum(1 for r in R if r['source'])} | with a source and sink; {sum(1 for r in R if not r['source'])} outside the grid |",
          f"| {sum(1 for r in R if r['items'])} | with app items ({sum(len(r['items']) for r in R)} items) |", ""]
    used_fg = Counter(g for r in R for g in r["from"] + r["to"] + r["fromPartner"])
    used_mo = Counter(r["motif"] for r in R if r["motif"])
    rc = Counter(r["reagentClass"] for r in R)
    cat = Counter(r["cat"] for r in R)
    L += ["Reactions per category: " + ", ".join(f"{c['id']} {cat[c['id']]}" for c in data["cats"]) + ".", "",
          "Reactions per reagent class: " + ", ".join(f"{c['id']} {rc[c['id']]}" for c in data["reagentClasses"]) + ".", ""]

    # rules
    L += ["## Rules", "",
          "- **Substrate.** The first listed reactant in `ex`. The lexicon writes the main organic reactant first; I checked this for every two-partner example. "
          "Other carbon-bearing reactants with at least one atom in the main product are **partners** (`partners`); their lost groups are in `fromPartner` and also counted in `from`'s accounting. Counter-ions (no carbon) are ignored.",
          "- **Main product.** The first listed product, unless it has at most one carbon (then the largest; only ozonolysis-reductive).",
          "- **from / to.** Groups are counted (as multisets) in the substrate, the partners and the main product. `from` = groups the substrate loses; `fromPartner` = groups the partners lose; `to` = groups the main product gains. "
          "A group that leaves intact in a by-product (the benzyl of a benzyl ether, as toluene) is not counted as lost. "
          "If the substrate loses nothing, `from` lists its groups at the change (a new bond, or an atom whose H count changed: the arene in SEAr, the ketone in enolate alkylation, the alkyne in acetylide formation) or else `ch` (a C–H bond reacts). "
          "If nothing is gained, `to` lists the product's groups at the change, else those one bond from a new bond (the nitrile in the Giese reaction), else `ch` (the group is replaced by H).",
          "- **Atom map.** Bonds made and broken come from an atom map of each reactant onto the products: the substrate first, then partners, then leftover fragments (a migrating group), then by-products. "
          "Each step takes candidates from four MCS variants (elements or element+hybridisation; any or exact bond order; ring-only or not) and every embedding of each, and keeps the one that makes or breaks the fewest bonds (a C–C bond counts double; a carbon left unmapped while the product still has a free carbon costs one). "
          "Bonds between two atoms that both came in with an undrawn reagent (Ts, TBS, CN) are not counted as made. The map is a heuristic: where two readings cost the same (the two rings of a Robinson product; which O leaves in acetal formation) it can pick either.",
          "- **dOx.** Per-carbon oxidation level (bonds to N, O, S or halogen by bond order, plus half of each C–C π bond, so a C=C unit counts 1 and C≡C 2) summed over every reactant carbon that maps into a product, after minus before. "
          "Null when a C–C bond forms: the functional carbon's level then changes because a C–C bond replaced a C–heteroatom bond (Grignard addition reads −1), which is not a redox step. "
          "`oxShift` is the move of the substrate's arrow along the functional-group axis: Σ`ox` of `to` minus Σ`ox` of `from` (with multiplicity, partners left out; they have their own arrows). Where it differs from dOx (and no C–C bond forms) the entry is flagged, so the map's horizontal moves can be checked. "
          "Known sources of difference: an ester's or lactone's alkoxy carbon is invisible to the group table (Mitsunobu, halolactonisation), pair groups against single-carbon groups, and C–C cleavage (both halves count in dOx).",
          "- **cc.** Heuristic: the main product's largest carbon-only connected component is larger than every reactant's, or it has more all-carbon rings than all reactants together (intramolecular closures). "
          "`ccMapped` is a second opinion from the atom map (some product C–C bond joins atoms that were not bonded in one reactant). Overrides are listed below with reasons.",
          "- **marks** = the chunk's audited marks ÷ the number of lexicon entries with that chunk's skill (rounded to 0.01). Chunk = the app chunk whose `skill` equals the entry's.",
          "- **items** = ids of items in `app/content/cm2031.json` whose `entry` is this id.",
          "- **cat** = round 2's per-entry category where the entry was in round 2's sample (35 entries). Otherwise from the round-2 family the entry's lexicon family and skill map to (flagged). Round 2's rule \"hydride reductions are Nu (H⁻) → C=O, with *outside* accepted\" is extended to the other hydride reductions (flagged). "
          "Two lexicon families have no round-2 family (*1,2-shift to O or N*, *Umpolung*): their category comes from source/sink (π, arene or enol source → pinu; H⁺ → acid; C–LG → sigma; C=O, CO–LG, β-C, Ar–LG → piel; otherwise out).",
          "- **source / sink.** The round-3 Table seed's vocabulary (rows and columns). Per entry: Claude's atlas filing (`SS_EXT` in the script) if given, else the Table's entry tag, else its family placement, else outside the grid. `ssBasis` says which. Then `modules/CM2031/filings.json` overrides source, sink and reagent class: `notes: <page>` where the lecturer's arrows or labels were read off the page image (123 entries, 5 Dec 2026), `textbook` where the notes show no mechanism (21). Neither is provisional; only motifs still are.",
          "- **motif.** Claude assigns a candidate per entry (`MOTIF_TAG`). It stands only if the motif's SMARTS matches the main product and the matched atoms include a bond the reaction made (or, for 1,6-dicarbonyl, broke). Otherwise `motif` is null, `motifStatus` is `unconfirmed`, and the entry is flagged. `motifsMatched` lists every motif the product shows at a new bond, whatever the candidate; it depends on the atom map and is for information only (acetal formation shows *1,2-dioxygenated* there because the map cannot tell which O leaves).",
          ""]

    # groups
    L += ["## Functional groups (Claude's table; check)", "",
          "Oxidation level = Clayden's scheme as I remember it: bonds from the functional carbon to N, O, S or halogen. 0 hydrocarbon, 1 alcohol, 2 aldehyde/ketone, 3 acid, 4 CO2. "
          "Two-carbon groups (alkene, alkyne, epoxide, 1,2-diol, enone, enamine) carry the level of the unit.", "",
          "| id | name | ox | band | kind | SMARTS | note |", "|---|---|---:|---|---|---|---|"]
    for g in data["fg"]:
        L.append(f"| `{g['id']}` | {g['name']} | {'—' if g['ox'] is None else g['ox']} | {g['band']} | {g['kind']} | `{md_escape(g['smarts'])}` | {md_escape(g['note'])} |")
    L += ["", "**Ambiguous levels, my choices:**", "",
          "- **Alkene: 1** (the C=C unit). Clayden's own convention: hydration gives an alcohol without redox.",
          "- **Arene: 0** (an arene C–H carbon). Arenes react by substitution, so the useful comparison is with alkane C–H; SEAr then reads +1, as it is formally. The cost is Birch reduction, which reads as a rise; it is flagged.",
          "- **Epoxide: 2** (the two-carbon unit, like the 1,2-diol it opens to). Epoxidation reads +1. The cost: epoxide → one alcohol arrows read −1 although opening is not a reduction (flagged where computed).",
          "- **Enone: 3** (carbonyl 2 + C=C 1), so its reductions and the selenoxide route read correctly; it sits with the acids on the axis.",
          "- **Organometallic, ylide, phosphonate: 0** (metal and P are less electronegative than C).",
          "- **1,3-dicarbonyl: none.** It is an overlay on two carbonyls, not a carbon of its own.", "",
          "Bands: " + "; ".join(f"`{b['id']}` {b['name']}" for b in data["bands"]) + ".", ""]

    # motifs
    L += ["## Motifs", "", "Atom maps mark the atoms checked. `bond`: CC = a listed pair must be a C–C bond the reaction made; any = any new bond; CX = a listed carbon gained a bond to a heteroatom; ring = a listed ring atom is in a C–C bond the reaction made; broken = the pair was bonded in the substrate and is not now.", "",
          "| id | name | bond | SMARTS | disconnection | entries (confirmed) |", "|---|---|---|---|---|---|"]
    for m in data["motifs"]:
        ents = [r["id"] for r in R if r["motif"] == m["id"]]
        L.append(f"| `{m['id']}` | {m['name']} | {m['bond']} | `{md_escape(m['smarts'])}` | {md_escape(m['disconnection'])} | {', '.join(ents) or '—'} |")
    L.append("")

    # reagent classes
    L += ["## Reagent classes (keyword rules; provisional)", "",
          "Tried in this order on the example's reagent text (`exReagent`, with H3O+ work-ups removed); if nothing matches, on the entry's `reagent` text. First match wins. `nucleophile` is my addition to the brief's list.", "",
          "| order | id | name | regex | entries |", "|---:|---|---|---|---:|"]
    for i, c in enumerate(data["reagentClasses"], 1):
        L.append(f"| {i} | `{c['id']}` | {c['name']} | `{md_escape(c['rule']) or '(anything)'}` | {rc[c['id']]} |")
    L.append("")

    # source/sink
    L += ["## Source / sink vocabulary (from the round-3 Table seed)", "",
          "Sources: " + "; ".join(f"`{s['id']}` {s['short']} {s['name']}" for s in data["sources"]) + ".", "",
          "Sinks: " + "; ".join(f"`{s['id']}` {s['short']} {s['name']}" for s in data["sinks"]) + ".", "",
          "Entries with no source/sink are grouped by the Table's detached groups: " + "; ".join(f"{d['name']} ({', '.join(d['fams'])})" for d in data["detached"]) + ".", ""]

    # per-entry
    L += ["## Per entry", "",
          "`dOx` — = null. `cc` ✓ formed, ✗ not, (h/m) = heuristic/mapping when they differ. Motif in italics = unconfirmed candidate. marks = the chunk's marks ÷ its entries. A source/sink of — → — is outside the grid (see the detached groups).", "",
          "| id | cat | source → sink | reagent | from → to | dOx | cc | motif | marks | items |", "|---|---|---|---|---|---:|---|---|---:|---:|"]
    for r in R:
        ft = (", ".join(r["from"]) + (" + " + ", ".join(r["fromPartner"]) if r["fromPartner"] else "") + " → " + ", ".join(r["to"])) if r["ex"] else "(explain)"
        cc = "" if r["cc"] is None else ("✓" if r["cc"] else "✗")
        if r["ex"] and r["ccHeuristic"] != r["ccMapped"]:
            cc += f" ({'✓' if r['ccHeuristic'] else '✗'}/{'✓' if r['ccMapped'] else '✗'})"
        mo = r["motif"] or (f"*{r.get('motifCandidate')}*" if r["motifStatus"] == "unconfirmed" else "")
        ss = f"{r['source'] or '—'} → {r['sink'] or '—'}" + (f"+{r['sink2']}" if r.get("sink2") else "")
        L.append(f"| `{r['id']}` | {r['cat']} | {ss} | {r['reagentClass']} | {ft} | {'—' if r['dOx'] is None else r['dOx']} | {cc} | {mo} | {r['marks']} | {len(r['items'])} |")
    L.append("")

    # needs a check
    L += ["## Needs a chemist's check", ""]
    L += ["### C–C bond: overrides and disagreements", "",
          "The heuristic (`ccHeuristic`) and the atom map (`ccMapped`) were compared for every entry. Overrides (where I judged the chemistry against the heuristic):", ""]
    for eid, (v, why) in CC_OVERRIDE.items():
        r = next(x for x in R if x["id"] == eid)
        L.append(f"- `{eid}`: heuristic {r['ccHeuristic']}, map {r['ccMapped']} → **{v}**. {why}")
    rest = [r for r in R if r["ex"] and r["ccHeuristic"] != r["ccMapped"] and r["id"] not in CC_OVERRIDE]
    L += ["", "Heuristic and map disagree, no override (the heuristic stands):" if rest else "No other disagreements.", ""]
    for r in rest:
        L.append(f"- `{r['id']}`: heuristic {r['ccHeuristic']}, map {r['ccMapped']}.")
    L += ["", "### Motifs", ""]
    un = [r for r in R if r["motifStatus"] == "unconfirmed"]
    L += ["Unconfirmed candidates:" if un else "No unconfirmed candidates.", ""]
    for r in un:
        L.append(f"- `{r['id']}` ({r['motifCandidate']}): " + "; ".join(f for f in r["flags"] if f.startswith("motif ")))
    nomo = [r for r in R if r["cc"] and not r.get("motifCandidate")]
    L += ["", "C–C bond formed, no motif assigned:" if nomo else "", ""]
    for r in nomo:
        L.append(f"- `{r['id']}` ({r['name']}): `{r['ex']}`")
    extra = [r for r in R if r["motif"] and len(r["motifsMatched"]) > 1]
    if extra:
        L += ["", "Confirmed, and the product also shows other motifs at a new bond (`motifsMatched`; only the candidate is tagged):", ""]
        for r in extra:
            L.append(f"- `{r['id']}`: tagged {r['motif']}; also {', '.join(m for m in r['motifsMatched'] if m != r['motif'])}")
    notes = [r for r in R if any(f.startswith("motif note") for f in r["flags"])]
    for r in notes:
        L.append(f"- `{r['id']}`: " + next(f for f in r["flags"] if f.startswith("motif note"))[12:])
    L += ["", "### Functional groups", ""]
    nog = [r for r in R if r["ex"] and "no functional groups detected" in r["flags"]]
    L += [("No groups detected: " + ", ".join(f"`{r['id']}`" for r in nog) + ".") if nog else "Every example has at least one group detected.", ""]
    chs = [r for r in R if r["ex"] and ("ch" in r["from"] or "ch" in r["to"])]
    L += ["`from` or `to` fell back to the C–H pseudo-group (check that this is the right reading):", ""]
    for r in chs:
        L.append(f"- `{r['id']}`: {', '.join(r['from'])} → {', '.join(r['to'])}")
    selfloop = [r for r in R if r["ex"] and r["from"] == r["to"]]
    if selfloop:
        L += ["", "`from` equals `to` (the group is kept; the change is next to it or at its other side):", ""]
        for r in selfloop:
            L.append(f"- `{r['id']}`: {', '.join(r['from'])}" + (f" (partner loses {', '.join(r['fromPartner'])})" if r["fromPartner"] else ""))
    L += ["", "### Oxidation level", ""]
    for r in R:
        for f in r["flags"]:
            if f.startswith("axis:") or f.startswith("dOx 0") or f.startswith("dOx:"):
                L.append(f"- `{r['id']}`: {f}")
    f = lambda v: "—" if v is None else f"{v[0] or 'none'} → {v[1] or 'none'}"
    L += ["", "### Source / sink: where the two round-3 seeds disagree", "",
          "Both seeds are Claude's earlier provisional filings. The Table seed files 23 entries one by one and places other families; the Arrows seed works only at family level. "
          "For the comparison the Arrows vocabulary is mapped onto the Table's (Arrows' *Nu* = n or C⁻; *C=O* = C=O or CO–LG; *H–C* = H⁺; *strained C–O* = C–LG; *S* has no Table column). "
          "Rows are listed only where both seeds place the entry and share no reading. Where one seed is silent (family detached, or not placed) nothing is listed.", "",
          "| id | round-2 family | Table seed | Arrows seed | used here |", "|---|---|---|---|---|"]
    for d in [d for d in seed_diffs if d["kind"] == "disagree"]:
        L.append(f"| `{d['id']}` | {d['fam']} | {f(d['table'])} | {f(d['arrows'])} | {f(d['used'])} |")
    L += ["", "Where my atlas filing departs from the seed placement (Table seed where it has one, else Arrows):", "",
          "| id | seed | used here | why |", "|---|---|---|---|"]
    for d in [d for d in seed_diffs if d["kind"] == "departs"]:
        L.append(f"| `{d['id']}` | {f(d['table'] or d['arrows'])} | {f(d['used'])} | {md_escape(d['why'])} |")
    L += ["", "Family-level summary of the real disagreements (not just granularity):", "",
          "- **sni** (SOCl2): Table files the sink as C–LG; Arrows as S (\"ROH → S, then C–Cl\": only the first sink). Used: C–LG.",
          "- **sn1**: Table gives a lone-pair source; Arrows gives none (\"C–LG ionises first\"). Used: Table's.",
          "- **elim**: Table spans H⁺ and C–LG; Arrows names only H–C. Used: H⁺ as `sink`, C–LG as `sink2`.",
          "- **coreact** (hydride ladder): Table has a wildcard source over C=O and CO–LG; Arrows has no source. Used: H⁻ → C=O (mine).",
          "- **enol** (alkylations): the Table files kinetic- and thermodynamic-enolate as enolate → C–LG; the Arrows family is enolate → E⁺. Used: C–LG for every alkylation (haloform, α-halogenation and selenoxide stay E⁺).",
          "- **conj** (michael): the Table files the source as the enolate; the Arrows family says Nu. Used: enolate (also for robinson and stork-enamine).",
          "- **taut**: Table's sink is H⁺, Arrows' is E⁺ (from the category). No lexicon entry is in this family, so nothing here uses it.",
          "- **nuco** with hydrides (nabh4, lialh4): Arrows has two sources (Nu, H⁻) at family level; the Table splits by entry. Granularity, not a conflict.",
          "- Entries the seeds place by family but whose example says otherwise are overridden in `SS_EXT` (epoxide-opening-basic and epoxide-grignard: carbon nucleophiles, not lone pairs; claisen/dieckmann: ester sink; silyl-ether: O → Si, not C=O).", ""]
    L += ["### Category", ""]
    der = [r["id"] for r in R if any(x.startswith("cat: derived from family") for x in r["flags"])]
    ext = [r["id"] for r in R if any(x.startswith("cat: round 2's hydride rule") for x in r["flags"])]
    ss = [r for r in R if any(x.startswith("cat: family '") for x in r["flags"])]
    ov = [r for r in R if any(x.startswith("cat: Claude's override") for x in r["flags"])]
    L += [f"- Kept from round 2: {sum(1 for r in R if not any(x.startswith('cat:') for x in r['flags']))} entries.",
          f"- Derived from the round-2 family ({len(der)}): " + ", ".join(f"`{i}`" for i in der) + ".",
          f"- Round 2's hydride rule extended ({len(ext)}): " + ", ".join(f"`{i}`" for i in ext) + ".",
          "- Family not in round 2, derived from source/sink: " + ", ".join(f"`{r['id']}` ({r['cat']})" for r in ss) + ".",
          "- Overridden: " + "; ".join(f"`{r['id']}` → {r['cat']}: {r['catNote'].rstrip('.')}" for r in ov) + ".", ""]
    L += ["### Other flags", ""]
    skip = ("motif", "axis:", "dOx", "cc:", "cc override", "from:", "to:", "explain-type", "C–C bond formed but", "a C–C bond is broken", "cat:")
    for r in R:
        fs = [f for f in r["flags"] if not f.startswith(skip)]
        if fs:
            L.append(f"- `{r['id']}`: " + "; ".join(fs))
    L.append("")
    return "\n".join(L)


def main():
    check = "--check" in sys.argv
    problems = []
    out = build(problems)
    if out is None or problems:
        print("PROBLEMS:\n" + "\n".join(problems))
        sys.exit(1)
    data, seed_diffs = out
    # checks
    for r in data["reactions"]:
        if r.get("motifCandidate") and r["motifStatus"] == "unconfirmed" and not any(f.startswith(f"motif {r['motifCandidate']} unconfirmed") for f in r["flags"]):
            problems.append(f"{r['id']}: motif {r['motifCandidate']} unconfirmed without a flag")
        if r["motif"] and r["motif"] not in r["motifsMatched"]:
            problems.append(f"{r['id']}: motif {r['motif']} tagged but not matched")
        if r["ex"] and not (r["from"] and r["to"]):
            problems.append(f"{r['id']}: example reaction but empty from/to")
        for g in r["from"] + r["to"] + r["fromPartner"]:
            if g not in FG_BY_ID:
                problems.append(f"{r['id']}: unknown group {g}")
    n_ex = sum(1 for r in data["reactions"] if r["ex"])
    if len(data["reactions"]) != len(json.loads(LEX.read_text())):
        problems.append("not every lexicon entry became a reaction")
    if problems:
        print("PROBLEMS:\n" + "\n".join(problems))
        sys.exit(1)
    if check:
        print(f"check passed: {len(FG)} group SMARTS and {len(MOTIFS)} motif SMARTS compile; {n_ex} examples parse; "
              f"{sum(1 for r in data['reactions'] if r['motifStatus'] == 'unconfirmed')} unconfirmed motifs, all flagged.")
        return
    OUT_JSON.write_text(json.dumps(data, ensure_ascii=False, indent=1))
    OUT_MD.write_text(markdown(data, seed_diffs))
    print(f"{len(data['reactions'])} reactions ({n_ex} with examples). Wrote {OUT_JSON.relative_to(ROOT)} and {OUT_MD.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
