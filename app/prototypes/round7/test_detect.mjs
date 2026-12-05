// The detectors find the six planted patterns, nothing runs before the warm-up, and a dismissed flag stays away.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const w = {};
new Function('window', readFileSync(new URL('shared/data.js', import.meta.url), 'utf8'))(w);
new Function('window', readFileSync(new URL('shared/detect.js', import.meta.url), 'utf8'))(w);
const { D6: D, Detect } = w;

test('silent until the warm-up count', () => {
  const r = Detect.detect(D.attempts.slice(0, 39), D.now);
  assert.equal(r.active, false); assert.equal(r.flags.length, 0); assert.equal(r.need, 40);
});
test('finds every planted pattern on the full history', () => {
  const r = Detect.detect(D.attempts, D.now), has = (kind, chunk) => r.flags.some((f) => f.kind === kind && f.chunks.includes(chunk));
  assert.ok(has('scaffold', 'CM2041/T3'), 'T3 scaffold');
  assert.ok(has('decay', 'CM2041/K1'), 'K1 decay');
  assert.ok(r.flags.some((f) => f.kind === 'spot' && f.sub === 'spot' && f.chunks[0] === 'CM2041/K5'), 'K5 cannot spot');
  assert.ok(r.flags.some((f) => f.kind === 'spot' && f.sub === 'solve' && f.chunks[0] === 'CM2031/I14'), 'I14 cannot solve');
  assert.ok(has('confusion', 'CM2041/K4') && has('confusion', 'CM2041/K5'), 'K4/K5');
  assert.ok(has('confusion', 'CM2031/Q7'), 'Q7/Q8');
  assert.ok(r.flags.some((f) => f.kind === 'habit' && f.slip === 'any.x1000'), 'J vs kJ habit');
  assert.ok(has('slow', 'CM2041/T2'), 'T2 slow');
  console.log(r.flags.map((f) => `${f.kind} ${f.sub || ''} ${f.chunks.join('+')} ${f.strength.toFixed(2)}`).join('\n'));
});
test('a higher per-side minimum silences thin evidence', () => {
  const r = Detect.detect(D.attempts, D.now, { minSide: 6 });
  assert.ok(!r.flags.some((f) => f.kind === 'scaffold'));
});
test('dismissed flags stay dismissed', () => {
  const r = Detect.detect(D.attempts, D.now), k = r.flags[0].key;
  assert.ok(!Detect.detect(D.attempts, D.now, { dismissed: [k] }).flags.some((f) => f.key === k));
});
