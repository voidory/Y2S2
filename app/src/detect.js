// Pattern detectors (Stats). Each reads the attempt log and flags a pattern that often goes with something not yet
// learnt. Nothing runs until the log holds `minTotal` attempts (the warm-up), and each comparison needs `minSide`
// attempts on both sides. Every flag carries its evidence and one fix (see plan.js fixSpec).
// These are proxies chosen by Claude from general findings on scaffolding, spacing and overconfidence; none is
// validated against this user's marks. After each mock, keep the ones that predicted lost marks.
// Pure functions, no DOM: tested in app/test/detect.test.mjs. Ported from app/prototypes/round7/shared/detect.js.

import { NO_MASTERY } from './model.js';

const HOUR = 36e5, DAY = 864e5;
export const DETECT_DEFAULTS = { minTotal: 40, minSide: 3, window: 12, hi: 0.75, lo: 0.4, massedH: 6, spacedD: 2, days: 30 };
const solved = a => !NO_MASTERY.has(a.kind);
const acc = xs => (xs.length ? xs.filter(a => a.score >= 0.8).length / xs.length : null);
// What a triage answer named: `picked` (since the round 7 rebuild) or `guess` (the old lattice).
export const pickedOf = a => a.picked ?? a.guess ?? null;
// J vs kJ in either direction is one habit.
const slipGroup = k => (k === 'any.div1000' ? 'any.x1000' : k);

