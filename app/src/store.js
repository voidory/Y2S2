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

  addAttempt(at) {
    this.progress.attempts.push(at);
    write(KEY_PROGRESS, this.progress);
  },
  unsaved() { return this.progress.attempts.length - (this.progress.savedCount || 0); },
  setPref(k, v) { this.prefs[k] = v; write(KEY_PREFS, this.prefs); },

  exportProgress() {
    this.progress.savedAt = Date.now();
    this.progress.savedCount = this.progress.attempts.length;
    write(KEY_PROGRESS, this.progress);
    const d = new Date().toISOString().slice(0, 10);
    download(`y2s2-progress-${d}.json`, JSON.stringify({ format: 'y2s2-progress/1', attempts: this.progress.attempts }, null, 1));
  },

  // Merge a progress file into what is stored, deduplicating by attempt id (so two devices can be combined).
  importProgress(obj) {
    if (!obj || !Array.isArray(obj.attempts)) throw new Error('This file has no attempts list, so it is not a Y2S2 progress file.');
    const have = new Set(this.progress.attempts.map(a => a.id));
    const added = obj.attempts.filter(a => a && a.id && a.chunk && typeof a.score === 'number' && !have.has(a.id));
    this.progress.attempts.push(...added);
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

export function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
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
// Packs may also carry a lexicon (reference entries) and molecules (SMILES -> SVG drawing).
export function mergePacks(packs) {
  const modules = new Map();
  const items = new Map();
  const lexicon = new Map();
  const molecules = {};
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
  }
  return { modules: [...modules.values()], items: [...items.values()], lexicon: [...lexicon.values()], molecules };
}
