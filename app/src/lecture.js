// Lectures: Claude's summary of a lecture, point by point in slide order, beside the original slides.
// The slides are the lecturer's PDF itself (the Sources branch), rendered here by pdf.js, so every point can be
// checked against the page it cites: the rail on the right follows the summary, any page opens large, and
// "original" opens the PDF at that page. Each point plays as narration (the browser's own speech voice) synced to
// a visual: a mechanism drawn arrow by arrow, or a spotlight moving over the slide. Content: app/content/lectures.json
// (tools/build_lectures.py checks every page, box, mechanism and link in it).

import { store } from './store.js';
import { app, dock, esc, mechHTML, plural, read, stage, ui } from './core.js';

/* ---------------------------------- data ---------------------------------- */

let LECS = null;
export async function lectures() {
  if (LECS) return LECS;
  LECS = globalThis.__Y2S2_LECTURES__?.lectures;
  if (!LECS) {
    try { const r = await fetch('../content/lectures.json'); LECS = r.ok ? (await r.json()).lectures : []; } catch { LECS = []; }
  }
  return LECS;
}
const points = L => L.sections.flatMap(s => s.points);
const hasReel = id => (globalThis.__Y2S2_REELS__?.reels || []).some(r => r.lecture === id);
const heard = () => new Set(store.prefs.lecHeard || []);
const markHeard = (L, pt) => { const h = heard(); h.add(`${L.id}/${pt.id}`); store.setPref('lecHeard', [...h]); };
const prefs = () => ({ rate: 1, voice: true, on: true, ...(store.prefs.lecture || {}) });
const setPrefs = patch => store.setPref('lecture', { ...prefs(), ...patch });

/* ----------------------------------- PDF ---------------------------------- */
// One PDF per lecture, loaded once: from its raw URL on GitHub, else a copy the user picks (kept in IndexedDB).
// Pages are rendered once to image URLs and shared by the rail, the visuals and the lightbox.

