"""Symbolic checks for the CM2041 kinetics derivations in the lecture maps (sympy).

Each function re-derives one result from its mechanism and returns a list of (claim, ok) pairs. build_map.py runs
the check named by a derive node's `verify` and fails the build if any claim does not hold, so a derivation's
displayed result is never only hand-checked (the programme rule: compute, don't trust).
"""
import sympy as sp

t = sp.symbols('t', positive=True)


def _eq(a, b):
    return sp.simplify(sp.together(a - b)) == 0


def consecutive():
    k1, k2, A0 = sp.symbols('k1 k2 A0', positive=True)
    A = sp.Function('A'); B = sp.Function('B')
    a = sp.dsolve(sp.Eq(A(t).diff(t), -k1 * A(t)), ics={A(0): A0}).rhs
    b = sp.dsolve(sp.Eq(B(t).diff(t), k1 * a - k2 * B(t)), ics={B(0): 0}).rhs
    b6 = k1 * A0 / (k2 - k1) * (sp.exp(-k1 * t) - sp.exp(-k2 * t))
    c7 = A0 * (1 + (k1 * sp.exp(-k2 * t) - k2 * sp.exp(-k1 * t)) / (k2 - k1))
    tmax = sp.log(k1 / k2) / (k1 - k2)
    return [
        ('[A] = [A]0 exp(-k1 t)', _eq(a, A0 * sp.exp(-k1 * t))),
        ('[B] is eq. (6)', _eq(b, b6)),
        ('[C] = [A]0 - [A] - [B] is eq. (7)', _eq(A0 - a - b6, c7)),
        ('d[B]/dt = 0 at t_max (k1, k2 = 3, 1 and 0.2, 5)', all(abs(float(sp.diff(b6, t).subs(t, tmax).subs({k1: x, k2: y, A0: 1}))) < 1e-12 for x, y in ((3, 1), (0.2, 5)))),
        ('t_max is unchanged when k1 and k2 swap', _eq(tmax, tmax.subs({k1: k2, k2: k1}, simultaneous=True))),
        ('k1 >> k2: [C] -> [A]0(1 - exp(-k2 t))', _eq(sp.limit(c7, k1, sp.oo), A0 * (1 - sp.exp(-k2 * t)))),
        ('k2 >> k1: [C] -> [A]0(1 - exp(-k1 t))', _eq(sp.limit(c7, k2, sp.oo), A0 * (1 - sp.exp(-k1 * t)))),
    ]


def ssa_simple():
    k1, km1, k2, A, B, C = sp.symbols('k1 km1 k2 A B C', positive=True)
    c = sp.solve(sp.Eq(k1 * A * B - km1 * C - k2 * C, 0), C)[0]
    rate = k2 * c
    return [
        ('[C] = k1[A][B]/(k-1 + k2)', _eq(c, k1 * A * B / (km1 + k2))),
        ('rate = k1 k2 [A][B]/(k-1 + k2)', _eq(rate, k1 * k2 * A * B / (km1 + k2))),
        ('k2 >> k-1: rate -> k1[A][B]', _eq(sp.limit(rate, k2, sp.oo), k1 * A * B)),
        ('k-1 >> k2: rate ~ (k1/k-1) k2 [A][B] (pre-equilibrium)', _eq(sp.limit(rate * km1, km1, sp.oo), k1 * k2 * A * B)),
    ]


def lindemann():
    k1, km1, k2, A, M, As = sp.symbols('k1 km1 k2 A M As', positive=True)
    a = sp.solve(sp.Eq(k1 * A * M - km1 * As * M - k2 * As, 0), As)[0]
    rate = k2 * a
    return [
        ('[A*] = k1[A][M]/(k-1[M] + k2)', _eq(a, k1 * A * M / (km1 * M + k2))),
        ('rate = k1 k2 [A][M]/(k-1[M] + k2)', _eq(rate, k1 * k2 * A * M / (km1 * M + k2))),
        ('high [M]: rate -> k1 k2 [A]/k-1 (first order)', _eq(sp.limit(rate, M, sp.oo), k1 * k2 * A / km1)),
        ('low [M]: rate ~ k1[A][M] (second order)', _eq(sp.limit(rate / M, M, 0), k1 * A)),
    ]


