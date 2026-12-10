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


# ---------------------------------------------------------------- Lecture III: the second and third laws
def carnot():
    n, R, Th, Tc, VA, VB, c = sp.symbols('n R T_h T_c V_A V_B c', positive=True)
    VC = VB * (Th / Tc)**c                                             # (3) V_B T_h^c = V_C T_c^c
    VD = VA * (Th / Tc)**c                                             # (4) V_A T_h^c = V_D T_c^c
    qh = n * R * Th * sp.log(VB / VA)
    qc = n * R * Tc * sp.log(VD / VC)
    eta = 1 + qc / qh
    ok_vd = _eq(VA / VB, VD / VC)
    ok_qc = _eq(sp.expand_log(qc, force=True), sp.expand_log(-n * R * Tc * sp.log(VB / VA), force=True))
    # irreversible first step (slide 20): q_h = p_B (V_B - V_A) < nRT_h ln(V_B/V_A) for V_B > V_A, so eta falls
    x = sp.Symbol('x', positive=True)                                  # x = V_B / V_A > 1
    gap = sp.log(x) - (1 - 1 / x)                                      # nRT_h ln x - p_B(V_B - V_A), divided by nRT_h
    return [
        ('adiabats (3), (4) give V_A/V_B = V_D/V_C', ok_vd),
        ('q_c = -nRT_c ln(V_B/V_A)', ok_qc),
        ('q_h/T_h + q_c/T_c = 0 (Eq 3.3)', _eq(sp.expand_log(qh / Th + qc / Tc, force=True), 0)),
        ('eta = 1 + q_c/q_h = 1 - T_c/T_h (Eq 3.2)', _eq(sp.expand_log(sp.simplify(eta), force=True), 1 - Tc / Th)),
        ('one-step first stroke absorbs less heat than the reversible one: ln x > 1 - 1/x for x > 1', sp.diff(gap, x).subs(x, 2) > 0 and gap.subs(x, 1) == 0 and _eq(sp.diff(gap, x), (x - 1) / x**2)),
        ('Example 1: eta = 1 - 200/500 = 0.6, w = 600 J', _close(1 - 200 / 500, 0.6, 1e-12) and _close(0.6 * 1000, 600, 1e-9)),
    ]


def entropy_cases():
    n, R, T, Vi, Vf, Cp, Ti, Tf, Th, Tc, dq = sp.symbols('n R T V_i V_f C_p T_i T_f T_h T_c dq', positive=True)
    V = sp.Symbol('V', positive=True)
    qrev = sp.integrate(n * R * T / V, (V, Vi, Vf))                    # q_rev = -w_rev on the isotherm
    dS_iso = qrev / T
    Tv = sp.Symbol('Tv', positive=True)
    dS_heat = sp.integrate(Cp / Tv, (Tv, Ti, Tf))
    x1 = sp.Symbol('x1', positive=True)
    mix = -R * (x1 * sp.log(x1) + (1 - x1) * sp.log(1 - x1))           # per mole of mixture, binary
    n1 = 0.550 * 10.0 / (0.08205 * 300.0); n2 = 0.550 * 3.50 / (0.08205 * 300.0); xN2 = n1 / (n1 + n2)
    import math
    S4 = -8.314 * (n1 * math.log(xN2) + n2 * math.log(1 - xN2))
    S3 = 8.314 * math.log(1.50 / 15.0) + 20.78 * math.log(100.0 / 298.0)
    return [
        ('isothermal: ΔS = q_rev/T = nR ln(V_f/V_i) (Eq 3.8)', _eq(sp.expand_log(dS_iso, force=True), sp.expand_log(n * R * sp.log(Vf / Vi), force=True))),
        ('heating at constant p: ΔS = C_p ln(T_f/T_i) (Eq 3.19)', _eq(sp.expand_log(dS_heat, force=True), sp.expand_log(Cp * sp.log(Tf / Ti), force=True))),
        ('heat dq from T_h to T_c: dS = dq(T_h - T_c)/(T_h T_c) > 0', _eq(-dq / Th + dq / Tc, dq * (Th - Tc) / (Th * Tc))),
        ('mixing entropy is positive for 0 < x < 1', float(mix.subs({R: 1, x1: 0.3})) > 0 and float(mix.subs({R: 1, x1: 0.5})) > float(mix.subs({R: 1, x1: 0.3}))),
        ('Example 2: R ln 2 = 5.76 J/K', _close(8.314 * math.log(2), 5.76, 0.005)),
        ('Example 3: ΔS1 = -19.1, ΔS2 = -22.7, total -41.8 J/K (the slide prints -41.7)', _close(8.314 * math.log(0.1), -19.1, 0.05) and _close(20.78 * math.log(100 / 298), -22.7, 0.05) and _close(S3, -41.8, 0.05)),
        ('Example 4: n = 0.223 and 0.0782 mol, x(N2) = 0.741 (the slide prints 0.714), x(N2O) = 0.259', _close(n1, 0.223, 0.0005) and _close(n2, 0.0782, 0.00005) and _close(xN2, 0.741, 0.0005)),
        ('Example 4: Δmix S = 1.43 J/K (1.435 unrounded)', _close(S4, 1.435, 0.001)),
        ('Example 5: ΔS° = (2×50 + 131) - (2×51 + 2×70) = -11 J/K', (2 * 50 + 131) - (2 * 51 + 2 * 70) == -11),
    ]


