// Stats: pattern detectors and the fixes they set up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { detect } from '../src/detect.js';
import { fixSpec, fixOf, sessionPick, triageStems, neighbours } from '../src/plan.js';
import { rank } from '../src/model.js';
import { mergePacks } from '../src/store.js';

const content = mergePacks(['cm2041', 'cm2031'].map(n => JSON.parse(readFileSync(new URL(`../content/${n}.json`, import.meta.url)))));
const DAY = 864e5, NOW = Date.UTC(2027, 0, 20, 12);
let id = 0;
const at = (chunk, t, o = {}) => ({ id: `a${id++}`, chunk, t, score: 1, stage: 2, marks: 1, item: 'x', ...o });
// Background: right answers spread over many chunks, once every 2-3 days each, at the independent stage.
function background(n = 40) {
  const keys = ['T1', 'T4', 'T5', 'K3', 'K6', 'S1'].map(k => `CM2041/${k}`);
  return Array.from({ length: n }, (_, i) => at(keys[i % keys.length], NOW - 25 * DAY + i * 0.55 * DAY, { score: i % 5 ? 1 : 0.5 }));
}
const kinds = r => r.flags.map(f => f.kind + (f.sub ? `:${f.sub}` : '')).sort();

test('silent below the warm-up, and background noise raises nothing', () => {
  const bg = background(40);
  assert.equal(detect(bg.slice(0, 39), NOW).active, false);
  assert.deepEqual(detect(bg.slice(0, 39), NOW).flags, []);
  const r = detect(bg, NOW);
  assert.equal(r.active, true);
  assert.deepEqual(r.flags, []);
});

test('each planted pattern is found, with its evidence', () => {
  const T3 = 'CM2041/T3', K1 = 'CM2041/K1', K4 = 'CM2041/K4', K5 = 'CM2041/K5', T2 = 'CM2041/T2';
  const xs = background(40);
  for (let i = 0; i < 4; i++) xs.push(at(T3, NOW - (10 - i) * DAY, { stage: 1 }), at(T3, NOW - (10 - i) * DAY + 3e6, { stage: 2, score: 0 }));
  // K1: right twice within hours, wrong after days
  for (let i = 0; i < 4; i++) {
    const d = NOW - (20 - 4 * i) * DAY;
    xs.push(at(K1, d, { score: i ? 0 : 1 }), at(K1, d + 36e5, {}), at(K1, d + 72e5, {}));
  }
  // K5 solved but not named; mixed up with K4
  for (let i = 0; i < 4; i++) xs.push(at(K5, NOW - (8 - i) * DAY), at(K5, NOW - (8 - i) * DAY + 1e5, { kind: 'triage', score: 0, picked: K4 }));
  // a J/kJ slip in two chunks
  xs.push(at('CM2041/T1', NOW - 3 * DAY, { score: 0, slip: 'any.x1000' }), at('CM2041/K3', NOW - 2 * DAY, { score: 0, slip: 'any.div1000' }), at('CM2041/T4', NOW - DAY, { score: 0, slip: 'any.x1000' }));
  // T2 right but slow
  for (let i = 0; i < 3; i++) xs.push(at(T2, NOW - (6 - i) * DAY, { stage: 3, err: 'time' }));
  const r = detect(xs, NOW);
  assert.deepEqual(kinds(r), ['confusion', 'decay', 'habit', 'scaffold', 'slow', 'spot:spot']);
  const conf = r.flags.find(f => f.kind === 'confusion');
  assert.deepEqual(conf.chunks, [K4, K5]);
  assert.equal(conf.evidence[0][1].length, 4);
  // thresholds: needing 5 per side silences the 4-and-4 comparisons
  assert.ok(!kinds(detect(xs, NOW, { minSide: 5 })).includes('scaffold'));
  // dismissed stays dismissed
  const key = r.flags.find(f => f.kind === 'slow').key;
  assert.ok(!kinds(detect(xs, NOW, { dismissed: [key] })).includes('slow'));
  // the old lattice's `guess` field counts as a pick
  const old = xs.map(a => (a.picked ? { ...a, guess: a.picked, picked: undefined } : a));
  assert.ok(kinds(detect(old, NOW)).includes('confusion'));
});

