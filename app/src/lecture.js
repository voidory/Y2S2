// Lectures: Claude's summary of a lecture, organised by idea (not slide order), every claim citing its slides.
// The slides are the lecturer's PDF itself (the Sources branch), rendered here by pdf.js: a citation opens its slide,
// the rail beside the summary shows every slide (those the paragraph in view cites are marked), and "original" opens
// the PDF at that page. The spoken, illustrated version is the reel (reel.js). Content: app/content/lectures.json
// (tools/build_lectures.py checks every citation, mechanism and link, and that every slide is cited or skipped).

import { app, currentModule, dock, esc, hooks, mechHTML, plural, read, stage, ui } from './core.js';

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
// What a lecture holds, for the index and the page's last line: the map's ideas and claims when it has one.
const counts = L => { const N = L.map?.nodes; if (!N) return `${plural(L.sections.length, 'idea')}, ${plural(points(L).length, 'paragraph')}`; const c = k => N.filter(n => n.kind === k).length; return [plural(c('idea'), 'idea'), plural(c('claim'), 'claim'), c('derive') && plural(c('derive'), 'derivation')].filter(Boolean).join(', '); };
const hasReel = id => (globalThis.__Y2S2_REELS__?.reels || []).some(r => r.lecture === id);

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
    // the folded strip hides the images, so the rail's figures are watched (a number in view renders its slide, and
    // pulling the strip out then shows thumbnails at once)
    const img = en.target.matches('img') ? en.target : en.target.querySelector('img[data-lp]');
    io.unobserve(en.target);
    pageURL(L, +img.dataset.lp).then(u => { if (u) { img.src = u; img.closest('.pgimg')?.classList.add('ok'); } });
  }), { rootMargin: '400px' });
  document.querySelectorAll('img[data-lp]').forEach(img => { if (!img.getAttribute('src')) io.observe(img.closest('.rp') || img); });
}
function paintStatus(L) {
  const el = document.getElementById('lec-pdf');
  if (!el) return;
  const P = PDF[L.source];
  el.innerHTML = !P || P.state === 'loading' ? `<p class="sm">Loading ${esc(L.source)} from GitHub…</p>`
    : P.state === 'ready' ? `<p class="sm">Slides: ${esc(L.source)}, ${L.pages} pages, rendered from the PDF itself. <a href="${esc(L.view)}" target="_blank" rel="noopener">on GitHub</a></p>`
    : `<p class="sm">${esc(P.why)}</p><label class="lec-pick">Pick your copy of <b>${esc(L.source)}</b><input type="file" accept="application/pdf" data-lec-pick></label>`;
  read.classList.toggle('need', P?.state === 'failed');
}

/* --------------------------------- render --------------------------------- */

let cur = null;   // { L }
export function renderLecture(id) {
  lectures().then(list => {
    if (!id) { cur = null; const code = currentModule()?.code; renderIndex(list.filter(L => !code || L.module === code)); return; }
    const L = list.find(x => x.id === id);
    if (!L) { stage.innerHTML = `<div class="pg"><h1>Lecture not found</h1><p class="lede">No lecture called ${esc(id)}. <a href="#/lectures">All lectures</a></p></div>`; read.innerHTML = ''; dock.innerHTML = ''; return; }
    cur = { L };
    paint(L);
  });
}
function renderIndex(list) {
  document.body.dataset.read = '';
  stage.innerHTML = `<div class="pg wide"><h1>Lectures</h1>
    <p class="lede">Claude's summary of each lecture, organised by idea. Every claim cites the slides it rests on, and a citation opens the slide itself, so you can check.</p>
    <ol class="tbl lec-l">${list.map(L => `<li><a href="#/lectures/${esc(L.id)}"><b>${esc(L.lecturer)}: ${esc(L.title)}</b></a><span class="sm">${esc(L.module)}, ${L.pages} slides</span><span class="sm">${counts(L)}</span>${hasReel(L.id) ? '<span class="sm">outline with figures and narration</span>' : L.map ? '<span class="sm">outline with derivations to write</span>' : ''}</li>`).join('')}</ol></div>`;
  read.innerHTML = `<h2>How this works</h2><p class="sm">Each lecture is an outline in Claude's words: ideas, then the claims under each, then details you open when you need them. Every claim cites the slides it rests on, and a number opens the slide itself (rendered from the lecturer's PDF, so nothing is retyped). Lines that go beyond the slides are labelled.</p>
    <p class="sm">Organic lectures draw each reaction (RDKit) with its curved-arrow mechanism to step through, and ask you to predict before you read on; Ito Topic 5 also has a narrated tour. Physical ones have derivations to write yourself and quick checks on what the equations say. Mark your grasp and poke anything unclear: Claude reshapes the outline from your pokes.</p>`;
  dock.innerHTML = list[0] ? `<div class="ticket"><p class="sent">${esc(list[0].lecturer)}: ${esc(list[0].title)}.</p><a class="start" href="#/lectures/${esc(list[0].id)}"><span class="tri"></span>Open</a></div>` : '';
}

