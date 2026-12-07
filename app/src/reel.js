// Reels: a short summary of a lecture (tools/reel), its ideas in custom drawings, played live in the app with prediction stops.
// The same frame as the MP4 (tools/reel/reel.html, in an iframe) is drawn from the reel's timeline at the audio's
// current time, so the picture and the word-timed captions follow the narration (Kokoro voice, app/content/reels/).
// Illustrations are Claude's (reel.html, RDKit molecules); a shot that shows a slide page gets it from the lecturer's
// PDF through the lecture page's loader, so no slide image is in the build.
// A beat that states a trend can carry a why box (tools/reel/build_why.py): "why?" over the frame (or W) pauses and
// steps through the reasoning, one figure per panel, zooming into the atoms it is about. Opened boxes are kept in
// prefs (`reelWhy`), not logged as attempts.
// Before some beats the reel stops and asks you to predict what it is about to say (Claude's question, answered by a
// slide); then it plays the beat as the answer. Picks are kept in prefs (`reelStops`), not logged as attempts.

import { store } from './store.js';
import { app, dock, esc, read, stage } from './core.js';
import { lectures, loadPdf, pageURL } from './lecture.js';

let REELS = null, CHAIR = null;
async function reels() {
  if (REELS) return REELS;
  REELS = globalThis.__Y2S2_REELS__?.reels;
  CHAIR = globalThis.__Y2S2_REELS__?.whyChair || null;
  if (!REELS) {
    try { const r = await fetch('../content/reels.json'); REELS = r.ok ? (await r.json()).reels : []; } catch { REELS = []; }
    try {
      const w = await (await fetch('../content/whys.json')).json();
      CHAIR = w.chair; REELS.forEach(r => { r.why = w.whys[r.id] || []; });
    } catch { /* no why boxes in this checkout */ }
  }
  return REELS;
}
export const reelFor = id => (globalThis.__Y2S2_REELS__?.reels || REELS || []).find(r => r.lecture === id);
async function frameHTML() {
  const el = document.getElementById('reel-frame');
  if (el) return el.textContent.replace(/<\\\/script/g, '</script');  // the build escapes it inside its <script>
  try { const r = await fetch('../../tools/reel/reel.html'); return r.ok ? r.text() : ''; } catch { return ''; }
}

const picks = () => store.prefs.reelStops || {};
const prefs = () => ({ rate: 1, stops: true, ...(store.prefs.reel || {}) });
const setPrefs = patch => store.setPref('reel', { ...prefs(), ...patch });
const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

let cur = null;  // { R, L, audio, fr, raf, ask, done:Set, ended }

// `why` (from #/lectures/<id>/reel/<why id>, the lecture page's "why, in depth") starts at that box's beat with it open.
export function renderReel(id, why = '') {
  leaveReel();
  Promise.all([reels(), lectures(), frameHTML()]).then(([list, lecs, html]) => {
    const R = list.find(r => r.lecture === id), L = lecs.find(x => x.id === id);
    if (!R || !L || !html) {
      stage.innerHTML = `<div class="pg"><h1>No reel</h1><p class="lede">${!html ? 'This build has no reel frame.' : `No reel for ${esc(id)}.`} <a href="#/lectures">All lectures</a></p></div>`;
      read.innerHTML = ''; dock.innerHTML = ''; return;
    }
    paint(R, L, html);
    const w = why && whys().find(x => x.id === why);
    if (w) { cur.audio.currentTime = R.beats[w.beat].start; cur.last = R.beats[w.beat].start; openWhy(w.id); }
  });
}

