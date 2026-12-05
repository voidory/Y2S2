import { STAGES, ERRORS, ERROR_HINT, PARAMS, rank, targetSecs, itemGens, movesMastery, refState } from './model.js';
import { generate, fill, blankFill, markNumeric, fmtNum, TEX_MACROS } from './gen.js';
import { STEPS, cleanSeed, diagnose, slipState, slipInfo } from './slips.js';
import { store, mergePacks, readFile, BUNDLED_PACKS, errorsCSV, download, validAttempt } from './store.js';
import { detect, pickedOf } from './detect.js';
import { ORDERS, sessionPick, triageStems, fixSpec, fixOf } from './plan.js';

// The app in the round 7 layout (app/prototypes/round7, reports/design-round7_v1_2026-12-05.md): one frame of a top
// line (nav as words), a stage, a readout column and a dock whose sentence words are the controls.
// Pages: practise (home: the chunk index), atlas and forms (embedded views), stats (patterns + run-up), log.
// Also: session (practice or triage), chunk, lexicon, files.

const $ = id => document.getElementById(id);
const top = $('top'), stage = $('stage'), read = $('read'), dock = $('dock');
let bundled = [];
let content = { modules: [], items: [], lexicon: [], molecules: {} };
let lexById = new Map();
const ui = { page: 'practise', hover: null, rows: {}, logFilter: null, statsCode: null, lex: { topic: '', q: '', differs: false, chunk: '' }, lexFocus: null };
let S = null;            // the running session: { spec, ss, results, cur, tri, done }
let timer = null;
const TRIAGE_SECS = 20;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const rand32 = () => (Math.random() * 2 ** 32) >>> 0;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const pct = m => `${Math.round(m * 100)}%`;
const isTriage = a => !movesMastery(a);
const KC = k => `<span class="kc" style="color:inherit;border-color:currentColor">${k}</span>`;
const WORD = { CM2041: 'physical', CM2031: 'organic' };
const AREA_NAME = { T: 'Thermodynamics', K: 'Kinetics', S: 'Interactions and surfaces' };
const areaName = (mod, a) => mod?.areas?.[a] || AREA_NAME[a] || a;
const ASK = { product: 'Product', reagent: 'Reagents', rule: 'Rule' };
const BASIS = { notes: "lecturer's notes", key: "lecturer's answer key", script: "handwritten script, not the lecturer's" };
const KIND = { computation: 'Computation', data: 'Data to model', derivation: 'Derivation', explanation: 'Explanation', transfer: 'Transfer', recall: 'Recall',
  predict: 'Products and reagents', mechanism: 'Mechanism', synthesis: 'Synthesis' };

/* =========================== Rich content: maths, schemes, course notes =========================== */

const molHTML = smi => content.molecules[smi] || `<code class="smiles">${esc(smi)}</code>`;
const UNKNOWN = '<span class="unknown" role="img" aria-label="unknown">?</span>';
function schemeHTML(e, { hide = '', main = false } = {}) {
  const side = list => (list.length ? list.map(molHTML).join('<span class="plus">+</span>') : '');
  const r = main ? e.r.slice(0, 1) : e.r, p = main ? e.p.slice(0, 1) : e.p;
  return `<figure class="scheme"><span class="side">${side(r)}</span>
    <span class="arrow"><span class="above">${hide === 'a' ? UNKNOWN : e.above || ''}</span><span class="shaft"></span></span>
    <span class="side">${hide === 'p' ? UNKNOWN : side(p)}</span></figure>`;
}
// Maths: $...$ inline and $$...$$ display, typeset by KaTeX (inlined in the built page).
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
function differsHTML(e) {
  if (!e?.differs) return '';
  return `<section class="differs"><h3><span class="neq" aria-hidden="true">≠</span>Course and textbook differ</h3>${e.differs.map(d => `<dl>
    <div><dt>Course</dt><dd>${d.course} <small>${esc(d.source)}, ${BASIS[d.basis] || esc(d.basis)}</small></dd></div>
    <div><dt>Textbook</dt><dd>${d.textbook}</dd></div>
    <div><dt>Write</dt><dd>${d.use}</dd></div></dl>`).join('')}</section>`;
}
const checkHTML = e => (e?.check ? `<section class="unsettled"><h3><span class="qm" aria-hidden="true">?</span>Not settled</h3><p>${e.check}</p></section>` : '');
const neqBadge = e => (e?.differs ? '<span class="neq-badge" title="Course and textbook differ"><span class="neq" aria-hidden="true">≠</span>Course ≠ textbook</span>' : '');

/* =========================== Content, prefs, small helpers =========================== */

async function loadContent() {
  bundled = [];
  if (BUNDLED_PACKS.length) bundled = BUNDLED_PACKS.map(p => ({ ...p, bundled: true }));
  else {
    for (const n of ['cm2041', 'cm2031']) {
      try { const r = await fetch(`../content/${n}.json`); if (r.ok) bundled.push({ ...(await r.json()), bundled: true }); } catch { /* no bundled pack */ }
    }
  }
  content = mergePacks([...bundled, ...store.packs]);
  lexById = new Map(content.lexicon.map(e => [e.id, e]));
}
const currentModule = () => content.modules.find(m => m.code === store.prefs.module) || content.modules[0];
const modOf = code => content.modules.find(m => m.code === code);
function chunkOf(key) {
  const [code, id] = String(key).split('/');
  const mod = modOf(code);
  return { mod, code, id, chunk: mod?.chunks.find(c => c.id === id) };
}
const nameOf = key => chunkOf(key).chunk?.name || key;
const idOf = key => String(key).split('/')[1] || key;
const homePrefs = () => ({ order: 'sched', len: 10, mode: 'solve', ...(store.prefs.home || {}) });
const setHome = patch => store.setPref('home', { ...homePrefs(), ...patch });
const scopeOf = code => store.prefs.scope?.[code] || 'all';
const setScope = (code, v) => store.setPref('scope', { ...(store.prefs.scope || {}), [code]: v });

// Assessment dates: calendar.json when set; until then PLACEHOLDERS, labelled as such wherever shown.
// CM2031's CAs follow last year's timing (week 5; 7 Apr); every other date is a guess.
const CALENDAR = globalThis.__Y2S2_CALENDAR__ || { assessments: [] };
const PLACEHOLDER = { 'CM2031/CA1': '2027-02-08', 'CM2031/CA2': '2027-04-06', 'CM2031/final': '2027-05-04', 'CM2041/CA1': '2027-02-15', 'CM2041/CA2': '2027-04-12', 'CM2041/final': '2027-05-07' };
const assessments = code => CALENDAR.assessments.filter(a => a.module === code).map(a => ({ ...a, when: a.date || PLACEHOLDER[`${code}/${a.id}`], placeholder: !a.date })).filter(a => a.when);
const asName = id => (id === 'final' ? 'Final' : id);

function scopes(mod) {
  const has = k => mod.chunks.some(c => (c.scope || []).includes(k));
  const next = assessments(mod.code).filter(a => !a.placeholder && new Date(a.when) >= new Date(new Date().toDateString())).sort((a, b) => a.when.localeCompare(b.when))[0]?.id;
  const o = [['all', 'everything', 'every chunk']];
  for (const k of ['CA1', 'CA2', 'final']) if (has(k)) o.push([k, k === 'final' ? 'the final' : k, `${mod.chunks.filter(c => (c.scope || []).includes(k)).length} chunks${k === next ? ', next up' : ''}`]);
  for (const a of [...new Set(mod.chunks.map(c => c.id[0]))]) o.push([`area:${a}`, areaName(mod, a).replace(/^\w/, ch => ch.toLowerCase()).replace(/^(ito|qiao)/, w => w[0].toUpperCase() + w.slice(1)), `the ${a} chunks`]);
  return o;
}
const scopeWord = (mod, s) => (scopes(mod).find(x => x[0] === s) || scopes(mod)[0])[1];

function toast(msg) {
  const t = $('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 2600);
}
const say = t => { const l = $('live'); l.textContent = ''; requestAnimationFrame(() => { l.textContent = t; }); };
const go = r => { if (location.hash === `#/${r}`) route(); else location.hash = `#/${r}`; };

/* ---- sentence menus: the words are the controls */
let menuEl = null, menuFor = null;
function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; menuFor?.setAttribute('aria-expanded', 'false'); menuFor = null; } }
function openMenu(btn, opts, cur, onPick) {
  if (menuFor === btn) { closeMenu(); return; }
  closeMenu();
  const m = document.createElement('div');
  m.className = 'menu'; m.setAttribute('role', 'menu');
  m.innerHTML = opts.map(([v, l, note]) => `<button type="button" role="menuitemradio" aria-checked="${String(v) === String(cur)}" data-v="${esc(v)}">${esc(l)}${note ? `<small>${esc(note)}</small>` : ''}</button>`).join('');
  document.body.appendChild(m); menuEl = m; menuFor = btn; btn.setAttribute('aria-expanded', 'true');
  const b = btn.getBoundingClientRect(), up = b.top > innerHeight / 2;
  m.style.left = `${Math.max(8, Math.min(b.left, innerWidth - m.offsetWidth - 8))}px`;
  if (up) m.style.bottom = `${innerHeight - b.top + 6}px`; else m.style.top = `${b.bottom + 6}px`;
  m.addEventListener('click', e => { const x = e.target.closest('button'); if (!x) return; e.stopPropagation(); const v = x.dataset.v; closeMenu(); onPick(v); btn.focus(); });
  m.addEventListener('keydown', e => {
    const it = [...m.querySelectorAll('button')], i = it.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); it[(i + 1) % it.length].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); it[(i - 1 + it.length) % it.length].focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); btn.focus(); }
  });
  (m.querySelector('[aria-checked="true"]') || m.querySelector('button')).focus();
}
document.addEventListener('click', e => { if (menuEl && !e.target.closest('.menu') && e.target !== menuFor) closeMenu(); });

/* =========================== Stats: findings =========================== */