// [[8]] or [[15, 16]] in the text: one button per slide.
export const cites = t => t.replace(/\[\[([0-9,\s]+)\]\]/g, (_, c) => `<span class="cites">${c.split(/[,\s]+/).filter(Boolean).map(n => `<button type="button" class="pchip" data-a="lec-open" data-p="${+n}" aria-label="Slide ${+n}">${+n}</button>`).join('')}</span>`);
const BASIS_WORD = { notes: 'from the slides', claude: "Claude's reading" };
function pointHTML(L, pt) {
  const d = pt.drill || {};
  const drills = [
    ...(d.lex || []).map(e => { const x = app.lexById?.get(e); return x ? `<a href="#/lexicon" data-a="lex-show" data-entry="${esc(e)}">${x.nameHTML || esc(x.name)}</a>` : ''; }),
    d.mech && app.mechById?.get(d.mech) ? `<a href="#/learn/${esc(d.mech)}">learn the mechanism</a>` : '',
  ].filter(Boolean);
  const mechs = [pt.mech, ...(pt.also || [])].map(m => app.mechById?.get(m)).filter(Boolean);
  const issue = pt.issue && (app.content.issues || []).find(i => i.id === pt.issue);
  return `<article class="lp" id="lp-${esc(pt.id)}" data-pt="${esc(pt.id)}" data-pages="${pt.slides.join(',')}">
    <h3>${esc(pt.title)}</h3>
    <p class="lp-t">${cites(pt.text)}</p>
    ${mechs.length ? `<details class="lv"><summary>the mechanism${mechs.length > 1 ? 's' : ''}, drawn</summary>${mechHTML(mechs)}</details>` : ''}
    <footer class="lp-f"><span class="lp-b ${pt.basis}">${BASIS_WORD[pt.basis] || esc(pt.basis)}</span>
      ${pt.why && hasReel(L.id) ? `<a class="lp-w" href="#/lectures/${esc(L.id)}/reel/${esc(pt.why)}">why, in depth</a>` : ''}
      ${issue ? `<a class="lp-i" href="#/resolve" title="Open on the resolve page">open question: ${esc(issue.title || pt.issue)}</a>` : ''}
      ${drills.length ? `<span class="lp-d">practice: ${drills.join(', ')}</span>` : ''}</footer>
    ${pt.claude ? `<p class="lp-c"><b>Claude:</b> ${esc(pt.claude)}</p>` : ''}
  </article>`;
}
function paint(L) {
  document.body.dataset.read = 'wide';
  document.body.classList.add('lec-on');
  const skipped = Object.entries(L.uncited || {});
  // With a lecture map the page is the outline (outline.js): ideas → claims → details, each opened on demand.
  const OL = hooks.outline?.outlineFor(L) ? hooks.outline : null;
  stage.innerHTML = `<div class="pg wide lec"><p class="crumb"><a href="#/lectures">lectures</a></p><h1>${esc(L.lecturer)}: ${esc(L.title)}</h1>
    <p class="lede">${esc(L.note)}</p>
    ${OL ? OL.outlineHTML(L) : `<p class="lec-go"><button type="button" class="link" data-a="lec-open" data-p="1">all ${L.pages} slides</button></p>
    <ol class="lec-toc">${L.sections.map(s => `<li><a href="#lsec-${esc(s.id)}" data-a="lec-sec" data-s="${esc(s.id)}">${esc(s.title)}</a></li>`).join('')}</ol>
    ${L.sections.map(s => `<section class="lsec" id="lsec-${esc(s.id)}"><h2 class="h2">${esc(s.title)}</h2><p class="lsec-g">${esc(s.gist)} <span class="lp-b claude">Claude's framing</span></p>${s.points.map(pt => pointHTML(L, pt)).join('')}</section>`).join('')}`}
    <p class="sm lec-end">${counts(L)}, from ${L.pages} slides of ${esc(L.source)}.${skipped.length ? ` Not cited: ${skipped.map(([n, why]) => `slide ${n} (${esc(why)})`).join('; ')}.` : ''}</p></div>`;
  read.innerHTML = `<div class="rail"><div class="rail-top"><button type="button" class="rail-tog" data-a="lec-pin" aria-pressed="${pinned()}" title="Keep the slides open (S)">${pinned() ? '‹ fold' : '›'}</button><div id="lec-pdf"></div></div><ol class="rail-l">${Array.from({ length: L.pages }, (_, i) => i + 1).map(p => `<li><figure class="rp pgimg" id="rp-${p}" data-a="lec-open" data-p="${p}" tabindex="0" role="button" aria-label="Open slide ${p}"><img data-lp="${p}" alt="Slide ${p}"><figcaption>${p}</figcaption></figure></li>`).join('')}</ol></div>`;
  dock.innerHTML = `<div class="ticket"><p class="sent">Every number opens its slide.</p><span class="lec-ctl"><button type="button" data-a="lec-open" data-p="1">all slides</button></span></div>`;
  OL?.outlineAfter();
  paintStatus(L);
  loadPdf(L).then(() => paintPages(L));
  paintPages(L);
  stage.onscroll = () => follow(L);
  // Only a scroll you make yourself (wheel, touch, keys) pauses the rail's following.
  const mine = () => { railTouched = Date.now(); };
  read.onwheel = mine; read.ontouchmove = mine; read.onkeydown = mine;
  read.onchange = e => { if (e.target.matches('[data-lec-pick]') && e.target.files[0]) usePickedFile(L, e.target.files[0]); };
  strip();
  follow(L);
}

