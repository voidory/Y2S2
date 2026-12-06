// Skill model and scheduler. Pure functions, no DOM: tested in app/test/model.test.mjs.

import { openGens } from './slips.js';
//
// Each chunk carries:
//   - a Beta(a, b) estimate of the chance of scoring full marks on it;
//   - a memory half-life h (days). R = 2^(-elapsed/h) is how fresh the memory is; evidence decays towards
//     "unknown" by that factor.
//   - a stage, from worked to timed. Three successes in a row at a stage move it up; two failures in a row move it
//     down; coming back after the memory has faded (R < stageDecayR) restarts one stage lower.
// What counts as evidence of memory (reports/spacing-review_v1_2026-12-05.md):
//   - h grows only on a spaced success (score >= 0.8, at least half a half-life later) made without help
//     (independent or timed) and not marked a guess. It grows more the more the memory had faded (a harder
//     retrieval), and less on a question already done before (that may be recognition, not the skill).
//   - h shrinks only on a failure that is a memory failure: recall or selection (or unclassified). A slip in
//     execution, an incomplete explanation or running out of time calls for practice, not shorter spacing.
//   - A success while the memory is still fresh (R near 1, e.g. later in the same session) is weak evidence;
//     so is one on a repeated question, at an assisted stage, or marked a guess. Failures always count in full.

export const STAGES = ['worked', 'guided', 'independent', 'timed'];
export const ERRORS = ['selection', 'execution', 'recall', 'explanation', 'time'];
export const ERROR_HINT = {
  selection: 'Picked the wrong method or chunk',
  execution: 'Right method, slip in algebra, arithmetic or drawing',
  recall: 'Forgot a formula, reagent or fact',
  explanation: 'Reasoning incomplete or missing a link',
  time: 'Right, but too slow for exam pace',
};

export const PARAMS = {
  target: 0.85,     // mastery target per chunk (decision 5)
  h0: 2,            // starting half-life, days
  grow: 2.2,
  shrink: 0.5,
  hmin: 1,
  hmax: 60,
  stageWeight: [0.4, 0.7, 1, 1],
  uncertaintyBonus: 0.25,
  repeatBoost: 1.5,
  slipBoost: 1.5,   // a chunk with an open slip (slips.js) is pulled forward until the slip closes
  growMax: 3.5,     // largest growth of h from one review (a success after a long gap)
  growStage: 2,     // h grows only on attempts at this stage or later (independent, timed)
  massed: 0.5,      // a success counts (1 - massed·R) towards mastery: one at R = 1 counts half
  repeatItem: 0.6,  // a success on a question done before counts this much (towards mastery and growth)
  guess: 0.5,       // a success marked a guess counts this much, and never grows h
  stageDecayR: 0.35, // below this freshness a chunk restarts one stage lower
  secsPerMark: 36,  // CA pace: 60 min for 100 marks
  unseenDue: 3,     // a never-tried chunk counts as fully overdue (the cap for tried ones), so new chunks get introduced
  floorDays: 7,     // a chunk with items not tried for this long (or never) goes ahead of the rest: one visit a week at least
};

const DAY = 864e5;
// Failures that say the memory failed. Unclassified failures (older logs, Atlas) are treated as memory failures.
export const MEMORY_ERRORS = new Set(['recall', 'selection']);
const isMemoryFailure = err => !err || MEMORY_ERRORS.has(err);

function fresh() {
  return { a: 1, b: 1, h: PARAMS.h0, last: null, stage: 0, streak: 0, fails: 0, n: 0, free: 0, lastErr: null, repeat: false, lastItem: {} };
}

// Attempt kinds that measure something other than the chunk, so they never move mastery:
// 'triage' (naming a question's chunk or form without solving it: selection) and 'map' (Atlas class-graph recall).
export const NO_MASTERY = new Set(['triage', 'map']);
export const movesMastery = a => !NO_MASTERY.has(a.kind);

