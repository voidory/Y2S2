// Learn: step through a mechanism, then predict its steps yourself, more of them each time (backward fading).
// A run starts as a worked example (every arrow and its reason shown). Each run after that hides the arrows of the
// last k steps: you draw them on paper, show them one by one, read why, and mark yourself. A run where every hidden
// step was right hides one more step next time; a run under half right hides one fewer. Runs with hidden steps are
// logged as guided attempts (kind "learn", ref = the mechanism), so the scheduler and the log see them.

import { store } from './store.js';
import { KC, app, chunkOf, dock, esc, nav, plural, read, stage, ui, uid } from './core.js';

// Every mechanism with the chunk it belongs to, in chunk order (CM2031 index order), and its drill if it has one.
export function mechList() {
  const out = [], seen = new Set();
  for (const mod of app.content.modules) for (const ch of mod.chunks) {
    const key = `${mod.code}/${ch.id}`;
    const Ms = [...app.content.lexicon.filter(e => e.chunk === key).flatMap(e => e.mech || []), ...(ch.mechs || [])];
    for (const M of Ms) {
      if (seen.has(M.id)) continue;
      seen.add(M.id);
      out.push({ M, key, chunk: ch, drill: app.allItems.find(i => i.id === `mx-${M.id}`) });
    }
  }
  return out;
}
const runsOf = id => store.progress.attempts.filter(a => a.kind === 'learn' && a.ref === id).sort((a, b) => a.t - b.t);
const watchedSet = () => new Set(store.prefs.learnWatched || []);
// How many trailing steps the next run hides.
export function fadeOf(id, n) {
  const runs = runsOf(id), last = runs[runs.length - 1];
  if (!last) return watchedSet().has(id) ? 1 : 0;
  const k = last.fade || 1;
  return Math.max(1, Math.min(n, last.score >= 1 ? k + 1 : last.score < 0.5 ? k - 1 : k));
}
function statusOf(id, n) {
  const runs = runsOf(id), last = runs[runs.length - 1];
  if (!last) return watchedSet().has(id) ? 'watched' : 'not started';
  if ((last.fade || 1) >= n && last.score >= 1) return `all ${plural(n, 'step')} predicted`;
  return `predicting ${last.fade || 1} of ${n}, last run ${Math.round(last.score * 100)}%`;
}
const done = (id, n) => { const r = runsOf(id), l = r[r.length - 1]; return !!l && (l.fade || 1) >= n && l.score >= 1; };

// L: the walkthrough in progress (null on the index).
let L = null;
const MARK = { had: 1, part: 0.5, miss: 0 };
const MARK_WORD = { had: 'had it', part: 'partly', miss: 'missed it' };

export function renderLearn(id) {
  if (!id) { L = null; renderIndex(); return; }
  if (!L || L.M.id !== id) {
    const row = mechList().find(r => r.M.id === id);
    if (!row) { stage.innerHTML = `<div class="pg"><h1>Mechanism not found</h1><p class="lede">There is no mechanism called ${esc(id)} in the loaded content. <a href="#/learn">All mechanisms</a></p></div>`; read.innerHTML = ''; dock.innerHTML = ''; return; }
    L = newRun(row, fadeOf(id, row.M.steps.length));
  }
  paint();
}
function newRun(row, k) {
  return { ...row, n: row.M.steps.length, k, i: 0, shown: 0, why: false, hint: false, marks: [], start: Date.now(), end: false };
}
const hidden = i => i >= L.n - L.k;        // this step's arrows are for you to predict
const arrowsOf = i => (L.M.steps[i].svg.match(/<g class="ar">/g) || []).length;

