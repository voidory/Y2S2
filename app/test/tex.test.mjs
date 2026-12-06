import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generate, fill, blankFill, MATH_SPLIT, TEX_MACROS } from '../src/gen.js';
import { SLIPS, GENERIC, STEPS } from '../src/slips.js';

// The vendored KaTeX is a UMD bundle; load it without a bundler.
const katex = (() => { const module = { exports: {} }; new Function('module', 'exports', readFileSync(new URL('../vendor/katex/katex.min.js', import.meta.url), 'utf8'))(module, module.exports); return module.exports; })();
const packs = ['cm2041', 'cm2041-notes', 'cm2031'].map(n => JSON.parse(readFileSync(new URL(`../content/${n}.json`, import.meta.url))));
const FIELDS = ['prompt', 'hint', 'worked', 'answer'];

// Every TeX segment must parse, use no feature KaTeX would only tolerate (strict), and hold no raw < or > (they would be read as HTML).
function check(text, where) {
  String(text).split(MATH_SPLIT).forEach((seg, i) => {
    if (!(i % 2)) { assert.ok(!seg.includes('$'), `${where}: stray $ in prose`); return; }
    const display = seg.startsWith('$$');
    const tex = seg.slice(display ? 2 : 1, display ? -2 : -1);
    assert.ok(!/[<>]/.test(tex), `${where}: < or > inside TeX (use \\lt, \\gt): ${tex}`);
    const notes = [];
    assert.doesNotThrow(() => katex.renderToString(tex, { displayMode: display, throwOnError: true, macros: { ...TEX_MACROS }, strict: (code, msg) => { notes.push(`${code}: ${msg}`); return 'ignore'; } }), `${where}: ${tex}`);
    assert.deepEqual(notes, [], `${where}: ${tex}`);
  });
}

test('every TeX segment in the content renders with KaTeX', () => {
  let n = 0;
  for (const pack of packs) for (const it of pack.items) {
    const texts = [...FIELDS.map(k => it[k]), ...(it.rubric || [])].filter(Boolean);
    if (!texts.some(t => t.includes('$'))) continue;
    const variants = it.gen ? [1, 2, 3].map(seed => generate(it.gen, seed)).map(g => t => fill(t, g.values, g.params, it.sf)) : [t => t];
    for (const f of variants) for (const t of texts) { check(f(t), it.id); n++; }
    for (const t of texts) check(blankFill(t), `${it.id} (chunk list)`);
  }
  assert.ok(n > 100, `only ${n} texts with TeX`);
});

test('generated numbers become TeX inside math', () => {
  const g = { values: { a: 6.17e-30, b: -2.5, c: 12 }, params: { c: 12 } };
  assert.equal(fill('$x = {=a}$, $y = {=b}$, and {b} in prose; ${=c}$', g.values, g.params), '$x = {6.170\\times 10^{-30}}$, $y = -2.500$, and −2.500 in prose; $12$');
});

test('slip labels, fixes and step labels render with KaTeX', () => {
  for (const s of [...Object.values(SLIPS).flat(), ...GENERIC]) { check(s.label, `slip ${s.id}`); check(s.fix, `slip ${s.id}`); }
  for (const s of Object.values(STEPS).flat()) check(s.label, `step ${s.key}`);
});
