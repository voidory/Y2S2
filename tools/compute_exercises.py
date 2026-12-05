"""Compute answers to the CM2041 thermodynamics tutorial and exercise sheets, independently of the given solutions.

CA1 has reused first-law exercises word for word (2.10(a) in AY22/23, 2.15(a) in AY23/24), so every
exercise on these sheets is worth an answer that has been computed, not copied. Questions are
referred to by sheet and number only; the sheets themselves are on the Sources branch.

Writes modules/CM2041/exercises.csv and modules/CM2041/exercises.md.
Usage: python3 tools/compute_exercises.py
"""
import csv, math, pathlib

R, ATM, TORR, NA = 8.314, 101325.0, 133.322, 6.02214076e23
LATM = 0.082057  # L atm K-1 mol-1
ROOT = pathlib.Path(__file__).resolve().parent.parent
rows = []


def add(sheet, ex, chunk, asks, answer, check="no solution given", notes=""):
    rows.append(dict(sheet=sheet, exercise=ex, chunk=chunk, asks=asks, answer=answer, solution_check=check, notes=notes))


def f(x, sf=3):
    """Format to sf significant figures (round half up), with a typographic minus sign."""
    from decimal import Decimal, ROUND_HALF_UP
    if x == 0:
        return "0"
    d = sf - int(math.floor(math.log10(abs(x)))) - 1
    v = float(Decimal(repr(x)).quantize(Decimal(1).scaleb(-d), rounding=ROUND_HALF_UP))
    out = f"{v:.{max(d, 0)}f}" if 1e-3 <= abs(v) < 1e5 else f"{v:.{sf - 1}e}"
    return out.replace("-", "−")


S1 = "1st-Law exercise sheet (Atkins 9e, modified)"
# 2.1(a) lifting work
add(S1, "2.1(a)", "T1", "work to climb 4.0 m, Earth and Moon",
    f"Earth {f(65 * 9.81 * 4.0 / 1000, 2)} kJ; Moon {f(65 * 1.60 * 4.0, 2)} J (magnitudes)", "matches (2.6 kJ, 420 J)")
# 2.2(a) piston
add(S1, "2.2(a)", "T1", "w for a piston pushed 10 cm against 1.0 atm",
    f"w = {f(-ATM * 100e-4 * 0.10)} J", "matches (−1.0 × 10² J)")
# 2.3(a) isothermal expansion of 1.00 mol Ar at 0 °C, 22.4 → 44.8 dm3
T = 273.15
w_rev = -1.00 * R * T * math.log(44.8 / 22.4)
pf = 1.00 * R * T / 44.8e-3
w_irr = -pf * (44.8e-3 - 22.4e-3)
add(S1, "2.3(a)", "T1", "q, w, ΔU, ΔH: reversible / against p_final / free",
    f"(a) w = {f(w_rev / 1000)} kJ, q = +{f(-w_rev / 1000)} kJ; (b) w = {f(w_irr / 1000)} kJ, q = +{f(-w_irr / 1000)} kJ; (c) w = q = 0; ΔU = ΔH = 0 in all three",
    "matches (−1.57, −1.13 kJ)")
# 2.4(a) constant-volume heating, monatomic
add(S1, "2.4(a)", "T1", "final p, ΔU, q, w for constant-V heating 300 → 400 K",
    f"p = {f(400 / 300 * 1.00)} atm; ΔU = q = +{f(1.5 * R * 100 / 1000)} kJ; w = 0", "matches")
# 2.5(a) methane expansion
n_ch4 = 4.50 / (12.011 + 4 * 1.0079)
w_a = -200 * TORR * 3.3e-3
w_b = -n_ch4 * R * 310 * math.log((12.7 + 3.3) / 12.7)
add(S1, "2.5(a)", "T1", "w against 200 Torr, and reversibly, ΔV = 3.3 dm3",
    f"(a) {f(w_a, 2)} J; (b) {f(w_b)} J", "matches (−88 J, −167 J)")