def linear_chain():
    k1, k2, k3, k4, Br2, RH, Br, R = sp.symbols('k1 k2 k3 k4 Br2 RH Br R', positive=True)
    eBr = 2 * k1 * Br2 - k2 * Br * RH + k3 * R * Br2 - 2 * k4 * Br**2
    eR = k2 * Br * RH - k3 * R * Br2
    sol = sp.solve([eBr, eR], [Br, R], dict=True)
    sol = [s for s in sol if s[Br].is_positive is not False][0]
    rate = k2 * sol[Br] * RH
    return [
        ('adding the two SSA equations leaves 2k1[Br2] = 2k4[Br]^2', _eq(sp.expand(eBr + eR), 2 * k1 * Br2 - 2 * k4 * Br**2)),
        ('[Br] = (k1/k4)^1/2 [Br2]^1/2', _eq(sol[Br], sp.sqrt(k1 / k4) * sp.sqrt(Br2))),
        ('rate = k2 (k1/k4)^1/2 [Br2]^1/2 [RH]', _eq(rate, k2 * sp.sqrt(k1 / k4) * sp.sqrt(Br2) * RH)),
    ]


def hbr():
    k1, k2, k3, k4, k5, H2, Br2, HBr, Br, H = sp.symbols('k1 k2 k3 k4 k5 H2 Br2 HBr Br H', positive=True)
    dHBr = k2 * Br * H2 + k3 * H * Br2 - k4 * HBr * H
    eH = k2 * Br * H2 - k3 * H * Br2 - k4 * HBr * H
    eBr = 2 * k1 * Br2 - k2 * Br * H2 + k3 * H * Br2 + k4 * HBr * H - 2 * k5 * Br**2
    sol = [s for s in sp.solve([eH, eBr], [H, Br], dict=True) if s[Br].is_positive is not False][0]
    rate = sp.Rational(1, 2) * dHBr.subs(sol)
    k = k2 * sp.sqrt(k1 / k5); m = k4 / k3
    target = k * H2 * sp.sqrt(Br2) / (1 + m * HBr / Br2)
    return [
        ('adding the SSA equations leaves 2k1[Br2] = 2k5[Br]^2', _eq(sp.expand(eH + eBr), 2 * k1 * Br2 - 2 * k5 * Br**2)),
        ('[Br] = (k1/k5)^1/2 [Br2]^1/2', _eq(sol[Br], sp.sqrt(k1 / k5) * sp.sqrt(Br2))),
        ('[H] = k2[Br][H2]/(k3[Br2] + k4[HBr])', _eq(sol[H], k2 * sol[Br] * H2 / (k3 * Br2 + k4 * HBr))),
        ('with the H SSA, d[HBr]/dt = 2k3[H][Br2]', _eq((dHBr - eH).subs(sol), 2 * k3 * sol[H] * Br2)),
        ('rate = k[H2][Br2]^1/2/(1 + m[HBr]/[Br2]), k = k2(k1/k5)^1/2, m = k4/k3', _eq(rate, target)),
    ]


def michaelis_menten():
    k1, km1, k2, E0, S, ES = sp.symbols('k1 km1 k2 E0 S ES', positive=True)
    es = sp.solve(sp.Eq(k1 * (E0 - ES) * S - km1 * ES - k2 * ES, 0), ES)[0]
    rate = k2 * es
    Vmax = k2 * E0; kM = (km1 + k2) / k1
    return [
        ('[ES] = k1[E]0[S]/(k1[S] + k-1 + k2)', _eq(es, k1 * E0 * S / (k1 * S + km1 + k2))),
        ('V0 = Vmax/(1 + kM/[S]0)', _eq(rate, Vmax / (1 + kM / S))),
        ('[S]0 = kM gives V0 = Vmax/2', _eq(rate.subs(S, kM), Vmax / 2)),
        ('low [S]0: V0 ~ (k2/kM)[E]0[S]0', _eq(sp.limit(rate / S, S, 0), k2 / kM * E0)),
        ('high [S]0: V0 -> Vmax', _eq(sp.limit(rate, S, sp.oo), Vmax)),
        ('1/V0 = 1/Vmax + (kM/Vmax)(1/[S]0)', _eq(1 / rate, 1 / Vmax + kM / Vmax / S)),
    ]


