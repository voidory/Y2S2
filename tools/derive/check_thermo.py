"""Symbolic checks for the CM2041 thermodynamics derivations in the lecture maps (sympy).

Same contract as check_kinetics.py: each function re-derives one result and returns (claim, ok) pairs; build_map.py
runs the check a derive node names in `verify` and fails the build on any claim that does not hold. Worked-example
numbers the map quotes are recomputed here too, so a slide's arithmetic is never only trusted.
"""
import sympy as sp


def _eq(a, b):
    return sp.simplify(sp.together(a - b)) == 0


def _close(a, b, tol):
    return abs(float(a) - float(b)) <= tol


# ---------------------------------------------------------------- Lecture I: gases and the maths of state functions
def vdw_virial():
    R, T, a, b, V = sp.symbols('R T a b V_m', positive=True)
    p = R * T / (V - b) - a / V**2
    Z = sp.simplify(p * V / (R * T))
    x = sp.Symbol('x', positive=True)                                  # x = 1/V_m
    ser = sp.series(Z.subs(V, 1 / x), x, 0, 3).removeO()
    B, C = sp.expand(ser).coeff(x, 1), sp.expand(ser).coeff(x, 2)
    TB = sp.solve(sp.Eq(B, 0), T)[0]
    return [
        ('Z = 1/(1 - b/Vm) - a/(R T Vm)', _eq(Z, 1 / (1 - b / V) - a / (R * T * V))),
        ('B = b - a/RT', _eq(B, b - a / (R * T))),
        ('C = b^2', _eq(C, b**2)),
        ('B(T_B) = 0 gives T_B = a/(bR)', _eq(TB, a / (b * R))),
        ('above T_B, B > 0 (repulsion wins); below, B < 0', float(B.subs({R: 1, a: 1, b: 1, T: 2})) > 0 and float(B.subs({R: 1, a: 1, b: 1, T: 0.5})) < 0),
        ('Example 1 (SO2, 5.00 atm, 10.0 L): ideal T = 609 K', _close(5.00 * 10.0 / 0.08205, 609.4, 0.1)),
        ('Example 1: vdW T = 614 K (the slide prints 613)', _close((5.00 + 6.714 / 10.0**2) * (10.0 - 0.05636) / 0.08205, 614.1, 0.1)),
        ('Example 2: T_B(He) = 18.0 K, T_B(CH4) = 642 K', _close(0.03508 / (0.08205 * 0.0237), 18.04, 0.01) and _close(2.253 / (0.08205 * 0.0428), 641.6, 0.1)),
    ]


def vdw_partials():
    R, T, a, b, V = sp.symbols('R T a b V_m', positive=True)
    p = R * T / (V - b) - a / V**2
    return [
        ('ideal: (dp/dT)_V = R/Vm, (dp/dVm)_T = -RT/Vm^2', _eq(sp.diff(R * T / V, T), R / V) and _eq(sp.diff(R * T / V, V), -R * T / V**2)),
        ('vdW: (dp/dT)_Vm = R/(Vm - b)', _eq(sp.diff(p, T), R / (V - b))),
        ('vdW: (dp/dVm)_T = -RT/(Vm - b)^2 + 2a/Vm^3', _eq(sp.diff(p, V), -R * T / (V - b)**2 + 2 * a / V**3)),
        ('reciprocal (Example 7): (dT/dp)_Vm = Vm/R = 1/(dp/dT)_Vm for the ideal gas', _eq(sp.diff(sp.Symbol('p') * V / R, sp.Symbol('p')), 1 / sp.diff(R * T / V, T))),
        ('Example 5: f = -ln x - 1 + x has f\' = 0 and f\'\' > 0 at x = 1', _eq(sp.diff(-sp.log(sp.Symbol('x')) - 1 + sp.Symbol('x'), sp.Symbol('x')).subs(sp.Symbol('x'), 1), 0) and sp.diff(-sp.log(sp.Symbol('x')), sp.Symbol('x'), 2).subs(sp.Symbol('x'), 1) > 0),
    ]


