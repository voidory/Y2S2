// Builds round7/shared/data.js: round 6's real chunks, scopes and items, plus a SAMPLE attempt history (three weeks)
// with six patterns planted on purpose, so the detectors have something to find. Mastery per chunk is computed by the
// app's own model (app/src/model.js) at three cut-off points, so "showing the first week" is honest about both.
import { readFileSync, writeFileSync } from 'node:fs';
import { replay, view } from '../../src/model.js';
const here = new URL('.', import.meta.url);
const w = {}; new Function('window', readFileSync(new URL('../round6/shared/data.js', here), 'utf8'))(w);
const D6 = w.D6;
const NOW = Date.UTC(2026, 11, 5, 18), DAY = 864e5, HOUR = 36e5;
let h = 23; const rnd = () => (h = (h * 9301 + 49297) % 233280) / 233280;
const pickOf = (xs) => xs[Math.floor(rnd() * xs.length)];
const ERR = ['selection', 'execution', 'recall', 'explanation'];
const A = []; let n = 0;
const at = (o) => A.push({ id: 'a' + ++n, marks: o.chunk.startsWith('CM2041') ? 4 : 1, secs: 60 + Math.floor(rnd() * 200), src: o.kind === 'triage' ? 'triage' : 'practice', ...o });
const tday = (d, hr = 10 + rnd() * 10) => NOW - d * DAY + (hr - 18) * HOUR;
const keysOf = (code) => D6.modules.find((m) => m.code === code).chunks.map((c) => `${code}/${c.id}`);
const ALL = [...keysOf('CM2041'), ...keysOf('CM2031')];
const PLANTED = new Set(['CM2041/T3', 'CM2041/K1', 'CM2041/K5', 'CM2041/K4', 'CM2041/T2', 'CM2031/Q7', 'CM2031/Q8', 'CM2031/I14']);

// background: ordinary practice with no pattern (stage and correctness independent; triage mostly right)
for (const k of ALL) {
  if (PLANTED.has(k)) continue;
  const p = 0.35 + 0.55 * rnd(), cnt = Math.floor(rnd() * 7);
  for (let i = 0; i < cnt; i++) { const ok = rnd() < p; at({ chunk: k, t: tday(1 + Math.floor(rnd() * 20)), stage: Math.floor(rnd() * 4), score: ok ? 1 : 0, err: ok ? null : pickOf(ERR) }); }
}
for (let i = 0; i < 34; i++) { const code = rnd() < 0.5 ? 'CM2041' : 'CM2031', ks = keysOf(code).filter((k) => !PLANTED.has(k)), k = pickOf(ks), ok = rnd() < 0.82;
  const picked = ok ? k : pickOf(ks.filter((x) => x !== k)); at({ chunk: k, picked, kind: 'triage', t: tday(1 + Math.floor(rnd() * 20)), stage: 2, score: ok ? 1 : 0, err: ok ? null : 'selection', marks: 1, secs: 6 + Math.floor(rnd() * 14) }); }

