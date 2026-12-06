import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mergePacks } from '../src/store.js';
import { sessionPick } from '../src/plan.js';

const pack = JSON.parse(readFileSync(new URL('../content/cm2031.json', import.meta.url)));
const mod = pack.modules[0];
const chunkKeys = new Set(mod.chunks.map(c => `${mod.code}/${c.id}`));
const lex = new Map(pack.lexicon.map(e => [e.id, e]));

test('every item points at a real chunk and lexicon entry, with a unique id', () => {
  const ids = new Set();
  for (const it of pack.items) {
    assert.ok(!ids.has(it.id), `duplicate item ${it.id}`); ids.add(it.id);
    assert.ok(chunkKeys.has(it.chunk), `${it.id}: unknown chunk ${it.chunk}`);
    assert.ok(lex.has(it.entry), `${it.id}: unknown entry ${it.entry}`);
    assert.equal(it.type, 'self');
    assert.ok(it.rubric?.length >= 1, `${it.id}: no rubric`);
    assert.ok(it.prompt && it.answer, `${it.id}: prompt or answer missing`);
    assert.equal(lex.get(it.entry).chunk, it.chunk, `${it.id}: item and entry sit in different chunks`);
  }
});

test('every scheme reference resolves to an entry with drawn molecules', () => {
  const refs = pack.items.flatMap(it => [...`${it.prompt}${it.answer}`.matchAll(/<x-scheme e="([^"]+)"/g)].map(m => m[1]));
  assert.ok(refs.length > 200);
  for (const id of refs) {
    const e = lex.get(id);
    assert.ok(e?.r?.length && e?.p?.length, `${id}: scheme without reactants or products`);
    for (const smi of [...e.r, ...e.p]) assert.match(pack.molecules[smi] || '', /^<svg class="mol" viewBox="0 0 [\d.]+ [\d.]+"/, `${id}: no drawing for ${smi}`);
  }
});

test('course-vs-textbook notes are complete and say how strong the course evidence is', () => {
  const notes = pack.lexicon.flatMap(e => (e.differs || []).map(d => ({ id: e.id, ...d })));
  assert.ok(notes.length >= 8);
  for (const d of notes) {
    assert.ok(['notes', 'key', 'script'].includes(d.basis), `${d.id}: basis ${d.basis}`);
    for (const k of ['source', 'course', 'textbook', 'use']) assert.ok(d[k], `${d.id}: ${k} missing`);
  }
});

test('chunk marks come from the audit and every chunk with entries has drills', () => {
  assert.equal(mod.chunks.length, 25);
  assert.ok(mod.chunks.every(c => c.marks > 0 && /^[IQ]\d+$/.test(c.id)));
  for (const c of mod.chunks) {
    const key = `${mod.code}/${c.id}`;
    if (pack.lexicon.some(e => e.chunk === key)) assert.ok(pack.items.some(i => i.chunk === key), `${key} has entries but no drills`);
  }
});

test('mergePacks carries the lexicon, molecules and area names alongside another module', () => {
  const other = { name: 'x', modules: [{ code: 'CM2041', chunks: [{ id: 'T1', name: 't', marks: 1 }] }], items: [] };
  const c = mergePacks([other, pack]);
  assert.equal(c.modules.length, 2);
  assert.equal(c.lexicon.length, pack.lexicon.length);
  assert.equal(Object.keys(c.molecules).length, Object.keys(pack.molecules).length);
  assert.equal(c.modules.find(m => m.code === 'CM2031').areas.I, 'Ito: Topics 1–6');
});

test('the scheduler can pick a CM2031 drill', () => {
  const c = mergePacks([pack]);
  const pick = sessionPick(c, [], { code: 'CM2031' }, { picks: [] });
  assert.ok(pick && pick.item.chunk.startsWith('CM2031/'));
});

test('every lexicon entry says where the course teaches it, and labels what the notes do not say', () => {
  for (const e of pack.lexicon) {
    assert.ok(e.taught, `${e.id}: no taught pages`);
    if (e.taught.startsWith('not in the notes')) assert.ok(['key', 'textbook'].includes(e.basis), `${e.id}: not in the notes, so it needs a basis`);
    for (const b of e.beyond || []) {
      assert.ok(b.says && ['textbook', 'claude'].includes(b.kind), `${e.id}: malformed beyond note`);
      if (b.kind === 'textbook') assert.match(b.ref, /Clayden/, `${e.id}: a textbook claim names the book`);
    }
  }
  // Rule items mark only the rule (the course version), never the beyond-the-notes claims.
  for (const it of pack.items.filter(i => i.ask === 'rule')) {
    const e = lex.get(it.entry);
    for (const b of e.beyond || []) assert.ok(!it.answer.includes(b.says), `${it.id}: answer includes a beyond-the-notes claim`);
  }
});

test('every drawn mechanism except past-paper and key-based ones has a drill: start shown, one rubric point per step', () => {
  const pk = JSON.parse(readFileSync(new URL('../content/cm2031.json', import.meta.url)));
  const mechs = [...pk.lexicon.flatMap(e => e.mech || []), ...pk.modules[0].chunks.flatMap(c => c.mechs || [])];
  const drills = new Map(pk.items.filter(i => i.ask === 'mechanism').map(i => [i.id, i]));
  for (const M of mechs) {
    const d = drills.get(`mx-${M.id}`);
    if (!M.startSvg) { assert.ok(!d, `${M.id}: drill without a start drawing`); continue; }
    assert.ok(d, `${M.id}: no drill`);
    assert.equal(d.rubric.length, M.steps.length, `${M.id}: rubric points`);
    assert.equal(d.marks, M.steps.length, `${M.id}: marks`);
    assert.match(d.prompt, new RegExp(`<x-mech m="${M.id}" show="start">`));
  }
  assert.ok(drills.size >= 15, `only ${drills.size} drills`);
});
