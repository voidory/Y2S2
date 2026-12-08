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


CHECKS = {f.__name__: f for f in (consecutive, ssa_simple, lindemann, linear_chain, hbr, michaelis_menten, competitive)}

if __name__ == '__main__':
    bad = 0
    for name, f in CHECKS.items():
        for claim, ok in f():
            print(f"{'ok ' if ok else 'BAD'} {name}: {claim}"); bad += not ok
    raise SystemExit(1 if bad else 0)
