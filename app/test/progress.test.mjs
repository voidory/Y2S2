// The progress file round trip: what a fresh browser gets back from a saved file, and what loading never hides.
import test from 'node:test';
import assert from 'node:assert/strict';

// A localStorage stand-in, set before the store is imported (it probes storage on import).
const mem = new Map();
let refuse = false;
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { if (refuse) throw new Error('QuotaExceededError'); mem.set(k, String(v)); },
  removeItem: k => mem.delete(k),
};
const { store } = await import('../src/store.js');

const DAY = 864e5, T0 = 1.8e12;
let n = 0;
const att = (chunk = 'CM2041/K1', score = 1) => ({ id: `a${++n}`, chunk, item: 'x', t: T0 + n * 1000, score, stage: 2, err: score < 1 ? 'execution' : null });
const reset = () => { store.clearProgress(); store.prefs = { module: null }; store.writeFailed = false; refuse = false; };

test('a saved file restores attempts, decisions and history prefs in a fresh browser', () => {
  reset();
  for (let i = 0; i < 5; i++) store.addAttempt(att());
  store.setDecision('borane', { choice: 'as now', note: 'fine' });
  store.setPref('reelStops', { 'ito-t5/dibal': { picked: 2, ok: true } });
  store.setPref('detect', { min: 40, dismissed: ['x'] });
  store.setPref('scope', 'CA1');                    // a view setting: stays on the device
  const file = JSON.parse(JSON.stringify(store.progressFile()));
  store.markSaved();
  const before = { attempts: structuredClone(store.progress.attempts), decisions: structuredClone(store.progress.decisions) };

  mem.clear(); reset();                             // site data cleared
  assert.equal(store.progress.attempts.length, 0);
  const added = store.importProgress(file);
  assert.equal(added, 5);
  assert.deepEqual(store.progress.attempts, before.attempts);
  assert.equal(store.progress.decisions.borane.choice, before.decisions.borane.choice);
  assert.deepEqual(store.prefs.reelStops, { 'ito-t5/dibal': { picked: 2, ok: true } });
  assert.deepEqual(store.prefs.detect, { min: 40, dismissed: ['x'] });
  assert.equal(store.prefs.scope, undefined, 'view settings are not carried');
  assert.equal(store.unsaved(), 0);
  // and it survived in storage, not just in memory
  assert.equal(JSON.parse(mem.get('y2s2.progress.v1')).attempts.length, 5);
});

test('loading an older file never marks local unsaved attempts as saved', () => {
  reset();
  store.addAttempt(att()); store.addAttempt(att());
  store.markSaved();
  const local = [att(), att(), att()];
  local.forEach(a => store.addAttempt(a));
  assert.equal(store.unsaved(), 3);
  const other = { format: 'y2s2-progress/1', attempts: [att(), att(), att(), att()], decisions: {} };
  assert.equal(store.importProgress(other), 4);
  assert.equal(store.progress.attempts.length, 9);
  assert.equal(store.unsaved(), 3, 'the three local attempts are still outside any file');
  assert.deepEqual(store.progress.attempts.slice(-3).map(a => a.id), local.map(a => a.id));
});

test('loading twice adds nothing; local prefs win, the file fills gaps', () => {
  reset();
  store.setPref('reelStops', { 'ito-t5/a': { picked: 1 } });
  const f = { format: 'y2s2-progress/1', attempts: [att()], decisions: {}, prefs: { reelStops: { 'ito-t5/a': { picked: 0 }, 'ito-t5/b': { picked: 3 } }, learnWatched: { x: 1 } } };
  assert.equal(store.importProgress(f), 1);
  assert.equal(store.importProgress(f), 0);
  assert.deepEqual(store.prefs.reelStops, { 'ito-t5/a': { picked: 1 }, 'ito-t5/b': { picked: 3 } });
  assert.deepEqual(store.prefs.learnWatched, { x: 1 });
});

test('a refused write is noticed', () => {
  reset();
  assert.equal(store.persistent, true);
  refuse = true;
  store.addAttempt(att());
  assert.equal(store.writeFailed, true);
  refuse = false;
});

test('the save reminder: 20 unsaved, or any after 3 days', () => {
  reset();
  store.markSaved();
  const a1 = att(), now = a1.t;
  store.addAttempt(a1);
  assert.equal(store.needsSave(now + DAY), false, 'a first session is not nagged');
  assert.equal(store.needsSave(now + 3 * DAY), true, 'three days only in this browser');
  for (let i = 0; i < 19; i++) store.addAttempt(att());
  assert.equal(store.needsSave(now), true);
  store.markSaved();
  assert.equal(store.needsSave(now + 30 * DAY), false, 'nothing unsaved, nothing to remind');
});
