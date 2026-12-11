// Shared by every page: helpers, the loaded content, prefs, the frame's regions, menus, Stats findings and the top line.
// The app in the round 7 layout (app/prototypes/round7, reports/design-round7_v1_2026-12-05.md): one frame of a top
// line (nav as words), a stage, a readout column and a dock whose sentence words are the controls.
// Pages: practice (home.js), atlas and forms (embed.js), stats (stats.js), log (log.js). Also: session (session.js),
// chunk (chunk.js), lexicon (lexicon.js), files (log.js). main.js wires the events and the router.

import { TEX_MACROS } from './gen.js';
import { movesMastery } from './model.js';
import { BUNDLED_PACKS, issueState, mergePacks, store, unparked } from './store.js';
import { detect } from './detect.js';
import { fixOf } from './plan.js';

export const $ = id => document.getElementById(id);
export const top = $('top');
export const stage = $('stage');
export const read = $('read');
export const dock = $('dock');
export const tabs = $('tabs');
// Loaded content, replaced by loadContent (pages read app.content, never a copy).
export const app = { bundled: [], content: { modules: [], items: [], lexicon: [], molecules: {}, schemes: {}, issues: [] }, lexById: new Map(), mechById: new Map(), allItems: [] };
export const ui = { page: 'practice', hover: null, rows: {}, logFilter: null, statsCode: null, lex: { topic: '', q: '', differs: false, mech: false, chunk: '' }, lexFocus: null, lexOpen: null };
// Set by main.js and home.js, so that modules loaded earlier can call them without an import cycle.
export const hooks = { route: () => {}, homeSpec: () => null };
// One interval at a time (the session clock); the router stops it.
let timer = null;
export const setTimer = (fn, ms) => { clearInterval(timer); timer = setInterval(fn, ms); };
export const stopTimer = () => clearInterval(timer);


export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
export const rand32 = () => (Math.random() * 2 ** 32) >>> 0;
export const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const pct = m => `${Math.round(m * 100)}%`;
// Mastery is shown only once a chunk has an unassisted attempt (independent or timed): before that the estimate is
// mostly the prior plus attempts made with the answer or a hint in view. `shownM` feeds the --m weight; `mastText`
// the label ('new' = never tried, 'learning' = tried only at worked or guided).
export const shownM = v => (v?.seen && v.free ? v.m : 0);
export const mastText = (v, none = 'new') => (!v?.seen ? none : v.free ? pct(v.m) : 'learning');
export const isTriage = a => !movesMastery(a);
export const KC = k => `<span class="kc" style="color:inherit;border-color:currentColor">${k}</span>`;
export const WORD = { CM2041: 'physical', CM2031: 'organic' };
export const AREA_NAME = { T: 'Thermodynamics', K: 'Kinetics', S: 'Interactions and surfaces' };
export const areaName = (mod, a) => mod?.areas?.[a] || AREA_NAME[a] || a;
export const ASK = { product: 'Product', reagent: 'Reagents', rule: 'Rule', mechanism: 'Mechanism' };
export const BASIS = { notes: "lecturer's notes", key: "lecturer's answer key", script: "handwritten script, not the lecturer's" };
export const KIND = { computation: 'Computation', data: 'Data to model', derivation: 'Derivation', explanation: 'Explanation', transfer: 'Transfer', recall: 'Recall',
  predict: 'Products and reagents', mechanism: 'Mechanism', synthesis: 'Synthesis' };


/* =========================== Rich content =========================== */

