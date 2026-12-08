// Sessions: what a practice or triage session draws, in what order, at what stage. Pure functions, no DOM:
// tested in app/test/plan.test.mjs.
//
// A spec describes a session:
//   mode   'solve' (practice items) | 'triage' (name each question's chunk, solve nothing)
//   code   module code; scope as in model.js inScope
//   chunks chunk keys to draw from (null = every chunk in scope); seq = an explicit chunk per question
//   order  'sched' (the scheduler's priority) | 'weak' | 'due' | 'inter' (chunks take turns)
//   n      questions (Infinity = until stopped); stage = fixed stage, or a list (one per question), or null (the chunk's own)
//   items  item ids allowed (null = all); label, plan = what Stats set it up for (shown as a banner)

import { rank, doneToday } from './model.js';

export const ORDERS = [
  ['sched', 'the scheduler’s order', 'marks × gap to target × how overdue'],
  ['weak', 'weakest first', 'lowest mastery first'],
  ['inter', 'interleaved', 'chunks take turns'],
  ['due', 'most overdue first', 'longest since you last tried'],
];

// Order the candidate rows (from model.js rank) for the next pick.
function ordered(rows, order, counts) {
  const r = [...rows];
  if (order === 'weak') r.sort((a, b) => (a.v.seen ? a.v.m : 0) - (b.v.seen ? b.v.m : 0) || b.p - a.p);
  else if (order === 'due') r.sort((a, b) => (b.v.seen ? b.v.elapsed : Infinity) - (a.v.seen ? a.v.elapsed : Infinity) || b.p - a.p);
  else if (order === 'inter') r.sort((a, b) => (counts[a.key] || 0) - (counts[b.key] || 0) || b.p - a.p);
  return r; // 'sched': rank's order already
}

// Past-paper items are scarce and are the real test, so the stage decides who goes first. At independent and timed:
// unseen past-paper items, then any unseen item, then the least recently seen. At worked and guided: Claude-written
// and generated items first. A past-paper item is never served at worked (its model answer would be read before any
// attempt): a scheduler-chosen worked stage becomes guided for it. An explicit stage in the spec is left alone.
export const isPast = it => /\(past paper\)\s*$/.test(it.source || '');

// The next question of a solve session, or null when the session is complete or nothing fits.
// `ss` = { picks: [{ key, item }] made so far, skipped?: Set of item ids }. The last pick's chunk is avoided when
// there is another choice (interleaving).
export function sessionPick(content, attempts, spec, ss, now = Date.now()) {
  const done = ss.picks.length;
  if (done >= (spec.n ?? Infinity)) return null;
  const { list, state, slipGens } = rank(content, attempts, now, spec.code || null, spec.chunks || spec.seq ? 'all' : spec.scope || 'all');
  const skipped = ss.skipped || new Set();
  const itemsOf = (key, skip) => content.items.filter(i => i.chunk === key && (!spec.items || spec.items.includes(i.id)) && !(skip && skipped.has(i.id)));
  const candidates = skip => {
    let rows = list.filter(r => r.hasItems && !r.out && itemsOf(r.key, skip).length);
    if (spec.seq) rows = rows.filter(r => r.key === spec.seq[done % spec.seq.length]);
    else if (spec.chunks) rows = rows.filter(r => spec.chunks.includes(r.key));
    return rows;
  };
  // Skipped items are set aside, so repeated skips walk down the list; when everything is skipped, start over.
  let skip = true, rows = candidates(true);
  if (!rows.length && skipped.size) { skip = false; rows = candidates(false); }
  if (!rows.length) return null;
  const counts = {};
  for (const p of ss.picks) counts[p.key] = (counts[p.key] || 0) + 1;
  const last = ss.picks.at(-1)?.key;
  const sorted = ordered(rows, spec.order || 'sched', counts);
  // Same-day guard (soft): on scheduler/scope-driven sessions, de-prioritise chunks already attempted today so the
  // scheduler does not hand the same chunk twice in a day while another in-scope chunk is free. Not applied when the
  // user picked the chunks explicitly (spec.chunks) or a fix fixed the sequence (spec.seq): that choice is a hard
  // override. "Today" = v.elapsed < 1, the same attempt-timestamp test view()/home.js use. Timezone-independent.
  const guard = !spec.seq && !spec.chunks;
  const fresh = guard ? sorted.filter(r => !doneToday(r.v)) : sorted;
  const pool = fresh.length ? fresh : sorted; // if everything was done today, pick anyway rather than stall
  const choice = pool.find(r => r.key !== last) || pool[0];
  const used = new Set(ss.picks.map(p => p.item));
  const seen = state[choice.key]?.lastItem || {};
  let st = Array.isArray(spec.stage) ? spec.stage[Math.min(done, spec.stage.length - 1)] : spec.stage ?? choice.v.stage;
  // Within the chunk: not yet used this session, then by stage (above), then items that can show an open slip,
  // then least recently seen.
  const tier = it => (st >= 2 ? (isPast(it) && !(it.id in seen) ? 0 : it.id in seen ? 2 : 1) : isPast(it) ? 1 : 0);
  const items = itemsOf(choice.key, skip).sort((x, y) => (used.has(x.id) - used.has(y.id)) || tier(x) - tier(y) || (slipGens.has(y.gen) - slipGens.has(x.gen)) || (seen[x.id] ?? 0) - (seen[y.id] ?? 0));
  if (st === 0 && spec.stage == null && isPast(items[0])) st = 1;
  return { ...choice, item: items[0], stage: st };
}

