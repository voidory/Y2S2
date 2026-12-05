// Skill model and scheduler. Pure functions, no DOM: tested in app/test/model.test.mjs.

import { openGens } from './slips.js';
//
// Each chunk carries:
//   - a Beta(a, b) estimate of the chance of scoring full marks on it;
//   - a memory half-life h (days). Evidence decays towards "unknown" with factor 2^(-elapsed/h).
//     A spaced success (score >= 0.8 after at least half a half-life) multiplies h by `grow`;
//     a failure (score < 0.5) multiplies it by `shrink`;
//   - a stage, from worked to timed. Three successes in a row at a stage move it up;
//     two failures in a row move it down.
// Evidence is weighted by stage: success with the worked example in view counts for less.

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
  secsPerMark: 36,  // CA pace: 60 min for 100 marks
};

const DAY = 864e5;

function fresh() {
  return { a: 1, b: 1, h: PARAMS.h0, last: null, stage: 0, streak: 0, fails: 0, n: 0, lastErr: null, repeat: false, lastItem: {} };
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
    if (s.last != null) {
      const d = (at.t - s.last) / DAY;
      const r = Math.pow(2, -d / s.h);
      s.a = 1 + (s.a - 1) * r;
      s.b = 1 + (s.b - 1) * r;
      if (at.score >= 0.8 && d >= 0.5 * s.h) s.h = Math.min(PARAMS.hmax, s.h * PARAMS.grow);
    }
    if (at.score < 0.5) s.h = Math.max(PARAMS.hmin, s.h * PARAMS.shrink);
    const w = PARAMS.stageWeight[at.stage ?? 2] ?? 1;
    s.a += w * at.score;
    s.b += w * (1 - at.score);
    s.n += 1;
    s.last = at.t;
    s.lastItem[at.item] = at.t;

    s.repeat = !!at.err && at.err === s.lastErr;
    s.lastErr = at.err || null;

    // Stage moves only count attempts made at the chunk's current stage.
    if (at.stage === s.stage) {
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
  if (!s) return { m: 0.5, conf: 0, seen: false, stage: 0, due: 0, elapsed: null, repeat: false, n: 0, h: PARAMS.h0 };
  const d = (now - s.last) / DAY;
  const r = Math.pow(2, -d / s.h);
  const a = 1 + (s.a - 1) * r, b = 1 + (s.b - 1) * r;
  const e = a + b - 2;
  return {
    m: a / (a + b), conf: e / (e + 3), seen: true, stage: s.stage,
    due: d / s.h, elapsed: d, repeat: s.repeat, n: s.n, h: s.h, lastErr: s.lastErr,
  };
}

// Priority: marks weight × (gap to target + uncertainty bonus) × how overdue × boost (a repeated error class, or an open slip).
export function priority(v, weight, slip = false) {
  const gap = Math.max(0, PARAMS.target - v.m);
  const unc = 1 - v.conf;
  const due = v.seen ? 1 + Math.min(2, v.due) : 1;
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

// Rank every chunk that has items. `content` = { modules: [{code, chunks: [{id, marks}]}], items: [...] }.
// Chunks outside `scope` are kept in the list (the index still shows them, faded) but get out: true and are never picked.
export function rank(content, attempts, now = Date.now(), moduleCode = null, scope = 'all') {
  const st = replay(attempts);
  const withItems = new Set(content.items.map(i => i.chunk));
  const slipGens = openGens(attempts, itemGens(content));
  const slipChunks = new Set(content.items.filter(i => slipGens.has(i.gen)).map(i => i.chunk));
  const out = [];
  for (const mod of content.modules) {
    if (moduleCode && mod.code !== moduleCode) continue;
    const max = Math.max(...mod.chunks.map(c => c.marks || 1));
    for (const c of mod.chunks) {
      const key = `${mod.code}/${c.id}`;
      const v = view(st[key], now);
      const weight = Math.sqrt((c.marks || 1) / max);
      const slip = slipChunks.has(key);
      const outOf = !inScope(c, scope);
      out.push({ key, module: mod.code, chunk: c, v, weight, slip, out: outOf, hasItems: withItems.has(key), p: withItems.has(key) && !outOf ? priority(v, weight, slip) : -1 });
    }
  }
  return { list: out.sort((x, y) => y.p - x.p), state: st, slipGens };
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

export const itemGens = content => Object.fromEntries(content.items.filter(i => i.gen).map(i => [i.id, i.gen]));

export function targetSecs(marks) { return Math.round(marks * PARAMS.secsPerMark); }