const molHTML = smi => app.content.molecules[smi] || `<code class="smiles">${esc(smi)}</code>`;
const UNKNOWN = '<span class="unknown" role="img" aria-label="unknown">?</span>';
// hide: 'p' products, 'a' reagents above the arrow, 'r' all reactants, 'r1' (etc.) one reactant by index.
// hide: one or more of p (products), a (reagents above the arrow), r (all reactants), r0/r1 (one reactant),
// separated by spaces ("r p" for a box on both sides of a chain step).
export function schemeHTML(e, { hide = '', main = false } = {}) {
  const H = new Set(hide.split(/\s+/).filter(Boolean));
  const side = (list, which) => (list.length ? list.map((s, i) => (H.has(which) || H.has(`${which}${i}`) ? UNKNOWN : molHTML(s))).join('<span class="plus">+</span>') : '');
  const r = main ? e.r.slice(0, 1) : e.r, p = main ? e.p.slice(0, 1) : e.p;
  return `<figure class="scheme"><span class="side">${side(r, 'r')}</span>
    <span class="arrow"><span class="above">${H.has('a') ? UNKNOWN : e.above || ''}</span><span class="shaft"></span>${e.below ? `<span class="below">${e.below}</span>` : ''}</span>
    <span class="side">${H.has('p') ? UNKNOWN : side(p, 'p')}</span></figure>`;
}
// A row of molecules with optional captions: <x-mols s="smiles smiles" c="cap|cap"></x-mols>.
export function molsHTML(smiles, caps = []) {
  return `<figure class="mols">${smiles.map((s, i) => `<span class="m">${molHTML(s)}${caps[i] ? `<small>${caps[i]}</small>` : ''}</span>`).join('')}</figure>`;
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
// A reaction drawn as a mechanism: steps drawn at build time (RDKit structures, curved arrows placed from atom
// coordinates; tools/mechsvg.py), then the products. The arrows are hand-written data, so each mechanism names its basis.
// Curved-arrow mechanisms (tools/mechsvg.py): a list, each with its title, steps, end species and basis.
// note(M), if given, adds a short line after the link (the lexicon shows where you are with each mechanism).
export function mechHTML(list, note) {
  return (list || []).map(M => `<section class="mech"><h3>${M.title} <a class="link mech-learn" href="#/learn/${esc(M.id)}">learn it step by step</a>${note ? ` <span class="sm">${note(M)}</span>` : ''}</h3><div class="mech-row">${M.steps.map((st, i) => `<figure class="mech-step">${st.svg}<figcaption><b>${i + 1}</b>${st.label && st.label !== M.steps[i - 1]?.label ? `<i class="mech-lab">${st.label}</i>` : ''} ${st.say}</figcaption></figure>`).join('<span class="mech-to" aria-hidden="true">→</span>')}${M.endSvg?.length ? `<span class="mech-to" aria-hidden="true">→</span><figure class="mech-step mech-end"><span class="mech-mols">${M.endSvg.join('<span class="plus">+</span>')}</span>${M.endSay ? `<figcaption>${M.endSay}</figcaption>` : ''}</figure>` : ''}</div>
    <p class="mech-basis">${M.basis}</p></section>`).join('');
}
// The lexicon entries of a chunk that have a reaction to draw.
export const chunkSchemes = key => app.content.lexicon.filter(e => e.chunk === key && e.r);
// A word that shows its reaction on hover, focus or tap: <x-peek e="entry-id">text</x-peek> in content, or peek() in code.
export const peek = (id, text) => `<span class="peek-t" data-peek="${esc(id)}" tabindex="0">${text}</span>`;
export function rich(s) {
  if (!s) return '';
  return math(String(s)).replace(/<x-peek e="([^"]+)">([\s\S]*?)<\/x-peek>/g, (m, id, t) => (app.lexById.has(id) ? peek(id, t) : t)).replace(/<x-scheme e="([^"]+)"((?: \w+="[^"]*")*)><\/x-scheme>/g, (m, id, attrs) => {
    // Lexicon entries first; past-paper packs carry their own reactions in `schemes`.
    const e = app.lexById.get(id) || app.content.schemes?.[id];
    if (!e || !e.r) return '';
    return schemeHTML(e, { hide: (attrs.match(/hide="([\w ]*)"/) || [])[1] || '', main: /main="1"/.test(attrs) });
  }).replace(/<x-mols s="([^"]+)"(?: c="([^"]*)")?><\/x-mols>/g, (m, smi, caps) => molsHTML(smi.split(' '), caps ? caps.split('|') : []))
    // A mechanism drill: show="start" draws the starting structures and the end, no arrows; otherwise the whole mechanism.
    .replace(/<x-mech m="([^"]+)"( show="start")?><\/x-mech>/g, (m, id, start) => {
      const M = app.mechById.get(id);
      if (!M) return '';
      if (!start) return mechHTML([M]);
      return `<figure class="mech-start"><span class="mech-mols">${(M.startSvg || []).join('<span class="plus">+</span>')}</span><span class="mech-to" aria-hidden="true">→</span><span class="mech-mols">${M.endSvg.join('<span class="plus">+</span>')}</span></figure>`;
    });
}
export function differsHTML(e) {
  if (!e?.differs) return '';
  return `<section class="differs"><h3><span class="neq" aria-hidden="true">≠</span>Course and textbook differ</h3>${e.differs.map(d => `<dl>
    <div><dt>Course</dt><dd>${d.course} <small>${esc(d.source)}, ${BASIS[d.basis] || esc(d.basis)}</small></dd></div>
    <div><dt>Textbook</dt><dd>${d.textbook} <small>${d.ref}</small></dd></div>
    <div><dt>Write</dt><dd>${d.use}</dd></div></dl>`).join('')}</section>`;
}
// Where the course teaches an entry, and the claims in it that the notes don't make (labelled; never marked as answers).
const ENTRY_BASIS = { key: 'not in the notes; rests on a lecturer’s answer key', textbook: 'not in the notes and not examined; textbook only' };
export const taughtHTML = e => (e?.taught ? `<p class="taught"><b>Taught:</b> ${e.taught}${e.basis ? ` <span class="basis">(${ENTRY_BASIS[e.basis] || esc(e.basis)})</span>` : ''}</p>` : '');
export function beyondHTML(e) {
  if (!e?.beyond?.length) return '';
  return `<section class="beyond"><h3>Beyond the notes</h3><ul>${e.beyond.map(b => `<li>${b.says} <small>${b.kind === 'textbook' ? `Textbook: ${b.ref}` : 'Claude-written reasoning or example; not in the notes.'}</small></li>`).join('')}</ul></section>`;
}
export const checkHTML = e => (e?.check ? `<section class="unsettled"><h3><span class="qm" aria-hidden="true">?</span>Not settled</h3><p>${e.check}</p></section>` : '');
// Peek popover: one at a time, fixed to the viewport, placed under the word (above it near the bottom).
let peekEl = null;
const hidePeek = () => { peekEl?.remove(); peekEl = null; };
function showPeek(t) {
  const e = app.lexById.get(t.dataset.peek);
  if (!e || !e.r) return;
  hidePeek();
  peekEl = document.createElement('div');
  peekEl.className = 'peek'; peekEl.setAttribute('role', 'tooltip');
  peekEl.innerHTML = `<b>${e.nameHTML || esc(e.name)}</b>${schemeHTML(e)}`;
  document.body.appendChild(peekEl);
  const r = t.getBoundingClientRect(), h = peekEl.offsetHeight;
  peekEl.style.left = `${Math.max(8, Math.min(r.left, innerWidth - peekEl.offsetWidth - 8))}px`;
  peekEl.style.top = `${r.bottom + h + 12 > innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6}px`;
}
document.addEventListener('mouseover', e => { const t = e.target.closest?.('[data-peek]'); if (t) showPeek(t); else if (peekEl && !e.target.closest?.('.peek')) hidePeek(); });
document.addEventListener('focusin', e => { const t = e.target.closest?.('[data-peek]'); if (t) showPeek(t); else hidePeek(); });
document.addEventListener('scroll', hidePeek, true);
export const neqBadge = e => (e?.differs ? '<span class="neq-badge" title="Course and textbook differ"><span class="neq" aria-hidden="true">≠</span>Course ≠ textbook</span>' : '');