# ---------------------------------------------------------------- Lecture IV: Gibbs energy and equilibrium
def gibbs_cases():
    import math
    n, R, T, Vi, Vf, dH, T1, T2, K1 = sp.symbols('n R T V_i V_f Delta_rH T_1 T_2 K_1', positive=True)
    dA = 0 - T * n * R * sp.log(Vf / Vi)                               # ΔA = ΔU - TΔS with ΔU = 0
    wrev = -n * R * T * sp.log(Vf / Vi)
    # van't Hoff: d lnK/dT = ΔH/RT^2, ΔH constant, integrate T1 -> T2
    Tv = sp.Symbol('Tv', positive=True)
    lnK2_K1 = sp.integrate(dH / (R * Tv**2), (Tv, T1, T2))
    # G(ξ) for A ⇌ B (1 mol, ideal mixing): G/RT = ξ g + (1-ξ)ln(1-ξ) + ξ ln ξ; its slope is g + ln Q
    xi, g = sp.symbols('xi g', positive=True)
    mus, n0s, nus = sp.symbols('mu1:4'), sp.symbols('n1:4'), (-6, -1, 4)        # 6H2 + P4 -> 4PH3, μ held at fixed T, p
    G = xi * g + (1 - xi) * sp.log(1 - xi) + xi * sp.log(xi)
    slope = sp.diff(G, xi)
    xeq = sp.exp(-g) / (1 + sp.exp(-g))
    RT = 8.314e-3 * 298
    a3 = 2.60 + RT * math.log(3.0**2 / (2.0 * 2.0)); b3 = 2.60 + RT * math.log(1.0**2 / (2.0 * 2.0))
    nH2O = 1.00e5 * 10.0e-3 / (8.314 * 393.15)
    x4 = sp.nsolve(sp.Symbol('x')**2 / (1 - sp.Symbol('x'))**2 - 4, 0.6)
    dH5 = 8.314 * math.log(1.5e7 / 1.3e7) / (1 / 277 - 1 / 288)
    dS6 = 2 * 69.91 - (205.14 + 2 * 130.68)
    return [
        ('Example 1: ΔA = -TΔS = -nRT ln(V_f/V_i) = w_rev', _eq(dA, wrev)),
        ('Example 1: ΔA = 8.314 × 298 × ln(100.0/22.4) = 3.71 kJ', _close(8.314 * 298 * math.log(100.0 / 22.4), 3707, 1)),
        ('Example 2: ξ = 2.0 mol from H2, P4 and PH3; -0.25 mol the other way', all(_close(v, 2.0, 1e-9) for v in ((6.0 - 18.0) / -6, (0.0 - 2.0) / -1, (9.0 - 1.0) / 4)) and all(_close(v, -0.25, 1e-9) for v in ((19.5 - 18.0) / -6, (2.25 - 2.0) / -1, (0.0 - 1.0) / 4))),
        ('dG at constant T, p is Σ μ_i ν_i dξ, so ΔrG = Σ ν_i μ_i', _eq(sp.diff(sum(m * (n0 + nu * xi) for m, n0, nu in zip(mus, n0s, nus)), xi), sum(m * nu for m, nu in zip(mus, nus)))),
        ('G(ξ) slope = g + ln(ξ/(1-ξ)) = ΔrG°/RT + ln Q', _eq(sp.expand_log(slope, force=True), sp.expand_log(g + sp.log(xi / (1 - xi)), force=True))),
        ('the slope is zero at ξ/(1-ξ) = e^(-g) = K', _eq(slope.subs(xi, xeq), 0)),
        ('ΔrG = 0 and Q = K give ΔrG° = -RT ln K (Eq 4.11 from 4.10)', _eq(sp.solve(sp.Symbol('G0') + R * T * sp.log(K1), sp.Symbol('G0'))[0], -R * T * sp.log(K1))),
        ("van't Hoff integrated: ln(K2/K1) = (ΔH/R)(1/T1 - 1/T2) (Eq 4.13)", _eq(lnK2_K1, dH / R * (1 / T1 - 1 / T2))),
        ('Example 3a: Q = 2.25, ΔrG = 4.61 kJ/mol (the slide prints 4.60)', _close(a3, 4.61, 0.005)),
        ('Example 3b: Q = 0.25, ΔrG = -0.83 kJ/mol (the slide prints -0.8)', _close(b3, -0.83, 0.005)),
        ('Example 4a: ΔrG° = -RT ln 4 at 393.15 K = -4.53 kJ/mol', _close(-8.314 * 393.15 * math.log(4) / 1000, -4.53, 0.005)),
        ('Example 4b: x = 0.667 bar; n(H2O) 0.306 → 0.102 mol; ξ = 0.204 mol', _close(x4, 2 / 3, 1e-9) and _close(nH2O, 0.306, 0.0005) and _close(nH2O / 3, 0.102, 0.0005) and _close(nH2O * 2 / 3, 0.204, 0.0005)),
        ('Example 5: ΔrH = 8.6 kJ/mol', _close(dH5 / 1000, 8.6, 0.05)),
        ('Example 6: ΔrS° = -326.68 J/K (the slide writes -0.327 kJ/mol; the unit is kJ/K)', _close(dS6, -326.68, 0.005)),
        ('Example 6: ΔrG° = -571.66 + 298.15 × 0.32668 = -474.26 kJ, = 2 × (-237.13)', _close(-571.66 - 298.15 * dS6 / 1000, -474.26, 0.01) and _close(2 * -237.13, -474.26, 1e-9)),
    ]


CHECKS = {f.__name__: f for f in (vdw_virial, vdw_partials, alpha_kappa, isothermal_work, dh_qp, mayer, adiabat, adiabat_pT, kirchhoff, heat_capacity_examples, carnot, entropy_cases, gibbs_cases)}

if __name__ == '__main__':
    bad = 0
    for name, f in CHECKS.items():
        for claim, ok in f():
            print(f"{'ok ' if ok else 'BAD'} {name}: {claim}"); bad += not ok
    raise SystemExit(1 if bad else 0)
