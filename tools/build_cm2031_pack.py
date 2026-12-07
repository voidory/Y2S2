"""Build the CM2031 content pack (app/content/cm2031.json) from the reagent lexicon and the audit.

  chunks     one per skill slug in modules/CM2031/audit.csv; marks = audited marks for that skill
  items      from the lexicon: "draw the product" and "give the reagents" for every example reaction,
             and "state the rule" for entries without one. All self-marked.
  lexicon    every entry, text formatted as HTML (formula subscripts, S_N2 and so on), for the Lexicon page
  molecules  one SVG per distinct molecule, drawn by RDKit (tools/molsvg.py)

Run after tools/build_lexicon.py (it reads modules/CM2031/lexicon.json). Usage: python3 tools/build_cm2031_pack.py [--tokens]
--tokens prints every word the formula formatter changed, for review.
"""
import csv, html, json, pathlib, re, sys
from collections import Counter, defaultdict

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from molsvg import mol_svg  # noqa: E402
import mechsvg  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
LEX = json.loads((ROOT / "modules" / "CM2031" / "lexicon.json").read_text())
AUDIT = list(csv.DictReader((ROOT / "modules" / "CM2031" / "audit.csv").open()))
OUT = ROOT / "app" / "content" / "cm2031.json"
MECH = json.loads((ROOT / "modules" / "CM2031" / "mechanisms.json").read_text())
MECH_BASIS = {"key": "a lecturer's key", "notes": "the lecture notes", "claude": "Claude-written, not from the course"}

