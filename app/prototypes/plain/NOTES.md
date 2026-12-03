# Plain (direction F)

## The idea
A hand-written HTML document: Times, link-blue underlined lines with ↗, raw browser buttons and selects, and one loud flat field of colour per module (orange for CM2041 with black ink and link blue #0000cc; deep malachite #0d5c37 for CM2031 with off-white ink and pale-yellow links) on the index only. Practice and lexicon pages are white.
The index is the map: a long list with marks in the left margin (where Eilidh Duffy has years), attempts as small strokes after a line, and thin vertical rules showing category → family → entry. The rules follow you onto every page as a c0da-style trail, and clicking any rule jumps back up the tree (or folds that branch on the index).
The play mechanic is "shuffle": the CM2031 index shuffled with the names hidden. You read each reaction drawing and file it with a raw `<select>` grouped by Flynn & Ogilvie pattern. A near miss (right pattern, wrong family) is told apart from a wrong pattern, and each answer adds a stroke to the entry's line on the index.

## Borrowed from
- eilidhduffy.com: Times, blue underlined links with ↗, a dated list with the year in the left margin (here, a chunk's marks), unstyled `<button>`/`<select>`.
- themostbeautifulswissbooks.com: bold serif headings stacked tight, in lower case (only for UI words: module names and categories, never chemistry), plain metadata.
- westspace.org.au: a whole page in one flat saturated colour, big grotesk (Archivo Narrow) for the module code and the categories.
- c0da.org: thin nested vertical rules as the breadcrumb, like a file tree or an email chain.

## How it works
- Routes: `#cm2041`, `#cm2031`, `#cm2031/shuffle`, `#practice/<id>`, `#entry/<id>`. Jump targets are `#cm2041@T/T1` and `#cm2031@sigma-el/f10`: the branch opens, scrolls into view and flashes.
- Fold state and shuffle results are kept in localStorage (try/catch), so they are per browser only. Chunk progress is `FIXTURE.sampleProgress`, labelled as sample data on both index pages.
- CM2031 tree: categories and families come from the brief and the fixture's `family`. Chunks with no lexicon entry are placed by Claude and marked † on the page. Placing Nu → arene outside the four patterns is also Claude's choice, and the page says so.

## Round 2 (coordinator's revision)
- The first screen now invites play. Under each title is a live strip. CM2031: "file these", three unnamed reaction drawings, each with a raw `<select>`. It shares its tally with the full shuffle page, ends with "three more", and each answer adds a stroke to that entry's index line. CM2041: "name the chunk, don't solve it", the two fixture item prompts with a chunk `<select>`; answers add strokes to the chunk line.
- Hover preview (only at ≥1200 px with a pointer): pointing at or focusing an entry line draws its reaction large in the fixed right half, with the name and rule. A CM2041 chunk line, or a CM2031 chunk without entries, sets its blurb large. On a phone nothing changes.
- Contrast: CM2031 is now a deep field. Off-white on #0d5c37 is about 7:1 and pale yellow #ffe680 about 6:1. Link blue is darkened to #0000cc, which is about 4.9:1 on the orange (#0000ee was about 4.1:1).
- Untouched lines are plain ink at 55% opacity with no underline (they underline on hover). Touched lines are full-colour underlined links. No opacity is applied to the link colour.
- Margin marks: a family heading carries each of its chunks' marks once, with the chunk id, in the margin. Entry lines carry none. Sample ticks for a chunk sit on the family heading too.
- Fold headings use a ▸/▾ glyph in ink, replacing the browser marker.

## What I would cut or change
- Untouched lines are clickable but not in the action colour (by request). At 55% opacity they fall to roughly 3:1 against the field, so they are deliberately below body-text contrast.
- The action colour changes with the field: blue on orange and white, pale yellow on the deep green. Each page still has only one action colour, but the app as a whole has two.
- Family margins stack several chunks (Enolates shows Q4 88 and Q6 25). Q2 shows in three families because its entries are spread across them. Marks are not summed, so nothing is double-counted, but the margin is busier.
- The hover preview keeps the last line shown rather than clearing on mouse-out (Eilidh clears). Keeping it is calmer while you scan, but it can show something you are no longer pointing at.
- The shuffle drawings wrap onto two lines on a phone when there are three molecules (Michael, cuprate). A per-row scale-to-fit would keep the arrow on one line.
- Shuffle could later hide the families too and ask for the pattern only (four choices), as a first stage before the twelve families.
