import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CALIBRATION_MIN, PARAMS, calibration, replay, view, rank, reviewQueue, doneToday } from '../src/model.js';
import { sessionPick } from '../src/plan.js';
import { generate, GENS, markNumeric, sigFigs, fill, unfilled } from '../src/gen.js';
import { mergePacks } from '../src/store.js';

const DAY = 864e5;
const pack = JSON.parse(readFileSync(new URL('../content/cm2041.json', import.meta.url)));
const content = mergePacks([pack]);
const A = (chunk, t, score, stage = 2, err = null, item = 'x') => ({ id: `${chunk}${t}${Math.random()}`, chunk, item, t, score, stage, err });

test('successes raise mastery, failures lower it', () => {
  const t0 = 1e12;
  const good = view(replay([A('c', t0, 1, 2, null, 'a'), A('c', t0 + DAY, 1, 2, null, 'b'), A('c', t0 + 3 * DAY, 1, 2, null, 'c')]).c, t0 + 3 * DAY);
  const bad = view(replay([A('c', t0, 0), A('c', t0 + DAY, 0)]).c, t0 + DAY);
  assert.ok(good.m > 0.7 && bad.m < 0.35, `${good.m} ${bad.m}`);
});

// The evidence rules (reports/spacing-review_v1_2026-12-05.md).
const hAfter = (...xs) => replay(xs).c.h;
test('only unassisted spaced successes grow the half-life', () => {
  const t0 = 1e12;
  assert.equal(hAfter(A('c', t0, 1, 0, null, 'a'), A('c', t0 + 2 * DAY, 1, 0, null, 'b')), PARAMS.h0, 'worked');
  assert.equal(hAfter(A('c', t0, 1, 1, null, 'a'), A('c', t0 + 2 * DAY, 1, 1, null, 'b')), PARAMS.h0, 'guided');
  assert.ok(hAfter(A('c', t0, 1, 2, null, 'a'), A('c', t0 + 2 * DAY, 1, 2, null, 'b')) > PARAMS.h0, 'independent');
  const guess = { ...A('c', t0 + 2 * DAY, 1, 2, null, 'b'), conf: 'guess' };
  assert.equal(hAfter(A('c', t0, 1, 2, null, 'a'), guess), PARAMS.h0, 'a guess');
});

test('a later (harder) review grows the half-life more; a repeated question less', () => {
  const t0 = 1e12;
  const at1 = hAfter(A('c', t0, 1, 2, null, 'a'), A('c', t0 + 2 * DAY, 1, 2, null, 'b')); // one half-life: x grow
  const at3 = hAfter(A('c', t0, 1, 2, null, 'a'), A('c', t0 + 6 * DAY, 1, 2, null, 'b'));
  assert.ok(Math.abs(at1 - PARAMS.h0 * PARAMS.grow) < 1e-9, `${at1}`);
  assert.ok(at3 > at1 && at3 <= PARAMS.h0 * PARAMS.growMax, `${at3}`);
  const same = hAfter(A('c', t0, 1, 2, null, 'a'), A('c', t0 + 2 * DAY, 1, 2, null, 'a'));
  assert.ok(same > PARAMS.h0 && same < at1, `${same}`);
});

test('only memory failures shorten the half-life', () => {
  const t0 = 1e12;
  const h = err => hAfter(A('c', t0, 1), A('c', t0 + DAY, 0, 2, err));
  for (const e of ['recall', 'selection', null]) assert.equal(h(e), PARAMS.h0 * PARAMS.shrink, String(e));
  for (const e of ['execution', 'explanation', 'time']) assert.equal(h(e), PARAMS.h0, e);
});

test('a success while the memory is fresh adds less than a spaced one', () => {
  const t0 = 1e12;
  const massed = replay([A('c', t0, 1, 2, null, 'a'), A('c', t0 + 60e3, 1, 2, null, 'b')]).c.a;
  const spaced = replay([A('c', t0, 1, 2, null, 'a'), A('c', t0 + 2 * DAY, 1, 2, null, 'b')]).c.a;
  // What the second success added, over the first one as decayed by the gap.
  const inc = (a, d) => a - (1 + Math.pow(2, -d / PARAMS.h0));
  assert.ok(Math.abs(inc(massed, 60e3 / DAY) - 0.5) < 0.01, 'a minute later it counts about half');
  assert.ok(Math.abs(inc(spaced, 2) - 0.75) < 1e-9, 'one half-life later (R = 0.5) it counts 1 - 0.5·0.5');
});