const detectPrefs = () => ({ minTotal: 40, minSide: 3, dismissed: [], ...(store.prefs.detect || {}) });
const setDetect = patch => store.setPref('detect', { ...detectPrefs(), ...patch });
function findings() {
  const p = detectPrefs();
  const F = detect(store.progress.attempts, Date.now(), { minTotal: p.minTotal, minSide: p.minSide, dismissed: p.dismissed.map(d => d.key) });
  for (const f of F.flags) f.fix = fixOf(f);
  return F;
}
const dot = a => (a.score >= 0.8 ? '●' : '○');
const when = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
function startFix(f) { startSession(fixSpec(f, content)); }

/* =========================== Top line =========================== */

const PAGES = ['practise', 'atlas', 'forms', 'stats', 'log'];
function nav() {
  const cur = { session: 'practise', chunk: 'practise' }[ui.page] || ui.page;
  const n = findings().flags.length, un = store.unsaved();
  top.innerHTML = `<a class="mark" href="#/practise">Y2S2</a><p class="nav" role="navigation" aria-label="Pages">${PAGES.map((p, i) => `<a href="#/${p}"${cur === p ? ' aria-current="page"' : ''}>${p}${p === 'stats' && n ? `<span class="fl" title="${plural(n, 'pattern')} found">${n}</span>` : ''}<span class="k">${i + 1}</span></a>`).join('<span class="sl">/</span>')}</p>
    <span class="right">${un > 0 ? `<a class="unsaved" href="#/files">${plural(un, 'attempt')} not saved to a file</a>` : ''}<a href="#/lexicon"${cur === 'lexicon' ? ' aria-current="page"' : ''}>lexicon</a><a href="#/files"${cur === 'files' ? ' aria-current="page"' : ''}>files</a></span>`;
}
const noContent = () => {
  stage.innerHTML = '<div class="pg"><h1>No content loaded</h1><p class="lede">Load a content pack on the Files page.</p></div>';
  read.innerHTML = ''; dock.innerHTML = '<div class="ticket"><p class="sent">Nothing to practise yet.</p><a class="start" href="#/files">Files</a></div>';
};

/* =========================== Practise (home): the chunk index =========================== */

const LEN = [[5, 'five'], [10, 'ten'], [20, 'twenty'], ['all', 'as many']];
const MODES = [['solve', 'Practise', 'solve each question'], ['triage', 'Name', 'triage: name the chunk of each question, solve nothing']];
const H = { sel: new Set(), code: null };
const tier = m => (m >= 50 ? 3 : m >= 20 ? 2 : 1);

function renderHome() {
  const mod = currentModule();
  if (!mod) return noContent();
  if (H.code !== mod.code) { H.sel.clear(); H.code = mod.code; }
  const scope = scopeOf(mod.code);
  const { list } = rank(content, store.progress.attempts, Date.now(), mod.code, scope);
  ui.rows = Object.fromEntries(list.map(r => [r.chunk.id, r]));
  const pick = H.sel.size ? null : list.find(r => r.hasItems && !r.out);
  const areas = [...new Set(mod.chunks.map(c => c.id[0]))];
  const total = mod.chunks.reduce((t, c) => t + c.marks, 0);
  const at = list.filter(r => r.v.seen && r.v.m >= PARAMS.target).reduce((t, r) => t + r.chunk.marks, 0);
  stage.innerHTML = `<div class="ix">
    <p class="mods" role="tablist" aria-label="Module">${content.modules.map(m => `<button type="button" role="tab" data-a="mod" data-code="${esc(m.code)}" aria-selected="${m.code === mod.code}">${esc(WORD[m.code] || m.code)}<span class="cc">${esc(m.code)}</span></button>`).join('<span class="sl">/</span>')}
      <span class="tally">${Math.round(100 * at / total)}% of ${total} audited marks at the ${pct(PARAMS.target)} target</span></p>
    <div class="cols" style="--n:${areas.length}">${areas.map(a => {
      const cs = mod.chunks.filter(c => c.id[0] === a), mk = cs.reduce((t, c) => t + c.marks, 0);
      return `<section class="col"><h2 class="ah">${esc(areaName(mod, a))}<span>${mk} marks</span></h2><ol>${cs.map(c => {
        const r = ui.rows[c.id], v = r.v;
        const cls = ['ch', `t${tier(c.marks)}`, r.out ? 'out' : '', r.hasItems ? '' : 'none', H.sel.has(c.id) ? 'sel' : '', pick && pick.chunk.id === c.id ? 'pick' : ''].join(' ');
        return `<li><button type="button" class="${cls}" data-a="ch" data-id="${esc(c.id)}" style="--m:${v.seen ? v.m.toFixed(3) : 0}" aria-pressed="${H.sel.has(c.id)}"${r.hasItems ? '' : ' aria-disabled="true"'}>
          <span class="id">${esc(c.id)}</span><span class="nm">${esc(c.name)}</span><span class="pc">${!r.hasItems ? 'no items' : v.seen ? pct(v.m) : 'new'}</span>${v.lastErr ? `<span class="le">${esc(v.lastErr)}${v.repeat ? ' (twice)' : ''}</span>` : ''}</button></li>`;
      }).join('')}</ol></section>`;
    }).join('')}</div></div>`;
  homeRead();
  homeDock(mod, pick);
}

function homeRead() {
  const mod = currentModule();
  const id = ui.hover || (H.sel.size === 1 ? [...H.sel][0] : null);
  const r = id && ui.rows[id];
  if (!r) {
    const F = findings();
    const fl = F.flags.filter(f => f.chunks.some(k => k.startsWith(`${mod.code}/`))).slice(0, 2);
    const head = !F.active ? `<p class="hd2" style="margin-top:0">Stats</p><p class="sm">Patterns are looked for after ${F.need} attempts; ${F.total} so far.</p>`
      : fl.length ? `<h2>From Stats</h2>${fl.map(f => `<div class="fx"><p class="fxn">${f.chunks.map(idOf).join(' · ')}: ${esc(f.name.toLowerCase())}</p><p class="sm">${esc(f.says.split('. ')[0].replace(/\.$/, ''))}.</p><button type="button" class="fxb" data-a="fix" data-key="${esc(f.key)}">▸ ${esc(f.fix.label)}</button></div>`).join('')}<p><a class="link" href="#/stats">All ${plural(F.flags.length, 'pattern')}, with the evidence →</a></p>`
      : `<p class="hd2" style="margin-top:0">Stats</p><p class="sm">No patterns in ${esc(mod.code)} right now (${F.total} attempts read).</p>`;
    read.innerHTML = `${head}<h2 style="margin-top:var(--sp5)">How to read it</h2><p>Each line is a chunk. <b>Size</b> is the marks it carried in past papers; <b>weight</b> is your mastery, so the page darkens as you learn.</p>
      <p>The <span style="color:var(--act)">▸</span> marks what the scheduler would give you next. Faded chunks are outside the scope set in the sentence below.</p>
      <p>Click chunks to practise only those; click again to clear.</p>
      <p class="hd2">Keys</p><p class="sm">1–5 pages · M module · S start · T practise or name</p>`;
    return;
  }
  const c = r.chunk, v = r.v, key = r.key;
  const tri = store.progress.attempts.filter(a => a.chunk === key && a.kind === 'triage');
  read.innerHTML = `<h2>${esc(c.id)} ${esc(c.name)}</h2><dl><dt>marks</dt><dd>${c.marks}</dd><dt>mastery</dt><dd>${v.seen ? pct(v.m) : 'untried'}</dd>
    <dt>stage</dt><dd>${v.seen ? STAGES[v.stage] : '–'}</dd><dt>last</dt><dd>${v.seen ? (v.elapsed < 1 ? 'today' : `${Math.round(v.elapsed)} d ago`) : '–'}</dd>
    ${v.lastErr ? `<dt>last error</dt><dd>${esc(v.lastErr)}${v.repeat ? ', twice' : ''}</dd>` : ''}${tri.length ? `<dt>triage</dt><dd>${tri.filter(a => a.score >= 1).length} of ${tri.length} named</dd>` : ''}
    <dt>in</dt><dd>${esc((c.scope || []).map(asName).join(', ') || '–')}</dd></dl>
    <p class="sm">${esc(KIND[c.kind] || c.kind || '')} · ${v.seen ? plural(v.n, 'attempt') : 'no attempts yet'}</p>
    <p><a class="link" href="#/chunk/${esc(key)}">Open ${esc(c.id)}: items, attempts →</a></p>`;
}

function homeDock(mod, pick) {
  const hp = homePrefs(), sel = [...H.sel];
  const what = sel.length ? `<span class="w" data-a="clear" title="Clear the selection">${sel.length === 1 ? esc(ui.rows[sel[0]].chunk.name) : `${sel.length} chosen chunks`}</span>`
    : `<span class="w" data-a="scope" aria-haspopup="menu">${esc(scopeWord(mod, scopeOf(mod.code)))}</span>`;
  const len = `<span class="w" data-a="len" aria-haspopup="menu">${(LEN.find(l => String(l[0]) === String(hp.len)) || LEN[1])[1]}</span>`;
  const modeW = `<span class="w" data-a="mode" aria-haspopup="menu">${hp.mode === 'triage' ? 'Name' : 'Practise'}</span>`;
  const sent = hp.mode === 'triage'
    ? `${modeW} the chunk of ${len} questions from ${what}.`
    : `${modeW} ${len} questions from ${what}, <span class="w" data-a="ord" aria-haspopup="menu">${(ORDERS.find(o => o[0] === hp.order) || ORDERS[0])[1]}</span>${pick ? `<span class="nx">, starting with ${esc(pick.chunk.name)}</span>` : ''}.`;
  dock.innerHTML = `<div class="ticket"><p class="sent">${sent}</p><button type="button" class="start" data-a="start"><span class="tri"></span>Start ${KC('S')}</button></div>`;
}

function homeSpec() {
  const mod = currentModule(), hp = homePrefs(), scope = scopeOf(mod.code);
  const n = hp.len === 'all' ? Infinity : +hp.len;
  let chunks = H.sel.size ? [...H.sel].map(id => `${mod.code}/${id}`) : null;
  if (hp.mode === 'triage' && !chunks) {
    const { list } = rank(content, store.progress.attempts, Date.now(), mod.code, scope);
    chunks = list.filter(r => r.hasItems && !r.out).map(r => r.key);
  }
  return { mode: hp.mode, code: mod.code, scope, chunks, order: hp.order, n: hp.mode === 'triage' && !Number.isFinite(n) ? 20 : n };
}

