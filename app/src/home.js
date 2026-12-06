// Practice (home): the chunk index, its readout, and the dock sentence that sets up a session.

import { PARAMS, STAGES, rank, reviewQueue, doneToday } from './model.js';
import { store } from './store.js';
import { ORDERS } from './plan.js';
import { KC, KIND, WORD, app, chunkSchemes, schemeHTML, areaName, asName, currentModule, dock, esc, findings, homePrefs, hooks, idOf, noContent, openMenu, mastText, pct, plural, read, say, shownM, scopeOf, scopeWord, scopes, setHome, setScope, stage, ui } from './core.js';
import { startSession, startFix } from './session.js';

const LEN = [[5, 'five'], [10, 'ten'], [20, 'twenty'], ['all', 'as many']];
const MODES = [['solve', 'Solve', 'solve each question'], ['triage', 'Name', 'triage: name the chunk of each question, solve nothing']];
const H = { sel: new Set(), code: null };
const tier = m => (m >= 50 ? 3 : m >= 20 ? 2 : 1);

export function renderHome() {
  const mod = currentModule();
  if (!mod) return noContent();
  if (H.code !== mod.code) { H.sel.clear(); H.code = mod.code; }
  const scope = scopeOf(mod.code);
  const { list } = rank(app.content, store.progress.attempts, Date.now(), mod.code, scope);
  ui.rows = Object.fromEntries(list.map(r => [r.chunk.id, r]));
  const pick = H.sel.size ? null : list.find(r => r.hasItems && !r.out);
  const areas = [...new Set(mod.chunks.map(c => c.id[0]))];
  // Notes-only chunks (content/cm2041-notes.json) carry a nominal weight, not audited marks, so they stay out of the tallies.
  const audited = c => !c.notes;
  const total = mod.chunks.filter(audited).reduce((t, c) => t + c.marks, 0);
  const at = list.filter(r => audited(r.chunk) && r.v.seen && r.v.free && r.v.m >= PARAMS.target).reduce((t, r) => t + r.chunk.marks, 0);
  stage.innerHTML = `<div class="ix">
    <p class="mods" role="tablist" aria-label="Module">${app.content.modules.map(m => `<button type="button" role="tab" data-a="mod" data-code="${esc(m.code)}" aria-selected="${m.code === mod.code}">${esc(WORD[m.code] || m.code)}<span class="cc">${esc(m.code)}</span></button>`).join('<span class="sl">/</span>')}
      <span class="tally">${Math.round(100 * at / total)}% of ${total} audited marks at the ${pct(PARAMS.target)} target</span></p>
    <div class="cols" style="--n:${areas.length}">${areas.map(a => {
      const cs = mod.chunks.filter(c => c.id[0] === a), mk = cs.filter(audited).reduce((t, c) => t + c.marks, 0);
      return `<section class="col"><h2 class="ah">${esc(areaName(mod, a))}<span>${mk} marks</span></h2><ol>${cs.map(c => {
        const r = ui.rows[c.id], v = r.v;
        const cls = ['ch', `t${c.notes ? 1 : tier(c.marks)}`, c.notes ? 'nt' : '', r.out ? 'out' : '', r.hasItems ? '' : 'none', H.sel.has(c.id) ? 'sel' : '', pick && pick.chunk.id === c.id ? 'pick' : ''].join(' ');
        return `<li><button type="button" class="${cls}" data-a="ch" data-id="${esc(c.id)}" style="--m:${shownM(v).toFixed(3)}" aria-pressed="${H.sel.has(c.id)}"${r.hasItems ? '' : ' aria-disabled="true"'}>
          <span class="id">${esc(c.id)}</span><span class="nm">${esc(c.name)}</span><span class="pc">${!r.hasItems ? 'no items' : mastText(v)}</span>${c.notes ? '<span class="nn">notes only: on no open paper</span>' : ''}${v.lastErr ? `<span class="le">${esc(v.lastErr)}${v.repeat ? ' (twice)' : ''}</span>` : ''}</button></li>`;
      }).join('')}</ol></section>`;
    }).join('')}</div></div>`;
  H.pick = pick;
  homeRead();
  homeDock(mod, pick);
}

