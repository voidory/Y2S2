import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GENS, generate, fill, unfilled } from '../src/gen.js';

const pack = JSON.parse(readFileSync(new URL('../content/cm2041.json', import.meta.url)));
const close = (a, b, rel = 1e-9) => Math.abs(a - b) <= rel * Math.abs(b);

// Reference values computed independently in Python (see the session log for the script).
test('new generators match independent reference values', () => {
  assert.ok(close(GENS.pressureA2B.solve({ p0: 50, dp: 20, t: 600 }).ans, 0.0008513760396099845));
  assert.ok(close(GENS.pressurePeroxide.solve({ p0: 40, k: 2e-4, t: 3000 }).ans, 76.09506911247789));
  assert.ok(close(GENS.chainHalogenation.solve({ k1: 5e-4, k2: 5000, k4: 5e9, Br2: 0.1, RH: 0.5 }).ans, 0.00025));
  assert.ok(close(GENS.chainRiceHerzfeld.solve({ k1: 5e-6, k2: 5e4, k4: 5e9, A: 0.1 }).ans, 3.5355339059327384e-5));
  assert.ok(close(GENS.carnotWork.solve({ Th: 500, Tc: 200, qh: 1000 }).ans, 600)); // the lecture's Example Question 1
  assert.ok(close(GENS.carnotIrreversible.solve({ n: 1, Th: 500, Tc: 300, VA: 10, rho: 2 }).ans, 0.16822338332806563));
  assert.ok(close(GENS.ottoEfficiency.solve({ r: 8 }).ans, 0.5647247183519379));
  assert.ok(close(GENS.chargeDipole.solve({ mu: 1.85, r: 0.5, z: 1 }).ans, -21.404919312617483));
  assert.equal(GENS.powerLaw.solve({ n: 6, r1: 0.4, f: 2, V1: 8 }).ans, 6);
});

test('the irreversible Carnot cycle is always less efficient than the reversible one', () => {
  for (let seed = 1; seed < 300; seed++) {
    const { values: v } = generate('carnotIrreversible', seed);
    assert.ok(v.ans > 0.05 && v.ans < v.etaRev, `seed ${seed}: ${v.ans} vs ${v.etaRev}`);
  }
});

test('power-law items only ask for exponents the lectures cover', () => {
  for (let seed = 1; seed < 300; seed++) assert.ok([1, 2, 3, 6].includes(generate('powerLaw', seed).values.ans));
});

test('every item is well-formed', () => {
  const chunkIds = new Set(pack.modules[0].chunks.map(c => `CM2041/${c.id}`));
  const ids = new Set();
  for (const it of pack.items) {
    assert.ok(!ids.has(it.id), `duplicate id ${it.id}`);
    ids.add(it.id);
    assert.ok(chunkIds.has(it.chunk), `${it.id}: unknown chunk ${it.chunk}`);
    assert.ok(it.marks > 0 && it.prompt && it.source && it.author, `${it.id}: missing fields`);
    if (it.type === 'numeric') {
      assert.ok(GENS[it.gen], `${it.id}: unknown generator ${it.gen}`);
      assert.ok(it.worked, `${it.id}: no worked solution`);
      const { values, params } = generate(it.gen, 42);
      for (const t of [it.prompt, it.worked, it.hint || '', it.unit || '']) assert.deepEqual(unfilled(fill(t, values, params, it.sf)), [], `${it.id}: unfilled placeholder`);
    } else {
      assert.equal(it.type, 'self', it.id);
      assert.ok(it.answer && Array.isArray(it.rubric) && it.rubric.length >= 1, `${it.id}: needs an answer and a rubric`);
    }
  }
});

test('every chunk has at least one item', () => {
  for (const c of pack.modules[0].chunks) assert.ok(pack.items.some(i => i.chunk === `CM2041/${c.id}`), c.id);
});

test('repeated skipping walks through every item instead of bouncing between two', async () => {
  const { sessionPick } = await import('../src/plan.js');
  const { mergePacks } = await import('../src/store.js');
  const content = mergePacks([pack]);
  const skipped = new Set(), seen = new Set();
  let last = null;
  for (let i = 0; i < content.items.length; i++) {
    const pick = sessionPick(content, [], {}, { picks: last ? [{ key: last }] : [], skipped });
    seen.add(pick.item.id);
    skipped.add(pick.item.id);
    last = pick.key;
  }
  assert.equal(seen.size, content.items.length);
  assert.ok(sessionPick(content, [], {}, { picks: [], skipped }), 'with everything skipped it starts over instead of stalling');
});