/* =========================== Sessions =========================== */

// A session object for a spec, or null (with a toast) when the spec can't be filled.
function makeSession(spec) {
  const s = { spec, ss: { picks: [], skipped: new Set() }, results: [], cur: null, done: false };
  if (spec.mode !== 'triage') return s;
  const stems = triageStems(content, spec);
  if (!stems.length) { toast('Naming needs items in at least two chunks: choose more chunks or a wider scope.'); return null; }
  s.tri = { i: 0, locked: false, stems: stems.map(item => {
    const seed = rand32(), gv = item.gen ? generate(item.gen, seed) : null;
    return { item, seed, html: gv ? fill(item.prompt, gv.values, gv.params, item.sf) : item.prompt };
  }) };
  return s;
}
function startSession(spec) {
  const s = makeSession(spec);
  if (!s) return;
  S = s;
  if (location.hash === '#/session') route(); else location.hash = '#/session';
}

function makeCur(pick) {
  const it = pick.item, attempts = store.progress.attempts;
  const seed = it.gen ? cleanSeed(it.gen, rand32) : rand32();
  const open = it.gen ? Object.values(slipState(attempts, itemGens(content))).filter(s => s.open && s.gen === it.gen) : [];
  return {
    pick, it, seed, stage: pick.stage, start: Date.now(), phase: 'ask', result: null, ticks: new Set(), err: null,
    steps: {}, diag: null, slip: null, slip2: null, slipBy: null, because: open,
    g: it.gen ? generate(it.gen, seed) : null, wg: it.gen ? generate(it.gen, (seed ^ 0x5bd1e995) >>> 0) : null,
    showModel: pick.stage === 0 && it.type === 'self',
  };
}
const score = c => (c.it.type === 'numeric' ? (c.result ? c.result.score : 0) : c.ticks.size / (c.it.rubric || [1]).length);
const timerText = (c, s, target) => (c.stage === 3 ? `${fmtTime(s)} of ${fmtTime(target)}` : fmtTime(s));
const planBanner = () => (S.spec.plan ? `<p class="plan"><b>${esc(S.spec.label)}</b>: ${esc(S.spec.plan)}. <span>Set up by Stats.</span></p>` : '');
function qline(done, res) {
  const n = Number.isFinite(S.spec.n) ? S.spec.n : Math.max(done + 1, 10);
  return `<ol class="qline" aria-label="${done} of ${Number.isFinite(S.spec.n) ? n : 'an open number of'} questions done">${Array.from({ length: n }, (_, i) => `<li class="${i < done ? `done${res[i] ? '' : ' x'}` : i === done ? 'now' : ''}"></li>`).join('')}</ol>`;
}
const ptop = (done, res, clock = '') => `<div class="ptop"><button type="button" class="back" data-a="s-back">← practise ${KC('Esc')}</button>${qline(done, res)}<span class="clock" id="clock">${clock}</span></div>`;

function renderSession() {
  if (!S && currentModule()) S = makeSession(homeSpec());
  if (!S) { go('practise'); return; }
  if (S.tri) { renderTriage(); return; }
  if (!S.cur && !S.done) {
    const pick = sessionPick(content, store.progress.attempts, S.spec, S.ss);
    if (pick) S.cur = makeCur(pick); else S.done = true;
  }
  if (S.done) { renderSummary(); return; }
  renderQuestion();
}

function renderQuestion() {
  const c = S.cur, { it, pick, g, wg, stage: st } = c;
  const marks = it.marks, target = targetSecs(marks);
  const T = tpl => (g ? fill(tpl, g.values, g.params, it.sf) : tpl);
  const Wk = tpl => fill(tpl, wg.values, wg.params, it.sf);
  const secs = Math.round(((c.end || Date.now()) - c.start) / 1000);
  const source = it.author === 'claude' ? 'Claude-written' : esc(it.source || '');
  const e = it.entry ? lexById.get(it.entry) : null;
  const notes = e ? differsHTML(e) + checkHTML(e) : '';
  const model = `<h2>Model answer</h2><div class="ans">${rich(it.answer)}</div>`;
  const after = e ? `${notes}${e.key ? `<p class="open-h">How the keys mark it</p><p>${e.key}</p>` : ''}
    <p class="sm">${esc(e.name)}${e.seen?.length ? `. Seen in ${esc(e.seen.join(', '))}` : ''}. <a class="link" href="#/lexicon" data-a="lex-show" data-entry="${esc(e.id)}">Open in the lexicon</a></p>` : '';
  const noHelp = '<h2>No help at this stage</h2><p class="sm">Switch to worked or guided above if you need it; the attempt is then logged at that stage.</p>';
  let main = '', aside = '', dk = '';
  if (c.phase === 'ask') {
    if (it.type === 'numeric') {
      const steps = st === 1 ? STEPS[it.gen] || [] : [];
      main = steps.length ? `<div class="steps"><p class="lab">Intermediate first: it shows where a slip happened.</p>${steps.map(s => `<label class="step"><span>${rich(s.label)}</span><input data-step="${s.key}" inputmode="decimal" autocomplete="off" spellcheck="false"><span class="unit">${s.unit || ''}</span></label>`).join('')}</div>` : '';
      aside = st === 0 ? `<h2>Worked example, other numbers</h2><div class="ans"><p>${rich(Wk(it.prompt))}</p><p>${rich(Wk(it.worked))}</p></div>`
        : st === 1 && it.hint ? `<h2>Hint</h2><p>${rich(T(it.hint))}</p>` : st >= 2 ? noHelp : '';
      aside += `<p class="hd2">How it is marked</p><p class="sm">${it.sf ? `${it.sf} significant figures; a wrong number of figures costs a mark.` : 'A whole number.'} E-notation works, as in 1.23e-4.</p>`;
      dk = `<form class="ticket" data-form="numeric"><label class="answer"><span>Answer</span><input id="v" inputmode="decimal" autocomplete="off" spellcheck="false" aria-label="Your answer"><span class="unit">${rich(T(it.unit || ''))}</span></label>
        <button type="button" class="quiet" data-a="s-skip">skip</button><button class="start" type="submit">Check ${KC('Enter')}</button></form>`;
    } else if (c.showModel) {
      main = '<p class="say">Study the model answer on the right, then hide it and write your own from memory.</p>';
      aside = model + notes;
      dk = `<div class="ticket"><p class="sent">Read it, then hide it and write it.</p><button type="button" class="quiet" data-a="s-skip">skip</button><button type="button" class="start" data-a="s-hide">Hide and answer ${KC('Enter')}</button></div>`;
    } else {
      main = `<p class="say">${it.ask === 'product' || it.ask === 'reagent' ? 'Draw it on paper.' : 'Write or draw your answer on paper.'} Then show the model answer and mark yourself point by point.</p>`;
      aside = st === 1 && it.hint ? `<h2>Hint</h2><p>${rich(T(it.hint))}</p>${notes}` : st >= 2 ? noHelp : notes;
      dk = `<div class="ticket"><p class="sent">Done it on paper?</p><button type="button" class="quiet" data-a="s-skip">skip</button><button type="button" class="start" data-a="s-reveal">Show answer ${KC('Space')}</button></div>`;
    }
  } else {
    const full = score(c) >= 1, slow = st === 3 && secs > target;
    if (full && slow && !c.err) c.err = 'time';
    if (it.type === 'numeric') {
      const got = Math.round(c.result.score * marks * 10) / 10;
      main = `<p class="verdict${c.result.ok ? '' : ' no'}">${c.result.score === 1 ? 'Right' : c.result.ok ? 'Value right' : 'Not right'}: ${got} <span class="of">of ${marks}</span>.</p>
        <p class="say">You wrote ${esc(c.answer)}. ${esc(c.result.note)}</p>${diagHTML(c)}`;
      aside = `<h2>Worked solution</h2><div class="ans"><p>${rich(T(it.worked))}</p></div>`;
    } else {
      main = `<ol class="rubric"><li><span class="cap">Tick each point your answer made</span></li>${(it.rubric || ['Matches the model answer']).map((r, i) => `<li><label><input type="checkbox" data-tick="${i}"${c.ticks.has(i) ? ' checked' : ''}><span>${rich(r)}</span></label></li>`).join('')}</ol>`;
      aside = model + after;
    }
    main += `<p class="pace">${fmtTime(secs)} taken, against a CA pace of ${fmtTime(target)}.</p>${errHTML(c, full, slow)}<p class="lognote" id="lognote" role="alert"></p>`;
    dk = `<div class="ticket"><p class="sent" id="logsent">${logSentence(c)}</p><button type="button" class="quiet" data-a="s-log-stop">log and stop</button><button type="button" class="start" data-a="s-log">Log and next ${KC('Enter')}</button></div>`;
  }
  const v = pick.v;
  stage.innerHTML = `<div class="pv">${ptop(S.results.length, S.results.map(r => r.score >= 1), timerText(c, secs, target))}
    <div class="phead" style="--m:${v.seen ? v.m.toFixed(3) : 0}"><a class="code" href="#/chunk/${esc(pick.key)}">${esc(pick.chunk.id)}</a><h2 class="fn">${esc(pick.chunk.name)}</h2>
      <p class="stagew" role="group" aria-label="Stage for this question">${STAGES.map((s, i) => `<button type="button" data-a="s-stage" data-stage="${i}" aria-pressed="${i === st}"${c.phase === 'ask' ? '' : ' disabled'}>${s}</button>`).join('<span class="sl">/</span>')}</p>
      <p class="fa">${plural(marks, 'mark')} · ${source}</p></div>
    ${planBanner()}
    <div class="pbody" id="pbody">${c.phase === 'ask' && c.because?.length ? `<p class="because">Picked to check an open slip: ${c.because.map(s => rich(slipInfo(s.key)?.label || '')).join('; ')}.</p>` : ''}<div class="prompt">${rich(T(it.prompt))}</div>${main}</div></div>`;
  read.innerHTML = aside;
  dock.innerHTML = dk;
  const inp = stage.querySelector('[data-step]') || $('v');
  if (inp) inp.focus({ preventScroll: true });
  if (c.phase === 'ask' && !c.showModel) {
    timer = setInterval(() => {
      const el = $('clock');
      if (!el) { clearInterval(timer); return; }
      const s = Math.round((Date.now() - c.start) / 1000);
      el.textContent = timerText(c, s, target);
      el.classList.toggle('over', c.stage === 3 && s > target);
    }, 1000);
  }
}
const logSentence = c => (needsErr(c) && !c.err ? 'Name what went wrong, then log it.' : 'Goes into the one attempt log.');
function needsErr(c) {
  const full = score(c) >= 1, slow = c.stage === 3 && (c.end - c.start) / 1000 > targetSecs(c.it.marks);
  return !full || slow;
}
function errHTML(c, full, slow) {
  return `<div id="errset"${!full || slow ? '' : ' hidden'}><p class="errs"><span id="errlead">${full ? 'Right but slow: confirm' : 'What went wrong?'}</span> ${ERRORS.map(e => `<button type="button" data-a="s-err" data-e="${e}" aria-pressed="${c.err === e}">${e}</button>`).join('<span class="sl"> / </span>')}</p>
    <p class="errhint" id="errhint">${c.err ? ERROR_HINT[c.err] : ''}</p></div>`;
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
  if (c.slipBy === 'none') return `<div class="diag">${steps}<p>Noted: not that slip.${where} Name what went wrong below.</p></div>`;
  if (!d.matches.length) return `<div class="diag">${steps}<h3>No slip I know gives this number</h3><p>${where.trim() || 'Compare your working with the worked solution on the right.'}</p><p class="sm">Your numbers are kept in the log, so new slips can be added from what you actually do.</p></div>`;
  if (d.matches.length === 1) {
    const m = d.matches[0];
    return `<div class="diag">${steps}<h3>Your number fits a slip</h3><p><b>${lab(m)}.</b></p>${fix(m)}
      <p class="sm">${m.byStep ? 'Your step value fits it too. ' : where.trim() ? `${where.trim()} ` : ''}Inferred from your numbers, so it may be wrong. <button type="button" class="link" data-a="s-slip-none">Not this one</button></p></div>`;
  }
  return `<div class="diag">${steps}<h3>Your number fits more than one slip: which was it?</h3>${where ? `<p>${where.trim()}</p>` : ''}
    <div class="slipc">${d.matches.map((m, i) => `<button type="button" data-a="s-slip" data-i="${i}" aria-pressed="${c.slip === m.key && c.slip2 === m.also}"><b>${lab(m)}</b><small>${rich(m.slip.fix)}</small></button>`).join('')}
    <button type="button" data-a="s-slip" data-i="-1" aria-pressed="${c.slipBy === 'none'}"><b>Something else</b></button></div></div>`;
}