// Due-for-review readout: in-scope chunks whose half-life has elapsed (model.reviewQueue). Spacing is derived from the
// attempt log, so this follows export/import and other-device attempts. The link starts a session over exactly those
// chunks, most overdue first, reusing the ordinary scope/order plumbing.
function reviewRead(mod) {
  const q = reviewQueue(app.content, store.progress.attempts, Date.now(), mod.code, scopeOf(mod.code));
  if (!q.length) return '';
  const top = q.slice(0, 4).map(r => esc(r.chunk.id)).join(' · ');
  const more = q.length > 4 ? ` +${q.length - 4} more` : '';
  return `<h2 style="margin-top:var(--sp5)">Due for review</h2>
    <p class="sm">${plural(q.length, 'chunk')} past due in ${esc(mod.code)}: ${top}${more}. Spacing follows the memory model, so a spaced success pushes the next review further out.</p>
    <p><a class="link" href="#" data-a="review">▸ Review ${q.length === 1 ? 'it' : 'them'} now →</a></p>`;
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
    const nx = H.pick && chunkSchemes(H.pick.key);
    read.innerHTML = `${head}${reviewRead(mod)}${nx?.length ? `<p class="hd2">Next up: ${esc(H.pick.chunk.name)}</p>${specimens(nx, 2)}` : ''}
      <details class="help"><summary>How to read it</summary><p>Each line is a chunk. <b>Size</b> is the marks it carried in past papers; <b>weight</b> is your mastery, so the page darkens as you learn.</p>
      <p>The <span style="color:var(--act)">▸</span> marks what the scheduler would give you next. Faded chunks are outside the scope set in the sentence below. Point at a chunk to see it here${mod.code === 'CM2031' ? ', with its reactions' : ''}.</p>
      <p>Click chunks to work on only those; click again to clear.</p>
      <p class="hd2">Keys</p><p class="sm">1–5 pages · M module · S start · T solve or name</p></details>`;
    return;
  }
  const c = r.chunk, v = r.v, key = r.key;
  const tri = store.progress.attempts.filter(a => a.chunk === key && a.kind === 'triage');
  read.innerHTML = `<h2>${esc(c.id)} ${esc(c.name)}</h2><dl><dt>marks</dt><dd>${c.notes ? 'none on open papers (from the notes)' : c.marks}</dd><dt>mastery</dt><dd>${mastText(v, 'untried')}</dd>
    <dt>stage</dt><dd>${v.seen ? STAGES[v.stage] : '–'}</dd><dt>last</dt><dd>${v.seen ? (doneToday(v) ? 'today — come back tomorrow' : v.due >= 1 ? `${Math.round(v.elapsed)} d ago, due for review` : `${Math.round(v.elapsed)} d ago`) : '–'}</dd>
    ${v.lastErr ? `<dt>last error</dt><dd>${esc(v.lastErr)}${v.repeat ? ', twice' : ''}</dd>` : ''}${tri.length ? `<dt>triage</dt><dd>${tri.filter(a => a.score >= 1).length} of ${tri.length} named</dd>` : ''}
    <dt>in</dt><dd>${esc((c.scope || []).map(asName).join(', ') || '–')}</dd></dl>
    <p class="sm">${esc(KIND[c.kind] || c.kind || '')} · ${v.seen ? plural(v.n, 'attempt') : 'no attempts yet'}</p>
    ${specimens(chunkSchemes(key), 3)}
    <p><a class="link" href="#/chunk/${esc(key)}">Open ${esc(c.id)}: ${chunkSchemes(key).length ? 'reactions, ' : ''}items, attempts →</a></p>`;
}
// A chunk's first reactions, drawn small in the readout (organic chunks only: physical chunks have no structures).
function specimens(es, n) {
  if (!es.length) return '';
  return `<div class="spec">${es.slice(0, n).map(e => `<p class="spec-n">${e.nameHTML || esc(e.name)}${e.mech ? ' <span class="sm">· mechanism drawn</span>' : ''}</p>${schemeHTML(e)}`).join('')}${es.length > n ? `<p class="sm">+ ${es.length - n} more on the chunk page</p>` : ''}</div>`;
}