export const DETECTORS = [
  {
    id: 'scaffold', name: 'Right with help, wrong without',
    needs: o => `${o.minSide} attempts with help (worked or guided) and ${o.minSide} without, on one chunk`,
    run(byChunk, o) {
      const out = [];
      for (const [k, xs] of byChunk) {
        const last = xs.filter(solved).slice(-o.window);
        const g = last.filter(a => (a.stage ?? 2) <= 1), s = last.filter(a => (a.stage ?? 2) >= 2);
        if (g.length < o.minSide || s.length < o.minSide) continue;
        const ga = acc(g), sa = acc(s);
        if (ga >= o.hi && sa <= o.lo) out.push({ chunks: [k], strength: ga - sa,
          says: 'The method may still lean on the scaffold: the hint or worked example is doing part of the work.',
          evidence: [['with help', g], ['without', s]] });
      }
      return out;
    },
  },
  {
    id: 'decay', name: 'Right on the day, gone a few days later',
    needs: o => `${o.minSide} repeats within ${o.massedH} h of the last try and ${o.minSide} after ${o.spacedD}+ days, on one chunk`,
    run(byChunk, o) {
      const out = [];
      for (const [k, xs] of byChunk) {
        const m = xs.filter(solved), massed = [], spaced = [];
        for (let i = 1; i < m.length; i++) {
          const gap = m[i].t - m[i - 1].t;
          if (gap < o.massedH * HOUR) massed.push(m[i]); else if (gap >= o.spacedD * DAY) spaced.push(m[i]);
        }
        if (massed.length < o.minSide || spaced.length < o.minSide) continue;
        const ma = acc(massed), sa = acc(spaced);
        if (ma >= o.hi && sa <= o.lo) out.push({ chunks: [k], strength: ma - sa,
          says: 'Repeating it the same day works; it has not lasted yet. Same-day repeats feel like learning but mostly test short-term memory.',
          evidence: [['same day', massed], ['days later', spaced]] });
      }
      return out;
    },
  },
  {
    id: 'spot', name: 'Can do it, can’t spot it (or the reverse)',
    needs: o => `${o.minSide} triage answers and ${o.minSide} solved attempts, on one chunk`,
    run(byChunk, o) {
      const out = [];
      for (const [k, xs] of byChunk) {
        const tri = xs.filter(a => a.kind === 'triage').slice(-o.window), sol = xs.filter(solved).slice(-o.window);
        if (tri.length < o.minSide || sol.length < o.minSide) continue;
        const ta = acc(tri), sa = acc(sol);
        if (ta <= o.lo && sa >= o.hi - 0.05) out.push({ chunks: [k], strength: sa - ta, sub: 'spot',
          says: 'You solve it when you know which chunk it is, but you do not recognise it from the question. In the exam nobody tells you: that is a selection error waiting to happen.',
          evidence: [['solved', sol], ['named in triage', tri]] });
        else if (ta >= o.hi && sa <= o.lo) out.push({ chunks: [k], strength: ta - sa, sub: 'solve',
          says: 'You recognise the question but cannot carry the method through: recall or execution, not selection.',
          evidence: [['named in triage', tri], ['solved', sol]] });
      }
      return out;
    },
  },
  {
    id: 'confusion', name: 'Two chunks you mix up',
    needs: o => `${o.minSide} triage mix-ups between the same two chunks (either way round)`,
    run(byChunk, o, all) {
      const pairs = new Map();
      for (const a of all) {
        const p = pickedOf(a);
        if (a.kind !== 'triage' || !p || p === a.chunk) continue;
        const key = [a.chunk, p].sort().join('|');
        if (!pairs.has(key)) pairs.set(key, []);
        pairs.get(key).push(a);
      }
      return [...pairs].filter(([, xs]) => xs.length >= o.minSide).map(([key, xs]) => ({
        chunks: key.split('|'), strength: Math.min(1, xs.length / (2 * o.minSide)),
        says: 'These two are being told apart by surface features. A side-by-side drill on what distinguishes them usually fixes it faster than more practice on either.',
        evidence: [['mix-ups', xs.map(a => ({ ...a, score: 0, note: `${a.chunk.split('/')[1]} taken for ${pickedOf(a).split('/')[1]}` }))]],
      }));
    },
  },
  {
    id: 'habit', name: 'The same slip in different chunks',
    needs: o => `${o.minSide} matches of one named slip, in at least two chunks, within ${o.days} days`,
    run(byChunk, o, all, now) {
      const by = new Map();
      for (const a of all) {
        if (!a.slip || now - a.t > o.days * DAY) continue;
        const k = slipGroup(a.slip);
        if (!by.has(k)) by.set(k, []);
        by.get(k).push(a);
      }
      return [...by].filter(([, xs]) => xs.length >= o.minSide && new Set(xs.map(a => a.chunk)).size >= 2).map(([slip, xs]) => ({
        chunks: [...new Set(xs.map(a => a.chunk))], strength: Math.min(1, xs.length / (2 * o.minSide)), slip,
        says: 'A habit, not a gap in one topic: the same mistake turns up wherever the step appears.',
        evidence: [['matched', xs]],
      }));
    },
  },
  {
    id: 'slow', name: 'Right, but too slow for the exam',
    needs: o => `${o.minSide} attempts marked right-but-slow among the last ${o.window} on one chunk`,
    run(byChunk, o) {
      const out = [];
      for (const [k, xs] of byChunk) {
        const last = xs.filter(solved).slice(-o.window), slow = last.filter(a => a.err === 'time');
        if (slow.length >= o.minSide) out.push({ chunks: [k], strength: slow.length / last.length,
          says: 'The method is there; fluency is not yet. In a 60-minute CA this costs the last question.',
          evidence: [['right but slow', slow]] });
      }
      return out;
    },
  },
];

// `dismissed`: flag keys the user marked "not useful". They stay hidden (and are kept for the mock check).
export function detect(attempts, now = Date.now(), opt = {}) {
  const o = { ...DETECT_DEFAULTS, ...opt };
  const all = attempts.filter(a => a.t <= now).sort((a, b) => a.t - b.t);
  const status = DETECTORS.map(d => ({ id: d.id, name: d.name, needs: d.needs(o), count: 0 }));
  if (all.length < o.minTotal) return { active: false, total: all.length, need: o.minTotal, flags: [], status, o };
  const byChunk = new Map();
  for (const a of all) { if (!byChunk.has(a.chunk)) byChunk.set(a.chunk, []); byChunk.get(a.chunk).push(a); }
  const dismissed = new Set(o.dismissed || []);
  const flags = DETECTORS.flatMap(d => d.run(byChunk, o, all, now).map(f => ({ ...f, kind: d.id, name: d.name,
    key: `${d.id}:${f.sub || ''}:${f.chunks.join('+')}${f.slip ? `:${f.slip}` : ''}` })))
    .filter(f => !dismissed.has(f.key)).sort((a, b) => b.strength - a.strength);
  for (const s of status) s.count = flags.filter(f => f.kind === s.id).length;
  return { active: true, total: all.length, need: o.minTotal, flags, status, o };
}