test('after a long gap the chunk restarts one stage lower', () => {
  const t0 = 1e12;
  const xs = [0, 1, 2].map(i => A('c', t0 + i * DAY, 1, 0, null, `w${i}`)); // promoted to guided
  const s = replay(xs).c;
  assert.equal(s.stage, 1);
  assert.equal(view(s, t0 + 3 * DAY).stage, 1, 'still fresh');
  assert.equal(view(s, t0 + 30 * DAY).stage, 0, 'faded: the next attempt starts lower');
  assert.equal(replay([...xs, A('c', t0 + 30 * DAY, 1, 0, null, 'w9')]).c.stage, 0, 'replay agrees');
});

test('evidence fades with time (forgetting)', () => {
  const t0 = 1e12; const s = replay([A('c', t0, 1), A('c', t0 + 1, 1)]).c;
  assert.ok(view(s, t0 + 30 * DAY).m < view(s, t0 + 1).m);
  assert.ok(view(s, t0 + 30 * DAY).conf < view(s, t0 + 1).conf);
});

test('spaced successes lengthen the half-life; massed ones do not', () => {
  const t0 = 1e12;
  const spaced = replay([A('c', t0, 1), A('c', t0 + 2 * DAY, 1), A('c', t0 + 6 * DAY, 1)]).c.h;
  const massed = replay([A('c', t0, 1), A('c', t0 + 60e3, 1), A('c', t0 + 120e3, 1)]).c.h;
  assert.ok(spaced > massed, `${spaced} ${massed}`);
});

test('three successes at a stage promote; two failures demote', () => {
  const t0 = 1e12;
  let s = replay([0, 1, 2].map(i => A('c', t0 + i * DAY, 1, 0))).c;
  assert.equal(s.stage, 1);
  s = replay([...[0, 1, 2].map(i => A('c', t0 + i * DAY, 1, 0)), A('c', t0 + 4 * DAY, 0, 1), A('c', t0 + 5 * DAY, 0, 1)]).c;
  assert.equal(s.stage, 0);
});

test('same error class twice is flagged as a repeat', () => {
  const t0 = 1e12;
  assert.equal(replay([A('c', t0, 0, 2, 'recall'), A('c', t0 + 1, 0, 2, 'recall')]).c.repeat, true);
  assert.equal(replay([A('c', t0, 0, 2, 'recall'), A('c', t0 + 1, 0, 2, 'execution')]).c.repeat, false);
});

test('scheduler prefers a weak, heavy chunk and interleaves', () => {
  const t0 = 1e12;
  const strong = [0, 2, 5, 9].map(d => A('CM2041/T4', t0 + d * DAY, 1));
  const first = sessionPick(content, strong, {}, { picks: [] }, t0 + 9 * DAY);
  assert.notEqual(first.key, 'CM2041/T4');
  assert.equal(first.key, 'CM2041/T1'); // heaviest unseen chunk with items
  const second = sessionPick(content, strong, {}, { picks: [{ key: first.key }] }, t0 + 9 * DAY);
  assert.notEqual(second.key, first.key);
});

test('chunks without items are never picked', () => {
  const { list } = rank(content, []);
  assert.ok(list.filter(r => !r.hasItems).every(r => r.p < 0));
});

test('every generator yields finite answers and fills its templates', () => {
  for (const it of content.items.filter(i => i.gen)) {
    for (let seed = 1; seed < 50; seed++) {
      const { values, params } = generate(it.gen, seed);
      assert.ok(Number.isFinite(values.ans), `${it.id} seed ${seed}`);
      for (const tpl of [it.prompt, it.worked, it.hint || '']) assert.deepEqual(unfilled(fill(tpl, values, params, it.sf)), [], `${it.id}: unfilled in ${tpl}`);
    }
  }
});