const PDF = {};  // source -> { state: 'loading'|'ready'|'failed', doc, bytes, pages: Map(n -> url), why }
function pdfLib() {
  const lib = globalThis.pdfjsLib;
  if (!lib) return null;
  if (!lib.GlobalWorkerOptions.workerSrc) {
    const src = document.getElementById('pdfjs-worker')?.textContent;
    lib.GlobalWorkerOptions.workerSrc = src ? URL.createObjectURL(new Blob([src], { type: 'text/javascript' })) : '../vendor/pdfjs/pdf.worker.min.js';
  }
  return lib;
}
const IDB = 'y2s2.lectures';
function idb(mode, fn) {
  return new Promise((res, rej) => {
    let rq;
    try { rq = indexedDB.open(IDB, 1); } catch (e) { rej(e); return; }
    rq.onupgradeneeded = () => rq.result.createObjectStore('pdf');
    rq.onerror = () => rej(rq.error);
    rq.onsuccess = () => { const tx = rq.result.transaction('pdf', mode); const r = fn(tx.objectStore('pdf')); tx.oncomplete = () => res(r?.result); tx.onerror = () => rej(tx.error); };
  });
}
async function openPdf(L, bytes) {
  const lib = pdfLib();
  if (!lib) throw new Error('pdf.js is not in this build');
  const doc = await lib.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
  if (doc.numPages !== L.pages) throw new Error(`that file has ${doc.numPages} pages; ${L.source} has ${L.pages}`);
  return doc;
}
export async function loadPdf(L) {
  const P = PDF[L.source] ||= { state: 'loading', pages: new Map(), waits: new Map() };
  if (P.state === 'ready' || P.busy) return P;
  P.busy = true; P.state = 'loading'; paintStatus(L);
  let bytes = null, why = '';
  try { bytes = new Uint8Array(await idb('readonly', s => s.get(L.source)) || []); if (!bytes.length) bytes = null; } catch { /* no IndexedDB */ }
  if (!bytes) {
    try {
      const r = await fetch(L.url);
      if (!r.ok) throw new Error(`GitHub answered ${r.status}`);
      bytes = new Uint8Array(await r.arrayBuffer());
    } catch (e) { why = `Could not fetch the PDF from GitHub (${e.message || e}). Offline, or the repository is private.`; }
  }
  if (bytes) {
    try { P.doc = await openPdf(L, bytes); P.bytes = bytes; P.state = 'ready'; } catch (e) { why = `The PDF did not open: ${e.message || e}.`; }
  }
  if (P.state !== 'ready') { P.state = 'failed'; P.why = why; }
  P.busy = false;
  paintStatus(L); paintPages(L);
  return P;
}
async function usePickedFile(L, file) {
  const P = PDF[L.source] ||= { state: 'loading', pages: new Map(), waits: new Map() };
  const bytes = new Uint8Array(await file.arrayBuffer());
  try {
    P.doc = await openPdf(L, bytes); P.bytes = bytes; P.state = 'ready'; P.why = '';
    try { await idb('readwrite', s => s.put(bytes, L.source)); } catch { /* kept for this visit only */ }
  } catch (e) { P.state = 'failed'; P.why = `That file is not ${esc(L.source)}: ${e.message || e}.`; }
  paintStatus(L); paintPages(L);
}
// The page as an image URL, rendered once at about 1100 px wide (sharp in the lightbox too).
export function pageURL(L, n) {
  const P = PDF[L.source];
  if (!P || P.state !== 'ready') return Promise.resolve(null);
  if (P.pages.has(n)) return Promise.resolve(P.pages.get(n));
  if (P.waits.has(n)) return P.waits.get(n);
  const w = (async () => {
    const page = await P.doc.getPage(n);
    const v1 = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: 1100 / v1.width });
    const c = document.createElement('canvas');
    c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    const url = await new Promise(res => c.toBlob(b => res(URL.createObjectURL(b)), 'image/png'));
    P.pages.set(n, url);
    return url;
  })();
  P.waits.set(n, w);
  return w;
}
// Fill every visible <img data-lp="n"> that has no source yet.
let io = null;
function paintPages(L) {
  io?.disconnect();
  io = new IntersectionObserver(es => es.forEach(en => {
    if (!en.isIntersecting) return;
    const img = en.target;
    io.unobserve(img);
    pageURL(L, +img.dataset.lp).then(u => { if (u) { img.src = u; img.closest('.pgimg')?.classList.add('ok'); } });
  }), { rootMargin: '400px' });
  document.querySelectorAll('img[data-lp]').forEach(img => { if (!img.getAttribute('src')) io.observe(img); });
}
function paintStatus(L) {
  const el = document.getElementById('lec-pdf');
  if (!el) return;
  const P = PDF[L.source];
  el.innerHTML = !P || P.state === 'loading' ? `<p class="sm">Loading ${esc(L.source)} from GitHub…</p>`
    : P.state === 'ready' ? `<p class="sm">Slides: ${esc(L.source)}, ${L.pages} pages, rendered from the PDF itself. <a href="${esc(L.view)}" target="_blank" rel="noopener">on GitHub</a></p>`
    : `<p class="sm">${esc(P.why)}</p><label class="lec-pick">Pick your copy of <b>${esc(L.source)}</b><input type="file" accept="application/pdf" data-lec-pick></label>`;
}

/* --------------------------------- render --------------------------------- */

