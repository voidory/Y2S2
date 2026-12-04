/* Index: the course as living type.
   Category width = audited marks. Family weight = mastery (hairline when untouched, black when mastered).
   Everything shown comes from window.DATA; progress is DATA.sample (made up) plus answers given on this page. */
(function () {
  'use strict';
  const D = window.DATA;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => RM.matches;
  const phone = () => innerWidth <= 760;
  const EASE = 'cubic-bezier(.2,.7,.1,1)', EASE_IO = 'cubic-bezier(.65,0,.35,1)';
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const strip = (h) => { const d = document.createElement('div'); d.innerHTML = h; $$('.katex-mathml', d).forEach((x) => x.remove()); return d.textContent.replace(/\s+/g, ' ').trim(); };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('index2.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('index2.' + k, JSON.stringify(v)); } catch (e) { /* private mode: fine */ } },
  };
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  const rng = (seed) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const say = (t) => { const l = $('#live'); l.textContent = ''; requestAnimationFrame(() => { l.textContent = t; }); };

  const SVG = {
    arrow: '<svg class="ar" viewBox="0 0 26 12" aria-hidden="true"><path d="M1 6H24M18.5 1.2 24 6 18.5 10.8"/></svg>',
    eq: '<svg class="ar eq" viewBox="0 0 26 12" aria-hidden="true"><path d="M1 4.3H24L19.5 1M25 7.7H2L6.5 11"/></svg>',
    tri: '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 .8 9.4 5 1.5 9.2Z"/></svg>',
    yes: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8.6 6.2 12.6 14 3.4"/></svg>',
    no: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3 13 13M13 3 3 13"/></svg>',
    chev: '<svg class="chev" viewBox="0 0 14 14" aria-hidden="true"><path d="M5 2.5 9.5 7 5 11.5"/></svg>',
    back: '<svg viewBox="0 0 16 12" width="16" height="12" aria-hidden="true"><path d="M15 6H2M6.5 1.5 2 6l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
    slip: '<svg viewBox="0 0 12 11" width="11" height="10" aria-hidden="true" style="vertical-align:-1px"><path d="M6 1 11 10H1Z" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
  };
  // Set a plain string as type: escape it and draw its arrows (their stroke follows the word's weight).
  const ts = (s) => esc(s)
    .replace(/\s*→\s*/g, ' <span class="arw">' + SVG.arrow + '<span class="vh">→</span></span> ')
    .replace(/\s*⇌\s*/g, ' <span class="arw">' + SVG.eq + '<span class="vh">⇌</span></span> ')
    .trim();

  /* ------------------------------------------------------------------ model */
  const LET = 'ABCDE';
  const entryById = Object.fromEntries(D.cm2031.entries.map((e) => [e.id, e]));
  const M = {};
  (function build31() {
    const a = D.cm2031, cm = Object.fromEntries(a.chunks.map((c) => [c.id, c.marks]));
    M.cm2031 = {
      code: 'CM2031', unitWord: 'family', unitsWord: 'families',
      groups: a.categories.map((c, gi) => {
        const fams = a.families.filter((f) => f.cat === c.id);
        const ch = new Set(); fams.forEach((f) => f.chunks.forEach((x) => ch.add(x)));
        return {
          id: c.id, letter: LET[gi], name: c.name, arrow: c.arrow, blurb: c.blurb,
          marks: [...ch].reduce((s, x) => s + (cm[x] || 0), 0), chunks: [...ch],
          units: fams.map((f, i) => ({ id: f.id, g: c.id, code: LET[gi] + (i + 1), name: f.name, arrow: f.arrow, marks: f.marks, note: f.note, chunks: f.chunks, q: f.entries.length * 2, entries: f.entries, sample: f.sample })),
        };
      }),
    };
  })();
  (function build41() {
    const b = D.cm2041;
    M.cm2041 = {
      code: 'CM2041', unitWord: 'chunk', unitsWord: 'chunks',
      groups: b.areas.map((ar) => {
        const ch = b.chunks.filter((c) => c.area === ar.id);
        return {
          id: ar.id, letter: ar.id, name: ar.name, arrow: null, blurb: null, marks: ch.reduce((s, c) => s + c.marks, 0),
          units: ch.map((c) => ({ id: c.id, g: ar.id, code: c.id, name: c.name, arrow: c.kind, marks: c.marks, note: c.blurb, q: c.items.length, items: c.items, sample: c.sample })),
        };
      }),
    };
  })();
  const MODS = ['cm2031', 'cm2041'];
  for (const mod of MODS) {
    const mm = M[mod];
    mm.max = Math.max(...mm.groups.map((g) => g.marks));
    mm.byId = {}; mm.order = [];
    mm.groups.forEach((g) => g.units.forEach((u) => { mm.byId[u.id] = u; mm.order.push(u.id); }));
    mm.gById = Object.fromEntries(mm.groups.map((g) => [g.id, g]));
  }
  const itemById = Object.fromEntries(D.cm2041.items.map((i) => [i.id, i]));
  const U = (mod, id) => M[mod].byId[id];
  const ORD = [
    { id: 'inter', label: 'interleaved', note: 'families take turns' },
    { id: 'group', label: 'by group', note: 'in index order' },
    { id: 'weak', label: 'weakest first', note: 'lowest mastery first' },
    { id: 'due', label: 'due', note: 'longest unpractised first' },
    { id: 'shuffle', label: 'shuffled', note: 'seeded random' },
  ];
  const CAPS = [5, 10, 20, 'all'];
  const KIND = { predict: 'product', pattern: 'pattern', num: 'number' };

  /* ------------------------------------------------------------------ progress (in-memory copy of the sample) */
  const P = {};
  function fakeHist(id, m, n) { // sample has only m and n: lay out round(m·k) rights among the last k, deterministically
    const k = Math.min(n, 10), r = Math.round(m * k), h = Array.from({ length: k }, (_, i) => (i < r ? 1 : 0)), R = rng(hash(id));
    for (let i = h.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [h[i], h[j]] = [h[j], h[i]]; }
    return h;
  }
  for (const mod of MODS) for (const id of M[mod].order) {
    const s = U(mod, id).sample;
    P[mod + ':' + id] = s ? { m: s.m, n: s.n, days: s.daysAgo, hist: fakeHist(id, s.m, s.n), slip: s.openSlip || null, seen: true }
      : { m: 0, n: 0, days: null, hist: [], slip: null, seen: false };
  }
  const pr = (mod, id) => P[mod + ':' + id];
  const groupM = (mod, g) => { let a = 0, w = 0; g.units.forEach((u) => { a += pr(mod, u.id).m * u.marks; w += u.marks; }); return w ? a / w : 0; };

  /* ------------------------------------------------------------------ state */
  const S = {
    mod: MODS.includes(store.get('mod')) ? store.get('mod') : 'cm2031',
    open: Object.assign({ cm2031: 'pinu', cm2041: 'T' }, store.get('open', {})),
    sel: { cm2031: new Set(store.get('sel.cm2031', [])), cm2041: new Set(store.get('sel.cm2041', [])) },
    order: ORD.some((o) => o.id === store.get('order')) ? store.get('order') : 'inter',
    cap: CAPS.includes(store.get('cap')) ? store.get('cap') : 10,
    oexp: { cm2031: new Set(), cm2041: new Set() },
    view: 'index', session: null, runs: 0, results: null,
  };
  for (const mod of MODS) for (const id of [...S.sel[mod]]) if (!U(mod, id) || !U(mod, id).q) S.sel[mod].delete(id);
  const saveSel = () => MODS.forEach((m) => store.set('sel.' + m, [...S.sel[m]]));

  /* ------------------------------------------------------------------ session planning */
  const qkey = (q) => q.k + ':' + (q.e ? q.e.id : q.it.id);
  function qsFor(mod, uid) {
    const u = U(mod, uid);
    if (mod === 'cm2031') {
      const E = u.entries.map((id) => entryById[id]);
      // every predict before any pattern: the pattern question shows the product
      return [...E.map((e) => ({ k: 'predict', u: uid, e })), ...E.map((e) => ({ k: 'pattern', u: uid, e }))];
    }
    return u.items.map((id) => ({ k: 'num', u: uid, it: itemById[id] }));
  }
  function plan(mod = S.mod, order = S.order, cap = S.cap) {
    const units = M[mod].order.filter((id) => S.sel[mod].has(id) && U(mod, id).q);
    const queues = units.map((id) => ({ id, p: pr(mod, id), qs: qsFor(mod, id) }));
    let out;
    if (order === 'group') out = queues.flatMap((x) => x.qs);
    else if (order === 'weak') out = [...queues].sort((a, b) => (a.p.seen ? a.p.m : 0.5) - (b.p.seen ? b.p.m : 0.5)).flatMap((x) => x.qs);
    else if (order === 'due') out = [...queues].sort((a, b) => (b.p.seen ? b.p.days : Infinity) - (a.p.seen ? a.p.days : Infinity)).flatMap((x) => x.qs);
    else if (order === 'shuffle') {
      out = queues.flatMap((x) => x.qs); const R = rng(hash('seed' + S.runs + units.join()));
      for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
      for (let i = 0; i < out.length; i++) { // keep each predict before its own pattern question
        if (out[i].k !== 'pattern') continue;
        const j = out.findIndex((q, x) => x > i && q.k === 'predict' && q.e === out[i].e);
        if (j > i) [out[i], out[j]] = [out[j], out[i]];
      }
    } else { // interleaved: round-robin across families, so neighbours differ
      out = []; const qq = queues.map((x) => [...x.qs]);
      while (qq.some((x) => x.length)) qq.forEach((x) => { if (x.length) out.push(x.shift()); });
    }
    return { units, all: out, qs: cap === 'all' ? out : out.slice(0, cap) };
  }

  /* ------------------------------------------------------------------ small renderers */
  function ticks(p, fresh = 0) {
    if (!p.hist.length) return '<span class="ticks none" aria-hidden="true"></span>';
    return `<span class="ticks" aria-hidden="true">${p.hist.map((h, i) => `<i class="${h ? '' : 'x'}${i >= p.hist.length - fresh ? ' new' : ''}"></i>`).join('')}</span>`;
  }
  function ring(p) {
    const C = 43.98, f = p.seen ? Math.max(0.06, 1 - p.days / 14) : 0;
    const t = p.seen ? (p.days === 0 ? 'practised today' : `practised ${p.days} day${p.days === 1 ? '' : 's'} ago`) : 'not practised yet';
    return `<svg class="ring${p.seen ? '' : ' unseen'}" viewBox="0 0 18 18" role="img" aria-label="${t}"><title>${t}</title><circle class="tr" cx="9" cy="9" r="7"/>${p.seen ? `<circle class="fl" cx="9" cy="9" r="7" stroke-dasharray="${C}" stroke-dashoffset="${(C * (1 - f)).toFixed(2)}"/>` : ''}</svg>`;
  }
  const pct = (m) => Math.round(m * 100) + '%';
  function unitLabel(mod, u) {
    const p = pr(mod, u.id);
    if (!u.q) return `${u.name}: no questions yet, ${u.marks} marks in the audit`;
    return `${u.name}: ${u.q} question${u.q === 1 ? '' : 's'}, ${p.seen ? 'mastery ' + pct(p.m) + ', ' + p.n + ' attempts' : 'not practised yet'}`;
  }
  function slipLabel(mod, u) {
    const p = pr(mod, u.id);
    if (mod !== 'cm2041' || !p.slip) return '';
    for (const id of u.items) { const s = itemById[id].slips.find((x) => x.id === p.slip); if (s) return `<span class="slip">${SVG.slip} open slip: ${s.label}</span>`; }
    return '';
  }

  /* ------------------------------------------------------------------ index */
  function flowHTML(g) {
    if (!g.arrow) return '';
    const m = g.arrow.split(' → ');
    if (m.length !== 2) return `<span class="none">${esc(g.arrow)}</span>`;
    return `<span class="src">${ts(m[0])}</span><svg class="curl" viewBox="0 0 100 36" aria-hidden="true"><path class="cv" d="M4 31C20 -4 70 -6 90 24"/><path class="hd" d="M97 34 85.2 25.8 93.6 20.2Z"/></svg><span class="vh">gives its pair to</span><span class="snk">${ts(m[1])}</span>`;
  }
  function famHTML(mod, u) {
    const p = pr(mod, u.id), on = S.sel[mod].has(u.id), empty = !u.q;
    return `<li><button type="button" class="fam${empty ? ' empty' : ''}${on ? ' on' : ''}" data-act="unit" data-u="${u.id}" style="--m:${p.m}"
      aria-pressed="${on}"${empty ? ' aria-disabled="true"' : ''} aria-label="${esc(unitLabel(mod, u))}"${u.note && mod === 'cm2031' ? ` title="${esc(u.note)}"` : ''}>
      <span class="code">${u.code}</span>
      <span class="fn">${ts(u.name)}<span class="delta"></span></span>
      <span class="fa">${ts(u.arrow)}${slipLabel(mod, u)}</span>
      ${empty ? `<span class="nyet">no questions yet<span class="sep"> · </span><span class="nm">${u.marks} marks</span></span>` : `${ticks(p)}${ring(p)}<span class="cnt">${u.q} q</span>`}
    </button></li>`;
  }
  function runHTML(mod, g) {
    return g.units.map((u) => {
      const p = pr(mod, u.id), on = S.sel[mod].has(u.id);
      return `<button type="button" class="ru${u.q ? '' : ' empty'}${on ? ' on' : ''}" data-act="unit" data-u="${u.id}" style="--m:${p.m}" aria-pressed="${on}"${u.q ? '' : ' aria-disabled="true"'} aria-label="${esc(unitLabel(mod, u))}" title="${esc(u.q ? `${u.q} question${u.q === 1 ? '' : 's'}` : `no questions yet · ${u.marks} marks`)}">${ts(u.name)}<span class="delta"></span></button>`;
    }).join('<span class="sl" aria-hidden="true">/</span>');
  }
  function bandHTML(mod, g) {
    const open = S.open[mod] === g.id, mm = M[mod], avail = g.units.filter((u) => u.q).length;
    const hint = avail > 1 ? ` <span style="color:var(--grey)">Tap “${esc(g.name)}” again to add all ${avail} with questions.</span>` : '';
    const blurb = g.blurb ? `<p class="blurb">${esc(g.blurb)}${hint}</p>` : (avail > 1 ? `<p class="blurb">${hint}</p>` : '');
    return `<section class="band${open ? ' open' : ''}" data-g="${g.id}" style="--wd:${(g.marks / mm.max).toFixed(3)};--m:${groupM(mod, g).toFixed(3)}">
      <div class="bh">
        <span class="bcode">${g.letter}</span>
        <button type="button" class="cat" data-act="cat" data-g="${g.id}" aria-expanded="${open}">${ts(g.name)}</button>
        <div class="run">${runHTML(mod, g)}</div>
        <div class="flowl">${flowHTML(g)}</div>
        <span class="mk" title="Marks in the audited papers${mod === 'cm2031' ? '; a chunk shared by two categories counts in both' : ''}">${g.marks} marks</span>
        ${blurb}
      </div>
      <ol class="fams" aria-label="${esc(g.name)}">${g.units.map((u) => famHTML(mod, u)).join('')}</ol>
    </section>`;
  }
  function renderIndex(entrance) {
    const ix = $('#index'), mod = S.mod;
    ix.innerHTML = M[mod].groups.map((g) => bandHTML(mod, g)).join('') + '<div class="endpad"></div>';
    $$('.mod').forEach((b) => b.setAttribute('aria-selected', b.dataset.mod === mod));
    renderRail(); if (!$('#outline').hidden) renderOutline();
    updateTicket(); updateQueue(true);
    const ob = $(`.band.open`, ix);
    if (ob) requestAnimationFrame(() => { ix.scrollTop = 0; drawCurl(ob, entrance ? 700 : 0); });
    if (entrance && !reduced()) buildIn();
  }
  // Entrance: each category word stretches out to its marks and fills in to its mastery; families pour in after.
  function buildIn() {
    $$('.band').forEach((b, i) => {
      const wd = +b.style.getPropertyValue('--wd'), m = +b.style.getPropertyValue('--m'), cat = $('.cat', b);
      cat.animate([{ '--wd': 0, '--m': 0, opacity: 0, transform: 'translateY(18px)' }, { '--wd': wd, '--m': m, opacity: 1, transform: 'none' }],
        { duration: 900, delay: 90 * i, easing: EASE, fill: 'backwards' });
      $$('.mk, .bcode', b).forEach((x) => x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 300 + 90 * i, fill: 'backwards' }));
      const items = b.classList.contains('open') ? $$('.fam', b) : $$('.ru', b);
      items.forEach((el, j) => {
        const mm = +el.style.getPropertyValue('--m');
        el.animate([{ '--m': 0, opacity: 0 }, { '--m': mm, opacity: 1 }], { duration: 800, delay: 380 + 90 * i + 45 * j, easing: EASE, fill: 'backwards' });
      });
      $$('.sl, .blurb, .flowl', b).forEach((x) => x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 500 + 90 * i, fill: 'backwards' }));
    });
  }
  function drawCurl(band, delay = 0) {
    const cv = $('.curl .cv', band), hd = $('.curl .hd', band);
    if (!cv || reduced()) return;
    const L = cv.getTotalLength();
    cv.style.strokeDasharray = L;
    cv.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: 620, delay, easing: EASE_IO, fill: 'backwards' });
    hd.animate([{ opacity: 0, transform: 'scale(.3)', transformOrigin: '90px 26px' }, { opacity: 1, transform: 'none', transformOrigin: '90px 26px' }], { duration: 240, delay: delay + 560, fill: 'backwards' });
  }

  function setOpen(gid, { scroll = true, animate = true } = {}) {
    const mod = S.mod, ix = $('#index');
    if (S.open[mod] === gid) return;
    const bands = $$('.band', ix);
    const first = bands.map((b) => ({ b, top: b.getBoundingClientRect().top, ch: $('.cat', b).getBoundingClientRect().height }));
    S.open[mod] = gid; store.set('open', S.open);
    bands.forEach((b) => { const o = b.dataset.g === gid; b.classList.toggle('open', o); $('.cat', b).setAttribute('aria-expanded', o); });
    const nb = bands.find((b) => b.dataset.g === gid);
    if (animate && !reduced()) {
      first.forEach(({ b, top, ch }) => {
        const dy = top - b.getBoundingClientRect().top, cat = $('.cat', b), s = ch / cat.getBoundingClientRect().height;
        if (Math.abs(dy) > 0.5) b.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 560, easing: EASE });
        if (Math.abs(s - 1) > 0.01) cat.animate([{ transform: `scale(${s})` }, { transform: 'none' }], { duration: 560, easing: EASE });
      });
      if (nb) {
        $$('.fams li', nb).forEach((li, i) => li.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 460, delay: 120 + i * 40, easing: EASE, fill: 'backwards' }));
        $$('.blurb', nb).forEach((x) => x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 200, fill: 'backwards' }));
        drawCurl(nb, 220);
      }
    }
    if (nb && scroll) {
      const top = nb.offsetTop, bot = top + nb.offsetHeight;
      if (top < ix.scrollTop || bot > ix.scrollTop + ix.clientHeight) ix.scrollTo({ top: Math.max(0, top), behavior: reduced() ? 'auto' : 'smooth' });
    }
    if (gid) S.oexp[mod].add(gid);
    railCur();
  }

  /* ------------------------------------------------------------------ selection */
  function sweep(el, on, delay = 0) {
    el.setAttribute('aria-pressed', on);
    if (el._sw) { el._sw.cancel(); el._sw = null; }
    if (reduced() || el.offsetParent === null) { el.classList.toggle('on', on); return; }
    const o = on ? 'left' : 'right';
    if (!on) el.classList.remove('on');
    const kf = [{ transform: 'scaleX(0)', transformOrigin: o }, { transform: 'scaleX(1)', transformOrigin: o }];
    if (!on) kf.reverse();
    const a = el.animate(kf, { duration: 360, delay, easing: EASE_IO, pseudoElement: '::after', fill: 'both' });
    el._sw = a;
    a.onfinish = () => { if (on) el.classList.add('on'); a.cancel(); el._sw = null; };
  }
  function refuse(uid) {
    const u = U(S.mod, uid);
    $$(`[data-u="${uid}"]`).forEach((el) => { if (el.offsetParent) { el.classList.remove('refuse'); void el.offsetWidth; el.classList.add('refuse'); } });
    say(`${u.name}: no questions yet, ${u.marks} marks in the audit. It cannot be added.`);
  }
  function setUnit(uid, on, delay = 0) {
    const set = S.sel[S.mod];
    if (on === set.has(uid)) return false;
    on ? set.add(uid) : set.delete(uid);
    $$(`[data-u="${uid}"]`).forEach((el) => sweep(el, on, delay));
    return true;
  }
  function toggleUnit(uid) {
    const u = U(S.mod, uid);
    if (!u.q) return refuse(uid);
    const on = !S.sel[S.mod].has(uid);
    setUnit(uid, on); afterSel();
    say(`${u.name} ${on ? 'added' : 'removed'}. ${ticketText()}`);
  }
  function toggleGroup(gid) {
    const g = M[S.mod].gById[gid], av = g.units.filter((u) => u.q);
    if (!av.length) { say(`${g.name}: no questions yet.`); $$(`.band[data-g="${gid}"] .cat`).forEach((c) => { c.classList.remove('refuse'); void c.offsetWidth; c.classList.add('refuse'); }); return; }
    const all = av.every((u) => S.sel[S.mod].has(u.id));
    av.forEach((u, i) => setUnit(u.id, !all, i * 70));
    afterSel();
    say(`${all ? 'Removed' : 'Added'} all of ${g.name}. ${ticketText()}`);
  }
  function afterSel() {
    if (S.view === 'results') endResults(false);
    saveSel(); updateTicket(); updateQueue(); railSel();
  }

  /* ------------------------------------------------------------------ rail and outline */
  function renderRail() {
    const mod = S.mod;
    $('#rail').innerHTML = M[mod].groups.map((g) => `<button type="button" class="rl" data-act="jump" data-g="${g.id}" style="--m:${groupM(mod, g).toFixed(3)}"
      aria-label="${esc(g.name)}: mastery ${pct(groupM(mod, g))}"><span class="l">${g.letter}</span><span class="bar"><i></i></span><span class="sel"></span></button>`).join('')
      + `<button type="button" class="otog" data-act="outline" aria-expanded="${!$('#outline').hidden}" aria-controls="outline">Outline</button>`;
    railSel(); railCur();
  }
  function railSel() { $$('.rl').forEach((r) => r.classList.toggle('has-sel', M[S.mod].gById[r.dataset.g].units.some((u) => S.sel[S.mod].has(u.id)))); }
  function railCur() {
    const ix = $('#index'), y = ix.scrollTop + 24; let cur = null;
    $$('.band', ix).forEach((b) => { if (b.offsetTop <= y) cur = b.dataset.g; });
    const open = S.open[S.mod], ob = open && $(`.band[data-g="${open}"]`, ix);
    if (ob && ob.offsetTop + ob.offsetHeight > y && ob.offsetTop < y + ix.clientHeight - 40) cur = open;
    $$('.rl').forEach((r) => r.classList.toggle('cur', r.dataset.g === cur));
  }
  function renderOutline() {
    const mod = S.mod, o = $('#outline');
    if (!S.oexp[mod].size && S.open[mod]) S.oexp[mod].add(S.open[mod]);
    o.innerHTML = `<p class="ohint">Every ${M[mod].unitWord}, grouped as on the index. Selecting here selects there. <button type="button" class="tl" data-act="outline" style="font-size:inherit;color:var(--ink)">Close</button></p>`
      + M[mod].groups.map((g) => {
        const ex = S.oexp[mod].has(g.id), gm = groupM(mod, g);
        return `<section class="og" data-g="${g.id}"><button type="button" class="ogh" data-act="og" data-g="${g.id}" aria-expanded="${ex}" style="--wd:${(g.marks / M[mod].max).toFixed(3)};--m:${gm.toFixed(3)}">
          <span class="l">${g.letter}</span><span class="n">${ts(g.name)}</span><span class="hb" role="img" aria-label="mastery ${pct(gm)}"><i></i></span>${SVG.chev}</button>
          <div class="ogl${ex ? '' : ' shut'}"><div><ul style="list-style:none;margin:0;padding:0">${g.units.map((u) => {
            const p = pr(mod, u.id), on = S.sel[mod].has(u.id);
            return `<li><button type="button" class="of${u.q ? '' : ' empty'}${on ? ' on' : ''}" data-act="unit" data-u="${u.id}" style="--m:${p.m}" aria-pressed="${on}"${u.q ? '' : ' aria-disabled="true"'} aria-label="${esc(unitLabel(mod, u))}"${ex ? '' : ' tabindex="-1"'}>
              <span class="c">${u.code}</span><span class="n">${ts(u.name)}</span>${u.q ? ticks(p) : '<span class="ny">no questions yet</span>'}</button></li>`;
          }).join('')}</ul></div></div></section>`;
      }).join('');
  }
  function toggleOutline(force) {
    const o = $('#outline'), open = force ?? o.hidden;
    if (open === !o.hidden) return;
    if (open) {
      renderOutline(); o.hidden = false;
      if (!reduced()) o.animate([{ transform: phone() ? 'translateY(-24px)' : 'translateX(-100%)', opacity: phone() ? 0 : 1 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: EASE });
      if (!reduced()) $$('.og', o).forEach((s, i) => s.animate([{ opacity: 0, transform: 'translateX(-16px)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 120 + i * 50, easing: EASE, fill: 'backwards' }));
      setTimeout(() => { const f = $('.ogh', o); f && f.focus({ preventScroll: true }); }, 30);
    } else {
      const done = () => { o.hidden = true; const t = $('.otog'); t && t.focus({ preventScroll: true }); };
      if (reduced()) done(); else o.animate([{ transform: 'none', opacity: 1 }, { transform: phone() ? 'translateY(-24px)' : 'translateX(-100%)', opacity: phone() ? 0 : 1 }], { duration: 300, easing: EASE_IO }).onfinish = done;
    }
    $$('.otog').forEach((t) => t.setAttribute('aria-expanded', open));
  }
  function toggleOg(gid) {
    const mod = S.mod, ex = !S.oexp[mod].has(gid);
    ex ? S.oexp[mod].add(gid) : S.oexp[mod].delete(gid);
    const sec = $(`.og[data-g="${gid}"]`);
    $('.ogh', sec).setAttribute('aria-expanded', ex);
    $('.ogl', sec).classList.toggle('shut', !ex);
    $$('.of', sec).forEach((b) => (ex ? b.removeAttribute('tabindex') : b.setAttribute('tabindex', '-1')));
    if (ex && !reduced()) $$('.of', sec).forEach((b, i) => b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 60 + 30 * i, fill: 'backwards' }));
    if (ex && S.open[mod] !== gid) setOpen(gid); // the map follows the outline
  }

  /* ------------------------------------------------------------------ ticket: one sentence whose words are the controls */
  function joinAnd(parts) { return parts.length <= 1 ? parts.join('') : parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1]; }
  function whatParts(mod = S.mod) {
    const parts = [];
    for (const g of M[mod].groups) {
      const av = g.units.filter((u) => u.q), sel = av.filter((u) => S.sel[mod].has(u.id));
      if (!sel.length) continue;
      if (sel.length === av.length && av.length > 1) parts.push({ t: 'all ' + g.name.charAt(0).toLowerCase() + g.name.slice(1) });
      else sel.forEach((u) => parts.push({ t: u.name }));
    }
    if (parts.length > 3) return [...parts.slice(0, 2), { t: `${parts.length - 2} more`, more: true }];
    return parts;
  }
  function ticketText() {
    const pl = plan(); if (!pl.units.length) return 'Nothing selected.';
    return `${joinAnd(whatParts().map((p) => p.t))}: ${pl.qs.length} questions, ${ORD.find((o) => o.id === S.order).label}.`;
  }
  function updateTicket() {
    if (S.view === 'results') return;
    const t = $('#ticket'), pl = plan();
    if (!pl.units.length) {
      t.innerHTML = `<p class="sent"><span class="quiet">Pick a ${M[S.mod].unitWord} to practise, or tap a category twice for all of it.</span></p><button type="button" class="start" disabled>${SVG.tri}Start</button>`;
      return;
    }
    let len = $('.len', t);
    if (!len) {
      t.innerHTML = `<p class="sent"><span class="what"></span><span class="dot" aria-hidden="true">·</span><button type="button" class="ctl len" role="slider" aria-label="Number of questions: drag sideways, or use the arrow keys" aria-valuemin="0" aria-valuemax="3"><span class="num"></span><span class="scale" aria-hidden="true">${CAPS.map((c) => `<span>${c}</span>`).join('')}</span></button> <span class="qw"></span><span class="ofn quiet"></span><span class="dot" aria-hidden="true">·</span><button type="button" class="ctl ord" data-act="wheel" aria-haspopup="listbox" aria-expanded="false"></button></p>
        <button type="button" class="tclear" data-act="clear">clear</button><button type="button" class="start" data-act="start">${SVG.tri}Start</button>`;
      len = $('.len', t); bindLen(len);
    }
    $('.what', t).innerHTML = joinAnd(whatParts().map((p) => ts(p.t)));
    const n = pl.qs.length, ci = CAPS.indexOf(S.cap);
    $('.num', len).textContent = n;
    len.setAttribute('aria-valuenow', ci); len.setAttribute('aria-valuetext', `${n} question${n === 1 ? '' : 's'} (cap ${S.cap})`);
    $$('.scale span', len).forEach((s, i) => s.classList.toggle('on', i === ci));
    $('.qw', t).textContent = n === 1 ? 'question' : 'questions';
    $(".ofn", t).textContent = n < pl.all.length ? ` of ${pl.all.length}` : '';
    $('.ord', t).textContent = ORD.find((o) => o.id === S.order).label;
    const cats = new Set(pl.units.map((id) => U(S.mod, id).g)), w = $('.warn', t);
    const one = S.mod === 'cm2031' && cats.size === 1 && pl.qs.some((q) => q.k === 'pattern');
    if (one) {
      const g = M[S.mod].gById[[...cats][0]];
      const txt = `Pattern questions will all be ${g.name} — add another category to make them a real choice.`;
      if (!w) t.insertAdjacentHTML('beforeend', `<p class="warn" role="note">${ts(txt)}</p>`); else if (w.textContent !== txt) w.innerHTML = ts(txt);
    } else if (w) w.remove();
  }
  function roll(el) { if (!reduced()) el.animate([{ transform: 'translateY(45%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: EASE }); }
  function setCap(i) {
    i = clamp(i, 0, CAPS.length - 1);
    if (CAPS[i] === S.cap) return;
    S.cap = CAPS[i]; store.set('cap', S.cap);
    updateTicket(); roll($('.len .num')); updateQueue();
  }
  function bindLen(len) {
    let x0 = 0, i0 = 0, moved = false, down = false;
    len.addEventListener('pointerdown', (e) => { down = true; moved = false; x0 = e.clientX; i0 = CAPS.indexOf(S.cap); len.setPointerCapture(e.pointerId); len.classList.add('drag'); });
    len.addEventListener('pointermove', (e) => {
      if (!down) return; const dx = e.clientX - x0;
      if (Math.abs(dx) > 4) moved = true;
      if (moved) setCap(i0 + Math.round(dx / 34));
    });
    const up = () => { down = false; len.classList.remove('drag'); };
    len.addEventListener('pointerup', up); len.addEventListener('pointercancel', up);
    len.addEventListener('click', (e) => { e.preventDefault(); if (!moved) setCap((CAPS.indexOf(S.cap) + 1) % CAPS.length === 0 ? 0 : CAPS.indexOf(S.cap) + 1); moved = false; });
    len.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (d) { e.preventDefault(); e.stopPropagation(); setCap(CAPS.indexOf(S.cap) + d); }
    });
  }

  /* queue strip: the first questions, in session order; they move when the order changes (FLIP) */
  function cellHTML(mod, q, i, res) {
    const u = U(mod, q.u), p = pr(mod, q.u);
    const mark = res == null ? '' : `<span class="mark" aria-label="${res ? 'right' : 'missed'}">${res ? SVG.yes : SVG.no}</span>`;
    return `<li class="qc${res == null ? '' : res ? ' hit' : ' miss'}" data-k="${qkey(q)}" style="--m:${p.m}"><span class="i"><span>${i + 1} ${mark}</span><span>${u.code}</span></span><span class="n">${ts(u.name)}</span><span class="k">${KIND[q.k]}${res == null ? '' : res ? ' · right' : ' · missed'}</span></li>`;
  }
  function updateQueue(instant) {
    const q = $('#queue'), dock = $('#dock');
    if (S.view === 'results') return;
    const pl = plan();
    if (!pl.units.length) { dock.classList.remove('has'); q.setAttribute('aria-hidden', 'true'); return; }
    dock.classList.add('has'); q.removeAttribute('aria-hidden');
    const room = phone() ? 20 : Math.max(3, Math.floor((q.clientWidth - 140) / 120));
    const show = pl.qs.slice(0, room);
    const before = new Map($$('.qc[data-k]', q).map((el) => [el.dataset.k, el.getBoundingClientRect().left]));
    q.innerHTML = show.map((x, i) => cellHTML(S.mod, x, i)).join('') + (pl.qs.length > show.length ? `<li class="qc more"><span class="i">&nbsp;</span><span class="n">+${pl.qs.length - show.length}</span><span class="k">more</span></li>` : '');
    if (instant || reduced()) return;
    $$('.qc[data-k]', q).forEach((el, i) => {
      const x0 = before.get(el.dataset.k);
      if (x0 != null) {
        const dx = x0 - el.getBoundingClientRect().left;
        if (Math.abs(dx) > 0.5) el.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: 560, delay: Math.min(i * 18, 160), easing: EASE });
      } else el.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 60 + i * 28, easing: EASE, fill: 'backwards' });
    });
  }

  /* ordering wheel (a drum of five words, turned to the current one) */
  let wheel = null;
  function openWheel() {
    if (wheel) return closeWheel();
    const t = $('#ticket'), btn = $('.ord', t); if (!btn) return;
    const tr = t.getBoundingClientRect(), br = btn.getBoundingClientRect();
    wheel = document.createElement('div'); wheel.className = 'wheel'; wheel.tabIndex = -1;
    wheel.setAttribute('role', 'listbox'); wheel.setAttribute('aria-label', 'Order of questions');
    wheel.innerHTML = `<div class="sight"></div><ul>${ORD.map((o, i) => `<li role="option" id="ord-${o.id}" data-i="${i}">${o.label} <small>${o.note}</small></li>`).join('')}</ul>`;
    t.appendChild(wheel);
    // anchored above the word, aligned to its left edge, kept inside the viewport
    const pad = 8, left = clamp(br.left - tr.left - 16, pad - tr.left, innerWidth - tr.left - wheel.offsetWidth - pad);
    wheel.style.left = left + 'px';
    wheel.style.bottom = (tr.bottom - br.top + 8) + 'px';
    const cur = ORD.findIndex((o) => o.id === S.order);
    setWheel((cur + 2) % ORD.length, true); wheel.offsetWidth; setWheel((cur + 1) % ORD.length); setTimeout(() => setWheel(ORD.findIndex((o) => o.id === S.order)), reduced() ? 0 : 90);
    if (!reduced()) wheel.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE });
    btn.setAttribute('aria-expanded', 'true');
    wheel.addEventListener('click', (e) => { const li = e.target.closest('li'); if (li) { choose(+li.dataset.i); setTimeout(closeWheel, reduced() ? 0 : 380); } });
    wheel.addEventListener('wheel', (e) => { e.preventDefault(); choose(ORD.findIndex((o) => o.id === S.order) + (e.deltaY > 0 ? 1 : -1)); }, { passive: false });
    wheel.addEventListener('keydown', (e) => {
      const i = ORD.findIndex((o) => o.id === S.order);
      if (e.key === 'ArrowDown') { e.preventDefault(); choose(i + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); choose(i - 1); }
      else if (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); closeWheel(); }
    });
    wheel.focus({ preventScroll: true });
  }
  function setWheel(cur, instant) {
    if (!wheel) return;
    const lis = $$('li', wheel), n = lis.length, lh = lis[0].offsetHeight || 40, R = lh / (2 * Math.tan(Math.PI / 15));
    lis.forEach((li, j) => {
      let d = j - cur; if (d > n / 2) d -= n; if (d < -n / 2) d += n; // a loop: two words above, two below
      const jump = li._d != null && Math.abs(d - li._d) > 2;
      if (instant || jump) li.style.transition = 'none';
      li.style.transform = `translateZ(${-R}px) rotateX(${-d * 24}deg) translateZ(${R}px)`;
      li.style.opacity = Math.max(0, 1 - Math.abs(d) * 0.34);
      li.classList.toggle('cur', d === 0); li.setAttribute('aria-selected', d === 0);
      if (instant || jump) { li.offsetWidth; li.style.transition = ''; }
      li._d = d;
    });
    wheel.setAttribute('aria-activedescendant', 'ord-' + ORD[cur].id);
  }
  function choose(i) {
    i = (i + ORD.length) % ORD.length;
    if (ORD[i].id !== S.order) {
      S.order = ORD[i].id; store.set('order', S.order);
      updateTicket(); roll($('.ord')); updateQueue();
      say(`Order: ${ORD[i].label}, ${ORD[i].note}.`);
    }
    setWheel(i);
  }
  function closeWheel() {
    if (!wheel) return;
    const w = wheel; wheel = null;
    const b = $('.ord'); if (b) { b.setAttribute('aria-expanded', 'false'); b.focus({ preventScroll: true }); }
    if (reduced()) w.remove(); else w.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(8px)' }], { duration: 180 }).onfinish = () => w.remove();
  }

  /* ------------------------------------------------------------------ ink morph: the row grows into the question and back */
  const ink = () => $('#ink');
  function tf(r) { return `translate(${r.left}px, ${r.top}px) scale(${Math.max(r.width, 1) / innerWidth}, ${Math.max(r.height, 1) / innerHeight})`; }
  const FULL = () => ({ left: 0, top: 0, width: innerWidth, height: innerHeight });
  function morph(from, to, dur, easing = 'cubic-bezier(.75,0,.2,1)') {
    const k = ink(); k.style.visibility = 'visible';
    const a = k.animate([{ transform: tf(from) }, { transform: tf(to) }], { duration: dur, easing, fill: 'forwards' });
    return a.finished.then(() => a);
  }
  function inkOff(a) { const k = ink(); if (reduced()) { k.style.visibility = 'hidden'; a && a.cancel(); return Promise.resolve(); }
    const f = k.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' });
    return f.finished.then(() => { k.style.visibility = 'hidden'; f.cancel(); a && a.cancel(); }); }
  function visibleUnitEl(uid) {
    const ix = $('#index'), ir = ix.getBoundingClientRect();
    const c = $$(`#index [data-u="${uid}"]`).find((el) => { if (!el.offsetParent) return false; const r = el.getBoundingClientRect(); return r.bottom > ir.top + 4 && r.top < ir.bottom - 4; });
    return c || $('#ticket .start') || $('#ticket');
  }

  /* ------------------------------------------------------------------ session */
  let busy = false;
  async function startSession(qs) {
    if (!qs.length || busy) return;
    busy = true; closeWheel(); toggleOutline(false);
    if (S.view === 'results') endResults(false);
    const mod = S.mod;
    S.runs++;
    const startM = {}; new Set(qs.map((q) => q.u)).forEach((u) => { startM[u] = pr(mod, u).m; });
    S.session = { mod, qs, i: 0, res: qs.map(() => null), startM, scroll: $('#index').scrollTop };
    const from = visibleUnitEl(qs[0].u).getBoundingClientRect();
    if (!reduced()) await morph(from, FULL(), 520);
    S.view = 'q'; const qv = $('#qv'); qv.hidden = false; $('#app').setAttribute('aria-hidden', 'true');
    renderQFrame(); renderQ(false);
    if (!reduced()) {
      const line = $('.qline').getBoundingClientRect();
      const a = await morph(FULL(), line, 520, 'cubic-bezier(.6,0,.15,1)');
      await inkOff(a);
    }
    busy = false;
  }
  function renderQFrame() {
    const s = S.session;
    $('#qv').innerHTML = `<div class="qtop"><button type="button" class="qback" data-act="back" aria-label="Back to the index (Esc)">${SVG.back} Index <span class="kc">Esc</span></button>
      <ol class="qline" aria-label="Session progress">${s.qs.map((q, i) => `<li title="${esc(U(s.mod, q.u).name)} · ${KIND[q.k]}" data-i="${i}"></li>`).join('')}</ol>
      <span class="qcount" aria-live="polite"></span></div>
      <div class="qhead"></div><div class="qbody" id="qbody"><div class="qin"></div></div>
      <div class="keys" aria-hidden="true"></div><div class="fbk" id="fbk" role="region" aria-label="Feedback"></div>`;
    if (phone()) $$('.qback .kc').forEach((k) => k.remove());
  }
  function qState() { return S.session.st; }
  function molScale(e, both) {
    const dim = (s) => { const m = s.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); return [+m[1], +m[2]]; };
    const sw = (arr) => arr.reduce((a, s) => a + dim(s)[0], 0) + (arr.length - 1) * 30;
    const wr = sw(e.r), wp = sw(e.p);
    if (phone()) return clamp((innerWidth - 2 * 16 - 8) / Math.max(wr, wp), 0.8, 1.55);
    const avail = Math.min(innerWidth - 220, 1180) - 260;
    return clamp(avail / (wr + (both ? wp : Math.max(wp, 140))), 0.9, 2.1);
  }
  function mols(arr, k, cls = '') {
    return arr.map((s) => s.replace(/width="([\d.]+)" height="([\d.]+)"/, (m, w, h) => `width="${(w * k).toFixed(1)}" height="${(h * k).toFixed(1)}"`).replace('<svg class="mol"', `<svg class="mol ${cls}"`))
      .join('<svg class="plus" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2V18M2 10H18"/></svg>');
  }
  const shaft = '<svg class="shaft" viewBox="0 0 200 14" preserveAspectRatio="none" aria-hidden="true"><path d="M0 7H188"/><path class="hd" d="M200 7 186 1V13Z"/></svg>';
  function rxHTML(e, k, showP) {
    const dims = e.p.map((s) => s.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).slice(1).map(Number));
    const pw = dims.reduce((a, d) => a + d[0], 0) * k + (dims.length - 1) * 30, ph = Math.max(...dims.map((d) => d[1])) * k;
    return `<div class="rx" role="img" aria-label="Reaction: reactant${e.r.length > 1 ? 's' : ''}, then ${esc(strip(e.above))}${showP ? ', then the product' : ', then a hidden product'}">
      <div class="side">${mols(e.r, k)}</div>
      <div class="arr"><div class="above">${e.above}</div>${shaft}</div>
      <div class="side pout" id="pside">${showP ? mols(e.p, k) : `<div class="pbox" style="width:${phone() ? '100%' : Math.max(220, pw + 24).toFixed(0) + 'px'};height:${Math.max(150, ph + 24).toFixed(0)}px"><span>Draw it on paper, then reveal</span></div>`}</div>
    </div>`;
  }
  function headHTML(q) {
    const s = S.session, u = U(s.mod, q.u), p = pr(s.mod, q.u);
    const hide = q.k === 'pattern' && !(s.st && s.st.done);
    if (hide) return `<span class="code">··</span><h2 class="fn hide" style="--m:.5">Which pattern?</h2><span class="fa"></span>`;
    return `<span class="code">${u.code}</span><h2 class="fn" style="--m:${p.m}">${ts(u.name)}</h2><span class="fa">${ts(u.arrow)}${slipLabel(s.mod, u)}</span>`;
  }
  function renderQ(animate = true) {
    const s = S.session, q = s.qs[s.i], u = U(s.mod, q.u);
    s.st = { done: false, revealed: false };
    $$('.qline li').forEach((li, i) => { li.className = (i < s.i ? 'done' + (s.res[i] === false ? ' x' : '') : '') + (i === s.i ? ' now' : ''); });
    $('.qcount').textContent = `${s.i + 1} / ${s.qs.length}`;
    $('.qhead').innerHTML = headHTML(q);
    const fb = $('#fbk'); fb.classList.remove('up'); fb.style.transform = ''; fb.innerHTML = '';
    const qin = $('.qin');
    let html = '';
    if (q.k === 'predict') {
      const k = molScale(q.e, false);
      html = `${rxHTML(q.e, k, false)}<div class="marks" id="acts"><button type="button" class="primary" data-act="reveal">Reveal <span class="kc">Space</span></button></div>`;
    } else if (q.k === 'pattern') {
      const k = molScale(q.e, true), cats = D.cm2031.categories, mm = M.cm2031;
      html = `${rxHTML(q.e, k, true)}<ol class="choices" id="choices">${cats.map((c, i) => `<li><button type="button" class="ch" data-act="pick" data-c="${c.id}" style="--wd:${(mm.gById[c.id].marks / mm.max).toFixed(3)}"><span class="kc">${LET[i]}</span><span class="cn">${ts(c.name)}</span><span class="v"></span></button></li>`).join('')}</ol>`;
    } else {
      const it = q.it;
      html = `<p class="prompt">${it.prompt}</p>
        <div class="ansrow"><input class="ans" id="ans" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="?" aria-label="Your answer, in ${esc(strip(it.unit))}"><span class="unit">${it.unit}</span>
        <button type="button" class="primary" data-act="check">Check <span class="kc">Enter</span></button></div>
        <div class="more"><button type="button" class="tl" data-act="rv" data-t="step" aria-expanded="false">Guided step</button><button type="button" class="tl" data-act="rv" data-t="worked" aria-expanded="false">Worked example</button></div>
        <div class="reveal" id="rv" hidden></div>
        <p class="try">Prototype: try ${esc(it.answer)}, a slip number (${it.slips.map((x) => esc(x.number)).join(', ')}) or any other number.</p>`;
    }
    qin.innerHTML = html; glueMath(qin); glueMath($('.qhead'));
    $('#qbody').scrollTop = 0;
    keysHint();
    if (animate && !reduced()) { qin.classList.remove('leave'); qin.classList.add('enter'); qin.addEventListener('animationend', () => qin.classList.remove('enter'), { once: true }); }
    if (q.k === 'num') setTimeout(() => { const a = $('#ans'); a && !phone() && a.focus({ preventScroll: true }); }, animate ? 60 : 600);
    else if (q.k === 'predict') setTimeout(() => { const b = $('.qin .primary'); b && !phone() && b.focus({ preventScroll: true }); }, 50);
    else { qin.tabIndex = -1; qin.focus({ preventScroll: true }); }
    say(`Question ${s.i + 1} of ${s.qs.length}. ${q.k === 'predict' ? 'Predict the product.' : q.k === 'pattern' ? 'Name the pattern: A to E.' : 'Calculate.'}`);
  }
  function keysHint() {
    const s = S.session, q = s.qs[s.i], st = s.st, k = (c, t) => `<span><span class="kc">${c}</span>${t}</span>`;
    let h = '';
    if (st.done) h = k('Enter', 'next');
    else if (q.k === 'predict') h = st.revealed ? k('1', 'had it') + k('2', 'missed') : k('Space', 'or') + k('Enter', 'reveal');
    else if (q.k === 'pattern') h = k('A–E', 'pick the pattern');
    else h = k('Enter', 'check') + k('Space', 'guided step, outside the box');
    $('.keys').innerHTML = h + k('Esc', 'index');
  }

  function reveal() {
    const s = S.session, q = s.qs[s.i]; if (q.k !== 'predict' || s.st.revealed) return;
    s.st.revealed = true;
    const k = molScale(q.e, false), side = $('#pside');
    side.innerHTML = mols(q.e.p, k);
    drawIn(side);
    $('#acts').innerHTML = `<button type="button" class="big" data-act="self" data-v="1">${SVG.yes} Had it <span class="k">1</span></button><button type="button" class="big" data-act="self" data-v="0">${SVG.no} Missed it <span class="k">2</span></button>`;
    if (!reduced()) $$('#acts .big').forEach((b, i) => b.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: 500 + i * 80, easing: EASE, fill: 'backwards' }));
    setTimeout(() => { const b = $('#acts .big'); b && !phone() && b.focus({ preventScroll: true }); }, 40);
    keysHint();
    say('Product drawn. Mark yourself: 1 had it, 2 missed it.');
  }
  function drawIn(root) {
    if (reduced()) return;
    const paths = $$('path', root), n = paths.length, step = Math.min(24, 700 / Math.max(n, 1));
    paths.forEach((p, i) => {
      if (p.classList.contains('f')) { p.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: 300 + i * step, fill: 'backwards' }); return; }
      const L = p.getTotalLength(); if (!L) return;
      p.style.strokeDasharray = L;
      const a = p.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: 300, delay: i * step, easing: 'ease-out', fill: 'backwards' });
      a.onfinish = () => { p.style.strokeDasharray = ''; };
    });
    $$('text', root).forEach((t, i) => t.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 250 + i * 30, fill: 'backwards' }));
  }

  function record(ok) {
    const s = S.session, q = s.qs[s.i], p = pr(s.mod, q.u);
    s.res[s.i] = ok; s.st.done = true;
    p.m = clamp(Math.round((p.m + (ok ? 0.1 : -0.05)) * 100) / 100, 0, 1); // prototype rule, not a model
    p.n++; p.days = 0; p.seen = true; p.hist = [...p.hist, ok ? 1 : 0].slice(-10);
    const li = $$('.qline li')[s.i]; li.className = 'done' + (ok ? '' : ' x');
    // the family name in the header re-weights to its new mastery
    const fn = $('.qhead .fn');
    if (fn && !fn.classList.contains('hide')) {
      fn.style.setProperty('--m', p.m);
      const d = p.m - s.startM[q.u];
      fn.insertAdjacentHTML('beforeend', `<span class="dl">${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(2)}</span>`);
    }
  }
  function feedback(html) {
    const fb = $('#fbk');
    const last = S.session.i === S.session.qs.length - 1;
    fb.innerHTML = `<div class="fbt">${html}</div><button type="button" class="primary" data-act="next">${last ? 'Results' : 'Next'} <span class="kc">Enter</span></button>`;
    if (phone()) $$('.kc', fb).forEach((k) => k.remove());
    glueMath(fb);
    fb.classList.add('up');
    if (reduced()) fb.style.transform = 'none';
    else fb.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 520, easing: EASE, fill: 'forwards' });
    const qb = $('#qbody'); qb.style.paddingBottom = (fb.offsetHeight + 40) + 'px';
    const keep = $('#choices') || $('#acts') || $('.ansrow');
    if (keep) { const over = keep.getBoundingClientRect().bottom - (innerHeight - fb.offsetHeight) + 16; if (over > 0) qb.scrollBy({ top: over, behavior: reduced() ? 'auto' : 'smooth' }); }
    keysHint();
    setTimeout(() => $('.primary', fb).focus({ preventScroll: true }), reduced() ? 0 : 200);
  }
  function seenLine(e) { return e.seen && e.seen.length ? `<p class="sm">Seen in ${e.seen.map(esc).join(', ')}.</p>` : ''; }
  function differsHTML(e) {
    if (!e.differs) return '';
    return e.differs.map((d) => `<div class="diff"><p><b>≠ ${d.basis === 'key' ? 'The key' : d.basis === 'script' ? 'A marked script' : 'The notes'} (${esc(d.source)}):</b> ${d.course}</p><p>Textbook: ${d.textbook}</p><p><b>Write:</b> ${d.use}</p></div>`).join('');
  }
  function selfMark(ok) {
    const s = S.session, q = s.qs[s.i]; if (q.k !== 'predict' || !s.st.revealed || s.st.done) return;
    record(ok);
    $$('#acts .big').forEach((b) => { b.disabled = true; if (+b.dataset.v === (ok ? 1 : 0)) { b.style.textDecoration = 'underline'; } else b.style.opacity = '.35'; });
    const e = q.e;
    feedback(`<p class="vd">${ok ? 'Had it.' : 'Missed.'}</p><p><b>${e.name}.</b> ${e.change}.</p><p>${e.rule}</p>${differsHTML(e)}${seenLine(e)}`);
  }
  function pick(cid) {
    const s = S.session, q = s.qs[s.i]; if (q.k !== 'pattern' || s.st.done) return;
    const e = q.e, ok = cid === e.cat || e.accept.includes(cid), cats = D.cm2031.categories, name = (id) => cats.find((c) => c.id === id).name;
    record(ok);
    const box = $('#choices'); box.classList.add('done');
    $$('.ch', box).forEach((b) => {
      const c = b.dataset.c; b.disabled = true; const v = $('.v', b);
      if (c === cid) { sweep(b, true); b.classList.add('picked'); if (!ok) b.classList.add('wrong'); v.innerHTML = ok ? `${SVG.yes} your pick` : `${SVG.no} your pick`; }
      if (c === e.cat) { b.classList.add('right'); if (c !== cid) v.innerHTML = `${SVG.yes} filed here`; }
      else if (e.accept.includes(c) && c !== cid) v.innerHTML = 'also accepted';
    });
    $('.qhead').innerHTML = headHTML(q);
    const fn = $('.qhead .fn'); if (fn && !reduced()) fn.animate([{ '--m': 0, opacity: 0 }, { '--m': pr(s.mod, q.u).m, opacity: 1 }], { duration: 900, easing: EASE });
    const u = U(s.mod, q.u);
    feedback(`<p class="vd">${ok ? 'Right.' : 'Missed.'}</p>
      <p>${e.name} sits in ${esc(u.name)}, filed under ${esc(name(e.cat))}${e.accept.length ? `; ${e.accept.map((a) => esc(name(a))).join(', ')} is also accepted` : ''}.</p>
      ${e.catNote ? `<p>${esc(e.catNote)}</p>` : ''}<p class="sm">The filing is Claude's and provisional.</p>`);
  }

  const num = (t) => { t = String(t).replace(/−/g, '-').replace(/[\s,]/g, ''); return t === '' ? NaN : Number(t); };
  const same = (a, b, sf) => isFinite(a) && isFinite(b) && Number(a.toPrecision(sf)) === Number(b.toPrecision(sf));
  function check() {
    const s = S.session, q = s.qs[s.i]; if (q.k !== 'num' || s.st.done) return;
    const inp = $('#ans'), it = q.it, v = num(inp.value);
    if (!isFinite(v)) { inp.classList.remove('refuse'); void inp.offsetWidth; inp.classList.add('refuse'); say('Type a number first.'); return; }
    const raw = esc(inp.value.trim().replace(/-/g, '−')), p = pr(s.mod, q.u);
    inp.disabled = true; $('.ansrow .primary').disabled = true;
    if (same(v, num(it.answer), it.sf)) {
      record(true);
      feedback(`<p class="vd">Right.</p><p>${raw} ${it.unit}.</p>`);
      return;
    }
    const slip = it.slips.find((x) => same(v, num(x.number), it.sf));
    record(false);
    if (slip) {
      const prev = p.slip; p.slip = slip.id;
      feedback(`<p class="vd">${raw} ${it.unit}</p><div id="diag"><p>Your number fits a slip: <b>${slip.label}</b>.</p><p>${slip.fix}</p>
        <p class="sm">Error class: ${esc(slip.err)}. <button type="button" class="tl" data-act="notthis">Not this one</button></p></div>`);
      S.session.st.prevSlip = prev;
    } else {
      feedback(`<p class="vd">${raw} ${it.unit}</p><p>No slip I know gives this number.</p><p class="sm">The guided step and the worked example are above. <button type="button" class="tl" data-act="rvw">Show the worked example</button></p>`);
    }
  }
  function notThis() {
    const s = S.session, q = s.qs[s.i], p = pr(s.mod, q.u);
    p.slip = s.st.prevSlip || null;
    const d = $('#diag'); if (!d) return;
    d.innerHTML = '<p>Set aside. No other slip I know gives this number, so it would go on the list of unexplained answers (prototype: nothing is saved).</p>';
    glueMath(d);
  }
  function rv(t) {
    const s = S.session, q = s.qs[s.i]; if (q.k !== 'num') return;
    const it = q.it, box = $('#rv'), btns = $$('.more .tl'), was = box.dataset.t === t && !box.hidden;
    box.hidden = was; box.dataset.t = t;
    btns.forEach((b) => b.setAttribute('aria-expanded', !was && b.dataset.t === t));
    if (was) return;
    const st = it.steps && it.steps[0];
    box.innerHTML = t === 'step' ? `<p>${it.hint}</p>${st ? `<p>Guided step: ${st.label} = ${esc(st.value)} ${st.unit}</p>` : ''}` : `<p>${it.worked}</p>`;
    glueMath(box);
    if (!reduced()) box.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: EASE });
  }
  async function next() {
    const s = S.session; if (!s || !s.st.done || busy) return;
    if (s.i >= s.qs.length - 1) return finish();
    busy = true;
    const fb = $('#fbk'), qin = $('.qin');
    if (!reduced()) {
      fb.animate([{ transform: 'none' }, { transform: 'translateY(100%)' }], { duration: 260, easing: EASE_IO, fill: 'forwards' });
      qin.classList.add('leave'); await wait(260); qin.classList.remove('leave');
    }
    $('#qbody').style.paddingBottom = '';
    s.i++; renderQ(true); busy = false;
  }
  async function back() {
    const s = S.session; if (!s || busy) return;
    if (s.res.some((r) => r != null)) return finish();
    busy = true;
    if (!reduced()) await morph($('.qline').getBoundingClientRect(), FULL(), 380);
    $('#qv').hidden = true; $('#app').removeAttribute('aria-hidden'); S.view = 'index'; S.session = null;
    $('#index').scrollTop = s.scroll;
    const to = visibleUnitEl(s.qs[0].u);
    if (!reduced()) { const a = await morph(FULL(), to.getBoundingClientRect(), 460, 'cubic-bezier(.6,0,.15,1)'); await inkOff(a); }
    to.focus({ preventScroll: true });
    busy = false;
  }

  /* ------------------------------------------------------------------ results: back on the index; the session's families re-weight in turn */
  async function finish() {
    const s = S.session; if (busy) return; busy = true;
    const n = s.res.filter((r) => r != null).length;
    s.qs = s.qs.slice(0, n); s.res = s.res.slice(0, n);
    if (!reduced()) await morph($('.qline').getBoundingClientRect(), FULL(), 400);
    $('#qv').hidden = true; $('#app').removeAttribute('aria-hidden');
    S.view = 'results'; S.results = s; S.session = null;
    // open the band that holds most of the session, and land on it
    const inS = new Set(s.qs.map((q) => q.u)); const units = M[s.mod].order.filter((id) => inS.has(id)); // only families actually answered
    const count = {}; units.forEach((id) => { const g = U(s.mod, id).g; count[g] = (count[g] || 0) + 1; });
    const gbest = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
    setOpen(gbest, { scroll: false, animate: false });
    const ix = $('#index'), band = $(`.band[data-g="${gbest}"]`, ix);
    ix.scrollTop = clamp(band.offsetTop, 0, ix.scrollHeight);
    renderResultsDock(s);
    const to = visibleUnitEl(s.qs[0].u);
    if (!reduced()) { const a = await morph(FULL(), to.getBoundingClientRect(), 480, 'cubic-bezier(.6,0,.15,1)'); await inkOff(a); }
    busy = false;
    $('#ticket .start').focus({ preventScroll: true });
    reweight(s, units);
  }
  function reweight(s, units) {
    const mod = s.mod;
    units.forEach((id, i) => {
      const p = pr(mod, id), d = p.m - s.startM[id];
      const fresh = s.qs.filter((q) => q.u === id).length;
      setTimeout(() => {
        $$(`[data-u="${id}"]`).forEach((el) => {
          el.style.setProperty('--m', p.m);
          const dl = $('.delta', el);
          if (dl) { dl.textContent = `${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(2)}`; dl.classList.add('show'); }
          const tk = $('.ticks', el); if (tk) tk.outerHTML = ticks(p, Math.min(fresh, p.hist.length));
          const rg = $('.ring', el); if (rg) rg.outerHTML = ring(p);
          el.setAttribute('aria-label', unitLabel(mod, U(mod, id)));
        });
        const g = M[mod].gById[U(mod, id).g], gm = groupM(mod, g).toFixed(3);
        $$(`.band[data-g="${g.id}"], .rl[data-g="${g.id}"], .ogh[data-g="${g.id}"]`).forEach((el) => el.style.setProperty('--m', gm));
      }, reduced() ? 0 : 250 + i * 420);
    });
    const right = s.res.filter(Boolean).length;
    say(`Session done: ${right} of ${s.res.length} right. The families in the session were re-weighted.`);
  }
  function renderResultsDock(s) {
    const t = $('#ticket'), q = $('#queue'), dock = $('#dock');
    const right = s.res.filter(Boolean).length, miss = s.res.length - right;
    t.innerHTML = `<div class="score">${right}<small> of ${s.res.length} right</small></div>
      <p class="rline">Each family's weight moved with your answers (prototype rule: +0.10 right, −0.05 missed).</p>
      <button type="button" class="tres" data-act="done">New selection</button>
      <button type="button" class="start" data-act="again"${miss ? '' : ' disabled'}>${SVG.tri}Again, misses only${miss ? ` (${miss})` : ''}</button>`;
    dock.classList.add('has');
    q.innerHTML = s.qs.map((x, i) => cellHTML(s.mod, x, i, s.res[i])).join('');
    q.removeAttribute('aria-hidden'); q.setAttribute('aria-label', 'Session results, question by question');
    if (!reduced()) $$('.qc', q).forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: 300 + i * 60, easing: EASE, fill: 'backwards' }));
  }
  function endResults(refresh = true) {
    S.view = 'index'; S.results = null;
    $$('.delta.show').forEach((d) => d.classList.remove('show'));
    $('#queue').setAttribute('aria-label', 'First questions in this session');
    $('#ticket').innerHTML = '';
    if (refresh) { updateTicket(); updateQueue(true); }
  }
  function again() {
    const s = S.results; if (!s) return;
    const qs = s.qs.filter((q, i) => !s.res[i]);
    if (qs.length) startSession(qs);
  }

  /* KaTeX: keep "(" + math + ")" on one line */
  function glueMath(root) {
    $$('.katex', root).forEach((k) => {
      if (k.parentElement.closest('.katex') || k.parentElement.classList.contains('nowrap')) return;
      const prev = k.previousSibling, next = k.nextSibling;
      const pm = prev && prev.nodeType === 3 ? prev.data.match(/\S+$/) : null;
      const nm = next && next.nodeType === 3 ? next.data.match(/^[^\s]+/) : null;
      if (!pm && !nm) return;
      const w = document.createElement('span'); w.className = 'nowrap'; w.style.whiteSpace = 'nowrap';
      k.parentNode.insertBefore(w, k);
      if (pm) { prev.data = prev.data.slice(0, -pm[0].length); w.appendChild(document.createTextNode(pm[0])); }
      w.appendChild(k);
      if (nm) { next.data = next.data.slice(nm[0].length); w.appendChild(document.createTextNode(nm[0])); }
    });
  }

  /* ------------------------------------------------------------------ events */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (wheel && !e.target.closest('.wheel') && !(b && b.dataset.act === 'wheel')) closeWheel();
    if (!b || b.disabled || busy && b.dataset.act !== 'notthis') return;
    const a = b.dataset.act;
    if (a === 'unit') toggleUnit(b.dataset.u);
    else if (a === 'cat') { const g = b.dataset.g; if (S.open[S.mod] === g) toggleGroup(g); else setOpen(g); }
    else if (a === 'jump') { const g = b.dataset.g; if (S.open[S.mod] !== g) setOpen(g); else { const band = $(`.band[data-g="${g}"]`); $('#index').scrollTo({ top: band.offsetTop, behavior: reduced() ? 'auto' : 'smooth' }); } const c = $(`.band[data-g="${g}"] .cat`); c && c.focus({ preventScroll: true }); }
    else if (a === 'outline') toggleOutline();
    else if (a === 'og') toggleOg(b.dataset.g);
    else if (a === 'wheel') openWheel();
    else if (a === 'clear') { M[S.mod].order.forEach((id) => setUnit(id, false)); afterSel(); say('Selection cleared.'); }
    else if (a === 'start') startSession(plan().qs);
    else if (a === 'again') again();
    else if (a === 'done') { endResults(); }
    else if (a === 'reveal') reveal();
    else if (a === 'self') selfMark(b.dataset.v === '1');
    else if (a === 'pick') pick(b.dataset.c);
    else if (a === 'check') check();
    else if (a === 'next') next();
    else if (a === 'back') back();
    else if (a === 'notthis') notThis();
    else if (a === 'rv') rv(b.dataset.t);
    else if (a === 'rvw') { if ($('#rv').hidden || $('#rv').dataset.t !== 'worked') rv('worked'); $('#rv').scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); }
  });
  $$('.mod').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.mod === S.mod || S.view === 'q') return;
    if (S.view === 'results') endResults(false);
    S.mod = b.dataset.mod; store.set('mod', S.mod); closeWheel();
    $('#ticket').innerHTML = '';
    renderIndex(true);
  }));
  let raf = 0;
  $('#index').addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; railCur(); }); }, { passive: true });
  addEventListener('resize', () => { if (S.view === 'index') updateQueue(true); });

  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key, typing = e.target.matches && e.target.matches('input, textarea');
    if (S.view === 'q' && S.session) {
      if (busy) return;
      const s = S.session, q = s.qs[s.i];
      if (k === 'Escape') { e.preventDefault(); return back(); }
      if (k === 'Enter') {
        if (e.target.closest && e.target.closest('button') && !e.target.closest('.primary') && !s.st.done) return; // let buttons act
        e.preventDefault();
        if (s.st.done) return next();
        if (q.k === 'num') return check();
        if (q.k === 'predict' && !s.st.revealed) return reveal();
        return;
      }
      if (typing) return;
      if (k === ' ') {
        if (q.k === 'predict' && !s.st.revealed) { e.preventDefault(); return reveal(); }
        if (q.k === 'num' && !s.st.done) { e.preventDefault(); return rv('step'); }
        return;
      }
      if ((k === '1' || k === '2') && q.k === 'predict' && s.st.revealed && !s.st.done) { e.preventDefault(); return selfMark(k === '1'); }
      const ci = 'abcde'.indexOf(k.toLowerCase());
      if (ci >= 0 && k.length === 1 && q.k === 'pattern' && !s.st.done) { e.preventDefault(); return pick(D.cm2031.categories[ci].id); }
      return;
    }
    if (k === 'Escape') {
      if (wheel) return closeWheel();
      if (!$('#outline').hidden) return toggleOutline(false);
      if (S.view === 'results') return endResults();
      return;
    }
    if ((k === 'ArrowDown' || k === 'ArrowUp') && !typing && !wheel && !e.target.closest('.len')) {
      const scope = !$('#outline').hidden ? '#outline' : '#index';
      const items = $$(`${scope} .cat, ${scope} .fam, ${scope} .ogh, ${scope} .of:not([tabindex="-1"])`).filter((x) => x.offsetParent);
      if (!items.length) return;
      e.preventDefault();
      const i = items.indexOf(document.activeElement);
      const n = i < 0 ? 0 : clamp(i + (k === 'ArrowDown' ? 1 : -1), 0, items.length - 1);
      items[n].focus({ preventScroll: false });
      items[n].scrollIntoView({ block: 'nearest' });
    }
  });

  /* ------------------------------------------------------------------ go */
  const go = () => renderIndex(true);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(go); else go();
  window.__index = { S, P, plan, M }; // for the test script
})();
