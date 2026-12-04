/* Lines: the course as a transit map.
   Lines = electron-flow categories (CM2041: areas). Stations = families (chunks). Platform length = audited marks.
   Platform fill (in the line's ink) = mastery; the station name's weight = mastery too. Rings = interchanges: an entry
   filed on one line whose `accept` names another line also counts there. Station order along a line: DATA's order, so the code is the position.
   Everything shown comes from window.DATA; progress is DATA.sample (made up) plus answers given on this page. */
(function () {
  'use strict';
  const D = window.DATA, LAY = window.LAYOUT, TAGS = window.TAGS;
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
    get(k, d) { try { const v = localStorage.getItem('lines3.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('lines3.' + k, JSON.stringify(v)); } catch (e) { /* private mode: fine */ } },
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
  // line inks: muted, each ≥ 5.3:1 on bone, none near vermilion (contrast.cjs checks them, and their separation under CVD)
  const INK = { acid: 'var(--l1)', pinu: 'var(--l2)', piel: 'var(--l3)', sigma: 'var(--l4)', out: 'var(--l5)', T: 'var(--l2)', K: 'var(--l3)', S: 'var(--l5)' };
  const entryById = Object.fromEntries(D.cm2031.entries.map((e) => [e.id, e]));
  const M = {};
  (function build31() {
    const a = D.cm2031, fam = Object.fromEntries(a.families.map((f) => [f.id, f])), cm = Object.fromEntries(a.chunks.map((c) => [c.id, c.marks]));
    M.cm2031 = {
      code: 'CM2031', unitWord: 'station', unitsWord: 'stations',
      groups: a.categories.map((c, gi) => {
        const fams = a.families.filter((f) => f.cat === c.id); // DATA's order: a station's code is its position
        const ch = new Set(); fams.forEach((f) => f.chunks.forEach((x) => ch.add(x)));
        return {
          id: c.id, letter: LET[gi], name: c.name, arrow: c.arrow, blurb: c.blurb,
          marks: [...ch].reduce((s, x) => s + (cm[x] || 0), 0),
          units: fams.map((f, i) => ({ id: f.id, g: c.id, code: LET[gi] + (i + 1), name: f.name, arrow: f.arrow, marks: f.marks, note: f.note, q: f.entries.length * 2, entries: f.entries, sample: f.sample })),
        };
      }),
    };
    // interchanges, read from DATA: entries of a family whose `accept` names another line
    const xs = {};
    a.entries.forEach((e) => e.accept.forEach((l) => { const k = `${e.fam}>${l}`; (xs[k] = xs[k] || { id: 'x:' + k, key: k, fam: e.fam, line: l, entries: [] }).entries.push(e.id); }));
    M.cm2031.xs = Object.values(xs);
  })();
  (function build41() {
    const b = D.cm2041, ch = Object.fromEntries(b.chunks.map((c) => [c.id, c]));
    M.cm2041 = {
      code: 'CM2041', unitWord: 'station', unitsWord: 'stations', xs: [],
      groups: b.areas.map((ar) => {
        const cs = b.chunks.filter((c) => c.area === ar.id); // DATA's order
        return {
          id: ar.id, letter: ar.id, name: ar.name, arrow: null, blurb: null, marks: cs.reduce((s, c) => s + c.marks, 0),
          units: cs.map((c) => ({ id: c.id, g: ar.id, code: c.id, name: c.name, arrow: c.kind, marks: c.marks, note: c.blurb, q: c.items.length, items: c.items, sample: c.sample })),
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
    mm.xById = Object.fromEntries(mm.xs.map((x) => [x.id, x]));
    mm.groups.forEach((g) => { g.xs = mm.xs.filter((x) => x.line === g.id); });
    mm.lay = LAY[mod];
  }
  const itemById = Object.fromEntries(D.cm2041.items.map((i) => [i.id, i]));
  const U = (mod, id) => M[mod].byId[id];
  const X = (mod, id) => M[mod].xById[id];
  const isX = (id) => id.startsWith('x:');
  const xNames = (x) => x.entries.map((id) => entryById[id].name).join(' · ');
  const ORD = [
    { id: 'inter', label: 'interleaved', note: 'stations take turns' },
    { id: 'group', label: 'by line', note: 'line by line, in map order' },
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
    sel: { cm2031: new Set(store.get('sel.cm2031', [])), cm2041: new Set(store.get('sel.cm2041', [])) },
    order: ORD.some((o) => o.id === store.get('order')) ? store.get('order') : 'inter',
    cap: CAPS.includes(store.get('cap')) ? store.get('cap') : 10,
    oexp: { cm2031: new Set(store.get('oexp.cm2031', ['pinu', 'piel'])), cm2041: new Set(store.get('oexp.cm2041', ['T'])) },
    view: 'map', mode: 'net', session: null, runs: 0, results: null,
  };
  const selectable = (mod, id) => (isX(id) ? !!X(mod, id) : !!(U(mod, id) && U(mod, id).q));
  for (const mod of MODS) for (const id of [...S.sel[mod]]) if (!selectable(mod, id)) S.sel[mod].delete(id);
  const saveSel = () => MODS.forEach((m) => store.set('sel.' + m, [...S.sel[m]]));

  /* ------------------------------------------------------------------ session planning */
  const qkey = (q) => q.k + ':' + (q.e ? q.e.id : q.it.id);
  function qsFor(mod, uid, only) {
    const u = U(mod, uid);
    if (mod === 'cm2031') {
      const E = (only || u.entries).map((id) => entryById[id]);
      // every predict before any pattern: the pattern question shows the product
      return [...E.map((e) => ({ k: 'predict', u: uid, e })), ...E.map((e) => ({ k: 'pattern', u: uid, e }))];
    }
    return u.items.map((id) => ({ k: 'num', u: uid, it: itemById[id] }));
  }
  function plan(mod = S.mod, order = S.order, cap = S.cap) {
    const mm = M[mod], sel = S.sel[mod];
    const queues = mm.order.filter((id) => sel.has(id) && U(mod, id).q).map((id) => ({ id, p: pr(mod, id), qs: qsFor(mod, id) }));
    // interchange rings: their entries join their home station's queue (once), tagged with the ring
    for (const x of mm.xs) {
      if (!sel.has(x.id) || sel.has(x.fam)) continue;
      let q = queues.find((z) => z.id === x.fam);
      if (!q) { q = { id: x.fam, p: pr(mod, x.fam), qs: [] }; queues.push(q); }
      const have = new Set(q.qs.map(qkey));
      const add = qsFor(mod, x.fam, x.entries).filter((z) => !have.has(qkey(z))).map((z) => ({ ...z, x: x.id }));
      q.qs = [...q.qs.filter((z) => z.k === 'predict'), ...add.filter((z) => z.k === 'predict'), ...q.qs.filter((z) => z.k === 'pattern'), ...add.filter((z) => z.k === 'pattern')];
    }
    queues.sort((a, b) => mm.order.indexOf(a.id) - mm.order.indexOf(b.id));
    let out;
    if (order === 'group') out = queues.flatMap((x) => x.qs);
    else if (order === 'weak') out = [...queues].sort((a, b) => (a.p.seen ? a.p.m : 0.5) - (b.p.seen ? b.p.m : 0.5)).flatMap((x) => x.qs);
    else if (order === 'due') out = [...queues].sort((a, b) => (b.p.seen ? b.p.days : Infinity) - (a.p.seen ? a.p.days : Infinity)).flatMap((x) => x.qs);
    else if (order === 'shuffle') {
      out = queues.flatMap((x) => x.qs); const R = rng(hash('seed' + S.runs + queues.map((z) => z.id).join()));
      for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
      for (let i = 0; i < out.length; i++) { // keep each predict before its own pattern question
        if (out[i].k !== 'pattern') continue;
        const j = out.findIndex((q, x) => x > i && q.k === 'predict' && q.e === out[i].e);
        if (j > i) [out[i], out[j]] = [out[j], out[i]];
      }
    } else { // interleaved: round-robin across stations, so neighbours differ
      out = []; const qq = queues.map((x) => [...x.qs]);
      while (qq.some((x) => x.length)) qq.forEach((x) => { if (x.length) out.push(x.shift()); });
    }
    return { units: queues.map((z) => z.id), all: out, qs: cap === 'all' ? out : out.slice(0, cap) };
  }
  const stopOf = (q) => q.x || q.u; // where a question sits on the map: its station, or the ring it came through

  /* ------------------------------------------------------------------ small renderers */
  function ticks(p, fresh = 0) {
    if (!p.hist.length) return '<span class="ticks none" aria-hidden="true"></span>';
    return `<span class="ticks" aria-hidden="true">${p.hist.map((h, i) => `<i class="${h ? '' : 'x'}${i >= p.hist.length - fresh ? ' new' : ''}"></i>`).join('')}</span>`;
  }
  const pct = (m) => Math.round(m * 100) + '%';
  const daysTxt = (p) => (p.seen ? (p.days === 0 ? 'practised today' : `practised ${p.days} day${p.days === 1 ? '' : 's'} ago`) : 'not practised yet');
  function unitLabel(mod, u) {
    const p = pr(mod, u.id);
    if (!u.q) return `${u.code} ${u.name}: no questions yet, ${u.marks} marks in the audit`;
    return `${u.code} ${u.name}: ${u.q} question${u.q === 1 ? '' : 's'}, ${p.seen ? 'mastery ' + pct(p.m) + ', ' + p.n + ' attempts' : 'not practised yet'}`;
  }
  function xLabel(mod, x) {
    const h = U(mod, x.fam), l = M[mod].gById[x.line];
    return `Interchange on line ${l.letter}: ${strip(xNames(x))}, filed under ${h.code} ${h.name} and also counted as ${l.name}. ${x.entries.length * 2} questions.`;
  }
  function slipLabel(mod, u) {
    const p = pr(mod, u.id);
    if (mod !== 'cm2041' || !p.slip) return '';
    for (const id of u.items) { const s = itemById[id].slips.find((x) => x.id === p.slip); if (s) return `<span class="slip">${SVG.slip} open slip: ${s.label}</span>`; }
    return '';
  }

  /* ------------------------------------------------------------------ geometry along a line (positions come frozen from layout.js) */
  function segsOf(pts) { let acc = 0; return pts.slice(1).map((b, i) => { const a = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); const s = { a, b, L, ux: (b[0] - a[0]) / L, uy: (b[1] - a[1]) / L, a0: acc }; acc += L; return s; }); }
  function arcOn(gid, [x, y]) {
    let best = null;
    for (const s of segsOf(M[S.mod].lay.lines[gid].pts)) {
      const t = clamp((x - s.a[0]) * s.ux + (y - s.a[1]) * s.uy, 0, s.L), d = Math.hypot(s.a[0] + s.ux * t - x, s.a[1] + s.uy * t - y);
      if (!best || d < best.d) best = { d, a: s.a0 + t };
    }
    return best.a;
  }
  function pathBetween(pts, lo, hi) {
    const out = [];
    for (const s of segsOf(pts)) {
      const t0 = clamp(lo - s.a0, 0, s.L), t1 = clamp(hi - s.a0, 0, s.L);
      if (t1 <= t0 && !(lo === hi && t0 === t1 && lo >= s.a0 && lo <= s.a0 + s.L)) continue;
      const p0 = [s.a[0] + s.ux * t0, s.a[1] + s.uy * t0], p1 = [s.a[0] + s.ux * t1, s.a[1] + s.uy * t1];
      out.push(out.length ? `L${p0[0].toFixed(1)} ${p0[1].toFixed(1)}` : `M${p0[0].toFixed(1)} ${p0[1].toFixed(1)}`, `L${p1[0].toFixed(1)} ${p1[1].toFixed(1)}`);
    }
    return out.join('');
  }
  // every selectable thing on a line, in travel order: stations with questions and the interchange rings sitting on it
  function lineItems(gid, mod = S.mod) {
    const g = M[mod].gById[gid], L = M[mod].lay;
    return [...g.units.filter((u) => u.q).map((u) => ({ id: u.id, a: L.st[u.id].a0 })), ...g.xs.map((x) => ({ id: x.id, a: L.rings[x.key].a }))].sort((p, q) => p.a - q.a).map((z) => z.id);
  }
  const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);

  /* ------------------------------------------------------------------ the map: network (wide screens) */
  // Geometry scales to the window; labels keep their px size (station names 15 px). collide.cjs checks the frozen
  // layout down to scale 0.78, so below that (about 1000 px wide, or a short window) the straightened strips take over.
  const DOCK = 196, LEG = 44; // room kept for the dock at its tallest, and for the legend row under the network
  const netScale = (w, h, top) => { const L = M[S.mod].lay; return Math.min((w - 48) / L.W, (h - top - DOCK - 12 - LEG) / L.H, 1.6); };
  const mode = () => (innerWidth >= 984 && netScale(innerWidth - 56, innerHeight, 44) >= 0.78 ? 'net' : 'strip');
  function stnG(u, p, L, cx, cy, ang, act) {
    const e = !u.q;
    return `<g class="stn${e ? ' empty' : ''}"${act ? ' data-act="unit"' : ''} data-u="${u.id}" transform="translate(${cx} ${cy}) rotate(${ang})" style="--m:${p.m}">
      <rect class="slv" x="${-L / 2 - 7}" y="-12" width="${L + 14}" height="24" rx="12"/>
      <rect class="cap" x="${-L / 2}" y="-7.5" width="${L}" height="15" rx="7.5"/>
      ${e ? '' : `<rect class="fil" x="${-L / 2 + 3}" y="-4.5" width="${Math.max(1, L - 6)}" height="9" rx="4.5"/>`}
      ${act ? `<rect class="hit" x="${-L / 2 - 8}" y="-17" width="${L + 16}" height="34"/>` : ''}</g>`;
  }
  function netSVG(mod, mini) {
    const mm = M[mod], L = mm.lay, on = (id) => (S.sel[mod].has(id) ? ' on' : '');
    let s = `<svg class="netsvg${mini ? ' mini' : ''}" viewBox="0 0 ${L.W} ${L.H}" ${mini ? 'role="img" aria-label="Key map: every line at once. Tap a line to jump to it."' : 'aria-hidden="true"'}>`;
    for (const x of mm.xs) { const R = L.rings[x.key]; if (R.con) { const d = `M${R.con[0].join(' ')}L${R.con[1].join(' ')}`; s += `<path class="con" d="${d}"/><path class="con2" d="${d}"/>`; } }
    for (const g of mm.groups) {
      const ln = L.lines[g.id], d = 'M' + ln.pts.map((p) => p.join(' ')).join('L');
      s += `<g class="ln" data-l="${g.id}" style="--li:${INK[g.id]}">`;
      s += mini ? `<path class="khit" data-act="jump" data-g="${g.id}" d="${d}"/>` : `<path class="dragsl" d=""/><path class="hit" data-act="line" data-g="${g.id}" d="${d}"/>`;
      s += `<path class="trk" d="${d}"/>`;
      if (!ln.endRing) { const [a, b] = ln.pts.slice(-2), n = Math.hypot(b[0] - a[0], b[1] - a[1]), px = -(b[1] - a[1]) / n * 10, py = (b[0] - a[0]) / n * 10; s += `<path class="term" d="M${b[0] + px} ${b[1] + py}L${b[0] - px} ${b[1] - py}"/>`; }
      for (const u of g.units) { const st = L.st[u.id]; s += stnG(u, pr(mod, u.id), st.L, st.c[0], st.c[1], st.ang, !mini).replace('class="stn', `class="stn${on(u.id)}`); }
      s += '</g>';
    }
    for (const x of mm.xs) { const R = L.rings[x.key]; s += `<g class="ring${on(x.id)}"${mini ? '' : ' data-act="unit"'} data-u="${x.id}" transform="translate(${R.c[0]} ${R.c[1]})" style="--li:${INK[x.line]}"><circle class="slv" r="14"/><circle class="rc" r="8"/>${mini ? '' : '<circle class="hit" r="17"/>'}</g>`; }
    if (mini) for (const g of mm.groups) { const [bx, by] = L.lines[g.id].pts[0]; s += `<g class="kbul" style="--li:${INK[g.id]}" transform="translate(${bx} ${by})"><rect x="-26" y="-26" width="52" height="52"/><text y="17" text-anchor="middle">${g.letter}</text></g>`; }
    return s + '</svg>';
  }
  const at = (x, y, al, va) => `--x:${x};--y:${y}" data-al="${al}" data-va="${va}`;
  function netLabels(mod) {
    const mm = M[mod], L = mm.lay, sel = S.sel[mod];
    let h = '';
    for (const g of mm.groups) {
      const ln = L.lines[g.id], [bx, by] = ln.pts[0], gm = groupM(mod, g);
      h += `<button type="button" class="bul" data-act="line" data-g="${g.id}" style="--li:${INK[g.id]};${at(bx, by, 'c', 'm')}" aria-label="Line ${g.letter}, ${esc(g.name)}: take all of it">${g.letter}</button>`;
      h += `<button type="button" class="lname" data-act="line" data-g="${g.id}" style="--wd:${(g.marks / mm.max).toFixed(3)};--m:${gm.toFixed(3)};${at(ln.name.x, ln.name.y, ln.name.al || 'l', 'm')}" aria-label="${esc(g.name)}, ${g.marks} marks: take the whole line"><span class="n">${ts(g.name)}</span><span class="a">${g.arrow ? ts(g.arrow) + ' · ' : ''}${g.marks} marks</span></button>`;
      for (const u of g.units) {
        const st = L.st[u.id], p = pr(mod, u.id), on = sel.has(u.id), e = !u.q;
        h += `<button type="button" class="st${e ? ' empty' : ''}${on ? ' on' : ''}" data-act="unit" data-u="${u.id}" style="--m:${p.m};${at(st.lab.x, st.lab.y, st.lab.al, st.lab.va)}" aria-pressed="${on}"${e ? ' aria-disabled="true"' : ''} aria-label="${esc(unitLabel(mod, u))}"><span class="code">${u.code}</span><span class="delta"></span><span class="fn">${ts(u.name)}</span></button>`; // no stop numbers on the network (they live in the journey strip); in results the delta takes the code's place
      }
    }
    for (const x of mm.xs) {
      const R = L.rings[x.key], on = sel.has(x.id);
      h += `<button type="button" class="xl${on ? ' on' : ''}" data-act="unit" data-u="${x.id}" style="${at(R.lab.x, R.lab.y, R.lab.al, R.lab.va)}" aria-pressed="${on}" aria-label="${esc(xLabel(mod, x))}"><span>${xNames(x)}</span></button>`;
    }
    return h;
  }
  function legendHTML(mod) {
    const L = M[mod].lay, cap = (w, f, dash) => `<svg viewBox="0 0 ${w + 4} 18" width="${w + 4}" height="18" aria-hidden="true"><path class="lt" d="M0 9H${w + 4}"/><rect class="lc${dash ? ' d' : ''}" x="2" y="2" width="${w}" height="14" rx="7"/>${f ? `<rect class="lf" x="5" y="5" width="${(w - 6) * f}" height="8" rx="4"/>` : ''}</svg>`;
    return `<div class="legend">
      <p>${cap(20, 0)}${cap(60, 0)} length = audited marks</p>
      <p>${cap(44, 0.6)} fill and name weight = mastery</p>
      <p>${cap(30, 0, true)} no questions yet</p>
      ${M[mod].xs.length ? `<p><svg viewBox="0 0 44 18" width="44" height="18" aria-hidden="true"><path class="lt" d="M0 9H44"/><circle class="lr" cx="22" cy="9" r="6.5"/></svg> interchange: filed elsewhere, also counts on this line</p>` : `<p>No interchanges: no chunk is filed under two areas.</p>`}
      <p class="lq">stations in course-code order · progress is sample data</p></div>`;
  }
  function fitNet() {
    const host = $('#map'), net = $('.net', host); if (!net) return;
    const L = M[S.mod].lay;
    // from the window, not the map's current height, so the network does not jump when the dock grows or shrinks
    const s = netScale(host.clientWidth, innerHeight, host.getBoundingClientRect().top);
    net.style.width = (L.W * s) + 'px'; net.style.height = (L.H * s) + 'px'; net.style.setProperty('--s', s);
  }

  /* ------------------------------------------------------------------ the map, straightened: one strip per line (phone, and the navigator) */
  function rowHTML(mod, g, it, last, nav) {
    if (it.x) {
      const x = it.x, h = U(mod, x.fam), on = S.sel[mod].has(x.id), H = nav ? 34 : 46;
      return `<li class="row xr" style="--h:${H}px"><svg class="tk" data-g="${g.id}" viewBox="0 0 40 ${H}" width="40" height="${H}" aria-hidden="true"><path class="trk" d="M20 0V${last ? H / 2 : H}"/><path class="con" d="M20 ${H / 2}H40"/><path class="con2" d="M28 ${H / 2}H40"/>
        <g class="ring${on ? ' on' : ''}" data-u="${x.id}" transform="translate(20 ${H / 2})"><circle class="slv" r="14"/><circle class="rc" r="8"/></g></svg>
        <button type="button" class="xl sr${on ? ' on' : ''}" data-act="unit" data-u="${x.id}" aria-pressed="${on}" aria-label="${esc(xLabel(mod, x))}"><span class="fn">${xNames(x)}</span><span class="meta">filed under ${h.code} ${ts(h.name)}; also counts here</span><span class="stops" aria-hidden="true"></span></button></li>`;
    }
    const u = it.u, p = pr(mod, u.id), on = S.sel[mod].has(u.id), e = !u.q;
    const H = nav ? Math.round(34 + 0.12 * u.marks) : Math.round(46 + 0.26 * u.marks), Ls = Math.round((nav ? 8 : 10) + (nav ? 0.12 : 0.26) * u.marks);
    return `<li class="row" style="--h:${H}px"><svg class="tk" data-g="${g.id}" viewBox="0 0 40 ${H}" width="40" height="${H}" aria-hidden="true"><path class="trk" d="M20 0V${last ? H / 2 : H}"/>${last ? `<path class="term" d="M10 ${H / 2}H30"/>` : ''}${stnG(u, p, Ls, 20, H / 2, 90, false).replace('class="stn', `class="stn${on ? ' on' : ''}`)}</svg>
      <button type="button" class="st sr${e ? ' empty' : ''}${on ? ' on' : ''}" data-act="unit" data-u="${u.id}" style="--m:${p.m}" aria-pressed="${on}"${e ? ' aria-disabled="true"' : ''} aria-label="${esc(unitLabel(mod, u))}">
        <span class="code">${u.code}</span><span class="fn">${ts(u.name)}<span class="delta"></span></span>
        ${nav ? (e ? '<span class="meta">no questions yet</span>' : ticks(p)) : `<span class="meta">${e ? `no questions yet · ${u.marks} marks` : `${mod === 'cm2031' ? ts(u.arrow) + ' · ' : ''}${u.q} q · ${u.marks} marks`}${slipLabel(mod, u)}</span>`}
        <span class="stops" aria-hidden="true"></span></button></li>`;
  }
  function stripsHTML(mod, nav) {
    const mm = M[mod], L = mm.lay;
    let h = `<div class="strips${nav ? ' nav' : ''}">`;
    if (!nav) h += `<div class="keymap">${netSVG(mod, true)}<p class="kmcap">Every line at once. Below, each line straightened: tap a station, tap a line's name for all of it, or drag along a track for a stretch.</p></div>`;
    for (const g of mm.groups) {
      const ex = !nav || S.oexp[mod].has(g.id), gm = groupM(mod, g);
      const items = [...g.units.map((u) => ({ u, a: L.st[u.id].a0 })), ...g.xs.map((x) => ({ x, a: L.rings[x.key].a }))].sort((p, q) => p.a - q.a);
      const head = nav
        ? `<button type="button" class="slt" data-act="og" data-g="${g.id}" aria-expanded="${ex}" style="--m:${gm.toFixed(3)}">${SVG.chev}<span class="sbul">${g.letter}</span><span class="n">${ts(g.name)}</span><span class="hb" role="img" aria-label="mastery ${pct(gm)}"><i></i></span></button><button type="button" class="slall" data-act="line" data-g="${g.id}" aria-label="Take all of line ${g.letter}">all</button>`
        : `<button type="button" class="slt" data-act="line" data-g="${g.id}" style="--m:${gm.toFixed(3)};--wd:${(g.marks / mm.max).toFixed(3)}" aria-label="Line ${g.letter}, ${esc(g.name)}: take all of it"><span class="sbul">${g.letter}</span><span class="n">${ts(g.name)}</span><span class="a">${g.arrow ? ts(g.arrow) + ' · ' : ''}${g.marks} marks</span></button>`;
      h += `<section class="sl" data-g="${g.id}" style="--li:${INK[g.id]}"><header class="slh">${head}</header>
        <div class="slb${ex ? '' : ' shut'}"><div><ol class="rows">${items.map((it, i) => rowHTML(mod, g, it, i === items.length - 1, nav)).join('')}</ol></div></div></section>`;
    }
    return h + '</div>';
  }

  /* ------------------------------------------------------------------ render */
  function renderMap(entrance) {
    const host = $('#map'), mod = S.mod;
    S.mode = mode();
    host.className = 'map ' + S.mode;
    host.innerHTML = S.mode === 'net' ? `<div class="net">${netSVG(mod, false)}<div class="labs">${netLabels(mod)}</div>${legendHTML(mod)}</div>` : stripsHTML(mod, false);
    if (S.mode === 'net') fitNet();
    $$('.mod').forEach((b) => b.setAttribute('aria-selected', b.dataset.mod === mod));
    renderRail(); if (!$('#outline').hidden) renderOutline();
    readout(); lineSel(); updateTicket(); updateQueue(true); updateStops(true);
    if (entrance && !reduced()) (S.mode === 'net' ? buildInNet : buildInStrips)();
  }
  // Entrance: each line draws itself from its bullet; stations appear as the line reaches them and fill to their mastery.
  function buildInNet() {
    const mod = S.mod, L = M[mod].lay;
    let t0 = 0;
    M[mod].groups.forEach((g, i) => {
      const ln = L.lines[g.id], el = $(`.ln[data-l="${g.id}"]`), trk = $('.trk', el), dur = 380 + ln.len * 0.75, d0 = 120 * i;
      trk.style.strokeDasharray = ln.len;
      const a = trk.animate([{ strokeDashoffset: ln.len }, { strokeDashoffset: 0 }], { duration: dur, delay: d0, easing: 'linear', fill: 'backwards' });
      a.onfinish = () => { trk.style.strokeDasharray = ''; };
      $$(`[data-act="line"][data-g="${g.id}"]:not(.hit)`, $('#map')).forEach((b) => b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: d0, fill: 'backwards' }));
      $$('.term', el).forEach((x) => x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: d0 + dur, fill: 'backwards' }));
      for (const u of g.units) {
        const st = L.st[u.id], at_ = d0 + dur * ((st.a0 + st.a1) / 2 / ln.len), m = pr(mod, u.id).m;
        $$(`#map [data-u="${u.id}"]`).forEach((x) => x.animate([{ opacity: 0, '--m': 0 }, { opacity: 1, '--m': m }], { duration: 760, delay: at_, easing: EASE, fill: 'backwards' }));
      }
      t0 = Math.max(t0, d0 + dur);
    });
    $$('#map .ring, #map .xl, #map .con, #map .con2').forEach((x) => x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 360, delay: t0 - 100, fill: 'backwards' }));
    $$('#map .legend').forEach((x) => x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: t0, fill: 'backwards' }));
  }
  function buildInStrips() {
    $$('#map .keymap').forEach((x) => x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, fill: 'backwards' }));
    $$('#map .sl').forEach((sec, i) => {
      sec.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: 120 + i * 90, easing: EASE, fill: 'backwards' });
      $$('.trk', sec).forEach((t, j) => t.animate([{ transform: 'scaleY(0)' }, { transform: 'none' }], { duration: 260, delay: 200 + i * 90 + j * 40, easing: 'linear', fill: 'backwards' }));
      $$('[data-u]', sec).forEach((x, j) => { const m = +(x.style.getPropertyValue('--m') || 0); x.animate([{ '--m': 0, opacity: 0 }, { '--m': m, opacity: 1 }], { duration: 700, delay: 240 + i * 90 + j * 40, easing: EASE, fill: 'backwards' }); });
    });
  }

  /* ------------------------------------------------------------------ readout: one line of facts for what is under the pointer */
  function describe(id, mod = S.mod) {
    if (!id) return S.mode === 'net' ? 'Tap a station. Tap a line or its name for all of it. Drag along a line for a stretch.' : 'Tap a station, tap a line’s name for all of it, or drag along a track.';
    if (isX(id)) return esc(xLabel(mod, X(mod, id)));
    const u = U(mod, id), p = pr(mod, id), g = M[mod].gById[u.g];
    if (!u.q) return `<b>${u.code} ${ts(u.name)}</b> · ${mod === 'cm2031' ? ts(u.arrow) + ' · ' : ''}no questions yet · ${u.marks} marks in the audit`;
    const what = mod === 'cm2031' ? `${u.entries.length} reaction${u.entries.length === 1 ? '' : 's'}, ${u.q} questions` : `${u.q} item${u.q === 1 ? '' : 's'}`;
    return `<b>${u.code} ${ts(u.name)}</b> · ${mod === 'cm2031' ? ts(u.arrow) + ' · ' : ''}${what} · ${u.marks} marks · ${p.seen ? 'mastery ' + pct(p.m) + ', ' + daysTxt(p) : 'not practised yet'}${g ? '' : ''}`;
  }
  function describeLine(gid, mod = S.mod) {
    const g = M[mod].gById[gid], n = lineItems(gid).length;
    return `<b>${g.letter} ${ts(g.name)}</b> · ${g.units.length} stations, ${n} with questions${g.xs.length ? ` (${g.xs.length} interchange${g.xs.length > 1 ? 's' : ''})` : ''} · ${g.marks} marks · mastery ${pct(groupM(mod, g))}${g.blurb ? ' · ' + esc(g.blurb) : ''}`;
  }
  function readout(html) { const r = $('#readout'); if (!r) return; const t = html || describe(null); if (r.innerHTML !== t) r.innerHTML = t; }
  let hov = null;
  function hoverTo(el) {
    const key = el ? (el.dataset.u ? 'u:' + el.dataset.u : 'l:' + el.dataset.g) : null;
    if (key === hov) return;
    $$('.hov').forEach((x) => x.classList.remove('hov'));
    hov = key;
    if (!key) return readout();
    if (key.startsWith('u:')) { const id = key.slice(2); $$(`[data-u="${id}"]`).forEach((x) => x.classList.add('hov')); readout(describe(id)); }
    else { const g = key.slice(2); $$(`.ln[data-l="${g}"], [data-act="line"][data-g="${g}"]`).forEach((x) => x.classList.add('hov')); readout(describeLine(g)); }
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
  // the ink sleeve around a platform runs in the direction of travel (a ring's grows from its centre)
  function sleeve(gEl, on, delay = 0) {
    const slv = $('.slv', gEl);
    if (slv && slv._a) { slv._a.cancel(); slv._a = null; }
    if (reduced() || !slv || !gEl.getBoundingClientRect().width) { gEl.classList.toggle('on', on); return; }
    gEl.classList.add('on');
    const prop = gEl.classList.contains('ring') ? 'scale' : 'scaleX';
    const kf = [{ transform: `${prop}(0)` }, { transform: `${prop}(1)` }]; if (!on) kf.reverse();
    const a = slv.animate(kf, { duration: 360, delay, easing: EASE_IO, fill: 'both' });
    slv._a = a; a.onfinish = () => { gEl.classList.toggle('on', on); a.cancel(); slv._a = null; };
  }
  function refuse(uid) {
    const u = U(S.mod, uid);
    $$(`[data-u="${uid}"]`).forEach((el) => { if (el instanceof HTMLElement && el.offsetParent) { el.classList.remove('refuse'); void el.offsetWidth; el.classList.add('refuse'); } });
    say(`${u.name}: no questions yet, ${u.marks} marks in the audit. It cannot be added.`);
    readout(describe(uid));
  }
  function setUnit(id, on, delay = 0) {
    const set = S.sel[S.mod];
    if (on === set.has(id)) return false;
    on ? set.add(id) : set.delete(id);
    $$(`[data-u="${id}"]`).forEach((el) => (el instanceof SVGElement ? sleeve(el, on, delay) : sweep(el, on, delay)));
    return true;
  }
  function nameOf(id, mod = S.mod) { return isX(id) ? strip(xNames(X(mod, id))) : U(mod, id).name; }
  function toggleUnit(id) {
    if (!isX(id) && !U(S.mod, id).q) return refuse(id);
    const on = !S.sel[S.mod].has(id);
    setUnit(id, on); afterSel();
    say(`${nameOf(id)} ${on ? 'added' : 'removed'}. ${ticketText()}`);
  }
  function setMany(ids, verb) {
    const all = ids.every((id) => S.sel[S.mod].has(id));
    ids.forEach((id, i) => setUnit(id, !all, i * 60));
    afterSel();
    say(`${all ? 'Removed' : 'Added'} ${verb}. ${ticketText()}`);
  }
  function toggleLine(gid) {
    const g = M[S.mod].gById[gid], ids = lineItems(gid);
    if (!ids.length) { say(`${g.name}: no questions yet.`); $$(`[data-act="line"][data-g="${gid}"]`).forEach((c) => { if (c instanceof HTMLElement) { c.classList.remove('refuse'); void c.offsetWidth; c.classList.add('refuse'); } }); return; }
    setMany(ids, `all of line ${g.letter}, ${g.name}`);
  }
  function lineSel() {
    for (const g of M[S.mod].groups) {
      const ids = lineItems(g.id), all = ids.length > 0 && ids.every((id) => S.sel[S.mod].has(id));
      $$(`button[data-act="line"][data-g="${g.id}"]`).forEach((b) => { b.classList.toggle('on', all); b.setAttribute('aria-pressed', all); });
    }
  }
  function updateStops(instant) {
    const pl = plan(), map = {};
    if (S.view !== 'results') pl.qs.forEach((q, i) => { (map[stopOf(q)] = map[stopOf(q)] || []).push(i + 1); });
    $$('[data-u] .stops').forEach((sp) => {
      const id = sp.closest('[data-u]').dataset.u, n = map[id] || [];
      const t = n.length ? (n.length > 5 ? n.slice(0, 4).join(' ') + ' …' : n.join(' ')) : '';
      if (sp.textContent === t) return;
      sp.textContent = t;
      if (!instant && !reduced() && t && sp.offsetParent) sp.animate([{ transform: 'translateY(40%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: EASE });
    });
  }
  function afterSel() {
    if (S.view === 'results') endResults(false);
    saveSel(); updateTicket(); updateQueue(); railSel(); lineSel(); updateStops();
  }

  /* drag along a line to take a stretch: on the network, along the line's own path; in strips, along the track */
  let drag = null, noClick = false;
  function lineOfTarget(t) {
    const u = t.closest('[data-u]');
    if (u) { const id = u.dataset.u; return isX(id) ? X(S.mod, id).line : U(S.mod, id).g; }
    const l = t.closest('[data-g]'); return l ? l.dataset.g : null;
  }
  function netPt(e) { const svg = $('#map .netsvg'), r = svg.getBoundingClientRect(), L = M[S.mod].lay; return [(e.clientX - r.left) * L.W / r.width, (e.clientY - r.top) * L.H / r.height]; }
  function netRange(g, lo, hi) {
    const L = M[S.mod].lay;
    return lineItems(g).filter((id) => (isX(id) ? (L.rings[X(S.mod, id).key].a >= lo - 12 && L.rings[X(S.mod, id).key].a <= hi + 12) : (L.st[id].a1 >= lo && L.st[id].a0 <= hi)));
  }
  function clearPreview() { $$('.pv').forEach((x) => x.classList.remove('pv')); $$('#map .dragsl').forEach((p) => p.setAttribute('d', '')); }
  document.addEventListener('pointerdown', (e) => {
    if (busy || S.view === 'q' || e.button > 0) return;
    const tk = e.target.closest('.tk');
    if (tk) { drag = { kind: 'strip', g: tk.dataset.g, sec: tk.closest('.sl'), x0: e.clientX, y0: e.clientY, moved: false, ids: [] }; return; }
    if (S.mode !== 'net' || !e.target.closest('#map .net') || e.target.closest('.legend')) return;
    const g = lineOfTarget(e.target); if (!g) return;
    drag = { kind: 'net', g, x0: e.clientX, y0: e.clientY, a0: arcOn(g, netPt(e)), moved: false, ids: [] };
  });
  document.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 8) return;
      drag.moved = true; document.body.classList.add('dragging');
      try { e.target.setPointerCapture && e.target.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
      hoverTo(null);
    }
    clearPreview();
    if (drag.kind === 'net') {
      const a = arcOn(drag.g, netPt(e)), lo = Math.min(drag.a0, a), hi = Math.max(drag.a0, a);
      $(`#map .ln[data-l="${drag.g}"] .dragsl`).setAttribute('d', pathBetween(M[S.mod].lay.lines[drag.g].pts, lo, hi));
      drag.ids = netRange(drag.g, lo, hi);
    } else {
      const y0 = Math.min(drag.y0, e.clientY), y1 = Math.max(drag.y0, e.clientY);
      drag.ids = $$('.row', drag.sec).filter((r) => { const b = r.getBoundingClientRect(); return b.bottom > y0 && b.top < y1; })
        .map((r) => $('button[data-u]', r).dataset.u).filter((id) => selectable(S.mod, id));
      $$('.row', drag.sec).forEach((r) => r.classList.toggle('pv', drag.ids.includes($('button[data-u]', r).dataset.u)));
    }
    drag.ids.forEach((id) => $$(`#map [data-u="${id}"], #outline [data-u="${id}"]`).forEach((x) => x.classList.add('pv')));
    const g = M[S.mod].gById[drag.g];
    readout(drag.ids.length ? `<b>${drag.ids.length} on line ${g.letter}</b> · ${drag.ids.map((id) => ts(nameOf(id))).join(', ')}` : `Line ${g.letter}: keep dragging along it`);
  });
  const endDrag = () => {
    if (!drag) return;
    const d = drag; drag = null; document.body.classList.remove('dragging'); clearPreview();
    if (!d.moved) return;
    noClick = true; setTimeout(() => { noClick = false; }, 0);
    if (d.ids.length) setMany(d.ids, `a stretch of line ${M[S.mod].gById[d.g].letter}`);
    readout();
  };
  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', () => { if (drag) { drag.moved = false; endDrag(); } });

  /* ------------------------------------------------------------------ rail and the straightened-lines navigator */
  function renderRail() {
    const mod = S.mod;
    $('#rail').innerHTML = M[mod].groups.map((g) => `<button type="button" class="rl" data-act="jump" data-g="${g.id}" style="--m:${groupM(mod, g).toFixed(3)};--li:${INK[g.id]}"
      aria-label="Line ${g.letter}, ${esc(g.name)}: mastery ${pct(groupM(mod, g))}"><span class="l">${g.letter}</span><span class="bar"><i></i></span><span class="sel"></span></button>`).join('')
      + `<button type="button" class="otog" data-act="outline" aria-expanded="${!$('#outline').hidden}" aria-controls="outline">Lines</button>`;
    railSel();
  }
  function railSel() { $$('.rl').forEach((r) => r.classList.toggle('has-sel', lineItems(r.dataset.g).some((id) => S.sel[S.mod].has(id)))); }
  function railCur() {
    if (S.mode !== 'strip') { $$('.rl').forEach((r) => r.classList.remove('cur')); return; }
    const host = $('#map'), y = host.scrollTop + 40; let cur = null;
    $$('#map .sl').forEach((s) => { if (s.offsetTop <= y) cur = s.dataset.g; });
    $$('.rl').forEach((r) => r.classList.toggle('cur', r.dataset.g === cur));
  }
  function jump(gid) {
    if (S.mode === 'strip') {
      const sec = $(`#map .sl[data-g="${gid}"]`);
      if (sec) $('#map').scrollTo({ top: sec.offsetTop - 4, behavior: reduced() ? 'auto' : 'smooth' });
      const t = sec && $('.slt', sec); t && t.focus({ preventScroll: true });
      return;
    }
    // network: the line lights up (wider track) and the readout describes it
    const el = $(`#map .ln[data-l="${gid}"]`);
    if (el) { el.classList.remove('flash'); void el.getBoundingClientRect(); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1300); }
    readout(describeLine(gid));
    const b = $(`#map .bul[data-g="${gid}"]`); b && b.focus({ preventScroll: true });
  }
  function renderOutline() {
    const mod = S.mod, o = $('#outline');
    o.innerHTML = `<p class="ohint">Every line straightened, stations in map order. Selecting here selects on the map. <button type="button" class="tl" data-act="outline" style="font-size:inherit;color:var(--ink)">Close</button></p>` + stripsHTML(mod, true);
    updateStops(true);
  }
  function toggleOutline(force) {
    const o = $('#outline'), open = force ?? o.hidden;
    if (open === !o.hidden) return;
    if (open) {
      renderOutline(); o.hidden = false;
      if (!reduced()) o.animate([{ transform: phone() ? 'translateY(-24px)' : 'translateX(-100%)', opacity: phone() ? 0 : 1 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: EASE });
      if (!reduced()) $$('.sl', o).forEach((s, i) => s.animate([{ opacity: 0, transform: 'translateX(-16px)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 120 + i * 50, easing: EASE, fill: 'backwards' }));
      setTimeout(() => { const f = $('.slt', o); f && f.focus({ preventScroll: true }); }, 30);
    } else {
      const done = () => { o.hidden = true; const t = $('.otog'); t && t.focus({ preventScroll: true }); };
      if (reduced()) done(); else o.animate([{ transform: 'none', opacity: 1 }, { transform: phone() ? 'translateY(-24px)' : 'translateX(-100%)', opacity: phone() ? 0 : 1 }], { duration: 300, easing: EASE_IO }).onfinish = done;
    }
    $$('.otog').forEach((t) => t.setAttribute('aria-expanded', open));
  }
  function toggleOg(gid) {
    const mod = S.mod, ex = !S.oexp[mod].has(gid);
    ex ? S.oexp[mod].add(gid) : S.oexp[mod].delete(gid);
    store.set('oexp.' + mod, [...S.oexp[mod]]);
    const sec = $(`#outline .sl[data-g="${gid}"]`);
    $('.slt', sec).setAttribute('aria-expanded', ex);
    $('.slb', sec).classList.toggle('shut', !ex);
    if (ex && !reduced()) $$('.row', sec).forEach((b, i) => b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 60 + 30 * i, fill: 'backwards' }));
    if (ex) jump(gid); // the map follows the navigator
  }
  /* ------------------------------------------------------------------ ticket: one sentence whose words are the controls */
  function joinAnd(parts) { return parts.length <= 1 ? parts.join('') : parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1]; }
  function whatParts(mod = S.mod) {
    const parts = [];
    for (const g of M[mod].groups) {
      const av = lineItems(g.id, mod), sel = av.filter((id) => S.sel[mod].has(id));
      if (!sel.length) continue;
      if (sel.length === av.length && av.length > 1) parts.push({ t: 'all ' + lc(g.name) });
      else sel.forEach((id) => parts.push(isX(id) ? { t: nameOf(id, mod) + ' (ring ' + g.letter + ')', h: xNames(X(mod, id)) + ' (ring ' + g.letter + ')' } : { t: U(mod, id).name }));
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
      t.innerHTML = `<p class="sent"><span class="quiet">Tap a station to practise it, or a line for all of it.</span></p><button type="button" class="start" disabled>${SVG.tri}Start</button>`;
      return;
    }
    let len = $('.len', t);
    if (!len) {
      t.innerHTML = `<p class="sent"><span class="what"></span><span class="dot" aria-hidden="true">·</span><button type="button" class="ctl len" role="slider" aria-label="Number of questions: drag sideways, or use the arrow keys" aria-valuemin="0" aria-valuemax="3"><span class="num"></span><span class="scale" aria-hidden="true">${CAPS.map((c) => `<span>${c}</span>`).join('')}</span></button> <span class="qw"></span><span class="ofn quiet"></span><span class="dot" aria-hidden="true">·</span><button type="button" class="ctl ord" data-act="wheel" aria-haspopup="listbox" aria-expanded="false"></button></p>
        <button type="button" class="tclear" data-act="clear">clear</button><button type="button" class="start" data-act="start">${SVG.tri}Start</button>`;
      len = $('.len', t); bindLen(len);
    }
    $('.what', t).innerHTML = joinAnd(whatParts().map((p) => p.h || ts(p.t)));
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
      const txt = `Pattern questions will all be ${g.name} — add a station on another line to make them a real choice.`;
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
    return `<li class="qc${res == null ? '' : res ? ' hit' : ' miss'}" data-k="${qkey(q)}" style="--m:${p.m};--li:${INK[u.g]}"><i class="stop" aria-hidden="true"></i><span class="i"><span>${i + 1} ${mark}</span><span>${u.code}${q.x ? ' ↔' : ''}</span></span><span class="n">${ts(u.name)}</span><span class="k">${KIND[q.k]}${res == null ? '' : res ? ' · right' : ' · missed'}</span></li>`;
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
    wheel.addEventListener('click', (e) => { // hit-test by the drawn rows: in the 3D drum the front word's box swallows clicks meant for its neighbours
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
    const ix = $('#map'), ir = ix.getBoundingClientRect();
    const c = $$(`#map button[data-u="${uid}"]`).find((el) => { if (!el.offsetParent) return false; const r = el.getBoundingClientRect(); return r.bottom > ir.top + 4 && r.top < ir.bottom - 4; });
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
    S.session = { mod, qs, i: 0, res: qs.map(() => null), startM, scroll: $('#map').scrollTop };
    hoverTo(null);
    const from = visibleUnitEl(stopOf(qs[0])).getBoundingClientRect();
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
    return `<span class="code"><i class="lb" style="--li:${INK[u.g]}" aria-hidden="true"></i>${u.code}</span><h2 class="fn" style="--m:${p.m}">${ts(u.name)}</h2><span class="fa">${ts(u.arrow)}${slipLabel(s.mod, u)}</span>`;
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
      <p>${e.name} sits at ${u.code} ${esc(u.name)}, on line ${LET[cats.findIndex((c) => c.id === e.cat)]}, ${esc(name(e.cat))}${e.accept.length ? `; ${e.accept.map((a) => esc(name(a))).join(', ')} is also accepted` : ''}.</p>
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
    $('#qv').hidden = true; $('#app').removeAttribute('aria-hidden'); S.view = 'map'; S.session = null;
    $('#map').scrollTop = s.scroll;
    const to = visibleUnitEl(stopOf(s.qs[0]));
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
    // stations in journey order (first visit), only those actually answered
    const units = [...new Set(s.qs.map((q) => q.u))];
    updateStops(true);
    if (S.mode === 'strip') { const sec = $(`#map .sl[data-g="${U(s.mod, units[0]).g}"]`); if (sec) $('#map').scrollTop = sec.offsetTop - 4; }
    renderResultsDock(s);
    const to = visibleUnitEl(stopOf(s.qs[0]));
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
          if (el.matches('button')) el.setAttribute('aria-label', unitLabel(mod, U(mod, id)));
          if (el instanceof SVGElement && !reduced()) { const c = $('.cap', el); c && c.animate([{ strokeWidth: 1.6 }, { strokeWidth: 4 }, { strokeWidth: 1.6 }], { duration: 900, easing: EASE }); }
        });
        const g = M[mod].gById[U(mod, id).g], gm = groupM(mod, g).toFixed(3);
        $$(`button[data-act="line"][data-g="${g.id}"], .rl[data-g="${g.id}"]`).forEach((el) => el.style.setProperty('--m', gm));
      }, reduced() ? 0 : 350 + i * 520);
    });
    const right = s.res.filter(Boolean).length;
    say(`Session done: ${right} of ${s.res.length} right. The stations in the session were refilled to their new mastery.`);
  }
  function renderResultsDock(s) {
    const t = $('#ticket'), q = $('#queue'), dock = $('#dock');
    const right = s.res.filter(Boolean).length, miss = s.res.length - right;
    t.innerHTML = `<div class="score">${right}<small> of ${s.res.length} right</small></div>
      <p class="rline">Each station's fill and name weight moved with your answers (prototype rule: +0.10 right, −0.05 missed).</p>
      <button type="button" class="tres" data-act="done">New selection</button>
      <button type="button" class="start" data-act="again"${miss ? '' : ' disabled'}>${SVG.tri}Again, misses only${miss ? ` (${miss})` : ''}</button>`;
    dock.classList.add('has');
    q.innerHTML = s.qs.map((x, i) => cellHTML(s.mod, x, i, s.res[i])).join('');
    q.removeAttribute('aria-hidden'); q.setAttribute('aria-label', 'Session results, question by question');
    if (!reduced()) $$('.qc', q).forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: 300 + i * 60, easing: EASE, fill: 'backwards' }));
  }
  function endResults(refresh = true) {
    S.view = 'map'; S.results = null;
    $$('.delta.show').forEach((d) => d.classList.remove('show'));
    readout(); updateStops(true);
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
    if (noClick) { e.preventDefault(); return; }
    const b = e.target.closest('[data-act]');
    if (wheel && !e.target.closest('.wheel') && !(b && b.dataset.act === 'wheel')) closeWheel();
    if (!b || b.disabled || busy && b.dataset.act !== 'notthis') return;
    const a = b.dataset.act;
    if (a === 'unit') toggleUnit(b.dataset.u);
    else if (a === 'line') toggleLine(b.dataset.g);
    else if (a === 'jump') { if (b.closest('#outline')) toggleOutline(false); jump(b.dataset.g); }
    else if (a === 'outline') toggleOutline();
    else if (a === 'og') toggleOg(b.dataset.g);
    else if (a === 'wheel') openWheel();
    else if (a === 'clear') { [...S.sel[S.mod]].forEach((id) => setUnit(id, false)); afterSel(); say('Selection cleared.'); }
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
  // hover: the station (or line) lights up everywhere it is drawn, and the readout describes it
  document.addEventListener('pointerover', (e) => {
    if (drag && drag.moved) return;
    if (e.pointerType === 'touch') return;
    const el = e.target.closest('#map [data-u], #outline [data-u], #map [data-act="line"], #outline [data-act="line"]');
    hoverTo(el && S.view !== 'q' ? el : null);
  });
  document.addEventListener('focusin', (e) => { const el = e.target.closest && e.target.closest('#map [data-u], #outline [data-u], #map [data-act="line"]'); if (el) hoverTo(el); });
  $$('.mod').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.mod === S.mod || S.view === 'q') return;
    if (S.view === 'results') endResults(false);
    S.mod = b.dataset.mod; store.set('mod', S.mod); closeWheel();
    $('#ticket').innerHTML = '';
    renderMap(true);
  }));
  let raf = 0;
  $('#map').addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; railCur(); }); }, { passive: true });
  addEventListener('resize', () => {
    if (S.view === 'q') return;
    if (mode() !== S.mode) renderMap(false);
    else if (S.mode === 'net') fitNet();
    updateQueue(true);
  });
  // the dock grows when the ticket wraps: refit the network to the space left (positions stay frozen, only the scale moves)
  if (window.ResizeObserver) new ResizeObserver(() => { if (S.mode === 'net' && S.view !== 'q') fitNet(); }).observe($('#map'));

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
    // arrow keys walk the stations in map order (lines in turn)
    if ((k === 'ArrowDown' || k === 'ArrowUp' || k === 'ArrowRight' || k === 'ArrowLeft') && !typing && !wheel && !e.target.closest('.len')) {
      const scope = !$('#outline').hidden ? '#outline' : '#map';
      const items = $$(`${scope} button.bul, ${scope} button.slt, ${scope} button.st, ${scope} button.xl`).filter((x) => x.offsetParent && !x.closest('.shut'));
      if (!items.length) return;
      e.preventDefault();
      const i = items.indexOf(document.activeElement), fwd = k === 'ArrowDown' || k === 'ArrowRight';
      const n = i < 0 ? 0 : clamp(i + (fwd ? 1 : -1), 0, items.length - 1);
      items[n].focus({ preventScroll: false });
      items[n].scrollIntoView({ block: 'nearest' });
    }
  });

  /* ------------------------------------------------------------------ go */
  const go = () => renderMap(true);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(go); else go();
  window.__lines = { S, P, plan, M }; // for the test scripts
})();