let cur = null;   // { L, play }
export function renderLecture(id) {
  stopSpeech();
  lectures().then(list => {
    if (!id) { cur = null; renderIndex(list); return; }
    const L = list.find(x => x.id === id);
    if (!L) { stage.innerHTML = `<div class="pg"><h1>Lecture not found</h1><p class="lede">No lecture called ${esc(id)}. <a href="#/lectures">All lectures</a></p></div>`; read.innerHTML = ''; dock.innerHTML = ''; return; }
    cur = { L, play: null };
    paint(L);
  });
}
function renderIndex(list) {
  document.body.dataset.read = '';
  stage.innerHTML = `<div class="pg wide"><h1>Lectures</h1>
    <p class="lede">Claude's summary of each lecture, in slide order, beside the slides themselves. Each point plays as a spoken explanation with a visual, cites its pages, and opens them so you can check.</p>
    <ol class="tbl lec-l">${list.map(L => { const n = points(L).length, h = points(L).filter(p => heard().has(`${L.id}/${p.id}`)).length; return `<li><a href="#/lectures/${esc(L.id)}"><b>${esc(L.lecturer)}: ${esc(L.title)}</b></a><span class="sm">${esc(L.module)}, ${L.pages} slides</span><span class="sm">${h ? `${h} of ${plural(n, 'point')} heard` : plural(n, 'point')}</span>${hasReel(L.id) ? `<a class="sm" href="#/lectures/${esc(L.id)}/reel">short summary reel</a>` : ''}</li>`; }).join('')}</ol></div>`;
  read.innerHTML = `<h2>How this works</h2><p class="sm">The summary is Claude's, written from the slides and labelled where it goes beyond them. The slides are rendered from the lecturer's PDF on the Sources branch, so nothing in them is retyped.</p>
    <p class="sm">The voice is your browser's built-in speech; its quality depends on the browser and system (Edge and Safari have the most natural voices). With the voice off, the captions advance on their own.</p>`;
  dock.innerHTML = list[0] ? `<div class="ticket"><p class="sent">${esc(list[0].lecturer)}: ${esc(list[0].title)}.</p><a class="start" href="#/lectures/${esc(list[0].id)}"><span class="tri"></span>Open</a></div>` : '';
}

const BASIS_WORD = { notes: 'from the slides', claude: "Claude's reading" };
function pointHTML(L, pt, n) {
  const h = heard().has(`${L.id}/${pt.id}`);
  const d = pt.drill || {};
  const drills = [
    ...(d.lex || []).map(e => { const x = app.lexById?.get(e); return x ? `<a href="#/lexicon" data-a="lex-show" data-entry="${esc(e)}">${x.nameHTML || esc(x.name)}</a>` : ''; }),
    d.mech && app.mechById?.get(d.mech) ? `<a href="#/learn/${esc(d.mech)}">learn the mechanism</a>` : '',
  ].filter(Boolean);
  return `<article class="lp${h ? ' heard' : ''}" id="lp-${esc(pt.id)}" data-pt="${esc(pt.id)}" data-pages="${pt.slides.join(',')}">
    <header><span class="lp-n">${n}</span><h3>${esc(pt.title)}</h3>
      <button type="button" class="lp-play" data-a="lec-play" data-pt="${esc(pt.id)}" aria-label="Explain: ${esc(pt.title)}"><span class="tri"></span>explain</button></header>
    <p class="lp-t">${pt.text}</p>
    <div class="lv" data-kind="${pt.visual.kind}">${visualHTML(L, pt)}</div>
    <p class="lp-cap" aria-live="off"></p>
    <footer class="lp-f"><span class="lp-pp">${pt.slides.map(p => `<button type="button" class="pchip" data-a="lec-open" data-p="${p}">p${p}</button>`).join('')}</span>
      <span class="lp-b ${pt.basis}">${BASIS_WORD[pt.basis] || esc(pt.basis)}</span>
      ${pt.issue ? `<a class="lp-i" href="#/resolve" title="Open on the resolve page">open question: ${esc((app.content.issues || []).find(i => i.id === pt.issue)?.title || pt.issue)}</a>` : ''}
      ${drills.length ? `<span class="lp-d">practise: ${drills.join(', ')}</span>` : ''}</footer>
    ${pt.claude ? `<p class="lp-c"><b>Claude:</b> ${esc(pt.claude)}</p>` : ''}
  </article>`;
}
function visualHTML(L, pt) {
  const v = pt.visual;
  if (v.kind === 'mech') { const M = app.mechById?.get(v.mech); return M ? mechHTML([M]) : ''; }
  return `<figure class="lslide pgimg" data-a="lec-open" data-p="${v.page}"><img data-lp="${v.page}" alt="Slide ${v.page} of ${esc(L.source)}"><span class="spot" hidden></span><figcaption>p${v.page}</figcaption></figure>`;
}
function paint(L) {
  document.body.dataset.read = 'wide';
  document.body.classList.add('lec-on');
  let n = 0;
  stage.innerHTML = `<div class="pg wide lec"><p class="crumb"><a href="#/lectures">lectures</a></p><h1>${esc(L.lecturer)}: ${esc(L.title)}</h1>
    <p class="lede">${esc(L.note)}${hasReel(L.id) ? ` <a href="#/lectures/${esc(L.id)}/reel">Watch the short summary reel first</a>: the topic as a few ideas, with prediction stops.` : ''}</p>
    ${L.sections.map(s => `<section class="lsec"><h2 class="h2">${esc(s.title)}</h2>${s.points.map(pt => pointHTML(L, pt, ++n)).join('')}</section>`).join('')}
    <p class="sm lec-end">End of ${esc(L.source)}. ${plural(points(L).length, 'point')}, ${L.pages} slides.</p></div>`;
  read.innerHTML = `<div class="rail"><div id="lec-pdf"></div><ol class="rail-l">${Array.from({ length: L.pages }, (_, i) => i + 1).map(p => `<li><figure class="rp pgimg" id="rp-${p}" data-a="lec-open" data-p="${p}" tabindex="0" role="button" aria-label="Open page ${p}"><img data-lp="${p}" alt="Slide ${p}"><figcaption>${p}</figcaption></figure></li>`).join('')}</ol></div>`;
  paintDock();
  paintStatus(L);
  loadPdf(L).then(() => paintPages(L));
  paintPages(L);
  stage.onscroll = () => follow(L);
  // Only a scroll you make yourself (wheel, touch, keys) pauses the rail's following.
  const mine = () => { railTouched = Date.now(); railAuto = false; };
  read.onwheel = mine; read.ontouchmove = mine; read.onkeydown = mine;
  read.onchange = e => { if (e.target.matches('[data-lec-pick]') && e.target.files[0]) usePickedFile(L, e.target.files[0]); };
  follow(L);
}

