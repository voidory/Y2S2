/* Arrows: the course read as electron flow. Sources on the left, sinks on the right, every family a ribbon
   from its source, through its row, into its sink. Ribbon width = audited marks; ink travelled along a ribbon = mastery;
   family weight = mastery (as in Index). Positions come from layout.js (frozen); source/sink tags from tags.js (provisional).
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
    get(k, d) { try { const v = localStorage.getItem('arrows3.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('arrows3.' + k, JSON.stringify(v)); } catch (e) { /* private mode: fine */ } },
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
  // electron sources and sinks (tags.js, provisional); CM2041: area → chunk → kind of question
  const TG = window.TAGS, LAYOUT = window.LAYOUT;
  (function ends() {
    const t = TG.cm2031, a = M.cm2031;
    a.heads = [t.srcHead, t.midHead, t.snkHead]; a.off = t.off;
    a.src = t.sources.map((x) => ({ ...x })); a.snk = t.sinks.map((x) => ({ ...x }));
    for (const g of a.groups) for (const u of g.units) {
      const f = t.fam[u.id];
      if (!f) { u.src = []; u.srcB = {}; u.snk = null; u.snkB = null; u.read = ''; continue; }
      u.src = f.src.map((x) => x.id); u.srcB = Object.fromEntries(f.src.map((x) => [x.id, x.basis]));
      u.snk = f.snk ? f.snk.id : null; u.snkB = f.snk ? f.snk.basis : null; u.read = f.read || '';
    }
    const b = M.cm2041; b.heads = [TG.cm2041.srcHead, TG.cm2041.midHead, TG.cm2041.snkHead]; b.off = null;
    b.src = b.groups.map((g) => ({ id: g.id, name: g.name }));
    b.snk = [...new Set(b.order.map((id) => b.byId[id].arrow))].map((k) => ({ id: k, name: k }));
    for (const g of b.groups) for (const u of g.units) { u.src = [g.id]; u.srcB = { [g.id]: 'own' }; u.snk = u.arrow; u.snkB = 'own'; u.read = ''; }
    for (const mod of ['cm2031', 'cm2041']) {
      const mm = M[mod];
      mm.srcById = Object.fromEntries(mm.src.map((x) => [x.id, x])); mm.snkById = Object.fromEntries(mm.snk.map((x) => [x.id, x]));
      mm.src.forEach((x) => { x.units = mm.order.filter((id) => mm.byId[id].src.includes(x.id)); });
      mm.snk.forEach((x) => { x.units = mm.order.filter((id) => mm.byId[id].snk === x.id); });
    }
  })();
  const ORD = [
    { id: 'inter', label: 'interleaved', note: 'families take turns' },
    { id: 'group', label: 'by group', note: 'in map order' },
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
    nav: Object.assign({ cm2031: 'cat', cm2041: 'cat' }, store.get('nav', {})),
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
  function slipText(mod, u) {
    const p = pr(mod, u.id);
    if (mod !== 'cm2041' || !p.slip) return '';
    for (const id of u.items) { const s = itemById[id].slips.find((x) => x.id === p.slip); if (s) return s.label; }
    return '';
  }
  function slipLabel(mod, u) {
    const p = pr(mod, u.id);
    if (mod !== 'cm2041' || !p.slip) return '';
    for (const id of u.items) { const s = itemById[id].slips.find((x) => x.id === p.slip); if (s) return `<span class="slip">${SVG.slip} open slip: ${s.label}</span>`; }
    return '';
  }

  /* ------------------------------------------------------------------ the map: sources | families | sinks, joined by ribbons */
  const metric = () => (phone() ? 'phone' : 'desk');
  const LY = (mod = S.mod) => LAYOUT[mod][metric()];
  const NS = 'http://www.w3.org/2000/svg';
  const f1 = (x) => +x.toFixed(1);
  // a filled ribbon from (x0, a0..a1) to (x1, b0..b1)
  const band = (x0, a0, a1, x1, b0, b1) => { const m = f1((x0 + x1) / 2); return `M${f1(x0)} ${a0}C${m} ${a0} ${m} ${b0} ${f1(x1)} ${b0}L${f1(x1)} ${b1}C${m} ${b1} ${m} ${a1} ${f1(x0)} ${a1}Z`; };
  // mastery as ink travelled along the ribbon: first the source half, then the sink half
  const split = (m, L, R) => (L && R ? [clamp(2 * m, 0, 1), clamp(2 * m - 1, 0, 1)] : L ? [m, 0] : [0, m]);
  // a curly arrow (quadratic) with a solid head, for the schematic glyphs and the arrow you draw
  function curly(x0, y0, cx, cy, x1, y1, hs = 5.5) {
    const a = Math.atan2(y1 - cy, x1 - cx), p = (t) => `${f1(x1 + hs * Math.cos(a + Math.PI + t))} ${f1(y1 + hs * Math.sin(a + Math.PI + t))}`;
    return `<path class="cv" d="M${f1(x0)} ${f1(y0)}Q${f1(cx)} ${f1(cy)} ${f1(x1)} ${f1(y1)}"/><path class="hd" d="M${f1(x1)} ${f1(y1)}L${p(0.42)}L${p(-0.42)}Z"/>`;
  }
  // generic electron-flow glyphs per category: schematic only, not a mechanism for any specific reaction
  const GLYPH = {
    acid: { t: 'lone pair → H⁺: a base’s lone pair takes H⁺ from H–A', s: `<text x="2" y="27">B</text><circle cx="13.5" cy="19.5" r="1.4"/><circle cx="13.5" cy="24.5" r="1.4"/>${curly(15, 16, 30, 0, 45, 15)}<text x="44" y="27">H</text><path class="bd" d="M54 22.5H64"/><text x="66" y="27">A</text>${curly(59, 24.5, 62, 35, 70, 30)}` },
    pinu: { t: 'π bond → E⁺: the C=C π bond gives its pair to an electrophile', s: `<text x="2" y="27">C</text><path class="bd" d="M12 20H26M12 24.5H26"/><text x="28" y="27">C</text>${curly(19, 17, 44, -2, 69, 15)}<text x="70" y="27">E</text><text x="79" y="20" class="sup">+</text>` },
    piel: { t: 'Nu → C=O: the nucleophile adds to C, the π bond goes to O', s: `<text x="2" y="27">Nu</text><text x="19" y="19" class="sup">−</text>${curly(15, 15, 31, 0, 47, 15)}<text x="46" y="27">C</text><path class="bd" d="M56 20H69M56 24.5H69"/><text x="71" y="27">O</text>${curly(62.5, 18, 68, 4, 76, 15)}` },
    sigma: { t: 'Nu → C–LG: the nucleophile attacks C, the C–LG bond goes to LG', s: `<text x="2" y="27">Nu</text><text x="19" y="19" class="sup">−</text>${curly(15, 15, 31, 0, 47, 15)}<text x="46" y="27">C</text><path class="bd" d="M56 22.5H65"/><text x="67" y="27">LG</text>${curly(60.5, 24.5, 64, 35, 72, 30.5)}` },
  };
  const glyph = (gid) => (GLYPH[gid] ? `<svg class="gly" viewBox="0 0 92 34" role="img" aria-label="Schematic: ${esc(GLYPH[gid].t)}"><title>Schematic, not a specific reaction: ${esc(GLYPH[gid].t)}</title>${GLYPH[gid].s}</svg>` : '');

  function cols() {
    const W = $('#index').clientWidth;
    if (phone()) { const pad = 12, xs = pad + 96, xm0 = xs + 34, xm1 = xm0 + 38, xt = xm1 + 34; return { W, pad, xs, xm0, xm1, xt, wl: 7 }; }
    const pad = 32, sw = clamp(W * 0.105, 118, 168), rl = clamp(W * 0.12, 96, 200), kw = clamp(W * 0.135, 150, 210);
    const xs = pad + sw + 14, xm0 = xs + rl, xt = W - pad - kw - 26, xm1 = xt - rl;
    return { W, pad, xs, xm0, xm1, xt, wl: 11 };
  }
  const wedgeLen = (h) => Math.max(S.x.wl, Math.min(18, (h + 6) * 0.55));
  function setCols() {
    const X = (S.x = cols()), sh = $('#sheet'); if (!sh) return;
    for (const k of ['xs', 'xm0', 'xm1', 'xt', 'pad']) sh.style.setProperty('--' + k, X[k] + 'px');
    const hd = $('#heads'); if (hd) for (const k of ['xs', 'xm0', 'xm1', 'xt', 'pad']) hd.style.setProperty('--' + k, X[k] + 'px');
    $$('.end.snk', sh).forEach((el) => el.style.setProperty('--wl', (wedgeLen(LY().snk[el.dataset.id].h) + 10) + 'px'));
  }

  function endLabel(mod, side, x) {
    const n = x.units.length, q = x.units.filter((id) => U(mod, id).q).length;
    return `${side === 'src' ? 'From' : 'Into'} ${x.name}: ${n} ${n === 1 ? M[mod].unitWord : M[mod].unitsWord}${q < n ? `, ${q} with questions` : ''}. Tap to take ${q === 1 ? 'it' : 'them'}, or drag to ${side === 'src' ? 'a sink' : 'a source'} for one pair.`;
  }
  function endsHTML(side) {
    const mod = S.mod, L = LY(), mm = M[mod], list = side === 'src' ? mm.src : mm.snk;
    return list.filter((x) => L[side][x.id]).map((x) => {
      const all = x.units.filter((id) => U(mod, id).q), on = all.length && all.every((id) => S.sel[mod].has(id));
      return `<button type="button" class="end ${side}${all.length ? '' : ' empty'}${on ? ' full' : ''}" data-act="end" data-side="${side}" data-id="${esc(x.id)}" style="top:${L[side][x.id].cy}px" aria-label="${esc(endLabel(mod, side, x))}"><span>${ts(x.name)}</span></button>`;
    }).join('');
  }
  function famHTML(mod, u, cls = 'fam') {
    const p = pr(mod, u.id), on = S.sel[mod].has(u.id), empty = !u.q;
    return `<button type="button" class="${cls}${empty ? ' empty' : ''}${on ? ' on' : ''}" data-act="unit" data-u="${u.id}" style="--m:${p.m}"
      aria-pressed="${on}"${empty ? ' aria-disabled="true"' : ''} aria-label="${esc(unitLabel(mod, u))}">
      <span class="code">${u.code}</span>
      <span class="fn">${ts(u.name)}<span class="delta"></span></span>
      <span class="fa">${ts(u.arrow)}${slipLabel(mod, u)}</span>${cls === 'fam' && pr(mod, u.id).slip && mod === 'cm2041' ? `<span class="fsl">${SVG.slip} open slip</span>` : ''}
      ${empty ? `<span class="nyet">no questions yet<span class="sep"> · </span><span class="nm">${u.marks} marks</span></span>` : `${ticks(p)}${ring(p)}<span class="cnt">${u.q} q</span>`}
    </button>`;
  }
  function catHTML(mod, g, y, h) {
    const mm = M[mod], avail = g.units.filter((u) => u.q).length;
    return `<button type="button" class="cat" data-act="cat" data-g="${g.id}" style="${y == null ? '' : `top:${y}px;height:${h}px;`}--wd:${(g.marks / mm.max).toFixed(3)};--m:${groupM(mod, g).toFixed(3)}"
      aria-label="${esc(g.name)}: ${g.marks} marks. ${avail ? `Take all ${avail} with questions.` : 'No questions yet.'}"><span class="bcode">${g.letter}</span><span class="cn">${ts(g.name)}</span>${mod === 'cm2031' ? glyph(g.id) : ''}<span class="mk">${g.marks} marks</span></button>`;
  }
  function midHTML() {
    const mod = S.mod, L = LY(), ph = phone();
    return L.rows.map((r) => {
      if (r.t === 'h') return catHTML(mod, M[mod].gById[r.g], r.y, r.h);
      const u = U(mod, r.id);
      if (ph) { const p = pr(mod, u.id), on = S.sel[mod].has(u.id); return `<button type="button" class="pc${u.q ? '' : ' empty'}${on ? ' on' : ''}" data-act="unit" data-u="${u.id}" style="top:${r.y}px;--m:${p.m}" aria-pressed="${on}"${u.q ? '' : ' aria-disabled="true"'} aria-label="${esc(unitLabel(mod, u))}">${u.code}</button>`; }
      return `<div class="slot" style="top:${r.y}px;height:${r.h}px">${famHTML(mod, u)}</div>`;
    }).join('');
  }
  function listHTML() { // phone: the families with their names, under the map
    const mod = S.mod;
    return `<div class="plist">${M[mod].groups.filter((g) => g.id !== M[mod].off).map((g) => `<section class="pg">${catHTML(mod, g)}<ol>${g.units.map((u) => `<li>${famHTML(mod, u)}</li>`).join('')}</ol></section>`).join('')}</div>`;
  }
  function offHTML() { // Outside the four: no single pair from a source to a sink, so no ribbon
    const mod = S.mod, gid = M[mod].off; if (!gid) return '';
    const g = M[mod].gById[gid], c = D.cm2031.categories.find((x) => x.id === gid);
    return `<section class="off">${catHTML(mod, g)}<p class="offb">${esc(c.blurb)} So they have no ribbon.</p>
      <ul class="offl">${g.units.map((u) => { const p = pr(mod, u.id), on = S.sel[mod].has(u.id);
        return `<li><button type="button" class="ru${u.q ? '' : ' empty'}${on ? ' on' : ''}" data-act="unit" data-u="${u.id}" style="--m:${p.m}" aria-pressed="${on}"${u.q ? '' : ' aria-disabled="true"'} aria-label="${esc(unitLabel(mod, u))}"><span class="rn">${ts(u.name)}<span class="delta"></span></span><span class="ra">${ts(u.arrow)}</span><span class="rq">${u.q ? `${u.q} q` : `no questions yet · ${u.marks} marks`}</span></button></li>`; }).join('')}</ul></section>`;
  }
  function headsHTML() {
    const h = M[S.mod].heads;
    return `<span class="h0">${esc(h[0])}</span><span class="h1">${esc(h[1])}</span><span class="h2">${esc(h[2])}</span>`;
  }

  function renderIndex(entrance) {
    const ix = $('#index'), mod = S.mod, L = LY();
    ix.innerHTML = `<div class="heads" id="heads">${headsHTML()}</div><div class="sheet" id="sheet" style="height:${L.H}px">
      <svg class="flows" id="flows" xmlns="${NS}"></svg><div class="ends">${endsHTML('src')}${endsHTML('snk')}</div><div class="mid">${midHTML()}</div><svg class="live" id="draw" aria-hidden="true"></svg></div>
      ${phone() ? listHTML() : ''}${offHTML()}<div class="endpad"></div>`;
    ix.classList.toggle('m41', mod === 'cm2041');
    S.metric = metric();
    $$('.mod').forEach((b) => b.setAttribute('aria-selected', b.dataset.mod === mod));
    setCols(); drawFlows();
    if (!$('#outline').hidden) renderOutline();
    updateTicket(); updateQueue(true); read('');
    if (entrance && !reduced()) buildIn();
  }
  function drawFlows() {
    const sv = $('#flows'); if (!sv) return;
    const L = LY(), X = S.x, mod = S.mod; let defs = '', body = '', nodes = '';
    sv.setAttribute('viewBox', `0 0 ${X.W} ${L.H}`); sv.setAttribute('width', X.W); sv.setAttribute('height', L.H);
    for (const r of L.rows) {
      if (r.t !== 'f') continue;
      const u = U(mod, r.id), e = L.ends[r.id], p = pr(mod, r.id), on = S.sel[mod].has(r.id);
      const pcs = [];
      for (const [sid, [b0, b1]] of Object.entries(e.L)) { const [a0, a1] = L.src[sid].slots[r.id]; pcs.push({ s: 'L', d: band(X.xs, a0, a1, X.xm0, b0, b1), inh: u.srcB[sid] === 'category' }); }
      if (e.R) { const [b0, b1, nid] = e.R, [a0, a1] = L.snk[nid].slots[r.id]; pcs.push({ s: 'R', d: band(X.xm1, b0, b1, X.xt, a0, a1), inh: u.snkB === 'category' }); }
      const hasL = pcs.some((q) => q.s === 'L'), hasR = pcs.some((q) => q.s === 'R'), [ml, mr] = split(p.m, hasL, hasR);
      const rect = (cls, x0, x1, k) => `<rect class="${cls}" x="${f1(x0)}" y="-2" width="${f1(x1 - x0)}" height="${L.H + 4}" style="transform:scaleX(${k})"/>`;
      defs += `<clipPath id="mk-${r.id}">${rect('cl', X.xs - 1, X.xm0 + 1, ml)}${rect('cr', X.xm1 - 1, X.xt + 1, mr)}</clipPath><clipPath id="sx-${r.id}">${rect('sw', X.xs - 1, X.xt + 1, on ? 1 : 0)}</clipPath>`;
      const paths = (cls) => pcs.map((q) => `<path class="${cls}${q.inh ? ' inh' : ''}" d="${q.d}"/>`).join('');
      body += `<g class="rb${u.q ? '' : ' empty'}${on ? ' on' : ''}" data-u="${r.id}" data-act="unit">${paths('tr')}<g clip-path="url(#sx-${r.id})">${paths('sx')}</g><g clip-path="url(#mk-${r.id})">${paths('ms')}</g>${pcs.some((q) => q.inh) ? pcs.filter((q) => q.inh).map((q) => `<path class="ol" d="${q.d}"/>`).join('') : ''}</g>`;
    }
    for (const [id, n] of Object.entries(L.src)) nodes += `<rect class="nb" data-end="src:${esc(id)}" x="${f1(X.xs - 3)}" y="${f1(n.cy - Math.max(n.h, 3) / 2)}" width="3" height="${f1(Math.max(n.h, 3))}"/>`;
    for (const [id, n] of Object.entries(L.snk)) { const h = n.h + 6, l = wedgeLen(n.h); nodes += `<path class="wg" data-end="snk:${esc(id)}" d="M${f1(X.xt)} ${f1(n.cy - h / 2)}L${f1(X.xt + l)} ${f1(n.cy)}L${f1(X.xt)} ${f1(n.cy + h / 2)}Z"/>`; }
    sv.innerHTML = `<defs>${defs}<clipPath id="reveal"><rect id="revealr" x="0" y="-2" width="${X.W}" height="${L.H + 4}"/></clipPath></defs><g class="rbs">${body}</g><g class="nodes">${nodes}</g>`;
    const lv = $('#draw'); lv.setAttribute('viewBox', `0 0 ${X.W} ${L.H}`); lv.setAttribute('width', X.W); lv.setAttribute('height', L.H);
  }
  // mastery ink: set or tween the two clip rects of a family
  function setInk(uid, m) {
    const L = LY(), e = L.ends[uid]; if (!e) return;
    const [ml, mr] = split(m, Object.keys(e.L).length > 0, !!e.R);
    const c = document.getElementById('mk-' + uid); if (!c) return;
    c.querySelector('.cl').style.transform = `scaleX(${ml})`; c.querySelector('.cr').style.transform = `scaleX(${mr})`;
  }
  function tweenInk(uid, m0, m1, dur = 1100) {
    if (reduced() || !document.getElementById('mk-' + uid)) { setInk(uid, m1); return Promise.resolve(); }
    return new Promise((res) => {
      const t0 = performance.now();
      const step = (t) => { const k = clamp((t - t0) / dur, 0, 1), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; setInk(uid, m0 + (m1 - m0) * e); if (k < 1) requestAnimationFrame(step); else res(); };
      requestAnimationFrame(step);
    });
  }
  // Entrance: the ribbons run out from the sources, left to right, like the arrows they are; then mastery ink travels along them.
  function buildIn() {
    const ix = $('#index'), L = LY(), mod = S.mod, rv = $('#revealr'), rbs = $('.rbs');
    $$('.heads span', ix).forEach((x, i) => x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 80 * i, fill: 'backwards' }));
    $$('.end.src', ix).forEach((x, i) => x.animate([{ opacity: 0, transform: 'translate(-14px,-50%)' }, { opacity: 1, transform: 'translate(0,-50%)' }], { duration: 520, delay: 60 + 40 * i, easing: EASE, fill: 'backwards' }));
    $$('.nb', ix).forEach((x) => x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 200, fill: 'backwards' }));
    if (rv && rbs) {
      rbs.setAttribute('clip-path', 'url(#reveal)');
      const a = rv.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 1150, delay: 260, easing: EASE_IO, fill: 'backwards' });
      a.onfinish = () => rbs.removeAttribute('clip-path');
    }
    $$('.mid > *, .plist .pg', ix).forEach((x, i) => x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: 520 + 22 * i, fill: 'backwards' }));
    $$('.wg', ix).forEach((x) => x.animate([{ opacity: 0, transform: 'translateX(-10px)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 1180, easing: EASE, fill: 'backwards' }));
    $$('.end.snk', ix).forEach((x, i) => x.animate([{ opacity: 0, transform: 'translate(-12px,-50%)' }, { opacity: 1, transform: 'translate(0,-50%)' }], { duration: 460, delay: 1220 + 40 * i, easing: EASE, fill: 'backwards' }));
    $$('.off', ix).forEach((x) => x.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 500, delay: 1300, easing: EASE, fill: 'backwards' }));
    // mastery ink travels from source to sink
    L.rows.filter((r) => r.t === 'f').forEach((r, i) => { const m = pr(mod, r.id).m; if (!m) return; setInk(r.id, 0); setTimeout(() => tweenInk(r.id, 0, m, 900), 1400 + 35 * i); });
  }

  /* ------------------------------------------------------------------ hover: light up what an element connects, and say it */
  let readT = 0;
  function read(t, html) { // html: already safe markup (slip labels carry rendered maths)
    const r = $('#read'); if (!r) return;
    r.innerHTML = html || (t ? ts(t) : (S.view === 'results' ? '' : esc(defaultRead())));
    clearTimeout(readT); if (phone() && t) readT = setTimeout(() => { r.innerHTML = ''; }, 3200); // on a phone it is a passing note over the map
  }
  function defaultRead() {
    if (phone()) return '';
    return S.mod === 'cm2031' ? 'Point at a source, a sink or a family. Tap to take it; drag from a source to a sink to take that pair.' : 'Physical chemistry has no electron flow: here the ribbons run from area, through chunk, to the kind of question.';
  }
  function relOf(el) {
    const mod = S.mod, mm = M[mod];
    if (!el) return null;
    if (el.matches('.end')) { const x = (el.dataset.side === 'src' ? mm.srcById : mm.snkById)[el.dataset.id]; return { ids: x.units, t: endLabel(mod, el.dataset.side, x).replace(/ Tap.*$/, '') + ' ' + x.units.map((id) => U(mod, id).name).join(', ') + '.' }; }
    if (el.matches('.cat')) { const g = mm.gById[el.dataset.g]; return { ids: g.units.map((u) => u.id), t: `${g.name}${g.arrow ? ': ' + g.arrow : ''} · ${g.marks} marks. Tap to take every ${mm.unitWord} in it with questions.` }; }
    const uid = el.dataset.u; if (!uid) return null;
    const u = U(mod, uid), src = u.src.map((s) => mm.srcById[s].name).join(' and '), snk = u.snk ? mm.snkById[u.snk].name : null;
    const path = mod === 'cm2031' ? u.arrow : `${mm.gById[u.g].name} → ${u.arrow}`;
    const sl = slipText(mod, u);
    const t = `${u.name}: ${path} · ${u.marks} marks · ${u.q ? `${u.q} question${u.q === 1 ? '' : 's'}` : 'no questions yet'}.${u.read ? ' ' + u.read : ''}`;
    return { ids: [uid], t, html: sl ? `${ts(t)} <span class="rsl">${SVG.slip} open slip: ${sl}</span>` : null };
  }
  function lightUp(ids) {
    const sh = $('#sheet'), ix = $('#index'); if (!sh) return;
    const set = ids ? new Set(ids) : null;
    ix.classList.toggle('hov', !!set);
    $$('.rb, .fam, .pc, .ru', ix).forEach((x) => x.classList.toggle('rel', !!set && set.has(x.dataset.u)));
    const mm = M[S.mod];
    $$('.end', ix).forEach((x) => { const e = (x.dataset.side === 'src' ? mm.srcById : mm.snkById)[x.dataset.id]; x.classList.toggle('rel', !!set && e.units.some((id) => set.has(id))); });
  }
  let hovEl = null;
  function hover(el) {
    if (drag && drag.moved) return;
    if (el === hovEl) return; hovEl = el;
    const r = relOf(el);
    if (!r) { lightUp(S.view === 'results' && S.results ? [...new Set(S.results.qs.map((q) => q.u))] : null); read(''); return; }
    lightUp(r.ids); read(r.t, r.html);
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
  // the ribbon inks in from source to sink when selected, and drains back when removed
  function inkRibbon(uid, on, delay = 0) {
    const g = $(`.rb[data-u="${uid}"]`), r = document.querySelector(`#sx-${uid} .sw`); if (!g || !r) return;
    g.classList.toggle('on', on);
    if (r._a) { r._a.cancel(); r._a = null; }
    if (reduced()) { r.style.transform = `scaleX(${on ? 1 : 0})`; return; }
    const from = getComputedStyle(r).transform === 'none' ? 1 : (new DOMMatrix(getComputedStyle(r).transform)).a;
    r.style.transform = `scaleX(${on ? 1 : 0})`;
    r._a = r.animate([{ transform: `scaleX(${from})` }, { transform: `scaleX(${on ? 1 : 0})` }], { duration: on ? 620 : 380, delay, easing: EASE_IO, fill: 'backwards' });
  }
  function refuse(uid) {
    const u = U(S.mod, uid);
    $$(`[data-u="${uid}"]:not(.rb)`).forEach((el) => { if (el.offsetParent) { el.classList.remove('refuse'); void el.offsetWidth; el.classList.add('refuse'); } });
    say(`${u.name}: no questions yet, ${u.marks} marks in the audit. It cannot be added.`); read(`${u.name}: no questions yet · ${u.marks} marks in the audit. It cannot be added.`);
  }
  function setUnit(uid, on, delay = 0) {
    const set = S.sel[S.mod];
    if (on === set.has(uid)) return false;
    on ? set.add(uid) : set.delete(uid);
    $$(`[data-u="${uid}"]:not(.rb)`).forEach((el) => sweep(el, on, delay));
    inkRibbon(uid, on, delay);
    return true;
  }
  function toggleUnit(uid) {
    const u = U(S.mod, uid);
    if (!u.q) return refuse(uid);
    const on = !S.sel[S.mod].has(uid);
    setUnit(uid, on); afterSel();
    say(`${u.name} ${on ? 'added' : 'removed'}. ${ticketText()}`);
  }
  // take a set: if every selectable one is in, remove them all; otherwise add the rest (staggered along the flow)
  function toggleSet(ids, label, el) {
    const av = ids.filter((id) => U(S.mod, id).q);
    if (!av.length) { if (el) { el.classList.remove('refuse'); void el.offsetWidth; el.classList.add('refuse'); } say(`${label}: no questions yet.`); read(`${label}: nothing here has questions yet.`); return; }
    const all = av.every((id) => S.sel[S.mod].has(id));
    av.forEach((id, i) => setUnit(id, !all, i * 70));
    afterSel();
    say(`${all ? 'Removed' : 'Added'} ${label}. ${ticketText()}`);
    if (!phone()) read(`${all ? 'Dropped' : 'Took'} ${label}: ${av.map((id) => U(S.mod, id).name).join(', ')}.`);
  }
  const toggleGroup = (gid) => { const g = M[S.mod].gById[gid]; toggleSet(g.units.map((u) => u.id), 'all of ' + g.name, $(`.cat[data-g="${gid}"]`)); };
  function toggleEnd(side, id) {
    const x = (side === 'src' ? M[S.mod].srcById : M[S.mod].snkById)[id];
    toggleSet(x.units, `everything ${side === 'src' ? 'from' : 'into'} ${x.name}`, $(`.end[data-side="${side}"][data-id="${CSS.escape(id)}"]`));
    if (side === 'src') ghostHint(id); // on touch the first tap is the first time a source is met
  }
  const pairIds = (a, b) => M[S.mod].order.filter((id) => { const u = U(S.mod, id); return u.src.includes(a) && u.snk === b; });
  function afterSel() {
    if (S.view === 'results') endResults(false);
    saveSel(); updateTicket(); updateQueue(); endsFull();
  }
  function endsFull() {
    const mod = S.mod, mm = M[mod];
    $$('.end').forEach((x) => { const e = (x.dataset.side === 'src' ? mm.srcById : mm.snkById)[x.dataset.id], av = e.units.filter((id) => U(mod, id).q); x.classList.toggle('full', av.length > 0 && av.every((id) => S.sel[mod].has(id))); });
  }

  /* ------------------------------------------------------------------ gestures: draw an arrow from a source to a sink; paint down the rows */
  let drag = null, noClick = false;
  const sheetPt = (e) => { const r = $('#sheet').getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function nodePt(side, id) { const n = LY()[side][id], X = S.x; return side === 'src' ? [X.xs + 2, n.cy] : [X.xt + wedgeLen(n.h) + 2, n.cy]; }
  function liveArrow(p0, p1, snapped) {
    const lv = $('#draw'); if (!lv) return;
    const [x0, y0] = p0, [x1, y1] = p1, dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 1;
    const lift = clamp(d * 0.34, 30, 300), cx = (x0 + x1) / 2 + (dy / d) * lift * (dx >= 0 ? 1 : -1), cy = (y0 + y1) / 2 - Math.abs(dx / d) * lift;
    const c = curly(x0, y0, cx, cy, x1, y1, 13);
    lv.innerHTML = `<g class="la${snapped ? ' snap' : ''}">${c.replace('class="cv"', 'class="halo"').replace(/<path class="hd"[^>]*>/, '')}${c}</g>`;
  }
  // First time a source is pointed at (or tapped, on touch): ghost arrows from it towards its sinks, once per browser.
  function ghostHint(id) {
    if (store.get('hinted', false) || drag) return;
    const lv = $('#draw'), mm = M[S.mod], x = mm.srcById[id]; if (!lv || !x) return;
    store.set('hinted', true);
    const snks = [...new Set(x.units.map((u) => U(S.mod, u).snk).filter((k) => k && LY().snk[k]))];
    const to = S.mod === 'cm2031' ? 'a sink' : 'a kind of question';
    read(`Drag from here to ${to} to take that pair. Tap to take everything from ${x.name}.`);
    if (!snks.length) return;
    const p0 = nodePt('src', id);
    const arcs = snks.map((k) => { const p1 = nodePt('snk', k), dx = p1[0] - p0[0], dy = p1[1] - p0[1], d = Math.hypot(dx, dy) || 1, lift = clamp(d * 0.22, 24, 140);
      return curly(p0[0], p0[1], (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2 - lift, p1[0], p1[1], 11); });
    const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'gh');
    g.innerHTML = arcs.map((c) => c.replace('class="cv"', 'class="halo"').replace(/<path class="hd"[^>]*>/, '')).join('') + arcs.join('');
    lv.appendChild(g);
    const gone = () => { if (g.isConnected) g.parentNode.removeChild(g); };
    if (reduced()) { setTimeout(gone, 3200); return; }
    $$('.cv, .halo', g).forEach((p, i) => { const L = p.getTotalLength(), j = i % arcs.length;
      p.style.strokeDasharray = `${L} ${L}`; p.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: 900, delay: 120 * j, easing: EASE, fill: 'backwards' }); });
    $$('.hd', g).forEach((h, j) => h.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 120 * j + 820, fill: 'backwards' }));
    g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, delay: 2600 + 120 * arcs.length, fill: 'forwards' }).onfinish = gone;
  }
  function pointerDown(e) {
    if (S.view === 'q' || e.button > 0) return;
    const end = e.target.closest('.end'), row = e.target.closest('.fam, .pc');
    if (end) drag = { k: 'arrow', side: end.dataset.side, id: end.dataset.id, x0: e.clientX, y0: e.clientY, moved: false, el: end };
    else if (row && (row.closest('.sheet') || row.closest('.plist'))) drag = { k: 'paint', row, x0: e.clientX, y0: e.clientY, moved: false, state: null, done: new Set() };
  }
  function pointerMove(e) {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 7) return;
    if (!drag.moved) { drag.moved = true; $('#index').classList.add('drawing'); }
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    if (drag.k === 'arrow') {
      const other = drag.side === 'src' ? 'snk' : 'src';
      const t = hit && hit.closest(`.end.${other}, .wg, .nb`);
      let tid = null;
      if (t) { const de = t.dataset.end; if (t.matches('.end')) tid = t.dataset.id; else if (de && de.startsWith(other + ':')) tid = de.slice(other.length + 1); }
      drag.target = tid;
      const a = nodePt(drag.side, drag.id), b = tid ? nodePt(other, tid) : sheetPt(e);
      const [s, k] = drag.side === 'src' ? [a, b] : [b, a];
      liveArrow(s, k, !!tid);
      const srcId = drag.side === 'src' ? drag.id : tid, snkId = drag.side === 'src' ? tid : drag.id;
      if (tid) {
        const ids = pairIds(srcId, snkId), mm = M[S.mod];
        lightUp(ids);
        read(ids.length ? `${mm.srcById[srcId].name} → ${mm.snkById[snkId].name}: ${ids.map((id) => U(S.mod, id).name).join(', ')}. Let go to take ${ids.length === 1 ? 'it' : 'them'}.` : `${mm.srcById[srcId].name} → ${mm.snkById[snkId].name}: no family on this map goes this way.`);
      } else {
        const x = (drag.side === 'src' ? M[S.mod].srcById : M[S.mod].snkById)[drag.id];
        lightUp(x.units); read(`${drag.side === 'src' ? 'From' : 'Into'} ${x.name}: draw to ${drag.side === 'src' ? 'a sink' : 'a source'} to take one pair.`);
      }
    } else {
      const r = hit && hit.closest('.fam, .pc');
      if (!r || !r.dataset.u) return;
      if (drag.state == null) { const u0 = drag.row.dataset.u; drag.state = !S.sel[S.mod].has(u0); if (U(S.mod, u0).q) setUnit(u0, drag.state); drag.done.add(u0); }
      const uid = r.dataset.u; if (drag.done.has(uid)) return; drag.done.add(uid);
      if (U(S.mod, uid).q) { setUnit(uid, drag.state); updateTicket(); updateQueue(); }
    }
  }
  function pointerUp() {
    if (!drag) return;
    const d = drag; drag = null; $('#index').classList.remove('drawing');
    if (!d.moved) return;
    noClick = true; setTimeout(() => { noClick = false; }, 60);
    if (d.k === 'paint') { afterSel(); say(ticketText()); hovEl = null; return; }
    const lv = $('#draw');
    if (d.target) {
      const srcId = d.side === 'src' ? d.id : d.target, snkId = d.side === 'src' ? d.target : d.id, mm = M[S.mod];
      const ids = pairIds(srcId, snkId);
      if (ids.length) toggleSet(ids, `${mm.srcById[srcId].name} → ${mm.snkById[snkId].name}`);
      else read(`${mm.srcById[srcId].name} → ${mm.snkById[snkId].name}: no family on this map goes this way.`);
    }
    const g = $('.la', lv);
    if (g && !reduced()) g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 520, delay: d.target ? 380 : 0, fill: 'forwards' }).onfinish = () => { lv.innerHTML = ''; };
    else lv.innerHTML = '';
    hovEl = null; setTimeout(() => lightUp(null), d.target ? 900 : 0);
  }

  /* ------------------------------------------------------------------ navigator: the same families, grouped by category, by source or by sink */
  const AXES = { cm2031: [['cat', 'category'], ['src', 'source'], ['snk', 'sink']], cm2041: [['cat', 'area'], ['snk', 'kind']] };
  function navGroups(mod, axis) {
    const mm = M[mod];
    if (axis === 'cat') return mm.groups.map((g) => ({ id: g.id, l: g.letter, name: g.name, units: g.units.map((u) => u.id), wd: g.marks / mm.max }));
    const list = axis === 'src' ? mm.src : mm.snk, out = list.map((x) => ({ id: x.id, l: '', name: x.name, units: x.units, wd: 0.42 }));
    const none = mm.order.filter((id) => (axis === 'src' ? !U(mod, id).src.length : !U(mod, id).snk));
    if (none.length) out.push({ id: '_none', l: '', name: axis === 'src' ? 'No single source' : 'No single sink', units: none, wd: 0.42 });
    return out;
  }
  const navM = (mod, ids) => { let a = 0, w = 0; ids.forEach((id) => { const u = U(mod, id); a += pr(mod, id).m * u.marks; w += u.marks; }); return w ? a / w : 0; };
  function renderOutline() {
    const mod = S.mod, o = $('#outline'), axis = AXES[mod].some((a) => a[0] === S.nav[mod]) ? S.nav[mod] : 'cat';
    const gs = navGroups(mod, axis);
    if (![...S.oexp[mod]].some((k) => k.startsWith(axis + ':'))) gs.slice(0, 2).forEach((g) => S.oexp[mod].add(axis + ':' + g.id));
    o.innerHTML = `<p class="ohint">Every ${M[mod].unitWord}, by ${AXES[mod].map(([id, w]) => `<button type="button" class="ax" data-act="nav" data-ax="${id}" aria-pressed="${id === axis}">${w}</button>`).join(' · ')}. Selecting here selects on the map. <button type="button" class="tl" data-act="outline">Close</button></p>`
      + gs.map((g) => {
        const k = axis + ':' + g.id, ex = S.oexp[mod].has(k), gm = navM(mod, g.units);
        return `<section class="og" data-g="${esc(g.id)}"><button type="button" class="ogh" data-act="og" data-k="${esc(k)}" aria-expanded="${ex}" style="--m:${gm.toFixed(3)};--wd:${g.wd.toFixed(3)}">
          <span class="l">${axis === 'cat' ? g.l : ''}</span><span class="n">${ts(g.name)}</span><span class="hb" role="img" aria-label="mastery ${pct(gm)}"><i></i></span>${SVG.chev}</button>
          <div class="ogl${ex ? '' : ' shut'}"><div><ul>${g.units.map((id) => {
            const u = U(mod, id), p = pr(mod, id), on = S.sel[mod].has(id);
            return `<li><button type="button" class="of${u.q ? '' : ' empty'}${on ? ' on' : ''}" data-act="unit" data-u="${id}" style="--m:${p.m}" aria-pressed="${on}"${u.q ? '' : ' aria-disabled="true"'} aria-label="${esc(unitLabel(mod, u))}"${ex ? '' : ' tabindex="-1"'}>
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
      if (!reduced()) $$('.og', o).forEach((s, i) => s.animate([{ opacity: 0, transform: 'translateX(-16px)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 120 + i * 40, easing: EASE, fill: 'backwards' }));
      setTimeout(() => { const f = $('.ogh', o); f && f.focus({ preventScroll: true }); }, 30);
    } else {
      const done = () => { o.hidden = true; const t = $('.otog'); t && t.focus({ preventScroll: true }); };
      if (reduced()) done(); else o.animate([{ transform: 'none', opacity: 1 }, { transform: phone() ? 'translateY(-24px)' : 'translateX(-100%)', opacity: phone() ? 0 : 1 }], { duration: 300, easing: EASE_IO }).onfinish = done;
    }
    $$('.otog').forEach((t) => t.setAttribute('aria-expanded', open));
  }
  function toggleOg(k) {
    const mod = S.mod, ex = !S.oexp[mod].has(k);
    ex ? S.oexp[mod].add(k) : S.oexp[mod].delete(k);
    const btn = $$('.ogh').find((b) => b.dataset.k === k), sec = btn.closest('.og');
    btn.setAttribute('aria-expanded', ex);
    $('.ogl', sec).classList.toggle('shut', !ex);
    $$('.of', sec).forEach((b) => (ex ? b.removeAttribute('tabindex') : b.setAttribute('tabindex', '-1')));
    if (ex && !reduced()) $$('.of', sec).forEach((b, i) => b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 60 + 30 * i, fill: 'backwards' }));
  }
  function setNav(ax) {
    const mod = S.mod; if (S.nav[mod] === ax) return;
    S.nav[mod] = ax; store.set('nav', S.nav);
    const o = $('#outline'), old = $$('.og', o).map((x) => x.getBoundingClientRect().top);
    renderOutline();
    if (!reduced()) $$('.og', o).forEach((s, i) => s.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 340, delay: i * 35, easing: EASE, fill: 'backwards' }));
    const b = $(`.ax[data-ax="${ax}"]`, o); b && b.focus({ preventScroll: true });
    void old;
  }


  /* ------------------------------------------------------------------ ticket: one sentence whose words are the controls */
  function joinAnd(parts) { return parts.length <= 1 ? parts.join('') : parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1]; }
  // name the selection the way the map groups it: whole categories, then whole sinks, then whole sources, then single families
  function whatParts(mod = S.mod) {
    const mm = M[mod], sel = new Set(mm.order.filter((id) => S.sel[mod].has(id) && U(mod, id).q)), left = new Set(sel), parts = [];
    const take = (ids, t) => { const av = ids.filter((id) => U(mod, id).q); if (av.length > 1 && av.every((id) => left.has(id))) { parts.push({ t, ids: av }); av.forEach((id) => left.delete(id)); } };
    mm.groups.forEach((g) => take(g.units.map((u) => u.id), 'all ' + g.name.charAt(0).toLowerCase() + g.name.slice(1)));
    if (mod === 'cm2031') {
      mm.snk.forEach((x) => take(x.units, 'everything into ' + x.name));
      mm.src.forEach((x) => take(x.units, 'everything from ' + x.name));
    } else mm.snk.forEach((x) => take(x.units, 'every ' + x.name + ' chunk'));
    const order = (p) => mm.order.indexOf(p.ids ? p.ids[0] : p.id);
    [...left].forEach((id) => parts.push({ t: U(mod, id).name, id }));
    parts.sort((a, b) => order(a) - order(b));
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
      t.innerHTML = `<p class="sent"><span class="quiet">${S.mod === 'cm2031' ? 'Pick a family, a category, a source or a sink, or draw an arrow from a source to a sink.' : 'Pick a chunk, an area or a kind of question.'}</span></p><button type="button" class="start" disabled>${SVG.tri}Start</button>`;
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
    wheel.addEventListener('click', (e) => { // hit-test by the drawn rows: in the 3D drum the front word's box swallows clicks meant for its neighbours (fix from Lines)
      const li = (e.clientY && $$('li', wheel).find((l) => { const r = l.getBoundingClientRect(); return +l.style.opacity > 0.1 && e.clientY >= r.top && e.clientY < r.bottom; })) || e.target.closest('li'); if (li) { choose(+li.dataset.i); setTimeout(closeWheel, reduced() ? 0 : 380); } });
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
    const c = $$(`#index .fam[data-u="${uid}"], #index .pc[data-u="${uid}"], #index .ru[data-u="${uid}"]`).find((el) => { if (!el.offsetParent) return false; const r = el.getBoundingClientRect(); return r.bottom > ir.top + 4 && r.top < ir.bottom - 4; });
    return c || $('#ticket .start') || $('#ticket');
  }

  /* ------------------------------------------------------------------ session */
  let busy = false;
  async function startSession(qs) {
    if (!qs.length || busy) return;
    busy = true; closeWheel(); toggleOutline(false); lightUp(null);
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
    $('#qv').innerHTML = `<div class="qtop"><button type="button" class="qback" data-act="back" aria-label="Back to the map (Esc)">${SVG.back} Map <span class="kc">Esc</span></button>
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
    $('.keys').innerHTML = h + k('Esc', 'map');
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
    setTimeout(() => { const pb = $('.primary', fb); pb && pb.focus({ preventScroll: true }); }, reduced() ? 0 : 200);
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

  /* ------------------------------------------------------------------ results: back on the map; ink moves along each family's ribbon, in turn */
  async function finish() {
    const s = S.session; if (busy) return; busy = true;
    const n = s.res.filter((r) => r != null).length;
    s.qs = s.qs.slice(0, n); s.res = s.res.slice(0, n);
    if (!reduced()) await morph($('.qline').getBoundingClientRect(), FULL(), 400);
    $('#qv').hidden = true; $('#app').removeAttribute('aria-hidden');
    S.view = 'results'; S.results = s; S.session = null;
    const inS = new Set(s.qs.map((q) => q.u)); const units = M[s.mod].order.filter((id) => inS.has(id));
    const ix = $('#index'); ix.scrollTop = s.scroll;
    if (phone()) { const r = $(`.pc[data-u="${units[0]}"]`) || $(`.ru[data-u="${units[0]}"]`); if (r && (r.offsetTop > ix.scrollTop + ix.clientHeight - 80)) ix.scrollTop = Math.max(0, r.offsetTop - 120); }
    renderResultsDock(s);
    lightUp(units); read(`This session: ${units.map((id) => U(s.mod, id).name).join(', ')}. The ink on each ribbon moves to its new mastery.`);
    const to = visibleUnitEl(s.qs[0].u);
    if (!reduced()) { const a = await morph(FULL(), to.getBoundingClientRect(), 480, 'cubic-bezier(.6,0,.15,1)'); await inkOff(a); }
    busy = false;
    const st = $('#ticket .start'); st && st.focus({ preventScroll: true });
    reweight(s, units);
  }
  function reweight(s, units) {
    const mod = s.mod;
    units.forEach((id, i) => {
      const p = pr(mod, id), d = p.m - s.startM[id];
      const fresh = s.qs.filter((q) => q.u === id).length;
      setTimeout(() => {
        tweenInk(id, s.startM[id], p.m, 1100);
        $$(`[data-u="${id}"]:not(.rb)`).forEach((el) => {
          el.style.setProperty('--m', p.m);
          const dl = $('.delta', el);
          if (dl) { dl.textContent = `${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(2)}`; dl.classList.add('show'); }
          const tk = $('.ticks', el); if (tk) tk.outerHTML = ticks(p, Math.min(fresh, p.hist.length));
          const rg = $('.ring', el); if (rg) rg.outerHTML = ring(p);
          el.setAttribute('aria-label', unitLabel(mod, U(mod, id)));
        });
        const g = M[mod].gById[U(mod, id).g], gm = groupM(mod, g).toFixed(3);
        $$(`.cat[data-g="${g.id}"]`).forEach((el) => el.style.setProperty('--m', gm));
      }, reduced() ? 0 : 250 + i * 650);
    });
    const right = s.res.filter(Boolean).length;
    say(`Session done: ${right} of ${s.res.length} right. Each family's ribbon shows its new mastery.`);
  }
  function renderResultsDock(s) {
    const t = $('#ticket'), q = $('#queue'), dock = $('#dock');
    const right = s.res.filter(Boolean).length, miss = s.res.length - right;
    t.innerHTML = `<div class="score">${right}<small> of ${s.res.length} right</small></div>
      <p class="rline">Ink along a ribbon is mastery: it moved with your answers (prototype rule: +0.10 right, −0.05 missed).</p>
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
    lightUp(null); read('');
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
    if (noClick && b && b.closest('#index')) { noClick = false; return; }
    if (!b || b.disabled || busy && b.dataset.act !== 'notthis') return;
    const a = b.dataset.act;
    if (a === 'unit') toggleUnit(b.dataset.u);
    else if (a === 'cat') toggleGroup(b.dataset.g);
    else if (a === 'end') toggleEnd(b.dataset.side, b.dataset.id);
    else if (a === 'outline') toggleOutline();
    else if (a === 'og') toggleOg(b.dataset.k);
    else if (a === 'nav') setNav(b.dataset.ax);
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
  const ixEl = $('#index');
  ixEl.addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse') return; const t = e.target.closest('.end, .cat, .fam, .pc, .ru, .rb'); hover(t); if (t && t.matches('.end.src')) ghostHint(t.dataset.id); });
  ixEl.addEventListener('pointerleave', () => hover(null));
  ixEl.addEventListener('focusin', (e) => { if (!phone() && e.target.matches(':focus-visible')) hover(e.target.closest('.end, .cat, .fam, .pc, .ru')); });
  ixEl.addEventListener('pointerdown', pointerDown);
  addEventListener('pointermove', pointerMove);
  addEventListener('pointerup', pointerUp);
  addEventListener('pointercancel', () => { if (drag) { drag = null; $('#index').classList.remove('drawing'); const lv = $('#draw'); if (lv) lv.innerHTML = ''; lightUp(null); } });
  let rz = 0;
  addEventListener('resize', () => {
    clearTimeout(rz); rz = setTimeout(() => {
      if (S.view === 'q') return;
      if (S.metric !== metric()) { renderIndex(false); if (S.view === 'results' && S.results) renderResultsDock(S.results); return; }
      setCols(); drawFlows(); if (S.view === 'index') updateQueue(true);
    }, 120);
  });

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
      const inO = !$('#outline').hidden;
      const items = (inO ? $$('#outline .ogh, #outline .of:not([tabindex="-1"])') : $$(phone() ? '#index .plist .cat, #index .plist .fam, #index .off .cat, #index .off .ru' : '#index .mid .cat, #index .mid .fam, #index .off .cat, #index .off .ru')).filter((x) => x.offsetParent);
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
  window.__index = { S, P, plan, M, LY }; // for the test script
})();