function renderIndex() {
  const rows = mechList();
  if (!rows.length) { stage.innerHTML = '<div class="pg"><h1>Learn</h1><p class="lede">No mechanisms in the loaded content.</p></div>'; read.innerHTML = ''; dock.innerHTML = ''; return; }
  const byChunk = [];
  for (const r of rows) { const g = byChunk[byChunk.length - 1]; if (g && g.key === r.key) g.rows.push(r); else byChunk.push({ key: r.key, chunk: r.chunk, rows: [r] }); }
  stage.innerHTML = `<div class="pg wide"><h1>Learn</h1>
    <p class="lede">Every curved-arrow mechanism in the app, step by step. The first time through, you watch. After that, you draw the arrows of the last steps yourself before they are shown, and each good run hides one more step.</p>
    ${byChunk.map(g => `<h2 class="h2"><a href="#/chunk/${esc(g.key)}">${esc(g.chunk.id)}</a> ${esc(g.chunk.name)}</h2><ol class="lrn-l">${g.rows.map(r => {
      const n = r.M.steps.length, ok = done(r.M.id, n);
      return `<li><a href="#/learn/${esc(r.M.id)}"><span class="lrn-t">${r.M.title}</span><span class="lrn-n">${plural(n, 'step')}</span><span class="lrn-s${ok ? ' ok' : ''}">${esc(statusOf(r.M.id, n))}</span></a></li>`;
    }).join('')}</ol>`).join('')}</div>`;
  read.innerHTML = `<h2>How this works</h2>
    <p>Watch first: every arrow is shown with the reason for it. Then predict: the arrows of the last step are hidden, you draw them on paper, show them one at a time, read why, and say whether you had it.</p>
    <p>A run where you had every hidden step hides one more step next time; a run under half right hides one fewer. When you can draw them all, the drill (start and end drawn, nothing else) is the test.</p>
    <p class="sm">Why this order: for a beginner, studying worked examples beats solving from cold, and taking the steps away one at a time from the end works well (worked-example and fading research, Sweller; Renkl and Atkinson). Once you can do it, the worked version stops helping, so it fades out on its own.</p>
    <p class="sm">Runs with hidden steps are logged as guided attempts on the mechanism's chunk. Watching is not logged.</p>`;
  document.body.dataset.read = '';
  const next = rows.find(r => runsOf(r.M.id).length && !done(r.M.id, r.M.steps.length)) || rows.find(r => !done(r.M.id, r.M.steps.length));
  dock.innerHTML = next ? `<div class="ticket"><p class="sent">Next: ${next.M.title}.</p><a class="start" href="#/learn/${esc(next.M.id)}"><span class="tri"></span>Start</a></div>`
    : '<div class="ticket"><p class="sent">Every mechanism predicted in full. The drills are the test now.</p><a class="start" href="#/practise">Practice</a></div>';
}

// A step drawn large: the SVG scaled up, with its arrow groups shown or hidden.
function bigSvg(svg) {
  return svg.replace(/<svg class="mol"([^>]*?) width="([\d.]+)" height="([\d.]+)"/, (m, pre, w, h) => `<svg class="mol"${pre} style="width:${(w * 1.55).toFixed(0)}px" data-h="${h}"`);
}
function thumbs() {
  return `<ol class="lrn-strip" aria-label="Steps">${L.M.steps.map((s, j) => {
    const past = j < L.i || L.end, cur = j === L.i && !L.end;
    const m = L.marks[j];
    return `<li class="${cur ? 'cur' : past ? 'past' : 'fut'}"><button type="button" data-a="lw-go" data-i="${j}"${past || cur ? '' : ' disabled'} aria-label="Step ${j + 1}">${past || cur ? s.svg : '<span class="q">?</span>'}<b>${j + 1}</b>${m ? `<i class="mk ${m}">${MARK_WORD[m]}</i>` : hidden(j) ? '<i class="mk">yours</i>' : ''}</button></li>`;
  }).join('')}<li class="${L.end ? 'cur' : 'fut'}"><span class="endt">${L.end ? L.M.endSvg.join('') : '<span class="q">end</span>'}</span></li></ol>`;
}