/* =========================== Content, prefs, small helpers =========================== */

export async function loadContent() {
  app.bundled = [];
  if (BUNDLED_PACKS.length) app.bundled = BUNDLED_PACKS.map(p => ({ ...p, bundled: true }));
  else {
    for (const n of ['cm2041', 'cm2031']) {
      try { const r = await fetch(`../content/${n}.json`); if (r.ok) app.bundled.push({ ...(await r.json()), bundled: true }); } catch { /* no bundled pack */ }
    }
  }
  app.content = mergePacks([...app.bundled, ...store.packs]);
  app.lexById = new Map(app.content.lexicon.map(e => [e.id, e]));
  app.mechById = new Map([...app.content.lexicon.flatMap(e => e.mech || []), ...app.content.modules.flatMap(m => m.chunks.flatMap(c => c.mechs || []))].map(M => [M.id, M]));
  app.allItems = app.content.items;
  applyParking();
}
// Items tied to an unsettled issue (Resolve page) are left out of everything that practices.
export function applyParking() {
  app.content.items = unparked(app.allItems, app.content.issues, store.progress.decisions);
}
export const currentModule = () => app.content.modules.find(m => m.code === store.prefs.module) || app.content.modules[0];
export const modOf = code => app.content.modules.find(m => m.code === code);
export function chunkOf(key) {
  const [code, id] = String(key).split('/');
  const mod = modOf(code);
  return { mod, code, id, chunk: mod?.chunks.find(c => c.id === id) };
}
export const nameOf = key => chunkOf(key).chunk?.name || key;
export const idOf = key => String(key).split('/')[1] || key;
export const homePrefs = () => ({ order: 'sched', len: 10, mode: 'solve', ...(store.prefs.home || {}) });
export const setHome = patch => store.setPref('home', { ...homePrefs(), ...patch });
export const scopeOf = code => store.prefs.scope?.[code] || 'all';
export const setScope = (code, v) => store.setPref('scope', { ...(store.prefs.scope || {}), [code]: v });

