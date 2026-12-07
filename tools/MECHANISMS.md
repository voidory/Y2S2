# CM2031 mechanisms

`modules/CM2031/mechanisms.json` holds the curved-arrow mechanisms. `tools/build_cm2031_pack.py` checks each one with `tools/mechsvg.py`, draws it and attaches it to its lexicon entry as `mech`. The app shows it in the open lexicon entry and on the chunk page (`mechHTML` in `app/src/core.js`).

## An entry

```json
{"id": "robinson", "entry": "robinson",
 "source": "Final AY21/22 key, Q5 ...", "basis": "key | notes | claude",
 "note": "where the drawing departs from the source, and why",
 "steps": [{"label": "Michael", "say": "one or two sentences",
            "smiles": "[O:2]=[C:1]1[CH:3]([H:20])... .[CH3:32][CH2:31][O-:30]",
            "arrows": ["lp:30>20", "20-3>3-1", "1-2>2"],
            "leaves": ["[CH3:32][CH2:31][O:30][H:20]"], "joins": [], "place": [], "like": 5, "layout": "fresh", "swing": []}],
 "end": ["O=C1CCC2CCCCC2=C1", "[OH-]"], "endSay": "..."}
```

- **Where it shows**: `entry` (a lexicon id: shown in the open entry and on its chunk page) or, for a past-paper case with no matching reagent entry, `skill` (an audit slug: shown on that chunk page only).
- **case** `"past"` with a **title** naming the paper and part (e.g. "Past paper, final AY20/21 Q6(a): … (8 marks)"): the mechanism follows that question's own structures, so the end is not required to contain the lexicon example's product. Without `case`, it must (see below), and the title defaults to "Mechanism: <entry name>". An entry or chunk can carry several mechanisms.
- **case** `"notes"` with a **title** naming the notes page (e.g. "Notes example, Ito Topic 4 answer p8: cyclohexene with mCPBA"): the mechanism follows the notes' own worked example, so, as for a past-paper case, the end need not contain the lexicon example's product. It must hang on a lexicon entry.
- **rel** `"cis"`/`"trans"` on a step, with **relSurrogate**: the step's ring relationship, checked at build time by `ring_relation` on the surrogate (RDKit cannot embed pentavalent P, so put C in its place). The surrogate must carry the same chiral tags, with the same neighbour order, as the step's SMILES; the build checks that too (Wittig, step 3).
- **labels** `{map: text}` names dummy atoms (`[*:n]`): `"B"` is a generic base, drawn B: when neutral and B⁺ when protonated (as in keys that allow "B:" and "H–B⁺"); any other text is drawn as written (`"R"` for the rest of a chain). Labels may also name real atoms (e.g. `{"3": "CH<sub>3</sub>"}`, or Bu on the three carbons of Bu₃Sn), changing only how they are drawn. Radicals are drawn as a dot on the open side of the atom; a fishhook from a radical starts at its dot. Unmapped dummies in `end` are drawn as R.
- **smiles**: the species at the start of the step. Every atom an arrow touches carries a map number; a hydrogen that moves is written as its own `[H:n]` atom. Write rings in Kekulé form where the arrows need a particular double bond (it is kept as written).
- **arrows**: `lp:a>b` (a lone pair on a makes a bond to b), `a-b>b` (the bond breaks onto b), `a-b>b-c` (the bond's electrons form b–c). A trailing ` +` or ` -` forces the side the arrow bows to.
- **fishhooks** (one electron, drawn with a single barb): `~rad:a>a-b` (a's unpaired electron goes into a new a–b bond; `~rad:a>b` means the same), `~a-b>a` (one electron of the bond goes to a, leaving a radical), `~a-b>b-c` (one electron of the bond goes into b–c). Homolysis is two hooks out of one bond (`~a-b>a`, `~a-b>b`); an abstraction is three (`~rad:r>r-h`, `~h-x>h-r`, `~h-x>x`). Full arrows and fishhooks can sit in one step.
- **electron transfer** from a dissolving metal (Li, Na in NH3): `e>a`, alone in its step, drawn as e⁻ with a fishhook to atom a (the atom that ends up holding the new electron). The notes draw these steps as "ET" or "+ e⁻ from Li" with no arrow, so the build checks them by result: every atom mapped, the same atoms, hydrogens and bonded pairs (bond orders may shift), charge one lower, one radical more or fewer, and atom a changed. It cannot tell where the radical should sit (ortho/meta against ortho/para both pass); that rests on the source. The app's source line says so for any mechanism with such a step.
- **leaves** / **joins**: species set aside after a step (EtOH, Cl⁻) and species brought in at a step (a second ethanal, EtOH as proton source).
- **Layout**: each step starts from the previous one's coordinates (shared map numbers) unless `"layout": "fresh"` or `"like": <step number>`. `place` moves a fragment so atom `atom` sits `dist` bond lengths from `at` (optionally `away` from an atom, or at a fixed `turn`); otherwise the angle that keeps fragments apart is chosen. `swing` turns listed atoms about one atom (to open a ring-closing gap). `template` (a mapped SMILES) takes the step's layout from RDKit's drawing of a stand-in species instead: for an intramolecular proton transfer, close a ring through the moving H (written `[C:n]`), so the H is drawn between donor and acceptor (Gabriel, step 5).

- **Crowding**: `python3 tools/mech_crowding.py` ranks steps by the closest pair of unrelated atoms; look at anything under about 0.9 (one bond is about 1.5) and fix it with `place` (`away`, `dist`), `layout: "fresh"` or a `template`. Map the atoms of a group you want pinned in a template (Wittig, step 2, maps the phenyl ipso carbons).

## What the build checks

For every step, the arrows are applied to the graph (bond orders and formal charges; hydrogen counts held fixed) and the result must equal the next step's species (after `leaves` and `joins`), or `end` after the last step. P⁺–X⁻ and P=X count as the same. Fishhooks change bond orders by half-bonds, which must pair up into whole bonds (an odd count fails: "an electron needs a partner"); radicals are then recomputed by RDKit from the fixed hydrogen counts and must match what the hooks predict for each mapped atom (an atom left with an unpaired electron the hooks did not give it, or the reverse, fails). Stereo is not judged by the arrows; instead the entry's product (from the lexicon, stereo included) must be among the `end` species. Any failure stops the build.

Phenyl and CO2Et groups are drawn as abbreviations, except a group that contains a mapped atom (an arrow may touch it).

The check proves the arrows are consistent with the structures. It does not prove the chemistry is the course's: that rests on `source` and `basis`, and is said in the app under each mechanism.

## Drills

Every mechanism that is neither a past-paper case nor drawn from a key (`basis: key`, i.e. Robinson) also becomes a
self-marked drill, `mx-<id>`, on its entry's chunk (`ask: "mechanism"`). The prompt shows the starting structures
without arrows (`mechsvg.start_svgs`: step 1 as laid out, then every species a later step `joins`, once each) and the
end species; the answer is the whole mechanism (`<x-mech m="id">`, rendered by `rich()` in `app/src/core.js`). Marks =
number of steps, one rubric point per step; the hint at guided gives the step labels in order, so label every step.
Past-paper mechanisms stay out: the past-paper pack asks them as the paper did.