/* ------------------------------ the slide strip ----------------------------- */
// User, 8 Dec: the slides on the left, small unless wanted. On a wide screen the rail is a strip of slide numbers
// (the slides the claim or paragraph in view cites are marked, so the strip still says where you are). A mouse resting
// on it for a moment pulls it out over the text as thumbnails (a hover delay, so crossing it on the way to the text
// does nothing); leaving folds it back after a grace period. "›" or S keeps it out (a column, not an overlay); a
// number opens its slide either way. Touch never pulls it out by hover: tap a number, or the pin.
// Pulling out and folding keep the slide under the pointer (or the first one in view) where it was.
const PIN = 'y2s2.railPin';
const pinned = () => { try { return localStorage.getItem(PIN) === '1'; } catch { return false; } };
let tIn = 0, tOut = 0, px = 0, py = 0;
function anchored(fn) {
  const el = document.elementFromPoint(px, py)?.closest?.('.rp') || [...read.querySelectorAll('.rp')].find(f => f.getBoundingClientRect().bottom > read.getBoundingClientRect().top + 40);
  const y = el?.getBoundingClientRect().top;
  fn();
  if (el) read.scrollTop += el.getBoundingClientRect().top - y;
}
const setOut = on => { if (document.body.classList.contains('rail-out') !== on) anchored(() => document.body.classList.toggle('rail-out', on)); };
function setPin(on) {
  try { localStorage.setItem(PIN, on ? '1' : '0'); } catch { /* this visit only */ }
  document.body.classList.toggle('rail-pin', on);
  setOut(on);
  const b = read.querySelector('.rail-tog');
  if (b) { b.setAttribute('aria-pressed', on); b.textContent = on ? '‹ fold' : '›'; }
}
function strip() {
  document.body.classList.toggle('rail-pin', pinned());
  document.body.classList.toggle('rail-out', pinned());
  read.onpointermove = e => { px = e.clientX; py = e.clientY; };
  read.onpointerenter = e => {
    if (e.pointerType !== 'mouse' || innerWidth <= 760) return;
    px = e.clientX; py = e.clientY; clearTimeout(tOut);
    tIn = setTimeout(() => setOut(true), 220);
  };
  read.onpointerleave = e => {
    if (e.pointerType !== 'mouse') return;
    clearTimeout(tIn);
    if (!pinned()) tOut = setTimeout(() => setOut(false), 350);
  };
  // a slide chip in the text lights its number in the strip
  stage.onpointerover = e => { const c = e.target.closest?.('.pchip'); read.querySelectorAll('.rp.hot').forEach(f => f.classList.remove('hot')); if (c) document.getElementById(`rp-${c.dataset.p}`)?.classList.add('hot'); };
}

