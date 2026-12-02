import { STAGES, STAGE_LABEL, ERRORS, ERROR_HINT, PARAMS, rank, pickNext, replay, view, targetSecs } from './model.js';
import { generate, fill, markNumeric, fmtNum } from './gen.js';
import { store, mergePacks, readFile } from './store.js';

const BUNDLED = ['content/cm2041.json'];
const $view = document.getElementById('view');
let bundled = [];
let content = { modules: [], items: [] };

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const chunkOf = key => {
  const [code, id] = key.split('/');
  const mod = content.modules.find(m => m.code === code);
  return { mod, chunk: mod?.chunks.find(c => c.id === id) };
};

async function loadContent() {
  bundled = [];
  for (const url of BUNDLED) {
    try { const r = await fetch(url); if (r.ok) bundled.push({ ...(await r.json()), bundled: true }); } catch { /* offline file:// use */ }
  }
  content = mergePacks([...bundled, ...store.packs]);
}

/* ---------------- Frame artwork: one "subject" per chunk kind ---------------- */
function hash(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
function subject(kind, key) {
  const h = hash(key), j = (h % 17) - 8, k = ((h >> 5) % 11) - 5;
  const bg = `<defs><radialGradient id="g${h}" cx="${40 + (h % 30)}%" cy="35%" r="80%"><stop offset="0" stop-color="var(--subject-a)"/><stop offset="1" stop-color="var(--subject-b)"/></radialGradient></defs><rect width="160" height="106" fill="url(#g${h})"/>`;
  const s = 'fill="none" stroke="#f1f0e8" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
  const art = {
    computation: `<path ${s} d="M28 14 V88 H140"/><path ${s} d="M38 24 C52 66 80 78 132 80"/><path ${s} stroke-opacity=".55" d="M44 18 C56 54 76 70 128 ${72 + k}"/>`,
    data: `<path ${s} d="M24 86 H140 M24 86 V14"/><path ${s} stroke-opacity=".7" d="M30 ${80 + k} L136 ${24 + j}"/>` +
      [0, 1, 2, 3, 4, 5].map(i => `<circle cx="${38 + i * 18}" cy="${74 - i * 9 + ((h >> i) % 7) - 3}" r="3.2" fill="#f1f0e8"/>`).join(''),
    derivation: `<circle ${s} cx="30" cy="54" r="11"/><circle ${s} cx="${82 + j / 2}" cy="54" r="7"/><circle ${s} cx="132" cy="54" r="11"/><path ${s} d="M45 50 H70 M70 58 H45 M92 54 H116 M110 49 l6 5 -6 5"/><path ${s} d="M64 45 l6 5"/><path ${s} d="M51 63 l-6 -5"/>`,
    explanation: `<g transform="translate(${70 + j} ${54 + k}) rotate(${h % 60})"><path ${s} d="M0 -26 L22.5 -13 V13 L0 26 L-22.5 13 V-13 Z"/><path ${s} d="M4 -17 L16 -10 M16 9 L4 17 M-16 9 V-9"/><path ${s} d="M22.5 13 L45 26 L67 13 L90 26"/></g>`,
    transfer: `<path ${s} d="M40 24 C54 30 70 32 112 30 C118 52 122 64 124 82 C96 80 72 80 44 78 C42 60 42 40 40 24 Z"/><path ${s} stroke-opacity=".5" d="M112 30 l-7 -4 M112 30 l-5 6"/>`,
    recall: `<path ${s} d="M18 80 H142"/><path ${s} d="M52 80 C52 40 108 40 108 80"/><path ${s} stroke-opacity=".5" d="M64 58 C68 52 74 50 80 49"/>`,
  }[kind] || '';
  return `<svg viewBox="0 0 160 106" aria-hidden="true" preserveAspectRatio="xMidYMid slice">${bg}${art}</svg>`;
}

const CIRCLE = 'M14 22 C40 4 140 2 182 16 C214 28 210 92 180 112 C140 132 40 134 16 112 C-4 94 -2 40 26 14 C40 6 52 4 60 4';
const CROSS = 'M150 24 L196 70 M196 22 L152 72';

/* ---------------- Contact sheet ---------------- */
const AREAS = { T: 'Thermodynamics', K: 'Kinetics', S: 'Interactions and surfaces' };
let firstSheetPaint = true;

function renderSheet() {
  if (!content.modules.length) {
    $view.innerHTML = `<div class="empty"><h1 class="page">No content loaded</h1><p class="lead">Load a content pack on the Files page to fill the contact sheet.</p><a class="btn" href="#/files">Open Files</a></div>`;
    return;
  }
  const code = content.modules.some(m => m.code === store.prefs.module) ? store.prefs.module : content.modules[0].code;
  const mod = content.modules.find(m => m.code === code);
  const now = Date.now();
  const { list } = rank(content, store.progress.attempts, now, code);
  const pn = pickNext(content, store.progress.attempts, { now, moduleCode: code, avoid: session.lastChunk });
  const next = pn && list.find(r => r.key === pn.key);
  const byKey = Object.fromEntries(list.map(r => [r.key, r]));
  const groups = {};
  for (const c of mod.chunks) (groups[c.id[0]] ??= []).push(c);

  const why = r => {
    if (!r) return '';
    if (!r.v.seen) return `Never tried, worth ${r.chunk.marks} marks across the audited papers.`;
    if (r.v.repeat) return `Same error class twice in a row (${r.v.lastErr}).`;
    if (r.v.m < PARAMS.target) return `Estimated ${Math.round(r.v.m * 100)}% against a ${Math.round(PARAMS.target * 100)}% target.`;
    return `Due for review: last tried ${Math.round(r.v.elapsed)} days ago.`;
  };

  const frame = (c, i) => {
    const r = byKey[`${code}/${c.id}`];
    const v = r.v;
    const m = v.seen ? v.m : 0.06;
    const isNext = next && r.key === next.key;
    const annot = (isNext ? `<path d="${CIRCLE}"/>` : '') + (v.repeat ? `<path d="${CROSS}"/>` : '');
    const status = !r.hasItems ? 'No items yet' : v.seen ? `${STAGE_LABEL[v.stage]} stage, ${Math.round(v.m * 100)}% mastery` : 'Not yet tried';
    return `<div class="cell">
      <button class="frame${r.hasItems ? '' : ' blank'}" data-chunk="${esc(r.key)}" ${r.hasItems ? '' : 'disabled'} aria-label="${esc(c.name)}: ${esc(status)}${isNext ? ', next up' : ''}">
        <span class="edge top"><span>${esc(c.id)}</span><span>${c.marks} marks</span></span>
        <span class="shot" style="--bright:${(0.16 + 0.95 * m).toFixed(3)};--contrast:${(0.5 + 0.6 * m).toFixed(3)};--blur:${((1 - v.conf) * 2.4).toFixed(2)}px">${subject(c.kind, r.key)}</span>
        <span class="edge bottom"><span>▸ ${i + 1}</span><span>${v.seen ? `${v.n} tries` : ''}</span></span>
        ${annot ? `<svg class="mark${isNext && firstSheetPaint ? ' draw' : ''}" viewBox="0 0 200 130" preserveAspectRatio="none" aria-hidden="true">${annot}</svg>` : ''}
      </button>
      <div class="caption"><b>${esc(c.name)}</b><span class="muted">${esc(status)}</span></div>
    </div>`;
  };

  let n = 0;
  $view.innerHTML = `
    <section class="sheet-head">
      <div>
        <h1 class="module-code">${esc(mod.code)}</h1>
        <p class="module-name">${esc(mod.name || '')}</p>
        ${content.modules.length > 1 ? `<div class="module-switch" role="group" aria-label="Module">${content.modules.map(m => `<button data-module="${esc(m.code)}" aria-pressed="${m.code === code}">${esc(m.code)}</button>`).join('')}</div>` : ''}
      </div>
      <div class="next-up">
        ${next ? `<p class="label">Next up</p><p class="name">${esc(next.chunk.name)}</p><p class="why">${esc(why(next))}</p>
        <a class="btn" href="#/practice">Practise next</a>` : `<p class="name">Nothing to practise yet</p><p class="why">No chunk in this module has items.</p>`}
      </div>
    </section>
    <p class="legend">Each frame is a chunk. Brighter frames are stronger; sharper frames rest on more attempts. Dark frames haven't been tried, and empty ones have no items yet. The red circle marks what the scheduler picks next, and a red cross marks a chunk with the same error twice in a row. Select a frame to practise that chunk.</p>
    ${Object.entries(groups).map(([a, cs]) => `<section class="strip"><h2>${esc(AREAS[a] || a)}<span>${cs.reduce((t, c) => t + (c.marks || 0), 0)} marks</span></h2>
      <div class="frames">${cs.map(c => frame(c, n++)).join('')}</div></section>`).join('')}`;
  firstSheetPaint = false;

  $view.querySelectorAll('[data-module]').forEach(b => b.onclick = () => { store.setPref('module', b.dataset.module); renderSheet(); });
  $view.querySelectorAll('.frame[data-chunk]').forEach(b => b.onclick = () => { session.forceChunk = b.dataset.chunk; location.hash = '#/practice'; });
}

/* ---------------- Practice ---------------- */
const session = { cur: null, forceChunk: null, lastChunk: null, timer: null };

function newRound() {
  const code = store.prefs.module;
  let pick;
  if (session.forceChunk) {
    const { list, state } = rank(content, store.progress.attempts, Date.now());
    const r = list.find(x => x.key === session.forceChunk);
    const items = content.items.filter(i => i.chunk === session.forceChunk);
    const seen = state[session.forceChunk]?.lastItem || {};
    items.sort((x, y) => (seen[x.id] ?? 0) - (seen[y.id] ?? 0));
    pick = r && items.length ? { ...r, item: items[0], stage: r.v.stage } : null;
    session.forceChunk = null;
  } else {
    pick = pickNext(content, store.progress.attempts, { moduleCode: code, avoid: session.lastChunk });
  }
  if (!pick) { session.cur = null; return; }
  const it = pick.item;
  const seed = (Math.random() * 2 ** 32) >>> 0;
  const g = it.gen ? generate(it.gen, seed) : null;
  const wg = it.gen ? generate(it.gen, seed ^ 0x5bd1e995) : null; // worked example uses different numbers
  session.cur = {
    pick, it, seed, g, wg, stage: pick.stage, start: Date.now(), phase: 'ask',
    showModel: pick.stage === 0 && it.type === 'self', result: null, ticks: new Set(), err: null,
  };
}

function renderPractice() {
  if (!session.cur || session.cur.phase === 'done' || session.forceChunk) newRound();
  const c = session.cur;
  clearInterval(session.timer);
  if (!c) {
    $view.innerHTML = `<div class="empty"><h1 class="page">Nothing to practise</h1><p class="lead">No chunk has items yet. Load a content pack on the Files page.</p><a class="btn" href="#/files">Open Files</a></div>`;
    return;
  }
  const { it, pick, g, wg, stage } = c;
  const marks = it.marks;
  const target = targetSecs(marks);
  const T = tpl => (g ? fill(tpl, g.values, g.params, it.sf) : tpl);
  const W = tpl => fill(tpl, wg.values, wg.params, it.sf);

  let side = '';
  if (stage === 0 && it.type === 'numeric') side = `<div class="sidecar"><h2>Worked example, other numbers</h2><p class="body">${W(it.prompt)}</p><p class="body">${W(it.worked)}</p></div>`;
  else if (stage === 1 && it.hint) side = `<div class="sidecar"><h2>Hint</h2><p class="body">${T(it.hint)}</p></div>`;
  else if (stage >= 2) side = `<div class="sidecar"><h2>${stage === 3 ? 'Timed' : 'Independent'}</h2><p class="body note">No hint at this stage. ${stage === 3 ? `Aim for ${Math.round(target / 60 * 10) / 10} min, the CA pace for ${marks} marks.` : 'Work it on paper first if it helps.'}</p></div>`;

  let body = '';
  if (c.phase === 'ask') {
    if (it.type === 'numeric') {
      body = `<form class="answer-row" id="ans"><label for="v">Answer</label><input id="v" inputmode="decimal" autocomplete="off" required><span class="unit">${T(it.unit || '')}</span>
        <button class="btn" type="submit">Check</button></form>
        <p class="note">${it.sf ? `Give ${it.sf} significant figures: a wrong number costs 1 mark, as in CM2041 marking.` : 'Whole number.'} E-notation works: 1.23e-4.</p>`;
    } else if (c.showModel) {
      body = `<div class="sidecar"><h2>Model answer: study it, then hide it and write your own</h2><p class="body">${it.answer}</p></div>
        <p class="actions" style="margin-top:16px"><button class="btn" id="hide">Hide and answer</button></p>`;
    } else {
      body = `<p class="note">Write or draw your answer on paper, then reveal the model answer and mark yourself point by point.</p>
        <p class="actions"><button class="btn" id="reveal">Show model answer</button></p>`;
    }
  } else if (c.phase === 'mark') {
    const secs = Math.round((c.end - c.start) / 1000);
    const slow = secs > target;
    let res = '';
    if (it.type === 'numeric') {
      res = `<div class="result${c.result.ok ? '' : ' wrong'}"><p><b>${c.result.ok ? (c.result.score === 1 ? 'Correct' : 'Value right') : 'Not right'}</b>, ${Math.round(c.result.score * marks * 10) / 10} of ${marks} marks.</p><p>${esc(c.result.note)}</p><p>${T(it.worked)}</p></div>`;
    } else {
      res = `<div class="sidecar"><h2>Model answer</h2><p class="body">${it.answer}</p></div>
        <fieldset class="checks" style="margin-top:16px"><legend>Tick each point your answer made</legend>
        ${(it.rubric || ['Matches the model answer']).map((r, i) => `<label><input type="checkbox" data-tick="${i}" ${c.ticks.has(i) ? 'checked' : ''}> <span>${r}</span></label>`).join('')}</fieldset>`;
    }
    const full = currentScore(c) >= 1;
    if (!full && !c.err) c.err = null;
    if (full && slow && stage === 3 && !c.err) c.err = 'time';
    body = `${res}
      <p class="note">Time ${fmtTime(secs)} against a CA pace of ${fmtTime(target)}.</p>
      <fieldset id="errset" ${full && !(slow && stage === 3) ? 'hidden' : ''}><legend>${full ? 'Too slow?' : 'What went wrong?'}</legend><div class="chips">
        ${ERRORS.map(e => `<label><input type="radio" name="err" value="${e}" ${c.err === e ? 'checked' : ''}><span>${e[0].toUpperCase() + e.slice(1)}<small>${ERROR_HINT[e]}</small></span></label>`).join('')}
      </div></fieldset>
      <p class="actions"><button class="btn" id="log">Log and next</button><button class="btn quiet" id="logstop">Log and stop</button></p>
      <p class="note" id="lognote"></p>`;
  }

  const srcLabel = it.author === 'claude' ? 'Claude-written' : esc(it.source || '');
  $view.innerHTML = `<div class="loupe">
    <div>
      <div class="loupe-head"><h1>${esc(pick.chunk.name)}</h1>
        <dl class="exif">
          <div><dt>Chunk</dt><dd>${esc(pick.key)}</dd></div>
          <div><dt>Stage</dt><dd>${STAGE_LABEL[stage]}</dd></div>
          <div><dt>Marks</dt><dd>${marks}</dd></div>
          <div><dt>Source</dt><dd>${srcLabel}</dd></div>
          <div><dt>Time</dt><dd class="timer" id="timer">0:00</dd></div>
        </dl></div>
      <div class="print"><p>${T(it.prompt)}</p></div>
      ${body}
    </div>
    <aside>${side}</aside>
  </div>`;

  // Wiring
  const tEl = document.getElementById('timer');
  const tick = () => {
    const s = Math.round(((c.end || Date.now()) - c.start) / 1000);
    tEl.textContent = fmtTime(s);
    tEl.classList.toggle('over', s > target);
  };
  tick();
  if (c.phase === 'ask' && !c.showModel) session.timer = setInterval(tick, 1000);

  const form = document.getElementById('ans');
  if (form) {
    const inp = document.getElementById('v'); inp.focus();
    form.onsubmit = e => {
      e.preventDefault();
      c.end = Date.now();
      c.answer = inp.value;
      c.result = markNumeric(inp.value, g.values.ans, { marks, sf: it.sf });
      if (!c.result.ok) c.err = null;
      c.phase = 'mark'; renderPractice();
    };
  }
  const hide = document.getElementById('hide');
  if (hide) hide.onclick = () => { c.showModel = false; c.start = Date.now(); renderPractice(); };
  const reveal = document.getElementById('reveal');
  if (reveal) reveal.onclick = () => { c.end = Date.now(); c.phase = 'mark'; renderPractice(); };
  $view.querySelectorAll('[data-tick]').forEach(cb => cb.onchange = () => {
    cb.checked ? c.ticks.add(+cb.dataset.tick) : c.ticks.delete(+cb.dataset.tick);
    const full = currentScore(c) >= 1;
    document.getElementById('errset').hidden = full;
    if (full) c.err = null;
    document.querySelector('#errset legend').textContent = 'What went wrong?';
  });
  $view.querySelectorAll('input[name="err"]').forEach(r => r.onchange = () => { c.err = r.value; });
  const log = stop => {
    const score = currentScore(c);
    const needErr = !document.getElementById('errset').hidden && score < 1;
    if (needErr && !c.err) { document.getElementById('lognote').textContent = 'Pick what went wrong first: the scheduler uses it to spot repeat errors.'; return; }
    store.addAttempt({
      id: uid(), t: Date.now(), chunk: pick.key, item: it.id, stage, score: Math.round(score * 1000) / 1000,
      marks, secs: Math.round((c.end - c.start) / 1000), err: c.err || null, seed: it.gen ? c.seed : undefined,
      answer: it.type === 'numeric' ? c.answer : undefined, ticks: it.type === 'self' ? [...c.ticks] : undefined,
    });
    session.lastChunk = pick.key;
    c.phase = 'done';
    updateUnsaved();
    if (stop) location.hash = '#/sheet'; else renderPractice();
  };
  const lb = document.getElementById('log'); if (lb) lb.onclick = () => log(false);
  const ls = document.getElementById('logstop'); if (ls) ls.onclick = () => log(true);
}

function currentScore(c) {
  if (c.it.type === 'numeric') return c.result ? c.result.score : 0;
  const n = (c.it.rubric || [1]).length;
  return c.ticks.size / n;
}
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
function fmtTime(s) { return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }

/* ---------------- Log ---------------- */
function renderLog() {
  const at = [...store.progress.attempts].sort((a, b) => b.t - a.t);
  const st = replay(store.progress.attempts);
  const now = Date.now();
  const name = key => chunkOf(key).chunk?.name || key;
  const errCounts = ERRORS.map(e => [e, at.filter(a => a.err === e).length]);
  $view.innerHTML = `<h1 class="page">Log</h1>
    <p class="lead">${at.length ? `${at.length} attempts. Errors so far: ${errCounts.map(([e, n]) => `${e} ${n}`).join(', ')}.` : 'No attempts yet. Every attempt you log appears here, newest first.'}</p>
    ${at.length ? `<div class="table-wrap"><table>
      <thead><tr><th>When</th><th>Chunk</th><th>Stage</th><th>Score</th><th>Error</th><th>Time</th><th>Mastery now</th></tr></thead>
      <tbody>${at.slice(0, 300).map(a => {
        const v = view(st[a.chunk], now);
        return `<tr><td>${new Date(a.t).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' })}</td>
        <td>${esc(name(a.chunk))}</td><td>${STAGE_LABEL[a.stage] ?? ''}</td>
        <td class="num"><span class="bar"><i style="width:${a.score * 100}%"></i></span>${Math.round(a.score * a.marks * 10) / 10}/${a.marks}</td>
        <td>${a.err ? esc(a.err) : ''}</td><td class="num">${fmtTime(a.secs || 0)}</td><td class="num">${Math.round(v.m * 100)}%</td></tr>`;
      }).join('')}</tbody></table></div>` : `<a class="btn" href="#/practice">Start practising</a>`}`;
}

/* ---------------- Files ---------------- */
function renderFiles(msg = '', isErr = false) {
  const p = store.progress;
  const saved = p.savedAt ? new Date(p.savedAt).toLocaleString() : 'never';
  $view.innerHTML = `<h1 class="page">Files</h1>
    <p class="lead">Progress lives in this browser${store.persistent ? '' : ' (storage is blocked here, so it lasts only until the tab closes)'}. Download a progress file to keep a copy or to move to another device; loading one merges it with what is here.</p>
    <div class="files">
      <section><h2>Progress file</h2>
        <p>${plural(p.attempts.length, 'attempt')} stored. Last download: ${esc(saved)}. ${store.unsaved() > 0 ? `${plural(store.unsaved(), 'attempt')} not in a downloaded file yet.` : ''}</p>
        <p class="actions"><button class="btn" id="dl">Download progress</button>
        <label class="btn quiet" for="loadprog">Load progress file</label><input type="file" id="loadprog" accept=".json,application/json" hidden></p>
      </section>
      <section><h2>Content packs</h2>
        <p>A pack holds chunks and items. Packs you load stay in this browser only, so a private pack of past-paper items never has to be published with the site.</p>
        <ul>${bundled.map(b => `<li><span>${esc(b.name)}</span><span class="note">bundled, ${b.items.length} items</span></li>`).join('')}
        ${store.packs.map(b => `<li><span>${esc(b.name)}</span><span><span class="note">${b.items.length} items</span> <button class="btn quiet" data-rm="${esc(b.name)}">Remove</button></span></li>`).join('')}</ul>
        <p class="actions"><label class="btn quiet" for="loadpack">Load content pack</label><input type="file" id="loadpack" accept=".json,application/json" hidden></p>
      </section>
      <section><h2>Start over</h2>
        <p>Deletes every attempt stored in this browser. Download your progress first if you might want it back.</p>
        <p class="actions"><button class="btn quiet" id="reset">Delete stored progress</button></p>
      </section>
    </div>
    <p class="status${isErr ? ' err' : ''}" role="status">${esc(msg)}</p>`;

  document.getElementById('dl').onclick = () => { store.exportProgress(); updateUnsaved(); renderFiles('Progress downloaded.'); };
  document.getElementById('loadprog').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const n = store.importProgress(await readFile(f)); updateUnsaved(); renderFiles(`Loaded ${f.name}: ${n} new attempts merged.`); }
    catch (err) { renderFiles(err.message, true); }
  };
  document.getElementById('loadpack').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { store.addPack(await readFile(f)); await loadContent(); renderFiles(`Loaded pack from ${f.name}.`); }
    catch (err) { renderFiles(err.message, true); }
  };
  $view.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => { store.removePack(b.dataset.rm); await loadContent(); renderFiles(`Removed ${b.dataset.rm}.`); });
  document.getElementById('reset').onclick = () => {
    if (!confirm(`Delete all ${p.attempts.length} stored attempts from this browser?`)) return;
    store.clearProgress(); session.cur = null; updateUnsaved(); renderFiles('Stored progress deleted.');
  };
}

/* ---------------- Shell ---------------- */
function updateUnsaved() {
  const el = document.getElementById('unsaved');
  const n = store.unsaved();
  el.hidden = n <= 0;
  el.textContent = n === 1 ? '1 attempt not saved to a file' : `${n} attempts not saved to a file`;
}

function route() {
  const r = (location.hash.replace('#/', '') || 'sheet').split('/')[0];
  document.querySelectorAll('[data-route]').forEach(a => { if (a.dataset.route !== r) a.removeAttribute('aria-current'); else a.setAttribute('aria-current', 'page'); });
  clearInterval(session.timer);
  ({ sheet: renderSheet, practice: renderPractice, log: renderLog, files: renderFiles }[r] || renderSheet)();
  $view.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', route);
window.addEventListener('beforeunload', e => { if (!store.persistent && store.unsaved() > 0) { e.preventDefault(); e.returnValue = ''; } });
await loadContent();
updateUnsaved();
route();