// Replay all attempts in time order into per-chunk state.
// `keyOf` groups attempts; by default by chunk. Atlas groups them by reaction instead (see refState).
export function replay(attempts, keyOf = a => a.chunk) {
  const st = {};
  const sorted = attempts.filter(movesMastery).sort((x, y) => x.t - y.t);
  for (const at of sorted) {
    const key = keyOf(at);
    if (key == null) continue;
    const s = (st[key] ??= fresh());
    const d = s.last == null ? null : (at.t - s.last) / DAY;
    const R = d == null ? 0 : Math.pow(2, -d / s.h); // 0 for a first attempt: nothing to be fresh
    if (d != null) {
      s.a = 1 + (s.a - 1) * R;
      s.b = 1 + (s.b - 1) * R;
      if (R < PARAMS.stageDecayR && s.stage > 0) { s.stage -= 1; s.streak = 0; s.fails = 0; }
    }
    const stage = at.stage ?? 2;
    const repeated = at.item != null && at.item in s.lastItem;
    const guess = at.conf === 'guess';
    if (d != null && at.score >= 0.8 && d >= 0.5 * s.h && stage >= PARAMS.growStage && !guess) {
      // Growth 1 + (grow - 1)·(1 - R)/0.5: exactly `grow` at R = 0.5 (one half-life), more for a later review.
      let f = Math.min(PARAMS.growMax, Math.max(1, 1 + (PARAMS.grow - 1) * (1 - R) / 0.5));
      if (repeated) f = Math.sqrt(f);
      s.h = Math.min(PARAMS.hmax, s.h * f);
    }
    if (at.score < 0.5 && isMemoryFailure(at.err)) s.h = Math.max(PARAMS.hmin, s.h * PARAMS.shrink);
    const w = PARAMS.stageWeight[stage] ?? 1;
    const ws = w * (1 - PARAMS.massed * R) * (repeated ? PARAMS.repeatItem : 1) * (guess ? PARAMS.guess : 1);
    s.a += ws * at.score;
    s.b += w * (1 - at.score);
    s.n += 1;
    if (stage >= PARAMS.growStage) s.free += 1; // unassisted (independent, timed): what the mastery display waits for
    s.last = at.t;
    if (at.item != null) s.lastItem[at.item] = at.t;

    s.repeat = !!at.err && at.err === s.lastErr;
    s.lastErr = at.err || null;

    // Stage moves count attempts at the chunk's current stage, and successes above it (a past-paper item is served
    // at guided while its chunk is still at worked, plan.js; a failure above the current stage does not count).
    if (at.stage === s.stage || (at.stage > s.stage && at.score >= 0.8)) {
      if (at.score >= 0.8) { s.streak += 1; s.fails = 0; }
      else if (at.score < 0.5) { s.fails += 1; s.streak = 0; }
      else { s.streak = 0; s.fails = 0; }
      if (s.streak >= 3 && s.stage < STAGES.length - 1) { s.stage += 1; s.streak = 0; s.fails = 0; }
      else if (s.fails >= 2 && s.stage > 0) { s.stage -= 1; s.streak = 0; s.fails = 0; }
    }
  }
  return st;
}

// State of one chunk as of `now`: mastery m in [0,1], confidence in [0,1), days since last attempt, how due.
export function view(s, now) {
  if (!s) return { m: 0.5, conf: 0, seen: false, stage: 0, due: 0, elapsed: null, repeat: false, n: 0, free: 0, h: PARAMS.h0, R: null };
  const d = (now - s.last) / DAY;
  const r = Math.pow(2, -d / s.h);
  const a = 1 + (s.a - 1) * r, b = 1 + (s.b - 1) * r;
  const e = a + b - 2;
  // The stage the next attempt starts at: one lower once the memory has faded (replay applies the same rule).
  const stage = r < PARAMS.stageDecayR && s.stage > 0 ? s.stage - 1 : s.stage;
  return {
    m: a / (a + b), conf: e / (e + 3), seen: true, stage, R: r,
    due: d / s.h, elapsed: d, repeat: s.repeat, n: s.n, free: s.free ?? 0, h: s.h, lastErr: s.lastErr,
  };
}