function homeDock(mod, pick) {
  const hp = homePrefs(), sel = [...H.sel];
  const what = sel.length ? `<span class="w" data-a="clear" title="Clear the selection">${sel.length === 1 ? esc(ui.rows[sel[0]].chunk.name) : `${sel.length} chosen chunks`}</span>`
    : `<span class="w" data-a="scope" aria-haspopup="menu">${esc(scopeWord(mod, scopeOf(mod.code)))}</span>`;
  const len = `<span class="w" data-a="len" aria-haspopup="menu">${(LEN.find(l => String(l[0]) === String(hp.len)) || LEN[1])[1]}</span>`;
  const modeW = `<span class="w" data-a="mode" aria-haspopup="menu">${hp.mode === 'triage' ? 'Name' : 'Solve'}</span>`;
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
    const { list } = rank(app.content, store.progress.attempts, Date.now(), mod.code, scope);
    chunks = list.filter(r => r.hasItems && !r.out).map(r => r.key);
  }
  return { mode: hp.mode, code: mod.code, scope, chunks, order: hp.order, n: hp.mode === 'triage' && !Number.isFinite(n) ? 20 : n };
}
hooks.homeSpec = homeSpec;

// A solve session over exactly the chunks due for review now, most overdue first. Built here (not in model.inScope)
// because "due" is a time predicate over the attempt log, not chunk membership. Returns null when nothing is due.
function reviewSpec() {
  const mod = currentModule(), scope = scopeOf(mod.code);
  const q = reviewQueue(app.content, store.progress.attempts, Date.now(), mod.code, scope);
  if (!q.length) return null;
  return { mode: 'solve', code: mod.code, scope, chunks: q.map(r => r.key), order: 'due', n: q.length, review: true };
}

const flagByKey = k => findings().flags.find(f => f.key === k);
export const homeActions = {
  mod: el => { store.setPref('module', el.dataset.code); renderHome(); },
  ch: el => { if (el.getAttribute('aria-disabled') === 'true') return; const id = el.dataset.id; H.sel.has(id) ? H.sel.delete(id) : H.sel.add(id); renderHome(); },
  clear: () => { H.sel.clear(); renderHome(); },
  scope: el => { const mod = currentModule(); openMenu(el, scopes(mod), scopeOf(mod.code), v => { setScope(mod.code, v); renderHome(); say(`Scope: ${scopeWord(mod, v)}.`); }); },
  ord: el => openMenu(el, ORDERS, homePrefs().order, v => { setHome({ order: v }); renderHome(); }),
  len: el => openMenu(el, LEN.map(([v, l]) => [String(v), l]), String(homePrefs().len), v => { setHome({ len: v === 'all' ? 'all' : +v }); renderHome(); }),
  mode: el => openMenu(el, MODES, homePrefs().mode, v => { setHome({ mode: v }); renderHome(); }),
  start: () => startSession(homeSpec()),
  review: () => { const s = reviewSpec(); if (s) startSession(s); else say('Nothing is due for review.'); },
  'start-default': () => { if (!currentModule()) return; startSession({ ...homeSpec(), mode: 'solve', chunks: null }); },
  fix: el => { const f = flagByKey(el.dataset.key); if (f) startFix(f); },
};

// Keys on the practice page: M module, S start, T solve or name.
export function homeKey(e) {
  if (!app.content.modules.length) return;
  if (e.key === 'm' && app.content.modules.length > 1) { const i = app.content.modules.indexOf(currentModule()); store.setPref('module', app.content.modules[(i + 1) % app.content.modules.length].code); renderHome(); }
  else if (e.key === 's') homeActions.start();
  else if (e.key === 't') { setHome({ mode: homePrefs().mode === 'triage' ? 'solve' : 'triage' }); renderHome(); }
}

document.addEventListener('mouseover', e => {
  if (ui.page !== 'practise') return;
  const b = e.target.closest('.ch');
  const id = b ? b.dataset.id : null;
  if (id !== ui.hover) { ui.hover = id; homeRead(); }
});
document.addEventListener('focusin', e => { if (ui.page !== 'practise') return; const b = e.target.closest?.('.ch'); if (b) { ui.hover = b.dataset.id; homeRead(); } });