test('generator physics spot checks', () => {
  const k = GENS.kirchhoff.solve({ dH: -100, dCp: 10, T2: 398.15 });
  assert.ok(Math.abs(k.ans - -99) < 1e-9);
  const y = GENS.young.solve({ gsv: 50, gsl: 50, glv: 70 });
  assert.ok(Math.abs(y.ans - 90) < 1e-9);
  const a = GENS.revAdiabaticWork.solve({ n: 1, T1: 300, V1: 8, V2: 1 });
  assert.ok(Math.abs(a.T2 - 1200) < 1e-6); // (8)^(2/3) = 4
});

test('reviewQueue surfaces an overdue seen chunk and excludes today/never-seen/out-of-scope/no-items', () => {
  const t0 = 1e12, now = t0 + 30 * DAY;
  const attempts = [
    A('CM2041/T1', t0, 1),            // overdue: last attempt 30 days ago, h0 = 2 -> due = 15
    A('CM2041/T4', now - 0.2 * DAY, 1), // attempted today -> elapsed < 1 -> not due
  ];
  const q = reviewQueue(content, attempts, now, 'CM2041', 'all');
  const keys = q.map(r => r.key);
  assert.ok(keys.includes('CM2041/T1'), 'overdue seen chunk is in the queue');
  assert.ok(!keys.includes('CM2041/T4'), 'a chunk attempted today is not due');
  assert.ok(q.every(r => r.v.seen), 'never-seen chunks are excluded');
  assert.ok(q.every(r => r.hasItems && !r.out), 'no-items and out-of-scope chunks are excluded');
  // out of scope: a T chunk is excluded when the scope is the K area
  assert.ok(!reviewQueue(content, attempts, now, 'CM2041', 'area:K').some(r => r.key === 'CM2041/T1'));
  // doneToday mirrors the exclusion
  assert.equal(doneToday(view(replay([A('CM2041/T4', now - 0.2 * DAY, 1)])['CM2041/T4'], now)), true);
  assert.equal(doneToday(view(replay([A('CM2041/T1', t0, 1)])['CM2041/T1'], now)), false);
});

test('reviewQueue is invariant under attempt reordering and under merge-by-id (export/import)', () => {
  const t0 = 1e12, now = t0 + 40 * DAY;
  const attempts = [
    A('CM2041/T1', t0 + 0 * DAY, 1),
    A('CM2041/T1', t0 + 3 * DAY, 1),
    A('CM2041/T4', t0 + 1 * DAY, 1),
    A('CM2041/K3', t0 + 2 * DAY, 0),
    A('CM2041/K3', t0 + 5 * DAY, 1),
  ];
  const base = reviewQueue(content, attempts, now, 'CM2041', 'all').map(r => r.key);
  // shuffle: a reversed log must yield the same queue (view() is a pure function of timestamps)
  const shuffled = reviewQueue(content, [...attempts].reverse(), now, 'CM2041', 'all').map(r => r.key);
  assert.deepEqual(shuffled, base, 'order-independent');
  // merge: concatenate the log with a second-device copy (same ids) as store.importProgress would, deduped by id
  const dupMerged = [...attempts, ...attempts];
  const byId = [...new Map(dupMerged.map(a => [a.id, a])).values()];
  const merged = reviewQueue(content, byId, now, 'CM2041', 'all').map(r => r.key);
  assert.deepEqual(merged, base, 'merge-by-id yields the same queue');
  assert.ok(base.length >= 2, 'the fixture actually produces a queue');
});

test('sig figs and numeric marking', () => {
  assert.equal(sigFigs('0.00520'), 3);
  assert.equal(sigFigs('1200'), 2);
  assert.equal(sigFigs('1.20e-3'), 3);
  assert.equal(sigFigs('-118.6'), 4);
  assert.equal(markNumeric('762', 760.9, { marks: 3, sf: 3 }).score, 1);
  assert.ok(Math.abs(markNumeric('761.0', 760.9, { marks: 3, sf: 3 }).score - 2 / 3) < 1e-9);
  assert.equal(markNumeric('800', 760.9, { marks: 3, sf: 3 }).score, 0);
});