// Assessment dates: calendar.json when set; until then PLACEHOLDERS, labelled as such wherever shown.
// CM2031's CAs follow last year's timing (week 5; 7 Apr); every other date is a guess.
const CALENDAR = globalThis.__Y2S2_CALENDAR__ || { assessments: [] };
const PLACEHOLDER = { 'CM2031/CA1': '2027-02-08', 'CM2031/CA2': '2027-04-06', 'CM2031/final': '2027-05-04', 'CM2041/CA1': '2027-02-15', 'CM2041/CA2': '2027-04-12', 'CM2041/final': '2027-05-07' };
export const assessments = code => CALENDAR.assessments.filter(a => a.module === code).map(a => ({ ...a, when: a.date || PLACEHOLDER[`${code}/${a.id}`], placeholder: !a.date })).filter(a => a.when);
export const asName = id => (id === 'final' ? 'Final' : id);

export function scopes(mod) {
  const has = k => mod.chunks.some(c => (c.scope || []).includes(k));
  const next = assessments(mod.code).filter(a => !a.placeholder && new Date(a.when) >= new Date(new Date().toDateString())).sort((a, b) => a.when.localeCompare(b.when))[0]?.id;
  const o = [['all', 'everything', 'every chunk']];
  for (const k of ['CA1', 'CA2', 'final']) if (has(k)) o.push([k, k === 'final' ? 'the final' : k, `${mod.chunks.filter(c => (c.scope || []).includes(k)).length} chunks${k === next ? ', next up' : ''}`]);
  for (const a of [...new Set(mod.chunks.map(c => c.id[0]))]) o.push([`area:${a}`, areaName(mod, a).replace(/^\w/, ch => ch.toLowerCase()).replace(/^(ito|qiao)/, w => w[0].toUpperCase() + w.slice(1)), `the ${a} chunks`]);
  return o;
}
export const scopeWord = (mod, s) => (scopes(mod).find(x => x[0] === s) || scopes(mod)[0])[1];