def competitive():
    k1, km1, k2, E0, S, I, KI, E, ES = sp.symbols('k1 km1 k2 E0 S I KI E ES', positive=True)
    e = sp.solve(sp.Eq(k1 * E * S - km1 * ES - k2 * ES, 0), E)[0]  # (4): [E] = kM[ES]/[S]
    ei = e * I / KI  # (5): KI = [E][I]/[EI]
    es = sp.solve(sp.Eq(E0, e + ES + ei), ES)[0]  # (6)
    rate = k2 * es
    Vmax = k2 * E0; kM = (km1 + k2) / k1; kMapp = kM * (1 + I / KI)
    return [
        ('SSA on ES gives [E] = kM[ES]/[S]', _eq(e, kM * ES / S)),
        ('V0 = Vmax/(1 + kM,app/[S]0)', _eq(rate, Vmax / (1 + kMapp / S))),
        ('[I] = 0 gives back Michaelis-Menten', _eq(rate.subs(I, 0), Vmax / (1 + kM / S))),
        ('high [S]0: V0 -> Vmax whatever [I]', _eq(sp.limit(rate, S, sp.oo), Vmax)),
    ]



def _close(a, b, tol):
    return abs(float(a) - float(b)) <= tol


def _num(expr, pts):
    """True if expr vanishes at every point (dict of symbol values): for identities sympy will not simplify."""
    return all(abs(complex(sp.N(expr.subs(pt)))) < 1e-9 for pt in pts)


def integrated_laws():
    """Chapter 1: zero, first, second and n-th order laws and their half-lives, by dsolve."""
    k, A0 = sp.symbols('k A0', positive=True)
    A = sp.Function('A')
    sol = {m: sp.dsolve(sp.Eq(A(t).diff(t), -k * A(t)**m), ics={A(0): A0}).rhs for m in (1, 2)}
    zero = A0 - k * t                                                          # dA/dt = -k
    half = {0: sp.solve(sp.Eq(zero, A0 / 2), t)[0], 1: sp.solve(sp.Eq(sol[1], A0 / 2), t)[0], 2: sp.solve(sp.Eq(sol[2], A0 / 2), t)[0]}
    n = sp.Rational(1, 2)
    an = (A0**(1 - n) - (1 - n) * k * t)**(1 / (1 - n))                        # general law, n = 1/2
    nsym = sp.Symbol('n', positive=True)
    th_gen = (2**(nsym - 1) - 1) / ((nsym - 1) * k * A0**(nsym - 1))
    pts = [{k: 0.3, A0: 2.0, t: 0.7}, {k: 1.7, A0: 0.5, t: 0.1}]          # t inside the reaction's span
    return [
        ('zero order: dA/dt = -k gives [A] = [A]0 - kt, t1/2 = [A]0/2k', _eq(sp.diff(zero, t), -k) and _eq(half[0], A0 / (2 * k))),
        ('first order: [A] = [A]0 exp(-kt), t1/2 = ln2/k', _eq(sol[1], A0 * sp.exp(-k * t)) and _eq(half[1], sp.log(2) / k)),
        ('second order: 1/[A] = kt + 1/[A]0, t1/2 = 1/(k[A]0)', _eq(1 / sol[2], k * t + 1 / A0) and _eq(half[2], 1 / (k * A0))),
        ('ln 2 = 0.693', _close(sp.log(2), 0.693, 5e-4)),
        ('n-th order: [A]^(1-n) = [A]0^(1-n) - (1-n)kt solves dA/dt = -k[A]^n (n = 1/2, 3)', all(_num(sp.diff(an_, t) + k * an_**m, pts) for m, an_ in ((n, an), (3, (A0**(-2) + 2 * k * t)**sp.Rational(-1, 2))))),
        ('half order: sqrt[A] = sqrt[A]0 - kt/2, a line of slope -k/2', _num(sp.sqrt(an) - (sp.sqrt(A0) - k * t / 2), pts)),
        ('half order: t1/2 = (2 - sqrt2) sqrt[A]0 / k, from the general formula too', _num(an.subs(t, (2 - sp.sqrt(2)) * sp.sqrt(A0) / k) - A0 / 2, pts) and _eq(th_gen.subs(nsym, n), (2 - sp.sqrt(2)) * sp.sqrt(A0) / k)),
        ('general t1/2 -> ln2/k as n -> 1', _eq(sp.limit(th_gen, nsym, 1), sp.log(2) / k)),
    ]


