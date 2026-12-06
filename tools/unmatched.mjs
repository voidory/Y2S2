// List the wrong numeric answers no slip explains, so new slips can be written from real errors.
// Usage: node tools/unmatched.mjs <progress.json>   (the file the app's Files page downloads)
// For each one: the item, the regenerated parameters, the right answer, what was typed, any steps, and the ratio
// typed/right (a clean power of 10, 2, π or a sign often points at the slip).
import { readFileSync } from 'node:fs';
import { generate, fmtNum, parseNum } from '../app/src/gen.js';
import { diagnose } from '../app/src/slips.js';

const file = process.argv[2];
if (!file) { console.error('Usage: node tools/unmatched.mjs <progress.json>'); process.exit(1); }
const { attempts = [] } = JSON.parse(readFileSync(file, 'utf8'));
const items = new Map(['cm2041', 'cm2041-notes'].flatMap(n => JSON.parse(readFileSync(new URL(`../app/content/${n}.json`, import.meta.url))).items).map(i => [i.id, i]));
const rows = [];
for (const a of attempts) {
  const it = items.get(a.item);
  if (!it?.gen || a.seed == null || a.answer == null) continue;
  const { params, values } = generate(it.gen, a.seed);
  const x = parseNum(a.answer);
  if (x == null || Math.abs(x - values.ans) <= 0.01 * Math.abs(values.ans)) continue;
  const d = diagnose(it.gen, values, a.answer, a.steps || {});
  if (d.matches.length) continue; // explained by the current slip list
  rows.push({ when: new Date(a.t).toISOString().slice(0, 16), item: a.item, gen: it.gen, params, right: fmtNum(values.ans, 4), typed: a.answer,
    ratio: Number((x / values.ans).toPrecision(4)), steps: a.steps || null, err: a.err || null });
}
console.log(rows.length ? JSON.stringify(rows, null, 1).replace(/<\/?sup>/g, '') : 'No unexplained wrong answers.');