test('calibration compares the logged prediction with the score, and counts confidence ratings', () => {
  const xs = [];
  for (let i = 0; i < 120; i++) xs.push({ chunk: 'c', t: i, score: i % 2, pred: 0.5, conf: i % 3 ? 'sure' : 'guess' });
  xs.push({ chunk: 'c', t: 999, score: 1 }); // no prediction: first attempt on a chunk
  xs.push({ chunk: 'c', t: 1000, score: 1, pred: 0.9, kind: 'triage' }); // never counts
  const C = calibration(xs);
  assert.equal(C.n, 120);
  assert.ok(Math.abs(C.brier - 0.25) < 1e-9 && Math.abs(C.base - 0.25) < 1e-9);
  assert.equal(C.bins.find(b => b.lo === 0.4).n, 120);
  assert.equal(C.conf.find(r => r.conf === 'sure').n, 80);
  assert.ok(CALIBRATION_MIN > 0);
});

test('past-paper items: last at worked and guided, first unseen at independent, never served at worked', async () => {
  const { isPast } = await import('../src/plan.js');
  const pp = JSON.parse(readFileSync(new URL('../content/cm2041-pastpapers.json', import.meta.url)));
  const both = mergePacks([pack, pp]);
  const key = 'CM2041/K1', t0 = 1e12;
  const spec = s => ({ chunks: [key], stage: s });
  assert.ok(!isPast(sessionPick(both, [], spec(0), { picks: [] }, t0).item));
  assert.ok(!isPast(sessionPick(both, [], spec(1), { picks: [] }, t0).item));
  const ind = sessionPick(both, [], spec(2), { picks: [] }, t0);
  assert.ok(isPast(ind.item));
  // Once that item is seen, another unseen past-paper item comes before it.
  const again = sessionPick(both, [A(key, t0, 1, 2, null, ind.item.id)], spec(2), { picks: [] }, t0 + DAY);
  assert.ok(isPast(again.item) && again.item.id !== ind.item.id);
  // A chunk with only past-paper items, at the scheduler's worked stage, is served at guided.
  const onlyPast = { ...both, items: both.items.filter(isPast) };
  const p = sessionPick(onlyPast, [], { chunks: [key] }, { picks: [] }, t0);
  assert.ok(isPast(p.item));
  assert.equal(p.stage, 1);
});

test('mastery waits for an unassisted attempt: worked and guided attempts leave free at 0', () => {
  const t0 = 1e12;
  const st = replay([A('c', t0, 1, 0), A('c', t0 + 1, 1, 1)]);
  assert.equal(view(st.c, t0 + 2).free, 0);
  const st2 = replay([A('c', t0, 1, 0), A('c', t0 + 1, 1, 2)]);
  assert.equal(view(st2.c, t0 + 2).free, 1);
});

test('successes above the current stage move the chunk up; failures above it do not move it', () => {
  const t0 = 1e12;
  const up = replay([1, 2, 3].map(i => A('c', t0 + i, 1, 1)));
  assert.equal(up.c.stage, 1);
  const stay = replay([1, 2].map(i => A('c', t0 + i, 0, 2, 'execution')));
  assert.equal(stay.c.stage, 0);
});

test('scheduler: unseen and week-old chunks go first; marks used inside other questions add weight', async () => {
  const { usedMarks } = await import('../src/model.js');
  const t0 = 1e12;
  // T4 tried 8 days ago goes ahead of chunks tried yesterday, even though they are weaker.
  const keys = content.modules[0].chunks.map(c => `CM2041/${c.id}`).filter(k => content.items.some(i => i.chunk === k));
  const at = keys.flatMap(k => k === 'CM2041/T4' ? [A(k, t0, 1)] : [A(k, t0 + 7 * DAY, 0)]);
  const top = rank(content, at, t0 + 8 * DAY, 'CM2041').list[0];
  assert.equal(top.key, 'CM2041/T4');
  assert.ok(top.stale);
  // usedMarks: an item tagged with another chunk's lexicon entry credits that chunk with its marks.
  const c = { modules: [], lexicon: [{ id: 'e1', chunk: 'M/B' }, { id: 'e2', chunk: 'M/C' }], items: [{ chunk: 'M/A', marks: 6, lex: ['e1', 'e2'] }, { chunk: 'M/B', marks: 2, lex: ['e1'] }] };
  assert.deepEqual(usedMarks(c), { 'M/B': 3, 'M/C': 3 });
});
