// Log (every attempt, by day, with error classes and slips; shown on Stats) and Files (progress, errors.csv, content packs).

import { slipInfo, slipState } from './slips.js';
import { ERRORS, STAGES, itemGens } from './model.js';
import { download, errorsCSV, readFile, store } from './store.js';
import { WORD, app, currentModule, dock, esc, fmtTime, hooks, idOf, isTriage, loadContent, nameOf, peek, plural, read, rich, shownM, stage, toast, ui } from './core.js';
import { resetSession } from './session.js';

// The lexicon entry an attempt was on (organic drills), so its row can show the reaction on hover.
const entryOf = a => { const it = a.item && app.allItems.find(i => i.id === a.item); const e = (it?.entry && app.lexById.get(it.entry)) || (a.ref && app.lexById.get(a.ref)); return e?.r ? e : null; };
// Since 11 Dec the log is the last section of Stats (one page for everything read from your attempts); #/log opens it there.
export function logHTML() {
  // this course's attempts only (the course switch is at the top)
  const code = currentModule()?.code;
  const all = store.progress.attempts.filter(a => !code || String(a.chunk).startsWith(`${code}/`)).sort((a, b) => b.t - a.t);
  const done = all.filter(a => !isTriage(a)), tri = all.filter(isTriage);
  const shown = ui.logFilter ? done.filter(a => a.err === ui.logFilter) : done;
  const dayKey = t => new Date(t).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const days = new Map();
  const slot = a => { const d = dayKey(a.t); if (!days.has(d)) days.set(d, { d, latest: a.t, rows: [], tri: [] }); return days.get(d); };
  shown.forEach(a => slot(a).rows.push(a));
  if (!ui.logFilter) tri.forEach(a => slot(a).tri.push(a));
  const lost = done.filter(a => a.score < 1).length;
  const n = e => done.filter(a => a.err === e).length;
  const slips = Object.values(slipState(store.progress.attempts, itemGens(app.content))).filter(x => slipInfo(x.key)).sort((a, b) => b.open - a.open || b.last - a.last);
  const src = a => (a.kind === 'atlas' || a.kind === 'map' ? 'atlas' : a.src === 'forms' ? 'forms' : a.kind === 'triage' ? 'triage' : 'practice');
  const row = a => { const v = ui.rows[idOf(a.chunk)]?.v; return `<li style="--m:${shownM(v).toFixed(3)}">
    <span class="tm">${new Date(a.t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span><a class="cd" href="#/chunk/${esc(a.chunk)}">${esc(idOf(a.chunk))}</a>
    <span class="nm">${entryOf(a) ? peek(entryOf(a).id, esc(nameOf(a.chunk))) : esc(nameOf(a.chunk))}</span><span class="sc">${Math.round(a.score * (a.marks ?? 1) * 10) / 10} of ${a.marks ?? 1}</span>
    <span class="er">${a.err ? `<b>${esc(a.err)}</b>` : ''}${a.slip && slipInfo(a.slip) ? ` <small>${rich(slipInfo(a.slip).label)}</small>` : ''}</span><span class="src">${src(a)}${a.stage != null ? ` · ${STAGES[a.stage]}` : ''}</span><span class="sec">${fmtTime(a.secs || 0)}</span></li>`; };
  const triRow = list => {
    const right = list.filter(a => a.score >= 1).length, mean = list.reduce((t, a) => t + (a.secs || 0), 0) / list.length;
    return `<li class="tri"><span class="tm"></span><span class="cd"></span><span class="nm">Naming (triage)</span><span class="sc">${right} of ${list.length}</span><span class="er"></span><span class="src">no mastery</span><span class="sec">${mean.toFixed(1)} s</span></li>`;
  };
  const body = `<section class="lg" id="log"><h2 class="sh">Every attempt <span class="ph">${plural(done.length, `${WORD[code] || ''} attempt`.trim())}${tri.length ? ` and ${plural(tri.length, 'naming answer')}` : ''}, newest first</span></h2>${!all.length ? `<p class="errsum">No ${esc(WORD[code] || code || '')} attempts yet. Each attempt you log appears here, newest first.</p>` : `
    <p class="errsum">${lost} of ${done.length} attempts lost marks: ${ERRORS.map(e => `<button type="button" data-a="l-f" data-e="${e}" aria-pressed="${ui.logFilter === e}"><b>${n(e)}</b> ${e}</button>`).join(', ')}.</p>
    ${slips.length && !ui.logFilter ? `<h3 class="day">Slips</h3><ol>${slips.map(x => { const info = slipInfo(x.key); return `<li><span class="tm">${x.open ? (x.repeat ? 'again' : 'open') : 'closed'}</span><span class="cd">${[...x.chunks].map(k => esc(idOf(k))).join(' ')}</span><span class="nm" style="white-space:normal">${rich(info.label)}</span><span class="sc">${x.n}×</span><span class="er"></span><span class="src"></span><span class="sec"></span></li>`; }).join('')}</ol>` : ''}
    ${[...days.values()].sort((a, b) => b.latest - a.latest).map(day => `<h3 class="day">${esc(day.d)}</h3><ol>${day.rows.map(row).join('')}${day.tri.length ? triRow(day.tri) : ''}</ol>`).join('') || `<p class="say">No attempts with ${esc(ui.logFilter)} errors.</p>`}`}</section>`;
  const side = `<h2>The error log</h2><p>Every ${esc(WORD[code] || '')} attempt from every view: ${code === 'CM2031' ? 'practice, naming, Atlas and learn' : code === 'CM2041' ? 'practice, naming and Forms' : 'practice, naming, Atlas and Forms'}. Click an error class to filter. errors.csv has both courses.</p>
    <p class="hd2">Rule</p><p>No repeat errors. A class that appears twice in a row on a chunk pulls that chunk forward in the scheduler. A slip opens when a wrong number is put down to it, and closes after two right answers in a row at the independent or timed stage.</p>
    <p><a class="link" href="#/log">Go to the log</a> · <button type="button" class="link" data-a="errors-csv">Download errors.csv</button></p>`;
  return { body, side };
}