# id, skill, name, two-line short label (| breaks the line), scope
CHUNKS = [
    ("I1", "org.sn2", "SN2 substitution", "SN2", "Backside attack with inversion; turning OH into a leaving group (TsCl, PBr3, Mitsunobu); cyanide, azide and amine nucleophiles; which C–X reacts."),
    ("I2", "org.sn1", "SN1 substitution", "SN1", "Ionisation to a carbocation in a polar protic solvent; loss of stereochemistry."),
    ("I3", "org.sni", "SOCl2 and SNi", "SNi", "Alcohol to chloride with SOCl2: retention without base, allylic transposition (SNi′)."),
    ("I4", "org.elimination", "Elimination", "Elimi-|nation", "E2 regiochemistry (Zaitsev or Hofmann), anti-periplanar H in rings, acid dehydration."),
    ("I5", "org.sear", "Electrophilic aromatic substitution", "SEAr", "Directing effects, nitration, halogenation, Friedel–Crafts and its limits, azo coupling."),
    ("I6", "org.diazonium", "Diazonium salts", "Diazo-|nium", "Diazotisation and replacing N2: Sandmeyer, Balz–Schiemann, H, OH and I."),
    ("I7", "org.snar", "SNAr", "SNAr", "Addition–elimination on electron-poor arenes; the Meisenheimer complex; the Smiles rearrangement."),
    ("I8", "org.benzyne", "Benzyne", "Benzyne", "Elimination–addition through benzyne, and which regioisomer wins."),
    ("I9", "org.aromaticity", "Aromaticity", "Aroma-|ticity", "Hückel's rule applied to rings, ions and heterocycles."),
    ("I10", "org.alkene-addition", "Additions to alkenes and alkynes", "Add to|C=C", "Bromonium and mercurinium openings, hydroboration, HX, hydration of alkynes, anti diols."),
    ("I11", "org.epoxidation", "Epoxidation", "Epoxi-|dation", "mCPBA on the more electron-rich alkene; directed (Henbest) epoxidation."),
    ("I12", "org.epoxide-opening", "Epoxide opening", "Epoxide|opening", "Basic opening at the less hindered carbon, acidic opening at the more substituted one, Grignards."),
    ("I13", "org.reduction", "Reductions", "Reduc-|tion", "Hydride selectivity and stereochemistry, enones, alkynes, Birch, Clemmensen, nitro groups."),
    ("I14", "org.oxidation", "Oxidations", "Oxida-|tion", "PCC and PDC, Pinnick, OsO4, cleavage (O3, NaIO4, KMnO4), Baeyer–Villiger, side chains."),
    ("I15", "org.synthesis", "Multi-step synthesis", "Synth-|esis", "Plan a route from a given start to a target. Recurs as CA1 Q3 and as a long final question."),
    ("Q1", "org.acid-base-rank", "Acidity, basicity, nucleophilicity", "pKa|ranks", "Rank acids, bases and nucleophiles and give the reasons the keys want."),
    ("Q2", "org.organometallic", "Organometallics", "RMgX|RLi", "Making Grignard and organolithium reagents and acetylides; additions to C=O, esters, CO2, Weinreb amides; cuprates."),
    ("Q3", "org.carbonyl-reactivity", "Carbonyl reactivity", "C=O|order", "Order carbonyl compounds by reactivity and explain it."),
    ("Q4", "org.carbonyl-misc", "Carbonyl reactions", "C=O|misc", "Acetals, imines, enamines, reductive amination, Wittig and HWE, ylides, dithianes, Beckmann, haloform."),
    ("Q5", "org.enol-keto", "Enols and tautomers", "Enol|keto", "Keto–enol tautomerism and its mechanism."),
    ("Q6", "org.enolate-alkylation", "Enolate alkylation", "Enolate|alkyl.", "Kinetic and thermodynamic enolates, malonic and acetoacetic ester syntheses, decarboxylation."),
    ("Q7", "org.aldol-claisen", "Aldol and Claisen", "Aldol|Claisen", "Aldol, crossed aldol, Claisen and Dieckmann condensations, Knoevenagel, Henry."),
    ("Q8", "org.michael-robinson", "Michael and Robinson", "Michael|Robinson", "Conjugate addition of soft nucleophiles; 1,2 against 1,4; Robinson annulation."),
    ("Q9", "org.radical", "Radicals", "Radi-|cals", "Bu3SnH and Giese reactions, HBr with peroxides, NBS, radical stability, autoxidation."),
    ("Q10", "org.protecting-group", "Protecting groups", "Protect|groups", "Acetals, silyl, benzyl and THP ethers: putting them on and taking them off."),
]
KIND = {"predict": "predict", "mechanism": "mechanism", "propose": "synthesis", "explain": "explanation", "recall": "recall", "compute": "computation", "derive": "derivation"}