export function toast(msg) {
  const t = $('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 2600);
}
export const say = t => { const l = $('live'); l.textContent = ''; requestAnimationFrame(() => { l.textContent = t; }); };
export const go = r => { if (location.hash === `#/${r}`) hooks.route(); else location.hash = `#/${r}`; };

/* ---- sentence menus: the words are the controls */
let menuEl = null, menuFor = null;
export function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; menuFor?.setAttribute('aria-expanded', 'false'); menuFor = null; } }
export function openMenu(btn, opts, cur, onPick) {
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

export const menuOpen = () => !!menuEl;

/* =========================== Stats: findings =========================== */

export const detectPrefs = () => ({ minTotal: 40, minSide: 3, dismissed: [], ...(store.prefs.detect || {}) });
export const setDetect = patch => store.setPref('detect', { ...detectPrefs(), ...patch });
// With a course code, only the patterns on that course's chunks (or on none in particular) are kept.
export function findings(code) {
  const p = detectPrefs();
  const F = detect(store.progress.attempts, Date.now(), { minTotal: p.minTotal, minSide: p.minSide, dismissed: p.dismissed.map(d => d.key) });
  for (const f of F.flags) f.fix = fixOf(f);
  if (code) F.flags = F.flags.filter(f => !f.chunks?.length || f.chunks.some(k => String(k).startsWith(`${code}/`)));
  return F;
}
export const dot = a => (a.score >= 0.8 ? '●' : '○');
export const when = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/* =========================== Top line =========================== */

// The course is the top switch: each course shows only its own pages (Atlas, lectures, learn and the lexicon are
// organic; Forms is physical), in that course's order. Practice, stats and log are in both, filtered to the course.
export const PAGES = ['practice', 'atlas', 'forms', 'lectures', 'learn', 'lexicon', 'stats'];  // #/log: Stats (main.js)
const PAGE_MODULE = { atlas: 'CM2031', forms: 'CM2041', learn: 'CM2031', lexicon: 'CM2031' };
const lectureModules = () => { const s = new Set((globalThis.__Y2S2_LECTURES__?.lectures || []).map(L => L.module)); return s.size ? s : new Set(['CM2031']); };
export const pageModule = p => (p === 'lectures' ? (lectureModules().size === 1 ? [...lectureModules()][0] : null) : PAGE_MODULE[p] || null);
// Which course an open problem belongs to: the held-out policy is the programme's; CM2041's carry its prefix.
export const issueModule = i => (i.id === 'rule-heldout' ? null : /^cm2041/i.test(i.id) ? 'CM2041' : 'CM2031');
export const issuesFor = code => (app.content.issues || []).filter(i => { const m = issueModule(i); return !m || m === code; });
// 11 Dec (user: fewer tabs): one page per thing you come for. Practice; the course's map (Atlas or Forms); lectures;
// the lexicon, which also indexes the mechanisms to learn (#/learn opens it filtered); stats, which ends with the log
// of every attempt (#/log opens it there). Learn walkthroughs (#/learn/<id>) stay as sub-pages.
export function pagesFor(code) {
  const own = ['atlas', 'forms', 'lectures', 'lexicon'].filter(p => (p === 'lectures' ? lectureModules().has(code) : PAGE_MODULE[p] === code));
  const main = ['practice', ...own, 'stats'];
  const tabs = ['practice', ...own.slice(0, 2), 'stats', 'more'];
  const more = [...main, 'resolve', 'files'].filter(p => !tabs.includes(p));
  return { main, tabs, more };
}
export function setCourse(code) {
  if (!app.content.modules.some(m => m.code === code)) return;
  store.setPref('module', code);
  ui.statsCode = null;
}
// "practice" everywhere, noun and verb (user, 8 Dec); the old route #/practise still opens the page (main.js ALIAS).
const LABEL = { practice: 'practice' };
const TITLE = { practice: 'practice', session: 'practice', chunk: 'chunk', more: 'more' };
// A sub-page gets ‹ and its name in the phone app bar: a session or chunk, one lecture or mechanism, or a page reached from More.
export const subpage = () => { const p = location.hash.replace(/^#\/?/, '').split('/'); return ['session', 'chunk'].includes(ui.page) || (['lectures', 'learn'].includes(ui.page) && !!p[1]) || pagesFor(currentModule()?.code).more.includes(ui.page); };
const courseHTML = (code, cls) => `<p class="${cls}" role="tablist" aria-label="Course">${app.content.modules.map(m => `<button type="button" role="tab" data-a="course" data-code="${esc(m.code)}" aria-selected="${m.code === code}">${esc(WORD[m.code] || m.code)}<span class="cc">${esc(m.code)}</span></button>`).join('<span class="sl">/</span>')}</p>`;
export function nav() {
  const code = currentModule()?.code;
  const P = pagesFor(code);
  const cur = { session: 'practice', chunk: 'practice', learn: 'lexicon' }[ui.page] || ui.page;  // a walkthrough sits under the lexicon
  const tabOf = P.tabs.includes(cur) ? cur : P.more.includes(cur) ? 'more' : 'practice';
  const n = findings(code).flags.length, un = store.unsaved(), ud = store.unsavedDecisions();
  const open = issuesFor(code).filter(i => issueState(i, store.progress.decisions) === 'open').length;
  const link = p => `<a href="#/${p}"${cur === p ? ' aria-current="page"' : ''}>`;
  top.innerHTML = `<a class="mark" href="#/practice">Y2S2</a>${app.content.modules.length > 1 ? courseHTML(code, 'course') : ''}<p class="nav" role="navigation" aria-label="Pages">${P.main.map((p, i) => `${link(p)}${LABEL[p] || p}${p === 'stats' && n ? `<span class="badge" title="${plural(n, 'pattern')} found">${n}</span>` : ''}<span class="k">${i + 1}</span></a>`).join('<span class="sl">/</span>')}</p>
    <span class="appbar">${subpage() ? `<button type="button" class="back" data-a="back" aria-label="Back">‹</button><span class="ttl">${esc(TITLE[ui.page] || ui.page)}</span>` : app.content.modules.length > 1 ? courseHTML(code, 'course sm-course') : `<span class="ttl">${esc(TITLE[ui.page] || ui.page)}</span>`}${store.writeFailed ? '<a class="unsaved" href="#/files">save now</a>' : un + ud > 0 ? `<a class="unsaved" href="#/files" aria-label="${plural(un + ud, 'change')} not saved to a file">${un + ud} unsaved</a>` : ''}</span>
    <span class="right">${store.writeFailed ? '<a class="unsaved" href="#/files"><b>this browser stopped storing progress: save to a file now</b></a>' : un > 0 || ud > 0 ? `<a class="unsaved" href="#/files">${[un && plural(un, 'attempt'), ud && plural(ud, 'decision')].filter(Boolean).join(' and ')} not saved to a file</a>` : ''}${issuesFor(code).length ? `${link('resolve')}resolve${open ? `<span class="badge" title="${plural(open, 'open problem')}">${open}</span>` : ''}</a>` : ''}${link('files')}files</a></span>`;
  const badge = t => t === 'stats' ? n : t === 'more' ? open + (un + ud > 0 ? 1 : 0) : 0;
  tabs.style.setProperty('--ntab', P.tabs.length);
  tabs.innerHTML = P.tabs.map(t => `<a href="#/${t}"${tabOf === t ? ' aria-current="page"' : ''}>${LABEL[t] || t}${badge(t) ? `<span class="badge">${t === 'more' && open === 0 ? '!' : badge(t)}</span>` : ''}</a>`).join('');
}
export const noContent = () => {
  stage.innerHTML = '<div class="pg"><h1>No content loaded</h1><p class="lede">Load a content pack on the Files page.</p></div>';
  read.innerHTML = ''; dock.innerHTML = '<div class="ticket"><p class="sent">Nothing to work on yet.</p><a class="start" href="#/files">Files</a></div>';
};

// Sliders (8 Dec): every range input is styled in app.css § sliders; its filled part follows --p, kept here for all.
export const rangeFill = el => el.style.setProperty('--p', `${((el.value - el.min) / ((el.max - el.min) || 1)) * 100}%`);
document.addEventListener('input', e => { if (e.target.type === 'range') rangeFill(e.target); });

/* ---------------------- lectures as lookup (9 Dec) ---------------------- */
// "Questions lead; notes are only for lookup": a chunk page and a question's answer link to the lecture claims that
// teach them. A claim teaches an item when the item is among the claim's practice items (its own and its details'
// drill.items, drill.lex, drill.mech and learn), the same rule as the outline's "practice" button (outline.js).
export function mapItems(module, nodes) {
  const lex = new Set(nodes.flatMap(n => n.drill?.lex || [])), mech = new Set(nodes.flatMap(n => [n.drill?.mech, n.learn]).filter(Boolean));
  const its = new Set(nodes.flatMap(n => n.drill?.items || []));
  return (app.content?.items || []).filter(i => i.chunk?.startsWith(module) && (its.has(i.id) || lex.has(i.entry) || (i.id.startsWith('mx-') && mech.has(i.id.slice(3)))));
}
let LX = null, LXn = -1;
function linkIndex() {
  const n = (app.content?.items || []).length;
  if (LX && LXn === n) return LX;
  LXn = n; LX = [];
  for (const L of globalThis.__Y2S2_LECTURES__?.lectures || []) {
    const M = L.map;
    if (!M) continue;
    const kids = {}, by = {};
    M.nodes.forEach(x => { by[x.id] = x; (kids[x.parent] ||= []).push(x); });
    const under = id => [by[id], ...(kids[id] || []).flatMap(x => under(x.id))];
    M.nodes.filter(x => x.kind === 'claim').forEach(c => {
      const xs = mapItems(L.module, under(c.id));
      if (xs.length) LX.push({ L, c, idea: by[c.parent], items: new Set(xs.map(i => i.id)), chunks: new Set(xs.map(i => i.chunk)) });
    });
  }
  return LX;
}
// The claims behind a chunk; given an item, only those that practise that very item when there are any.
export function lectureLinks(chunk, itemId) {
  const all = linkIndex().filter(x => x.chunks.has(chunk));
  const exact = itemId ? all.filter(x => x.items.has(itemId)) : [];
  return exact.length ? exact : all;
}
export const lectureHref = x => `#/lectures/${encodeURIComponent(x.L.id)}/at/${encodeURIComponent(x.c.id)}`;
// A short list of links; `tab` opens them in a new tab (from a session, so the attempt in hand is not lost).
export function lectureLinksHTML(xs, { max = 4, tab = false } = {}) {
  if (!xs.length) return '';
  const t = tab ? ' target="_blank" rel="noopener"' : '';
  return `<ul class="lk">${xs.slice(0, max).map(x => `<li><a href="${lectureHref(x)}"${t}>${x.c.title}</a> <span class="sm">${esc(x.L.lecturer)}: ${esc(x.L.title)}${x.idea ? ` · ${x.idea.title}` : ''}</span></li>`).join('')}</ul>${xs.length > max ? `<p class="sm">and ${xs.length - max} more on the chunk page</p>` : ''}`;
}
// Compact form for a chunk page: one line per lecture idea, its claims as links.
export function lectureLinesHTML(xs) {
  const g = new Map();
  xs.forEach(x => { const k = `${x.L.id}/${x.idea?.id}`; if (!g.has(k)) g.set(k, []); g.get(k).push(x); });
  return `<ul class="lk lk-g">${[...g.values()].map(ys => `<li><span class="sm">${esc(ys[0].L.lecturer)}: ${esc(ys[0].L.title)}${ys[0].idea ? ` · ${ys[0].idea.title}` : ''}</span>${ys.map(x => `<a href="${lectureHref(x)}">${x.c.title}</a>`).join('<span class="sep"> · </span>')}</li>`).join('')}</ul>`;
}