# 2.6(a) condensation of steam
w = 1.00 * R * 373.15
add(S1, "2.6(a)", "T1", "w, q, ΔU, ΔH for condensing 1 mol steam at 100 °C",
    f"q = ΔH = −40.66 kJ; w = +{f(w / 1000)} kJ; ΔU = {f((-40656 + w) / 1000, 4)} kJ", "matches (−37.55 kJ)")
# 2.9(a) argon reversible adiabatic
c = (20.786 - R) / R
add(S1, "2.9(a)", "T1", "final T, reversible adiabatic 1.0 → 3.0 dm3 from 273.15 K",
    f"T = {f(273.15 * (1 / 3.0) ** (1 / c))} K", "matches (131 K)")
# 2.10(a) CO2 reversible adiabatic: reused in CA1 AY22/23
n = 2.45 / 44.01
cv = 37.11 - R
T2 = 300.15 * (0.500 / 3.00) ** (R / cv)
add(S1, "2.10(a)", "T1", "w, reversible adiabatic 500 cm3 → 3.00 dm3 from 27.0 °C",
    f"T2 = {f(T2)} K; w = {f(n * cv * (T2 - 300.15))} J", "matches (−194 J)", "Reused word for word in CA1 AY22/23 (30 marks).")
# 2.11(a) final pressure with gamma = 1.4
add(S1, "2.11(a)", "T1", "final p, reversible adiabatic doubling of V from 57.4 kPa (γ = 1.4)",
    f"p = {f(57.4 * 0.5 ** 1.4, 2)} kPa ({f(57.4 * 0.5 ** 1.4)} kPa)", "matches (22 kPa)")
# 2.12(a) heat capacities of Ar
cp = 229 / (3.0 * 2.55)
add(S1, "2.12(a)", "T1", "Cp,m and Cv,m from heat supplied and ΔT",
    f"Cp,m = {f(cp)} J K−1 mol−1; Cv,m = {f(cp - R)} J K−1 mol−1", "matches to 2 sf (30, 22)",
    "The solution rounds Cv,m to 22; to 3 sf it is 21.6.")
# 2.13(a) constant-pressure heating of O2
q = 3.0 * 29.4 * 25
wq = -3.0 * R * 25
add(S1, "2.13(a)", "T1", "q, w, ΔU, ΔH for heating O2 at constant p",
    f"q = ΔH = +{f(q / 1000, 2)} kJ; w = {f(wq / 1000, 2)} kJ; ΔU = +{f((q + wq) / 1000, 2)} kJ", "matches (w not written in the solution)")
# 2.14(a) irreversible adiabatic expansion of O2
pex = 600 * TORR
w = -pex * 40e-3
cv = 29.355 - R
dT = w / (4.0 * cv)
T2 = 270 + dT
add(S1, "2.14(a)", "T1", "q, w, ΔT, ΔU, ΔH, final p: adiabatic against 600 Torr, V × 3",
    f"q = 0; w = ΔU = {f(w / 1000)} kJ; ΔT = {f(dT)} K; ΔH = {f(4.0 * 29.355 * dT / 1000)} kJ; final p = {f(4.0 * R * T2 / 60e-3 / 1000)} kPa",
    "matches, but the solution never computes the final pressure", "Final pressure = nRT2/V2 with T2 = 232 K; it is not 600 Torr, because the expansion is irreversible.")
# 2.15(a) reversible adiabatic to 2.50 atm: reused in CA1 AY23/24
Cv = 20.8
Cp = Cv + R
T2 = 310 * (2.50 / 3.25) ** (R / Cp)
V2 = R * T2 / (2.50 * ATM)
add(S1, "2.15(a)", "T1", "final V, T and w; reversible adiabatic 3.25 → 2.50 atm",
    f"V = {f(V2 * 1000)} dm3; T = {f(T2)} K; w = {f(Cv * (T2 - 310))} J",
    "V and T match (9.44 dm3, 288 K); the solution never computes w", "Reused word for word in CA1 AY23/24 (30 marks).")