# Prompts and rubrics for entries with no example reaction (rubric points come from the entry's rule).
RULE_ITEMS = {
    "sn2-cyclohexane": ("On a locked cyclohexane chair, which reacts faster by SN2: an axial or an equatorial leaving group? Explain, with the chair drawn.",
                        ["The axial leaving group reacts faster", "Its nucleophile comes in equatorially; an equatorial one needs axial approach past the axial H atoms", "Chair and transition state drawn"]),
    "aromaticity": ("State the test for aromaticity, and apply it to Cp⁻, the tropylium cation and pentalene.",
                    ["Cyclic, planar, conjugated, 4n+2 π electrons (4n: antiaromatic)", "Lone pairs count only if they sit in a ring p orbital", "Cp⁻ and tropylium are aromatic (6π); pentalene is antiaromatic (8π)"]),
    "heteroaromatic-basicity": ("Compare pyrrole and pyridine as bases and nucleophiles, and explain.",
                                ["Pyridine is a base and a nucleophile; pyrrole is neither", "Pyrrole's N lone pair is part of the aromatic sextet", "Pyridine's sp2 lone pair is in the ring plane, outside the sextet"]),
    "hydride-ladder": ("Which carbonyl groups do LiAlH4, NaBH4, NaBH3CN, DIBAL-H and BH3 reduce (Ito's table)?",
                       ["LiAlH4: imines, aldehydes, ketones, esters, amides, acids (and nitriles)", "NaBH4: imines, aldehydes and ketones only", "NaBH3CN: imines only", "DIBAL-H: esters and nitriles only partly, to the aldehyde", "BH3: imines, aldehydes, ketones, amides and acids, not esters"]),
    "pka-ladder": ("Give approximate pKa values for the common acids, from alkane to carboxylic acid, and the rule for choosing a base.",
                   ["The base's conjugate acid must have the higher pKa", "Values within a couple of units of the course table", "Ranking argued from the stability of the conjugate base"]),
    "base-vs-nucleophile": ("How do basicity and nucleophilicity differ? Rank EtO⁻, i-PrO⁻ and t-BuO⁻ as bases and as nucleophiles, and I⁻, Br⁻ and Cl⁻ as nucleophiles.",
                            ["Basicity is thermodynamic (pKa), nucleophilicity kinetic (SN2 rate)", "Bulk: t-BuO⁻ is the strongest base but the weakest nucleophile of the three", "I⁻ > Br⁻ > Cl⁻: nucleophilicity rises down a group"]),
    "hard-soft-addition": ("Which nucleophiles add 1,2 to an enone, and which add 1,4? Give two of each.",
                           ["Hard nucleophiles (RLi, RMgBr, LiAlH4) add 1,2 to the C=O", "Soft or stabilised ones (malonate, amines, thiols, CN⁻ in acid) add 1,4", "Explained by HSAB: hard C=O carbon, soft β-carbon"]),
    "radical-stability": ("Order alkyl, allylic and benzylic radicals by stability, and say what the order controls.",
                          ["3° > 2° > 1° > methyl, by hyperconjugation", "Allylic and benzylic radicals are stabilised further by resonance", "The more stable radical forms faster, which sets the selectivity"]),
}

# ---------- text: formulas get subscripts, mechanism labels get S_N ----------
ELEMENTS = set("H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Ti Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Rb Sr Ag Cd In Sn Sb Te I Cs Ba Ce Pt Au Hg Tl Pb Bi Os Pd Ru Rh Ir".split())
GROUPS = {"Me", "Et", "Pr", "Bu", "Ph", "Ac", "Ts", "Ms", "Tf", "Bn", "Bz", "Cy", "Ar", "R"}
UNIT = re.compile(r"(?:" + "|".join(sorted(ELEMENTS | GROUPS, key=len, reverse=True)) + r")\d*")
NAMED = [
    (re.compile(r"\bS([NE])(1|2|Ar|i′|i)(?![\w])"), r"S<sub>\1</sub>\2"),
    (re.compile(r"\bE1cB\b"), r"E1<sub>cB</sub>"),
    (re.compile(r"\bpKaH\b"), r"p<i>K</i><sub>aH</sub>"),
    (re.compile(r"\bpKa\b"), r"p<i>K</i><sub>a</sub>"),
    (re.compile(r"\bsp([23])\b"), r"sp<sup>\1</sup>"),
]
changed = Counter()


def formula(tok):
    """HTML for tok if it reads as a formula with counts, e.g. NaBH4, Pd(PPh3)4, NH3(l); else None."""
    m = re.fullmatch(r"(.*?)(\((?:l|g|s|aq)\))?", tok)
    core, state = m.group(1), m.group(2) or ""
    pos, ok = 0, True
    while pos < len(core) and ok:
        if core[pos] == "(":
            close = core.find(")", pos)
            inner = core[pos + 1:close] if close > 0 else ""
            ok = close > 0 and bool(inner) and re.fullmatch(f"(?:{UNIT.pattern})+", inner) is not None
            pos = close + 1
            d = re.match(r"\d*", core[pos:]).group(0)
            pos += len(d)
        else:
            u = UNIT.match(core, pos)
            ok = u is not None and u.end() > pos
            pos = u.end() if ok else pos
    if not ok or not re.search(r"[A-Za-z)]\d", core):
        return None
    return re.sub(r"(?<=[A-Za-z)])(\d+)", r"<sub>\1</sub>", core) + state