function checkNumeric() {
  const c = S?.cur, inp = $('v');
  if (!c || c.phase !== 'ask') return;
  const ins = [...stage.querySelectorAll('[data-step]'), inp].filter(Boolean);
  if (!inp || !inp.value.trim()) {
    const at = ins.indexOf(document.activeElement);
    if (at >= 0 && at < ins.length - 1) { ins[at + 1].focus(); return; } // Enter in a step moves on
    toast('Type an answer first.'); inp?.focus(); return;
  }
  clearInterval(timer);
  c.end = Date.now(); c.answer = inp.value;
  c.steps = Object.fromEntries([...stage.querySelectorAll('[data-step]')].map(x => [x.dataset.step, x.value.trim()]).filter(([, v]) => v));
  c.result = markNumeric(inp.value, c.g.values.ans, { marks: c.it.marks, sf: c.it.sf });
  c.diag = c.it.gen ? diagnose(c.it.gen, c.g.values, inp.value, c.steps) : null;
  const m = c.diag?.matches;
  if (m?.length === 1) { c.slip = m[0].key; c.slip2 = m[0].also; c.err = m[0].slip.err; c.slipBy = 'auto'; }
  c.phase = 'mark'; renderQuestion();
}

function logAttempt(stop) {
  const c = S.cur, s = score(c);
  const errVisible = !$('errset')?.hidden;
  if (errVisible && !c.err) { $('lognote').textContent = 'Name what went wrong first: the scheduler uses it to catch repeat errors.'; return; }
  store.addAttempt({
    id: uid(), t: Date.now(), chunk: c.pick.key, item: c.it.id, stage: c.stage, score: Math.round(s * 1000) / 1000,
    marks: c.it.marks, secs: Math.round((c.end - c.start) / 1000), err: errVisible ? c.err : null,
    seed: c.it.gen ? c.seed : undefined, answer: c.answer, ticks: c.it.type === 'self' ? [...c.ticks] : undefined,
    slip: c.slip || undefined, slip2: c.slip2 || undefined, slipBy: c.slip ? c.slipBy : undefined,
    steps: Object.keys(c.steps || {}).length ? c.steps : undefined,
    unmatched: c.diag && !c.result?.ok && !c.diag.matches.length ? true : undefined,
    fix: S.spec.fix || undefined,
  });
  S.results.push({ key: c.pick.key, score: s, marks: c.it.marks, err: errVisible ? c.err : null, stage: c.stage });
  S.ss.picks.push({ key: c.pick.key, item: c.it.id });
  S.cur = null;
  if (stop) S.done = true;
  nav();
  say(`Logged: ${Math.round(s * c.it.marks * 10) / 10} of ${c.it.marks} marks on ${c.pick.chunk.id}.`);
  renderSession();
}

function renderSummary() {
  const R = S.results, full = R.filter(r => r.score >= 1).length;
  const F = findings();
  stage.innerHTML = `<div class="pv">${ptop(R.length, R.map(r => r.score >= 1))}
    <div class="pbody">${planBanner()}${R.length ? `<p class="verdict">${full} of ${R.length} at full marks.</p>
      <ol class="summary">${R.map(r => `<li><span class="cd">${esc(idOf(r.key))}</span><span>${esc(nameOf(r.key))}</span><span class="sc">${Math.round(r.score * r.marks * 10) / 10} of ${r.marks} · ${STAGES[r.stage]}</span><span class="er">${r.err ? `<b>${esc(r.err)}</b>` : ''}</span></li>`).join('')}</ol>
      <p class="say">Every attempt is in the log with its error class. The scheduler has re-ranked the chunks: a repeated error class or an open slip pulls its chunk forward.</p>`
      : '<p class="verdict no">Nothing to practise.</p><p class="say">No chunk in this set has items. Choose other chunks or a wider scope on the practise page.</p>'}</div></div>`;
  read.innerHTML = `<h2>Session</h2><p class="sm">${F.active ? `Stats reads ${F.total} attempts and shows ${plural(F.flags.length, 'pattern')}.` : `Stats starts looking for patterns at ${F.need} attempts; ${F.total} so far.`}</p><p><a class="link" href="#/stats">Stats →</a></p>`;
  dock.innerHTML = `<div class="ticket"><p class="sent">${R.length ? 'Again, the same way?' : 'Back to the index.'}</p><button type="button" class="quiet" data-a="s-back">practise</button>${R.length ? `<button type="button" class="start" data-a="s-again"><span class="tri"></span>Again</button>` : ''}</div>`;
}

/* ---- triage: name each question's chunk, solve nothing. Measures selection; never moves mastery. */
function renderTriage() {
  const T = S.tri;
  if (T.i >= T.stems.length) { renderTriageDone(); return; }
  const s = T.stems[T.i];
  const keys = [...new Set(S.spec.chunks || T.stems.map(x => x.item.chunk))];
  const code = keys[0].split('/')[0], mod = modOf(code);
  const inSet = new Set(keys);
  const chunks = mod.chunks.filter(c => inSet.has(`${code}/${c.id}`));
  const areas = [...new Set(chunks.map(c => c.id[0]))];
  const res = T.stems.slice(0, T.i).map(x => x.right);
  stage.innerHTML = `<div class="pv">${ptop(T.i, res, `${TRIAGE_SECS} s`)}
    ${planBanner()}
    <div class="pbody"><div class="tri-stem">${rich(s.html)}</div><p class="tri-say" id="trisay"></p>
    <div class="cols board" style="--n:${areas.length}">${areas.map(a => `<section class="col"><h2 class="ah">${esc(areaName(mod, a))}</h2><ol>${chunks.filter(c => c.id[0] === a).map(c => `<li><button type="button" class="ch t1" data-a="t-pick" data-key="${esc(`${code}/${c.id}`)}"><span class="id">${esc(c.id)}</span><span class="nm">${esc(c.name)}</span><span class="pc"></span></button></li>`).join('')}</ol></section>`).join('')}</div></div></div>`;
  const right = res.filter(Boolean).length;
  read.innerHTML = `<h2>Name the chunk</h2><p>Which chunk does this question belong to? Don't solve it. ${TRIAGE_SECS} seconds each.</p><p class="sm">This measures selection: picking the method is the first mark you can lose. It never moves mastery. What you pick is kept, so Stats can see which chunks you mix up.</p>
    <dl><dt>named</dt><dd>${right} of ${T.i}</dd></dl>`;
  dock.innerHTML = `<div class="ticket"><p class="sent">${T.i + 1} of ${T.stems.length}: name the chunk.</p><button type="button" class="quiet" data-a="t-end">end round</button></div>`;
  T.locked = false; T.t0 = performance.now();
  clearInterval(timer);
  timer = setInterval(() => {
    const el = $('clock'), left = Math.max(0, Math.ceil(TRIAGE_SECS - (performance.now() - T.t0) / 1000));
    if (!el) { clearInterval(timer); return; }
    el.textContent = `${left} s`; el.classList.toggle('over', left <= 5);
    if (left <= 0) triageAnswer(null);
  }, 200);
}
function triageAnswer(key) {
  const T = S?.tri;
  if (!T || T.locked || T.i >= T.stems.length) return;
  T.locked = true; clearInterval(timer);
  const s = T.stems[T.i], secs = Math.min(TRIAGE_SECS, (performance.now() - T.t0) / 1000), right = key === s.item.chunk;
  s.right = right; s.picked = key;
  store.addAttempt({ id: uid(), t: Date.now(), kind: 'triage', src: 'triage', chunk: s.item.chunk, picked: key, item: s.item.id,
    seed: s.item.gen ? s.seed : undefined, score: right ? 1 : 0, marks: 1, stage: 2, secs: Math.round(secs * 10) / 10,
    err: right ? null : 'selection', errBy: right ? undefined : 'drill', fix: S.spec.fix || undefined });
  nav();
  const btn = k => (k ? stage.querySelector(`[data-a="t-pick"][data-key="${CSS.escape(k)}"]`) : null);
  if (right) btn(key)?.classList.add('hit');
  else { btn(key)?.classList.add('miss'); btn(s.item.chunk)?.classList.add('reveal'); }
  const ans = `${idOf(s.item.chunk)} ${nameOf(s.item.chunk)}`;
  const el = $('trisay');
  if (el) { el.textContent = right ? 'Right.' : key ? `It was ${ans}.` : `Time ran out: it was ${ans}.`; el.className = `tri-say ${right ? '' : 'bad'}`; }
  setTimeout(() => { if (S?.tri === T && ui.page === 'session') { T.i += 1; renderTriage(); } }, right ? 650 : 1700);
}
function renderTriageDone() {
  clearInterval(timer);
  const T = S.tri, done = T.stems.filter(x => x.right != null), right = done.filter(x => x.right).length;
  const missed = done.filter(x => !x.right);
  stage.innerHTML = `<div class="pv">${ptop(done.length, done.map(x => x.right))}<div class="pbody">${planBanner()}<p class="verdict">${right} of ${done.length} named.</p>
    ${missed.length ? `<ol class="summary">${missed.map(x => `<li><span class="cd">${esc(idOf(x.item.chunk))}</span><span>${esc(nameOf(x.item.chunk))}</span><span class="sc">${x.picked ? `you chose ${esc(idOf(x.picked))}` : 'time ran out'}</span><span class="er">${x.picked ? esc(nameOf(x.picked)) : ''}</span></li>`).join('')}</ol>` : done.length ? '<p class="say">Every question named correctly.</p>' : ''}</div></div>`;
  read.innerHTML = '<h2>Round complete</h2><p class="sm">Each answer is in the log as a triage attempt, with what you picked.</p>';
  dock.innerHTML = `<div class="ticket"><p class="sent">Another round?</p><button type="button" class="quiet" data-a="s-back">practise</button><button type="button" class="start" data-a="s-again"><span class="tri"></span>Again</button></div>`;
}