// Priority: marks weight × (gap to target + uncertainty bonus) × how overdue × boost (a repeated error class, or an open slip).
export function priority(v, weight, slip = false) {
  const gap = Math.max(0, PARAMS.target - v.m);
  const unc = 1 - v.conf;
  const due = v.seen ? 1 + Math.min(2, v.due) : PARAMS.unseenDue;
  return weight * (gap + PARAMS.uncertaintyBonus * unc) * due * Math.max(v.repeat ? PARAMS.repeatBoost : 1, slip ? PARAMS.slipBoost : 1);
}

// Mastery per reference (e.g. per lexicon entry, which is one Atlas reaction), with the same model as chunks.
// `refOf(attempt)` names the reference or returns null. Returns { ref: { m, n } } for every reference tried.
export function refState(attempts, refOf, now = Date.now()) {
  const st = replay(attempts, refOf);
  return Object.fromEntries(Object.entries(st).map(([k, s]) => { const v = view(s, now); return [k, { m: Math.round(v.m * 100) / 100, n: v.n }]; }));
}

// Scope: which chunks the scheduler may pick. 'all'; an assessment id ('CA1', 'CA2', 'final'), which keeps chunks
// whose `scope` list (from the audits, added at build time) names it; or 'area:X', which keeps chunks whose id starts with X.
export function inScope(chunk, scope) {
  if (!scope || scope === 'all') return true;
  if (scope.startsWith('area:')) return chunk.id.startsWith(scope.slice(5));
  return (chunk.scope || []).includes(scope);
}

// Marks a chunk earns inside other chunks' questions. An item's `lex` tags name the lexicon entries its answer uses;
// each tagged entry's chunk, when it is not the item's own chunk, gets the item's marks shared equally among the
// chunks it tags. Only past-paper items carry `lex` (CM2031), so this reads the papers, not Claude's drills.
const usedCache = new WeakMap();
export function usedMarks(content) {
  if (usedCache.has(content)) return usedCache.get(content);
  const chunkOf = new Map((content.lexicon || []).map(e => [e.id, e.chunk]));
  const out = {};
  for (const it of content.items || []) {
    const others = [...new Set((it.lex || []).map(l => chunkOf.get(l)).filter(k => k && k !== it.chunk))];
    for (const k of others) out[k] = (out[k] || 0) + (it.marks || 0) / others.length;
  }
  usedCache.set(content, out);
  return out;
}

// Rank every chunk that has items. `content` = { modules: [{code, chunks: [{id, marks}]}], items: [...] }.
// Chunks outside `scope` are kept in the list (the index still shows them, faded) but get out: true and are never picked.
export function rank(content, attempts, now = Date.now(), moduleCode = null, scope = 'all') {
  const st = replay(attempts);
  const withItems = new Set(content.items.map(i => i.chunk));
  const slipGens = openGens(attempts, itemGens(content));
  const slipChunks = new Set(content.items.filter(i => slipGens.has(i.gen)).map(i => i.chunk));
  const used = usedMarks(content);
  const out = [];
  for (const mod of content.modules) {
    if (moduleCode && mod.code !== moduleCode) continue;
    // Weight: the chunk's own audited marks plus the marks it earns inside other questions (usedMarks).
    const worth = c => (c.marks || 1) + (used[`${mod.code}/${c.id}`] || 0);
    const max = Math.max(...mod.chunks.map(worth));
    for (const c of mod.chunks) {
      const key = `${mod.code}/${c.id}`;
      const v = view(st[key], now);
      const weight = Math.sqrt(worth(c) / max);
      const slip = slipChunks.has(key);
      const outOf = !inScope(c, scope);
      const p = withItems.has(key) && !outOf ? priority(v, weight, slip) : -1;
      // Floor: a chunk not tried for floorDays (or never) goes ahead of the rest, heaviest first.
      const stale = p >= 0 && (!v.seen || v.elapsed >= PARAMS.floorDays);
      out.push({ key, module: mod.code, chunk: c, v, weight, slip, stale, out: outOf, hasItems: withItems.has(key), p });
    }
  }
  return { list: out.sort((x, y) => (y.stale - x.stale) || y.p - x.p), state: st, slipGens };
}

