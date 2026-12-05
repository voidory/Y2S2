# Spacing review, v1 (5 Dec 2026)

What was wrong with the scheduler's memory model (`app/src/model.js`), what changed, and what data now
accumulates to tune it. Claims marked *(literature)* rest on general findings, not on this learner's data;
the constants are still Claude's guesses until the calibration below has enough attempts.

## The model before

Per chunk: a Beta estimate of the expected score, and a memory half-life `h` (start 2 days). Evidence faded
towards "unknown" by `R = 2^(-days/h)`. A success (score ≥ 0.8) at least half a half-life after the last attempt
multiplied `h` by 2.2; any score below 0.5 halved it. Due when one half-life had passed. Stage: three successes
up, two failures down.

## Flaws found, and the change made

| # | Flaw | Change |
|---|------|--------|
| 1 | Worked-stage successes (the model answer was just studied) doubled `h`. | `h` grows only on attempts at independent or timed (`growStage`). |
| 2 | Successes in the same sitting counted as fully independent evidence; massed repetition adds little to retention *(literature: the spacing effect)*. | A success counts `1 − 0.5·R` towards mastery: about half right after the last attempt, full weight after a long gap. Failures count in full. |
| 3 | Growth was the same ×2.2 whatever the gap; a retrieval after more forgetting strengthens memory more *(literature: desirable difficulty; the FSRS scheduler's stability update)*. | Growth `1 + 1.2·(1 − R)/0.5`, capped at ×3.5: exactly ×2.2 at one half-life, more later, less sooner. |
| 4 | A success on a question already done counted like one on a new question, though it may be recognition. | A repeated question counts 0.6 towards mastery and grows `h` by the square root of the factor. |
| 5 | Any failure halved `h`, though execution slips, incomplete explanations and running out of time are not memory failures. | Only recall, selection or unclassified failures shrink `h`. The others still lower mastery and still count for the error-pattern detectors. |
| 6 | The stage never fell with time: 40 days away still started at timed. | Once `R < 0.35` (about 1.5 half-lives) the next attempt starts one stage lower; replay applies the same rule. |
| 7 | Nothing checked whether the model's predictions came true. | See below. |

Not changed yet: exam-aware spacing (gaps capped at a share of the time left before each assessment,
*(literature: Cepeda et al. 2008, optimal gap ≈ 10–20% of the retention interval)*). It needs `calendar.json`
dates, which are all null until the semester starts.

Still a known limit: forgetting pulls the estimate towards "unknown" (50%), so a once-mastered chunk and a
never-learned one look alike after a long gap. The stage drop (6) and the logged freshness `ret` partly separate
them; a model with separate "how well learned" and "how fresh" terms is the next step if the calibration shows
it matters.

## Data now collected per attempt

- `pred`: the expected score when the question was drawn (absent on a chunk's first attempt).
- `ret`: how fresh the chunk's memory was, `R`.
- `conf`: an optional tap before checking: sure, unsure or a guess. A correct guess counts half and never grows `h`.

Already logged and now used: stage, error class, item id (for "repeated question"), timestamps.

## What happens with it

1. **Stats → "Is the scheduler right about you?"** appears once 100 attempts carry a prediction: expected against
   actual score in five bins, and the Brier score against always guessing your average. If the model does no
   better than that guess, its settings do not fit you.
2. **Fit (not built yet)**: after about 300–500 such attempts, fit the global constants (`h0`, `grow`, `shrink`,
   `massed`, `repeatItem`) to the log by maximum likelihood, and keep the fit only if it predicts the latest
   attempts better than the defaults. One learner over one semester supports fitting these few global numbers,
   not a separate curve per chunk.
3. **Mocks**: chunk-level mock marks against the `pred` the model held on the mock date. This is the only check
   that is not the app grading itself.

## Doubt about priorities

Spacing is probably not the main limit on marks yet. Self-marking accuracy (most items are self-marked) and
the small number of questions per chunk (a spaced review soon repeats a question) matter more. The confidence
tap and the mocks are the checks on the first; more past-paper items are the fix for the second.