/* ------------------------- rail follows the summary ------------------------ */
// The paragraph nearest the top third of the summary is "current": the slides it cites are marked in the rail, and
// the rail scrolls to the first of them unless you scrolled the rail yourself in the last few seconds.
let railTouched = 0, lastPt = '';
function follow() {
  const line = stage.getBoundingClientRect().top + stage.clientHeight * 0.33;
  let best = null;
  // a summary paragraph (.lp) or an open outline claim (.ol-c.on: the slides its own text cites)
  for (const el of stage.querySelectorAll('.lp, .ol-c.on')) { if (el.getBoundingClientRect().top <= line) best = el; else break; }
  best ||= stage.querySelector('.lp, .ol-c.on');
  const pages = !best ? [] : best.dataset.pages ? best.dataset.pages.split(',').map(Number) : [...best.querySelectorAll(':scope > .ol-b > .ol-tx .pchip')].map(c => +c.dataset.p);
  const k = best ? best.dataset.pt || best.id : '';
  if (!best || !pages.length || k === lastPt) return;
  lastPt = k;
  markRail(pages);
}
function markRail(pages, focus = pages[0]) {
  read.querySelectorAll('.rp.cited').forEach(f => f.classList.remove('cited'));
  pages.forEach(p => document.getElementById(`rp-${p}`)?.classList.add('cited'));
  if (Date.now() - railTouched < 4000 || innerWidth <= 760) return;
  const f = document.getElementById(`rp-${focus}`);
  if (!f) return;
  const head = document.getElementById('lec-pdf')?.offsetHeight || 0;
  read.scrollTo({ top: read.scrollTop + f.getBoundingClientRect().top - read.getBoundingClientRect().top - head - 8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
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
  const by = points(L).filter(pt => pt.slides.includes(p)), skip = L.uncited?.[p];
  el.innerHTML = `<div class="lbox-in"><header><span>Slide <b>${p}</b> of ${L.pages}</span><button type="button" data-lb="x" class="lbox-x">close ✕</button></header>
    <div class="lbox-pg pgimg"><img data-lbp="${p}" alt="Slide ${p} of ${esc(L.source)}">${P?.state === 'ready' ? '' : `<p class="sm">${esc(P?.why || 'The PDF is still loading.')}</p>`}</div>
    <nav class="lbox-nav"><button type="button" data-lb="-1" ${p <= 1 ? 'disabled' : ''}>← previous</button><button type="button" data-lb="1" ${p >= L.pages ? 'disabled' : ''}>next →</button></nav>
    <p class="sm lbox-by">${by.length ? `Cited by: ${by.map(pt => `<button type="button" class="link" data-lb="pt" data-pt="${esc(pt.id)}">${esc(pt.title)}</button>`).join('; ')}.` : skip ? `Not cited: ${esc(skip)}.` : 'Not cited in the summary.'}</p>
    <p class="sm lbox-o">${esc(L.source)} · ${P?.bytes ? `<button type="button" class="link" data-lb="orig">open the original at this page</button> · ` : ''}<a href="${esc(L.view)}" target="_blank" rel="noopener">the file on GitHub</a></p></div>`;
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
  // swipe left or right on the slide to step (phones)
  let x0 = null;
  const pg = el.querySelector('.lbox-pg');
  pg.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  pg.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) el.querySelector(`[data-lb="${dx < 0 ? 1 : -1}"]:not([disabled])`)?.click(); });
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

export const lectureActions = {
  'lec-open': el => openPage(+el.dataset.p),
  'lec-pin': () => setPin(!pinned()),
  'lec-sec': el => document.getElementById(`lsec-${el.dataset.s}`)?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }),
};
// Keys on the lecture page: Escape closes the slide viewer, ←/→ step slides in it.
export function lectureKey(e, typing) {
  if (ui.page !== 'lectures' || typing) return false;
  const box = document.getElementById('lbox');
  if (box) {
    if (e.key === 'Escape') { closeBox(); return true; }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { box.querySelector(`[data-lb="${e.key === 'ArrowLeft' ? -1 : 1}"]:not([disabled])`)?.click(); return true; }
    return false;
  }
  if (e.key === 'Enter' && e.target.matches?.('.rp')) { openPage(+e.target.dataset.p); return true; }
  if ((e.key === 's' || e.key === 'S') && !e.metaKey && !e.ctrlKey && !e.altKey && innerWidth > 760) { setPin(!pinned()); return true; }
  return false;
}
export function leaveLecture() { hooks.outline?.leaveOutline(); closeBox(); document.body.classList.remove('lec-on', 'rail-out', 'rail-pin'); clearTimeout(tIn); clearTimeout(tOut); read.classList.remove('need'); read.onpointerenter = read.onpointerleave = read.onpointermove = null; stage.onpointerover = null; stage.onscroll = null; read.onwheel = null; read.ontouchmove = null; read.onkeydown = null; read.onchange = null; }
