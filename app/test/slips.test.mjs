import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GENS, generate } from '../src/gen.js';
import { SLIPS, GENERIC, STEPS, candidates, isClean, cleanSeed, diagnose, slipState, slipInfo } from '../src/slips.js';
import { rank, itemGens } from '../src/model.js';
import { sessionPick } from '../src/plan.js';

const base = JSON.parse(readFileSync(new URL('../content/cm2041.json', import.meta.url)));
// The notes-only pack (cm2041-notes.json) adds CM2041 chunks and items; the checks below cover both.
const notes = JSON.parse(readFileSync(new URL('../content/cm2041-notes.json', import.meta.url)));
const pack = { ...base, modules: [{ ...base.modules[0], chunks: [...base.modules[0].chunks, ...notes.modules[0].chunks] }], items: [...base.items, ...notes.items] };
const content = { modules: pack.modules, items: pack.items };
const used = new Set(pack.items.map(i => i.gen).filter(Boolean));

test('every generator used by an item has slips, and every step names a value the generator computes', () => {
  for (const g of used) assert.ok(SLIPS[g]?.length, `${g}: no slips`);
  for (const [g, steps] of Object.entries(STEPS)) {
    const { values } = generate(g, 7);
    for (const s of steps) assert.ok(Number.isFinite(values[s.key]), `${g}: step ${s.key} is not a value`);
  }
});

test('slips are well-formed and give finite numbers', () => {
  for (const [g, slips] of Object.entries(SLIPS)) {
    assert.ok(GENS[g], `${g}: no such generator`);
    const ids = new Set();
    for (const s of slips) {
      assert.ok(!ids.has(s.id), `${g}.${s.id}: duplicate`); ids.add(s.id);
      assert.ok(['selection', 'execution', 'recall'].includes(s.err), `${g}.${s.id}: err ${s.err}`);
      assert.ok(s.label && s.fix, `${g}.${s.id}: label or fix missing`);
      assert.equal(slipInfo(`${g}.${s.id}`), s);
    }
    for (let seed = 1; seed <= 50; seed++) {
      const { values } = generate(g, seed);
      for (const s of slips) if (!s.when || s.when(values, values)) assert.ok(Number.isFinite(s.f(values, values).ans), `${g}.${s.id} seed ${seed}`);
    }
  }
});

test('in a clean question every slip is recovered from its own number, alone or with a factor of 1000', () => {
  for (const g of Object.keys(SLIPS)) {
    const seed = cleanSeed(g, (() => { let s = 0; return () => ++s; })());
    const { values } = generate(g, seed);
    assert.ok(isClean(g, values), `${g}: no clean seed found`);
    for (const c of candidates(g, values).filter(c => c.kind === 'specific')) {
      const d = diagnose(g, values, String(c.vals.ans));
      assert.deepEqual(d.matches.map(m => m.key), [c.key], `${g}: ${c.key}`);
      const k = diagnose(g, values, String(c.vals.ans * 1000));
      assert.ok(k.matches.some(m => m.key === c.key && m.also === 'any.x1000'), `${g}: ${c.key} with x1000`);
    }
  }
});

test('right answers, near misses and unknown numbers', () => {
  const { values } = generate('kirchhoff', cleanSeed('kirchhoff', (() => { let s = 0; return () => ++s; })()));
  assert.deepEqual(diagnose('kirchhoff', values, String(values.ans)).matches, []);
  assert.equal(diagnose('kirchhoff', values, String(values.ans * 1.03)).matches[0].key, 'any.near');
  assert.deepEqual(diagnose('kirchhoff', values, String(values.ans * 7.7)).matches, []);
  assert.equal(diagnose('kirchhoff', values, String(-values.ans)).matches[0].key, 'any.sign');
});

test('step values localise the slip and rule out slips that would have changed them', () => {
  const g = 'revAdiabaticWork';
  const { values } = generate(g, cleanSeed(g, (() => { let s = 0; return () => ++s; })()));
  const cand = Object.fromEntries(candidates(g, values).filter(c => c.kind === 'specific').map(c => [c.slip.id, c.vals]));
  // Wrong T2 from the gamma slip, and the answer it leads to: matched, and the step backs it up.
  const d1 = diagnose(g, values, String(cand['gamma-exponent'].ans), { T2: String(cand['gamma-exponent'].T2) });
  assert.equal(d1.matches[0].key, `${g}.gamma-exponent`); assert.ok(d1.matches[0].byStep); assert.equal(d1.where, 'before');
  // Right T2 but the Cp answer: the slip came after the step.
  const d2 = diagnose(g, values, String(cand.cp.ans), { T2: String(values.T2) });
  assert.equal(d2.matches[0].key, `${g}.cp`); assert.equal(d2.where, 'after');
  // Right T2 rules out a slip that changes T2, even when the final number fits it.
  const d3 = diagnose(g, values, String(cand['ratio-flipped'].ans), { T2: String(values.T2) });
  assert.ok(!d3.matches.some(m => m.key === `${g}.ratio-flipped`));
});

test('a slip opens, repeats while open, and closes after two right answers at the independent stage', () => {
  const itemGen = { a: 'kirchhoff', b: 'kirchhoff', c: 'young' };
  const at = (t, item, extra) => ({ t, item, chunk: 'CM2041/T4', stage: 2, score: 0, ...extra });
  const key = 'kirchhoff.j-plus-kj';
  let s = slipState([at(1, 'a', { slip: key })], itemGen)[key];
  assert.ok(s.open && !s.repeat && s.n === 1);
  s = slipState([at(1, 'a', { slip: key }), at(2, 'b', { slip: key })], itemGen)[key];
  assert.ok(s.open && s.repeat && s.n === 2);
  const right = (t, item, stage = 2) => at(t, item, { score: 1, stage });
  s = slipState([at(1, 'a', { slip: key }), right(2, 'b'), right(3, 'c'), right(4, 'a', 1)], itemGen)[key];
  assert.ok(s.open, 'a right answer on another generator, or at the guided stage, does not close it');
  s = slipState([at(1, 'a', { slip: key }), right(2, 'b'), right(3, 'a')], itemGen)[key];
  assert.ok(!s.open);
});

test('an open slip pulls its chunk forward and its generator\'s items first', () => {
  const it = pack.items.find(i => i.gen === 'kirchhoff');
  const now = Date.now();
  const base = rank(content, [], now, 'CM2041').list.find(r => r.key === it.chunk);
  const attempts = [{ t: now - 1000, item: it.id, chunk: it.chunk, stage: 2, score: 0, marks: it.marks, err: 'execution', slip: 'kirchhoff.j-plus-kj' }];
  const after = rank(content, attempts, now, 'CM2041');
  assert.ok(after.slipGens.has('kirchhoff'));
  assert.ok(after.list.find(r => r.key === it.chunk).slip && base && !base.slip);
  const pick = sessionPick(content, attempts, { code: 'CM2041' }, { picks: [] }, now);
  if (pick.key === it.chunk) assert.equal(pick.item.gen, 'kirchhoff');
  assert.deepEqual(Object.keys(itemGens(content)).length, pack.items.filter(i => i.gen).length);
});

test('generic slips are distinct from the specific ones', () => {
  const ids = new Set(Object.values(SLIPS).flat().map(s => s.id));
  for (const g of GENERIC) assert.ok(!ids.has(g.id), g.id);
});