/* =========================== Stats =========================== */

function renderStats() {
  if (!content.modules.length) return noContent();
  const F = findings(), p = detectPrefs();
  const code = ui.statsCode && modOf(ui.statsCode) ? ui.statsCode : currentModule().code;
  ui.statsCode = code;
  stage.innerHTML = `<div class="sx">${findingsHTML(F, p)}${runupHTML(F, code)}</div>`;
  read.innerHTML = `<h2>How it decides</h2>
    <p>Nothing is looked for until the log holds <b>${p.minTotal}</b> attempts (${F.total} now). After that, each pattern compares two kinds of attempt on one chunk and needs <b>${p.minSide}</b> on each side.</p>
    <ol class="dets">${F.status.map(s => `<li class="${!F.active ? 'off' : s.count ? 'on' : ''}"><b>${esc(s.name)}</b><span class="st">${!F.active ? 'warming up' : s.count ? `${s.count} found` : 'watching'}</span><small>needs ${esc(s.needs)}</small></li>`).join('')}</ol>
    <p class="hd2">How sure</p><p class="sm">Each pattern is a proxy, chosen by Claude's judgement from general findings on scaffolding, spacing and overconfidence; none is checked against your marks yet. After each mock, the patterns that predicted lost marks stay and the rest are dropped. "Not useful" is recorded for the same check.</p>`;
  const topF = F.flags[0];
  dock.innerHTML = `<div class="ticket"><p class="sent">Look for patterns after <span class="w" data-a="st-min" aria-haspopup="menu">${p.minTotal}</span> attempts, with <span class="w" data-a="st-side" aria-haspopup="menu">${p.minSide}</span> on each side.</p>
    ${topF ? `<button type="button" class="start" data-a="fix" data-key="${esc(topF.key)}"><span class="tri"></span>${esc(topF.fix.label)} · ${topF.chunks.map(idOf).join(', ')}</button>` : `<button type="button" class="start" data-a="start-default"><span class="tri"></span>Practise next</button>`}</div>`;
}
function findingsHTML(F, p) {
  if (!F.active) {
    return `<section class="warm"><p class="big">Not looking yet: <b>${F.total}</b> of ${F.need} attempts.</p>
      <div class="meter" aria-hidden="true"><i style="width:${Math.min(100, 100 * F.total / F.need)}%"></i></div>
      <p class="sm">Below ${F.need} attempts, a pattern is more likely to be chance than you. Keep practising; patterns appear here once there is enough to go on.</p></section>`;
  }
  const dis = p.dismissed.length ? `<span class="sm"> · ${p.dismissed.length} dismissed <button type="button" class="link" data-a="st-undismiss">restore</button></span>` : '';
  if (!F.flags.length) return `<section class="warm"><p class="big">Watching ${F.total} attempts. <b>No patterns</b> yet.${dis}</p><p class="sm">Each pattern needs ${p.minSide} attempts on each side of its comparison on one chunk. The list on the right says what each one waits for.</p></section>`;
  return `<section class="fl"><p class="big"><b>${F.flags.length}</b> pattern${F.flags.length > 1 ? 's' : ''} in ${F.total} attempts${dis}</p>
    <ol>${F.flags.map((f, i) => `<li class="f${i === 0 ? ' top' : ''}">
      <p class="cd">${f.chunks.map(k => esc(idOf(k))).join('<span class="amp">·</span>')}</p>
      <div class="bd"><h3>${esc(f.name)}<span class="ch">${f.chunks.map(k => esc(nameOf(k))).join(' and ')}</span></h3>
        <p class="says">${esc(f.says)}</p>
        <p class="ev">${f.evidence.map(([l, xs]) => `<span class="evl">${esc(l)}</span><span class="dots">${xs.map(a => `<span title="${when(a.t)}${a.note ? `: ${esc(a.note)}` : ''}${a.secs && f.kind === 'slow' ? `: ${a.secs} s` : ''}">${['confusion', 'habit', 'slow'].includes(f.kind) ? '×' : dot(a)}</span>`).join('')}</span>`).join('')}</p>
        ${f.kind === 'confusion' ? `<p class="sm">${f.evidence[0][1].map(a => `${when(a.t)}: ${esc(a.note)}`).join(' · ')}</p>` : ''}
        ${f.kind === 'habit' ? `<p class="sm">${rich(slipInfo(f.slip)?.label || f.slip)} · ${f.evidence[0][1].map(a => `${when(a.t)} ${esc(idOf(a.chunk))}`).join(' · ')}</p>` : ''}
      </div>
      <div class="act"><button type="button" class="fixb" data-a="fix" data-key="${esc(f.key)}">▸ ${esc(f.fix.label)}</button><p class="sm">${esc(f.fix.plan)}</p><button type="button" class="link" data-a="st-dismiss" data-key="${esc(f.key)}">not useful</button></div></li>`).join('')}</ol></section>`;
}
function runupHTML(F, code) {
  const DAY = 864e5, NOW = Date.now();
  const mod = modOf(code);
  const as = assessments(code).map(a => ({ ...a, t: Date.parse(a.when) })).filter(a => a.t > NOW).sort((x, y) => x.t - y.t);
  const { list } = rank(content, store.progress.attempts, NOW, code);
  const byId = Object.fromEntries(list.map(r => [r.chunk.id, r]));
  const fmt = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const flagged = new Set(F.flags.flatMap(f => f.chunks));
  const modsW = `<span class="mods">${content.modules.map(m => `<button type="button" data-a="st-mod" data-code="${esc(m.code)}" aria-pressed="${m.code === code}">${esc(WORD[m.code] || m.code)}</button>`).join('<span class="sl">/</span>')}</span>`;
  const anyPh = as.some(a => a.placeholder);
  if (!as.length) return `<section class="ru"><h2 class="sh">Mastery against the run-up ${modsW}</h2><p class="sm">No assessment dates ahead. Set them in calendar.json.</p></section>`;
  const end = as.at(-1).t + 0.12 * (as.at(-1).t - NOW), span = end - NOW, x = t => `${(100 * (t - NOW) / span).toFixed(2)}%`;
  const months = [];
  for (let d = new Date(NOW); d.getTime() < end; d.setMonth(d.getMonth() + 1, 1)) months.push(new Date(d.getFullYear(), d.getMonth(), 1).getTime());
  return `<section class="ru"><h2 class="sh">Mastery against the run-up ${modsW}<span class="ph">as of today${anyPh ? ' · * placeholder dates, not yet known' : ''}</span></h2>
    <div class="ruler" aria-hidden="true">${months.filter(t => t > NOW).map(t => `<span class="mo" style="left:${x(t)}">${new Date(t).toLocaleDateString('en-GB', { month: 'short' })}</span>`).join('')}
      <span class="today" style="left:0">today</span>${as.map(a => `<span class="mock" style="left:${x(a.t - 7 * DAY)}"></span><span class="as" style="left:${x(a.t)}"><b>${asName(a.id)}</b></span>`).join('')}</div>
    <div class="cols" style="--n:${as.length}">${as.map(a => {
      const cs = mod.chunks.filter(c => (c.scope || []).includes(a.id)).sort((p, q) => q.marks - p.marks);
      const below = cs.filter(c => { const v = byId[c.id]?.v; return !v?.seen || v.m < PARAMS.target; }).length;
      return `<section class="col"><p class="chd"><span class="an">${asName(a.id)}</span><span class="ad">${fmt(a.t)}${a.placeholder ? '*' : ''} · ${Math.round((a.t - NOW) / DAY)} days · mock ${fmt(a.t - 7 * DAY)}</span><span class="ab"><b>${below}</b> of ${cs.length} below target</span></p>
        <ol>${cs.map(c => { const v = byId[c.id]?.v, m = v?.seen ? v.m : 0; return `<li class="row" style="--m:${m.toFixed(3)}"><span class="id">${esc(c.id)}${flagged.has(`${code}/${c.id}`) ? '<i class="fg" title="a pattern names this chunk">!</i>' : ''}</span><a class="nm" href="#/chunk/${esc(`${code}/${c.id}`)}">${esc(c.name)}</a><span class="mk">${v?.seen ? pct(m) : 'new'}</span><span class="bar"><i style="width:${(m * 100).toFixed(0)}%"></i><u style="left:${PARAMS.target * 100}%"></u></span></li>`; }).join('')}</ol></section>`;
    }).join('')}</div></section>`;
}