# 2.18(a) combustion of ethylbenzene
add(S1, "2.18(a)", "T4 (thermochemistry)", "ΔcH of ethylbenzene from ΔfH values",
    f"{f(8 * -393.51 + 5 * -285.83 + 12.5, 5)} kJ mol−1", "final value matches", "Typo in the solution's working: −395.51 for −393.51; its final number is right.")
# 2.19(a) cyclopropane
dfh = 2091 + 3 * -393.51 + 3 * -285.83
add(S1, "2.19(a)", "T4 (thermochemistry)", "ΔfH of cyclopropane; ΔH of isomerisation to propene",
    f"ΔfH = +{f(dfh)} kJ mol−1; ΔisomH = {f(20.42 - dfh)} kJ mol−1", "matches (53, −33)")
# 2.22(a) H3NSO2
add(S1, "2.22(a)", "T4 (thermochemistry)", "ΔfH of H3NSO2 from its decomposition enthalpy",
    f"{f(-46.11 - 296.83 - 40, 3)} kJ mol−1", "matches")
# 2.23(a) Hess cycle
add(S1, "2.23(a)", "T4 (thermochemistry)", "ΔrH of 4HCl + O2 → 2Cl2 + 2H2O; ΔfH of HCl and H2O(g)",
    f"ΔrH = {f(2 * 184.62 - 483.64, 5)} kJ mol−1; ΔfH(HCl) = {f(-184.62 / 2, 4)}; ΔfH(H2O,g) = {f(-483.64 / 2, 5)} kJ mol−1",
    "matches (the solution also gives ΔrU = −111.92)")

S2 = "2nd-Law exercise sheet (Atkins 9e, modified)"
add(S2, "3.1(a)", "T2", "ΔS of an iron block receiving 25 kJ reversibly at 0 °C and 100 °C",
    f"{f(25000 / 273.15)} J K−1; {f(25000 / 373.15)} J K−1")
cvm = 20.786 - R
add(S2, "3.2(a)", "T2", "Sm of Ne at 500 K at constant volume",
    f"{f(146.22 + cvm * math.log(500 / 298), 5)} J K−1 mol−1", notes="Uses Cv,m = Cp,m − R, because the sample is at constant volume.")
ds = 3.00 * 2.5 * R * math.log(398.15 / 298.15) - 3.00 * R * math.log(5.00)
add(S2, "3.3(a)", "T2", "ΔS for 25 °C, 1 atm → 125 °C, 5 atm; is a negative value forbidden?",
    f"ΔS = {f(ds)} J K−1; negative, but that does not forbid it: spontaneity needs ΔS_total, so the surroundings count too.")
add(S2, "3.4(a)", "T1/T2", "q, w, ΔU, ΔH, ΔS; reversible adiabatic compression 200 → 250 K",
    f"q = 0; w = ΔU = +{f(3.00 * 27.5 * 50 / 1000)} kJ; ΔH = +{f(3.00 * (27.5 + R) * 50 / 1000)} kJ; ΔS = 0")
V1 = 2.0 * R * 298.15 / (10 * ATM)
dV = 10.0e-4 * 0.20
w = -1.0 * ATM * dV
dT = w / (2.0 * 28.8)
dS = 2.0 * 28.8 * math.log((298.15 + dT) / 298.15) + 2.0 * R * math.log((V1 + dV) / V1)
add(S2, "3.6(a)", "T1/T2", "q, w, ΔU, ΔT, ΔS: adiabatic expansion against 1.0 atm, piston 20 cm",
    f"q = 0; w = ΔU = {f(w)} J; ΔT = {f(dT)} K; ΔS = +{f(dS, 2)} J K−1",
    notes="ΔS from a reversible path between the same states: nCv ln(T2/T1) + nR ln(V2/V1).")
