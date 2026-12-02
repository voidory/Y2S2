import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { plate, hash01 } from '../src/plates.js';
import { generate } from '../src/gen.js';
import { replay, view } from '../src/model.js';

const pack = JSON.parse(readFileSync(new URL('../content/cm2041.json', import.meta.url)));
const chunks = pack.modules[0].chunks;

// Six attempts per item, with full, partial and zero scores; the last one is "fresh".
function tracesFor(id) {
  const out = [];
  pack.items.filter(i => i.chunk === `CM2041/${id}`).forEach((it, j) => {
    for (let s = 1; s <= 6; s++) {
      const values = it.gen ? generate(it.gen, s * 7919 + j).values : null;
      out.push({ id: `${it.id}-${s}`, score: [1, 0.66, 0][s % 3], gen: it.gen || null, values, fresh: s === 6 });
    }
  });
  return out;
}

test('every plate renders cleanly at gallery, hero, strip and phone sizes, with and without attempts', () => {
  for (const c of chunks) {
    for (const [w, h] of [[600, 470], [450, 450], [1440, 620], [900, 260], [390, 360]]) {
      for (const traces of [[], tracesFor(c.id)]) {
        const svg = plate(c.id, w, h, { traces });
        assert.ok(svg.startsWith('<svg'), c.id);
        const bad = svg.match(/.{0,40}(NaN|undefined|Infinity).{0,20}/);
        assert.equal(bad, null, `${c.id} at ${w}x${h}: ${bad?.[0]}`);
      }
    }
  }
});

test('each attempt leaves at least one trace on its plate', () => {
  for (const c of chunks) {
    const traces = tracesFor(c.id);
    if (!traces.length) continue;
    const svg = plate(c.id, 600, 470, { traces });
    const n = (svg.match(/class="tr[ "]/g) || []).length;
    assert.ok(n >= traces.length, `${c.id}: ${n} trace elements for ${traces.length} attempts`);
  }
});

test('attempts on a chunk with no trace drawing still show, as tally marks', () => {
  const svg = plate('K5', 600, 470, { traces: [{ id: 'a', score: 1 }, { id: 'b', score: 0 }] });
  assert.equal((svg.match(/class="tr[ "]/g) || []).length, 2);
});

test('hash01 is deterministic and spread over [0, 1)', () => {
  assert.equal(hash01('abc', 3), hash01('abc', 3));
  assert.notEqual(hash01('abc', 3), hash01('abc', 4));
  const xs = Array.from({ length: 2000 }, (_, i) => hash01(`id-${i}`));
  assert.ok(xs.every(x => x >= 0 && x < 1));
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  assert.ok(Math.abs(mean - 0.5) < 0.03, `mean ${mean}`);
});

test('triage answers never move mastery', () => {
  const t0 = 1e12;
  const base = [{ id: 'a', chunk: 'c', item: 'x', t: t0, score: 1, stage: 2 }];
  const triage = [1, 2, 3, 4, 5].map(i => ({ id: `t${i}`, kind: 'triage', chunk: 'c', item: 'x', t: t0 + i * 1000, score: 0, stage: 0 }));
  assert.deepEqual(view(replay([...base, ...triage]).c, t0 + 1e4), view(replay(base).c, t0 + 1e4));
  assert.equal(replay(triage).c, undefined);
});