test('every fix sets up a session the content can fill', () => {
  const f = (kind, chunks, o = {}) => ({ kind, chunks, key: kind, ...o });
  const cases = [f('scaffold', ['CM2041/T3']), f('decay', ['CM2041/K1']), f('spot', ['CM2041/K5'], { sub: 'spot' }), f('spot', ['CM2041/K5'], { sub: 'solve' }),
    f('confusion', ['CM2041/K4', 'CM2041/K5']), f('habit', ['CM2041/T1', 'CM2041/K3'], { slip: 'any.x1000' }), f('slow', ['CM2041/T2']), f('scaffold', ['CM2031/I1'])];
  for (const fl of cases) {
    const spec = fixSpec(fl, content);
    assert.ok(fixOf(fl).label && spec.plan, fl.kind);
    if (spec.mode === 'triage') {
      const stems = triageStems(content, spec);
      assert.equal(stems.length, spec.n, fl.kind);
      assert.ok(stems.every(s => spec.chunks.includes(s.chunk)));
      for (let i = 1; i < stems.length; i++) assert.notEqual(stems[i].chunk, stems[i - 1].chunk);
      continue;
    }
    const ss = { picks: [], skipped: new Set() };
    let p;
    while ((p = sessionPick(content, [], spec, ss, NOW))) ss.picks.push({ key: p.key, item: p.item.id, stage: p.stage });
    assert.equal(ss.picks.length, spec.n, fl.kind);
    if (spec.seq) assert.deepEqual(ss.picks.map(x => x.key), Array.from({ length: spec.n }, (_, i) => spec.seq[i % spec.seq.length]));
    if (spec.items) assert.ok(ss.picks.every(x => spec.items.includes(x.item)));
    if (fl.kind === 'slow') assert.ok(ss.picks.every(x => x.stage === 3));
    if (fl.sub === 'solve') assert.deepEqual(ss.picks.map(x => x.stage), [0, 0, 1, 1, 1]);
  }
});

test('the decay fix tags a review session and still yields exactly one pick', () => {
  const spec = fixSpec({ kind: 'decay', chunks: ['CM2041/K1'], key: 'decay' }, content);
  assert.equal(spec.n, 1);
  assert.equal(spec.review, true);
  const ss = { picks: [], skipped: new Set() };
  let p, picks = 0;
  while ((p = sessionPick(content, [], spec, ss, NOW))) { ss.picks.push({ key: p.key, item: p.item.id }); picks++; }
  assert.equal(picks, 1, 'decay runs one question now');
});

test('same-day guard: the scheduler avoids a today-chunk when another is free, but a fix/manual choice overrides it', () => {
  // K1 fails several times TODAY (big mastery gap, elapsed < 1) so it ranks first by raw priority, while the other
  // K chunks were answered right a few days ago. Without the guard the scheduler would hand K1 again the same day.
  const attempts = [];
  for (const k of ['K2', 'K3', 'K4', 'K5', 'K6', 'K7']) for (let i = 0; i < 4; i++) attempts.push(at(`CM2041/${k}`, NOW - (3 - i * 0.5) * DAY, { score: 1 }));
  for (let i = 0; i < 4; i++) attempts.push(at('CM2041/K1', NOW - (0.5 - i * 0.1) * DAY, { score: 0 }));
  // Sanity: raw rank really does put the today chunk first, so the guard is what moves it.
  const rawTop = rank(content, attempts, NOW, 'CM2041', 'area:K').list.filter(r => r.hasItems && !r.out)[0];
  assert.equal(rawTop.key, 'CM2041/K1', 'the today chunk ranks first by raw priority');
  assert.ok(rawTop.v.elapsed < 1, 'and it was attempted today');
  // scheduler/scope-driven path (no explicit chunks/seq): the guard must send it to another in-scope chunk
  const sched = sessionPick(content, attempts, { mode: 'solve', code: 'CM2041', scope: 'area:K' }, { picks: [] }, NOW);
  assert.notEqual(sched.key, 'CM2041/K1', 'guard de-prioritises the chunk done today while another is available');
  // explicit chunks of only the today chunk: the user chose it, guard does NOT apply — the pick still comes back
  const onlyToday = sessionPick(content, attempts, { mode: 'solve', code: 'CM2041', chunks: ['CM2041/K1'] }, { picks: [] }, NOW);
  assert.equal(onlyToday.key, 'CM2041/K1', 'an explicit chunk choice overrides the guard');
  // fix spec (seq) of the today chunk: hard override, a pick comes back
  const fix = sessionPick(content, attempts, { mode: 'solve', code: 'CM2041', seq: ['CM2041/K1'], n: 1 }, { picks: [] }, NOW);
  assert.equal(fix.key, 'CM2041/K1', 'a fix sequence overrides the guard');
});

test('sessions: scope, order, interleaving and length', () => {
  const spec = { mode: 'solve', code: 'CM2041', scope: 'area:K', order: 'inter', n: 8 };
  const ss = { picks: [], skipped: new Set() };
  let p;
  while ((p = sessionPick(content, [], spec, ss, NOW))) ss.picks.push({ key: p.key, item: p.item.id });
  assert.equal(ss.picks.length, 8);
  assert.ok(ss.picks.every(x => x.key.startsWith('CM2041/K')), 'area scope keeps kinetics');
  for (let i = 1; i < 8; i++) assert.notEqual(ss.picks[i].key, ss.picks[i - 1].key);
  assert.ok(neighbours(content, 'CM2041/T3').every(k => k.startsWith('CM2041/T')));
});