def type2_second():
    """Chapter 1: X + Y -> P, rate k[X][Y], by partial fractions."""
    k, X0, Y0, w = sp.symbols('k X0 Y0 w', positive=True)
    Aa, Bb = sp.symbols('A B')
    pf = sp.apart(1 / ((X0 - w) * (Y0 - w)), w)
    target = 1 / (Y0 - X0) * (1 / (X0 - w) - 1 / (Y0 - w))
    integral = sp.integrate(target, (w, 0, sp.Symbol('W', positive=True)))
    W = sp.Symbol('W', positive=True)
    lhs = sp.log((Y0 - W) * X0 / ((X0 - W) * Y0)) / (Y0 - X0)
    return [
        ('partial fractions: A = 1/([Y]0-[X]0), B = -1/([Y]0-[X]0)', _eq(pf, target)),
        ('integral from 0 to w is (1/([Y]0-[X]0)) ln(([Y]0-w)[X]0/(([X]0-w)[Y]0))', _num(integral - lhs, [{X0: 0.05, Y0: 0.08, W: 0.03}, {X0: 0.08, Y0: 0.05, W: 0.02}])),
        ('that integral solves dw/dt = k([X]0-w)([Y]0-w)', _eq(sp.diff(lhs, W) - 1 / ((X0 - W) * (Y0 - W)), 0)),
    ]


def ch1_mechanisms():
    """Chapter 1: rate laws from the slides' mechanisms (slow step, pre-equilibrium)."""
    k1, km1, k2, NO, Br2, H2, N2O5, NO2 = sp.symbols('k1 km1 k2 NO Br2 H2 N2O5 NO2', positive=True)
    nobr2 = sp.solve(sp.Eq(k1 * NO * Br2, km1 * sp.Symbol('I')), sp.Symbol('I'))[0]
    br = sp.solve(sp.Eq(k1 * Br2, km1 * sp.Symbol('b', positive=True)**2), sp.Symbol('b', positive=True))[0]
    no3 = sp.solve(sp.Eq(k1 * N2O5, km1 * NO2 * sp.Symbol('c')), sp.Symbol('c'))[0]
    return [
        ('2NO + Br2: [NOBr2] = (k1/k-1)[NO][Br2], rate = (k2k1/k-1)[NO]^2[Br2]', _eq(k2 * nobr2 * NO, k2 * k1 / km1 * NO**2 * Br2)),
        ('H2 + Br2: [Br] = (k1/k-1)^1/2 [Br2]^1/2, slow-step rate = k2 (k1/k-1)^1/2 [H2][Br2]^1/2', _eq(k2 * H2 * br, k2 * sp.sqrt(k1 / km1) * H2 * sp.sqrt(Br2))),
        ('2N2O5: [NO3] = (k1/k-1)[N2O5]/[NO2], slow-step rate = (k2k1/k-1)[N2O5], first order', _eq(k2 * NO2 * no3, k2 * k1 / km1 * N2O5)),
    ]