/* ------------------------- rail follows the summary ------------------------ */
// The point nearest the top third of the summary is "current": its pages are marked in the rail, and the rail
// scrolls to the first of them unless you scrolled the rail yourself in the last few seconds.
let railTouched = 0, railAuto = false, lastPt = '';
function follow(L) {
  if (cur?.play) return;  // while playing, the player drives the rail
  const line = stage.getBoundingClientRect().top + stage.clientHeight * 0.33;
  let best = null;
  for (const el of stage.querySelectorAll('.lp')) { if (el.getBoundingClientRect().top <= line) best = el; else break; }
  best ||= stage.querySelector('.lp');
  if (!best || best.dataset.pt === lastPt) return;
  lastPt = best.dataset.pt;
  markRail(best.dataset.pages.split(',').map(Number));
}
function markRail(pages, focus = pages[0]) {
  read.querySelectorAll('.rp.cited').forEach(f => f.classList.remove('cited'));
  pages.forEach(p => document.getElementById(`rp-${p}`)?.classList.add('cited'));
  if (Date.now() - railTouched < 4000) return;
  const f = document.getElementById(`rp-${focus}`);
  if (!f) return;
  railAuto = true;
  const head = document.getElementById('lec-pdf')?.offsetHeight || 0;
  read.scrollTo({ top: read.scrollTop + f.getBoundingClientRect().top - read.getBoundingClientRect().top - head - 8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  clearTimeout(markRail.h);
  const done = () => { railAuto = false; read.removeEventListener('scrollend', done); };
  read.addEventListener('scrollend', done);
  markRail.h = setTimeout(done, 2500);
}

/* --------------------------------- player ---------------------------------- */
// A point's narration is a list of segments; segment i puts its visual in state i. Speech is the browser's
// speechSynthesis; with no voice (or the voice off) each segment is shown for its reading time instead.

const synth = () => globalThis.speechSynthesis;
let tick = null;
function stopSpeech() {
  clearTimeout(tick);
  try { synth()?.cancel(); } catch { /* no speech */ }
  if (cur?.play) { setVisual(cur.play.pt, null); cur.play.el?.classList.remove('playing'); cur.play = null; }
}
function voice() {
  const vs = synth()?.getVoices?.() || [];
  const en = vs.filter(v => /^en(-|_|$)/i.test(v.lang));
  const score = v => (/natural|neural|premium|enhanced/i.test(v.name) ? 4 : 0) + (/en-GB/i.test(v.lang) ? 2 : 0) + (/google|microsoft|samantha|daniel|serena/i.test(v.name) ? 1 : 0);
  return en.sort((a, b) => score(b) - score(a))[0] || null;
}
function play(ptId, seg = 0) {
  const L = cur?.L;
  if (!L) return;
  const pt = points(L).find(p => p.id === ptId);
  if (!pt) return;
  stopSpeech();
  const el = document.getElementById(`lp-${pt.id}`);
  el?.classList.add('playing');
  cur.play = { pt, seg, el, paused: false };
  el?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  lastPt = pt.id;
  railTouched = 0;
  markRail(pt.slides, pt.visual.page || pt.slides[0]);
  runSeg();
}
function runSeg() {
  const p = cur?.play;
  if (!p) return;
  const { pt, seg } = p;
  if (seg >= pt.say.length) { finish(); return; }
  setVisual(pt, seg);
  const text = pt.say[seg];
  caption(p, text, -1);
  paintDock();
  const { rate, voice: on } = prefs();
  const S = synth(), v = on && S ? voice() : null;
  const next = () => { if (cur?.play === p && !p.paused) { p.seg++; runSeg(); } };
  if (v) {
    const u = new SpeechSynthesisUtterance(text);
    u.voice = v; u.lang = v.lang; u.rate = rate;
    u.onboundary = e => { if (e.name === 'word' || e.charIndex != null) caption(p, text, e.charIndex); };
    u.onend = () => { if (p.utt === u) next(); };
    u.onerror = e => { if (p.utt === u && e.error !== 'interrupted' && e.error !== 'canceled') timed(p, text, next); };
    p.utt = u;
    S.cancel(); S.speak(u);
  } else timed(p, text, next);
}
function timed(p, text, next) {
  p.utt = null;
  const ms = Math.max(2200, (text.split(/\s+/).length / 2.7) * 1000 / prefs().rate);
  clearTimeout(tick); tick = setTimeout(next, ms);
}
function finish() {
  const p = cur.play, L = cur.L;
  markHeard(L, p.pt);
  p.el?.classList.add('heard');
  const list = points(L), i = list.indexOf(p.pt);
  stopSpeech();
  if (prefs().on && list[i + 1]) play(list[i + 1].id);
  else paintDock();
}
function caption(p, text, at) {
  const c = p.el?.querySelector('.lp-cap');
  if (!c) return;
  if (at < 0) { c.textContent = text; return; }
  const end = text.slice(at).search(/\s|$/) + at;
  c.innerHTML = `${esc(text.slice(0, at))}<mark>${esc(text.slice(at, end))}</mark>${esc(text.slice(end))}`;
}

/* -------------------------------- visuals ---------------------------------- */
// state null = at rest (everything shown). Mechanism: state 0 = structures only; state k = step k's arrows drawn
// (earlier steps kept, later ones dimmed); one past the last step = the end. Slide: state k = spotlight box k.
function setVisual(pt, k) {
  const box = document.querySelector(`#lp-${CSS.escape(pt.id)} .lv`);
  if (!box) return;
  if (pt.visual.kind === 'mech') {
    const steps = [...box.querySelectorAll('.mech-step:not(.mech-end)')], end = box.querySelector('.mech-end');
    steps.forEach((f, i) => {
      const on = k == null || i < k, now = k != null && i === k - 1;
      f.classList.toggle('dim', k != null && i >= k);
      f.classList.toggle('now', now);
      f.querySelectorAll('.ar').forEach(a => {
        a.classList.toggle('off', !on);
        if (now) { a.querySelectorAll('path').forEach(pa => pa.setAttribute('pathLength', '1')); a.classList.remove('draw'); void a.getBoundingClientRect(); a.classList.add('draw'); }
        else if (k == null) a.classList.remove('draw');
      });
    });
    if (end) { end.classList.toggle('dim', k != null && k <= steps.length); end.classList.toggle('now', k != null && k > steps.length); }
    box.querySelector('.mech-row')?.classList.toggle('stepping', k != null);
    const f = k != null && (k > steps.length ? end : steps[k - 1]);
    if (f) { const row = box.querySelector('.mech-row'); row?.scrollTo({ left: f.offsetLeft - row.offsetLeft - 24, behavior: 'smooth' }); }
    return;
  }
  const spot = box.querySelector('.spot');
  const b = k == null ? null : pt.visual.boxes[k];
  if (!spot) return;
  if (!b) { spot.hidden = true; return; }
  spot.hidden = false;
  Object.assign(spot.style, { left: `${b[0] * 100}%`, top: `${b[1] * 100}%`, width: `${b[2] * 100}%`, height: `${b[3] * 100}%` });
}

/* --------------------------------- lightbox -------------------------------- */
function openPage(p) {
  const L = cur?.L;
  if (!L) return;
  closeBox();
  const P = PDF[L.source];
  const el = document.createElement('div');
  el.className = 'lbox'; el.id = 'lbox';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', `Slide ${p}`);
  el.innerHTML = `<div class="lbox-in"><header><span><b>${esc(L.source)}</b>, page ${p} of ${L.pages}</span>
      <span class="lbox-a"><button type="button" data-lb="-1" ${p <= 1 ? 'disabled' : ''}>← previous</button><button type="button" data-lb="1" ${p >= L.pages ? 'disabled' : ''}>next →</button>
      ${P?.bytes ? `<button type="button" data-lb="orig">open the original PDF at p${p}</button>` : ''}<a href="${esc(L.view)}" target="_blank" rel="noopener">the file on GitHub</a>
      <button type="button" data-lb="x" class="lbox-x">close</button></span></header>
    <div class="lbox-pg pgimg"><img data-lbp="${p}" alt="Slide ${p}">${P?.state === 'ready' ? '' : `<p class="sm">${esc(P?.why || 'The PDF is still loading.')}</p>`}</div>
    <p class="sm">Cited by: ${points(L).filter(pt => pt.slides.includes(p)).map(pt => `<button type="button" class="link" data-lb="pt" data-pt="${esc(pt.id)}">${esc(pt.title)}</button>`).join('; ') || 'no point (read it for context)'}.</p></div>`;
  document.body.appendChild(el);
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-lb]');
    if (!b) { if (e.target === el) closeBox(); return; }
    const a = b.dataset.lb;
    if (a === 'x') closeBox();
    else if (a === 'orig') openOriginal(L, p);
    else if (a === 'pt') { closeBox(); document.getElementById(`lp-${b.dataset.pt}`)?.scrollIntoView({ block: 'start' }); }
    else openPage(p + +a);
  });
  pageURL(L, p).then(u => { const img = el.querySelector('img'); if (u && img) { img.src = u; img.parentElement.classList.add('ok'); } });
  el.querySelector('.lbox-x')?.focus();
}
const closeBox = () => document.getElementById('lbox')?.remove();
// The original file, not our rendering: the PDF bytes as a blob, opened in the browser's own viewer at the page.
function openOriginal(L, p) {
  const P = PDF[L.source];
  if (!P?.bytes) return;
  P.blob ||= URL.createObjectURL(new Blob([P.bytes], { type: 'application/pdf' }));
  window.open(`${P.blob}#page=${p}`, '_blank', 'noopener');
}

