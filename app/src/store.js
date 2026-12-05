// Progress and content storage: localStorage when available, plus files the user downloads and loads.

// Packs inlined by the single-file build (tools/build_app.py); empty when running from src/.
export const BUNDLED_PACKS = globalThis.__Y2S2_PACKS__ || [];

const KEY_PROGRESS = 'y2s2.progress.v1';
const KEY_PACKS = 'y2s2.packs.v1';
const KEY_PREFS = 'y2s2.prefs.v1';

function read(key, fallback) {
  try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : fallback; } catch { return fallback; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

export const store = {
  progress: read(KEY_PROGRESS, { format: 'y2s2-progress/1', attempts: [], savedAt: null, savedCount: 0 }),
  packs: read(KEY_PACKS, []),       // extra content packs the user loaded (e.g. a private past-paper pack)
  prefs: read(KEY_PREFS, { module: null }),
  persistent: write('y2s2.probe', 1),

  // Decisions on the Resolve page: {issueId: {choice, note, t}}. Saved in the progress file, so Claude can read them.
  setDecision(id, d) {
    this.progress.decisions = { ...(this.progress.decisions || {}) };
    if (d) this.progress.decisions[id] = { ...d, t: Date.now() }; else delete this.progress.decisions[id];
    write(KEY_PROGRESS, this.progress);
  },
  unsavedDecisions() { return Object.values(this.progress.decisions || {}).filter(d => d.t > (this.progress.savedAt || 0)).length; },

  addAttempt(at) {
    if (!validAttempt(at)) return false;
    if (this.progress.attempts.some(a => a.id === at.id)) return false;
    this.progress.attempts.push(at);
    write(KEY_PROGRESS, this.progress);
    return true;
  },
  unsaved() { return this.progress.attempts.length - (this.progress.savedCount || 0); },
  setPref(k, v) { this.prefs[k] = v; write(KEY_PREFS, this.prefs); },

  exportProgress() {
    this.progress.savedAt = Date.now();
    this.progress.savedCount = this.progress.attempts.length;
    write(KEY_PROGRESS, this.progress);
    const d = new Date().toISOString().slice(0, 10);
    download(`y2s2-progress-${d}.json`, JSON.stringify({ format: 'y2s2-progress/1', attempts: this.progress.attempts, decisions: this.progress.decisions || {} }, null, 1));
  },

  // Merge a progress file into what is stored, deduplicating by attempt id (so two devices can be combined).
  importProgress(obj) {
    if (!obj || !Array.isArray(obj.attempts)) throw new Error('This file has no attempts list, so it is not a Y2S2 progress file.');
    const have = new Set(this.progress.attempts.map(a => a.id));
    const added = obj.attempts.filter(a => validAttempt(a) && !have.has(a.id));
    this.progress.attempts.push(...added);
    // Decisions: the newer one wins.
    const dec = { ...(this.progress.decisions || {}) };
    for (const [k, v] of Object.entries(obj.decisions || {})) if (v && (typeof v.choice === 'string' || v.choice === null) && (!dec[k] || (v.t || 0) > (dec[k].t || 0))) dec[k] = v;
    this.progress.decisions = dec;
    this.progress.savedCount = this.progress.attempts.length;
    write(KEY_PROGRESS, this.progress);
    return added.length;
  },

  addPack(pack) {
    if (!pack || !Array.isArray(pack.modules) || !Array.isArray(pack.items)) throw new Error('This file has no modules or items, so it is not a content pack.');
    this.packs = this.packs.filter(p => p.name !== pack.name);
    this.packs.push(pack);
    if (!write(KEY_PACKS, this.packs)) throw new Error('The browser refused to store the pack. It will last until you close this tab.');
  },
  removePack(name) { this.packs = this.packs.filter(p => p.name !== name); write(KEY_PACKS, this.packs); },

  clearProgress() {
    this.progress = { format: 'y2s2-progress/1', attempts: [], savedAt: null, savedCount: 0 };
    write(KEY_PROGRESS, this.progress);
  },
};

// One shape for every attempt, whichever view made it (practice, naming rounds, Atlas, Forms).
export const validAttempt = a => !!a && typeof a.id === 'string' && typeof a.chunk === 'string' && /^[A-Z]{2}\d{4}\//.test(a.chunk)
  && typeof a.score === 'number' && a.score >= 0 && a.score <= 1 && typeof a.t === 'number';

// errors.csv (the handoff's error log): one row per attempt that lost marks, newest last.
// `nameOf(chunkKey)` gives the chunk's name. Columns are stable so the file can be appended to or diffed.
export const ERROR_COLUMNS = ['date', 'time', 'module', 'chunk', 'chunk_name', 'item', 'source', 'kind', 'stage', 'score', 'marks', 'marks_lost', 'error', 'error_by', 'slip', 'secs', 'answer'];
const SOURCE = a => a.kind === 'atlas' || a.kind === 'map' ? 'atlas' : a.src === 'forms' ? 'forms' : a.kind === 'triage' ? 'triage' : 'practice';
export function errorsCSV(attempts, nameOf = () => '') {
  const q = v => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const rows = attempts.filter(a => a.score < 1).sort((a, b) => a.t - b.t).map(a => {
    const d = new Date(a.t), [mod, id] = a.chunk.split('/');
    const marks = a.marks ?? 1;
    return [d.toISOString().slice(0, 10), d.toISOString().slice(11, 16), mod, id, nameOf(a.chunk), a.item, SOURCE(a), a.drill || a.kind || 'practice',
      ['worked', 'guided', 'independent', 'timed'][a.stage] ?? '', a.score, marks, Math.round((1 - a.score) * marks * 10) / 10,
      a.err || 'unclassified', a.err ? a.errBy || a.slipBy || 'you' : '', a.slip || '', a.secs ?? '', a.answer ?? ''].map(q).join(',');
  });
  return [ERROR_COLUMNS.join(','), ...rows].join('\n') + '\n';
}

export function download(name, text, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function readFile(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => { try { res(JSON.parse(r.result)); } catch { rej(new Error(`${file.name} isn't valid JSON.`)); } };
    r.onerror = () => rej(new Error(`Couldn't read ${file.name}.`));
    r.readAsText(file);
  });
}