METALS = {"Li", "Na", "K", "Mg", "Ca", "Al", "Ti", "Cr", "Mn", "Fe", "Co", "Ni", "Cu", "Zn", "Ag", "Cd", "Sn", "Ba", "Ce", "Pt", "Au", "Hg", "Pb", "Pd", "Os"}
CHAINED = re.compile(f"(?:{UNIT.pattern})+")
# A token may start with a complete group such as (EtO)2 or (Me2S), but not with a bare "(" as in "(N3⁻, CN⁻".
TOKEN = re.compile(r"(?<![\w-])((?:\([A-Za-z0-9]+\)|[A-Za-z])[A-Za-z0-9()]*)([+−⁺⁻])?(?![\w])")


def chem(text):
    """Plain lexicon text -> HTML. Escapes, then formats formulas (NaBH4, H3O+, Hg2+) and labels such as SN2 and pKa."""
    if not text:
        return ""
    s = html.escape(text, quote=False)
    for pat, rep in NAMED:
        s = pat.sub(rep, s)

    def tok(m):
        core, sign = m.group(1), m.group(2)
        tail = ""
        while core.endswith(")") and core.count(")") > core.count("("):   # "CeCl3)" ends a parenthesis, not a group
            core, tail = core[:-1], ")" + tail
        if tail:
            return (tok_core(core, None) or core) + tail + (sign or "")
        return tok_core(core, sign) or m.group(0)

    def tok_core(core, sign):
        if re.fullmatch(r"C\d+", core) and not sign:   # a carbon position (C4), not a formula
            return None
        if sign:
            sign = "+" if sign in "+⁺" else "−"
            metal = re.fullmatch(r"([A-Z][a-z]?)(\d+)", core)
            if metal and metal.group(1) in METALS:      # Hg2+: the digit is the charge
                changed[core + (sign or "")] += 1
                return f"{metal.group(1)}<sup>{metal.group(2)}{sign}</sup>"
            f = formula(core) or (core if CHAINED.fullmatch(core) else None)
            if f is None:
                return None
            changed[core + (sign or "")] += 1
            return f"{f}<sup>{sign}</sup>"
        f = formula(core)
        if f:
            changed[core] += 1
            return f
        return None
    parts = re.split(r"(<[^>]+>)", s)
    return "".join(p if p.startswith("<") else TOKEN.sub(tok, p) for p in parts)


