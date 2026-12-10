// The lecture outline (user, 8 Dec: "not a literal reel… a scrolling content thing… an efficient chunk structure that
// expands into subchunks"). The lecture map (content/maps.json) shown as three levels on the lecture page:
//   idea (a chunk: title + one-line gist, closed by default) → claim (a subchunk: figure, text, slides) → detail
//   (notes from the summary, why boxes, examples, open questions: one line until opened).
// Grounds for the shape (reports/lecture-outline_v1_2026-12-08.md): learner-paced segments beat continuous
// presentation (segmenting effect), a question before the content helps that content (prequestion effect, specific
// to what was asked, so only on the claims that had a prediction stop), decorative motion costs (coherence), so
// figures move only when asked, in step with that claim's part of the narration.
// Each node also carries the viewer's grasp (shaky/solid) and pokes for Claude, both prefs (so in the progress file).
import { store } from './store.js';
import { esc, hooks, mapItems, plural, rich } from './core.js';
import { cites } from './lecture.js';
import { frameHTML, figHTML, reelFor, zoom } from './reel.js';
import { startSession } from './session.js';
import { deriveActions, deriveHTML } from './derive.js';
import { plotHTML, plotInput } from './plots.js';

let O = null;  // { L, R, M, byId, kids, seen, fig: Promise<frame window>, audio, playing }

const pokes = () => store.prefs.mapPokes || {};
const confs = () => store.prefs.mapConf || {};
const opened = () => store.prefs.outlineOpen || {};
const picks = () => store.prefs.reelStops || {};
const POKES = [['why', 'why?'], ['example', 'an example'], ['split', 'split this'], ['merge', 'merge or move'], ['unclear', 'unclear'], ['wrong', 'looks wrong']];
const BASIS = { notes: 'lecture notes', claude: "Claude's words", user: 'your words', key: 'key', textbook: 'textbook' };
const KIND = { note: 'from the notes', why: 'why', example: 'example', question: 'open question', derive: 'derive it' };
// Sensemaking checks (CM2041): the strategy each one trains, as its row label.
const STRAT = { units: 'check the units', special: 'special case', limit: 'limiting case', covary: 'what if…', predict: 'predict first' };
const checks = () => store.prefs.eqChecks || {};
const T = s => rich(cites(s || ''));  // text with slide chips and maths
const noCites = s => (s || '').replace(/\s*\[\[[0-9,\s]+\]\]/g, '');
const key = id => `${O.L.id}/${id}`;
const kidsOf = id => O.kids[id] || [];
const under = id => [id, ...kidsOf(id).flatMap(n => under(n.id))];
const answeredIn = pid => O.M.nodes.find(n => (n.answers || []).includes(pid));
const openPokes = id => Object.entries(pokes()).filter(([pid, p]) => p.lecture === O.L.id && (!id || p.node === id) && !answeredIn(pid));
const isOpen = id => !!opened()[key(id)];
const setOpen = (id, on) => { const o = { ...opened() }; if (on) o[key(id)] = 1; else delete o[key(id)]; store.setPref('outlineOpen', o); };
const plain = t => (t || '').replace(/<[^>]+>/g, '');

// A lecture has an outline when it has a map (content/maps.json, attached to the lecture by build_app.py); a reel is
// optional (CM2031 Ito T5 has one, CM2041 Goto Ch. 2 does not).
export function outlineFor(L) {
  const R = reelFor(L.id) || null, M = (globalThis.__Y2S2_LECTURES__?.lectures || []).find(x => x.id === L.id)?.map || R?.map;
  return M ? { R, M } : null;
}
const practiceOf = ids => mapItems(O.L.module, ids.map(i => O.byId[i]).filter(Boolean));
// A claim's prequestion: the reel's prediction stop before the beat its figure starts in.
const stopOf = n => { const b = n.fig?.shots?.[0]?.[0]; return b == null || !O.R ? null : (O.R.stops || []).find(s => s.before === b) || null; };
const span = n => { const sh = n.fig?.shots || []; if (!sh.length || !O.R) return null; const xs = sh.map(([b, i]) => O.R.beats[b].shots[i]); return [Math.min(...xs.map(x => x.start)), Math.max(...xs.map(x => x.end))]; };