/* =========================== Log =========================== */

function renderLog() {
  const all = [...store.progress.attempts].sort((a, b) => b.t - a.t);
  const done = all.filter(a => !isTriage(a)), tri = all.filter(isTriage);
  const shown = ui.logFilter ? done.filter(a => a.err === ui.logFilter) : done;
  const dayKey = t => new Date(t).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const days = new Map();
  const slot = a => { const d = dayKey(a.t); if (!days.has(d)) days.set(d, { d, latest: a.t, rows: [], tri: [] }); return days.get(d); };
  shown.forEach(a => slot(a).rows.push(a));
  if (!ui.logFilter) tri.forEach(a => slot(a).tri.push(a));
  const lost = done.filter(a => a.score < 1).length;
  const n = e => done.filter(a => a.err === e).length;
  const slips = Object.values(slipState(store.progress.attempts, itemGens(content))).filter(x => slipInfo(x.key)).sort((a, b) => b.open - a.open || b.last - a.last);
  const src = a => (a.kind === 'atlas' || a.kind === 'map' ? 'atlas' : a.src === 'forms' ? 'forms' : a.kind === 'triage' ? 'triage' : 'practice');
  const row = a => { const v = ui.rows[idOf(a.chunk)]?.v; return `<li style="--m:${v?.seen ? v.m.toFixed(3) : 0}">
    <span class="tm">${new Date(a.t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span><a class="cd" href="#/chunk/${esc(a.chunk)}">${esc(idOf(a.chunk))}</a>
    <span class="nm">${esc(nameOf(a.chunk))}</span><span class="sc">${Math.round(a.score * (a.marks ?? 1) * 10) / 10} of ${a.marks ?? 1}</span>
    <span class="er">${a.err ? `<b>${esc(a.err)}</b>` : ''}${a.slip && slipInfo(a.slip) ? ` <small>${rich(slipInfo(a.slip).label)}</small>` : ''}</span><span class="src">${src(a)}${a.stage != null ? ` · ${STAGES[a.stage]}` : ''}</span><span class="sec">${fmtTime(a.secs || 0)}</span></li>`; };
  const triRow = list => {
    const right = list.filter(a => a.score >= 1).length, mean = list.reduce((t, a) => t + (a.secs || 0), 0) / list.length;
    return `<li class="tri"><span class="tm"></span><span class="cd"></span><span class="nm">Naming (triage)</span><span class="sc">${right} of ${list.length}</span><span class="er"></span><span class="src">no mastery</span><span class="sec">${mean.toFixed(1)} s</span></li>`;
  };
  stage.innerHTML = `<div class="lg">${!all.length ? '<p class="errsum">No attempts yet. Each attempt you log appears here, newest first.</p>' : `
    <p class="errsum">${lost} of ${done.length} attempts lost marks: ${ERRORS.map(e => `<button type="button" data-a="l-f" data-e="${e}" aria-pressed="${ui.logFilter === e}"><b>${n(e)}</b> ${e}</button>`).join(', ')}.</p>
    ${slips.length && !ui.logFilter ? `<h3 class="day">Slips</h3><ol>${slips.map(x => { const info = slipInfo(x.key); return `<li><span class="tm">${x.open ? (x.repeat ? 'again' : 'open') : 'closed'}</span><span class="cd">${[...x.chunks].map(k => esc(idOf(k))).join(' ')}</span><span class="nm" style="white-space:normal">${rich(info.label)}</span><span class="sc">${x.n}×</span><span class="er"></span><span class="src"></span><span class="sec"></span></li>`; }).join('')}</ol>` : ''}
    ${[...days.values()].sort((a, b) => b.latest - a.latest).map(day => `<h3 class="day">${esc(day.d)}</h3><ol>${day.rows.map(row).join('')}${day.tri.length ? triRow(day.tri) : ''}</ol>`).join('') || `<p class="say">No attempts with ${esc(ui.logFilter)} errors.</p>`}`}</div>`;
  read.innerHTML = `<h2>The error log</h2><p>Every attempt from every view: practice, naming, Atlas and Forms. Click an error class to filter.</p>
    <p class="hd2">Rule</p><p>No repeat errors. A class that appears twice in a row on a chunk pulls that chunk forward in the scheduler. A slip opens when a wrong number is put down to it, and closes after two right answers in a row at the independent or timed stage.</p>
    <p><button type="button" class="link" data-a="errors-csv">Download errors.csv</button></p><p class="sm">Patterns read from this log are on <a class="link" href="#/stats">Stats</a>.</p>`;
  const un = store.unsaved();
  dock.innerHTML = `<div class="ticket"><p class="sent">${plural(all.length, 'attempt')}${un > 0 ? `, ${un} not yet in a file` : ', all saved to a file'}.</p><button type="button" class="start ink" data-a="save">Save progress</button></div>`;
}

/* =========================== Files =========================== */

function renderFiles() {
  const p = store.progress;
  stage.innerHTML = `<div class="pg"><h1>Files</h1>
    <p class="lede">Progress is kept in this browser. Save a progress file to keep a copy or to move to another device. Loading one merges it with what is here, so nothing is overwritten.</p>
    <h2 class="h2">Progress</h2><div class="acts"><button type="button" class="act-w go" data-a="save">Save progress</button><button type="button" class="act-w" data-a="load-progress">Load progress</button></div>
    <h2 class="h2">Error log</h2><p>Every attempt that lost marks, from every view, with its error class: one row each.</p><div class="acts"><button type="button" class="act-w" data-a="errors-csv">Download errors.csv</button></div>
    <h2 class="h2">Content packs</h2><p>Packs you load stay in this browser only, so past-paper items never have to be published with the site.</p>
    <ol class="tbl">${bundled.map(b => `<li><span>${esc(b.name)}</span><span class="n">built in, ${plural(b.items.length, 'item')}</span><span></span></li>`).join('')}
      ${store.packs.map(b => `<li><span>${esc(b.name)}</span><span class="n">${plural(b.items.length, 'item')}</span><button type="button" class="link" data-a="remove-pack" data-name="${esc(b.name)}">remove</button></li>`).join('')}</ol>
    <div class="acts"><button type="button" class="act-w" data-a="load-pack">Load content pack</button></div>
    <h2 class="h2">Start over</h2><p>Deletes every attempt stored in this browser. Save your progress first if you might want it back.</p><div class="acts"><button type="button" class="act-w" data-a="reset">Delete stored progress</button></div></div>`;
  read.innerHTML = `<h2>Stored here</h2><dl><dt>attempts</dt><dd>${p.attempts.length}</dd><dt>not in a file</dt><dd>${store.unsaved()}</dd><dt>last saved</dt><dd>${p.savedAt ? esc(new Date(p.savedAt).toLocaleString('en-GB')) : 'never'}</dd>
    <dt>storage</dt><dd>${store.persistent ? 'working' : 'blocked: lasts until this tab closes'}</dd><dt>packs</dt><dd>${bundled.length + store.packs.length}</dd></dl>`;
  dock.innerHTML = `<div class="ticket"><p class="sent">${store.unsaved() > 0 ? `${plural(store.unsaved(), 'attempt')} not yet in a file.` : 'Everything is saved to a file.'}</p><button type="button" class="start ink" data-a="save">Save progress</button></div>`;
}

/* =========================== Lexicon =========================== */