function paint(R, L, html) {
  document.body.dataset.read = '';
  document.body.classList.add('reel-on');
  document.body.classList.toggle('reel-side', !!prefs().side);
  stage.innerHTML = `<div class="pg wide reel"><p class="crumb"><a href="#/lectures">lectures</a> · <a href="#/lectures/${esc(L.id)}">${esc(L.lecturer)}: ${esc(L.title)}</a></p>
    <div class="reel-box" id="reel-box"><iframe class="reel-fr" id="reel-fr" title="${esc(R.title)}" tabindex="-1"></iframe><div class="reel-q" id="reel-q" hidden></div><div class="reel-q reel-w" id="reel-w" hidden role="dialog" aria-label="Why"></div>
      <button type="button" class="reel-wb" id="reel-wb" data-a="reel-why" hidden>why?</button>
      <button type="button" class="reel-hit" data-a="reel-toggle" aria-label="Play or pause"></button></div></div>`;
  const audio = new Audio(R.audioData || `../content/${R.audio}`);
  audio.preload = 'auto';
  audio.playbackRate = prefs().rate;
  cur = { R, L, audio, fr: document.getElementById('reel-fr'), raf: 0, ask: null, why: null, done: new Set(), ended: false, last: 0 };
  audio.addEventListener('ended', () => { cur.ended = true; paintRead(); paintDock(); });
  audio.addEventListener('play', paintDock); audio.addEventListener('pause', paintDock);
  cur.fr.addEventListener('load', () => {
    send({ mode: 'page' });
    send({ reel: { ...R, audioData: undefined, pages: Object.fromEntries(Object.entries(R.pages).map(([n, p]) => [n, { w: 1100, h: Math.round(1100 * p.aspect) }])) } });
    send({ t: audio.currentTime });
    fit();
    if (Object.keys(R.pages).length) loadPdf(L).then(() => Object.keys(R.pages).forEach(n => pageURL(L, +n).then(u => u && dataURL(u).then(src => { send({ page: { n, src } }); cur.sent = -1; }))));
  });
  cur.fr.srcdoc = html;
  window.addEventListener('resize', fit);
  paintRead(); paintDock();
  loop();
}
// The frame fills the box (page mode): it lays the page out to its own size, so nothing is scaled here.
function fit() {}
const send = m => { try { cur?.fr.contentWindow?.postMessage(m, '*'); } catch { /* frame gone */ } };
// The page images are blob URLs of this document; the frame gets data URLs, which work in any origin (file:// too).
function dataURL(u) {
  return fetch(u).then(r => r.blob()).then(b => new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); }));
}