/* ---------------------------------- dock ----------------------------------- */
const RATES = [0.8, 1, 1.15, 1.3, 1.5];
function paintDock() {
  if (!cur?.L) return;
  const p = cur.play, pr = prefs();
  const list = points(cur.L), next = list.find(x => !heard().has(`${cur.L.id}/${x.id}`)) || list[0];
  const noVoice = !synth() || !(synth().getVoices?.() || []).length;
  dock.innerHTML = `<div class="ticket lec-dock"><p class="sent">${p ? `${p.paused ? 'Paused' : 'Playing'}: <b>${esc(p.pt.title)}</b>, ${p.seg + 1 > p.pt.say.length ? p.pt.say.length : p.seg + 1} of ${p.pt.say.length}.` : `Next: <b>${esc(next.title)}</b>.`}</p>
    <span class="lec-ctl">
      ${p ? `<button type="button" data-a="lec-seg" data-d="-1" aria-label="Previous sentence">⏮</button><button type="button" data-a="lec-pause">${p.paused ? 'resume' : 'pause'}</button><button type="button" data-a="lec-seg" data-d="1" aria-label="Next sentence">⏭</button><button type="button" data-a="lec-stop">stop</button>`
    : `<button type="button" class="start" data-a="lec-play" data-pt="${esc(next.id)}"><span class="tri"></span>Play</button>`}
      <button type="button" data-a="lec-rate" title="Speech rate">${pr.rate}×</button>
      <button type="button" data-a="lec-voice" aria-pressed="${pr.voice}" title="${noVoice ? 'This browser has no speech voice: captions only' : 'Speak the narration'}">voice ${pr.voice && !noVoice ? 'on' : 'off'}</button>
      <button type="button" data-a="lec-on" aria-pressed="${pr.on}" title="Go on to the next point when one ends">${pr.on ? 'keeps going' : 'one point at a time'}</button>
    </span></div>`;
}