s_a = 2 * 159.8 - (2 * 250.3 + 205.138)
s_b = (2 * 107.1 + 223.07) - (2 * 96.2 + 152.23)
s_c = 146.0 - (76.02 + 223.07)
add(S2, "3.8(a)", "Gibbs (not in audited papers)", "ΔrS° of three reactions",
    f"(a) {f(s_a, 5)}; (b) +{f(s_b, 4)}; (c) {f(s_c, 5)} J K−1 mol−1")
h_a = 2 * -484.5 - 2 * -166.19
h_b = 2 * -100.37 - 2 * -127.07
h_c = -224.3
add(S2, "3.9(a)", "Gibbs (not in audited papers)", "ΔrG° from ΔrH° and ΔrS°",
    f"(a) {f(h_a - 298.15 * s_a / 1000, 5)}; (b) +{f(h_b - 298.15 * s_b / 1000, 4)}; (c) {f(h_c - 298.15 * s_c / 1000, 5)} kJ mol−1")
add(S2, "3.10(a)", "Gibbs (not in audited papers)", "ΔrG° from ΔfG° values",
    f"(a) {f(2 * -389.9 - 2 * -128.86, 5)}; (b) +{f(2 * -96.90 - 2 * -109.79, 4)}; (c) {f(-178.6, 4)} kJ mol−1",
    notes="Agrees with 3.9(a) to within rounding, which is the point of the pair.")
nN2 = 14 / 28.014
add(S2, "3.13(a)", "T2", "ΔS sys, surr, total for doubling V: reversible isothermal, free, reversible adiabatic",
    f"(a) +{f(nN2 * R * math.log(2))}, −{f(nN2 * R * math.log(2))}, 0; (b) +{f(nN2 * R * math.log(2))}, 0, +{f(nN2 * R * math.log(2))}; (c) 0, 0, 0 (J K−1)")
add(S2, "3.15(a)", "T5", "Carnot efficiency of two steam engines",
    f"(a) {f(1 - 333.15 / 373.15)}; (b) {f(1 - 353.15 / 573.15)}")

T1s = "Tutorial I – Gases"
add(T1s, "Q1", "gas maths", "partial derivatives of the ideal gas law",
    "(a) −nRT/p²; (b) RT/p; (c) p/(nR); (d) V/(nR)")
add(T1s, "Q2", "T3", "partial derivatives of the vdW equation (use reciprocals)",
    "(∂p/∂Vm)T = −RT/(Vm−b)² + 2a/Vm³, so (a) is its reciprocal; (∂T/∂Vm)p = [p + a/Vm² − 2a(Vm−b)/Vm³]/R is (c), and (b) is its reciprocal; (d) (∂T/∂p)Vm = (Vm − b)/R")
nH2 = 100.0 / 36.46 / 2
add(T1s, "Q3", "gas law", "volume of H2 from 100.0 g HCl at 47.5 °C, 1.02 atm",
    f"{f(nH2 * LATM * 320.65 / 1.02)} L", "matches to rounding (35.3 L with M = 36.5)")
add(T1s, "Q4", "T3", "Boyle temperature of a vdW gas", "T_B = a/(bR) (expand 1/(1 − b/Vm); set B = b − a/RT = 0)", "matches")
add(T1s, "Q5", "gas maths", "show κ = (T/p)α for a perfect gas", "κ = 1/p and α = 1/T, so κ = (T/p)α")
add(T1s, "Q6", "gas maths", "(∂d/∂T)p for d = M/Vm", "−MR/(pVm²) (equivalently −M/(TVm))")
p_b = LATM * 273.15 / (22.41 - 0.0139) - 741.6 / (273.15 * 22.41 ** 2)
p_i = LATM * 273.15 / 22.41
add(T1s, "Q7", "T3", "Berthelot p for NH3 at Vm = 22.41 L, 273.15 K; difference from ideal",
    f"p = {f(p_b, 4)} atm; ideal {f(p_i, 4)} atm; difference {f(p_b - p_i, 2)} atm ({f(100 * (p_b - p_i) / p_i, 2)}%)", "matches (0.995 atm)")

