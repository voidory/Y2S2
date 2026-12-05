import { STAGE_LABEL, ERRORS, ERROR_HINT, PARAMS, rank, pickNext, targetSecs, itemGens, movesMastery, refState } from './model.js';
import { generate, fill, blankFill, markNumeric, fmtNum, MATH_SPLIT, TEX_MACROS } from './gen.js';
import { STEPS, cleanSeed, diagnose, slipState, slipInfo } from './slips.js';
import { store, mergePacks, readFile, BUNDLED_PACKS, errorsCSV, download, validAttempt } from './store.js';
import { plate } from './plates.js';

// Two registers. The lattice is a toy (instrument, ring, counters, pill buttons, triage game).
// Every other page is calm: one sans-serif, quiet buttons, and the plates, developed by your attempts, carry the colour.

const $view = document.getElementById('view');
let bundled = [];
let content = { modules: [], items: [], lexicon: [], molecules: {} };
let lexById = new Map();
const ui = { sort: 'priority', mode: 'mastery', selected: null, hover: null, logFilter: null, lastBonds: {}, developed: new Set(), byKey: {}, game: null, lastRound: null, lcd: {},
  lex: { topic: '', q: '', differs: false, chunk: '' } };
const session = { cur: null, forceItem: null, forceChunk: null, lastChunk: null, timer: null, skipped: new Set() };
const TRIAGE = { n: 10, secs: 20 };

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
// Attempts that don't move mastery (lattice and Forms triage, Atlas class-map recall) are shown apart from the rest.
const isTriage = a => !movesMastery(a);
const KIND = { computation: 'Computation', data: 'Data to model', derivation: 'Derivation', explanation: 'Explanation', transfer: 'Transfer', recall: 'Recall',
  predict: 'Products and reagents', mechanism: 'Mechanism', synthesis: 'Synthesis' };
const AREA_NAME = { T: 'Thermodynamics', K: 'Kinetics', S: 'Interactions and surfaces' };
const areaName = (mod, a) => mod?.areas?.[a] || AREA_NAME[a] || a;
const ASK = { product: 'Product', reagent: 'Reagents', rule: 'Rule' };
const BASIS = { notes: "lecturer's notes", key: "lecturer's answer key", script: "handwritten script, not the lecturer's" };

/* =========================== Rich content: reaction schemes and course notes =========================== */

// Molecules are RDKit drawings shipped in the pack (SMILES -> SVG). Item text refers to schemes with <x-scheme e="entry-id" hide="p|a" main="1">.
// A template with its placeholders blanked: … in prose, \ldots in TeX.
const molHTML = smi => content.molecules[smi] || `<code class="smiles">${esc(smi)}</code>`;
const UNKNOWN = '<span class="unknown" role="img" aria-label="unknown">?</span>';
function schemeHTML(e, { hide = '', main = false } = {}) {
  const side = list => (list.length ? list.map(molHTML).join('<span class="plus">+</span>') : '');
  const r = main ? e.r.slice(0, 1) : e.r, p = main ? e.p.slice(0, 1) : e.p;
  return `<figure class="scheme"><span class="side">${side(r)}</span>
    <span class="arrow"><span class="above">${hide === 'a' ? UNKNOWN : e.above || ''}</span><span class="shaft"></span></span>
    <span class="side">${hide === 'p' ? UNKNOWN : side(p)}</span></figure>`;
}
// Maths: $...$ inline and $$...$$ display, typeset by KaTeX (inlined in the built page). Without KaTeX the TeX shows as written.
function math(s) {
  const K = globalThis.katex;
  if (!K || !s.includes('$')) return s;
  return s.replace(/\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g, (m, disp, inl) => {
    try { return K.renderToString(disp ?? inl, { displayMode: disp != null, throwOnError: false, strict: 'ignore', macros: { ...TEX_MACROS } }); }
    catch { return esc(m); }
  });
}
function rich(s) {
  if (!s) return '';
  return math(String(s)).replace(/<x-scheme e="([^"]+)"((?: \w+="[^"]*")*)><\/x-scheme>/g, (m, id, attrs) => {
    const e = lexById.get(id);
    if (!e || !e.r) return '';
    return schemeHTML(e, { hide: (attrs.match(/hide="(\w*)"/) || [])[1] || '', main: /main="1"/.test(attrs) });
  });
}
// Where the course material and the usual textbook account disagree, and what to write.
function differsHTML(e) {
  if (!e?.differs) return '';
  return `<section class="differs"><h3><span class="neq" aria-hidden="true">≠</span>Course and textbook differ</h3>${e.differs.map(d => `<dl>
    <div><dt>Course</dt><dd>${d.course} <small>${esc(d.source)}, ${BASIS[d.basis] || esc(d.basis)}</small></dd></div>
    <div><dt>Textbook</dt><dd>${d.textbook}</dd></div>
    <div><dt>Write</dt><dd>${d.use}</dd></div></dl>`).join('')}</section>`;
}
const checkHTML = e => (e?.check ? `<section class="unsettled"><h3><span class="qm" aria-hidden="true">?</span>Not settled</h3><p>${e.check}</p></section>` : '');
const neqBadge = e => (e?.differs ? '<span class="neq-badge" title="Course and textbook differ"><span class="neq" aria-hidden="true">≠</span>Course ≠ textbook</span>' : '');