def ch1_examples():
    """Chapter 1 worked examples, recomputed (the notes leave the answers blank)."""
    import math
    import numpy as np
    tt = np.array([0, 20.0, 50.0, 65.0, 150]); mA = np.array([22.9, 15.9, 10.8, 9.1, 5.2]); A = mA / 60.0
    r = {nm: abs(np.corrcoef(tt, y)[0, 1]) for nm, y in (('0', A), ('1', np.log(A)), ('2', 1 / A))}
    k6 = np.polyfit(tt, 1 / A, 1)[0]; A300 = 1 / (1 / A[0] + k6 * 300)
    c7 = np.array([1.000, 0.705, 0.497, 0.349, 0.246, 0.173]); k7 = -np.log(c7[1:]) / np.arange(1, 6)
    k9 = math.log(0.050 * 0.050 / (0.020 * 0.080)) / (0.080 - 0.050)
    tA = math.log(0.055 * 0.050 / (0.025 * 0.080)) / (0.030 * k9); tB = math.log(0.040 * 0.050 / (0.010 * 0.080)) / (0.030 * k9)
    Pt = np.array([11.07, 14.79, 17.26, 18.90, 19.99, 20.71]); P = 2 * 11.07 - Pt; th = np.arange(0, 18, 3.0)
    kS = -np.polyfit(th, np.log(P), 1)[0]
    return [
        ('Example 1: rate 1.0 gives -d[A]/dt 1.0, -d[B]/dt 3.0, d[C]/dt 1.0, d[D]/dt 2.0', [1.0 * c for c in (1, 3, 1, 2)] == [1.0, 3.0, 1.0, 2.0]),
        ('Example 4: doubling [I-] doubles the rate, doubling [S2O8] doubles it; k = 2.2e-4/(0.08 x 0.034) = 0.081 M-1 s-1', _close(2.2e-4 / 1.1e-4, 2, 1e-9) and _close(2.2e-4 / (0.08 * 0.034), 0.0809, 5e-4)),
        ('Example 5: t1/2 ratio 340/178 = 1.91 against p0 ratio 55.5/28.9 = 1.92, so t1/2 ∝ p0: zero order', _close(math.log(340 / 178) / math.log(55.5 / 28.9), 1.0, 0.02)),
        ('Example 6: 1/[A] against t is the straightest line (second order)', r['2'] > 0.9998 and r['2'] > r['1'] > r['0']),
        ('Example 6: k = 0.0597 dm3 mol-1 min-1; 2.9 g left after 300 min', _close(k6, 0.0597, 5e-4) and _close(A300 * 60.0, 2.9, 0.05)),
        ('Example 7: k = -ln([N2O5]/[N2O5]0)/t stays 0.350 ± 0.001 min-1 (first order); t1/2 = 1.98 min', all(_close(x, 0.350, 1.5e-3) for x in k7) and _close(math.log(2) / k7.mean(), 1.98, 0.01)),
        ('Example 8: k = 2.48e-4 s-1 gives t1/2 = 2.79e3 s; 90% of p0 left after 425 s', _close(math.log(2) / 2.48e-4, 2795, 1) and _close(math.log(1 / 0.9) / 2.48e-4, 425, 0.5)),
        ('Example 9: k = 14.9 dm3 mol-1 h-1; t1/2(A) = 0.71 h, t1/2(B) = 2.05 h', _close(k9, 14.9, 0.05) and _close(tA, 0.714, 0.005) and _close(tB, 2.05, 0.01)),
        ('Past final 2: p(SO2Cl2) = 2 x 11.07 - p_total; ln p is linear in t (first order), k = 0.136 h-1', _close(abs(np.corrcoef(th, np.log(P))[0, 1]), 1, 1e-5) and _close(kS, 0.136, 1e-3)),
    ]


CHECKS = {f.__name__: f for f in (consecutive, ssa_simple, lindemann, linear_chain, hbr, michaelis_menten, competitive, integrated_laws, type2_second, ch1_mechanisms, ch1_examples)}

if __name__ == '__main__':
    bad = 0
    for name, f in CHECKS.items():
        for claim, ok in f():
            print(f"{'ok ' if ok else 'BAD'} {name}: {claim}"); bad += not ok
    raise SystemExit(1 if bad else 0)