/* ------------------------------------ page ------------------------------------ */
// The stage's markup for the lecture page; the rail and dock stay lecture.js's.
export function outlineHTML(L) {
  const { R, M } = outlineFor(L);
  const byId = Object.fromEntries(M.nodes.map(n => [n.id, n])), kids = {};
  M.nodes.forEach(n => { if (n.parent) (kids[n.parent] = kids[n.parent] || []).push(n); });
  const S = store.prefs.mapSeen || {};
  O = { L, R, M, byId, kids, seen: S[L.id] || 0, fig: null, audio: null, playing: null };
  store.setPref('mapSeen', { ...S, [L.id]: M.version });
  const ideas = M.nodes.filter(n => n.kind === 'idea');
  const claims = M.nodes.filter(n => n.kind === 'claim').length, nd = M.nodes.filter(n => n.kind === 'derive').length, nc = M.nodes.filter(n => n.kind === 'check').length;
  const how = R ? 'each claim plays its own part of the narration' : [nd ? `${plural(nd, 'derivation')} to read worked and then write yourself` : '', nc ? `${plural(nc, 'quick check')} ${M.nodes.some(n => n.eq) ? 'on what the equations say' : 'to answer before reading on'}` : ''].filter(Boolean).join(', ');
  return `<div class="ol-top"><p class="sm">${plural(ideas.length, 'idea')}, ${plural(claims, 'claim')}. Open what you need; ${how}. Mark your grasp and poke anything: Claude reshapes the outline from your pokes (version ${M.version}).</p>
      <p class="ol-tools"><button type="button" class="link" data-a="ol-all" data-v="1">open all</button> · <button type="button" class="link" data-a="ol-all" data-v="0">close all</button></p>
      <div id="ol-pokes">${pokesHTML()}</div></div>
    <ol class="ol">${ideas.map((I, k) => ideaHTML(I, k)).join('')}</ol>`;
}
export function outlineAfter() {
  if (!O) return;
  O.M.nodes.filter(n => isOpen(n.id) || n.kind === 'claim' && isOpen(n.parent)).forEach(n => drawFigs(n.id));
  document.querySelectorAll('.ol-why').forEach(el => zoom(el));
  // a link to one node (the old reel's why links): open the way down to it and scroll there
  const go = hooks.outline.pending;
  if (go && O.byId[go]) { hooks.outline.pending = null; outlineActions['ol-go']({ dataset: { id: go } }); }
}
function pokesHTML() {
  const P = openPokes(), shaky = O.M.nodes.filter(n => confs()[key(n.id)] === 'shaky');
  if (!P.length && !shaky.length) return '';
  return `<details class="ol-pk"${P.length ? ' open' : ''}><summary>${P.length ? `${plural(P.length, 'open poke')} for Claude` : 'Your marks'}${shaky.length ? ` · ${shaky.length} shaky` : ''}</summary>
    ${P.length ? `<ul>${P.map(([, p]) => `<li><button type="button" class="link" data-a="ol-go" data-id="${esc(p.node)}">${O.byId[p.node]?.title || esc(p.node)}</button>: ${esc(POKES.find(k => k[0] === p.kind)?.[1] || p.kind)}${p.text ? ` · ${esc(p.text)}` : ''}</li>`).join('')}</ul>
      <p><button type="button" data-a="ol-copy">Copy for Claude</button> <span class="sm">or save your progress file and hand it over.</span></p><textarea id="ol-copytext" hidden rows="5" readonly></textarea>` : ''}
    ${shaky.length ? `<p class="sm">Shaky: ${shaky.map(n => `<button type="button" class="link" data-a="ol-go" data-id="${esc(n.id)}">${n.title}</button>`).join(', ')}</p>` : ''}</details>`;
}
// the markers on a row: new since the last visit, open pokes, the viewer's grasp
function marks(n) {
  const c = confs()[key(n.id)], p = openPokes(n.id).length;
  return `${n.v > O.seen && O.seen ? '<span class="ol-new">new</span>' : ''}${p ? `<span class="ol-pn">${plural(p, 'poke')}</span>` : ''}${c ? `<span class="ol-g ${c}">${c}</span>` : ''}`;
}
// an opening idea (id 'open', as in Ito T5) gets a dot and the rest count from 1; otherwise count from 1
function ideaNum(I, k) {
  if (I.id === 'open') return '·';
  return String(O.M.nodes.find(n => n.kind === 'idea')?.id === 'open' ? k : k + 1);
}
function ideaHTML(I, k) {
  const cl = kidsOf(I.id), n = practiceOf(under(I.id)).length, on = isOpen(I.id);
  const g = cl.filter(c => c.kind === 'claim').map(c => confs()[key(c.id)] || '');
  return `<li class="ol-i${on ? ' on' : ''}" id="ol-${esc(I.id)}">
    <button type="button" class="ol-h" data-a="ol-tog" data-id="${esc(I.id)}" aria-expanded="${on}"><span class="ol-n">${ideaNum(I, k)}</span>
      <span class="ol-t"><b>${I.title}</b><span class="ol-gist">${I.text ? rich(plain(noCites(I.text))) : ''}</span></span>
      <span class="ol-meta"><span class="ol-dots" aria-label="your grasp of its claims">${g.map(x => `<i class="${x}"></i>`).join('')}</span>${marks(I)}</span></button>
    ${on ? `<div class="ol-b">${rowTools(I, n)}<ol class="ol-cl">${cl.map(c => (c.kind === 'claim' ? claimHTML(c) : detailHTML(c))).join('')}</ol></div>` : ''}</li>`;
}
function rowTools(n, np = practiceOf(under(n.id)).length) {
  const c = confs()[key(n.id)];
  return `<p class="ol-tools">${np ? `<button type="button" data-a="ol-practice" data-id="${esc(n.id)}">practice · ${np}</button>` : ''}${n.kind !== 'idea' && n.learn ? `<a class="ol-learn" href="#/learn/${esc(n.learn)}">step through the mechanism</a>` : ''}
    <span class="ol-grasp" role="group" aria-label="Your grasp">grasp <button type="button" data-a="ol-conf" data-id="${esc(n.id)}" data-v="shaky" aria-pressed="${c === 'shaky'}">shaky</button><button type="button" data-a="ol-conf" data-id="${esc(n.id)}" data-v="solid" aria-pressed="${c === 'solid'}">solid</button></span>
    <button type="button" class="link" data-a="ol-poke" data-id="${esc(n.id)}">poke</button></p><div class="ol-pf" id="pf-${esc(n.id)}" hidden></div>`;
}
function claimHTML(c) {
  const on = isOpen(c.id), st = stopOf(c), pk = st && picks()[`${O.R.id}/${st.id}`];
  const gate = st && !pk;
  const sp = span(c);
  return `<li class="ol-c${on ? ' on' : ''}" id="ol-${esc(c.id)}">
    <button type="button" class="ol-h" data-a="ol-tog" data-id="${esc(c.id)}" aria-expanded="${on}"><span class="ol-t"><b>${c.title}</b>${gate ? '<span class="ol-gist">predict first</span>' : ''}</span><span class="ol-meta">${marks(c)}</span></button>
    ${!on ? '' : gate ? stopHTML(c, st) : `<div class="ol-b">
      ${st ? `<p class="ol-was sm">You predicted: ${pk.picked < 0 ? 'skipped' : esc(st.options[pk.picked])} (${pk.ok ? 'right' : `answer: ${esc(st.options[st.answer])}`}).</p>` : ''}
      ${c.fig?.shots ? `<figure class="ol-fig" data-id="${esc(c.id)}"><div class="ol-fh"></div>${sp ? `<figcaption><button type="button" class="ol-play" data-a="ol-play" data-id="${esc(c.id)}"><span class="tri"></span>listen · ${Math.round(sp[1] - sp[0])} s</button> <span class="sm">Claude's drawing; molecules by RDKit</span></figcaption>` : ''}</figure>` : ''}
      ${c.fig?.mols ? molsHTML(c) : ''}
      ${c.eq ? `<div class="ol-eq">${rich(`$$${c.eq}$$`)}</div>` : ''}
      ${c.read?.length ? `<details class="ol-read"><summary>read it: what each part says</summary><dl>${c.read.map(r => `<div><dt>${rich(`$${r.tex}$`)}</dt><dd>${rich(r.says)}</dd></div>`).join('')}</dl><p class="sm">Claude's reading of the notes' equation.</p></details>` : ''}
      <p class="ol-tx">${T(c.text)} <span class="lp-b ${c.basis === 'claude' ? 'claude' : ''}">${esc(BASIS[c.basis] || c.basis)}</span></p>
      ${c.fig?.plot ? plotHTML(c.fig, c.id) : ''}
      ${rowTools(c)}
      ${kidsOf(c.id).length ? `<ol class="ol-dl">${kidsOf(c.id).map(detailHTML).join('')}</ol>` : ''}</div>`}</li>`;
}
function molsHTML(n) {
  return `<div class="ol-mols">${n.fig.mols.map(m => `<figure>${O.M.mols[m.s]?.svg || ''}${m.cap ? `<figcaption>${m.cap}</figcaption>` : ''}</figure>`).join('')}</div>`;
}
function stopHTML(c, st) {
  return `<div class="ol-b ol-q"><p class="reel-k">Predict first</p><p class="ol-qq">${esc(st.q)}</p>
    <div class="reel-o">${st.options.map((o, i) => `<button type="button" data-a="ol-pick" data-id="${esc(c.id)}" data-i="${i}">${esc(o)}</button>`).join('')}</div>
    <p class="sm">Claude's question; a guess helps even when wrong. <button type="button" class="link" data-a="ol-pick" data-id="${esc(c.id)}" data-i="-1">skip</button></p></div>`;
}
function detailHTML(d) {
  const on = isOpen(d.id), w = d.why && O.R && (O.R.why || []).find(x => x.id === d.why);
  return `<li class="ol-d ${esc(d.kind)}${on ? ' on' : ''}" id="ol-${esc(d.id)}">
    <button type="button" class="ol-h" data-a="ol-tog" data-id="${esc(d.id)}" aria-expanded="${on}"><span class="ol-k">${d.kind === 'check' ? STRAT[d.strategy] || 'check' : KIND[d.kind] || d.kind}${d.kind === 'check' && checks()[key(d.id)] ? (checks()[key(d.id)].ok ? ' ✓' : ' ✗') : ''}</span><span class="ol-t"><b>${d.title}</b></span><span class="ol-meta">${marks(d)}</span></button>
    ${on ? `<div class="ol-b">
      ${w ? whyHTML(w) : ''}
      ${d.kind === 'check' ? checkHTML(d) : ''}
      ${d.text ? `<p class="ol-tx">${T(d.text)} <span class="lp-b ${d.basis === 'claude' ? 'claude' : ''}">${esc(BASIS[d.basis] || d.basis)}</span></p>` : ''}
      ${d.kind === 'derive' ? deriveHTML(d, { P: O.M.principles || {}, chunk: practiceOf(under(d.parent))[0]?.chunk || null, lecture: O.L.id }) : ''}
      ${d.fig?.mols ? molsHTML(d) : ''}
      ${d.learn ? `<p class="sm"><a href="#/learn/${esc(d.learn)}">step through the mechanism</a></p>` : ''}
      ${d.issue ? `<p class="sm ol-iss">Parked: <a href="#/resolve">open question on the resolve page</a>.</p>` : ''}
      ${rowTools(d)}
      ${kidsOf(d.id).length ? `<ol class="ol-dl">${kidsOf(d.id).map(detailHTML).join('')}</ol>` : ''}</div>` : ''}</li>`;
}
// A sensemaking check: one question, picked once, then the reason. Kept in prefs (eqChecks), not logged as an attempt.
function checkHTML(d) {
  const p = checks()[key(d.id)];
  return `<div class="ol-ck"><p class="ol-qq">${rich(d.q)}</p><div class="reel-o">${d.options.map((o, i) => `<button type="button" data-a="ol-check" data-id="${esc(d.id)}" data-i="${i}"${p ? ` disabled class="${i === d.answer ? 'right' : i === p.picked ? 'wrong' : ''}"` : ''}>${rich(o)}</button>`).join('')}</div>
    ${p ? `<p class="ol-tx">${p.ok ? 'Right. ' : ''}${T(d.after)} <span class="lp-b ${d.basis === 'claude' ? 'claude' : ''}">${d.basis === 'claude' ? "Claude's question" : 'from the notes'}</span> <button type="button" class="link" data-a="ol-check" data-id="${esc(d.id)}" data-i="-1">ask again</button></p>` : `<p class="sm">Answer before you look anything up; the reason follows.</p>`}</div>`;
}
// A why box laid out as a short scroll: every panel's figure and sentences in order.
function whyHTML(w) {
  const k = `${O.R.id}/${w.id}`, s = store.prefs.reelWhy || {};
  store.setPref('reelWhy', { ...s, [k]: { at: new Date().toISOString(), panels: w.panels.length, of: w.panels.length } });
  return `<div class="ol-why">${w.panels.map((p, i) => `<section class="ol-wp"><p class="reel-k">${i + 1} of ${w.panels.length}</p>${figHTML(p.fig)}<p>${p.text}</p>
    <p class="sm">${p.basis === 'notes' ? 'Notes' : "Claude's wording"} · ${p.slides.map(n => `<button type="button" class="pchip" data-a="lec-open" data-p="${n}">${n}</button>`).join('')}</p></section>`).join('')}
    <p class="sm">${w.exam}</p></div>`;
}

/* ---------------------------------- figures ---------------------------------- */
// The illustrations come from the reel frame (tools/reel/reel.html), loaded once, hidden; each figure lives in a
// shadow root with the frame's styles, so neither page's CSS reaches the other.
function figFrame() {
  if (O.fig) return O.fig;
  O.fig = frameHTML().then(html => new Promise(ok => {
    if (!html) return ok(null);
    const fr = document.createElement('iframe');
    fr.className = 'ol-frame'; fr.setAttribute('aria-hidden', 'true'); fr.tabIndex = -1;
    fr.addEventListener('load', () => {
      fr.contentWindow.postMessage({ reel: { ...O.R, audioData: undefined, map: undefined } }, '*');
      setTimeout(() => ok(fr.contentWindow.reelFig ? fr.contentWindow : null), 30);
    });
    fr.srcdoc = html;
    document.body.appendChild(fr);
  }));
  return O.fig;
}
function drawFigs(id) {
  const n = O.byId[id];
  const ns = n.kind === 'claim' ? [n] : kidsOf(id).filter(c => c.kind === 'claim' && isOpen(c.id));
  ns.forEach(c => {
    const box = document.querySelector(`.ol-fig[data-id="${CSS.escape(c.id)}"] .ol-fh`);
    if (!box || !c.fig?.shots) return;
    figFrame().then(w => { if (w) paintFig(w, box, c, null); });
  });
}
// One stylesheet for every figure, from the frame's CSS: fonts go to the document (a shadow root cannot load them),
// the rest is adopted by each shadow root, with the frame's :root variables moved to :host.
let SHEET = null;
function figSheet(w) {
  if (SHEET) return SHEET;
  const css = w.reelFig.css(), FF = /@font-face\s*\{[^}]*\}/g;
  if (!document.getElementById('ol-fonts')) { const f = document.createElement('style'); f.id = 'ol-fonts'; f.textContent = (css.match(FF) || []).join('\n'); document.head.appendChild(f); }
  SHEET = new CSSStyleSheet();
  SHEET.replaceSync(`${css.replace(FF, '').replace(/:root/g, ':host')}\n:host{display:block}.in{position:relative;width:1000px;height:1000px;transform-origin:0 0;background:#FAF9F5}`);
  return SHEET;
}
function paintFig(w, box, c, t) {
  // the claim's figure: its last shot at rest; while listening, the shot playing at time t
  const shots = c.fig.shots;
  let [b, i] = shots[shots.length - 1];
  if (t != null) { const hit = shots.find(([bb, ii]) => { const [s, e] = w.reelFig.span(bb, ii); return t >= s && t < e; }); if (hit) [b, i] = hit; }
  const root = box.shadowRoot || box.attachShadow({ mode: 'open' });
  if (!root.firstChild) { root.adoptedStyleSheets = [figSheet(w)]; root.innerHTML = '<div class="in"></div>'; }
  const inner = root.querySelector('.in');
  const k = box.clientWidth / 1000;
  inner.style.transform = `scale(${k})`; box.style.height = `${1000 * k}px`;
  inner.innerHTML = w.reelFig.html(b, i, t ?? undefined);
  w.reelFig.post(inner, b, i, t ?? undefined);
}
// Listening: that claim's stretch of the narration, the figure redrawn in step; the text is on the page already.
function play(id) {
  const c = O.byId[id], sp = span(c);
  if (!sp) return;
  if (O.playing === id) { stop(); return; }
  stop();
  if (!O.audio) { O.audio = new Audio(O.R.audioData || `../content/${O.R.audio}`); O.audio.preload = 'auto'; }
  const a = O.audio, box = document.querySelector(`.ol-fig[data-id="${CSS.escape(id)}"] .ol-fh`), btn = document.querySelector(`[data-a="ol-play"][data-id="${CSS.escape(id)}"]`);
  O.playing = id; btn?.classList.add('on');
  a.currentTime = sp[0];
  a.play().catch(() => {});
  figFrame().then(w => {
    const tick = () => {
      if (O?.playing !== id) return;
      if (a.currentTime >= sp[1] || a.ended) { stop(); return; }
      if (w && box) paintFig(w, box, c, a.currentTime);
      O.raf = requestAnimationFrame(tick);
    };
    tick();
  });
}
function stop(leaving) {
  if (!O) return;
  O.audio?.pause();
  cancelAnimationFrame(O.raf);
  const id = O.playing; O.playing = null;
  if (id && !leaving) {
    const c = O.byId[id];
    document.querySelector(`[data-a="ol-play"][data-id="${CSS.escape(id)}"]`)?.classList.remove('on');
    const box = document.querySelector(`.ol-fig[data-id="${CSS.escape(id)}"] .ol-fh`);
    figFrame().then(w => { if (w && box) paintFig(w, box, c, null); });
  }
}
export function leaveOutline() { stop(true); document.querySelector('.ol-frame')?.remove(); O = null; }