T2s = "Tutorial II – 1st Law"
n = 0.033
add(T2s, "Q1", "T1", "w for 0.77 → 2.00 L at 35.0 °C: against 0.455 atm, and reversibly",
    f"(a) {f(-0.455 * ATM * 1.23e-3, 2)} J; (b) {f(-n * R * 308.15 * math.log(2.00 / 0.77), 2)} J")
n = 7.23 / 18.015
w = -0.985 * ATM * 6.00e-3
add(T2s, "Q2", "T1", "w, q, ΔU, ΔH: steam heated 35 K while expanding 2.00 → 8.00 L against 0.985 atm",
    f"Likely intended: w = {f(w)} J; q = ΔH = nCpΔT = +{f(n * 33.58 * 35)} J; ΔU = q + w = {f(n * 33.58 * 35 + w)} J",
    notes=f"The data are not self-consistent: the gas's own pressure is about 6 atm at the start, so the heat is not nCpΔT. For a perfect gas, ΔU = nCvΔT = +{f(n * (33.58 - R) * 35)} J and ΔH = +{f(n * 33.58 * 35)} J whatever the path; then q = ΔU − w = +{f(n * (33.58 - R) * 35 - w)} J. Ask which the tutor wants.")
add(T2s, "Q3", "T6", "dU and dH in terms of dp and dV",
    "dU = (∂U/∂p)V dp + (∂U/∂V)p dV; dH = (∂H/∂p)V dp + (∂H/∂V)p dV")
n_air = ATM * 0.480 / (R * 295.15)
add(T2s, "Q4", "T1", "ΔU of 480 L of air cooled 22 → 4 °C (Cv,m = 12.47)",
    f"n = {f(n_air)} mol; ΔU = {f(n_air * 12.47 * -18 / 1000)} kJ")
dV = 18.015 / 0.92 - 18.015 / 1.0
add(T2s, "Q5", "T1", "work done by 1 mol water freezing at 0 °C",
    f"ΔV = +{f(dV)} mL; w = {f(-1e5 * dV * 1e-6, 2)} J at 1 bar ({f(-ATM * dV * 1e-6, 2)} J at 1 atm): the system does a tiny amount of work")
nb = 1.20 / 122.12
wb = 0.5 * nb * R * 297.75
add(T2s, "Q6", "T1", "w, q, ΔU, ΔH for burning 1.20 g benzoic acid in air (31,723 J released)",
    f"q = ΔH = −31.72 kJ (constant pressure); Δn(gas) = −0.5 per mol, so w = +{f(wb)} J; ΔU = {f(-31723 + wb, 5)} J",
    notes="Assumes liquid water as product.")
add(T2s, "Q7", "T1/T3", "work for reversible isothermal expansion of a vdW gas",
    "w = −nRT ln[(V2 − nb)/(V1 − nb)] − an²(1/V2 − 1/V1). The b term means more work is done by the gas than for a perfect gas (repulsions); the a term means less (attractions hold the gas back).")
da = 2 * 25.90 - 26.99 - 3 * 29.07
db = 2 * 33.01e-3 - 5.91e-3 - 3 * 0.8366e-3
dc = 2 * -3.05e-6 - (-0.338e-6) - 3 * 2.012e-6
T1_, T2_ = 298.15, 723.15
integral = da * (T2_ - T1_) + db / 2 * (T2_ ** 2 - T1_ ** 2) + dc / 3 * (T2_ ** 3 - T1_ ** 3)
add(T2s, "Q8", "T4", "ΔrH at 450 °C for N2 + 3H2 → 2NH3 with T-dependent Cp",
    f"ΔrH(298) = −91.64 kJ mol−1; ∫ΔCp dT = {f(integral / 1000)} kJ mol−1; ΔrH(723 K) = {f(-91.64 + integral / 1000, 4)} kJ mol−1",
    notes=f"ΔCp = {f(da, 4)} + {f(db, 4)}T + ({f(dc, 4)})T² J K−1 mol−1.")