const entries = n => `${n} ${n === 1 ? 'entry' : 'entries'}`;
function renderLexicon() {
  const L = content.lexicon, f = ui.lex;
  if (!L.length) { stage.innerHTML = '<div class="pg"><h1>No lexicon loaded</h1><p class="lede">The lexicon comes with the CM2031 pack.</p></div>'; read.innerHTML = ''; dock.innerHTML = ''; return; }
  const topics = [...new Set(L.map(e => e.topic))];
  stage.innerHTML = `<div class="pg"><h1>Lexicon</h1><p class="sm" id="lex-count" aria-live="polite"></p><div id="lex-list"></div></div>`;
  read.innerHTML = `<h2>Look it up</h2><p class="sm">CM2031 reagents: what each does, the rule that decides the product, and where it came up in the audited papers. RDKit checks every example reaction.</p>
    <label class="search"><span class="vh">Search the lexicon</span><input id="lex-q" type="search" placeholder="NaBH4, Michael, epoxide" value="${esc(f.q)}" autocomplete="off" spellcheck="false"></label>
    <p class="hd2">Topic</p><p class="picks"><button type="button" data-a="lex-topic" data-topic="" aria-pressed="${!f.topic}">all</button>${topics.map(t => `<button type="button" data-a="lex-topic" data-topic="${esc(t)}" aria-pressed="${f.topic === t}">${esc(t.replace('-', '–'))}</button>`).join('')}</p>
    <p class="picks"><button type="button" data-a="lex-differs" aria-pressed="${f.differs}">≠ only where course and textbook differ (${L.filter(e => e.differs).length})</button></p>
    ${f.chunk ? `<p class="sm">Chunk: ${esc(nameOf(f.chunk))}. <button type="button" class="link" data-a="lex-chunk" data-key="">Show every chunk</button></p>` : ''}`;
  dock.innerHTML = '<div class="ticket"><p class="sent">Lookup, not study: each entry links to its drills.</p><button type="button" class="start ink" data-a="start-default"><span class="tri"></span>Practise next</button></div>';
  paintLexList();
  if (ui.lexFocus) {
    const el = $(`lx-${ui.lexFocus}`);
    ui.lexFocus = null;
    if (el) { el.classList.add('focus'); el.scrollIntoView({ block: 'start' }); }
  }
}
function paintLexList() {
  const f = ui.lex, q = f.q.trim().toLowerCase();
  const shown = content.lexicon.filter(e => (!f.topic || e.topic === f.topic) && (!f.chunk || e.chunk === f.chunk) && (!f.differs || e.differs) && (!q || e.text.includes(q)));
  const count = $('lex-count'), list = $('lex-list');
  if (!count || !list) return;
  count.textContent = shown.length === content.lexicon.length ? entries(shown.length) : `${shown.length} of ${entries(content.lexicon.length)}`;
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
    <dl class="lx-body"><div><dt>Reagent</dt><dd>${e.reagent}</dd></div><div><dt>Change</dt><dd>${e.change}</dd></div><div><dt>Rule</dt><dd>${e.rule}</dd></div>
      ${e.key ? `<div><dt>Keys</dt><dd>${e.key}</dd></div>` : ''}${e.seen?.length ? `<div><dt>Seen in</dt><dd>${e.seen.map(esc).join(', ')}</dd></div>` : ''}</dl>
    ${differsHTML(e)}${checkHTML(e)}
    ${first ? `<div class="acts"><button type="button" class="act-w" data-a="practise-item" data-key="${esc(e.chunk)}" data-item="${esc(first.id)}">Practise this</button><span class="sm">${plural(its.length, 'drill')}</span></div>` : ''}
  </article>`;
}

/* =========================== Chunk page =========================== */

function renderChunk(key) {
  const { mod, chunk, code, id } = chunkOf(key);
  if (!chunk) { stage.innerHTML = `<div class="pg"><h1>Chunk not found</h1><p class="lede">There is no chunk called ${esc(key)} in the loaded content.</p></div>`; read.innerHTML = ''; dock.innerHTML = ''; return; }
  const { list } = rank(content, store.progress.attempts, Date.now(), code);
  const v = list.find(x => x.key === key).v;
  const items = content.items.filter(i => i.chunk === key);
  const lexIn = content.lexicon.filter(e => e.chunk === key), lexDiff = lexIn.filter(e => e.differs).length;
  const atts = store.progress.attempts.filter(a => a.chunk === key && !isTriage(a)).sort((a, b) => b.t - a.t);
  const tri = store.progress.attempts.filter(a => a.chunk === key && a.kind === 'triage');
  stage.innerHTML = `<div class="pg"><div class="chead" style="--m:${v.seen ? v.m.toFixed(3) : 0}"><span class="code">${esc(code)} ${esc(id)}</span><h1>${esc(chunk.name)}</h1></div>
    <p class="lede">${esc(chunk.blurb || '')}</p>
    ${lexIn.length ? `<p><button type="button" class="link" data-a="lex-chunk" data-key="${esc(key)}">${entries(lexIn.length)} in the lexicon</button>${lexDiff ? `, ${lexDiff} where the course and the textbook differ` : ''}.</p>` : ''}
    <h2 class="h2">Items</h2>${items.length ? `<ol class="items">${items.map(it => { const ent = it.entry && lexById.get(it.entry); return `<li><span>${ent ? `${ASK[it.ask] || ''}: ${ent.nameHTML || esc(ent.name)} ${neqBadge(ent)}` : rich(blankFill(it.prompt))}
      <small>${it.type === 'numeric' ? 'Numeric, fresh numbers each time' : 'Self-marked against a rubric'} · ${plural(it.marks, 'mark')} · ${it.author === 'claude' ? 'Claude-written' : esc(it.source)}</small></span>
      <button type="button" class="act-w" data-a="practise-item" data-key="${esc(key)}" data-item="${esc(it.id)}">Practise</button></li>`; }).join('')}</ol>` : '<p class="sm">No items yet.</p>'}
    <h2 class="h2">Attempts</h2>${atts.length ? `<ol class="tbl">${atts.slice(0, 30).map(a => `<li><span>${when(a.t)} · ${Math.round(a.score * a.marks * 10) / 10} of ${a.marks} at ${STAGES[a.stage] || ''}${a.err ? ` · <b>${esc(a.err)}</b>` : ''}</span><span class="n">${fmtTime(a.secs || 0)}</span><span></span></li>`).join('')}</ol>` : '<p class="sm">No attempts yet.</p>'}</div>`;
  const fl = findings().flags.filter(f => f.chunks.includes(key));
  read.innerHTML = `<h2>${esc(id)}</h2><dl><dt>area</dt><dd>${esc(areaName(mod, id[0]))}</dd><dt>kind</dt><dd>${esc(KIND[chunk.kind] || chunk.kind || '')}</dd><dt>marks</dt><dd>${chunk.marks}</dd>
    <dt>stage</dt><dd>${v.seen ? STAGES[v.stage] : 'not started'}</dd><dt>mastery</dt><dd>${v.seen ? `${pct(v.m)} (target ${pct(PARAMS.target)})` : 'untried'}</dd>
    ${v.seen ? `<dt>half-life</dt><dd>${v.h.toFixed(1)} days</dd><dt>last</dt><dd>${v.elapsed < 1 ? 'today' : `${Math.round(v.elapsed)} days ago`}</dd>` : ''}
    ${v.lastErr ? `<dt>last error</dt><dd>${esc(v.lastErr)}${v.repeat ? ', twice' : ''}</dd>` : ''}${tri.length ? `<dt>triage</dt><dd>${tri.filter(a => a.score >= 1).length} of ${tri.length} named</dd>` : ''}
    <dt>in</dt><dd>${esc((chunk.scope || []).map(asName).join(', ') || '–')}</dd></dl>
    ${fl.length ? `<p class="hd2">From Stats</p>${fl.map(f => `<div class="fx"><p class="fxn">${esc(f.name)}</p><button type="button" class="fxb" data-a="fix" data-key="${esc(f.key)}">▸ ${esc(f.fix.label)}</button></div>`).join('')}` : ''}`;
  dock.innerHTML = `<div class="ticket"><p class="sent">Practise five questions from ${esc(chunk.name)}.</p><a class="quiet" href="#/practise">index</a>${items.length ? `<button type="button" class="start" data-a="practise-chunk" data-key="${esc(key)}"><span class="tri"></span>Start</button>` : ''}</div>`;
}

/* =========================== Embedded views: Atlas (CM2031) and Forms (CM2041) =========================== */
// Each is a built single-file page in an iframe, kept alive between visits. The app writes window.__Y2__ into it
// before its scripts run; the view sends attempts back by postMessage (app/prototypes/bridge.js). The view fills the
// frame under the app's top line and gets the keyboard; Alt+1-5 (forwarded by the bridge) still switches pages.
const VIEWS = globalThis.__Y2S2_VIEWS__ || {};
const EMBEDS = { atlas: { title: 'Atlas: CM2031 reactions', module: 'CM2031' }, forms: { title: 'Forms: CM2041 conditions and equations', module: 'CM2041' } };
const embedHost = $('embed');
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
  if (!html) el.srcdoc = `<p style="font:16px sans-serif;padding:24px">This build has no ${name} view. Run python3 tools/build_app.py after building the prototype.</p>`;
  else el.srcdoc = html.replace('<head>', `<head><script>window.__Y2__ = ${JSON.stringify(viewState(name)).replace(/</g, '\\u003c')};<\/script>`);
  el.addEventListener('load', () => { if (ui.page === name) focusFrame(name); });
  embedHost.append(el);
  frames[name] = { el, n: store.progress.attempts.length };
}
function focusFrame(name) { const f = frames[name]?.el; if (f) { f.focus(); try { f.contentWindow.focus(); } catch { /* cross-origin: never here */ } } }
function showEmbed(name) {
  embedHost.hidden = !name;
  if (name) document.body.dataset.embed = name; else delete document.body.dataset.embed;
  for (const [k, f] of Object.entries(frames)) f.el.hidden = k !== name;
  if (!name) return;
  if (!frames[name] || (name === 'atlas' && frames[name].n !== store.progress.attempts.length)) buildFrame(name);
  if (content.modules.some(m => m.code === EMBEDS[name].module)) store.setPref('module', EMBEDS[name].module);
  focusFrame(name);
}
window.addEventListener('message', e => {
  const d = e.data;
  const from = Object.entries(frames).find(([, f]) => f.el.contentWindow === e.source);
  if (!d || !from) return;
  if (d.y2s2 === 'key' && /^Digit[1-5]$/.test(d.code)) { go(PAGES[+d.code.slice(5) - 1]); return; }
  if (d.y2s2 !== 'attempt' || !validAttempt(d.at)) return;
  if (store.addAttempt(d.at)) { from[1].n = store.progress.attempts.length; nav(); }
});

/* =========================== Events and routing =========================== */

const picker = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json', hidden: true });
document.body.append(picker);
function pickFile(onFile) {
  picker.value = '';
  picker.onchange = async () => { const f = picker.files[0]; if (!f) return; try { await onFile(f, await readFile(f)); } catch (err) { toast(err.message); } };
  picker.click();
}
const flagByKey = k => findings().flags.find(f => f.key === k);
const focusModule = key => { const code = String(key).split('/')[0]; if (modOf(code)) store.setPref('module', code); };

const A = {
  // home
  mod: el => { store.setPref('module', el.dataset.code); renderHome(); },
  ch: el => { if (el.getAttribute('aria-disabled') === 'true') return; const id = el.dataset.id; H.sel.has(id) ? H.sel.delete(id) : H.sel.add(id); renderHome(); },
  clear: () => { H.sel.clear(); renderHome(); },
  scope: el => { const mod = currentModule(); openMenu(el, scopes(mod), scopeOf(mod.code), v => { setScope(mod.code, v); renderHome(); say(`Scope: ${scopeWord(mod, v)}.`); }); },
  ord: el => openMenu(el, ORDERS, homePrefs().order, v => { setHome({ order: v }); renderHome(); }),
  len: el => openMenu(el, LEN.map(([v, l]) => [String(v), l]), String(homePrefs().len), v => { setHome({ len: v === 'all' ? 'all' : +v }); renderHome(); }),
  mode: el => openMenu(el, MODES, homePrefs().mode, v => { setHome({ mode: v }); renderHome(); }),
  start: () => startSession(homeSpec()),
  'start-default': () => { if (!currentModule()) return; startSession({ ...homeSpec(), mode: 'solve', chunks: null }); },
  fix: el => { const f = flagByKey(el.dataset.key); if (f) startFix(f); },
  // session
  's-back': () => { clearInterval(timer); go('practise'); },
  's-again': () => startSession(S.spec),
  's-stage': el => { const c = S.cur; c.stage = +el.dataset.stage; c.showModel = c.stage === 0 && c.it.type === 'self'; c.start = Date.now(); clearInterval(timer); renderQuestion(); },
  's-reveal': () => { clearInterval(timer); S.cur.end = Date.now(); S.cur.phase = 'mark'; renderQuestion(); },
  's-hide': () => { S.cur.showModel = false; S.cur.start = Date.now(); renderQuestion(); },
  's-skip': () => { clearInterval(timer); S.ss.skipped.add(S.cur.it.id); S.cur = null; renderSession(); },
  's-err': el => {
    const c = S.cur; c.err = el.dataset.e;
    stage.querySelectorAll('[data-a="s-err"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.e === c.err)));
    $('errhint').textContent = ERROR_HINT[c.err]; $('lognote').textContent = ''; $('logsent').textContent = logSentence(c);
  },
  's-slip': el => {
    const c = S.cur, m = c.diag?.matches[+el.dataset.i];
    if (m) Object.assign(c, { slip: m.key, slip2: m.also, err: m.slip.err, slipBy: 'chosen' });
    else Object.assign(c, { slip: null, slip2: null, slipBy: 'none', err: null });
    renderQuestion();
  },
  's-slip-none': () => { Object.assign(S.cur, { slip: null, slip2: null, slipBy: 'none', err: null }); renderQuestion(); },
  's-log': () => logAttempt(false),
  's-log-stop': () => logAttempt(true),
  't-pick': el => triageAnswer(el.dataset.key),
  't-end': () => { clearInterval(timer); S.tri.stems = S.tri.stems.slice(0, S.tri.i); renderTriage(); },
  // stats
  'st-mod': el => { ui.statsCode = el.dataset.code; renderStats(); },
  'st-dismiss': el => { setDetect({ dismissed: [...detectPrefs().dismissed, { key: el.dataset.key, t: Date.now() }] }); nav(); renderStats(); say('Dismissed. It is kept for the mock check.'); },
  'st-undismiss': () => { setDetect({ dismissed: [] }); nav(); renderStats(); },
  'st-min': el => openMenu(el, [['20', '20', 'quick, more false alarms'], ['40', '40', 'default'], ['80', '80', 'cautious'], ['200', '200', 'very cautious']], String(detectPrefs().minTotal), v => { setDetect({ minTotal: +v }); nav(); renderStats(); }),
  'st-side': el => openMenu(el, [['2', '2', 'quick, noisy'], ['3', '3', 'default'], ['4', '4', ''], ['5', '5', 'cautious']], String(detectPrefs().minSide), v => { setDetect({ minSide: +v }); nav(); renderStats(); }),
  // log, files
  'l-f': el => { ui.logFilter = ui.logFilter === el.dataset.e ? null : el.dataset.e; renderLog(); },
  'errors-csv': () => {
    const csv = errorsCSV(store.progress.attempts, nameOf);
    download(`errors-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv');
    toast(`Saved ${plural(csv.trim().split('\n').length - 1, 'error row')}.`);
  },
  save: () => { store.exportProgress(); toast(`Saved ${plural(store.progress.attempts.length, 'attempt')} to a file.`); route(); },
  'load-progress': () => pickFile((f, obj) => { const n = store.importProgress(obj); toast(`Loaded ${f.name}: ${plural(n, 'new attempt')} merged.`); route(); }),
  'load-pack': () => pickFile(async (f, obj) => { store.addPack(obj); await loadContent(); toast(`Loaded ${obj.name || f.name}.`); route(); }),
  'remove-pack': async el => { store.removePack(el.dataset.name); await loadContent(); toast(`Removed ${el.dataset.name}.`); route(); },
  reset: () => {
    if (!confirm(`Delete all ${store.progress.attempts.length} stored attempts from this browser?`)) return;
    store.clearProgress(); S = null; toast('Stored progress deleted.'); route();
  },
  // lexicon, chunk
  'lex-topic': el => { ui.lex.topic = el.dataset.topic; renderLexicon(); },
  'lex-differs': () => { ui.lex.differs = !ui.lex.differs; renderLexicon(); },
  'lex-chunk': (el, e) => { e?.preventDefault(); ui.lex = { topic: '', q: '', differs: false, chunk: el.dataset.key || '' }; go('lexicon'); },
  'lex-show': (el, e) => { e?.preventDefault(); ui.lex = { topic: '', q: '', differs: false, chunk: '' }; ui.lexFocus = el.dataset.entry; go('lexicon'); },
  'practise-chunk': el => { focusModule(el.dataset.key); startSession({ mode: 'solve', code: el.dataset.key.split('/')[0], seq: [el.dataset.key], n: 5 }); },
  'practise-item': el => { focusModule(el.dataset.key); startSession({ mode: 'solve', code: el.dataset.key.split('/')[0], seq: [el.dataset.key], items: [el.dataset.item], n: 1 }); },
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (!el || el.closest('.menu') || el.disabled) return;
  const fn = A[el.dataset.a];
  if (fn) { e.preventDefault(); fn(el, e); }
});
document.addEventListener('submit', e => { if (e.target.dataset.form === 'numeric') { e.preventDefault(); checkNumeric(); } });
document.addEventListener('input', e => {
  if (e.target.id !== 'lex-q') return;
  ui.lex.q = e.target.value;
  clearTimeout(paintLexList.h); paintLexList.h = setTimeout(paintLexList, 120);
});
document.addEventListener('change', e => {
  const c = S?.cur;
  if (!c || !e.target.matches('[data-tick]')) return;
  e.target.checked ? c.ticks.add(+e.target.dataset.tick) : c.ticks.delete(+e.target.dataset.tick);
  const full = score(c) >= 1, slow = c.stage === 3 && (c.end - c.start) / 1000 > targetSecs(c.it.marks);
  $('errset').hidden = full && !slow;
  $('errlead').textContent = full ? 'Right but slow: confirm' : 'What went wrong?';
  $('logsent').textContent = logSentence(c);
});
document.addEventListener('mouseover', e => {
  if (ui.page !== 'practise') return;
  const b = e.target.closest('.ch');
  const id = b ? b.dataset.id : null;
  if (id !== ui.hover) { ui.hover = id; homeRead(); }
});
document.addEventListener('focusin', e => { if (ui.page !== 'practise') return; const b = e.target.closest?.('.ch'); if (b) { ui.hover = b.dataset.id; homeRead(); } });