async function loadContent() {
  bundled = [];
  if (BUNDLED_PACKS.length) bundled = BUNDLED_PACKS.map(p => ({ ...p, bundled: true }));
  else {
    try { const r = await fetch('../content/cm2041.json'); if (r.ok) bundled.push({ ...(await r.json()), bundled: true }); } catch { /* no bundled pack */ }
  }
  content = mergePacks([...bundled, ...store.packs]);
  lexById = new Map(content.lexicon.map(e => [e.id, e]));
}
const currentModule = () => content.modules.find(m => m.code === store.prefs.module) || content.modules[0];
// Scope (per module): which chunks the scheduler may pick. See inScope in model.js.
const CALENDAR = globalThis.__Y2S2_CALENDAR__ || { assessments: [] };
const scopeOf = code => store.prefs.scope?.[code] || 'all';
function scopeOptions(mod) {
  const has = k => mod.chunks.some(c => (c.scope || []).includes(k));
  const dated = CALENDAR.assessments.filter(a => a.module === mod.code && a.date && new Date(a.date) >= new Date(new Date().toDateString())).sort((a, b) => a.date.localeCompare(b.date));
  const next = dated[0]?.id;
  const opts = [['all', 'Everything']];
  for (const k of ['CA1', 'CA2', 'final']) if (has(k)) opts.push([k, `${k === 'final' ? 'Final' : k}${k === next ? ' (next)' : ''}`]);
  for (const a of [...new Set(mod.chunks.map(c => c.id[0]))]) opts.push([`area:${a}`, areaName(mod, a)]);
  return opts;
}
function chunkOf(key) {
  const [code, id] = String(key).split('/');
  const mod = content.modules.find(m => m.code === code);
  return { mod, code, id, chunk: mod?.chunks.find(c => c.id === id) };
}
const shortName = key => { const { chunk, id } = chunkOf(key); return (chunk?.short || id || String(key)).replace('|', ' '); };

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 2600);
}
function updateSaveFlag() {
  const el = document.getElementById('saveflag');
  const n = store.unsaved();
  el.hidden = n <= 0;
  el.textContent = `${plural(n, 'attempt')} not saved to a file`;
}
const meta = rows => `<dl class="meta">${rows.filter(Boolean).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const calmEmpty = (title, text, action = '') => `<div class="detail"><div class="side"><h1 class="title-xl">${esc(title)}</h1></div><div class="main"><p class="lede">${esc(text)}</p><div class="btns">${action}</div></div></div>`;

/* =========================== The toy: lattice and triage =========================== */

// Seven-segment counters. Unlit segments are kept almost invisible so "0" never reads as "8".
const SEG = { a: [3, 0, 12, 3], b: [15, 3, 3, 12], c: [15, 17, 3, 12], d: [3, 29, 12, 3], e: [0, 17, 3, 12], f: [0, 3, 3, 12], g: [3, 14.5, 12, 3] };
const DIG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', ' ': '' };
function lcd(text, label) {
  const glyph = ch => `<svg viewBox="0 0 18 32">${Object.entries(SEG).map(([k, [x, y, w, h]]) => `<rect class="${(DIG[ch] ?? '').includes(k) ? 'on' : 'off'}" x="${x}" y="${y}" width="${w}" height="${h}" rx="1"/>`).join('')}</svg>`;
  return `<span class="lcd" role="img" aria-label="${esc(label)}">${[...text].map(glyph).join('')}</span>`;
}
const two = n => (n == null ? '--' : String(Math.max(0, Math.min(99, Math.round(n)))).padStart(2, ' '));

const R = 40, SQ3 = Math.sqrt(3);
const center = (col, row) => [R * SQ3 * (col + 0.5 * (row & 1)) + R * SQ3 / 2, R * 1.5 * row + R];
const vertices = (cx, cy, r = R) => [0, 1, 2, 3, 4, 5].map(i => { const a = Math.PI / 180 * (60 * i - 90); return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
const pts = vs => vs.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ');

function layout(mod, narrow) {
  const groups = [];
  for (const c of mod.chunks) {
    const g = groups.find(x => x.a === c.id[0]);
    g ? g.cs.push(c) : groups.push({ a: c.id[0], cs: [c] });
  }
  const pos = {}, w = 3;
  let C, Rw;
  if (!narrow) {
    C = groups.length * (w + 1) + 1;
    Rw = Math.max(...groups.map(g => Math.ceil(g.cs.length / w))) + 2;
    groups.forEach((g, gi) => g.cs.forEach((c, i) => { pos[c.id] = [1 + gi * (w + 1) + (i % w), 1 + Math.floor(i / w)]; }));
  } else {
    C = 4;
    let row = 1;
    for (const g of groups) {
      g.cs.forEach((c, i) => { pos[c.id] = [i % w, row + Math.floor(i / w)]; });
      row += Math.ceil(g.cs.length / w) + 1;
    }
    Rw = row;
  }
  return { pos, C, Rw };
}

function chunkHex(c, r, col, row, next, playing) {
  const [cx, cy] = center(col, row);
  const v = r.v;
  const vs = vertices(cx, cy, R - 3);
  const bonds = r.hasItems && v.seen ? Math.round(v.m * 6) : 0;
  const prev = ui.lastBonds[r.key] ?? 0;
  const arom = v.seen && v.m >= PARAMS.target && v.stage >= 2;
  const edges = vs.map((p, i) => {
    const q = vs[(i + 1) % 6];
    const solid = i < bonds;
    return `<line class="bond${solid ? '' : ' open'}${solid && i >= prev ? ' fresh' : ''}" style="animation-delay:${(i - prev) * 90}ms" x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${q[0].toFixed(1)}" y2="${q[1].toFixed(1)}"/>`;
  }).join('');
  ui.lastBonds[r.key] = bonds;
  let fillStyle = '', subs = [], subCls = 'sub';
  if (playing) { subs = (c.short || '').split('|').filter(Boolean); subCls = 'nm'; }
  else if (ui.mode === 'mastery') subs = [!r.hasItems ? 'empty' : v.seen ? `${Math.round(v.m * 100)}%` : 'new'];
  else if (ui.mode === 'due') { if (v.seen) fillStyle = `fill:var(--pink);fill-opacity:${Math.min(0.5, v.due * 0.22).toFixed(2)}`; subs = [v.seen ? `${Math.round(v.elapsed)}d` : '–']; }
  else if (ui.mode === 'marks') { fillStyle = `fill:var(--ink);fill-opacity:${(0.04 + 0.3 * (c.marks / r.max)).toFixed(2)}`; subs = [`${c.marks}m`]; }
  else if (ui.mode === 'errors') { subs = v.lastErr ? [v.lastErr.slice(0, 5)] : []; subCls = 'sub err'; }
  const idY = cy - (subs.length ? 4 + 5.5 * subs.length : 0);
  const selected = !playing && ui.selected === r.key;
  const cls = ['hex', 'chunk', r.hasItems ? '' : 'empty', r.out && !playing ? 'out' : '', next ? 'next' : '', selected ? 'selected' : ''].join(' ');
  const label = playing ? `${c.id} ${c.name}` : `${c.id} ${c.name}, ${r.hasItems ? (v.seen ? `${Math.round(v.m * 100)} percent` : 'not yet tried') : 'no items yet'}${next ? ', next up' : ''}`;
  return `<g class="${cls}" data-act="select" data-key="${esc(r.key)}" tabindex="0" role="button" aria-label="${esc(label)}">
    <polygon class="shape" points="${pts(vs)}" style="${fillStyle}"/>
    ${selected ? `<polygon class="outline" points="${pts(vertices(cx, cy, R + 1))}"/>` : ''}
    ${edges}
    ${arom ? `<circle class="arom" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${R * 0.5}"/>` : ''}
    <text class="id" x="${cx.toFixed(1)}" y="${idY.toFixed(1)}">${esc(c.id)}</text>
    ${subs.map((s, i) => `<text class="${subCls}" x="${cx.toFixed(1)}" y="${(idY + 14 + i * 11).toFixed(1)}">${esc(s)}</text>`).join('')}
    ${v.repeat && !playing ? `<text class="err" x="${(cx + R * 0.52).toFixed(1)}" y="${(cy - R * 0.5).toFixed(1)}">×</text>` : ''}
  </g>`;
}

// The ring reacts to the round: calm benzene, a radical on a streak, a cation after repeated misses, aromatic after a strong round.
const RING = {
  calm: { word: '' },
  radical: { word: 'radical' },
  cation: { word: 'unstable' },
  aromatic: { word: 'aromatic' },
};
function ringState() {
  const g = ui.game;
  if (!g) return 'calm';
  if (g.phase === 'done') return g.score >= 9 ? 'aromatic' : 'calm';
  if (g.misses >= 2) return 'cation';
  if (g.streak >= 3) return 'radical';
  return 'calm';
}
function ringHTML() {
  const st = ringState();
  const playing = ui.game?.phase === 'play';
  const inner = st === 'radical' ? '<circle class="dot" r="5.5"/>' : st === 'cation' ? '<path class="plus" d="M-9 0 H9 M0 -9 V9"/>' : '<circle class="in" r="12"/>';
  const halo = st === 'aromatic' ? `<polygon class="halo" points="${pts(vertices(0, 0, 33))}"/>` : '';
  const word = RING[st].word;
  return `<button class="ring-btn ${st}" data-act="${playing ? 'triage-stop' : 'triage-start'}" aria-label="${playing ? 'End the triage round' : 'Start a triage round'}${word ? `, ${word}` : ''}">
      <svg viewBox="-36 -36 72 72" aria-hidden="true">${halo}<polygon class="hexa" points="${pts(vertices(0, 0, 26))}"/>${inner}</svg>
    </button><span class="ring-word" aria-hidden="true">${word}</span>`;
}
function panelHTML() {
  const g = ui.game;
  const left = g?.phase === 'play' ? g.left : TRIAGE.secs;
  const right = g ? g.score : ui.lastRound?.score ?? null;
  ui.lcd = { l: left, r: right };
  return `<div class="readout"><span id="lcd-l">${lcd(two(left), `${left} seconds`)}</span><small>seconds</small></div>
    <div class="ring-wrap" id="ring">${ringHTML()}</div>
    <div class="readout right"><small>named</small><span id="lcd-r">${lcd(two(right), right == null ? 'no rounds yet' : `${right} named`)}</span></div>`;
}
function paintCounters() {
  const g = ui.game; if (!g) return;
  const left = g.phase === 'play' ? g.left : TRIAGE.secs;
  const l = document.getElementById('lcd-l'), r = document.getElementById('lcd-r');
  if (l && ui.lcd.l !== left) { l.innerHTML = lcd(two(left), `${left} seconds left`); ui.lcd.l = left; }
  if (r && ui.lcd.r !== g.score) { r.innerHTML = lcd(two(g.score), `${g.score} named`); ui.lcd.r = g.score; }
}
function paintRing() { const el = document.getElementById('ring'); if (el) el.innerHTML = ringHTML(); }

function stemHTML() {
  const g = ui.game;
  if (!g) return '';
  if (g.phase === 'done') {
    const n = g.results.length;
    const mean = n ? g.results.reduce((t, r) => t + r.secs, 0) / n : 0;
    const missed = g.results.filter(r => !r.right);
    const name = k => `${esc(chunkOf(k).id)} ${esc(shortName(k))}`;
    return `<p class="stem-count">Round complete</p>
      <p class="stem-text">${g.score} of ${n} named, ${mean.toFixed(1)} s on average.</p>
      ${missed.length ? `<ul class="stem-missed">${missed.map(r => `<li>${name(r.stem.item.chunk)}: ${r.key ? `you chose ${name(r.key)}` : 'time ran out'}</li>`).join('')}</ul>` : '<p class="stem-say good">Every question named correctly.</p>'}
      <div class="pill-row"><button class="pill go" data-act="triage-start">Play again</button><button class="pill" data-act="triage-stop">Done</button></div>`;
  }
  const s = g.stems[g.idx];
  if (!s) return '';
  return `<p class="stem-count">${g.idx + 1} of ${g.stems.length}</p>
    <div class="stem-text">${rich(s.html)}</div>
    <p class="stem-say${g.say ? ` ${g.sayCls}` : ''}" id="stem-say">${esc(g.say || 'Tap the chunk this question belongs to.')}</p>`;
}
function paintStem() {
  const el = document.getElementById('stem');
  if (!el) return;
  el.hidden = !ui.game;
  el.innerHTML = stemHTML();
  const g = ui.game;
  el.dataset.answer = g?.phase === 'play' && g.stems[g.idx] ? g.stems[g.idx].item.chunk : '';
}

function renderLattice() {
  const mod = currentModule();
  if (!mod) { $view.innerHTML = calmEmpty('No content loaded', 'Load a content pack on the Files page to build the lattice.', '<a class="btn" href="#/files">Open files</a>'); return; }
  document.getElementById('wm-module').textContent = mod.code;
  const now = Date.now();
  const attempts = store.progress.attempts;
  const scope = scopeOf(mod.code);
  const { list } = rank(content, attempts, now, mod.code, scope);
  const max = Math.max(...mod.chunks.map(c => c.marks || 1));
  ui.byKey = Object.fromEntries(list.map(r => [r.key, { ...r, max }]));
  const playing = !!ui.game;
  const inPlay = ui.game?.phase === 'play';
  const pn = inPlay ? null : pickNext(content, attempts, { now, moduleCode: mod.code, avoid: session.lastChunk, scope });
  const { pos, C, Rw } = layout(mod, window.innerWidth < 700);

  const used = new Set(Object.values(pos).map(p => p.join(',')));
  let filler = '';
  for (let row = 0; row < Rw; row++) for (let col = 0; col < C; col++) {
    if (used.has(`${col},${row}`)) continue;
    const [cx, cy] = center(col, row);
    filler += `<polygon class="filler" points="${pts(vertices(cx, cy, R - 3))}"/>`;
  }
  let areaLabels = '';
  const seen = new Set();
  for (const c of mod.chunks) {
    if (seen.has(c.id[0])) continue;
    seen.add(c.id[0]);
    const [cx, cy] = center(...pos[c.id]);
    const total = mod.chunks.filter(x => x.id[0] === c.id[0]).reduce((t, x) => t + x.marks, 0);
    areaLabels += `<text class="area" x="${(cx - R * SQ3 / 2).toFixed(1)}" y="${(cy - R * 1.25).toFixed(1)}">${esc(areaName(mod, c.id[0]))}, ${total} marks</text>`;
  }
  const hexes = mod.chunks.map(c => chunkHex(c, ui.byKey[`${mod.code}/${c.id}`], ...pos[c.id], pn?.key === `${mod.code}/${c.id}`, playing)).join('');
  const W = R * SQ3 * (C + 0.5), H = R * 1.5 * (Rw - 1) + 2 * R;

  const total = mod.chunks.reduce((t, c) => t + c.marks, 0);
  const atTarget = list.filter(r => r.v.seen && r.v.m >= PARAMS.target).reduce((t, r) => t + r.chunk.marks, 0);
  ui.atTargetLine = `${Math.round(100 * atTarget / total)}% of audited marks sit in chunks at the ${Math.round(PARAMS.target * 100)}% target`;

  const modes = [['mastery', 'Mastery'], ['due', 'Due'], ['marks', 'Marks'], ['errors', 'Errors']];
  const left = `${content.modules.length > 1 ? `<p class="cap">Module</p>${content.modules.map(m => `<button class="pill" data-act="module" data-code="${esc(m.code)}" aria-pressed="${m.code === mod.code}">${esc(m.code)}</button>`).join('')}` : ''}
    <p class="cap">Scope</p>
    <label class="scope-pick"><span class="sr">Practise only</span><select data-act="scope"${inPlay ? ' disabled' : ''}>${scopeOptions(mod).map(([k, l]) => `<option value="${esc(k)}"${k === scope ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
    <p class="cap">Colour by</p>
    ${modes.map(([k, l]) => `<button class="pill" data-act="mode" data-mode="${k}" aria-pressed="${ui.mode === k}"${inPlay ? ' disabled' : ''}>${l}</button>`).join('')}`;
  const right = `<p class="cap">${inPlay ? 'Triage in progress' : pn ? `Next: ${esc(pn.chunk.id)} ${esc(shortName(pn.key))}` : 'Nothing to practise'}</p>
    <a class="pill go" href="#/practice" data-act="practise-next"${pn || inPlay ? '' : ' aria-disabled="true"'}>Practise next</a>
    <button class="pill" data-act="${inPlay ? 'triage-stop' : 'triage-start'}">${inPlay ? 'End round' : 'Triage round'}</button>`;
  const body = `<div class="stem" id="stem"${playing ? '' : ' hidden'}></div>
    <div class="field"><svg viewBox="0 0 ${W.toFixed(0)} ${H.toFixed(0)}" role="group" aria-label="${esc(mod.code)} skill lattice">${filler}${areaLabels}${hexes}</svg></div>`;
  $view.innerHTML = `<div class="stage">
    <div class="rail left">${left}</div>
    <section class="instrument"><div class="panel">${panelHTML()}</div>${body}<div class="strip" id="strip"></div></section>
    <div class="rail right">${right}</div></div>`;
  paintStem();
  renderStrip();
}

function renderStrip() {
  const el = document.getElementById('strip');
  if (!el) return;
  if (ui.game?.phase === 'play') { el.innerHTML = '<span class="hint">Name the chunk by tapping its hexagon. The ring ends the round.</span>'; return; }
  const key = ui.hover || ui.selected;
  const r = key && ui.byKey?.[key];
  if (!r) {
    el.innerHTML = `<span class="hint">${esc(ui.atTargetLine || '')}. The ring starts a triage round: ten questions, twenty seconds each, and you name the chunk each one belongs to.</span>`;
    return;
  }
  const v = r.v;
  el.innerHTML = `<span class="id">${esc(r.chunk.id)}</span><span class="name">${esc(r.chunk.name)}</span>
    <dl><div><dt>marks</dt><dd>${r.chunk.marks}</dd></div>
    <div><dt>stage</dt><dd>${v.seen ? STAGE_LABEL[v.stage] : '–'}</dd></div>
    <div><dt>mastery</dt><dd>${v.seen ? `${Math.round(v.m * 100)}%` : 'untried'}</dd></div>
    <div><dt>last</dt><dd>${v.seen ? (v.elapsed < 1 ? 'today' : `${Math.round(v.elapsed)} d ago`) : '–'}</dd></div>
    ${v.lastErr ? `<div><dt>last error</dt><dd>${esc(v.lastErr)}${v.repeat ? ' (twice)' : ''}</dd></div>` : ''}</dl>
    <a class="pill" href="#/chunk/${esc(r.key)}">Open ${esc(r.chunk.id)}</a>
    ${r.hasItems ? `<button class="pill go" data-act="practise-chunk" data-key="${esc(r.key)}">Practise ${esc(r.chunk.id)}</button>` : ''}`;
}

// Triage: a question appears, you name its chunk by tapping the hexagon. Measures selection, not solving.
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function triageStart() {
  const mod = currentModule();
  if (!mod) return;
  const pool = content.items.filter(i => i.chunk.startsWith(`${mod.code}/`));
  if (new Set(pool.map(i => i.chunk)).size < 2) { toast('Triage needs items in at least two chunks.'); return; }
  triageAbort();
  const stems = [];
  let bag = [];
  while (stems.length < TRIAGE.n) {
    if (!bag.length) bag = shuffle([...pool]);
    let i = bag.findIndex(it => it.chunk !== stems.at(-1)?.item.chunk);
    if (i < 0) i = 0;
    const item = bag.splice(i, 1)[0];
    const seed = (Math.random() * 2 ** 32) >>> 0;
    const gv = item.gen ? generate(item.gen, seed) : null;
    stems.push({ item, seed, html: gv ? fill(item.prompt, gv.values, gv.params, item.sf) : item.prompt });
  }
  ui.game = { stems, idx: -1, score: 0, streak: 0, misses: 0, results: [], phase: 'play', timer: null, t0: 0, left: TRIAGE.secs, locked: true, say: '', sayCls: '' };
  ui.selected = null; ui.hover = null;
  renderLattice();
  triageNext();
}

function triageNext() {
  const g = ui.game;
  if (!g) return;
  if (!document.getElementById('stem')) { triageAbort(); return; }
  document.querySelectorAll('.hex.hit, .hex.miss, .hex.reveal').forEach(el => el.classList.remove('hit', 'miss', 'reveal'));
  g.idx += 1;
  if (g.idx >= g.stems.length) { triageFinish(); return; }
  g.locked = false; g.say = ''; g.sayCls = ''; g.left = TRIAGE.secs; g.t0 = performance.now();
  paintStem(); paintCounters(); paintRing(); renderStrip();
  clearInterval(g.timer);
  g.timer = setInterval(() => {
    const elapsed = (performance.now() - g.t0) / 1000;
    const left = Math.max(0, Math.ceil(TRIAGE.secs - elapsed));
    if (left !== g.left) { g.left = left; paintCounters(); }
    if (elapsed >= TRIAGE.secs) triageAnswer(null);
  }, 100);
}

function triageAnswer(key) {
  const g = ui.game;
  if (!g || g.phase !== 'play' || g.locked) return;
  g.locked = true;
  clearInterval(g.timer);
  const stem = g.stems[g.idx];
  const secs = Math.min(TRIAGE.secs, (performance.now() - g.t0) / 1000);
  const right = key === stem.item.chunk;
  g.results.push({ stem, key, right, secs });
  if (right) { g.score += 1; g.streak += 1; g.misses = 0; } else { g.streak = 0; g.misses += 1; }
  store.addAttempt({
    id: uid(), t: Date.now(), kind: 'triage', chunk: stem.item.chunk, guess: key, item: stem.item.id,
    seed: stem.item.gen ? stem.seed : undefined, score: right ? 1 : 0, marks: 1, secs: Math.round(secs * 10) / 10, err: null,
  });
  updateSaveFlag();
  const hex = k => (k ? document.querySelector(`g.chunk[data-key="${k}"]`) : null);
  if (right) hex(key)?.classList.add('hit');
  else { hex(key)?.classList.add('miss'); hex(stem.item.chunk)?.classList.add('reveal'); }
  const answer = `${chunkOf(stem.item.chunk).id} ${shortName(stem.item.chunk)}`;
  g.say = right ? (g.streak >= 3 ? `Right, ${g.streak} in a row.` : 'Right.') : key ? `It was ${answer}.` : `Time ran out: it was ${answer}.`;
  g.sayCls = right ? 'good' : 'bad';
  const say = document.getElementById('stem-say');
  if (say) { say.textContent = g.say; say.className = `stem-say ${g.sayCls}`; }
  paintCounters(); paintRing();
  setTimeout(() => { if (ui.game === g) triageNext(); }, right ? 650 : 1700);
}

function triageFinish() {
  const g = ui.game;
  if (!g) return;
  clearInterval(g.timer);
  g.phase = 'done';
  ui.lastRound = { score: g.score, n: g.results.length };
  renderLattice();
}
function triageAbort() { if (ui.game) clearInterval(ui.game.timer); ui.game = null; }
function triageStop() { triageAbort(); renderLattice(); }

/* =========================== Calm pages =========================== */

// Practice
function newRound() {
  let pick;
  const attempts = store.progress.attempts;
  if (session.forceChunk) {
    const { list, state } = rank(content, attempts, Date.now());
    const r = list.find(x => x.key === session.forceChunk);
    const items = content.items.filter(i => i.chunk === session.forceChunk);
    const seen = state[session.forceChunk]?.lastItem || {};
    items.sort((x, y) => (seen[x.id] ?? 0) - (seen[y.id] ?? 0));
    const chosen = items.find(i => i.id === session.forceItem) || items.find(i => !session.skipped.has(i.id)) || items[0];
    pick = r && items.length ? { ...r, item: chosen, stage: r.v.stage } : null;
    session.forceChunk = null; session.forceItem = null;
  } else {
    pick = pickNext(content, attempts, { moduleCode: currentModule()?.code, avoid: session.lastChunk, skipped: session.skipped, scope: scopeOf(currentModule()?.code) });
  }
  if (!pick) { session.cur = null; return; }
  const it = pick.item;
  const rand = () => (Math.random() * 2 ** 32) >>> 0;
  const seed = it.gen ? cleanSeed(it.gen, rand) : rand();
  const st = pick.stage;
  const open = it.gen ? Object.values(slipState(attempts, itemGens(content))).filter(s => s.open && s.gen === it.gen) : [];
  session.cur = {
    pick, it, seed, stage: st, start: Date.now(), phase: 'ask', result: null, ticks: new Set(), err: null,
    steps: {}, diag: null, slip: null, slip2: null, slipBy: null, because: open,
    g: it.gen ? generate(it.gen, seed) : null, wg: it.gen ? generate(it.gen, (seed ^ 0x5bd1e995) >>> 0) : null,
    showModel: st === 0 && it.type === 'self',
  };
}

function score(c) {
  if (c.it.type === 'numeric') return c.result ? c.result.score : 0;
  return c.ticks.size / (c.it.rubric || [1]).length;
}
const timerText = (c, s, target) => (c.stage === 3 ? `${fmtTime(s)} of ${fmtTime(target)}` : fmtTime(s));

function renderPractice() {
  clearInterval(session.timer);
  if (!session.cur || session.cur.phase === 'done' || session.forceChunk) newRound();
  const c = session.cur;
  if (!c) { $view.innerHTML = calmEmpty('Nothing to practise', 'No chunk has items yet. Load a content pack on the Files page.', '<a class="btn" href="#/files">Open files</a>'); return; }
  const { it, pick, g, wg, stage: st } = c;
  const marks = it.marks, target = targetSecs(marks);
  const T = tpl => (g ? fill(tpl, g.values, g.params, it.sf) : tpl);
  const Wk = tpl => fill(tpl, wg.values, wg.params, it.sf);
  const secs = Math.round(((c.end || Date.now()) - c.start) / 1000);
  const source = it.author === 'claude' ? 'Claude-written' : esc(it.source || '');

  // Lexicon drills: the entry's course-vs-textbook note shows while scaffolded (worked, guided) and after every reveal.
  const e = it.entry ? lexById.get(it.entry) : null;
  const notes = e ? differsHTML(e) + checkHTML(e) : '';
  const model = `<h2>Model answer</h2><div class="ans">${rich(it.answer)}</div>`;
  const after = e ? `${notes}${e.key ? `<h2>How the keys mark it</h2><p>${e.key}</p>` : ''}
    <p class="note">${esc(e.name)}${e.seen?.length ? `. Seen in ${esc(e.seen.join(', '))}` : ''}. <a href="#/lexicon" data-act="lex-show" data-entry="${esc(e.id)}">Open in the lexicon</a></p>` : '';
  let main = '', aside = '', acts = '';
  if (c.phase === 'ask') {
    if (it.type === 'numeric') {
      const steps = st === 1 ? STEPS[it.gen] || [] : [];
      main = `<form class="p-answer" data-form="numeric">${steps.length ? `<p class="note">Intermediate first: it shows where a slip happened.</p>${steps.map(s => `<label class="p-step"><span class="p-step-l">${rich(s.label)}</span><input data-step="${s.key}" inputmode="decimal" autocomplete="off" spellcheck="false"><span class="unit">${s.unit || ''}</span></label>`).join('')}<p class="p-step-l p-final-l">Answer</p>` : ''}
        <div class="p-final"><label for="v" class="sr">Your answer</label><input id="v" inputmode="decimal" autocomplete="off" spellcheck="false" aria-describedby="sfnote"><span class="unit">${rich(T(it.unit || ''))}</span></div></form>
        <p class="note" id="sfnote">${it.sf ? `${it.sf} significant figures: a wrong number costs a mark.` : 'A whole number.'} Enter checks it. E-notation works, as in 1.23e-4.</p>`;
      acts = '<button class="btn" data-act="check">Check</button><button class="btn link" data-act="skip">Skip</button>';
      if (st === 0) aside = `<h2>Worked example, other numbers</h2><div class="ans"><p>${rich(Wk(it.prompt))}</p><p>${rich(Wk(it.worked))}</p></div>`;
      if (st === 1 && it.hint) aside = `<h2>Hint</h2><p>${rich(T(it.hint))}</p>`;
    } else if (c.showModel) {
      main = '<p class="p-say">Study the model answer, then hide it and write your own from memory.</p>';
      aside = model + notes;
      acts = '<button class="btn" data-act="hide-model">Hide and answer</button><button class="btn link" data-act="skip">Skip</button>';
    } else {
      main = `<p class="p-say">${it.ask === 'product' || it.ask === 'reagent' ? 'Draw it on paper.' : 'Write or draw your answer on paper.'} Then show the model answer and mark yourself point by point.</p>`;
      if (st === 1 && it.hint) aside = `<h2>Hint</h2><p>${rich(T(it.hint))}</p>${notes}`;
      acts = '<button class="btn" data-act="reveal">Show answer</button><button class="btn link" data-act="skip">Skip</button>';
    }
  } else {
    const full = score(c) >= 1, slow = st === 3 && secs > target;
    if (full && slow && !c.err) c.err = 'time';
    if (it.type === 'numeric') {
      const got = Math.round(c.result.score * marks * 10) / 10;
      main = `<p class="p-result${c.result.ok ? '' : ' bad'}">${c.result.score === 1 ? 'Correct' : c.result.ok ? 'Value right' : 'Not right'}: ${got} of ${marks} marks.</p>
        <p class="p-say">You wrote ${esc(c.answer)}. ${esc(c.result.note)}</p>${diagHTML(c)}`;
      aside = `<h2>Worked solution</h2><div class="ans"><p>${rich(T(it.worked))}</p></div>`;
    } else {
      main = `<fieldset class="checks"><legend>Tick each point your answer made</legend>${(it.rubric || ['Matches the model answer']).map((r, i) => `<label><input type="checkbox" data-tick="${i}"${c.ticks.has(i) ? ' checked' : ''}><span>${rich(r)}</span></label>`).join('')}</fieldset>`;
      aside = model + after;
    }
    main += `<p class="note">${fmtTime(secs)} taken, against a CA pace of ${fmtTime(target)}.</p>
      <fieldset class="choices" id="errset"${!full || slow ? '' : ' hidden'}><legend>${full ? 'Right but slow: confirm' : 'What went wrong?'}</legend>
      ${ERRORS.map(e => `<label><input type="radio" name="err" value="${e}"${c.err === e ? ' checked' : ''}><span><b>${e[0].toUpperCase() + e.slice(1)}</b><small>${ERROR_HINT[e]}</small></span></label>`).join('')}</fieldset>
      <p class="note warn" id="lognote" role="alert"></p>`;
    acts = '<button class="btn" data-act="log">Log and next</button><button class="btn ghost" data-act="log-stop">Log and stop</button>';
  }

  $view.innerHTML = `<article class="practice">
    <header class="p-top">
      <p class="p-chunk"><a href="#/chunk/${esc(pick.key)}">${esc(pick.chunk.name)}</a><span>${esc(pick.chunk.id)}, ${plural(marks, 'mark')}, ${source}</span></p>
      <div class="p-right">
        <div class="seg" role="group" aria-label="Stage for this item">${STAGE_LABEL.map((l, i) => `<button data-act="stage" data-stage="${i}" aria-pressed="${i === st}"${c.phase === 'ask' ? '' : ' disabled'}>${l}</button>`).join('')}</div>
        <p class="p-time${st === 3 && secs > target ? ' over' : ''}" id="timer">${timerText(c, secs, target)}</p>
      </div>
    </header>
    <div class="p-grid${aside ? '' : ' solo'}">
      <div class="p-main">${c.phase === 'ask' && c.because?.length ? `<p class="note because">Picked to check an open slip: ${c.because.map(s => rich(slipInfo(s.key)?.label || '')).join('; ')}.</p>` : ''}<div class="p-q${e ? ' has-scheme' : ''}">${rich(T(it.prompt))}</div>${main}<div class="btns p-acts">${acts}</div></div>
      ${aside ? `<aside class="aside">${aside}</aside>` : ''}
    </div>
  </article>`;

  const inp = document.querySelector('[data-step]') || document.getElementById('v');
  if (inp) inp.focus({ preventScroll: true });
  if (c.phase === 'ask' && !c.showModel) {
    session.timer = setInterval(() => {
      const el = document.getElementById('timer');
      if (!el) { clearInterval(session.timer); return; }
      const s = Math.round((Date.now() - c.start) / 1000);
      el.textContent = timerText(c, s, target);
      el.classList.toggle('over', c.stage === 3 && s > target);
    }, 1000);
  }
}

function checkNumeric() {
  const c = session.cur, inp = document.getElementById('v');
  const ins = [...document.querySelectorAll('[data-step], #v')];
  if (!inp || !inp.value.trim()) {
    const at = ins.indexOf(document.activeElement);
    if (at >= 0 && at < ins.length - 1) { ins[at + 1].focus(); return; } // Enter in a step moves on
    toast('Type an answer first.'); inp?.focus(); return;
  }
  c.end = Date.now(); c.answer = inp.value;
  c.steps = Object.fromEntries([...document.querySelectorAll('[data-step]')].map(x => [x.dataset.step, x.value.trim()]).filter(([, v]) => v));
  c.result = markNumeric(inp.value, c.g.values.ans, { marks: c.it.marks, sf: c.it.sf });
  c.diag = c.it.gen ? diagnose(c.it.gen, c.g.values, inp.value, c.steps) : null;
  const m = c.diag?.matches;
  if (m?.length === 1) { c.slip = m[0].key; c.slip2 = m[0].also; c.err = m[0].slip.err; c.slipBy = 'auto'; }
  c.phase = 'mark'; renderPractice();
}

// What the numbers say: step values, then the slip (or slips) the answer fits.
function diagHTML(c) {
  const d = c.diag;
  if (!d) return '';
  const steps = d.steps.length ? `<ul class="step-check">${d.steps.map(s => `<li class="${s.ok ? 'ok' : 'bad'}">${rich(s.label)}: you wrote ${esc(s.input)}${s.ok ? ', right' : `; it is ${fmtNum(s.want, 4)}${s.unit ? ` ${s.unit}` : ''}`}.</li>`).join('')}</ul>` : '';
  if (c.result.ok) return steps && d.steps.some(s => !s.ok) ? `<div class="diag">${steps}<p>The answer is right, but this step isn't: check how you got it.</p></div>` : steps;
  const where = d.where === 'after' ? ' Your step is right, so the slip came after it.' : d.where === 'before' ? ' Your step is already off, so the slip came at or before it.' : '';
  const lab = m => `${rich(m.slip.label)}${m.extra ? `, and ${rich(m.extra.label).toLowerCase()}` : ''}`;
  const fix = m => `<p>${rich(m.slip.fix)}</p>${m.extra ? `<p>${rich(m.extra.fix)}</p>` : ''}`;
  if (c.slipBy === 'none') return `<div class="diag">${steps}<p>Noted: not that slip.${where} Choose what went wrong below.</p></div>`;
  if (!d.matches.length) return `<div class="diag">${steps}<h3>No slip I know gives this number</h3><p>${where.trim() || 'Compare your working with the worked solution.'}</p><p class="note">Choose what went wrong below. Your numbers are kept in the log, so new slips can be added from what you actually do.</p></div>`;
  if (d.matches.length === 1) {
    const m = d.matches[0];
    return `<div class="diag">${steps}<h3>Your number fits a slip</h3><p class="slip-name">${lab(m)}.</p>${fix(m)}
      <p class="note">${m.byStep ? 'Your step value fits it too. ' : where.trim() ? `${where.trim()} ` : ''}Inferred from your numbers, so it may be wrong. <button class="btn link" data-act="slip-none">Not this one</button></p></div>`;
  }
  return `<div class="diag">${steps}<h3>Your number fits more than one slip</h3>${where ? `<p>${where.trim()}</p>` : ''}
    <fieldset class="choices"><legend>Which was it?</legend>${d.matches.map((m, i) => `<label><input type="radio" name="slip" value="${i}"${c.slip === m.key && c.slip2 === m.also ? ' checked' : ''}><span><b>${lab(m)}</b><small>${rich(m.slip.fix)}</small></span></label>`).join('')}
    <label><input type="radio" name="slip" value="-1"${c.slipBy === 'none' ? ' checked' : ''}><span><b>Something else</b></span></label></fieldset></div>`;
}

function logAttempt(stop) {
  const c = session.cur;
  const s = score(c);
  const errVisible = !document.getElementById('errset')?.hidden;
  if (errVisible && !c.err) { document.getElementById('lognote').textContent = 'Choose what went wrong first: the scheduler uses it to catch repeat errors.'; return; }
  store.addAttempt({
    id: uid(), t: Date.now(), chunk: c.pick.key, item: c.it.id, stage: c.stage, score: Math.round(s * 1000) / 1000,
    marks: c.it.marks, secs: Math.round((c.end - c.start) / 1000), err: errVisible ? c.err : null,
    seed: c.it.gen ? c.seed : undefined, answer: c.answer, ticks: c.it.type === 'self' ? [...c.ticks] : undefined,
    slip: c.slip || undefined, slip2: c.slip2 || undefined, slipBy: c.slip ? c.slipBy : undefined,
    steps: Object.keys(c.steps || {}).length ? c.steps : undefined,
    unmatched: c.diag && !c.result?.ok && !c.diag.matches.length ? true : undefined,
  });
  updateSaveFlag();
  session.lastChunk = c.pick.key;
  c.phase = 'done';
  toast(`Logged: ${Math.round(s * c.it.marks * 10) / 10} of ${c.it.marks} marks on ${c.pick.chunk.id}.`);
  if (stop) location.hash = '#/lattice'; else renderPractice();
}

// Plates are developed by attempts: one trace per logged attempt (triage answers excluded).
function tracesFor(key, limit = 40) {
  const now = Date.now();
  const byId = new Map(content.items.map(i => [i.id, i]));
  return store.progress.attempts.filter(a => a.chunk === key && !isTriage(a)).sort((a, b) => a.t - b.t).slice(-limit).map(a => {
    const it = byId.get(a.item);
    let values = null;
    if (it?.gen && a.seed != null) { try { values = generate(it.gen, a.seed).values; } catch { values = null; } }
    const ent = it?.entry ? lexById.get(it.entry) : a.ref ? lexById.get(a.ref) : null;
    return { id: a.id, score: a.score, gen: it?.gen || null, values, fresh: now - a.t < 15 * 60e3 && !ui.developed.has(a.id), mol: ent ? ent.p?.[0] || ent.r?.[0] || null : null };
  });
}
// The molecules a CM2031 chunk's plate shows: each entry's main product (or its reactant when it has no product).
function chunkMols(key) {
  const seen = new Set(), out = [];
  for (const e of content.lexicon) {
    const smi = e.chunk === key ? e.p?.[0] || e.r?.[0] : null;
    if (!smi || seen.has(smi) || !content.molecules[smi]) continue;
    seen.add(smi); out.push({ smi, svg: content.molecules[smi] });
  }
  return out;
}
const markDeveloped = traces => traces.forEach(t => { if (t.fresh) ui.developed.add(t.id); });
const pageWidth = () => document.documentElement.clientWidth || window.innerWidth;
const heroSize = () => [pageWidth(), pageWidth() <= 900 ? window.innerHeight * 0.46 : Math.min(window.innerHeight * 0.62, 620)];

function chunkStatus(r) {
  if (!r.hasItems) return 'no items yet';
  if (!r.v.seen) return 'untried';
  return `${Math.round(r.v.m * 100)}% at ${STAGE_LABEL[r.v.stage].toLowerCase()}`;
}

// Gallery
function renderChunks() {
  const mod = currentModule();
  if (!mod) { $view.innerHTML = calmEmpty('No content loaded', 'Load a content pack on the Files page.', '<a class="btn" href="#/files">Open files</a>'); return; }
  const now = Date.now();
  const { list } = rank(content, store.progress.attempts, now, mod.code);
  const pn = pickNext(content, store.progress.attempts, { now, moduleCode: mod.code, avoid: session.lastChunk });
  const by = ui.sort;
  const rows = [...list];
  if (by === 'marks') rows.sort((a, b) => b.chunk.marks - a.chunk.marks);
  if (by === 'area') { const order = mod.chunks.map(c => c.id); rows.sort((a, b) => order.indexOf(a.chunk.id) - order.indexOf(b.chunk.id)); }
  if (by === 'priority' && pn) { const i = rows.findIndex(r => r.key === pn.key); rows.unshift(...rows.splice(i, 1)); }

  const developed = [];
  let html = '', i = 0, k = 0;
  while (i < rows.length) {
    const n = k++ % 2 === 0 ? 3 : 4;
    const part = rows.slice(i, i + n); i += n;
    html += `<div class="row r${n}">${part.map(r => {
      const [w, h] = n === 3 ? [600, 470] : [450, 450];
      const traces = tracesFor(r.key);
      developed.push(...traces);
      const isNext = pn && pn.key === r.key;
      return `<a class="tile${r.hasItems ? '' : ' empty'}" href="#/chunk/${esc(r.key)}">
        <span class="img">${plate(r.chunk.id, w, h, { traces, mols: chunkMols(r.key) })}</span>
        <span class="t1">${esc(r.chunk.name)}</span>
        <span class="t2">${isNext ? '<b>Next up</b>, ' : ''}${esc(KIND[r.chunk.kind] || '')}, ${r.chunk.marks} marks, ${chunkStatus(r)}</span>
      </a>`;
    }).join('')}</div>`;
  }
  const sorts = [['priority', 'Priority'], ['marks', 'Marks'], ['area', 'Area']];
  $view.innerHTML = `<div class="g-head">
      <p class="note">${content.lexicon.some(e => e.chunk.startsWith(`${mod.code}/`)) ? 'Each plate is a contact sheet of its chunk\'s molecules. One develops when you attempt its entry: full ink when right, faint when wrong.' : 'Every line on a plate is one of your attempts: full ink when right, faint when wrong. An untouched chunk shows only its outline.'}</p>
      <div class="seg" role="group" aria-label="Order chunks by"><span class="seg-label">Order by</span>${sorts.map(([key, l]) => `<button data-act="sort" data-sort="${key}" aria-pressed="${by === key}">${l}</button>`).join('')}</div>
    </div>
    <div class="gallery">${html}</div>`;
  markDeveloped(developed);
}

// Chunk page
function renderChunk(key) {
  const { mod, chunk, code, id } = chunkOf(key);
  if (!chunk) { $view.innerHTML = calmEmpty('Chunk not found', `There is no chunk called ${key} in the loaded content.`, '<a class="btn ghost" href="#/chunks">See all chunks</a>'); return; }
  const { list } = rank(content, store.progress.attempts, Date.now(), code);
  const v = list.find(x => x.key === key).v;
  const items = content.items.filter(i => i.chunk === key);
  const lexIn = content.lexicon.filter(e => e.chunk === key);
  const lexN = lexIn.length, lexDiff = lexIn.filter(e => e.differs).length;
  const atts = store.progress.attempts.filter(a => a.chunk === key && !isTriage(a)).sort((a, b) => b.t - a.t);
  const tri = store.progress.attempts.filter(a => a.chunk === key && isTriage(a));
  const triRight = tri.filter(a => a.score >= 1).length;
  const traces = tracesFor(key);
  const heroMols = chunkMols(key);
  const nxt = mod.chunks[(mod.chunks.indexOf(chunk) + 1) % mod.chunks.length];
  const nxtTraces = tracesFor(`${code}/${nxt.id}`);
  $view.innerHTML = `<figure class="hero">${plate(id, ...heroSize(), { traces, mols: heroMols })}</figure>
    <p class="hero-cap">${heroMols.length ? (traces.length ? `${plural(traces.length, 'attempt')} so far. A molecule develops when you attempt its entry: full ink when right, faint when wrong.` : 'Nothing developed yet. Each molecule develops when you attempt its entry.') : traces.length ? `${plural(traces.length, 'line')} on this plate, one per attempt. Numeric items redraw the exact problem you solved.` : 'Nothing developed yet. Each attempt you log adds a line to this plate.'}</p>
    <div class="detail">
      <div class="side">
        <h1 class="title-xl">${esc(chunk.name)}</h1>
        ${meta([
          ['Chunk', `${esc(code)} ${esc(id)}`], ['Area', esc(areaName(mod, id[0]))], ['Kind', KIND[chunk.kind] || ''], ['Audited marks', chunk.marks],
          ['Stage', v.seen ? STAGE_LABEL[v.stage] : 'Not started'], ['Mastery', v.seen ? `${Math.round(v.m * 100)}% (target ${Math.round(PARAMS.target * 100)}%)` : 'Untried'],
          ['Evidence', v.seen ? plural(v.n, 'attempt') : 'None'], v.seen && ['Memory half-life', `${v.h.toFixed(1)} days`],
          v.seen && ['Last tried', v.elapsed < 1 ? 'Today' : `${Math.round(v.elapsed)} days ago`], v.lastErr && ['Last error', `${esc(v.lastErr)}${v.repeat ? ', twice running' : ''}`],
          tri.length && ['Triage', `Named ${triRight} of ${tri.length}`],
        ])}
        ${items.length ? `<div class="btns"><button class="btn" data-act="practise-chunk" data-key="${esc(key)}">Practise this chunk</button></div>` : ''}
      </div>
      <div class="main">
        <p class="lede">${esc(chunk.blurb || '')}</p>
        ${lexN ? `<p><a href="#/lexicon" data-act="lex-chunk" data-key="${esc(key)}">${entries(lexN)} in the lexicon</a>${lexDiff ? `, ${lexDiff} where the course and the textbook differ` : ''}.</p>` : ''}
        <h2 class="h2">Items</h2>
        ${items.length ? `<ol class="items">${items.map(it => { const ent = it.entry && lexById.get(it.entry); return `<li><span><span class="it-text">${ent ? `${ASK[it.ask] || ''}: ${ent.nameHTML || esc(ent.name)} ${neqBadge(ent)}` : rich(blankFill(it.prompt))}</span>
          <small>${it.type === 'numeric' ? 'Numeric, fresh numbers each time' : 'Self-marked against a rubric'}, ${plural(it.marks, 'mark')}, ${it.author === 'claude' ? 'Claude-written' : esc(it.source)}</small></span>
          <button class="btn ghost" data-act="practise-item" data-key="${esc(key)}" data-item="${esc(it.id)}">Practise</button></li>`; }).join('')}</ol>`
          : '<p class="note">No items yet. They will come from the tutorial and worked-example packs still to be built.</p>'}
        <h2 class="h2">Attempts</h2>
        ${atts.length ? `<ol class="cv">${atts.slice(0, 30).map(a => `<li><span class="cv-when">${new Date(a.t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span><span>${Math.round(a.score * a.marks * 10) / 10} of ${a.marks} at ${(STAGE_LABEL[a.stage] || '').toLowerCase()}</span><span class="cv-err">${a.err ? esc(a.err) : ''}</span><span class="cv-num">${fmtTime(a.secs || 0)}</span></li>`).join('')}</ol>`
          : '<p class="note">No attempts yet.</p>'}
      </div>
    </div>
    <a class="nextchunk" href="#/chunk/${esc(code)}/${esc(nxt.id)}"><span class="img">${plate(nxt.id, 900, 260, { traces: nxtTraces, mols: chunkMols(`${code}/${nxt.id}`) })}</span><span><small>Next chunk</small><b>${esc(nxt.name)}</b></span></a>`;
  markDeveloped([...traces, ...nxtTraces]);
}

// Lexicon: lookup, not study. Each entry links to its drills.
const entries = n => `${n} ${n === 1 ? 'entry' : 'entries'}`;
function renderLexicon() {
  const L = content.lexicon;
  if (!L.length) { $view.innerHTML = calmEmpty('No lexicon loaded', 'The lexicon comes with the CM2031 pack. Load it on the Files page.', '<a class="btn" href="#/files">Open files</a>'); return; }
  const f = ui.lex;
  const topics = [...new Set(L.map(e => e.topic))];
  const nDiff = L.filter(e => e.differs).length;
  $view.innerHTML = `<div class="detail lex">
    <div class="side">
      <h1 class="title-xl">Lexicon</h1>
      <p class="note">CM2031 reagents: what each does, the rule that decides the product, and where it came up in the audited papers. RDKit checks every example reaction.</p>
      <label class="search"><span class="sr">Search the lexicon</span><input id="lex-q" type="search" placeholder="Search: NaBH4, Michael, epoxide" value="${esc(f.q)}" autocomplete="off" spellcheck="false"></label>
      <div class="seg lex-topics" role="group" aria-label="Topic"><button data-act="lex-topic" data-topic="" aria-pressed="${!f.topic}">All topics</button>${topics.map(t => `<button data-act="lex-topic" data-topic="${esc(t)}" aria-pressed="${f.topic === t}">${esc(t.replace('-', '–'))}</button>`).join('')}</div>
      <button class="toggle" data-act="lex-differs" aria-pressed="${f.differs}"><span class="neq" aria-hidden="true">≠</span><span>Only where the course and the textbook differ <small>${entries(nDiff)}</small></span></button>
      ${f.chunk ? `<p class="chip">Chunk: ${esc(chunkOf(f.chunk).chunk?.name || f.chunk)} <button class="btn link" data-act="lex-chunk" data-key="">Show every chunk</button></p>` : ''}
    </div>
    <div class="main"><p class="note lex-count" id="lex-count" aria-live="polite"></p><div id="lex-list"></div></div>
  </div>`;
  paintLexList();
  if (ui.lexFocus) {
    const el = document.getElementById(`lx-${ui.lexFocus}`);
    ui.lexFocus = null;
    if (el) { el.classList.add('focus'); el.scrollIntoView({ block: 'start' }); }
  }
}
function paintLexList() {
  const f = ui.lex, q = f.q.trim().toLowerCase();
  const shown = content.lexicon.filter(e => (!f.topic || e.topic === f.topic) && (!f.chunk || e.chunk === f.chunk) && (!f.differs || e.differs) && (!q || e.text.includes(q)));
  const count = document.getElementById('lex-count'), list = document.getElementById('lex-list');
  if (!count || !list) return;
  count.textContent = shown.length === content.lexicon.length ? `${entries(shown.length)}` : `${shown.length} of ${entries(content.lexicon.length)}`;
  list.innerHTML = shown.map(lexEntryHTML).join('') || '<p class="lede">Nothing matches. Try a reagent, a reaction name or a functional group.</p>';
}
function lexEntryHTML(e) {
  const its = content.items.filter(i => i.entry === e.id);
  const first = its.find(i => i.ask === 'product') || its[0];
  const { chunk } = chunkOf(e.chunk);
  return `<article class="lx" id="lx-${esc(e.id)}">
    <header class="lx-head"><h2>${e.nameHTML || esc(e.name)}</h2>${neqBadge(e)}</header>
    <p class="lx-meta">${esc(e.topic.replace('-', '–'))} · ${esc(e.family)}${chunk ? ` · <a href="#/chunk/${esc(e.chunk)}">${esc(chunk.name)}</a>` : ''}</p>
    ${e.r ? schemeHTML(e) : ''}
    <dl class="lx-body">
      <div><dt>Reagent</dt><dd>${e.reagent}</dd></div>
      <div><dt>Change</dt><dd>${e.change}</dd></div>
      <div><dt>Rule</dt><dd>${e.rule}</dd></div>
      ${e.key ? `<div><dt>Keys</dt><dd>${e.key}</dd></div>` : ''}
      ${e.seen?.length ? `<div><dt>Seen in</dt><dd>${e.seen.map(esc).join(', ')}</dd></div>` : ''}
    </dl>
    ${differsHTML(e)}${checkHTML(e)}
    ${first ? `<div class="btns"><button class="btn ghost" data-act="practise-item" data-key="${esc(e.chunk)}" data-item="${esc(first.id)}">Practise this</button><span class="note">${plural(its.length, 'drill')}</span></div>` : ''}
  </article>`;
}

// Log
function renderLog() {
  const all = [...store.progress.attempts].sort((a, b) => b.t - a.t);
  const done = all.filter(a => !isTriage(a));
  const tri = all.filter(isTriage);
  const shown = ui.logFilter ? done.filter(a => a.err === ui.logFilter) : done;
  const dayKey = t => new Date(t).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const days = new Map();
  const slot = a => { const d = dayKey(a.t); if (!days.has(d)) days.set(d, { d, latest: a.t, rows: [], tri: [] }); const s = days.get(d); s.latest = Math.max(s.latest, a.t); return s; };
  shown.forEach(a => slot(a).rows.push(a));
  if (!ui.logFilter) tri.forEach(a => slot(a).tri.push(a));
  const daysList = [...days.values()].sort((a, b) => b.latest - a.latest);
  const full = done.filter(a => a.score >= 1).length;
  const triRight = tri.filter(a => a.score >= 1).length;
  const slips = Object.values(slipState(store.progress.attempts, itemGens(content))).filter(x => slipInfo(x.key)).sort((a, b) => b.open - a.open || b.last - a.last);
  const slipsHTML = slips.length ? `<section class="day"><h2 class="h2">Slips</h2><p class="note">A slip opens when a wrong number is put down to it, and closes after two right answers in a row on the same kind of question at the independent or timed stage. Open slips pull their chunk forward.</p>
    <ol class="cv slips">${slips.map(x => { const info = slipInfo(x.key); return `<li class="${x.open ? 'open' : 'closed'}">
      <span class="cv-when">${x.open ? (x.repeat ? 'Repeated' : 'Open') : 'Closed'}</span>
      <span><b>${rich(info.label)}</b><small>${rich(info.fix)}</small></span>
      <span>${[...x.chunks].map(k => `<a href="#/chunk/${esc(k)}">${esc(chunkOf(k).chunk?.id || k)}</a>`).join(', ')}</span>
      <span class="cv-num">${x.n}×</span></li>`; }).join('')}</ol></section>` : '';
  const triRow = list => {
    const right = list.filter(a => a.score >= 1).length;
    const mean = list.reduce((t, a) => t + (a.secs || 0), 0) / list.length;
    return `<li class="cv-tri"><span class="cv-when">Triage</span><span>${right} of ${list.length} named</span><span class="cv-num">${mean.toFixed(1)} s each</span></li>`;
  };
  $view.innerHTML = `<div class="detail">
    <div class="side">
      <h1 class="title-xl">Log</h1>
      ${meta([['Attempts', done.length], ['Full marks', done.length ? `${full} (${Math.round(100 * full / done.length)}%)` : '–'],
        ...ERRORS.map(e => [`${e[0].toUpperCase() + e.slice(1)} errors`, done.filter(a => a.err === e).length]),
        tri.length && ['Triage', `${triRight} of ${tri.length} named`]])}
      <div class="btns"><button class="btn ghost" data-act="errors-csv">Download errors.csv</button></div>
      <div class="seg" role="group" aria-label="Show"><button data-act="log-filter" data-err="" aria-pressed="${!ui.logFilter}">All</button>
      ${ERRORS.map(e => `<button data-act="log-filter" data-err="${e}" aria-pressed="${ui.logFilter === e}">${e[0].toUpperCase() + e.slice(1)}</button>`).join('')}</div>
    </div>
    <div class="main">
      ${!all.length ? '<p class="lede">No attempts yet. Each attempt you log appears here, newest first.</p><div class="btns"><a class="btn" href="#/practice">Start practising</a></div>'
        : !daysList.length ? `<p class="lede">No attempts with ${esc(ui.logFilter)} errors.</p>`
        : slipsHTML + daysList.map(day => `<section class="day"><h2 class="h2">${esc(day.d)}</h2><ol class="cv">${day.rows.map(a => `<li>
          <span class="cv-when">${new Date(a.t).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</span>
          <a href="#/chunk/${esc(a.chunk)}">${esc(chunkOf(a.chunk).chunk?.name || a.chunk)}</a>
          <span>${Math.round(a.score * a.marks * 10) / 10} of ${a.marks} at ${(STAGE_LABEL[a.stage] || '').toLowerCase()}</span>
          <span class="cv-err">${a.err ? esc(a.err) : ''}${a.slip && slipInfo(a.slip) ? `<small>${rich(slipInfo(a.slip).label)}</small>` : ''}</span><span class="cv-num">${fmtTime(a.secs || 0)}</span></li>`).join('')}${day.tri.length ? triRow(day.tri) : ''}</ol></section>`).join('')}
    </div></div>`;
}

// Files
function renderFiles() {
  const p = store.progress;
  const saved = p.savedAt ? new Date(p.savedAt).toLocaleString() : 'Never';
  $view.innerHTML = `<div class="detail">
    <div class="side">
      <h1 class="title-xl">Files</h1>
      ${meta([['Attempts stored', p.attempts.length], ['Not yet in a file', store.unsaved()], ['Last saved', esc(saved)], ['Browser storage', store.persistent ? 'Working' : 'Blocked: progress lasts until this tab closes'], ['Content packs', bundled.length + store.packs.length]])}
    </div>
    <div class="main">
      <p class="lede">Progress is kept in this browser. Save a progress file to keep a copy or to move to another device. Loading one merges it with what is here, so nothing is overwritten.</p>
      <h2 class="h2">Progress</h2>
      <div class="btns"><button class="btn" data-act="save">Save progress</button><button class="btn ghost" data-act="load-progress">Load progress</button></div>
      <h2 class="h2">Error log</h2>
      <p>Every attempt that lost marks, from every view (practice, triage, Atlas, Forms), with its error class: one row each.</p>
      <div class="btns"><button class="btn ghost" data-act="errors-csv">Download errors.csv</button></div>
      <h2 class="h2">Content packs</h2>
      <p>Packs you load stay in this browser only, so past-paper items never have to be published with the site.</p>
      <ol class="cv">${bundled.map(b => `<li><span>${esc(b.name)}</span><span class="cv-num">Built in, ${plural(b.items.length, 'item')}</span></li>`).join('')}
        ${store.packs.map(b => `<li><span>${esc(b.name)}</span><span class="cv-num">${plural(b.items.length, 'item')}</span><button class="btn link" data-act="remove-pack" data-name="${esc(b.name)}">Remove</button></li>`).join('')}</ol>
      <div class="btns"><button class="btn ghost" data-act="load-pack">Load content pack</button></div>
      <h2 class="h2">Start over</h2>
      <p>Deletes every attempt stored in this browser. Save your progress first if you might want it back.</p>
      <div class="btns"><button class="btn ghost" data-act="reset">Delete stored progress</button></div>
    </div></div>`;
}

/* =========================== Events and routing =========================== */

const picker = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json', hidden: true });
document.body.append(picker);
function pickFile(onFile) {
  picker.value = '';
  picker.onchange = async () => { const f = picker.files[0]; if (!f) return; try { await onFile(f, await readFile(f)); } catch (e) { toast(e.message); } };
  picker.click();
}

const actions = {
  mode: el => { ui.mode = el.dataset.mode; renderLattice(); },
  module: el => { triageAbort(); store.setPref('module', el.dataset.code); ui.selected = null; renderLattice(); },
  select: el => {
    if (ui.game?.phase === 'play') { triageAnswer(el.dataset.key); return; }
    ui.selected = ui.selected === el.dataset.key ? null : el.dataset.key;
    renderLattice();
  },
  'triage-start': () => triageStart(),
  'triage-stop': () => triageStop(),
  'practise-next': (el, e) => { e.preventDefault(); session.forceChunk = null; if (session.cur?.phase !== 'ask') session.cur = null; go('practice'); },
  'practise-chunk': el => { focusModule(el.dataset.key); session.forceChunk = el.dataset.key; go('practice'); },
  'practise-item': el => { focusModule(el.dataset.key); session.forceChunk = el.dataset.key; session.forceItem = el.dataset.item; go('practice'); },
  sort: el => { ui.sort = el.dataset.sort; renderChunks(); },
  save: () => { store.exportProgress(); updateSaveFlag(); toast(`Saved ${plural(store.progress.attempts.length, 'attempt')} to a file.`); route(); },
  'load-progress': () => pickFile((f, obj) => { const n = store.importProgress(obj); updateSaveFlag(); toast(`Loaded ${f.name}: ${plural(n, 'new attempt')} merged.`); route(); }),
  'load-pack': () => pickFile(async (f, obj) => { store.addPack(obj); await loadContent(); toast(`Loaded ${obj.name || f.name}.`); route(); }),
  'remove-pack': async el => { store.removePack(el.dataset.name); await loadContent(); toast(`Removed ${el.dataset.name}.`); route(); },
  reset: () => {
    if (!confirm(`Delete all ${store.progress.attempts.length} stored attempts from this browser?`)) return;
    store.clearProgress(); triageAbort(); session.cur = null; ui.lastBonds = {}; ui.lastRound = null; ui.developed.clear();
    updateSaveFlag(); toast('Stored progress deleted.'); route();
  },
  stage: el => { const c = session.cur; c.stage = +el.dataset.stage; c.showModel = c.stage === 0 && c.it.type === 'self'; c.start = Date.now(); renderPractice(); },
  check: () => checkNumeric(),
  reveal: () => { session.cur.end = Date.now(); session.cur.phase = 'mark'; renderPractice(); },
  'hide-model': () => { session.cur.showModel = false; session.cur.start = Date.now(); renderPractice(); },
  'slip-none': () => { Object.assign(session.cur, { slip: null, slip2: null, slipBy: 'none', err: null }); renderPractice(); },
  skip: () => { session.skipped.add(session.cur.it.id); session.lastChunk = session.cur.pick.key; session.cur = null; renderPractice(); },
  log: () => logAttempt(false),
  'log-stop': () => logAttempt(true),
  'errors-csv': () => {
    const csv = errorsCSV(store.progress.attempts, k => chunkOf(k).chunk?.name || '');
    download(`errors-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv');
    toast(`Saved ${plural(csv.trim().split('\n').length - 1, 'error row')}.`);
  },
  'log-filter': el => { ui.logFilter = el.dataset.err || null; renderLog(); },
  'lex-topic': el => { ui.lex.topic = el.dataset.topic; renderLexicon(); },
  'lex-differs': () => { ui.lex.differs = !ui.lex.differs; renderLexicon(); },
  'lex-chunk': (el, e) => { e?.preventDefault(); ui.lex = { topic: '', q: '', differs: false, chunk: el.dataset.key || '' }; go('lexicon'); },
  'lex-show': (el, e) => { e?.preventDefault(); ui.lex = { topic: '', q: '', differs: false, chunk: '' }; ui.lexFocus = el.dataset.entry; go('lexicon'); },
};

$view.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') return;
  const fn = actions[el.dataset.act];
  if (fn) fn(el, e);
});
$view.addEventListener('keydown', e => {
  const el = e.target.closest('g[data-act]');
  if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); actions[el.dataset.act](el, e); }
});
$view.addEventListener('submit', e => { if (e.target.dataset.form === 'numeric') { e.preventDefault(); checkNumeric(); } });
// With step inputs the form has several fields, so Enter no longer submits it by itself.
$view.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.closest?.('[data-form="numeric"]')) { e.preventDefault(); checkNumeric(); } });
$view.addEventListener('input', e => {
  if (e.target.id !== 'lex-q') return;
  ui.lex.q = e.target.value;
  clearTimeout(paintLexList.h); paintLexList.h = setTimeout(paintLexList, 120);
});
$view.addEventListener('change', e => {
  if (e.target.matches('[data-act="scope"]')) {
    const code = currentModule()?.code;
    store.setPref('scope', { ...(store.prefs.scope || {}), [code]: e.target.value });
    if (session.cur?.phase !== 'ask') session.cur = null;
    renderLattice(); return;
  }
  const c = session.cur;
  if (!c) return;
  if (e.target.matches('[data-tick]')) {
    e.target.checked ? c.ticks.add(+e.target.dataset.tick) : c.ticks.delete(+e.target.dataset.tick);
    const full = score(c) >= 1, slow = c.stage === 3 && (c.end - c.start) / 1000 > targetSecs(c.it.marks);
    const set = document.getElementById('errset');
    set.hidden = full && !slow;
    set.querySelector('legend').textContent = full ? 'Right but slow: confirm' : 'What went wrong?';
  }
  if (e.target.name === 'err') c.err = e.target.value;
  if (e.target.name === 'slip') {
    const m = c.diag?.matches[+e.target.value];
    if (m) Object.assign(c, { slip: m.key, slip2: m.also, err: m.slip.err, slipBy: 'chosen' });
    else Object.assign(c, { slip: null, slip2: null, slipBy: 'none' });
    renderPractice();
  }
});
$view.addEventListener('mouseover', e => {
  if (ui.game?.phase === 'play') return;
  const g = e.target.closest('g.chunk');
  const k = g ? g.dataset.key : null;
  if (k !== ui.hover) { ui.hover = k; renderStrip(); }
});
$view.addEventListener('focusin', e => { if (ui.game?.phase === 'play') return; const g = e.target.closest('g.chunk'); if (g) { ui.hover = g.dataset.key; renderStrip(); } });

// Practising a chunk makes its module the current one, so "Practise next" stays in that module.
function focusModule(key) { const code = String(key).split('/')[0]; if (code && code !== currentModule()?.code && content.modules.some(m => m.code === code)) store.setPref('module', code); }
function go(r) { if (location.hash === `#/${r}`) route(); else location.hash = `#/${r}`; }

let lastWide = window.innerWidth >= 700;
window.addEventListener('resize', () => {
  const w = window.innerWidth >= 700;
  if (w !== lastWide) { lastWide = w; if ((location.hash.replace('#/', '').split('/')[0] || 'lattice') === 'lattice') renderLattice(); }
});

function route() {
  const parts = (location.hash.replace('#/', '') || 'lattice').split('/');
  const r = parts[0];
  if (ui.game && r !== 'lattice') triageAbort();
  const navKey = r === 'chunk' ? 'chunks' : r;
  document.querySelectorAll('[data-route]').forEach(a => (a.dataset.route === navKey ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  clearInterval(session.timer);
  ui.hover = null;
  document.body.dataset.page = r;
  const wm = document.getElementById('wm-module');
  if (wm) wm.textContent = currentModule()?.code || '';
  showEmbed(EMBEDS[r] ? r : null);
  if (EMBEDS[r]) { $view.innerHTML = ''; return; }
  if (r === 'chunk') { renderChunk(parts.slice(1).map(decodeURIComponent).join('/')); return; }
  ({ lattice: renderLattice, chunks: renderChunks, practice: renderPractice, lexicon: renderLexicon, log: renderLog, files: renderFiles }[r] || renderLattice)();
}

/* =========================== Embedded views: Atlas (CM2031) and Forms (CM2041) =========================== */
// Each is a built single-file page in an iframe, kept alive between visits. The app writes window.__Y2__ (the state the
// view needs) into it before its scripts run; the view sends attempts back by postMessage (app/prototypes/bridge.js),
// and they join the one attempt log. Atlas shows mastery per reaction, so it is rebuilt when attempts from elsewhere
// (the practice page, a loaded progress file) have changed it since it was built.
const VIEWS = globalThis.__Y2S2_VIEWS__ || {};
const EMBEDS = { atlas: { title: 'Atlas: CM2031 reactions', module: 'CM2031' }, forms: { title: 'Forms: CM2041 conditions and equations', module: 'CM2041' } };
const embedHost = document.getElementById('embed');
const frames = {};
function viewState(name) {
  if (name !== 'atlas') return {};
  const items = new Map(content.items.map(i => [i.id, i]));
  const refOf = a => (a.chunk.startsWith('CM2031/') ? a.ref || items.get(a.item)?.entry || null : null);
  return { atlas: refState(store.progress.attempts, refOf) };
}
function buildFrame(name) {
  frames[name]?.el.remove();
  const html = VIEWS[name];
  const el = document.createElement('iframe');
  el.title = EMBEDS[name].title;
  if (!html) { el.srcdoc = `<p style="font:16px sans-serif;padding:24px">This build has no ${name} view. Run python3 tools/build_app.py after building the prototype.</p>`; }
  else el.srcdoc = html.replace('<head>', `<head><script>window.__Y2__ = ${JSON.stringify(viewState(name)).replace(/</g, '\\u003c')};<\/script>`);
  embedHost.append(el);
  frames[name] = { el, n: store.progress.attempts.length };
}
function showEmbed(name) {
  embedHost.hidden = !name;
  for (const [k, f] of Object.entries(frames)) f.el.hidden = k !== name;
  if (!name) return;
  if (!frames[name] || (name === 'atlas' && frames[name].n !== store.progress.attempts.length)) buildFrame(name);
  if (EMBEDS[name].module && content.modules.some(m => m.code === EMBEDS[name].module)) store.setPref('module', EMBEDS[name].module);
  const wm = document.getElementById('wm-module'); if (wm) wm.textContent = EMBEDS[name].module;
}
window.addEventListener('message', e => {
  const d = e.data;
  if (!d || d.y2s2 !== 'attempt') return;
  const from = Object.entries(frames).find(([, f]) => f.el.contentWindow === e.source);
  if (!from || !validAttempt(d.at)) return;
  if (store.addAttempt(d.at)) { from[1].n = store.progress.attempts.length; updateSaveFlag(); }
});

window.addEventListener('hashchange', () => { route(); $view.focus({ preventScroll: true }); window.scrollTo(0, 0); });
window.addEventListener('beforeunload', e => { if (!store.persistent && store.unsaved() > 0) { e.preventDefault(); e.returnValue = ''; } });

(async () => { await loadContent(); updateSaveFlag(); route(); })();
