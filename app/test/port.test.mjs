// The port: shared attempt shape, scope filter, per-reaction mastery and errors.csv.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rank, inScope, refState, replay } from '../src/model.js';
import { sessionPick } from '../src/plan.js';
import { errorsCSV, validAttempt, ERROR_COLUMNS } from '../src/store.js';

const content = {
  modules: [{ code: 'CM2041', chunks: [{ id: 'T1', marks: 88, scope: ['CA1', 'final'] }, { id: 'K1', marks: 46, scope: ['CA2', 'final'] }] }],
  items: [{ id: 't1a', chunk: 'CM2041/T1' }, { id: 'k1a', chunk: 'CM2041/K1' }],
};
const at = (o) => ({ id: Math.random().toString(36).slice(2), t: Date.now(), score: 1, stage: 2, marks: 1, ...o });

test('scope keeps chunks whose audit scope or area matches', () => {
  assert.ok(inScope({ id: 'T1', scope: ['CA1'] }, 'all'));
  assert.ok(inScope({ id: 'T1', scope: ['CA1'] }, 'CA1'));
  assert.ok(!inScope({ id: 'T1', scope: ['CA1'] }, 'CA2'));
  assert.ok(inScope({ id: 'K3' }, 'area:K'));
  assert.ok(!inScope({ id: 'T3' }, 'area:K'));
});

test('the scheduler never picks a chunk outside the scope, but the index still lists it', () => {
  const { list } = rank(content, [], Date.now(), null, 'CA2');
  assert.equal(list.length, 2);
  assert.equal(list.find((r) => r.key === 'CM2041/T1').out, true);
  for (let i = 0; i < 5; i++) assert.equal(sessionPick(content, [], { scope: 'CA2' }, { picks: [] }).key, 'CM2041/K1');
  assert.equal(sessionPick(content, [], { scope: 'CA1' }, { picks: [] }).key, 'CM2041/T1');
});

test('triage and class-map recall never move mastery', () => {
  const st = replay([at({ chunk: 'CM2041/T1', kind: 'triage', score: 0 }), at({ chunk: 'CM2031/map', kind: 'map', score: 0 })]);
  assert.deepEqual(Object.keys(st), []);
});

test('per-reaction mastery groups attempts by reference with the chunk model', () => {
  const t = Date.now();
  const atts = [at({ chunk: 'CM2031/I1', ref: 'sn2', score: 1, t: t - 1000 }), at({ chunk: 'CM2031/I1', ref: 'sn2', score: 1, t }), at({ chunk: 'CM2031/I13', ref: 'nabh4', score: 0, t })];
  const s = refState(atts, (a) => a.ref, t);
  assert.equal(s.sn2.n, 2);
  assert.ok(s.sn2.m > 0.5 && s.nabh4.m < 0.5);
});

test('attempts from embedded views are validated', () => {
  assert.ok(validAttempt(at({ chunk: 'CM2031/I1' })));
  assert.ok(!validAttempt(at({ chunk: 'I1' })));
  assert.ok(!validAttempt(at({ chunk: 'CM2031/I1', score: 2 })));
  assert.ok(!validAttempt({ chunk: 'CM2031/I1', score: 1 }));
});

test('errors.csv has one row per attempt that lost marks, with its error class', () => {
  const atts = [
    at({ chunk: 'CM2041/T1', item: 't1a', score: 1 }),
    at({ chunk: 'CM2041/T1', item: 't1a', score: 0.5, marks: 4, err: 'execution', slip: 'sign', answer: '1,2' }),
    at({ chunk: 'CM2031/I1', item: 'atlas/predict/sn2', kind: 'atlas', drill: 'predict', score: 0, err: 'recall', errBy: 'drill' }),
    at({ chunk: 'CM2041/K2', item: 'forms/rate/1', kind: 'triage', src: 'forms', score: 0, err: 'selection' }),
  ];
  const lines = errorsCSV(atts, (k) => (k === 'CM2041/T1' ? 'First-law bookkeeping' : '')).trim().split('\n');
  assert.equal(lines[0], ERROR_COLUMNS.join(','));
  assert.equal(lines.length, 4);
  const col = (line, name) => line.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((x) => x.replace(/,$/, ''))[ERROR_COLUMNS.indexOf(name)];
  assert.equal(col(lines[1], 'marks_lost'), '2');
  assert.equal(col(lines[1], 'answer'), '"1,2"');
  assert.equal(col(lines[2], 'source'), 'atlas');
  assert.equal(col(lines[2], 'kind'), 'predict');
  assert.equal(col(lines[3], 'source'), 'forms');
  assert.equal(col(lines[3], 'error'), 'selection');
});