// Merge the bundled packs with loaded ones. A loaded pack's chunks extend a module with the same code.
// Packs may also carry a lexicon (reference entries), molecules (SMILES -> SVG drawing) and schemes
// (reactions referenced by <x-scheme> that are not lexicon entries, e.g. past-paper questions).
export function mergePacks(packs) {
  const modules = new Map();
  const items = new Map();
  const lexicon = new Map();
  const molecules = {};
  const schemes = {};
  const issues = new Map();
  for (const p of packs) {
    for (const m of p.modules) {
      const cur = modules.get(m.code) || { ...m, chunks: [] };
      const ids = new Set(cur.chunks.map(c => c.id));
      cur.chunks = [...cur.chunks, ...m.chunks.filter(c => !ids.has(c.id))];
      cur.areas = { ...(m.areas || {}), ...(cur.areas || {}) };
      modules.set(m.code, cur);
    }
    for (const it of p.items) items.set(it.id, { ...it, pack: p.name });
    for (const e of p.lexicon || []) lexicon.set(e.id, e);
    Object.assign(molecules, p.molecules || {});
    Object.assign(schemes, p.schemes || {});
    for (const i of p.issues || []) issues.set(i.id, i);
  }
  return { modules: [...modules.values()], items: [...items.values()], lexicon: [...lexicon.values()], molecules, schemes, issues: [...issues.values()] };
}

// Parking: an item tied to an open issue stays out of practice until every such issue is settled, i.e. the user
// picked the option the item already follows (asIs). Another choice waits for Claude to rewrite the item.
export function issueState(issue, decisions = {}) {
  const d = decisions[issue.id];
  if (!d?.choice) return 'open';
  const o = (issue.options || []).find(x => x.id === d.choice);
  return o?.asIs ? 'settled' : 'waiting';
}
export function unparked(items, issues, decisions = {}) {
  const byId = new Map(issues.map(i => [i.id, i]));
  return items.filter(it => !(it.parked || []).some(id => !byId.has(id) || issueState(byId.get(id), decisions) !== 'settled'));
}