/* ------------------------------ clock and stops ----------------------------- */
function loop() {
  cancelAnimationFrame(cur?.raf);
  const tick = () => {
    if (!cur) return;
    const t = cur.audio.currentTime;
    const st = !cur.ask && !cur.audio.paused && prefs().stops ? dueStop(cur.last, t) : null;
    if (st) {
      cur.audio.pause();
      cur.audio.currentTime = Math.max(0, cur.R.beats[st.before].start - 0.02);
      ask(st);
    }
    if (cur.audio.currentTime !== cur.sent) { cur.sent = cur.audio.currentTime; send({ t: cur.sent }); }
    cur.last = cur.audio.currentTime;
    const wb = document.getElementById('reel-wb'), w = !cur.ask && !cur.why && whyAt(cur.audio.currentTime);
    if (wb && wb.hidden !== !w) wb.hidden = !w;
    if (wb && w) wb.dataset.id = w.id;
    const el = document.getElementById('reel-time');
    if (el) el.textContent = `${mmss(cur.audio.currentTime)} / ${mmss(cur.R.duration)}`;
    cur.raf = requestAnimationFrame(tick);
  };
  cur.raf = requestAnimationFrame(tick);
}
// A stop is due when playback crosses the start of its beat, unless it was answered in this viewing.
function dueStop(from, to) {
  return cur.R.stops.find(s => !cur.done.has(s.id) && from < cur.R.beats[s.before].start && to >= cur.R.beats[s.before].start - 0.05);
}
function ask(st) {
  cur.ask = { st, picked: null };
  const q = document.getElementById('reel-q');
  q.hidden = false;
  q.innerHTML = `<p class="reel-k">Predict, then hear it</p><p class="reel-qq">${esc(st.q)}</p>
    <div class="reel-o">${st.options.map((o, i) => `<button type="button" data-a="reel-pick" data-i="${i}">${esc(o)}</button>`).join('')}</div>
    <p class="sm">Claude's question; the answer is on slide p${st.slides.join(', p')}. <button type="button" class="link" data-a="reel-pick" data-i="-1">I don't know</button></p>`;
  q.querySelector('button')?.focus();
  paintDock();
}
function answer(i) {
  const a = cur?.ask;
  if (!a || a.picked != null) return;
  const st = a.st, ok = i === st.answer;
  a.picked = i;
  const all = picks(), prev = all[`${cur.R.id}/${st.id}`];
  store.setPref('reelStops', { ...all, [`${cur.R.id}/${st.id}`]: { picked: i, ok, at: new Date().toISOString(), tries: (prev?.tries || 0) + 1 } });
  const q = document.getElementById('reel-q');
  q.querySelectorAll('[data-a="reel-pick"]').forEach(b => { const k = +b.dataset.i; b.disabled = true; b.classList.toggle('right', k === st.answer); b.classList.toggle('wrong', k === i && !ok); });
  q.querySelector('.sm').outerHTML = `<p class="reel-why"><b>${ok ? 'Right.' : i < 0 ? 'The answer:' : 'Not quite.'}</b> ${esc(st.why)}</p>
    <p class="reel-a"><button type="button" class="start" data-a="reel-go"><span class="tri"></span>Hear the beat</button>
    <button type="button" class="link" data-a="reel-slide" data-p="${st.slides[0]}">see slide p${st.slides[0]}</button></p><div class="reel-sl" id="reel-sl"></div>`;
  q.querySelector('[data-a="reel-go"]').focus();
  paintRead();
}
function resume() {
  if (!cur?.ask) return;
  cur.done.add(cur.ask.st.id);
  cur.ask = null;
  document.getElementById('reel-q').hidden = true;
  cur.audio.play();
}
function seekBeat(d) {
  if (!cur) return;
  const t = cur.audio.currentTime, B = cur.R.beats;
  let b = B.findIndex(x => t < x.end); if (b < 0) b = B.length - 1;
  const to = d < 0 && t - B[b].start > 1.5 ? b : Math.max(0, Math.min(B.length - 1, b + d));
  if (cur.ask) { cur.ask = null; document.getElementById('reel-q').hidden = true; }
  if (cur.why) { cur.why = null; document.getElementById('reel-w').hidden = true; }
  // Jumping onto a beat that has a stop asks it again (unless answered this viewing): cur.last sits just before it.
  cur.audio.currentTime = B[to].start; cur.last = B[to].start - 0.1; cur.ended = false;
  paintDock();
}

