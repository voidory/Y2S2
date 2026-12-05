import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { replay, view, rank } from '../src/model.js';
import { sessionPick } from '../src/plan.js';
import { generate, GENS, markNumeric, sigFigs, fill, unfilled } from '../src/gen.js';
import { mergePacks } from '../src/store.js';

const DAY = 864e5;
const pack = JSON.parse(readFileSync(new URL('../content/cm2041.json', import.meta.url)));
const content = mergePacks([pack]);
const A = (chunk, t, score, stage = 2, err = null, item = 'x') => ({ id: `${chunk}${t}${Math.random()}`, chunk, item, t, score, stage, err });

test('successes raise mastery, failures lower it', () => {
  const t0 = 1e12;
  const good = view(replay([A('c', t0, 1), A('c', t0 + DAY, 1), A('c', t0 + 3 * DAY, 1)]).c, t0 + 3 * DAY);
  const bad = view(replay([A('c', t0, 0), A('c', t0 + DAY, 0)]).c, t0 + DAY);
  assert.ok(good.m > 0.75 && bad.m < 0.35, `${good.m} ${bad.m}`);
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

test('sig figs and numeric marking', () => {
  assert.equal(sigFigs('0.00520'), 3);
  assert.equal(sigFigs('1200'), 2);
  assert.equal(sigFigs('1.20e-3'), 3);
  assert.equal(sigFigs('-118.6'), 4);
  assert.equal(markNumeric('762', 760.9, { marks: 3, sf: 3 }).score, 1);
  assert.ok(Math.abs(markNumeric('761.0', 760.9, { marks: 3, sf: 3 }).score - 2 / 3) < 1e-9);
  assert.equal(markNumeric('800', 760.9, { marks: 3, sf: 3 }).score, 0);
});
