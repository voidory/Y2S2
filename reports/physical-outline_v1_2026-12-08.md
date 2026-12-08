# Physical outline: derivations and equations (v1, 8 Dec 2026)

User, 8 Dec: "develop the physical chemistry parts in the spirit of the organic as we just did … building strong
derivation & understanding of equations." Pilot: Goto, Chapter 2 (Kinetics of complex reactions).

## Why this chapter first

In `modules/CM2041/audit.csv`, `derive` parts carry 261 marks on the open papers. Chapter 2's skills carry 176 of them:
kin.chain-ssa 67, kin.enzyme 50, kin.ssa 26, kin.limiting-case 17, kin.consecutive-max 16. The next largest is
thermo.vdw-series (45), the natural second pilot. (Counted from the open-paper audit only; the blind audit was not used.)

## What was built

The organic outline (ideas → claims → details, each closed until opened; grasp and pokes on every node) now also
serves CM2041 lectures, which have no reel. Three additions:

1. **Equations you can read.** A claim shows its key equation, a "read it" panel that says what each part does
   (e.g. for $k_M$: "the substrate concentration that gives half the ceiling"), and, where a trend matters, a
   plot with a slider and a sentence that says what the slider just showed (consecutive A→B→C with $k_2/k_1$;
   Lindemann $k_\text{eff}$ against [M]; HBr inhibition; Michaelis–Menten with $k_M$ and a competitive inhibitor;
   Lineweaver–Burk lines).
2. **Derivation ladders** (8: [B](t), t_max, simple SSA, Lindemann, linear chain, HBr, Michaelis–Menten, competitive
   inhibition). Each step has a subgoal label ("free enzyme from the total") and the principle that licenses it
   ("conservation: the total is fixed"). Read it worked; then "write it yourself" hides the last k steps but keeps their
   labels. For each hidden step: pick the principle (1 of 4), write the step on paper, show it, mark yourself. A run is
   a guided attempt on the chunk (K4–K7 etc.), so it feeds the scheduler; all right hides one more step next time,
   under half one fewer.
3. **Sensemaking checks** (12): one question each, labelled with the strategy it trains: check the units, special
   case, limiting case, what if… The answer and its reason are kept (`eqChecks`), not scored.

Every displayed derivation is checked by sympy at build time (`tools/derive/check_kinetics.py`, 33 claims); the build
fails if a step does not follow. Practise links on each claim go to existing CM2041 items (K4–K7 and past-paper parts).

## Evidence, and how strong it is

- **Subgoal labels.** Labelling the steps of worked examples improves transfer to novel problems; the learner forms
  the subgoal, and even uninformative labels help by marking the step structure
  ([Catrambone 1998](https://consensus.app/papers/details/w:ece7cd3e-9123-4060-beb6-8604f8b2c584/?utm_source=claude_desktop);
  [1996](https://consensus.app/papers/details/w:cb3cebca-fab8-4af3-a514-aabbe2e1bf54/?utm_source=claude_desktop);
  [1995, labels plus visual isolation](https://consensus.app/papers/details/w:2990a4a8-e5a6-47d1-81eb-ee59945362cb/?utm_source=claude_desktop)).
  Lab experiments, consistent. A classroom study (n = 265) found better quiz scores and fewer failures but no exam
  gain, with the benefit fading as students gained experience
  ([Reducing withdrawal and failure rates… with subgoal labeled worked examples](https://consensus.app/papers/details/w:e14aa3db-20a4-44b4-9cb2-da33a0d08657/?utm_source=claude_desktop)).
  So: good for building the schema, not a guarantee of exam marks; timed papers still decide.
- **Backward fading.** Removing worked steps from the end, one more each time, beats example–problem pairs for near
  transfer, and learners learn most about the principles of the faded steps
  ([Renkl et al.](https://consensus.app/papers/details/w:3015f296-2231-480c-a3bc-a6b5c0fe3cf3/?utm_source=claude_desktop);
  [Renkl et al., how fading works](https://consensus.app/papers/details/w:8195383e-9b6e-443d-a085-617c5b354d45/?utm_source=claude_desktop)).
  Fading combined with "which principle?" prompts gave medium-to-large near and far transfer
  ([Atkinson, Renkl & Merrill 2003](https://consensus.app/papers/details/w:568a76b9-eb2b-4fb6-8c2d-6544afa6a2b4/?utm_source=claude_desktop)),
  which is why each hidden step asks for its principle first.
- **Self-explanation is a live dispute.** A meta-analysis finds inducing self-explanation helps (g ≈ .55,
  [Bisra et al.](https://consensus.app/papers/details/w:97d163d8-0b36-4f1c-bb65-861c927e9526/?utm_source=claude_desktop));
  a mathematics worked-example meta-analysis found self-explanation prompts a *negative* moderator
  ([A meta-analysis of the worked examples effect on mathematics performance](https://consensus.app/papers/details/w:aa273fe8-34ad-42d7-974d-53857bf5defc/?utm_source=claude_desktop)).
  My reading: open written explanations cost time and can overload; a one-click menu of principles is the cheap form
  Atkinson et al. tested. Hence a pick, not a text box.
- **Understanding equations.** Experts read equations through "symbolic forms" (e.g. "base ± change", "ratio",
  "dependence") ([Sherin 2001](https://consensus.app/papers/details/w:33a57f87-a475-4761-8da3-aaacc8807df3/?utm_source=claude_desktop));
  the "read it" panels state those readings in words. An intervention study (N = 67, quasi-experimental, so modest
  evidence) found gains for dimensional analysis (d = 0.67) and special cases (d = 0.50), only a trend for covariation,
  and none for limiting cases
  ([Hofmann et al.](https://consensus.app/papers/details/w:98eb2150-4c60-4263-b7e0-22d65f73db39/?utm_source=claude_desktop)).
  The checks lean on units and special cases accordingly; the limiting-case checks stay because the exam asks for
  limiting forms (kin.limiting-case, 17 marks), not because the study backs them. Related framing:
  [Airey et al.](https://consensus.app/papers/details/w:9e89d9c6-08a2-4051-8f33-5f0a7edf78d8/?utm_source=claude_desktop),
  [Lira & Stieff](https://consensus.app/papers/details/w:ce810e31-4e70-4645-8618-d82816dac30a/?utm_source=claude_desktop).
- **Plots with sliders** are my judgement, not tested here: covariation had only a trend in Hofmann et al. They are
  kept small (one slider, one sentence) and sit under the claim, not in front of it.

## What is Claude's, labelled

- The "read it" text and the plots (shown as Claude's).
- Two derivations the notes state but do not derive step by step: HBr and competitive inhibition (`basis: claude`).
- 11 of the 12 checks (the [S]₀ = k_M half-speed check is the notes').
- The principle names and step boundaries.

## Limits and open points

- Only Chapter 2. The van der Waals series (45 derive marks) is the obvious next one; other chapters later.
- Self-marking a written step is honest only if you compare line by line; the app cannot read paper. Timed past-paper
  parts remain the real test.
- Examples 1–3 and Example 4 (Rice–Herzfeld) were worked in the lecture on blank slides: the notes carry the questions,
  not the answers, so they appear as examples to write out, not as derivation ladders.
- The notes give no rate law for non-competitive or uncompetitive inhibition; the outline says so instead of supplying
  a textbook one.
- Whether derivation runs should count fully toward mastery (they are guided, stage 1) is worth watching on Stats.