/* -------------------------------- why boxes -------------------------------- */
const whys = () => cur?.R.why || [];
function whyAt(t) {
  const B = cur.R.beats, b = B.findIndex(x => t < x.end);
  return whys().find(w => w.beat === (b < 0 ? B.length - 1 : b)) || null;
}
const seen = () => store.prefs.reelWhy || {};
function openWhy(id) {
  const w = whys().find(x => x.id === id);
  if (!w || !cur || cur.ask) return;
  cur.why = { w, k: 0, was: !cur.audio.paused };
  cur.audio.pause();
  // On a phone the frame is too small to read a figure in: the box becomes a full-screen sheet (moved to <body>,
  // since the frame's container query would otherwise hold a fixed element inside it).
  const el = document.getElementById('reel-w');
  if (el && matchMedia('(max-width: 760px)').matches) { el.classList.add('sheet'); document.body.appendChild(el); }
  paintWhy();
}
function closeWhy() {
  if (!cur?.why) return;
  const was = cur.why.was;
  cur.why = null;
  document.getElementById('reel-w').hidden = true;
  paintRead(); paintDock();
  if (was) cur.audio.play();
}
function stepWhy(d) {
  const W = cur?.why; if (!W) return;
  const k = W.k + d;
  if (k < 0) return;
  if (k >= W.w.panels.length) { closeWhy(); return; }
  W.k = k; paintWhy();
}
const basisLine = p => `${p.basis === 'notes' ? 'Notes' : "Claude's wording"} · <button type="button" class="link" data-a="reel-why-slide" data-p="${p.slides[0]}">slide${p.slides.length > 1 ? 's' : ''} ${p.slides.join(', ')}</button>`;
function figHTML(f) {
  if (f.kind === 'chair') return `<div class="why-fig chair-fig" data-show="${f.show.join(' ')}" data-focus="${esc(f.focus)}">${CHAIR || ''}</div>`;
  const items = f.items.map(x => `<figure>${x.svg}${x.cap ? `<figcaption>${x.cap}</figcaption>` : ''}</figure>`);
  return `<div class="why-fig ${f.kind}">${f.kind === 'res' ? items.join('<span class="why-res" aria-hidden="true">↔</span>') : items.join('')}</div>`;
}
function paintWhy() {
  const { w, k } = cur.why, p = w.panels[k], el = document.getElementById('reel-w'), n = w.panels.length;
  const key = `${cur.R.id}/${w.id}`, s = seen();
  store.setPref('reelWhy', { ...s, [key]: { at: new Date().toISOString(), panels: Math.max(s[key]?.panels || 0, k + 1), of: n } });
  el.hidden = false;
  el.innerHTML = `<p class="reel-k">Why · ${k + 1} of ${n} <button type="button" class="link why-x" data-a="reel-why-close" aria-label="Close">close ✕</button></p>
    <p class="reel-qq">${w.title}</p>
    ${figHTML(p.fig)}
    <p class="reel-why">${p.text}</p>
    <p class="sm">${basisLine(p)} · <button type="button" class="link" data-a="reel-why-zoom">zoom again</button></p>
    ${k === 0 ? `<p class="sm why-ex">${w.exam}${w.flag ? `<br>${w.flag}` : ''}</p>` : ''}
    <div class="reel-sl" id="reel-sl"></div>
    <p class="reel-a">${k ? '<button type="button" class="link" data-a="reel-why-step" data-d="-1">← back</button>' : ''}
      <button type="button" class="start" data-a="reel-why-step" data-d="1">${k + 1 < n ? 'Next' : cur.why.was ? 'Back to the reel' : 'Done'}</button></p>`;
  el.scrollTop = 0;
  el.querySelector('.start').focus({ preventScroll: true });
  zoom(el);
  paintDock();
}
// Each figure starts whole, then its viewBox eases onto the ringed atoms (circle.hl; for the chair, the panel's focus).
function zoom(el) {
  const chair = el.querySelector('.chair-fig');
  if (chair) {
    const show = chair.dataset.show.split(' '), focus = chair.dataset.focus.split(' ');
    chair.querySelectorAll('.ax, .eq, .axh').forEach(g => { g.style.display = show.some(c => g.classList.contains(c)) ? '' : 'none'; });
    chair.querySelectorAll('.hl').forEach(c => { c.style.display = focus.some(f => c.classList.contains(`hl-${f}`)) ? '' : 'none'; });
  }
  // only a lone molecule zooms (side-by-side pairs and the chair keep their whole drawing; the rings mark the spot)
  el.querySelectorAll('.why-fig.mols svg.mol:only-child, .why-fig.mols figure:only-child svg.mol').forEach(svg => {
    const vb0 = svg.getAttribute('data-vb') || svg.getAttribute('viewBox');
    svg.setAttribute('data-vb', vb0); svg.setAttribute('viewBox', vb0);
    const hs = [...svg.querySelectorAll('.hl')].filter(c => c.style.display !== 'none');
    if (!hs.length) return;
    const [x0, y0, w0, h0] = vb0.split(/[ ,]+/).map(Number);
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    hs.forEach(h => { const r = h.getBBox(); a = Math.min(a, r.x); b = Math.min(b, r.y); c = Math.max(c, r.x + r.width); d = Math.max(d, r.y + r.height); });
    // keep the figure's aspect; zoom at most 1.7x, centred on the rings, inside the original box
    const s = Math.max((c - a) * 2.4 / w0, (d - b) * 2.4 / h0, 1 / 1.7);
    if (s >= 0.9) return;
    const w1 = w0 * s, h1 = h0 * s;
    const x1 = Math.min(Math.max((a + c) / 2 - w1 / 2, x0), x0 + w0 - w1), y1 = Math.min(Math.max((b + d) / 2 - h1 / 2, y0), y0 + h0 - h1);
    svg.classList.add('zoomed');
    const from = [x0, y0, w0, h0], to = [x1, y1, w1, h1], t0 = performance.now() + 700, dur = 900;
    const ease = u => u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
    const f = now => {
      if (!svg.isConnected) return;
      const u = Math.min(1, Math.max(0, (now - t0) / dur)), e = ease(u);
      svg.setAttribute('viewBox', from.map((v, i) => (v + (to[i] - v) * e).toFixed(2)).join(' '));
      if (u < 1) requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
}

/* ---------------------------------- panels --------------------------------- */
function paintRead() {
  if (!cur) return;
  const { R, L } = cur, P = picks();
  const rows = R.stops.map(s => {
    const p = P[`${R.id}/${s.id}`];
    const lex = (s.lex || []).map(e => { const x = app.lexById?.get(e); return x ? `<a href="#/lexicon" data-a="lex-show" data-entry="${esc(e)}">${x.nameHTML || esc(x.name)}</a>` : ''; }).filter(Boolean).join(', ');
    return `<li><span class="reel-st ${p ? (p.ok ? 'ok' : 'no') : ''}">${p ? (p.ok ? 'right' : p.picked < 0 ? 'skipped' : 'missed') : 'not yet'}</span> ${esc(s.q)}${lex ? `<br><span class="sm">drill: ${lex}</span>` : ''}</li>`;
  }).join('');
  const n = R.stops.filter(s => P[`${R.id}/${s.id}`]?.ok).length;
  read.innerHTML = `<h2>${esc(R.title)}</h2>
    <p class="sm">${esc(L.lecturer)}: ${esc(L.title)} as a few ideas, in ${mmss(R.duration)}. The words, questions and drawings are Claude's (molecules drawn by RDKit); every claim comes from the slides each beat cites. The point-by-point summary, beside the slides, is on the <a href="#/lectures/${esc(L.id)}">lecture page</a>.</p>
    <h2>Prediction stops</h2><p class="sm">${prefs().stops ? `Before ${R.stops.length} of the beats the reel stops and asks what comes next. Your last pick on each is kept (not counted as practice).` : 'Off: the reel plays straight through, like the video.'}</p>
    <ol class="reel-l">${rows}</ol>${cur.ended || Object.keys(P).some(k => k.startsWith(`${R.id}/`)) ? `<p class="sm">${n} of ${R.stops.length} right so far.</p>` : ''}
    ${whys().length ? `<h2>Go deeper</h2><p class="sm">Why the trends run as they do: zoomed structures, step by step. Optional; "why?" appears over the reel on these beats (or press W).</p>
    <ol class="reel-l">${whys().map(w => { const s = seen()[`${R.id}/${w.id}`]; return `<li><span class="reel-st ${s && s.panels >= s.of ? 'ok' : ''}">${s ? (s.panels >= s.of ? 'read' : `${s.panels} of ${s.of}`) : 'not yet'}</span> <button type="button" class="link" data-a="reel-why" data-id="${esc(w.id)}">${w.title}</button><br><span class="sm">${w.exam}</span></li>`; }).join('')}</ol>` : ''}
    ${cur.ended ? `<h2>Drill next</h2><ul class="reel-l">${R.drills.map(d => `<li>${esc(d)}</li>`).join('')}</ul><p class="sm"><a href="#/lexicon">lexicon</a> · <a href="#/lectures/${esc(L.id)}">lecture page</a></p>` : ''}`;
}
const RATES = [0.9, 1, 1.15, 1.3];
function paintDock() {
  if (!cur) return;
  const a = cur.audio, pr = prefs();
  dock.innerHTML = `<div class="ticket lec-dock"><p class="sent">${cur.why ? 'Paused: <b>why</b>.' : cur.ask ? 'Stopped: <b>predict first</b>.' : a.paused ? (a.currentTime > 0.1 && !cur.ended ? 'Paused.' : cur.ended ? 'The end.' : `<b>${esc(cur.R.title)}</b>.`) : 'Playing.'} <span class="sm" id="reel-time">${mmss(a.currentTime)} / ${mmss(cur.R.duration)}</span></p>
    <span class="lec-ctl"><button type="button" data-a="reel-beat" data-d="-1" aria-label="Previous beat">⏮</button>
      ${cur.ask || cur.why ? '' : `<button type="button" class="start" data-a="reel-toggle">${a.paused ? `<span class="tri"></span>${cur.ended ? 'Again' : a.currentTime > 0.1 ? 'Resume' : 'Play'}` : 'pause'}</button>`}
      <button type="button" data-a="reel-beat" data-d="1" aria-label="Next beat">⏭</button>
      <button type="button" data-a="reel-rate" title="Speed">${pr.rate}×</button>
      <button type="button" data-a="reel-stops" aria-pressed="${pr.stops}" title="Stop before some beats and ask what comes next">stops ${pr.stops ? 'on' : 'off'}</button>
      <button type="button" data-a="reel-side" aria-pressed="${!!pr.side}" title="Stops, why boxes and drills beside the page">notes</button></span></div>`;
}

export const reelActions = {
  'reel-side': () => { setPrefs({ side: !prefs().side }); document.body.classList.toggle('reel-side', !!prefs().side); paintDock(); },
  'reel-toggle': () => {
    if (!cur || cur.ask || cur.why) return;
    if (cur.audio.paused) { if (cur.ended) { cur.audio.currentTime = 0; cur.last = 0; cur.done.clear(); cur.ended = false; } cur.audio.play(); } else cur.audio.pause();
  },
  'reel-pick': el => answer(+el.dataset.i),
  'reel-go': () => resume(),
  'reel-beat': el => seekBeat(+el.dataset.d),
  'reel-rate': () => { const r = RATES[(RATES.indexOf(prefs().rate) + 1) % RATES.length]; setPrefs({ rate: r }); if (cur) cur.audio.playbackRate = r; paintDock(); },
  'reel-stops': () => { setPrefs({ stops: !prefs().stops }); paintDock(); paintRead(); },
  'reel-why': el => openWhy(el.dataset.id || whyAt(cur?.audio.currentTime || 0)?.id),
  'reel-why-step': el => stepWhy(+el.dataset.d),
  'reel-why-close': () => closeWhy(),
  'reel-why-zoom': () => { const el = document.getElementById('reel-w'); if (el) zoom(el); },
  'reel-why-slide': el => reelActions['reel-slide'](el),
  'reel-slide': el => {
    const box = document.getElementById('reel-sl'), p = +el.dataset.p;
    if (!box || !cur) return;
    box.innerHTML = '<p class="sm">Loading the slide…</p>';
    loadPdf(cur.L).then(() => pageURL(cur.L, p)).then(u => { box.innerHTML = u ? `<img src="${u}" alt="Slide ${p}">` : '<p class="sm">The PDF is not loaded; open the lecture page to pick your copy.</p>'; });
  },
};
// Space plays or pauses (or, at a stop, goes on once answered); ←/→ jump a beat; 1–4 pick at a stop.
// W opens the beat's why box; inside it ←/→ step, Esc closes.
export function reelKey(e, typing) {
  if (!cur || typing || !document.body.classList.contains('reel-on')) return false;
  if (cur.why) {
    if (e.key === 'Escape' || e.key === 'w' || e.key === 'W') { closeWhy(); return true; }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { stepWhy(e.key === 'ArrowLeft' ? -1 : 1); return true; }
    return false;
  }
  if ((e.key === 'w' || e.key === 'W') && !cur.ask) { const w = whyAt(cur.audio.currentTime); if (w) { openWhy(w.id); return true; } }
  if (cur.ask) {
    if (cur.ask.picked == null && /^[1-9]$/.test(e.key) && +e.key <= cur.ask.st.options.length) { answer(+e.key - 1); return true; }
    if ((e.key === ' ' || e.key === 'Enter') && cur.ask.picked != null) { e.preventDefault(); resume(); return true; }
    return false;
  }
  if (e.key === ' ') { e.preventDefault(); reelActions['reel-toggle'](); return true; }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { seekBeat(e.key === 'ArrowLeft' ? -1 : 1); return true; }
  return false;
}
export function leaveReel() {
  const w = document.getElementById('reel-w');
  if (w?.parentElement === document.body) w.remove();
  if (cur) { cancelAnimationFrame(cur.raf); cur.audio.pause(); cur.audio.src = ''; }
  cur = null;
  window.removeEventListener('resize', fit);
  document.body.classList.remove('reel-on', 'reel-side');
}