export const lectureActions = {
  'lec-play': el => play(el.dataset.pt),
  'lec-stop': () => { stopSpeech(); paintDock(); },
  'lec-pause': () => {
    const p = cur?.play; if (!p) return;
    p.paused = !p.paused;
    if (p.paused) { clearTimeout(tick); if (p.utt) { try { synth().pause(); } catch { /* */ } } }
    else if (p.utt && synth()?.paused) synth().resume();
    else runSeg();
    paintDock();
  },
  'lec-seg': el => { const p = cur?.play; if (!p) return; p.paused = false; p.seg = Math.max(0, p.seg + +el.dataset.d); p.utt = null; try { synth()?.cancel(); } catch { /* */ } clearTimeout(tick); runSeg(); },
  'lec-rate': () => { const r = prefs().rate; setPrefs({ rate: RATES[(RATES.indexOf(r) + 1) % RATES.length] }); paintDock(); },
  'lec-voice': () => { setPrefs({ voice: !prefs().voice }); const p = cur?.play; if (p) { p.utt = null; try { synth()?.cancel(); } catch { /* */ } runSeg(); } else paintDock(); },
  'lec-on': () => { setPrefs({ on: !prefs().on }); paintDock(); },
  'lec-open': el => openPage(+el.dataset.p),
};
// Keys on the lecture page: space plays or pauses, Escape closes the lightbox, ←/→ step pages in it.
export function lectureKey(e, typing) {
  if (ui.page !== 'lectures' || typing) return false;
  const box = document.getElementById('lbox');
  if (box) {
    if (e.key === 'Escape') { closeBox(); return true; }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { box.querySelector(`[data-lb="${e.key === 'ArrowLeft' ? -1 : 1}"]:not([disabled])`)?.click(); return true; }
    return false;
  }
  if (e.key === ' ' && cur?.L) { e.preventDefault(); if (cur.play) lectureActions['lec-pause'](); else dock.querySelector('[data-a="lec-play"]')?.click(); return true; }
  if (e.key === 'Enter' && e.target.matches?.('.rp')) { openPage(+e.target.dataset.p); return true; }
  return false;
}
export function leaveLecture() { stopSpeech(); closeBox(); document.body.classList.remove('lec-on'); stage.onscroll = null; read.onwheel = null; read.ontouchmove = null; read.onkeydown = null; read.onchange = null; }
// Voices load asynchronously in Chrome: repaint the dock when they arrive.
try { globalThis.speechSynthesis?.addEventListener?.('voiceschanged', () => { if (ui.page === 'lectures') paintDock(); }); } catch { /* no speech */ }
