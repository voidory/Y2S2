/* Pattern detectors: read the attempt log and flag patterns that often go with not having learnt something yet.
   Each pattern needs enough attempts on BOTH sides of its comparison, and nothing runs until the log holds
   `minTotal` attempts in all (the warm-up). Every flag carries its evidence and one fix. Pure functions, no DOM,
   so the same file runs in the page and in Node (tested in test_detect.mjs). These are proxies, Claude's judgement:
   the mocks decide which ones are worth keeping. */
(function (root) {
  'use strict';
  const HOUR = 36e5, DAY = 864e5;
  const DEFAULTS = { minTotal: 40, minSide: 3, window: 12, hi: 0.75, lo: 0.4, massedH: 6, spacedD: 2, days: 30 };
  const NO_MASTERY = new Set(['triage', 'map']);
  const acc = (xs) => (xs.length ? xs.filter((a) => a.score >= 0.8).length / xs.length : null);
  const mark = (a) => (a.score >= 0.8 ? '●' : '○');
  const when = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

  // the detectors, each over one chunk's attempts (or the whole log), returning flags
  const DETECTORS = [
    {
      id: 'scaffold', name: 'Right with help, wrong without',
      needs: (o) => `${o.minSide} attempts with help (worked or guided) and ${o.minSide} without, on one chunk`,
      run(byChunk, o) {
        const out = [];
        for (const [k, xs] of byChunk) {
          const last = xs.filter((a) => !NO_MASTERY.has(a.kind)).slice(-o.window);
          const g = last.filter((a) => a.stage <= 1), s = last.filter((a) => a.stage >= 2);
          if (g.length < o.minSide || s.length < o.minSide) continue;
          const ga = acc(g), sa = acc(s);
          if (ga >= o.hi && sa <= o.lo) out.push({ chunks: [k], strength: ga - sa,
            says: 'The method may still lean on the scaffold: the hint or worked example is doing part of the work.',
            evidence: [['with help', g], ['without', s]],
            fix: { label: 'Drill it without help', plan: 'five questions at the independent stage, hints hidden, mixed with two neighbouring chunks' } });
        }
        return out;
      },
    },
    {
      id: 'decay', name: 'Right on the day, gone a few days later',
      needs: (o) => `${o.minSide} repeats within ${o.massedH} h of the last try and ${o.minSide} after ${o.spacedD}+ days, on one chunk`,
      run(byChunk, o) {
        const out = [];
        for (const [k, xs] of byChunk) {
          const m = xs.filter((a) => !NO_MASTERY.has(a.kind)), massed = [], spaced = [];
          for (let i = 1; i < m.length; i++) { const gap = m[i].t - m[i - 1].t; if (gap < o.massedH * HOUR) massed.push(m[i]); else if (gap >= o.spacedD * DAY) spaced.push(m[i]); }
          if (massed.length < o.minSide || spaced.length < o.minSide) continue;
          const ma = acc(massed), sa = acc(spaced);
          if (ma >= o.hi && sa <= o.lo) out.push({ chunks: [k], strength: ma - sa,
            says: 'Repeating it the same day works; it has not lasted yet. Same-day repeats feel like learning but mostly test short-term memory.',
            evidence: [['same day', massed], ['days later', spaced]],
            fix: { label: 'Space it out', plan: 'one question a day for four days, and no second try on the same day' } });
        }
        return out;
      },
    },
    {
      id: 'spot', name: 'Can do it, can’t spot it (or the reverse)',
      needs: (o) => `${o.minSide} triage answers and ${o.minSide} solved attempts, on one chunk`,
      run(byChunk, o) {
        const out = [];
        for (const [k, xs] of byChunk) {
          const tri = xs.filter((a) => a.kind === 'triage').slice(-o.window), sol = xs.filter((a) => !NO_MASTERY.has(a.kind)).slice(-o.window);
          if (tri.length < o.minSide || sol.length < o.minSide) continue;
          const ta = acc(tri), sa = acc(sol);
          if (ta <= o.lo && sa >= o.hi - 0.05) out.push({ chunks: [k], strength: sa - ta, sub: 'spot',
            says: 'You solve it when you know which chunk it is, but you do not recognise it from the question. In the exam nobody tells you: that is a selection error waiting to happen.',
            evidence: [['solved', sol], ['named in triage', tri]],
            fix: { label: 'Triage drill', plan: 'ten question stems from this chunk and the ones it gets mistaken for; name the chunk, solve nothing' } });
          else if (ta >= o.hi && sa <= o.lo) out.push({ chunks: [k], strength: ta - sa, sub: 'solve',
            says: 'You recognise the question but cannot carry the method through: recall or execution, not selection.',
            evidence: [['named in triage', tri], ['solved', sol]],
            fix: { label: 'Back to worked, then guided', plan: 'two worked examples, then three guided questions with the intermediate steps' } });
        }
        return out;
      },
    },
    {
      id: 'confusion', name: 'Two chunks you mix up',
      needs: (o) => `${o.minSide} triage mix-ups between the same two chunks (either way round)`,
      run(byChunk, o, all) {
        const pairs = new Map();
        all.filter((a) => a.kind === 'triage' && a.picked && a.picked !== a.chunk).forEach((a) => { const key = [a.chunk, a.picked].sort().join('|'); if (!pairs.has(key)) pairs.set(key, []); pairs.get(key).push(a); });
        return [...pairs].filter(([, xs]) => xs.length >= o.minSide).map(([key, xs]) => ({ chunks: key.split('|'), strength: Math.min(1, xs.length / (2 * o.minSide)),
          says: 'These two are being told apart by surface features. A side-by-side drill on what distinguishes them usually fixes it faster than more practice on either.',
          evidence: [['mix-ups', xs.map((a) => ({ ...a, score: 0, note: `${a.chunk.split('/')[1]} taken for ${a.picked.split('/')[1]}` }))]],
          fix: { label: 'Contrast drill', plan: 'six stems, three from each, shown side by side; say what tells them apart' } }));
      },
    },
    {
      id: 'habit', name: 'The same slip in different chunks',
      needs: (o) => `${o.minSide} matches of one named slip, in at least two chunks, within ${o.days} days`,
      run(byChunk, o, all, now) {
        const by = new Map();
        all.filter((a) => a.slip && now - a.t <= o.days * DAY).forEach((a) => { if (!by.has(a.slip)) by.set(a.slip, []); by.get(a.slip).push(a); });
        return [...by].filter(([, xs]) => xs.length >= o.minSide && new Set(xs.map((a) => a.chunk)).size >= 2).map(([slip, xs]) => ({ chunks: [...new Set(xs.map((a) => a.chunk))], strength: Math.min(1, xs.length / (2 * o.minSide)), slip,
          says: 'A habit, not a gap in one topic: the same mistake turns up wherever the step appears.',
          evidence: [['matched', xs]],
          fix: { label: 'One check across chunks', plan: 'six quick items from these chunks where this slip can happen; check the step before the answer' } }));
      },
    },
    {
      id: 'slow', name: 'Right, but too slow for the exam',
      needs: (o) => `${o.minSide} attempts marked right-but-slow among the last ${o.window} on one chunk`,
      run(byChunk, o) {
        const out = [];
        for (const [k, xs] of byChunk) {
          const last = xs.filter((a) => !NO_MASTERY.has(a.kind)).slice(-o.window), slow = last.filter((a) => a.err === 'time');
          if (slow.length >= o.minSide) out.push({ chunks: [k], strength: slow.length / last.length,
            says: 'The method is there; fluency is not yet. In a 60-minute CA this costs the last question.',
            evidence: [['right but slow', slow]],
            fix: { label: 'Timed set', plan: 'four questions at the timed stage, at CA pace' } });
        }
        return out;
      },
    },
  ];

  function detect(attempts, now, opt = {}) {
    const o = { ...DEFAULTS, ...opt };
    const all = attempts.filter((a) => a.t <= now).sort((a, b) => a.t - b.t);
    const status = DETECTORS.map((d) => ({ id: d.id, name: d.name, needs: d.needs(o) }));
    if (all.length < o.minTotal) return { active: false, total: all.length, need: o.minTotal, flags: [], status, o };
    const byChunk = new Map();
    all.forEach((a) => { if (!byChunk.has(a.chunk)) byChunk.set(a.chunk, []); byChunk.get(a.chunk).push(a); });
    const dismissed = new Set(o.dismissed || []);
    const flags = DETECTORS.flatMap((d) => d.run(byChunk, o, all, now).map((f) => ({ ...f, kind: d.id, name: d.name, key: `${d.id}:${f.sub || ''}:${f.chunks.join('+')}${f.slip ? ':' + f.slip : ''}` })))
      .filter((f) => !dismissed.has(f.key)).sort((a, b) => b.strength - a.strength);
    status.forEach((s) => { s.count = flags.filter((f) => f.kind === s.id).length; });
    return { active: true, total: all.length, need: o.minTotal, flags, status, o };
  }
  root.Detect = { detect, DETECTORS, DEFAULTS, mark, when, acc };
})(typeof window !== 'undefined' ? window : globalThis);