# ---------- build ----------
def main():
    problems = []
    by_skill = defaultdict(list)
    for r in AUDIT:
        by_skill[r["skill"]].append(r)
    chunk_of = {sk: cid for cid, sk, *_ in CHUNKS}
    missing = set(by_skill) - set(chunk_of)
    if missing:
        problems.append(f"audit skills with no chunk: {sorted(missing)}")

    chunks = []
    for cid, sk, name, short, scope in CHUNKS:
        rows = by_skill.get(sk, [])
        marks = round(sum(float(r["marks"]) for r in rows))
        types = Counter()
        for r in rows:
            types[r["type"]] += float(r["marks"])
        kind = KIND.get(types.most_common(1)[0][0], "recall") if types else "recall"
        papers = sorted({r["paper"] for r in rows})
        n_entries = sum(1 for e in LEX if e["skill"] == sk)
        blurb = f"{scope} {marks} marks across {len(rows)} question parts in {len(papers)} audited papers."
        blurb += f" {n_entries} lexicon entries." if n_entries else " No lexicon entries or drills yet."
        chunks.append({"id": cid, "name": name, "marks": marks, "kind": kind, "short": short, "blurb": blurb, "skill": sk})

    molecules, items, lexicon = {}, [], []

    def draw(smi):
        if smi not in molecules:
            try:
                molecules[smi] = mol_svg(smi)
            except ValueError as e:
                problems.append(str(e))
                molecules[smi] = ""
        return smi

    mech_of, chunk_mechs, drills = defaultdict(list), defaultdict(list), []
    lex_ids = {e["id"]: e for e in LEX}
    skills = {sk for _, sk, *_ in CHUNKS}
    from rdkit import Chem
    for M in MECH:
        bad = mechsvg.check(M)
        e = lex_ids.get(M.get("entry"))
        if M.get("entry") and e is None:
            bad.append(f"mechanism {M['id']}: no lexicon entry {M['entry']}")
        if not M.get("entry") and M.get("skill") not in skills:
            bad.append(f"mechanism {M['id']}: needs a lexicon entry or a chunk skill")
        if M.get("case") == "notes" and e is None:
            bad.append(f"mechanism {M['id']}: a notes case needs a lexicon entry")
        if M.get("case") in ("past", "notes"):
            # A past-paper case follows the question's own structures; a notes case follows the notes' own example.
            # Either way the end need not be the lexicon example's product, so the title must name the source.
            if not M.get("title"):
                bad.append(f"mechanism {M['id']}: a {M['case']} case needs a title naming its source")
        elif e is None:
            bad.append(f"mechanism {M['id']}: only a past-paper case may hang on a chunk without a lexicon entry")
        elif e.get("products"):
            ends = {Chem.MolToSmiles(Chem.MolFromSmiles(x)) for x in M["end"]}
            if e["products"][0] not in ends:
                bad.append(f"mechanism {M['id']}: end {sorted(ends)} lacks the entry's product {e['products'][0]} (stereo included)")
        for i, st in enumerate(M["steps"], 1):
            if "rel" not in st:
                continue
            # RDKit cannot embed pentavalent P, so a ring's cis/trans is read from a surrogate
            # that must carry the same chiral tags, with the same neighbour order, as the step.
            from build_lexicon import ring_relation
            sur, real = Chem.MolFromSmiles(st["relSurrogate"]), Chem.MolFromSmiles(st["smiles"])
            def tags(m):
                return {a.GetAtomMapNum(): (str(a.GetChiralTag()), [n.GetAtomMapNum() for n in a.GetNeighbors()])
                        for a in m.GetAtoms() if a.GetChiralTag() != Chem.ChiralType.CHI_UNSPECIFIED}
            if tags(sur) != tags(real):
                bad.append(f"mechanism {M['id']} step {i}: the surrogate's chiral tags differ from the step's")
            got = ring_relation(sur)
            if got != st["rel"]:
                bad.append(f"mechanism {M['id']} step {i}: ring is {got}, not {st['rel']}")
        if M.get("basis") not in MECH_BASIS or not M.get("source"):
            bad.append(f"mechanism {M['id']}: needs a source and a basis in {sorted(MECH_BASIS)}")
        if bad:
            problems.extend(bad)
            continue
        basis = f"Arrows from {chem(M['source'])} ({MECH_BASIS[M['basis']]}); every step checked by RDKit: the arrows turn each structure into the next" + ("; an electron-transfer step (e⁻) is checked by its result only: one electron more, same skeleton." if any(x.strip().startswith("e>") for st in M["steps"] for x in st["arrows"]) else ".")
        if M.get("note"):
            basis += " " + chem(M["note"])
        title = chem(M["title"]) if M.get("title") else f"Mechanism: {chem(e['name'])}"
        out = {"id": M["id"], "title": title,
               "steps": [{**st, "say": chem(st["say"]), **({"label": chem(st["label"])} if st.get("label") else {})} for st in mechsvg.render(M)],
               "endSvg": mechsvg.end_svgs(M), "endSay": chem(M.get("endSay", "")), "basis": basis}
        # Mechanism drill (self-marked): the start drawn without arrows, the full mechanism as the answer, one rubric
        # point per step, the step labels as the guided hint. Past-paper mechanisms stay out (they are the paper's own
        # question, and the past-paper pack asks them), and so does Robinson, drawn from a key.
        if M.get("case") != "past" and M.get("basis") != "key":
            out["startSvg"] = mechsvg.start_svgs(M)
            drills.append((M, e, out))
        if e is not None:
            mech_of[e["id"]].append(out)
        else:
            chunk_mechs[M["skill"]].append(out)

    for e in LEX:
        if e["skill"] not in chunk_of:
            problems.append(f"{e['id']}: skill {e['skill']} has no chunk")
            continue
        key = f"CM2031/{chunk_of[e['skill']]}"
        reactants = [draw(s) for s in e.get("reactants", [])]
        products = [draw(s) for s in e.get("products", [])]
        entry = {
            "id": e["id"], "name": e["name"], "nameHTML": chem(e["name"]), "topic": e["topic"], "family": e["family"], "chunk": key,
            "reagent": chem(e["reagent"]), "change": chem(e["change"]), "rule": chem(e["rule"]),
            "above": chem(e.get("exReagent", "")), "r": reactants, "p": products,
            "seen": e["seen"], "key": chem(e.get("key", "")),
            "differs": [{k: (chem(v) if k in ("course", "textbook", "use") else v) for k, v in d.items()} for d in e.get("differs", [])],
            "check": chem(e.get("check", "")),
            "taught": chem(e["taught"]), "basis": e.get("basis", ""),
            "beyond": [{**b, "says": chem(b["says"])} for b in e.get("beyond", [])],
            "text": " ".join([e["name"], e["reagent"], e["change"], e["rule"], e.get("exReagent", ""), e["family"]]).lower(),
        }
        if e["id"] in mech_of:
            entry["mech"] = mech_of[e["id"]]
        entry = {k: v for k, v in entry.items() if v not in ("", [], None)}
        lexicon.append(entry)
        base = {"chunk": key, "type": "self", "marks": 1, "entry": e["id"], "author": "claude",
                "source": "Claude-written drill from the lexicon; the example reaction is checked by RDKit"}
        stereo = any(ch in s for s in e.get("products", []) for ch in "@/\\")
        if e.get("ex"):
            plural = len(products) > 1
            items.append({**base, "id": f"lx-{e['id']}-p", "ask": "product",
                          "prompt": f"Draw the {'products' if plural else 'product'}.<x-scheme e=\"{e['id']}\" hide=\"p\"></x-scheme>",
                          "hint": entry["rule"],
                          "answer": f"<x-scheme e=\"{e['id']}\"></x-scheme><p>{entry['rule']}</p>",
                          "rubric": ["The right product: skeleton and new functional group"] + (["The right stereochemistry"] if stereo else [])})
            steps = ";" in e.get("exReagent", "")
            items.append({**base, "id": f"lx-{e['id']}-r", "ask": "reagent",
                          "prompt": f"Give the reagents and conditions.<x-scheme e=\"{e['id']}\" hide=\"a\" main=\"1\"></x-scheme>",
                          "hint": f"{chem(e['family'])}: {entry['change']}",
                          "answer": f"<x-scheme e=\"{e['id']}\"></x-scheme><p><b>{entry['above'] or '–'}</b>. In general: {entry['reagent']}.</p>",
                          "rubric": ["The right reagents"] + (["The steps in the right order"] if steps else []) + (["The conditions that matter (temperature)"] if "°C" in e.get("exReagent", "") else [])})
        else:
            if e["id"] not in RULE_ITEMS:
                problems.append(f"{e['id']}: no example reaction and no rule item")
                continue
            prompt, rubric = RULE_ITEMS[e["id"]]
            items.append({**base, "id": f"lx-{e['id']}-x", "ask": "rule", "marks": 2 if len(rubric) <= 3 else 3,
                          "prompt": chem(prompt), "answer": f"<p>{entry['rule']}</p>", "rubric": [chem(x) for x in rubric]})

    for M, e, out in drills:
        labels = [st.get("label") for st in M["steps"]]
        named = [l for l in labels if l]
        n = len(M["steps"])
        hint = f"{n} step{'s' if n > 1 else ''}" + (f": {chem(' → '.join(named))}." if len(named) == n else ".")
        items.append({"id": f"mx-{M['id']}", "chunk": f"CM2031/{chunk_of[e['skill']]}", "type": "self", "ask": "mechanism",
                      "entry": e["id"], "marks": len(M["steps"]),
                      "prompt": f"Draw the mechanism with curved arrows, one step at a time, and the structure after each step.<x-mech m=\"{M['id']}\" show=\"start\"></x-mech>",
                      "hint": hint,
                      "answer": f"<x-mech m=\"{M['id']}\"></x-mech>",
                      "rubric": [f"Step {i}{', ' + chem(l) if l else ''}: arrows from electrons to where they go, and the structure it gives" for i, l in enumerate(labels, 1)],
                      "author": "claude",
                      "source": f"Mechanism drill (Claude-written prompt); the mechanism follows {chem(M['source'])} and is checked by RDKit"})

    for c in chunks:
        if chunk_mechs.get(c["skill"]):
            c["mechs"] = chunk_mechs[c["skill"]]

    unused = set(RULE_ITEMS) - {e["id"] for e in LEX if not e.get("ex")}
    if unused:
        problems.append(f"rule items for entries that have examples or do not exist: {sorted(unused)}")
    if problems:
        print("PROBLEMS:\n" + "\n".join(problems))
        sys.exit(1)

    # Drills of lexicon entries with an open problem (except mechanism drills) (modules/CM2031/issues.json) stay out of practice until decided.
    parked_lex = {}
    for i in json.loads((ROOT / "modules" / "CM2031" / "issues.json").read_text()):
        for lx in i.get("lex", []) if i.get("park", True) else []:
            if lx not in {e["id"] for e in lexicon}:
                problems.append(f"issues.json {i['id']}: unknown lexicon entry {lx}")
            parked_lex.setdefault(lx, []).append(i["id"])
    # Mechanism drills (mx-) are exempt (user, 7 Dec): the issues dispute products and reagents, not the arrows.
    for it in items:
        if it["entry"] in parked_lex and not it["id"].startswith("mx-"):
            it["parked"] = parked_lex[it["entry"]]
    if problems:
        print("PROBLEMS:\n" + "\n".join(problems))
        sys.exit(1)

    pack = {
        "format": "y2s2-content/1",
        "name": "CM2031 lexicon pack",
        "note": "Chunk list and marks from the CM2031 audit. Items are Claude-written drills built from the reagent lexicon (modules/CM2031/lexicon); every example reaction is checked by RDKit. No past-paper text.",
        "modules": [{"code": "CM2031", "name": "Organic chemistry: reactions, mechanisms and synthesis",
                     "areas": {"I": "Ito: Topics 1–6", "Q": "Qiao: Lectures 1–9"}, "chunks": chunks}],
        "items": items,
        "lexicon": lexicon,
        "molecules": molecules,
    }
    OUT.write_text(json.dumps(pack, ensure_ascii=False, separators=(",", ":")))
    if "--tokens" in sys.argv:
        print("Formula tokens changed:", ", ".join(f"{t}×{n}" for t, n in sorted(changed.items())))
    size = OUT.stat().st_size
    print(f"{len(chunks)} chunks ({sum(c['marks'] for c in chunks)} marks), {len(items)} items, {len(lexicon)} lexicon entries, "
          f"{len(molecules)} molecules ({sum(map(len, molecules.values())) // 1024} KB of SVG). Wrote {OUT.relative_to(ROOT)} ({size // 1024} KB).")


if __name__ == "__main__":
    main()