function sessionKey(e, typing) {
  if (e.key === 'Escape') { e.preventDefault(); A['s-back'](); return; }
  if (!S || S.tri) return;
  const c = S.cur;
  if (!c) { if (e.key === 'Enter' && S.done && !typing) { e.preventDefault(); A['s-again'](); } return; }
  const onButton = e.target.closest?.('button, a');
  if (c.phase === 'ask' && c.it.type === 'numeric') {
    // Enter in a step input moves on; the answer input submits its form
    if (e.key === 'Enter' && e.target.matches?.('[data-step]')) { e.preventDefault(); checkNumeric(); }
    return;
  }
  if (c.phase === 'mark' && e.key === 'Enter' && !e.target.matches?.('[data-tick]')) { e.preventDefault(); logAttempt(false); return; }
  if (typing || onButton) return;
  if (c.phase === 'ask' && c.showModel && e.key === 'Enter') { e.preventDefault(); A['s-hide'](); }
  else if (c.phase === 'ask' && !c.showModel && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); A['s-reveal'](); }
}
document.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || menuEl) return;
  if (e.altKey) { if (/^Digit[1-5]$/.test(e.code)) { e.preventDefault(); go(PAGES[+e.code.slice(5) - 1]); } return; }
  const typing = !!e.target.matches?.('input, textarea, select');
  if (ui.page === 'session') { sessionKey(e, typing); return; }
  if (typing) return;
  if (/^[1-5]$/.test(e.key)) { go(PAGES[+e.key - 1]); return; }
  if (ui.page !== 'practise' || !content.modules.length) return;
  if (e.key === 'm' && content.modules.length > 1) { const i = content.modules.indexOf(currentModule()); store.setPref('module', content.modules[(i + 1) % content.modules.length].code); renderHome(); }
  else if (e.key === 's') A.start();
  else if (e.key === 't') { setHome({ mode: homePrefs().mode === 'triage' ? 'solve' : 'triage' }); renderHome(); }
});

const ALIAS = { '': 'practise', lattice: 'practise', chunks: 'practise', practice: 'session' };
function route() {
  closeMenu(); clearInterval(timer);
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  const r = ALIAS[parts[0]] ?? parts[0];
  const known = [...PAGES, 'session', 'chunk', 'lexicon', 'files'];
  ui.page = known.includes(r) ? r : 'practise';
  ui.hover = null;
  document.body.dataset.page = ui.page;
  nav();
  showEmbed(EMBEDS[ui.page] ? ui.page : null);
  if (EMBEDS[ui.page]) return;
  stage.scrollTop = 0; read.scrollTop = 0;
  if (ui.page === 'chunk') { renderChunk(parts.slice(1).map(decodeURIComponent).join('/')); return; }
  if (ui.page === 'log' && !Object.keys(ui.rows).length && currentModule()) rank(content, store.progress.attempts, Date.now()).list.forEach(r2 => { ui.rows[r2.chunk.id] ??= r2; });
  ({ practise: renderHome, session: renderSession, stats: renderStats, log: renderLog, lexicon: renderLexicon, files: renderFiles }[ui.page])();
}

window.addEventListener('hashchange', route);
window.addEventListener('beforeunload', e => { if (!store.persistent && store.unsaved() > 0) { e.preventDefault(); e.returnValue = ''; } });

(async () => { await loadContent(); route(); })();