function paint() {
  const { M, n, k } = L;
  const head = `<div class="lrn-head"><a class="code" href="#/chunk/${esc(L.key)}">${esc(L.chunk.id)}</a><h1>${M.title}</h1>
    <p class="fa">${plural(n, 'step')} · ${k ? `you predict ${k === n ? 'every step' : `the last ${plural(k, 'step')}`}` : 'watch: every arrow shown'} · <a href="#/learn">all mechanisms</a></p></div>`;
  if (L.end) return paintEnd(head);
  const st = M.steps[L.i], hid = hidden(L.i), A = arrowsOf(L.i);
  const all = !hid || L.shown >= A;
  const why = !hid || L.why;
  const lab = st.label ? `<i class="mech-lab">${st.label}</i> ` : '';
  const prompt = hid && !all ? `<p class="lrn-do">Draw ${A > 1 ? `the ${A} arrows` : 'the arrow'} on paper: which electron pair moves, and where to? Then say why, out loud or in a line. ${L.shown ? `${L.shown} of ${A} shown.` : ''}</p>${st.label && !L.hint ? '<p><button type="button" class="link" data-a="lw-hint">hint: name the step</button></p>' : L.hint ? `<p class="sm">The step: ${lab}</p>` : ''}`
    : hid && !why ? '<p class="lrn-do">Before reading the reason: say why this step happens here, in your own words.</p>' : '';
  stage.innerHTML = `<div class="pg wide lrn">${head}${thumbs()}
    <figure class="lrn-fig"><b class="lrn-k">${L.i + 1}</b>${bigSvg(st.svg)}</figure>
    ${prompt}${why ? `<p class="lrn-why">${all ? lab : ''}${st.say}</p>` : ''}
    ${hid && all && why && !L.marks[L.i] ? `<p class="lrn-mark" role="group" aria-label="How did your arrows compare?">Your arrows: <button type="button" data-a="lw-mark" data-m="had">had it ${KC('1')}</button><button type="button" data-a="lw-mark" data-m="part">partly ${KC('2')}</button><button type="button" data-a="lw-mark" data-m="miss">missed it ${KC('3')}</button></p>` : ''}</div>`;
  // Arrows: shown up to L.shown on a hidden step, all on a worked one.
  stage.querySelectorAll('.lrn-fig .ar').forEach((g, j) => g.classList.toggle('off', hid && j >= L.shown));
  stage.querySelectorAll('.lrn-strip li.cur .ar').forEach((g, j) => g.classList.toggle('off', hid && (j >= L.shown)));
  read.innerHTML = `<h2>Source</h2><p class="sm">${M.basis}</p>${M.note ? `<p class="sm">${M.note}</p>` : ''}
    <p class="hd2">Keys</p><p class="sm">${KC('Space')} next · ${KC('←')} ${KC('→')} steps · ${KC('1')} ${KC('2')} ${KC('3')} mark a hidden step</p>
    <p class="hd2">Fade</p><p class="sm">Change how many steps you predict this run: <button type="button" class="link" data-a="lw-fade" data-d="-1"${k <= 0 ? ' disabled' : ''}>fewer</button> · <button type="button" class="link" data-a="lw-fade" data-d="1"${k >= n ? ' disabled' : ''}>more</button>. It restarts the run.</p>`;
  document.body.dataset.read = '';
  const act = hid && !all ? [`Show ${A > 1 ? `arrow ${L.shown + 1} of ${A}` : 'the arrow'}`, 'lw-arrow']
    : hid && !why ? ['Show why', 'lw-why']
      : hid && !L.marks[L.i] ? null
        : [L.i + 1 < n ? 'Next step' : 'The end', 'lw-next'];
  dock.innerHTML = `<div class="ticket"><p class="sent">${hid ? (all ? (why ? (L.marks[L.i] ? 'Marked.' : 'Did your arrows match?') : 'Say why first.') : 'Your turn: draw it, then show.') : 'Watch this step and its reason.'}</p>
    ${L.i > 0 ? '<button type="button" class="quiet" data-a="lw-back">back</button>' : ''}${act ? `<button type="button" class="start" data-a="${act[1]}">${act[0]} ${KC('Space')}</button>` : ''}</div>`;
}

