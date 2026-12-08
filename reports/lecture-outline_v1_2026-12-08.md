# Lecture outline: the reel as a scrolling chunk structure (v1, 8 Dec 2026)

User, 8 Dec: "i dont think it should be a literal "reel" though, maybe better if its a scrolling content thing … use research regarding structuring + UI design & maybe offer simplicity using an efficient chunk structure that expands into subchunks."

Built on the lecture map (`modules/CM2031/lectures/ito-t5.map.json`, v1); `app/src/outline.js`. Piloted on Ito Topic 5.

## What it is

The lecture page of any lecture with a map is now an outline in three levels:

| level | closed | open |
|---|---|---|
| idea (4 in T5) | title, one-line gist, a dot per claim showing your grasp | its claims and details |
| claim (12) | title (or "predict first") | figure (the reel shot, Claude's drawing), text with slide chips, **listen** (that claim's stretch of the narration, the figure animated in step), practise · n, grasp, poke |
| detail | kind + one line (from the notes / why / example / question) | the lecture summary's paragraph, or the why box as a short scroll of panels, or the mechanism link |

The slide rail stays on the right. Pokes are listed at the top with "copy for Claude"; the loop for answering them is unchanged (`tools/reel/pokes.py`, then edit the map).

## Why this shape: what the evidence supports, and how strongly

- **Learner-paced segments, not a timed stream.** Segmenting has a small-to-medium benefit, and learner-paced segments are the version tested ([segmenting meta-analysis](https://consensus.app/papers/details/w:7c94098f-6109-44e2-8187-5d5df93e842e/?utm_source=claude_desktop)). Design guidelines matter less for self-paced material than for system-paced material ([meta-meta-analysis of multimedia reviews](https://consensus.app/papers/details/w:417099fa-96af-43ff-9bbc-3515893de32c/?utm_source=claude_desktop)). The page is a document you read at your own pace, and the narration is optional, per claim. Medium confidence: the meta-analyses pool mostly short lab lessons, not revision of a whole lecture.
- **Not too many segments.** More segments helped, but 28 felt annoying to learners ([segmentation degree study](https://consensus.app/papers/details/w:66e69f3e-7949-4340-af69-88123b61b82e/?utm_source=claude_desktop)). Four ideas sit above twelve claims, so the top level is short and the depth is there only on demand. A single study: weak evidence.
- **Prequestions only where they were asked.** Guessing before study helps the specific content asked about (g ≈ 0.54) but not the material around it (≈ 0) ([prequestion meta-analysis](https://consensus.app/papers/details/w:538022d8-3af5-435b-9fab-48ef4280b8e5/?utm_source=claude_desktop); [review](https://consensus.app/papers/details/w:d3d8488f-afd6-40e2-aad0-4128cf371447/?utm_source=claude_desktop)). So the reel's stops became gates on the claims they ask about, not a general quiz. The advantage over plain retrieval fades with repetition ([pretesting before retrieval practice](https://consensus.app/papers/details/w:e6fa1e8e-bc4a-4456-955f-e16f01a24f9a/?utm_source=claude_desktop)), so each gate asks once and then shows your earlier pick.
- **No decorative motion.** Coherence (cut what does not carry the content) is among the better-supported principles ([overview of reviews](https://consensus.app/papers/details/w:417099fa-96af-43ff-9bbc-3515893de32c/?utm_source=claude_desktop); [Using multimedia for e-learning](https://consensus.app/papers/details/w:7ad611a7-9643-4995-815a-f7722426f8e5/?utm_source=claude_desktop)). The camera tour is gone; a figure moves only while its narration plays, in step with it.
- **Your restructuring beats reading Claude's.** Constructing concept maps gives larger gains than studying given ones (g ≈ 0.72 against 0.43) ([concept map meta-analysis](https://consensus.app/papers/details/w:0489ce7e-2556-4aa4-a2b1-f184904733f7/?utm_source=claude_desktop); see also [Nesbit & Adesope](https://consensus.app/papers/details/w:9a1df74e-2f5a-4199-9e8b-ac996f0a3235/?utm_source=claude_desktop)). Pokes ("split", "merge or move", "looks wrong") are the cheap version of constructing. The stronger version, moving nodes yourself, is not built. Medium confidence: the studies compare students drawing maps on paper, not poking someone else's.
- **Progressive disclosure** (closed rows that open in place) is interface practice (Nielsen Norman Group's guidance), not trial evidence. I chose it because it is the plainest way to get a short top level with depth on demand. It is not a finding.

## What the evidence does not settle

- Whether one figure per claim beats the reel's continuous animation for this material. Untested. The outline keeps the drawings, so the reel's work is not lost.
- Whether the gates should come back after a gap. The pretesting result suggests not; nothing here schedules them again.

## Kept and removed

- The reel player stays for lectures without a map, and `make_reel.py` still renders the MP4s. Its map mode (camera tour, paused node cards) is now unused for T5 and could be removed once the outline settles.
- `#/lectures/<id>/reel` redirects to the outline; `…/reel/<why id>` opens that why in place.
- Tests: `tools/smoke.cjs` checks:
  - ideas start closed, and "open all" shows every claim;
  - slide chips open their slides, and the figures draw;
  - a gate keeps its pick;
  - a poke is kept, marked, listed and withdrawn, and a grasp mark is kept;
  - the redirect opens the why box;
  - "practise" starts a session;
  - nothing overflows at phone width.