def alpha_kappa():
    n, R, T, p, V, a, b = sp.symbols('n R T p V a b', positive=True)
    Vid = n * R * T / p
    alpha = sp.diff(Vid, T) / Vid
    kappa = -sp.diff(Vid, p) / Vid
    # cyclic rule on the van der Waals gas, written as p(T, V)
    pv = n * R * T / (V - n * b) - a * n**2 / V**2
    dpdT = sp.diff(pv, T); dpdV = sp.diff(pv, V)
    dVdT_p = -dpdT / dpdV                                              # implicit: (dV/dT)_p
    dTdV_p = 1 / dVdT_p
    dVdp_T = 1 / dpdV
    return [
        ('ideal: alpha = (1/V)(dV/dT)_p = 1/T', _eq(alpha, 1 / T)),
        ('ideal: kappa_T = -(1/V)(dV/dp)_T = 1/p', _eq(kappa, 1 / p)),
        ('ideal: kappa_T = (T/p) alpha (Tutorial I Q5)', _eq(kappa, T / p * alpha)),
        ('cyclic rule holds for a vdW gas: (dp/dT)_V (dV/dp)_T (dT/dV)_p = -1', _eq(dpdT * dVdp_T * dTdV_p, -1)),
        ('Example 8: ∫ (R/Vm) dT from T1 to T2 = (R/Vm)(T2 - T1)', _eq(sp.integrate(R / V, (T, sp.Symbol('T1'), sp.Symbol('T2'))), R / V * (sp.Symbol('T2') - sp.Symbol('T1')))),
    ]


# ---------------------------------------------------------------- Lecture II: the first law
def isothermal_work():
    n, R, T, V, Vi, Vf = sp.symbols('n R T V V_i V_f', positive=True)
    w = -sp.integrate(n * R * T / V, (V, Vi, Vf))
    return [
        ('reversible: w = -∫(nRT/V)dV = -nRT ln(Vf/Vi)', _eq(sp.expand_log(w, force=True), -n * R * T * (sp.log(Vf) - sp.log(Vi)))),
        ('expansion (Vf > Vi) gives w < 0', float(w.subs({n: 1, R: 8.314, T: 300, Vi: 1, Vf: 2})) < 0),
        ('compression (Vf < Vi) gives w > 0', float(w.subs({n: 1, R: 8.314, T: 300, Vi: 2, Vf: 1})) > 0),
        ('Example 2: -1.75 atm x 3.50 L = -621 J', _close(-1.75 * 3.50 * 101.325, -621, 1)),
        ('Example 2: pf = 8.00 x 2.00/5.50 = 2.91 atm', _close(8.00 * 2.00 / 5.50, 2.91, 0.005)),
        ('Example 5: dU = 1000 - 1.50 x 2.00 x 101.32 = 696 J', _close(1000 - 1.50 * 2.00 * 101.32, 696, 0.5)),
    ]


def dh_qp():
    U, p, V, dU, dp, dV, dq = sp.symbols('U p V dU dp dV dq')
    H = U + p * V
    dH = sp.expand((U + dU + (p + dp) * (V + dV)) - H)          # slide 59, before dropping dp dV
    dH1 = dH - dp * dV                                           # drop the second-order term
    first = dq - p * dV                                          # dU = dq + dw, dw = -p dV
    return [
        ('d(U + pV) = dU + p dV + V dp + dp dV', _eq(dH, dU + p * dV + V * dp + dp * dV)),
        ('constant p and the first law: dH = dq', _eq(dH1.subs({dp: 0, dU: first}), dq)),
    ]


def mayer():
    T, n, R = sp.symbols('T n R', positive=True)
    U = sp.Function('U')(T)                                       # ideal gas: U depends on T only
    H = U + n * R * T                                             # H = U + pV, pV = nRT
    return [
        ('Cp - Cv = dH/dT - dU/dT = nR', _eq(sp.diff(H, T) - sp.diff(U, T), n * R)),
        ('monatomic: Cv,m = 3R/2 gives Cp,m = 5R/2, gamma = 5/3', _eq((sp.Rational(3, 2) + 1) / sp.Rational(3, 2), sp.Rational(5, 3))),
        ('linear: gamma = 7/5; non-linear: gamma = 4/3', _eq((sp.Rational(5, 2) + 1) / sp.Rational(5, 2), sp.Rational(7, 5)) and _eq(4 / sp.Integer(3), sp.Rational(4, 3))),
    ]