/* ---------------------------------- actions ---------------------------------- */
function repaint(id) {
  // redraw the idea that holds `id` (its row, open state and markers), keeping the scroll where it was
  let top = O.byId[id]; while (top.parent) top = O.byId[top.parent];
  const el = document.getElementById(`ol-${top.id}`);
  if (!el) return;
  const k = O.M.nodes.filter(n => n.kind === 'idea').indexOf(top);
  el.outerHTML = ideaHTML(top, k);
  O.M.nodes.filter(n => n.kind === 'claim' && isOpen(n.id) && isOpen(n.parent)).forEach(n => drawFigs(n.id));
  document.getElementById(`ol-${top.id}`)?.querySelectorAll('.ol-why').forEach(w => zoom(w));
  const pk = document.getElementById('ol-pokes'); if (pk) pk.innerHTML = pokesHTML();
}
function pokeText() {
  const P = openPokes();
  return `Pokes on the ${O.L.id} outline (map v${O.M.version}), ${P.length} open:\n` + P.map(([pid, p]) => `- [${pid}] ${p.node} "${plain(O.byId[p.node]?.title || '?')}": ${POKES.find(k => k[0] === p.kind)?.[1] || p.kind}${p.text ? `: ${p.text}` : ''}`).join('\n');
}
export const outlineActions = {
  'ol-tog': el => { const id = el.dataset.id; if (O.playing && under(id).includes(O.playing)) stop(); setOpen(id, !isOpen(id)); repaint(id); },
  'ol-all': el => { const o = { ...opened() }; O.M.nodes.filter(n => n.kind === 'idea' || n.kind === 'claim').forEach(n => { if (+el.dataset.v) o[key(n.id)] = 1; else delete o[key(n.id)]; }); store.setPref('outlineOpen', o); O.M.nodes.filter(n => n.kind === 'idea').forEach(n => repaint(n.id)); },
  'ol-go': el => { const id = el.dataset.id; let n = O.byId[id]; while (n) { setOpen(n.id, true); n = O.byId[n.parent]; } repaint(id); const el2 = document.getElementById(`ol-${id}`); el2?.scrollIntoView({ block: 'start' }); el2?.classList.add('ol-hit'); setTimeout(() => el2?.classList.remove('ol-hit'), 1600); },
  'ol-play': el => play(el.dataset.id),
  'ol-practice': el => { const its = practiceOf(under(el.dataset.id)); if (!its.length) return; stop(); startSession({ mode: 'solve', code: O.L.module, chunks: [...new Set(its.map(i => i.chunk))], items: its.map(i => i.id), n: Math.min(6, its.length) }); },
  'ol-conf': el => { const k = key(el.dataset.id), C = { ...confs() }; if (C[k] === el.dataset.v) delete C[k]; else C[k] = el.dataset.v; store.setPref('mapConf', C); repaint(el.dataset.id); },
  'ol-check': el => {
    const d = O.byId[el.dataset.id], i = +el.dataset.i, C = { ...checks() }, k = key(d.id);
    if (i < 0) delete C[k]; else C[k] = { picked: i, ok: i === d.answer, at: new Date().toISOString(), tries: (C[k]?.tries || 0) + 1 };
    store.setPref('eqChecks', C); repaint(d.id);
  },
  ...deriveActions,
  'ol-pick': el => {
    const c = O.byId[el.dataset.id], st = stopOf(c), i = +el.dataset.i, all = picks(), k = `${O.R.id}/${st.id}`;
    store.setPref('reelStops', { ...all, [k]: { picked: i, ok: i === st.answer, at: new Date().toISOString(), tries: (all[k]?.tries || 0) + 1 } });
    repaint(c.id);
  },
  'ol-poke': el => {
    const id = el.dataset.id, f = document.getElementById(`pf-${id}`);
    if (!f) return;
    if (!f.hidden) { f.hidden = true; return; }
    const mine = Object.entries(pokes()).filter(([, p]) => p.lecture === O.L.id && p.node === id);
    f.innerHTML = `<p class="tp-kinds">${POKES.map(([k, l]) => `<button type="button" data-a="ol-kind" data-k="${k}">${l}</button>`).join('')}</p>
      <textarea rows="2" placeholder="What's missing, or what doesn't sit right (optional)"></textarea>
      <p><button type="button" class="start" data-a="ol-send" data-id="${esc(id)}">Leave the poke</button> <span class="sm">Claude reshapes the outline from these.</span></p>
      ${mine.length ? `<ul class="tp-mine">${mine.map(([pid, p]) => { const a = answeredIn(pid); return `<li><b>${esc(POKES.find(k => k[0] === p.kind)?.[1] || p.kind)}</b>${p.text ? ` ${esc(p.text)}` : ''} <span class="sm">${a ? `answered in v${a.v}` : 'open'}</span>${a ? '' : ` <button type="button" class="link" data-a="ol-unpoke" data-pid="${esc(pid)}">withdraw</button>`}</li>`; }).join('')}</ul>` : ''}`;
    f.hidden = false;
    f.querySelector('button').focus();
  },
  'ol-kind': el => el.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === el && b.getAttribute('aria-pressed') !== 'true'))),
  'ol-send': el => {
    const f = el.closest('.ol-pf'), kind = f.querySelector('[aria-pressed="true"]')?.dataset.k || 'note', text = f.querySelector('textarea').value.trim();
    if (kind === 'note' && !text) { f.querySelector('textarea').focus(); return; }
    store.setPref('mapPokes', { ...pokes(), [`p${Date.now().toString(36)}`]: { lecture: O.L.id, node: el.dataset.id, kind, text, at: new Date().toISOString(), v: O.M.version } });
    repaint(el.dataset.id);
  },
  'ol-unpoke': el => { const P = { ...pokes() }, node = P[el.dataset.pid]?.node; delete P[el.dataset.pid]; store.setPref('mapPokes', P); if (node) repaint(node); },
  'ol-copy': el => { const t = pokeText(); (navigator.clipboard?.writeText(t) || Promise.reject()).then(() => { el.textContent = 'copied'; }, () => { const a = document.getElementById('ol-copytext'); if (a) { a.hidden = false; a.value = t; a.select(); } }); },
};
hooks.outline = { outlineFor, outlineHTML, outlineAfter, leaveOutline, repaint: id => O && O.byId[id] && repaint(id) };
// The plots' sliders redraw their own figure only.
document.addEventListener('input', e => { if (e.target.matches?.('input[data-pl]')) plotInput(e.target); });