// "Done today": the last mastery-moving attempt was under a day ago. elapsed = days since that attempt, so
// elapsed < 1 means within the last 24h, matching how view()/home.js already say "today". Timezone-independent
// (pure attempt-timestamp arithmetic). False for a never-seen chunk.
export const doneToday = v => (v.seen && v.elapsed != null && v.elapsed < 1);

// Chunks due for review now. Spacing is DERIVED from the memory half-life h, not stored as next-due dates:
// a chunk is due once at least one half-life has passed since its last mastery-moving attempt (view().due = d/h >= 1).
// Because view() depends only on the attempt timestamps, this queue is a pure function of the attempt log, so it is
// identical under any ordering of the attempts and survives export/import merge-by-id (duplicate ids removed) and
// attempts arriving from another device. No background timer is needed: the chunk simply resurfaces each day until a
// spaced success grows h. Returns in-scope, seen, has-items rows with due >= 1, most overdue first (due desc, then
// elapsed desc). Each row carries the rank() fields plus dueIn = (1 - due) * h days (<= 0 when overdue).
export function reviewQueue(content, attempts, now = Date.now(), moduleCode = null, scope = 'all') {
  const { list } = rank(content, attempts, now, moduleCode, scope);
  return list
    .filter(r => r.hasItems && !r.out && r.v.seen && r.v.due >= 1)
    .map(r => ({ ...r, dueIn: (1 - r.v.due) * r.v.h }))
    .sort((a, b) => b.v.due - a.v.due || b.v.elapsed - a.v.elapsed);
}

// Calibration: does the model's prediction come true? Each attempt logs `pred` (the chunk's mastery, the expected
// score, when the question was drawn) and `ret` (how fresh the memory was). Attempts on an unseen chunk carry no
// prediction. Returns the counts, bins of predicted against actual score, the Brier score of the model and of a
// constant guess (the overall mean), and success rates by the confidence tapped before the answer.
export const CALIBRATION_MIN = 100;
export function calibration(attempts) {
  const xs = attempts.filter(a => movesMastery(a) && typeof a.pred === 'number' && typeof a.score === 'number');
  const n = xs.length;
  const mean = n ? xs.reduce((t, a) => t + a.score, 0) / n : 0;
  const brier = n ? xs.reduce((t, a) => t + (a.pred - a.score) ** 2, 0) / n : null;
  const base = n ? xs.reduce((t, a) => t + (mean - a.score) ** 2, 0) / n : null;
  const bins = [0, 0.2, 0.4, 0.6, 0.8].map(lo => {
    const b = xs.filter(a => a.pred >= lo && (a.pred < lo + 0.2 || (lo === 0.8 && a.pred <= 1)));
    return { lo, hi: lo + 0.2, n: b.length, pred: b.length ? b.reduce((t, a) => t + a.pred, 0) / b.length : null, score: b.length ? b.reduce((t, a) => t + a.score, 0) / b.length : null };
  });
  const rated = attempts.filter(a => movesMastery(a) && a.conf);
  const conf = ['sure', 'unsure', 'guess'].map(c => { const r = rated.filter(a => a.conf === c); return { conf: c, n: r.length, full: r.length ? r.filter(a => a.score >= 0.8).length / r.length : null }; });
  return { n, mean, brier, base, bins, conf, rated: rated.length };
}

export const itemGens = content => Object.fromEntries(content.items.filter(i => i.gen).map(i => [i.id, i.gen]));

export function targetSecs(marks) { return Math.round(marks * PARAMS.secsPerMark); }