function paintEnd(head) {
  const { M, k } = L;
  const marked = L.marks.filter(Boolean);
  const sc = marked.length ? marked.reduce((s, m) => s + MARK[m], 0) / marked.length : null;
  const nextK = sc == null ? Math.min(L.n, 1) : Math.max(1, Math.min(L.n, sc >= 1 ? k + 1 : sc < 0.5 ? k - 1 : k));
  stage.innerHTML = `<div class="pg wide lrn">${head}${thumbs()}
    <figure class="lrn-fig lrn-endf"><span class="mech-mols">${M.endSvg.join('<span class="plus">+</span>')}</span></figure>
    ${M.endSay ? `<p class="lrn-why">${M.endSay}</p>` : ''}
    <p class="lrn-sum">${sc == null ? 'Watched. Next time the last step is yours to predict.'
      : `You predicted ${plural(marked.length, 'step')}: ${Math.round(sc * 100)}%. ${nextK > k ? `Next run hides ${plural(nextK, 'step')}.` : nextK < k ? `Next run hides ${plural(nextK, 'step')}, one fewer.` : `Next run hides the same ${plural(nextK, 'step')}.`}`}
      ${sc != null && k >= L.n && sc >= 1 ? ' You drew every arrow: try the drill, with only the start and end drawn.' : ''}</p></div>`;
  read.innerHTML = `<h2>Source</h2><p class="sm">${M.basis}</p>`;
  dock.innerHTML = `<div class="ticket"><p class="sent">${sc == null ? 'That was the worked version.' : 'Logged as a guided attempt.'}</p><a class="quiet" href="#/learn">all mechanisms</a>
    ${L.drill ? `<button type="button" class="quiet" data-a="practise-item" data-key="${esc(L.key)}" data-item="${esc(L.drill.id)}">drill it</button>` : ''}<button type="button" class="start" data-a="lw-again">Again ${KC('Space')}</button></div>`;
}

function finish() {
  L.end = true;
  const marked = L.marks.filter(Boolean);
  if (L.k > 0 && marked.length) {
    const sc = marked.reduce((s, m) => s + MARK[m], 0) / marked.length;
    store.addAttempt({ id: uid(), t: Date.now(), kind: 'learn', src: 'learn', ref: L.M.id, chunk: L.key, item: L.drill?.id || null, stage: 1,
      score: Math.round(sc * 1000) / 1000, marks: marked.length, fade: L.k, steps: L.marks.map(m => m || null), secs: Math.round((Date.now() - L.start) / 1000), err: null });
    nav();
  } else if (L.k === 0) {
    store.setPref('learnWatched', [...watchedSet().add(L.M.id)]);
  }
  paint();
}

const primary = () => stage.querySelector('.lrn') && dock.querySelector('.start');
export const learnActions = {
  'lw-arrow': () => { L.shown++; paint(); },
  'lw-why': () => { L.why = true; paint(); },
  'lw-hint': () => { L.hint = true; paint(); },
  'lw-mark': el => { L.marks[L.i] = el.dataset.m; paint(); },
  'lw-next': () => { if (L.i + 1 < L.n) { L.i++; L.shown = 0; L.why = false; L.hint = false; paint(); } else finish(); },
  'lw-back': () => { if (L.i > 0) { L.i--; L.shown = arrowsOf(L.i); L.why = true; paint(); } },
  'lw-go': el => { const j = +el.dataset.i; if (j <= L.i || L.end) { L.end = false; L.i = j; L.shown = arrowsOf(j); L.why = true; paint(); } },
  'lw-again': () => { L = newRun(L, fadeOf(L.M.id, L.n)); paint(); },
  'lw-fade': el => { L = newRun(L, Math.max(0, Math.min(L.n, L.k + +el.dataset.d))); paint(); },
};
export function learnKey(e, typing) {
  if (typing || !L) return false;
  const hid = !L.end && hidden(L.i);
  if (e.key === ' ' || e.key === 'Enter') { const b = primary(); if (b) { e.preventDefault(); b.click(); } return true; }
  // In a walkthrough 1–3 are the marks (never page keys), even when there is nothing to mark.
  if (['1', '2', '3'].includes(e.key)) { if (hid && stage.querySelector('.lrn-mark')) learnActions['lw-mark']({ dataset: { m: ['had', 'part', 'miss'][+e.key - 1] } }); return true; }
  if (e.key === 'ArrowLeft') { learnActions['lw-back'](); return true; }
  if (e.key === 'ArrowRight') { const b = dock.querySelector('[data-a="lw-next"]'); if (b) b.click(); return true; }
  return false;
}
// The index has no walkthrough, so its keys fall through to the global ones.
export const inWalk = () => !!L && ui.page === 'learn' && /^#\/learn\/./.test(location.hash);
