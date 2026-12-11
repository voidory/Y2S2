# UI compaction: fewer pages (v1, 11 Dec 2026)

User, 11 Dec: "compact the UI a little so that less tabs are required. conceptualise this change using technical UI design principles and state these principles."

## The change

| | before | after |
|---|---|---|
| Organic top line | practice · atlas · lectures · learn · lexicon · stats · log (7) | practice · atlas · lectures · lexicon · stats (5) |
| Physical top line | practice · forms · lectures · stats · log (5) | practice · forms · lectures · stats (4) |
| Organic phone More | learn, lexicon, log, resolve, files | lexicon, resolve, files |
| Physical phone More | log, resolve, files | resolve, files |

The phone tab bar stays at the same five tabs (practice · atlas/forms · lectures · stats · more). Resolve and files stay at the top right.

1. **The log is the last section of Stats.** Stats now runs: patterns, run-up, calibration, then every attempt. The error-class filter re-renders only the log section, so the page keeps its scroll position. The log's rule and the errors.csv download sit in the side panel below "How it decides". `#/log` opens Stats scrolled to the log.
2. **The learn index is a lexicon filter.** The filter is "only entries with a mechanism to learn (87 mechanisms)".
   - With the filter on, each row says where you are with its mechanism (not started / predicting k of n / all steps predicted). The two mechanisms that hang on no lexicon entry (Q5 and Q7 polyketides) are listed after the entries, so all 87 are still shown.
   - The side panel carries the learn explanation, and the dock offers the next mechanism.
   - An open entry shows each mechanism's status next to its "learn it step by step" link.
   - `#/learn` opens the lexicon with this filter on. Walkthroughs (`#/learn/<id>`) are unchanged and count as being under the lexicon: ‹ returns to the filtered lexicon.

Nothing was removed. Every view and every link from before still reaches the same content.

## Principles, and how each was applied

These are standard interaction-design principles. Where a principle has a weak evidence base or is often misapplied, I say so.

1. **Organise by what the user comes for, not by how the data is stored** (task- or object-oriented information architecture; Nielsen's heuristic "match between system and the real world").
   - Stats and the log both read one object: your attempts. Stats is the summary and the log is the record. Two pages for one object makes you remember which page holds which view of it.
2. **Overview first, then details on demand** (Shneiderman's visual-information-seeking mantra, 1996).
   - On the merged page the overview (patterns, run-up) comes first and the row-level detail (each attempt) comes after it, in the order you would look.
3. **One home per thing; a filter beats a parallel page when the items are the same set** (faceted navigation).
   - 85 of the 87 mechanisms are attached to lexicon entries, and the open entry already drew them. The learn index was a second list of the same reactions, sorted by another attribute.
   - "Has a mechanism" is a facet of the lexicon, like the existing "≠ course and textbook differ" filter, so it became one.
4. **Progressive disclosure.** Detail appears only when asked for.
   - Mechanism status shows in the rows only with the mechanism filter on. With it off, rows read as before ("mechanism" / "2 mechanisms").
   - The learn explanation appears in the side panel only with the filter on.
5. **Keep information scent** (Pirolli & Card's information foraging, 1999). A label should predict what is behind it.
   - The surviving names (lexicon, stats) are ones you already know.
   - The More rows now say what each page contains: "Reagents, what they do, and their mechanisms arrow by arrow" and "Patterns, the run-up and every attempt".
   - Renaming pages to a new umbrella word (e.g. "reference", "progress") would have cost scent and relearning, so I did not.
6. **Fewer top-level choices, but no fake compaction.**
   - Fewer items in the top line means less to scan and fewer places to remember.
   - Caveat on evidence: Hick–Hyman (decision time ∝ log of the number of choices) is measured for choice reaction tasks. It describes navigation only loosely, because a practised user goes to a remembered position rather than scanning. Miller's "7 ± 2" is about working-memory span, not menu length, so I do not lean on it.
   - The real gain is fewer locations in your model of the app.
   - Corollary: I did not move the tab row inside a page (sub-tabs within "lexicon"). That lowers the count without lowering the choices.
7. **Don't break learned paths and links** ("Cool URIs don't change"; consistency).
   - `#/log` and `#/learn` still work and land on the right section or filter. The address then becomes the page's own.
   - Links in lecture outlines, chunk pages and walkthroughs (`#/learn/<id>`, "all mechanisms") are unchanged.
8. **Parallel structure across the two courses** (Nielsen's "consistency and standards").
   - Both now read: practice · the course's map (Atlas / Forms) · lectures · [lexicon] · stats. The only difference is the lexicon, which only organic has.
9. **Place by frequency.** Frequent destinations go in the primary navigation and rare utilities in a corner. Resolve and files were already in the corner and stay there. The phone tab bar keeps five equal-width targets (Fitts's law: target size unchanged).

## What I did not merge, and why

- **Atlas / Forms into practice.** They are different interactions, a map and a conditions-first triage. Decision 9 locked Atlas as the CM2031 direction, and Forms is under review (decision 10).
- **Lexicon into Atlas.** This would bring organic down to four pages, but it touches decision 9, so it is your call.
- **Lectures.** A different object: documents that cite slides. They are already linked from questions ("In the lectures").

## Costs

- **Number keys shift.** Organic: lexicon 5 → 4, stats 6 → 5. Physical: stats is still 4, and 5 (log) is gone. Muscle memory for these keys will need resetting.
- **The log is lower down.** Stats is longer, and the log sits below the run-up. A link in the side panel jumps to it.
- **Mechanism filter list.** With the filter on, the list shows reactions, not mechanisms. A row with two mechanisms says "2 mechanisms, k predicted in full". Each mechanism's own status shows when the row is opened.

## Checks

- `npm test`: 70/70 pass.
- Smoke: all functional checks pass, with new checks for:
  - `#/log` → the log section of Stats;
  - `#/learn` → the lexicon with the mechanism filter on;
  - the organic top line being exactly five pages;
  - the phone More list;
  - a walkthrough at phone width.
- Baselines: updated after looking at the new shots. Practice, chunk and item views moved by 0.03% from the shorter top line.