/* =========================== Files =========================== */

export function renderFiles() {
  const p = store.progress;
  stage.innerHTML = `<div class="pg"><h1>Files</h1>
    <p class="lede">Progress is kept in this browser. Save a progress file to keep a copy or to move to another device. Loading one merges it with what is here, so nothing is overwritten.</p>
    <h2 class="h2">Progress</h2><div class="acts"><button type="button" class="act-w go" data-a="save">Save progress</button><button type="button" class="act-w" data-a="load-progress">Load progress</button></div>
    <h2 class="h2">Error log</h2><p>Every attempt that lost marks, from every view, with its error class: one row each.</p><div class="acts"><button type="button" class="act-w" data-a="errors-csv">Download errors.csv</button></div>
    <h2 class="h2">Content packs</h2><p>Packs you load stay in this browser only, so past-paper items never have to be published with the site.</p>
    <ol class="tbl">${app.bundled.map(b => `<li><span>${esc(b.name)}</span><span class="n">built in, ${plural(b.items.length, 'item')}</span><span></span></li>`).join('')}
      ${store.packs.map(b => `<li><span>${esc(b.name)}</span><span class="n">${plural(b.items.length, 'item')}</span><button type="button" class="link" data-a="remove-pack" data-name="${esc(b.name)}">remove</button></li>`).join('')}</ol>
    <div class="acts"><button type="button" class="act-w" data-a="load-pack">Load content pack</button></div>
    <h2 class="h2">Start over</h2><p>Deletes every attempt stored in this browser. Save your progress first if you might want it back.</p><div class="acts"><button type="button" class="act-w" data-a="reset">Delete stored progress</button></div></div>`;
  read.innerHTML = `<h2>Stored here</h2><dl><dt>attempts</dt><dd>${p.attempts.length}</dd><dt>not in a file</dt><dd>${store.unsaved()}</dd><dt>last saved</dt><dd>${p.savedAt ? esc(new Date(p.savedAt).toLocaleString('en-GB')) : 'never'}</dd>
    <dt>storage</dt><dd>${store.persistent ? 'working' : 'blocked: lasts until this tab closes'}</dd><dt>packs</dt><dd>${app.bundled.length + store.packs.length}</dd></dl>`;
  dock.innerHTML = `<div class="ticket"><p class="sent">${store.unsaved() > 0 ? `${plural(store.unsaved(), 'attempt')} not yet in a file.` : 'Everything is saved to a file.'}</p><button type="button" class="start ink" data-a="save">Save progress</button></div>`;
}

const picker = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json', hidden: true });
document.body.append(picker);
function pickFile(onFile) {
  picker.value = '';
  picker.onchange = async () => { const f = picker.files[0]; if (!f) return; try { await onFile(f, await readFile(f)); } catch (err) { toast(err.message); } };
  picker.click();
}
export const logActions = {
  // refilter the log section in place, so the page keeps its scroll position
  'l-f': el => { ui.logFilter = ui.logFilter === el.dataset.e ? null : el.dataset.e; const s = document.getElementById('log'); if (s) s.outerHTML = logHTML().body; },
  'errors-csv': () => {
    const csv = errorsCSV(store.progress.attempts, nameOf);
    download(`errors-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv');
    toast(`Saved ${plural(csv.trim().split('\n').length - 1, 'error row')}.`);
  },
  save: () => { store.exportProgress(); toast(`Saved ${plural(store.progress.attempts.length, 'attempt')} to a file.`); hooks.route(); },
  'load-progress': () => pickFile((f, obj) => { const n = store.importProgress(obj); toast(`Loaded ${f.name}: ${plural(n, 'new attempt')} merged.`); hooks.route(); }),
  'load-pack': () => pickFile(async (f, obj) => { store.addPack(obj); await loadContent(); toast(`Loaded ${obj.name || f.name}.`); hooks.route(); }),
  'remove-pack': async el => { store.removePack(el.dataset.name); await loadContent(); toast(`Removed ${el.dataset.name}.`); hooks.route(); },
  reset: () => {
    if (!confirm(`Delete all ${store.progress.attempts.length} stored attempts from this browser?`)) return;
    store.clearProgress(); resetSession(); toast('Stored progress deleted.'); hooks.route();
  },
};
