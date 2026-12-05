"""Build the PRIVATE CM2041 past-paper pack (app/private/cm2041-pastpapers.json) from modules/CM2041/audit.csv.

Each non-held-out audit row becomes one `self` item attached to an existing bundled CM2041 chunk
(T1-T6, K1-K7, S1-S4 defined in app/content/cm2041.json). Items are PARAPHRASED from the audit's
coded scheme / taught_at / given / notes - the raw past-paper text is NOT in the working tree, so we
never copy verbatim wording and never invent numbers we do not have. Where the audit records a wrong
tutor/student solution, the item uses the corrected value and notes that the solution file is off.

PRIVACY: the output names real past papers, so it is written under app/private/ (git-ignored) and is
NEVER inlined into app/index.html (not added to tools/build_app.py PACKS). The user loads it on the
Files page; it stays in their browser.

HELD-OUT GUARD (mechanical): the tool reads manifest.csv, builds the set of held-out paper identities
(held_out == 'yes', plus any CA1/CA1_*_Merged.pdf compilation), maps every audit row to the same
(module, kind, year) identity, and ABORTS if a row it is about to emit belongs to a held-out paper.
The CM2041 audit already excludes held-out rows, but the guard still runs so the mechanism is proven.

CM2031 is deferred: its questions need structures read from page images and this environment has no
PDF tooling. No CM2031 content is fabricated.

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
OUT = ROOT / "app" / "private" / "cm2041-pastpapers.json"

MODULE = "CM2041"


class HeldOutError(Exception):
    """Raised when the generator is asked to emit an item from a held-out paper."""


# ---------------------------------------------------------------------------
# Held-out identities (from manifest.csv) and paper-identity parsing.
# ---------------------------------------------------------------------------

# manifest `kind` values carry suffixes (ca1+soln, ca2-soln, final+soln). Reduce to a base
# assessment kind so a (module, kind, year) identity matches an audit paper like "CA1 AY22/23".
def base_kind(kind):
    k = kind.strip().lower()
    for sep in ("+", "-", " "):
        k = k.split(sep)[0]
    return k  # 'ca1' | 'ca2' | 'final' | 'compilation' | ...


def paper_identity(module, kind, year):
    """A normalised (module, kind, year) tuple used both for held-out rows and for audit rows."""
    return (module.strip().upper(), base_kind(kind), (year or "").strip())


# An audit `paper` is e.g. "final AY22/23", "CA1 AY22/23", "CA2 AY21/22".
AUDIT_PAPER = re.compile(r"^(?P<kind>final|CA1|CA2)\s+(?P<year>AY\d{2}/\d{2})$", re.IGNORECASE)


def audit_identity(paper):
    m = AUDIT_PAPER.match(paper.strip())
    if not m:
        raise ValueError(f"audit paper {paper!r} does not match 'final|CA1|CA2 AYyy/yy'")
    return paper_identity(MODULE, m.group("kind"), m.group("year"))


def load_held_out(manifest_path=MANIFEST):
    """Build the set of held-out (module, kind, year) identities from manifest.csv.

    A row is held out when its held_out column == 'yes', OR when its path is a CA1_*_Merged.pdf
    compilation (those bundle the held-out year, so they are off-limits whatever the flag says).
    """
    held = set()
    with open(manifest_path, newline="") as fh:
        for row in csv.DictReader(fh):
            path = (row.get("path") or "").strip()
            is_merged = re.search(r"CA1/CA1_.*_Merged\.pdf$", path) is not None
            if (row.get("held_out") or "").strip().lower() == "yes" or is_merged:
                held.add(paper_identity(row["module"], row["kind"], row.get("year", "")))
    return held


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
# Per-row item content, PARAPHRASED from the audit (notes/taught_at/given), keyed by (paper, q).
# TeX uses the app macros \conc \dd \un \rad (defined in app/src/gen.js TEX_MACROS).
# Where the audit flags a solution error the answer uses the CORRECTED value and says the file is off.
# ---------------------------------------------------------------------------
CONTENT = {
    # ---- final AY22/23 ---------------------------------------------------
    ("final AY22/23", "1a"): dict(
        prompt="For the reversible ideal-gas cycle in this question (Carnot-style legs), find the work done on the gas for each leg: the adiabatic, isobaric and isochoric steps. Use the first law and the appendix relations.",
        answer="Per leg: adiabatic $w = C_V\\,\\Delta T$ (with $q=0$, $w=\\Delta U$); isobaric $w = -nR\\,\\Delta T$; isochoric $w = 0$. Sum the legs for the cycle total. (The solution file gives each leg's work but never sums them.)",
        rubric=["Adiabatic leg: $w = C_V\\Delta T$ from $q=0$", "Isobaric leg: $w = -nR\\Delta T$", "Isochoric leg: $w = 0$"],
    ),
    ("final AY22/23", "1b"): dict(
        prompt="For the same reversible ideal-gas cycle, find $\\Delta S$ of the gas for each leg (adiabatic, isobaric, isochoric) using the appendix entropy relations.",
        answer="Reversible adiabatic: $\\Delta S = 0$. Isobaric: $\\Delta S = C_p\\ln(T_3/T_2)$. Isochoric: $\\Delta S = C_V\\ln(T_1/T_4)$.",
        rubric=["Reversible adiabatic $\\Delta S = 0$", "Isobaric $\\Delta S = C_p\\ln(T_3/T_2)$", "Isochoric $\\Delta S = C_V\\ln(T_1/T_4)$"],
    ),
    ("final AY22/23", "1c"): dict(
        prompt="Derive the efficiency of this cycle to match the target expression given in the question. Only the Carnot cycle is taught, so transfer the Carnot method to this cycle.",
        answer="Start from $\\eta = 1 + Q_c/Q_h$, then eliminate temperature using $pV = nRT$ and the adiabatic $pV^{\\gamma} = \\text{const}$. Carry the $1/\\gamma$ factor through to the final line. NOTE: the solution file drops the $1/\\gamma$ factor in its final line; the corrected expression keeps it.",
        rubric=["$\\eta = 1 + Q_c/Q_h$", "Eliminate $T$ with $pV = nRT$ and $pV^{\\gamma} = $ const", "Final expression retains the $1/\\gamma$ factor (solution file drops it)"],
    ),
    ("final AY22/23", "2"): dict(
        prompt="For the irreversible adiabatic expansion of CO$_2$ in this question, find $\\Delta T$, $w$, $\\Delta S$ and $\\Delta H$. (This is the Atkins 2nd-Law tutorial problem 3.6(a) with new numbers.)",
        answer="Irreversible adiabatic ($q=0$): solve $C_V\\,\\Delta T = -p_{ext}\\,\\Delta V$ for the final state, giving $\\Delta T \\approx -5.28\\un{K}$ and $w = \\Delta U = C_V\\Delta T \\approx -227\\un{J}$ (the audit notes $-227$ vs $-228\\un{J}$ depending on the atm-to-Pa conversion; the difference is harmless). $\\Delta S$ via a reversible path (constant-$V$ cooling then isothermal expansion) $\\approx +3.22\\un{J\\,K^{-1}}$. For a perfect gas $\\Delta H = C_p\\,\\Delta T \\approx -294\\un{J}$. NOTE: the solution file asks for $\\Delta H$ but never computes it; the correct $\\Delta H = C_p\\Delta T \\approx -294\\un{J}$, which differs from $w = C_V\\Delta T$ by $nR\\Delta T$.",
        rubric=["$q=0$ so $w = \\Delta U = C_V\\Delta T \\approx -227\\un{J}$; $\\Delta T \\approx -5.28\\un{K}$", "$\\Delta S$ built on a reversible path $\\approx +3.22\\un{J\\,K^{-1}}$", "$\\Delta H = C_p\\Delta T \\approx -294\\un{J}$ actually computed (differs from $w$); solution file omits it"],
    ),
    ("final AY22/23", "3a"): dict(
        prompt="Apply the steady-state approximation to the energised intermediate $\\mathrm{A}^{*}$ in the Lindemann-type mechanism of this question.",
        answer="Set $\\dd\\conc{A^{*}}/\\dd t = 0$ over all steps that make or use $\\mathrm{A}^{*}$, then solve for $\\conc{A^{*}}$ in terms of $\\conc{A}$ and the rate constants.",
        rubric=["$\\dd\\conc{A^{*}}/\\dd t = 0$ with every make/use term", "$\\conc{A^{*}}$ solved in terms of $\\conc{A}$"],
    ),
    ("final AY22/23", "3b"): dict(
        prompt="Using the steady-state result from part (a), write the rate of formation of product P.",
        answer="$\\dd\\conc{P}/\\dd t = k_2\\conc{A^{*}}$ with $\\conc{A^{*}}$ substituted from the steady-state result.",
        rubric=["$\\dd\\conc{P}/\\dd t = k_2\\conc{A^{*}}$", "$\\conc{A^{*}}$ substituted"],
    ),
    ("final AY22/23", "3c"): dict(
        prompt="Give the limiting form of the rate law when $k_2 \\ll k_{-1}\\conc{A}$ and state the order in A.",
        answer="When $k_2 \\ll k_{-1}\\conc{A}$ the rate reduces to first order in A (the high-pressure Lindemann limit).",
        rubric=["Take the $k_2 \\ll k_{-1}\\conc{A}$ limit", "First order in A"],
    ),
    ("final AY22/23", "3d"): dict(
        prompt="An extra autocatalytic step is added so the question hands over $\\dd\\conc{P}/\\dd t = k_2\\conc{A^{*}} + k_3\\conc{A^{*}}\\conc{P}$. Using the steady state on $\\mathrm{A}^{*}$, express the rate.",
        answer="Apply the steady state to $\\mathrm{A}^{*}$ with the extra autocatalytic term included, solve for $\\conc{A^{*}}$, and substitute into the given rate expression $\\dd\\conc{P}/\\dd t = k_2\\conc{A^{*}} + k_3\\conc{A^{*}}\\conc{P}$.",
        rubric=["Steady state on $\\mathrm{A}^{*}$ including the autocatalytic step", "Substitute $\\conc{A^{*}}$ into the given rate expression"],
    ),
    ("final AY22/23", "3e"): dict(
        prompt="With the hint $\\conc{A}_0 = \\conc{A} + \\conc{P}$, and taking $k_{-1} = k_3$ with $k_2$ small, find the order of the rate law in A and in P.",
        answer="With $k_{-1} = k_3$ and small $k_2$, the rate becomes $\\text{rate} = k_1\\conc{A}^2\\conc{P}/\\conc{A}_0$: second order in A and first order in P.",
        rubric=["Impose $k_{-1} = k_3$ and small $k_2$", "Use $\\conc{A}_0 = \\conc{A} + \\conc{P}$", "Order 2 in A, 1 in P"],
    ),
    ("final AY22/23", "4"): dict(
        prompt="Derive the dipole-dipole interaction energy for the two dipoles in this question (unequal lengths $l$ and $2l$), by summing the four charge-charge terms and expanding in $x = l/r$ to second order. Use $\\mu = ql$ and the charge-charge potential from the appendix.",
        answer="Write the four charge-charge terms $V = \\sum q_iq_j/(4\\pi\\varepsilon_0 r_{ij})$, factor out $1/r$, and expand each $1/(1 \\pm ax)$ with the given series to second order in $x = l/r$. The leading surviving term is the dipole-dipole energy $\\propto 1/r^3$. CAUTION: whether this example uses equal dipole lengths has not been fully checked against the source; treat the unequal-length ($l$, $2l$) reading as provisional.",
        rubric=["Four charge-charge terms written with $\\mu = ql$", "Series expansion in $x = l/r$ to second order", "Leading dipole-dipole term $\\propto 1/r^3$ identified"],
    ),
    ("final AY22/23", "5a"): dict(
        prompt="Using Young's equation (not printed on the paper, so recall it), find the solid-gas surface tension and the contact angle for the two-liquid system in this question.",
        answer="Young: $\\gamma_{sg} = \\gamma_{sl} + \\gamma_{lg}\\cos\\theta$. Solving with the paper's data gives $\\gamma_{sg} = 0.0607\\un{N\\,m^{-1}}$ and $\\theta = 45.0^{\\circ}$.",
        rubric=["Young's equation recalled", "$\\gamma_{sg} = 0.0607\\un{N\\,m^{-1}}$", "$\\theta = 45.0^{\\circ}$"],
    ),
    ("final AY22/23", "5b"): dict(
        prompt="Define the Stern (compact) and diffuse parts of the electrical double layer (word limit 15-30 each).",
        answer="Stern layer: ions adsorbed essentially in contact with the surface, giving a roughly linear potential drop. Diffuse layer: a cloud of counter-ions extending into solution where the potential decays towards zero.",
        rubric=["Stern layer: adsorbed ions at the surface, near-linear potential drop", "Diffuse layer: counter-ion cloud with decaying potential"],
    ),
    ("final AY22/23", "5c"): dict(
        prompt="Explain why a free liquid droplet takes a spherical shape (word limit 35-50).",
        answer="Molecules at the interface are less stabilised than those in the bulk, so the system lowers its free energy by minimising surface area. For a fixed volume the sphere has the least area, so a small droplet becomes spherical.",
        rubric=["Interface molecules are less stable, so area costs free energy", "Minimum area at fixed volume is a sphere"],
    ),
    # ---- final AY23/24 ---------------------------------------------------
    ("final AY23/24", "1a"): dict(
        prompt="Starting from the van der Waals equation (given), derive the compression factor as a virial series $Z = 1 + (b - a/RT)/V_m + \\dots$, then explain the sign of $Z-1$.",
        answer="Write $Z = pV_m/RT$, expand $1/(1 - b/V_m) \\approx 1 + b/V_m + \\dots$, and collect: $Z = 1 + (b - a/RT)/V_m + \\dots$. $Z < 1$ when attractions dominate ($a/RT > b$); $Z > 1$ when repulsion (the $b$ term) dominates.",
        rubric=["$Z$ written from the vdW equation", "Series expansion of $1/(1 - b/V_m)$", "$Z = 1 + (b - a/RT)/V_m + \\dots$", "Sign of $Z-1$ explained (attraction vs repulsion)"],
    ),
    ("final AY23/24", "1b"): dict(
        prompt="Two metal blocks at different temperatures are brought into thermal contact (the question says 'copper' but the data are for iron blocks). Find the heat transferred and the total entropy change.",
        answer="Heat flows until the blocks reach a common temperature; the heat passed between the blocks is $19.25\\un{kJ}$ and the overall $\\Delta H = 0$ (closed, isolated pair). $\\Delta S_{tot} = \\sum C\\ln(T_f/T_i) \\approx +9.34\\un{J\\,K^{-1}}$ (using $273.15$ in the conversion; $+9.32$ with $273$). NOTE: the solution file writes '$\\Delta H_{internal} = 358\\un{J}$', which is wrong; the heat transferred is $19.25\\un{kJ}$. The question's 'copper' is a typo for iron.",
        rubric=["Common final temperature found; overall $\\Delta H = 0$", "Heat passed between blocks $= 19.25\\un{kJ}$ (solution file's 358 J is wrong)", "$\\Delta S_{tot} \\approx +9.34\\un{J\\,K^{-1}}$"],
    ),
    ("final AY23/24", "2a"): dict(
        prompt="A two-chamber gas system (chamber B held isothermal while its volume halves) must be analysed. Deduce the final state and the total entropy change. $C_V$ is not stated in the extracted text; take $C_V = \\tfrac{3}{2}R$.",
        answer="Chamber B isothermal at half volume doubles its pressure, which forces $T_A = 900\\un{K}$. With $C_V = \\tfrac{3}{2}R$ the total entropy change comes out $\\approx 34.1\\un{J\\,K^{-1}}$. CAUTION: $C_V$ was not stated in the extracted question; the $\\tfrac{3}{2}R$ assumption is consistent with the $34.1\\un{J\\,K^{-1}}$ answer but should be checked against the original paper.",
        rubric=["B isothermal at half volume: $p$ doubles", "Deduce $T_A = 900\\un{K}$", "Total $\\Delta S \\approx 34.1\\un{J\\,K^{-1}}$ with $C_V = \\tfrac{3}{2}R$"],
    ),
    ("final AY23/24", "2b"): dict(
        prompt="For the phase transition in this question, find the entropy change of the substance and of the surroundings at the normal boiling point.",
        answer="At the normal boiling point $\\Delta S = \\Delta H/T \\approx 104.6\\un{J\\,K^{-1}\\,mol^{-1}}$, and $\\Delta S_{surr} = -\\Delta S$ (reversible transition, so $\\Delta S_{tot} = 0$).",
        rubric=["$\\Delta S = \\Delta H/T$ at the boiling point $\\approx 104.6\\un{J\\,K^{-1}\\,mol^{-1}}$", "$\\Delta S_{surr} = -\\Delta S$"],
    ),
    ("final AY23/24", "3a"): dict(
        prompt="From the initial-rate data in this question, find the rate law and its orders (reaction of NO with O$_2$).",
        answer="Comparing initial rates gives rate $= k\\conc{NO}^2\\conc{O_2}$: second order in NO, first order in O$_2$.",
        rubric=["Compare initial rates to get each order", "Rate $= k\\conc{NO}^2\\conc{O_2}$"],
    ),
    ("final AY23/24", "3b"): dict(
        prompt="For the mechanism $2\\mathrm{A} \\rightleftharpoons \\mathrm{X}$; $\\mathrm{X} + \\mathrm{B} \\to \\mathrm{P}$, derive the rate law using the steady-state approximation on X. (Same scheme as CA2 AY21/22 Q4 with species renamed.)",
        answer="Apply the steady state to X: $\\dd\\conc{X}/\\dd t = k_1\\conc{A}^2 - k_{-1}\\conc{X} - k_2\\conc{X}\\conc{B} = 0$, solve for $\\conc{X}$, then rate $= k_2\\conc{X}\\conc{B}$.",
        rubric=["Steady state on X with all three terms", "Solve $\\conc{X}$", "Rate $= k_2\\conc{X}\\conc{B}$ substituted"],
    ),
    ("final AY23/24", "3c"): dict(
        prompt="Give the limiting rate law when $k_{-1} \\gg k_2\\conc{O_2}$ (pre-equilibrium) and show it reproduces the observed law from part (a).",
        answer="When $k_{-1} \\gg k_2\\conc{B}$ the intermediate is in pre-equilibrium, so rate $= (k_1 k_2/k_{-1})\\conc{A}^2\\conc{B}$, which matches the order found from the data.",
        rubric=["Impose $k_{-1} \\gg k_2\\conc{B}$ (pre-equilibrium)", "Recover the observed rate law"],
    ),
    ("final AY23/24", "3d"): dict(
        prompt="With a stoichiometric feed $\\conc{NO}_0 = 2\\conc{O_2}_0$, use the integrated rate law (the integral $\\int x^n\\,\\dd x$ is given) to find the time for a stated conversion.",
        answer="The stoichiometric feed makes the law effectively third order in NO, so integrate $-\\dd\\conc{NO}/\\dd t \\propto \\conc{NO}^3$ with $t_{1/2} \\propto 1/\\conc{NO}_0^2$; the stated conversion takes $20\\un{min}$.",
        rubric=["Use $\\conc{NO}_0 = 2\\conc{O_2}_0$ to reduce to third order in NO", "Integrate with the given $\\int x^n\\,\\dd x$", "Time $= 20\\un{min}$"],
    ),
    ("final AY23/24", "4a-c"): dict(
        prompt="For the three interaction-energy curves in this question, read $V(2a)/V(a)$ off each curve and identify the power of $1/r$, hence the interaction type. Appendix gives the charge-charge, charge-dipole and dipole-dipole forms.",
        answer="A ratio $V(2a)/V(a) = 1/2$ means $1/r$ (ion-ion); $1/4$ means $1/r^2$ (ion-dipole); $1/8$ means $1/r^3$ (dipole-dipole). Match each curve to its power law.",
        rubric=["Read $V(2a)/V(a)$ from each curve", "$1/r$: ion-ion; $1/r^2$: ion-dipole; $1/r^3$: dipole-dipole"],
    ),
    ("final AY23/24", "4d"): dict(
        prompt="Explain the origin of London (dispersion) forces (word limit 40-70).",
        answer="A momentary fluctuation in the electron cloud of one molecule creates an instantaneous dipole, which induces a dipole in a neighbour; the two correlated dipoles attract. The effect is always present and grows with polarisability.",
        rubric=["Instantaneous (fluctuating) dipole on one molecule", "Induces a dipole in a neighbour, giving net attraction"],
    ),
    ("final AY23/24", "5a"): dict(
        prompt="A wire floats on a liquid surface; using the given force $= \\gamma \\times \\text{length}$, find the quantity asked. Note the single-surface vs two-contact-line subtlety.",
        answer="Balance weight against the surface-tension force $\\gamma \\times \\text{length}$; the mark-scheme uses one surface, giving the stated length $0.135\\un{m}$. A real floating wire has two contact lines ($2\\gamma l$), which would halve that length. NOTE: the solution counts one surface only.",
        rubric=["Force balance weight $= \\gamma \\times$ length", "Mark-scheme (one surface) length $= 0.135\\un{m}$", "Note that two contact lines ($2\\gamma l$) would halve it"],
    ),
    ("final AY23/24", "5b"): dict(
        prompt="Invert the Young's-equation analysis of the earlier surface-tension question to find the liquid-gas surface tension and the contact angle.",
        answer="Rearrange Young's equation using surface A to extract $\\gamma_{lg} = 0.0184\\un{N\\,m^{-1}}$, then $\\theta = 120^{\\circ}$.",
        rubric=["Rearrange Young's equation for $\\gamma_{lg}$", "$\\gamma_{lg} = 0.0184\\un{N\\,m^{-1}}$", "$\\theta = 120^{\\circ}$"],
    ),
    ("final AY23/24", "5c"): dict(
        prompt="Using the Langmuir isotherm $a = Ap/(1+Ap)$ (given), sketch the coverage against pressure and say what the plateau means.",
        answer="The curve rises and saturates: at low $p$, $a \\approx Ap$ (linear); at high $p$, $a \\to 1$ (plateau). The plateau is a complete monolayer, with all sites occupied.",
        rubric=["Saturating curve: linear at low $p$, flat at high $p$", "Plateau = complete monolayer"],
    ),
    # ---- CA1 AY22/23 -----------------------------------------------------
    ("CA1 AY22/23", "1"): dict(
        prompt="Explain how the molar internal energy $U$ and the slope $C_V/R$ differ between a monatomic atom, a linear molecule and a non-linear molecule (equipartition).",
        answer="By equipartition $C_V/R = \\tfrac{3}{2}$ (atom), $\\tfrac{5}{2}$ (linear), $3$ (non-linear) once rotational modes are active; the reference $U(0)$ also differs by the number of active degrees of freedom.",
        rubric=["$C_V/R = 3/2$ for an atom", "$5/2$ for a linear molecule", "$3$ for a non-linear molecule"],
    ),
    ("CA1 AY22/23", "2"): dict(
        prompt="Explain why the pressure of a real gas is lower than that of a perfect gas at the same temperature and volume.",
        answer="Attractive forces between molecules pull a molecule approaching the wall back towards the bulk, reducing the momentum delivered per collision, so $p_{real} < p_{ideal}$.",
        rubric=["Intermolecular attractions reduce wall-collision momentum", "Hence $p_{real} < p_{ideal}$"],
    ),
    ("CA1 AY22/23", "3"): dict(
        prompt="From the van der Waals equation (series $1/(1-x)$ given), derive the second and third virial coefficients and obtain $a$ and $b$ from the data in this question.",
        answer="Expanding gives $B = b - a/RT$ and $C = b^2$. Fitting the paper's data yields $b = 34.6\\un{cm^3\\,mol^{-1}}$ and $a = 1.26\\un{dm^6\\,atm\\,mol^{-2}}$.",
        rubric=["$B = b - a/RT$", "$C = b^2$", "$b = 34.6\\un{cm^3\\,mol^{-1}}$ and $a = 1.26\\un{dm^6\\,atm\\,mol^{-2}}$"],
    ),
    ("CA1 AY22/23", "4"): dict(
        prompt="A perfect gas is compressed reversibly and adiabatically (same set-up as the 1st-Law tutorial exercise 2.10(a)). Find $w$, $\\Delta U$ and $\\Delta H$.",
        answer="With $q = 0$, $w = \\Delta U = C_V\\Delta T$; using the paper's numbers $w = -194\\un{J}$ and $\\Delta H = C_p\\Delta T = -250\\un{J}$.",
        rubric=["$q=0$ so $w = \\Delta U = C_V\\Delta T$", "$w = -194\\un{J}$", "$\\Delta H = -250\\un{J}$"],
    ),
    ("CA1 AY22/23", "5"): dict(
        prompt="Use Kirchhoff's law with $\\Delta_r C_p^{\\circ}$ (from the appendix) to find $\\Delta_r H^{\\circ}$ at the new temperature in this question. Watch J against kJ.",
        answer="$\\Delta_r H^{\\circ}(T_2) = \\Delta_r H^{\\circ}(T_1) + \\Delta_r C_p^{\\circ}(T_2 - T_1) = -56.98\\un{kJ\\,mol^{-1}}$. (The solution file adds J to kJ without converting; the final number is right.)",
        rubric=["Kirchhoff: $\\Delta_r H^{\\circ}(T_2) = \\Delta_r H^{\\circ}(T_1) + \\Delta_r C_p^{\\circ}\\Delta T$", "Convert J and kJ consistently", "$\\Delta_r H^{\\circ} = -56.98\\un{kJ\\,mol^{-1}}$"],
    ),
    # ---- CA1 AY23/24 -----------------------------------------------------
    ("CA1 AY23/24", "1"): dict(
        prompt="Explain why heat capacity is a path-dependent quantity, so that $C_p \\ne C_V$.",
        answer="Heat $q$ depends on the path, so the heat needed per degree depends on what is held fixed. At constant $p$ some energy does expansion work, so $C_p > C_V$; at constant $V$ none does.",
        rubric=["Heat is path-dependent (state vs path functions)", "At constant $p$, part of $q$ does expansion work, so $C_p > C_V$"],
    ),
    ("CA1 AY23/24", "2"): dict(
        prompt="Explain the physical meaning of the van der Waals constants $a$ and $b$, and say which gases have large values of each.",
        answer="$a$ measures intermolecular attraction (large for strongly interacting / hydrogen-bonding gases); $b$ measures the excluded molecular volume (large for big molecules).",
        rubric=["$a$ ~ attraction (large for H-bonding gases)", "$b$ ~ molecular / excluded volume"],
    ),
    ("CA1 AY23/24", "3"): dict(
        prompt="Given $B(T)$, find the Boyle temperature for the gas in this question.",
        answer="The Boyle temperature satisfies $B(T_B) = 0$; solving the given $B(T)$ gives $T_B = 501\\un{K}$. (The solution's working has a typo '0.02002' but the answer is right.)",
        rubric=["$B(T_B) = 0$", "Solve for $T_B = 501\\un{K}$"],
    ),
    ("CA1 AY23/24", "4"): dict(
        prompt="A perfect gas undergoes a reversible adiabatic change (same set-up as 1st-Law tutorial exercise 2.15(a)). Find the final volume and the work.",
        answer="Use $T_f = T_i(V_i/V_f)^{R/C_V}$ (equivalently $V_f = V_i(p_i/p_f)^{1/\\gamma}$), then $w = \\Delta U = C_V\\Delta T \\approx -465\\un{J}$ (solution's $-460\\un{J}$ differs only by rounding $T_f$). NOTE: the solution prints $V_f = V_i(p_i/p_f)^{\\gamma}$; the exponent should be $1/\\gamma$ (its numbers are right).",
        rubric=["Adiabatic relation with exponent $1/\\gamma$ (solution prints $\\gamma$ by mistake)", "$w = \\Delta U = C_V\\Delta T$", "$w \\approx -465\\un{J}$"],
    ),
    ("CA1 AY23/24", "5"): dict(
        prompt="Use Kirchhoff's law (appendix) to find $\\Delta_r H^{\\circ}$ at $500\\un{K}$ for the reaction in this question (the same reaction as tutorial III Q3, reversed).",
        answer="$\\Delta_r H^{\\circ}(500\\un{K}) = \\Delta_r H^{\\circ}(T_1) + \\Delta_r C_p^{\\circ}(500 - T_1) = -40.5\\un{kJ\\,mol^{-1}}$. NOTE: the solution file has no worked answer for this part; $-40.5\\un{kJ\\,mol^{-1}}$ is the independently computed value.",
        rubric=["Kirchhoff applied with the reaction reversed", "$\\Delta_r H^{\\circ}(500\\un{K}) = -40.5\\un{kJ\\,mol^{-1}}$ (no solution in the file)"],
    ),
    # ---- CA2 AY21/22 -----------------------------------------------------
    ("CA2 AY21/22", "1"): dict(
        prompt="For the first-order reaction in this question, find the half-life from the given rate constant (or vice versa).",
        answer="First order: $t_{1/2} = \\ln 2/k$. With the paper's data $t_{1/2} = 104\\un{s}$.",
        rubric=["$t_{1/2} = \\ln 2/k$ for first order", "$t_{1/2} = 104\\un{s}$"],
    ),
    ("CA2 AY21/22", "2"): dict(
        prompt="Derive the integrated rate law for the order-$3/2$ reaction in this question (the integral $\\int x^n\\,\\dd x$ is given).",
        answer="For $-\\dd\\conc{A}/\\dd t = k\\conc{A}^{3/2}$, integrate to $\\conc{A}^{-1/2} = \\tfrac{1}{2}kt + \\conc{A}_0^{-1/2}$.",
        rubric=["Separate and integrate $\\int \\conc{A}^{-3/2}\\,\\dd\\conc{A}$", "$\\conc{A}^{-1/2} = \\tfrac{1}{2}kt + \\conc{A}_0^{-1/2}$"],
    ),
    ("CA2 AY21/22", "3"): dict(
        prompt="From the half-life vs concentration data in this question, find the order and the rate constant.",
        answer="A half-life inversely proportional to initial concentration indicates second order; fitting gives $k = 1.25\\times 10^{-2}\\un{M^{-1}\\,s^{-1}}$.",
        rubric=["Half-life trend diagnoses second order", "$k = 1.25\\times 10^{-2}\\un{M^{-1}\\,s^{-1}}$"],
    ),
    ("CA2 AY21/22", "4i-iii"): dict(
        prompt="For the mechanism in this question ($2\\mathrm{A} \\rightleftharpoons \\mathrm{X}$; $\\mathrm{X} + \\mathrm{B} \\to \\mathrm{P}$), derive the rate law using the steady-state approximation on the intermediate.",
        answer="Steady state on X: $k_1\\conc{A}^2 - k_{-1}\\conc{X} - k_2\\conc{X}\\conc{B} = 0$, so $\\conc{X} = k_1\\conc{A}^2/(k_{-1} + k_2\\conc{B})$ and rate $= k_2\\conc{X}\\conc{B}$.",
        rubric=["Steady state on the intermediate", "Solve $\\conc{X}$", "Rate $= k_2\\conc{X}\\conc{B}$"],
    ),
    ("CA2 AY21/22", "4iv"): dict(
        prompt="Give the limiting rate law when $k_2\\conc{B} \\gg k_{-1}$ and state the order in A.",
        answer="When $k_2\\conc{B} \\gg k_{-1}$ every X goes on to product, so rate $= k_1\\conc{A}^2$: second order in A.",
        rubric=["Impose $k_2\\conc{B} \\gg k_{-1}$", "Rate $= k_1\\conc{A}^2$"],
    ),
    ("CA2 AY21/22", "5"): dict(
        prompt="For the radical chain in this question (Rice-Herzfeld / $\\mathrm{H_2}+\\mathrm{Br_2}$ pattern), derive the overall rate law by the steady-state approximation.",
        answer="Add the steady-state equations for the chain carriers: propagation terms cancel, leaving initiation rate = termination rate, which fixes the radical concentration; substitute to get the overall rate law.",
        rubric=["Steady state on each radical carrier", "Add equations: initiation = termination", "Substitute to the overall rate law"],
    ),
    # ---- CA2 AY22/23 -----------------------------------------------------
    ("CA2 AY22/23", "1"): dict(
        prompt="For the second-order reaction in this question, find the rate constant from the given data.",
        answer="Second order: $1/\\conc{A} = 1/\\conc{A}_0 + kt$; fitting the paper's data gives $k = 1.29\\times 10^{-2}\\un{M^{-1}\\,s^{-1}}$.",
        rubric=["Second-order integrated law $1/\\conc{A} = 1/\\conc{A}_0 + kt$", "$k = 1.29\\times 10^{-2}\\un{M^{-1}\\,s^{-1}}$"],
    ),
    ("CA2 AY22/23", "2"): dict(
        prompt="Determine the reaction order from the data in this question by drawing the appropriate linear plot.",
        answer="A plot of $\\ln\\conc{A}$ against $t$ is linear, so the reaction is first order; the slope gives $-k$.",
        rubric=["Test linear plots; $\\ln\\conc{A}$ vs $t$ is linear", "Conclude first order, slope $= -k$"],
    ),
    ("CA2 AY22/23", "3"): dict(
        prompt="For the constant-volume gas reaction in this question (cyclobutane type), use pressure stoichiometry $p_{tot} = p_0 + 2w$ to find the rate constant.",
        answer="Relate total pressure to extent via $p_{tot} = p_0 + 2w$, recover the reactant partial pressure, then apply the first-order law to get $k = 1.31\\times 10^{-3}\\un{s^{-1}}$.",
        rubric=["$p_{tot} = p_0 + 2w$ from the stoichiometry", "Recover reactant partial pressure", "$k = 1.31\\times 10^{-3}\\un{s^{-1}}$"],
    ),
    ("CA2 AY22/23", "4"): dict(
        prompt="Derive the rate law for the radical chain in this question using the steady-state approximation (Ch2 Examples 4-5 pattern).",
        answer="Apply the steady state to each radical, add the equations so propagation cancels (initiation = termination), solve for the carrier concentration and substitute into the product-forming step.",
        rubric=["Steady state on each radical", "Add equations: initiation = termination", "Substitute to the rate law"],
    ),
    ("CA2 AY22/23", "5"): dict(
        prompt="Derive the initial-rate expression $V_0$ for the enzyme scheme in this question (enzyme with inhibitor in equilibrium), matching the target $V_0$ given.",
        answer="Apply the steady state (or rapid-equilibrium) treatment to the enzyme-substrate and enzyme-inhibitor complexes, giving $V_0 = V_{max}\\conc{S}/(K_M(1 + \\conc{I}/K_I) + \\conc{S})$ (competitive form), matching the target.",
        rubric=["Steady state / equilibrium on ES and EI", "Mass balance on total enzyme", "$V_0$ matches the given target expression"],
    ),
    # ---- CA2 AY23/24 -----------------------------------------------------
    ("CA2 AY23/24", "1"): dict(
        prompt="For the second-order reaction in this question, find the rate constant and the half-life.",
        answer="$1/\\conc{A} = 1/\\conc{A}_0 + kt$ gives $k = 1.33\\times 10^{-3}\\un{M^{-1}\\,s^{-1}}$ and $t_{1/2} = 1/(k\\conc{A}_0) \\approx 760\\un{s}$ (the marker accepts both 760 s and 762 s).",
        rubric=["Second-order law $1/\\conc{A} = 1/\\conc{A}_0 + kt$", "$k = 1.33\\times 10^{-3}\\un{M^{-1}\\,s^{-1}}$", "$t_{1/2} \\approx 760\\un{s}$"],
    ),
    ("CA2 AY23/24", "2"): dict(
        prompt="Determine the order and rate constant from the data in this question (check the rate constant at several times for consistency).",
        answer="A constant first-order $k$ across the data shows the reaction is first order. NOTE: at $t = 60\\un{s}$ the correct $k = 1.17\\times 10^{-2}\\un{s^{-1}}$, not the $1.16\\times 10^{-2}$ printed in the solution.",
        rubric=["Check $k$ at several times; it is constant for first order", "$k$ at $60\\un{s}$ is $1.17\\times 10^{-2}\\un{s^{-1}}$ (solution's $1.16\\times 10^{-2}$ is off)"],
    ),
    ("CA2 AY23/24", "3"): dict(
        prompt="For the consecutive reaction $\\mathrm{A}\\to\\mathrm{B}\\to\\mathrm{C}$ in this question (expression for $\\conc{B}(t)$ given), find the time at which $\\conc{B}$ is maximum.",
        answer="Differentiate $\\conc{B}(t)$ and set it to zero: $t_{max} = \\ln(k_1/k_2)/(k_1 - k_2)$.",
        rubric=["Set $\\dd\\conc{B}/\\dd t = 0$", "$t_{max} = \\ln(k_1/k_2)/(k_1 - k_2)$"],
    ),
    ("CA2 AY23/24", "4i-iv"): dict(
        prompt="Derive the rate law for the radical chain in this question ($\\mathrm{H_2} + \\mathrm{Cl_2}$ with the same inhibition step as the lecture $\\mathrm{H_2}+\\mathrm{Br_2}$ example).",
        answer="Steady state on H and Cl radicals; add the equations so propagation cancels, giving the carrier concentration from initiation = termination, then simplify $\\dd\\conc{HCl}/\\dd t$ to the inhibited form $k\\conc{H_2}\\conc{Cl_2}^{1/2}/(1 + m\\conc{HCl}/\\conc{Cl_2})$.",
        rubric=["Steady state on both radical carriers", "Add equations: initiation = termination", "Inhibited rate law with the retardation denominator"],
    ),
    ("CA2 AY23/24", "4v"): dict(
        prompt="Give the limiting order in Cl$_2$ when the third body M is Cl$_2$ itself.",
        answer="With M $= \\mathrm{Cl_2}$ the rate law reduces to first order in Cl$_2$.",
        rubric=["Set M $= \\mathrm{Cl_2}$ in the limiting case", "First order in Cl$_2$"],
    ),
    ("CA2 AY23/24", "5"): dict(
        prompt="Derive the Michaelis-Menten rate law for the enzyme scheme in this question, with $K_M$ and $V_{max}$ as defined.",
        answer="Steady state on ES plus the enzyme mass balance gives $v = V_{max}\\conc{S}/(K_M + \\conc{S})$, with $K_M = (k_{-1}+k_2)/k_1$ and $V_{max} = k_2\\conc{E}_0$.",
        rubric=["Steady state on ES", "Enzyme mass balance $\\conc{E}_0 = \\conc{E} + \\conc{ES}$", "$v = V_{max}\\conc{S}/(K_M + \\conc{S})$"],
    ),
}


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
def build_items(audit_rows, held_out, content=CONTENT):
    """Turn non-held-out audit rows into self items. ABORTS on a held-out identity."""
    items = []
    seen_ids = set()
    for r in audit_rows:
        paper, q = r["paper"].strip(), r["q"].strip()
        ident = audit_identity(paper)
        # Mechanical held-out guard: refuse to emit any held-out paper.
        if ident in held_out:
            raise HeldOutError(
                f"refusing to emit a held-out paper: {paper} Q{q} maps to {ident}. "
                "Held-out papers must never become items."
            )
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
        iid = item_id(paper, q)
        if iid in seen_ids:
            raise ValueError(f"duplicate item id {iid}")
        seen_ids.add(iid)
        items.append({
            "id": iid,
            "chunk": f"{MODULE}/{SKILL_TO_CHUNK[skill]}",
            "type": "self",
            "marks": marks,
            "prompt": c["prompt"],
            "answer": c["answer"],
            "rubric": list(c["rubric"]),
            "author": author_of(paper),
            "source": source_of(paper, q),
        })
    return items


def build_pack(audit_path=AUDIT, manifest_path=MANIFEST):
    held_out = load_held_out(manifest_path)
    with open(audit_path, newline="") as fh:
        audit_rows = list(csv.DictReader(fh))
    items = build_items(audit_rows, held_out)
    pack = {
        "format": "y2s2-content/1",
        "name": "CM2041 past-paper pack (private)",
        "note": (
            "PRIVATE. Real past-paper question parts from non-held-out CM2041 papers "
            "(CA1 AY22/23 & AY23/24; CA2 AY21/22, AY22/23, AY23/24; final AY22/23 & AY23/24), "
            "paraphrased from modules/CM2041/audit.csv (coded scheme, marks, taught_at and the "
            "independently computed/corrected answers). Held-out papers are excluded in code. "
            "Load on the Files page; this stays in your browser and is never published."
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