// Stems for a triage round: items drawn across the spec's chunks, never the same chunk twice running.
// `weight` (a chunk key) gets about half the stems. `rand` returns [0, 1).
export function triageStems(content, spec, rand = Math.random) {
  const keys = new Set(spec.chunks || content.items.filter(i => !spec.code || i.chunk.startsWith(`${spec.code}/`)).map(i => i.chunk));
  const pool = content.items.filter(i => keys.has(i.chunk));
  if (new Set(pool.map(i => i.chunk)).size < 2) return [];
  const n = Number.isFinite(spec.n) ? spec.n : 10;
  const out = [];
  const byChunk = {};
  for (const it of pool) (byChunk[it.chunk] ??= []).push(it);
  const chunkKeys = Object.keys(byChunk);
  while (out.length < n) {
    const prev = out.at(-1)?.chunk;
    let key;
    if (spec.weight && byChunk[spec.weight] && prev !== spec.weight && rand() < 0.5) key = spec.weight;
    else { const opts = chunkKeys.filter(k => k !== prev); key = opts[Math.floor(rand() * opts.length)]; }
    const its = byChunk[key];
    out.push(its[Math.floor(rand() * its.length)]);
  }
  return out;
}

// Up to `n` other chunks with items in the same area, nearest in the module's order first.
export function neighbours(content, key, n = 2) {
  const [code, id] = key.split('/');
  const mod = content.modules.find(m => m.code === code);
  if (!mod) return [];
  const withItems = new Set(content.items.map(i => i.chunk));
  const ids = mod.chunks.map(c => c.id);
  const at = ids.indexOf(id);
  return mod.chunks.filter(c => c.id !== id && c.id[0] === id[0] && withItems.has(`${code}/${c.id}`))
    .sort((a, b) => Math.abs(ids.indexOf(a.id) - at) - Math.abs(ids.indexOf(b.id) - at)).slice(0, n).map(c => `${code}/${c.id}`);
}

// The fix each finding offers (detect.js): a label, the plan in words, and the session spec that carries it out.
export const FIXES = {
  scaffold: { label: 'Drill it without help', plan: 'five questions at the independent stage, no hints, mixed with two neighbouring chunks' },
  decay: { label: 'Space it out', plan: 'one question now; it then returns to your due reviews each following day until the spacing sticks' },
  'spot:spot': { label: 'Triage drill', plan: 'ten question stems from this chunk and its neighbours; name the chunk, solve nothing' },
  'spot:solve': { label: 'Back to worked, then guided', plan: 'two worked examples, then three guided questions with the intermediate steps' },
  confusion: { label: 'Contrast drill', plan: 'six stems, three from each chunk; name which one each belongs to' },
  habit: { label: 'One check across chunks', plan: 'six questions from these chunks where this slip can happen; check that step before the answer' },
  slow: { label: 'Timed set', plan: 'four questions at the timed stage, at CA pace' },
};
export const fixOf = f => FIXES[f.kind === 'spot' ? `spot:${f.sub}` : f.kind];

export function fixSpec(f, content) {
  const k = f.chunks[0], code = k.split('/')[0];
  const fx = fixOf(f);
  const base = { code, label: `${fx.label} · ${f.chunks.map(c => c.split('/')[1]).join(', ')}`, plan: fx.plan, order: 'sched', fix: f.key };
  const nb = neighbours(content, k);
  switch (f.kind === 'spot' ? `spot:${f.sub}` : f.kind) {
    case 'scaffold': return { ...base, mode: 'solve', seq: [k, nb[0] || k, k, nb[1] || k, k], n: 5, stage: 2 };
    // One question now; the follow-ups are derived, not stored — the chunk resurfaces in reviewQueue (model.js) on
    // each later day (elapsed >= 1) until spaced successes grow its half-life. `review: true` tags the session so the
    // UI can say "come back tomorrow". Stays n:1 (the app cannot act in the background).
    case 'decay': return { ...base, mode: 'solve', seq: [k], n: 1, stage: null, review: true };
    case 'spot:spot': return { ...base, mode: 'triage', chunks: [k, ...neighbours(content, k, 3)], weight: k, n: 10 };
    case 'spot:solve': return { ...base, mode: 'solve', seq: [k], n: 5, stage: [0, 0, 1, 1, 1] };
    case 'confusion': return { ...base, mode: 'triage', chunks: f.chunks, n: 6 };
    case 'habit': {
      const gen = f.slip.startsWith('any.') ? null : f.slip.split('.')[0];
      const items = content.items.filter(i => f.chunks.includes(i.chunk) && i.type === 'numeric' && (!gen || i.gen === gen)).map(i => i.id);
      return { ...base, mode: 'solve', chunks: f.chunks, items, order: 'inter', n: 6, stage: 2 };
    }
    case 'slow': return { ...base, mode: 'solve', seq: [k], n: 4, stage: 3 };
    default: return { ...base, mode: 'solve', chunks: f.chunks, n: 5 };
  }
}