def adiabat():
    n, R, Cv, Ti, Vi, V = sp.symbols('n R C_V T_i V_i V', positive=True)
    T = sp.Function('T')
    sol = sp.dsolve(sp.Eq(Cv * T(V).diff(V), -n * R * T(V) / V), ics={T(Vi): Ti}).rhs   # Cv dT = -p dV, p = nRT/V
    p = n * R * sol / V
    gamma = (Cv + n * R) / Cv
    c = Cv / (n * R)
    return [
        ('Cv dT = -(nRT/V) dV gives T = Ti (Vi/V)^(nR/Cv)', _eq(sp.powsimp(sol / (Ti * (Vi / V) ** (n * R / Cv)), force=True), 1)),
        ('V T^c is constant (c = Cv,m/R)', _eq(sp.simplify(sp.diff(V * sol ** c, V)), 0)),
        ('p V^gamma is constant (gamma = Cp/Cv = 1 + nR/Cv)', _eq(sp.simplify(sp.diff(p * V ** gamma, V)), 0)),
        ('the adiabat is steeper than the isotherm: dlnp/dlnV = -gamma', _eq(sp.simplify(sp.diff(sp.log(p), V) * V), -gamma)),
    ]


def adiabat_pT():
    R, Cv, Ti, pi, pf = sp.symbols('R C_Vm T_i p_i p_f', positive=True)
    Cp = Cv + R
    Tf = Ti * (pf / pi) ** (R / Cp)                               # the result to check
    Vi, Vf = R * Ti / pi, R * Tf / pf                             # one mole, ideal gas
    return [
        ('Tf = Ti (pf/pi)^(R/Cp,m) satisfies Tf/Ti = (Vi/Vf)^(R/Cv,m)', _eq(sp.expand_log(sp.log(Tf / Ti) - (R / Cv) * sp.log(Vi / Vf), force=True), 0)),
        ('Example 15: 288 K x (0.602/0.802)^(8.314/28.86) = 265 K', _close(288 * (0.602 / 0.802) ** (8.314 / 28.86), 265.2, 0.1)),
    ]


def kirchhoff():
    T, T1, T2 = sp.symbols('T T1 T2', positive=True)
    a, b = sp.symbols('a b')
    Cp_P, Cp_R = a + b * T, sp.Symbol('c') + sp.Symbol('d') * T
    HP1, HR1 = sp.symbols('H_P1 H_R1')
    HP2 = HP1 + sp.integrate(Cp_P, (T, T1, T2))                   # Eq 2.35 for each side
    HR2 = HR1 + sp.integrate(Cp_R, (T, T1, T2))
    lhs = HP2 - HR2
    rhs = (HP1 - HR1) + sp.integrate(Cp_P - Cp_R, (T, T1, T2))
    dCp = 37.11 + 28.89 - 33.58 - 29.12
    dH298 = -393.5 + 0.0 - (-110.5 - 241.8)
    return [
        ('subtracting Eq 2.35 for reactants from products gives Kirchhoff', _eq(lhs, rhs)),
        ('Example 11: ΔrCp = 3.30 J/(mol K)', _close(dCp, 3.30, 0.005)),
        ('Example 11: ΔrH(298) = -41.2 kJ/mol', _close(dH298, -41.2, 0.05)),
        ('Example 11: ΔrH(500) = -41.2 + 3.30 x 202/1000 = -40.5 kJ/mol', _close(dH298 + dCp * 202 / 1000, -40.5, 0.05)),
    ]


def heat_capacity_examples():
    T = sp.Symbol('T', positive=True)
    dU6b = sp.integrate(21.6 + 4.18e-3 * T - 1.67e5 / T**2, (T, 253, 310))
    dH9 = sp.integrate(20.17 + 0.366 * T, (T, 298, 473))
    return [
        ('Example 6a: 20.78 x 57.0 = 1184 J', _close(20.78 * 57.0, 1184, 1)),
        ('Example 6b: ∫ Cv dT from 253 to 310 K = 1177 J', _close(dU6b, 1176.9, 0.2)),
        ('Example 9: ΔH = ∫(20.17 + 0.366T)dT from 298 to 473 K = 28.2 kJ (the slide prints 28.3)', _close(dH9 / 1000, 28.2, 0.05)),
        ('Example 9: w = -nRΔT = -1.45 kJ, ΔU = 26.8 kJ', _close(-8.314 * 175 / 1000, -1.45, 0.01) and _close(dH9 / 1000 - 8.314 * 175 / 1000, 26.8, 0.05)),
    ]


CHECKS = {f.__name__: f for f in (vdw_virial, vdw_partials, alpha_kappa, isothermal_work, dh_qp, mayer, adiabat, adiabat_pT, kirchhoff, heat_capacity_examples)}

if __name__ == '__main__':
    bad = 0
    for name, f in CHECKS.items():
        for claim, ok in f():
            print(f"{'ok ' if ok else 'BAD'} {name}: {claim}"); bad += not ok
    raise SystemExit(1 if bad else 0)