// 1. T3 scaffold: right with help, wrong without
[[13, 1, 1], [11, 1, 1], [9, 0, 1], [8, 1, 1], [6, 2, 0], [5, 2, 1], [3, 2, 0], [1, 3, 0]].forEach(([d, st, ok]) => at({ chunk: 'CM2041/T3', t: tday(d), stage: st, score: ok, err: ok ? null : 'execution' }));
// 2. K1 decay: right on repeats within the hour, wrong after days
[[16, 1], [16, 1], [12, 0], [12, 1], [7, 0], [7, 1], [2, 0], [2, 1]].forEach(([d, ok], i) => at({ chunk: 'CM2041/K1', t: tday(d, 11 + (i % 2) * 0.4), stage: 2, score: ok, err: ok ? null : 'recall' }));
// 3. K5 can-do-can't-spot, and 4. K4/K5 confusion (triage picks)
[15, 10, 6, 3].forEach((d) => at({ chunk: 'CM2041/K5', t: tday(d), stage: 2, score: 1 }));
[[14, 0], [9, 0], [5, 1], [2, 0]].forEach(([d, ok]) => at({ chunk: 'CM2041/K5', kind: 'triage', picked: ok ? 'CM2041/K5' : 'CM2041/K4', t: tday(d), stage: 2, score: ok, marks: 1, secs: 15, err: ok ? null : 'selection' }));
at({ chunk: 'CM2041/K4', kind: 'triage', picked: 'CM2041/K5', t: tday(4), stage: 2, score: 0, marks: 1, secs: 12, err: 'selection' });
[[12, 1], [4, 0]].forEach(([d, ok]) => at({ chunk: 'CM2041/K4', t: tday(d), stage: 1, score: ok, err: ok ? null : 'execution' }));
// 5. J vs kJ (the app's generic slip any.x1000) in T1, T4 and K3
[['CM2041/T1', 13], ['CM2041/T4', 8], ['CM2041/T1', 4], ['CM2041/K3', 2]].forEach(([k, d]) => at({ chunk: k, t: tday(d), stage: 2, score: 0.75, err: 'execution', slip: 'any.x1000' }));
// 6. T2 right but slow
[[12, 1, 150], [9, 1, 250], [6, 1, 270], [3, 1, 240], [1, 1, 255]].forEach(([d, ok, s], i) => at({ chunk: 'CM2041/T2', t: tday(d), stage: 3, score: ok, secs: s, err: i ? 'time' : null }));
// CM2031: Q7/Q8 confusion, and I14 spotted-but-not-done
[[13, 'CM2031/Q8', 'CM2031/Q7'], [8, 'CM2031/Q7', 'CM2031/Q8'], [3, 'CM2031/Q8', 'CM2031/Q7']].forEach(([d, k, p]) => at({ chunk: k, picked: p, kind: 'triage', t: tday(d), stage: 2, score: 0, marks: 1, secs: 14, err: 'selection' }));
[['CM2031/Q7', 10, 1], ['CM2031/Q8', 6, 1], ['CM2031/Q7', 2, 0]].forEach(([k, d, ok]) => at({ chunk: k, t: tday(d), stage: 2, score: ok, err: ok ? null : 'recall', src: 'atlas' }));
[17, 12, 7, 2].forEach((d) => at({ chunk: 'CM2031/I14', kind: 'triage', picked: 'CM2031/I14', t: tday(d), stage: 2, score: 1, marks: 1, secs: 9 }));
[[16, 0], [11, 1], [6, 0], [1, 0]].forEach(([d, ok]) => at({ chunk: 'CM2031/I14', t: tday(d), stage: 2, score: ok, err: ok ? null : 'recall', src: 'atlas' }));

A.sort((a, b) => a.t - b.t);
const name = Object.fromEntries(D6.modules.flatMap((m) => m.chunks.map((c) => [`${m.code}/${c.id}`, c.name])));
// mastery at three cut-offs, from the app's model
const CUTS = { days3: NOW - 18 * DAY, week1: NOW - 14 * DAY, week2: NOW - 7 * DAY, all: NOW };
const mastery = Object.fromEntries(Object.entries(CUTS).map(([k, cut]) => {
  const st = replay(A.filter((a) => a.t <= cut));
  return [k, Object.fromEntries(Object.entries(st).map(([ck, s]) => { const v = view(s, cut); return [ck, { m: Math.round(v.m * 100) / 100, n: v.n, stage: v.stage, days: Math.floor(v.elapsed), err: v.lastErr || null }]; }))];
}));
const D = { ...D6, note: 'Round 7. Chunks, scopes and items are real; the attempt history is SAMPLE data with six planted patterns.', now: NOW, cuts: CUTS, mastery,
  attempts: A.map((a) => ({ ...a, name: name[a.chunk] })) };
D.log = D.attempts;
writeFileSync(new URL('shared/data.js', here), '// Generated by make_data.mjs. Do not edit.\nwindow.D6 = ' + JSON.stringify(D).replace(/<\/script/g, '<\\/script') + ';\n');
console.log(A.length, 'attempts;', A.filter((a) => a.t <= CUTS.week1).length, 'in week 1;', A.filter((a) => a.t <= CUTS.week2).length, 'by week 2');