T3s = "Tutorial III – 2nd Law"
add(T3s, "Q1", "T2", "ΔS of CHCl3 heated 273 → 300 K with Cp,m = 91.47 + 0.075T",
    f"{f(91.47 * math.log(300 / 273) + 7.5e-2 * 27, 4)} J K−1")
T = 300.15
wrev = -R * T * math.log(3)
wirr = -R * T * (1 - 1 / 3)
dS = R * math.log(3)
add(T3s, "Q2", "T2", "q, w, ΔU, ΔH, ΔS, ΔS_sur, ΔS_tot: 3.00 → 1.00 atm at 27 °C, reversible and against 1.00 atm",
    f"(a) w = {f(wrev)} J, q = +{f(-wrev)} J, ΔS = +{f(dS)}, ΔS_sur = −{f(dS)}, ΔS_tot = 0; (b) w = {f(wirr)} J, q = +{f(-wirr)} J, ΔS = +{f(dS)}, ΔS_sur = {f(wirr / T)}, ΔS_tot = +{f(dS + wirr / T)} J K−1; ΔU = ΔH = 0 in both")
dH = (-110.53 - 241.82) - (-393.51)
dS = (197.67 + 188.83) - (213.74 + 130.68)
dCp = (29.14 + 33.58) - (37.11 + 28.82)
add(T3s, "Q3", "T4/T2", "ΔrH° and ΔrS° at 298 and 398 K for CO2 + H2 → CO + H2O(g)",
    f"298 K: ΔrH = +{f(dH, 4)} kJ mol−1, ΔrS = +{f(dS, 4)} J K−1 mol−1; 398 K: ΔrH = +{f(dH + dCp * 100 / 1000, 4)} kJ mol−1, ΔrS = +{f(dS + dCp * math.log(398 / 298), 4)} J K−1 mol−1")
add(T3s, "Q6", "Gibbs (not in audited papers)", "equilibrium partial pressures and ΔrG°, ΔrG; K = 4.00 at 120 °C",
    f"x/(1 − x) = 2, so p(AcOH) = p(EtOH) = 0.667 bar and p(ester) = p(water) = 0.333 bar; ΔrG° = {f(-R * 393.15 * math.log(4) / 1000)} kJ mol−1; ΔrG = 0 at equilibrium")
add(T3s, "Q4, Q5, Q7, Q8", "—", "derivations and two equilibrium items",
    "Not computed: the text layer lost the symbols and data these need (Q7 needs ΔrH° or another K; Q8's given value is garbled). Check the sheet.")


def main():
    out = ROOT / "modules" / "CM2041"
    with open(out / "exercises.csv", "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    lines = ["# CM2041 thermodynamics exercises: computed answers", "",
             "Generated by `tools/compute_exercises.py`. Every number is computed by the script, not copied from the given solutions;",
             "where a solution file exists (1st-Law exercise, Tutorial I), the `check` column compares with it.",
             "CA1 reused 2.10(a) and 2.15(a) word for word, so drill these sheets until each answer is quick and exact.", ""]
    sheet = None
    for r in rows:
        if r["sheet"] != sheet:
            sheet = r["sheet"]
            lines += ["", f"## {sheet}", "", "| exercise | chunk | asks | answer | check |", "|---|---|---|---|---|"]
        note = f" *{r['notes']}*" if r["notes"] else ""
        lines.append(f"| {r['exercise']} | {r['chunk']} | {r['asks']} | {r['answer']}{note} | {r['solution_check']} |")
    (out / "exercises.md").write_text("\n".join(lines) + "\n")
    print(f"{len(rows)} exercises written")
    for r in rows:
        print(f"{r['exercise']:8} {r['answer'][:150]}")


if __name__ == "__main__":
    main()
