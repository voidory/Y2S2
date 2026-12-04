/* Plan: the course as a building you walk through. Round-2 prototype.
   Real content from ../data.js (window.DATA); progress is the sample in DATA, copied into memory.
   Room rectangles come from layout.js (frozen once by make_layout.mjs), so rooms never move. */
(function () {
  'use strict';
  const D = window.DATA, LAY = window.LAYOUT;
  const NS = 'http://www.w3.org/2000/svg';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  const sv = (t, a = {}) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
  const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
  const mqPhone = matchMedia('(max-width: 760px)');
  const reduced = () => mqReduce.matches;
  const phone = () => mqPhone.matches;
  const txt = h => String(h).replace(/<[^>]+>/g, '').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
  const ease = 'cubic-bezier(.2,.7,.2,1)';
  const anim = (node, kf, o) => {
    if (reduced() || !node.animate) return { finished: Promise.resolve(), cancel() {} };
    return node.animate(kf, Object.assign({ duration: 400, easing: ease, fill: 'both' }, o));
  };
  const wait = ms => new Promise(r => setTimeout(r, reduced() ? 0 : ms));
  const KEYS = 'ABCDE';

  /* ================= model ================= */
  function buildLevels() {
    const c = D.cm2031, k = D.cm2041;
    const L1 = { key: 'CM2031', no: 1, title: 'Organic chemistry', ...LAY.CM2031, wings: [], rooms: [] };
    c.categories.forEach((cat, i) => L1.wings.push({ id: cat.id, no: KEYS[i], name: cat.name, arrow: cat.arrow, blurb: cat.blurb, rect: LAY.CM2031.wings[cat.id].rect, rooms: [] }));
    c.families.forEach(f => {
      const w = L1.wings.find(x => x.id === f.cat), lay = LAY.CM2031.rooms[f.id];
      const ents = f.entries.map(id => c.entries.find(e => e.id === id));
      const r = { id: f.id, no: lay.no, rect: lay.rect, wing: w, level: L1, name: f.name.replace('Organometallics', 'Organo&shy;metallics'), arrow: f.arrow, marks: f.marks, note: f.note,
        ents, items: [], qn: ents.length * 2, empty: !ents.length, chunks: f.chunks.map(id => c.chunks.find(x => x.id === id)).filter(Boolean), sample: f.sample };
      w.rooms.push(r); L1.rooms.push(r);
    });
    const L2 = { key: 'CM2041', no: 2, title: 'Physical chemistry', ...LAY.CM2041, wings: [], rooms: [] };
    k.areas.forEach(a => L2.wings.push({ id: a.id, no: a.id, name: a.name, arrow: '', rect: LAY.CM2041.wings[a.id].rect, rooms: [] }));
    k.chunks.forEach(ch => {
      const w = L2.wings.find(x => x.id === ch.area), lay = LAY.CM2041.rooms[ch.id];
      const items = ch.items.map(id => k.items.find(i => i.id === id));
      const r = { id: ch.id, no: lay.no, rect: lay.rect, wing: w, level: L2, name: ch.name, arrow: ch.kind, marks: ch.marks, note: null,
        ents: [], items, qn: items.length, empty: !items.length, chunks: [ch], sample: ch.sample };
      w.rooms.push(r); L2.rooms.push(r);
    });
    [L1, L2].forEach(L => L.wings.forEach(w => { w.marks = w.rooms.reduce((s, r) => s + r.marks, 0); w.live = w.rooms.filter(r => !r.empty); }));
    return { CM2031: L1, CM2041: L2 };
  }
  // Keep "(" and ")" (and trailing punctuation) on the same line as the inline KaTeX they touch.
  // Done once, here, on every DATA HTML string the page inserts (prompts, hints, steps, slips, worked text, reactions).
  function glueDom(root) {
    root.querySelectorAll('.katex').forEach(k => {
      const par = k.parentElement; if (k.closest('.katex-display') || (par && (par.closest('.katex') || par.classList.contains('nw')))) return;
      const nx = k.nextSibling, pv = k.previousSibling;
      const tail = nx && nx.nodeType === 3 && nx.data.match(/^[).,;:]+/), head = pv && pv.nodeType === 3 && pv.data.match(/\(+$/);
      if (!tail && !head) return;
      const w = document.createElement('span'); w.className = 'nw';
      k.replaceWith(w);
      if (head) { pv.data = pv.data.slice(0, -head[0].length); w.append(head[0]); }
      w.append(k);
      if (tail) { w.append(tail[0]); nx.data = nx.data.slice(tail[0].length); }
    });
  }
  function glueHTML(h) { if (typeof h !== 'string' || !h.includes('katex')) return h; const t = document.createElement('template'); t.innerHTML = h; glueDom(t.content); return t.innerHTML; }
  D.cm2041.items.forEach(it => {
    ['prompt', 'hint', 'worked'].forEach(k => { it[k] = glueHTML(it[k]); });
    it.steps.forEach(st => { st.label = glueHTML(st.label); });
    it.slips.forEach(sl => { sl.label = glueHTML(sl.label); sl.fix = glueHTML(sl.fix); });
  });
  D.cm2031.entries.forEach(e => ['change', 'rule', 'reagent'].forEach(k => { e[k] = glueHTML(e[k]); }));
  const LV = buildLevels();
  const ALL = [...LV.CM2031.rooms, ...LV.CM2041.rooms];
  const key = r => r.level.key + ':' + r.id;

  // in-memory progress copy (starts from the sample)
  const P = {};
  ALL.forEach(r => {
    const s = r.sample;
    P[key(r)] = s ? { m: s.m, n: s.n, days: s.daysAgo, slip: s.openSlip || null, fresh: 0, drawn: 0 } : { m: null, n: 0, days: null, slip: null, fresh: 0, drawn: 0 };
  });

  /* ================= state ================= */
  const S = {
    level: 'CM2031',
    sel: { CM2031: new Set(), CM2041: new Set() },
    order: 'inter', len: 10, seed: 1,
    s: 1, tx: 0, ty: 0,
    focus: null,          // room zoomed to see its fixtures
    sched: false, tbOpen: false,
    session: null, results: null,
    qs: [],               // the planned route (questions in order)
  };
  try { const v = localStorage.getItem('plan.level'); if (LV[v]) S.level = v; } catch (e) { /* storage off */ }
  const L = () => LV[S.level];
  const selected = () => S.sel[S.level];

  /* ================= session generation ================= */
  const ORDERS = [
    { id: 'inter', name: 'Interleaved', d: 'M2 18 L7 6 L12 18 L17 6 L22 18', dots: [[2, 18], [7, 6], [12, 18], [17, 6], [22, 18]] },
    { id: 'group', name: 'By wing', d: 'M3 4 V20 H12 V4 H21 V20', dots: [[3, 4], [3, 12], [3, 20], [12, 20], [12, 4], [21, 4], [21, 20]] },
    { id: 'weak', name: 'Weakest first', d: 'M2 5 L22 19', dots: [[2, 5], [8.7, 9.7], [15.3, 14.3], [22, 19]] },
    { id: 'due', name: 'Due', d: 'M12 3 A9 9 0 1 1 11.9 3 M12 12 V6.5 M12 12 L16 14', dots: [] },
    { id: 'shuf', name: 'Shuffled', d: 'M4 7 L19 17 L7 19 L20 5 L12 12', dots: [[4, 7], [19, 17], [7, 19], [20, 5], [12, 12]] },
  ];
  const LENS = [5, 10, 20, 'all'];
  function qFor(kind, r, x) { return { id: kind[0] + ':' + (x.id), kind, room: r, entry: kind === 'numeric' ? null : x, item: kind === 'numeric' ? x : null }; }
  function pool(Lv, sel) {
    const out = [];
    Lv.rooms.forEach(r => {
      if (!sel.has(r.id) || r.empty) return;
      // within a room: draw the product of one entry, then name the pattern of the next, so an entry's two questions are apart
      if (Lv.key === 'CM2031') r.ents.forEach((e, i) => { out.push(qFor('predict', r, e)); out.push(qFor('pattern', r, r.ents[(i + 1) % r.ents.length])); });
      else r.items.forEach(i => out.push(qFor('numeric', r, i)));
    });
    return out;
  }
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function ordered(Lv, sel, mode, seed) {
    const base = pool(Lv, sel);
    const pm = q => P[key(q.room)];
    if (mode === 'group') return base;
    if (mode === 'weak') return base.map((q, i) => [q, i]).sort((a, b) => ((pm(a[0]).m ?? 0.5) - (pm(b[0]).m ?? 0.5)) || a[1] - b[1]).map(x => x[0]);
    if (mode === 'due') { const d = q => pm(q).n ? pm(q).days : Infinity; return base.map((q, i) => [q, i]).sort((a, b) => (d(b[0]) - d(a[0])) || a[1] - b[1]).map(x => x[0]); }
    if (mode === 'shuf') { const r = rng(hash([...sel].sort().join() + ':' + seed)); const a = base.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    // interleaved: round-robin across the selected rooms, so neighbours differ
    const queues = []; base.forEach(q => { let Q = queues.find(x => x.room === q.room); if (!Q) queues.push(Q = { room: q.room, qs: [] }); Q.qs.push(q); });
    // every other room starts with its pattern question, so the kinds alternate as well as the rooms
    queues.forEach((Q, k) => { if (k % 2 && Q.qs.length > 1) Q.qs.push(Q.qs.shift()); });
    const out = []; let left = base.length;
    while (left) queues.forEach(Q => { if (Q.qs.length) { out.push(Q.qs.shift()); left--; } });
    return out;
  }
  function plan() {
    const all = ordered(L(), selected(), S.order, S.seed);
    const n = S.len === 'all' ? all.length : Math.min(S.len, all.length);
    return { all, qs: all.slice(0, n) };
  }

  function bbox(rects) {
    const x0 = Math.min(...rects.map(r => r[0])), y0 = Math.min(...rects.map(r => r[1])), x1 = Math.max(...rects.map(r => r[0] + r[2])), y1 = Math.max(...rects.map(r => r[1] + r[3]));
    return [x0, y0, x1 - x0, y1 - y0];
  }

  /* ================= DOM refs ================= */
  const stage = $('#stage'), planEl = $('#plan'), lines = $('#lines'), labels = $('#labels');
  const tb = $('#tb'), sched = $('#sched'), sheet = $('#sheet'), fixturesEl = $('#fixtures'), win = $('#win');

  /* ================= geometry ================= */
  function region() {
    const sw = stage.clientWidth, sh = stage.clientHeight;
    if (phone()) return { x: 8, y: 56, w: sw - 16, h: sh - 56 - 8 };
    return { x: 16, y: 12, w: sw - 32, h: sh - 24 };
  }
  function fitView() {
    const g = region(), Lv = L();
    const s = Math.min(g.w / Lv.W, g.h / Lv.H);
    return { s, tx: g.x + (g.w - Lv.W * s) / 2, ty: g.y + (phone() ? 0 : (g.h - Lv.H * s) / 2) };
  }
  const isFit = () => Math.abs(S.s - fitView().s) < 1e-3;
  function frame(rect, pad = 24, maxS = 4, reg) {
    const g = reg || region(), [x, y, w, h] = rect;
    const s = Math.max(fitView().s, Math.min(maxS, (g.w - 2 * pad) / w, (g.h - 2 * pad) / h));
    return { s, tx: g.x + g.w / 2 - (x + w / 2) * s, ty: g.y + g.h / 2 - (y + h / 2) * s };
  }
  let applyTimer = 0;
  function apply(v, animate) {
    const from = { s: S.s, tx: S.tx, ty: S.ty };
    Object.assign(S, v);
    const tf = `translate(${S.tx}px,${S.ty}px) scale(${S.s})`;
    if (animate && !reduced()) {
      labels.classList.add('rescale');
      planEl.animate([{ transform: `translate(${from.tx}px,${from.ty}px) scale(${from.s})` }, { transform: tf }], { duration: 560, easing: ease });
      clearTimeout(applyTimer);
      applyTimer = setTimeout(() => { labels.classList.remove('rescale'); }, 560);
    }
    planEl.style.transform = tf;
    const setK = () => planEl.style.setProperty('--k', (1 / S.s).toFixed(4));
    if (animate && !reduced()) setTimeout(setK, 540); else setK();
    sizeClasses();
    $('#fitBtn').hidden = isFit() || !!S.session && !sheet.hidden;
  }
  function sizeClasses() {
    $$('.room', labels).forEach(d => {
      const r = L().rooms.find(x => x.id === d.dataset.id); if (!r) return;
      const w = r.rect[2] * S.s, h = r.rect[3] * S.s;
      d.classList.toggle('tiny', w < 60 || h < 40);
      d.classList.toggle('small', !(w < 60 || h < 40) && (w < 118 || h < 84));
    });
    $$('.wingname', labels).forEach(d => {
      d.classList.toggle('tiny', S.s < 0.5);
      const w = L().wings.find(x => x.id === d.dataset.wing), above = L().wings.filter(o => o !== w && o.rect[1] < w.rect[1] && o.rect[0] < w.rect[0] + w.rect[2] && o.rect[0] + o.rect[2] > w.rect[0]);
      const gap = w.rect[1] - Math.max(0, ...above.map(o => o.rect[1] + o.rect[3]));
      d.classList.toggle('cramped', gap * S.s < 24);
    });
    document.body.classList.toggle('far', S.s < 0.5);
  }

  /* ================= drawing ================= */
  // one 45° line per attempt, spread evenly across the room (bottom-left to top-right)
  function hatchLines(r) {
    const p = P[key(r)], [x, y, w, h] = r.rect, sp = (w + h) / (p.n + 1);
    const out = [];
    for (let i = 0; i < p.n; i++) { const u = -h + sp * (i + 1); out.push({ u, x1: x + u, y1: y + h, x2: x + u + h, y2: y, fresh: i >= p.n - p.fresh }); }
    return out;
  }
  const hatchW = m => (0.7 + 2.3 * (m ?? 0)).toFixed(2);
  const ageOp = days => (1 - Math.min(days ?? 0, 14) / 14 * 0.66).toFixed(2);
  function drawHatch(r, animateNew, delay = 0) {
    const g = lines.querySelector(`g.hatch[data-id="${r.id}"]`); if (!g) return [];
    const p = P[key(r)], ls = hatchLines(r), made = [];
    g.style.setProperty('--hw', hatchW(p.m));
    ls.forEach((l, i) => {
      let ln = g.children[i];
      if (!ln) { ln = sv('line', { x1: l.x1, y1: l.y1, x2: l.x2, y2: l.y2, pathLength: 1 }); ln.dataset.u = l.u; g.appendChild(ln); made.push(ln); }
      else if (+ln.dataset.u !== l.u) {
        // the existing lines slide sideways to make room for the new one
        const du = +ln.dataset.u - l.u;
        ln.setAttribute('x1', l.x1); ln.setAttribute('x2', l.x2); ln.dataset.u = l.u;
        if (animateNew) anim(ln, [{ transform: `translateX(${du}px)` }, { transform: 'translateX(0px)' }], { duration: 500, delay, fill: 'none' });
      }
      ln.style.opacity = l.fresh ? 1 : ageOp(p.days);
    });
    if (animateNew) made.forEach((ln, j) => anim(ln, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 420, delay: delay + j * 90, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'backwards' }));
    p.drawn = ls.length;
    // room wall weight: touched rooms are drawn in blueprint, untouched in pencil
    const rr = lines.querySelector(`rect.room[data-id="${r.id}"]`); if (rr) rr.classList.toggle('used', p.n > 0);
    return made;
  }
  function cloudPath(r) {
    const [x, y, w, h] = [r.rect[0] + 7, r.rect[1] + 7, r.rect[2] - 14, r.rect[3] - 14], step = 22;
    let d = `M${x},${y}`;
    const seg = (x0, y0, x1, y1) => { const len = Math.hypot(x1 - x0, y1 - y0), k = Math.max(1, Math.round(len / step)); for (let i = 1; i <= k; i++) { const px = x0 + (x1 - x0) * i / k, py = y0 + (y1 - y0) * i / k; d += ` A${(len / k / 2).toFixed(1)},${(len / k / 2).toFixed(1)} 0 0 1 ${px.toFixed(1)},${py.toFixed(1)}`; } };
    seg(x, y, x + w, y); seg(x + w, y, x + w, y + h); seg(x + w, y + h, x, y + h); seg(x, y + h, x, y);
    return d;
  }
  // highlighter sweep: a yellow band with a ragged leading edge, clipped to the room
  // highlighter: one stroke across the top of the room (over its label, about 40% of its height, ragged
  // leading edge and a slightly wavy lower edge) plus a light tint of the rest, so hatching and route stay the main read
  const bandH = r => Math.min(r.rect[3], Math.max(r.rect[3] * 0.4, 84));
  function hlPath(r) {
    const [x, y, w] = r.rect, bh = bandH(r), n = Math.max(3, Math.round(bh / 16));
    let d = `M${x - 30},${y} H${x + w + 4}`;
    for (let i = 1; i <= n; i++) { const yy = y + bh * i / n, wob = (hash(r.id + i) % 9) - 4; d += ` L${x + w + 4 + wob},${yy.toFixed(1)}`; }
    const m = Math.max(2, Math.round(w / 40));
    for (let i = m - 1; i >= 0; i--) { const xx = x - 30 + (w + 34) * i / m, wob = (hash(r.id + 'b' + i) % 7) - 3; d += ` L${xx.toFixed(1)},${(y + bh + wob).toFixed(1)}`; }
    return d + ' Z';
  }

  function draw() {
    const Lv = L();
    document.body.dataset.level = Lv.key;
    lines.setAttribute('viewBox', `0 0 ${Lv.W} ${Lv.H}`); lines.setAttribute('width', Lv.W); lines.setAttribute('height', Lv.H);
    planEl.style.width = Lv.W + 'px'; planEl.style.height = Lv.H + 'px';
    lines.innerHTML = ''; labels.innerHTML = '';
    const defs = sv('defs'); lines.appendChild(defs);
    lines.appendChild(sv('rect', { x: -4000, y: -4000, width: 9400, height: 8900, class: 'ground' }));
    const gHatch = sv('g', { class: 'g-hatch' }), gHl = sv('g', { class: 'g-hl' }), gRooms = sv('g', { class: 'g-rooms' }), gWalls = sv('g', { class: 'g-walls' }), gMarks = sv('g', { class: 'g-marks' }), gRoute = sv('g', { class: 'g-route' });
    lines.append(gHl, gHatch, gRooms, gWalls, gMarks, gRoute);
    Lv.rooms.forEach(r => {
      const cp = sv('clipPath', { id: 'c-' + r.id }); cp.appendChild(sv('rect', { x: r.rect[0], y: r.rect[1], width: r.rect[2], height: r.rect[3] })); defs.appendChild(cp);
      gHatch.appendChild(sv('g', { class: 'hatch', 'data-id': r.id, 'clip-path': `url(#c-${r.id})` }));
      const hg = sv('g', { 'clip-path': `url(#c-${r.id})`, 'data-id': r.id, class: 'hl' }); const sw = sv('g', { class: 'sw' }); sw.append(sv('rect', { class: 'tint', x: r.rect[0] - 30, y: r.rect[1], width: r.rect[2] + 34, height: r.rect[3] }), sv('path', { d: hlPath(r) })); hg.appendChild(sw); gHl.appendChild(hg);
      gRooms.appendChild(sv('rect', { x: r.rect[0], y: r.rect[1], width: r.rect[2], height: r.rect[3], class: 'room', 'data-id': r.id, pathLength: 1 }));
      if (r.empty) gRooms.appendChild(sv('rect', { x: r.rect[0] + 6, y: r.rect[1] + 6, width: r.rect[2] - 12, height: r.rect[3] - 12, class: 'proposed' }));
      if (P[key(r)].slip) {
        gMarks.appendChild(sv('path', { d: cloudPath(r), class: 'cloud', pathLength: 1 }));
        const tx = r.rect[0] + r.rect[2] - 22, ty = r.rect[1] + 12;
        gMarks.appendChild(sv('path', { d: `M${tx},${ty} l12,21 l-24,0 z`, class: 'revtri' }));
        const t = sv('text', { x: tx, y: ty + 18, class: 'revno', 'text-anchor': 'middle' }); t.textContent = '1'; gMarks.appendChild(t);
      }
    });
    Lv.wings.forEach(w => {
      const [x, y, ww, hh] = w.rect;
      gWalls.appendChild(sv('rect', { x, y, width: ww, height: hh, class: 'wall', pathLength: 1 }));
      gWalls.appendChild(sv('rect', { x: x + 4, y: y + 4, width: ww - 8, height: hh - 8, class: 'wall in', pathLength: 1 }));
    });
    // route
    const mask = sv('mask', { id: 'rmask', maskUnits: 'userSpaceOnUse', x: -100, y: -100, width: Lv.W + 200, height: Lv.H + 200 });
    mask.appendChild(sv('path', { id: 'rmaskPath', d: 'M0 0', pathLength: 1 })); defs.appendChild(mask);
    gRoute.appendChild(sv('path', { id: 'route', d: 'M0 0', mask: 'url(#rmask)' }));

    // labels: wings
    Lv.wings.forEach(w => {
      const b = el('button', 'wingname', `<b>${w.no}</b><span class="wn">${w.name}</span><span class="wm">${w.marks} marks</span>${w.arrow && Lv.key === 'CM2031' ? `<span class="wa">${w.arrow}</span>` : ''}`);
      b.dataset.wing = w.id;
      Object.assign(b.style, { left: w.rect[0] + 'px', top: w.rect[1] + 'px', maxWidth: w.rect[2] + 'px' });
      b.setAttribute('aria-label', `Wing ${w.no}, ${w.name}: add all its rooms`);
      b.addEventListener('click', e => { e.stopPropagation(); if (dragged) return; toggleWing(w); });
      labels.appendChild(b);
    });
    // labels: rooms
    Lv.rooms.forEach(r => {
      const d = el('div', 'room' + (r.empty ? ' empty' : ''));
      d.dataset.id = r.id; d.tabIndex = 0; d.setAttribute('role', 'button');
      d.setAttribute('aria-label', `${r.no} ${txt(r.name)}, ${r.marks} marks` + (r.empty ? ', no questions yet' : `, ${r.qn} questions`));
      Object.assign(d.style, { left: r.rect[0] + 'px', top: r.rect[1] + 'px', width: r.rect[2] + 'px', height: r.rect[3] + 'px' });
      d.innerHTML = `<span class="rl"><b class="no">${r.no}</b><span class="nm">${r.name}</span><span class="mt">${r.marks} marks</span><span class="mt">${r.empty ? 'no questions yet' : r.qn + (r.qn === 1 ? ' question' : ' questions')}</span></span>` +
        (r.empty ? '' : `<button class="zh" tabindex="-1" aria-label="Look inside ${r.no}" title="Look inside">⤢</button>`);
      d.addEventListener('click', e => {
        if (dragged) return;
        if (e.target.closest('.zh')) { e.stopPropagation(); lookInside(r); return; }
        tapRoom(r);
      });
      d.addEventListener('dblclick', e => { e.preventDefault(); if (!r.empty) { tapRoom(r); lookInside(r); } });
      d.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tapRoom(r); } if (e.key === 'i') lookInside(r); });
      d.addEventListener('pointerenter', () => hot(r.id, true)); d.addEventListener('pointerleave', () => hot(r.id, false));
      labels.appendChild(d);
    });
    const stops = el('div', 'stops'); stops.id = 'stops'; labels.appendChild(stops);
    Lv.rooms.forEach(r => drawHatch(r, false));
    Lv.rooms.forEach(r => paintSel(r, false));
    drawLevels(); drawLegend();
  }

  /* ================= selection ================= */
  function paintSel(r, animate) {
    const on = selected().has(r.id);
    const g = lines.querySelector(`g.hl[data-id="${r.id}"]`), d = labels.querySelector(`.room[data-id="${r.id}"]`);
    if (d) { d.classList.toggle('on', on); d.setAttribute('aria-pressed', on); }
    if (!g) return;
    const p = g.firstChild, w = r.rect[2] + 40;
    if (g.classList.contains('on') === on && !animate) { p.style.transform = on ? 'none' : `translateX(${-w}px)`; return; }
    g.classList.toggle('on', on);
    const a = anim(p, on ? [{ transform: `translateX(${-w}px)` }, { transform: 'translateX(0px)' }] : [{ transform: 'translateX(0px)' }, { transform: `translateX(${w}px)` }], { duration: on ? 420 : 300, easing: on ? 'cubic-bezier(.3,.1,.2,1)' : 'cubic-bezier(.5,0,.8,.4)', fill: 'none' });
    p.style.transform = on ? 'none' : `translateX(${-w}px)`;
    if (animate === 'late') a.cancel?.();
  }
  function setSel(ids, on) {
    const changed = [];
    ids.forEach(id => { const r = L().rooms.find(x => x.id === id); if (!r || r.empty) return; if (on ? !selected().has(id) : selected().has(id)) { on ? selected().add(id) : selected().delete(id); changed.push(r); } });
    changed.forEach((r, i) => setTimeout(() => paintSel(r, true), reduced() ? 0 : i * 45));
    if (changed.length) selectionChanged();
    return changed.length;
  }
  let touchTaps = 0, hinted = false;
  try { hinted = localStorage.getItem('plan.touchHint') === '1'; } catch (e) { /* storage off */ }
  function touchHint() {
    if (hinted) return; hinted = true;
    try { localStorage.setItem('plan.touchHint', '1'); } catch (e) { /* storage off */ }
    toast('Hold and drag to select several rooms');
  }
  function tapRoom(r) {
    if (lastPointer === 'touch' && ++touchTaps === 2) setTimeout(touchHint, 450);
    if (r.empty) { say(r, `${r.no} · no questions yet · ${r.marks} marks in the audit`); return; }
    setSel([r.id], !selected().has(r.id));
  }
  function toggleWing(w) {
    const ids = w.live.map(r => r.id);
    if (!ids.length) { toast(`${w.name}: no questions yet in any room`); return; }
    const all = ids.every(id => selected().has(id));
    setSel(ids, !all);
  }
  function selectionChanged() {
    if (S.session && S.session.level === L() && !S.session.done) S.session = null; // a paused walk is replaced by the new route
    if (S.results) clearResults(false);
    replan(); renderTB(); renderSched(); drawLevels();
  }
  function hot(id, on) {
    const d = labels.querySelector(`.room[data-id="${id}"]`); if (d) d.classList.toggle('hot', on);
    const row = sched.querySelector(`[data-room="${id}"]`); if (row) row.classList.toggle('hot', on);
  }
  let toastT = 0;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600); }
  function say(r, msg) {
    toast(msg);
    const d = labels.querySelector(`.room[data-id="${r.id}"]`);
    if (d) anim(d, [{ transform: 'translateX(0)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'translateX(0)' }], { duration: 260, fill: 'none' });
  }

  /* ================= route ================= */
  // stop positions inside a room: a small grid below the label, filled top to bottom (then the next column).
  // The k-th visit to every room therefore sits at about the same height, so an interleaved route reads like
  // lines of text: one band per round across the rooms, then a return leg to the next band.
  function slots(r, count) {
    const [x, y, w, h] = r.rect, top = h < 150 ? h * 0.5 : Math.min(92, h * 0.5), pad = 18;
    const ax = x + pad, aw = Math.max(1, w - 2 * pad), ay = y + top, ah = Math.max(1, h - top - pad);
    const rows = Math.max(1, Math.min(count, Math.floor(ah / 26) + 1)), cols = Math.ceil(count / rows);
    const sy = rows > 1 ? Math.min(48, ah / (rows - 1)) : 0, sx = cols > 1 ? Math.min(56, aw / (cols - 1)) : 0;
    const gx = (cols - 1) * sx, out = [];
    for (let j = 0; j < count; j++) {
      const c = Math.floor(j / rows), rr = j % rows;
      out.push([ax + (aw - gx) / 2 + c * sx, ay + (rows > 1 ? rr * sy : ah / 2)]);
    }
    return out;
  }
  function stopPoints(qs) {
    const per = new Map(); qs.forEach(q => per.set(q.room, (per.get(q.room) || 0) + 1));
    const sl = new Map(); per.forEach((n, r) => sl.set(r, slots(r, n)));
    const used = new Map();
    return qs.map(q => { const k = used.get(q.room) || 0; used.set(q.room, k + 1); return sl.get(q.room)[k]; });
  }
  // the route: one gentle arc per leg, always bowing to the left of travel, so a leg walked back the other way
  // does not lie on top of the leg out. Interleaved reads as a zig-zag, by-wing as short hops, shuffled as a scatter.
  function routePath(pts, rooms) {
    if (!pts.length) return { d: 'M0 0', segs: [] };
    const f = n => n.toFixed(1), seen = new Map();
    let d = `M${f(pts[0][0])},${f(pts[0][1])}`; const segs = [];
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1;
      // inside one room: a short straight leg. Between rooms: an arc whose bow grows each time the same pair of
      // rooms is crossed again, so repeated legs fan apart instead of lying on top of each other
      let bow = 0;
      if (!rooms || rooms[i] !== rooms[i - 1]) {
        const k = rooms ? [rooms[i].id, rooms[i - 1].id].sort().join('|') : i, n = seen.get(k) || 0; seen.set(k, n + 1);
        bow = Math.min(len * 0.3, 10 + n * 14);
      }
      const c = [(x0 + x1) / 2 + dy / len * bow, (y0 + y1) / 2 - dx / len * bow];
      d += ` Q${f(c[0])},${f(c[1])} ${f(x1)},${f(y1)}`;
      segs.push({ p0: pts[i - 1], c, p1: pts[i] });
    }
    return { d, segs };
  }
  let routeGen = 0, lastPts = [];
  async function replan(opts = {}) {
    const gen = ++routeGen;
    const { qs } = plan(); S.qs = qs;
    const pts = stopPoints(qs), rp = routePath(pts, qs.map(q => q.room));
    S.routeSegs = rp.segs; S.routePts = pts; S.routeD = rp.d;
    const path = $('#route'), mp = $('#rmaskPath'), box = $('#stops');
    if (!path) return;
    const old = lastPts; lastPts = pts;
    // retract the old route, then draw the new one
    if (!opts.instant && !reduced() && path.getAttribute('d') !== 'M0 0') {
      await anim(mp, [{ strokeDashoffset: 0 }, { strokeDashoffset: 1 }], { duration: 220, easing: 'cubic-bezier(.5,0,1,1)' }).finished;
      if (gen !== routeGen) return;
    }
    path.setAttribute('d', rp.d); mp.setAttribute('d', rp.d);
    // stops: number k flies from where stop k was to where it is now
    const have = $$('.stop', box);
    pts.forEach((p, i) => {
      let s = have[i];
      if (!s) { s = el('div', 'stop', `<span>${i + 1}</span>`); box.appendChild(s); s.style.left = p[0] + 'px'; s.style.top = p[1] + 'px'; if (!opts.instant) anim(s, [{ opacity: 0, scale: 0.2 }, { opacity: 1, scale: 1 }], { duration: 320, delay: 180 + i * 22, fill: 'backwards' }); }
      else {
        const o = old[i] || p; s.style.left = p[0] + 'px'; s.style.top = p[1] + 'px';
        if (!opts.instant && (o[0] !== p[0] || o[1] !== p[1])) anim(s, [{ translate: `${o[0] - p[0]}px ${o[1] - p[1]}px` }, { translate: '0px 0px' }], { duration: 520, delay: i * 14, easing: 'cubic-bezier(.3,.6,.2,1)', fill: 'backwards' });
      }
      s.dataset.room = qs[i].room.id; s.className = 'stop'; s.title = `Stop ${i + 1}: ${qs[i].room.no} ${txt(qs[i].room.name)} · ${kindName(qs[i].kind)}`;
    });
    have.slice(pts.length).forEach(s => { anim(s, [{ opacity: 1 }, { opacity: 0, scale: 0.3 }], { duration: 200 }).finished.then(() => s.remove()); if (reduced()) s.remove(); });
    box.classList.toggle('many', pts.length > 30);
    if (!opts.instant) anim(mp, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: Math.min(900, 300 + pts.length * 30), easing: 'cubic-bezier(.4,0,.2,1)' });
    else mp.style.strokeDashoffset = 0;
    renderTB();
  }
  const kindName = k => ({ predict: 'draw the product', pattern: 'name the pattern', numeric: 'calculate' })[k];

  /* ================= level switch, legend ================= */
  function miniPlan(Lv, opts = {}) {
    const sel = S.sel[Lv.key];
    let s = `<svg viewBox="0 0 ${Lv.W} ${Lv.H}" class="mini" aria-hidden="true">`;
    Lv.rooms.forEach(r => { s += `<rect class="mr${sel.has(r.id) ? ' on' : ''}${r.empty ? ' empty' : ''}${P[key(r)].n ? ' used' : ''}" data-id="${r.id}" x="${r.rect[0]}" y="${r.rect[1]}" width="${r.rect[2]}" height="${r.rect[3]}"/>`; });
    Lv.wings.forEach(w => { s += `<rect class="mw" x="${w.rect[0]}" y="${w.rect[1]}" width="${w.rect[2]}" height="${w.rect[3]}"/>`; });
    if (opts.route) s += `<path class="mroute" d="${opts.route}"/>` + (opts.pts || []).map((p, i) => `<circle class="mstop" data-i="${i}" cx="${p[0]}" cy="${p[1]}" r="9"/>`).join('') + `<circle class="mdot" r="20" cx="${opts.pts?.[0]?.[0] ?? 0}" cy="${opts.pts?.[0]?.[1] ?? 0}"/>`;
    return s + '</svg>';
  }
  function drawLevels() {
    const nav = $('#levels');
    nav.innerHTML = ['CM2031', 'CM2041'].map(k => { const Lv = LV[k]; return `<button class="lvl${k === S.level ? ' on' : ''}" data-k="${k}" aria-pressed="${k === S.level}" title="Level ${Lv.no}: ${k} ${Lv.title}">${miniPlan(Lv)}<span><b>L${Lv.no}</b> ${k}</span></button>`; }).join('');
    $$('.lvl', nav).forEach(b => b.addEventListener('click', () => setLevel(b.dataset.k)));
  }
  function drawLegend() {
    $('#legend').innerHTML = `<span><svg viewBox="0 0 22 14"><rect x="1" y="1" width="20" height="12"/><path d="M3 13 L13 1 M9 13 L19 1"/></svg>a line per attempt; heavier = stronger; faded = not visited lately</span>` +
      `<span><svg viewBox="0 0 22 14"><rect x="1" y="1" width="20" height="12" class="dash"/></svg>no questions yet</span>` +
      (L().key === 'CM2041' ? `<span><svg viewBox="0 0 22 14"><path class="cl" d="M3 7 a3 3 0 0 1 5 -4 a3 3 0 0 1 6 0 a3 3 0 0 1 5 4 a3 3 0 0 1 -5 5 a3 3 0 0 1 -6 0 a3 3 0 0 1 -5 -5z"/></svg>open slip</span>` : '') +
      `<span class="sample">${phone() ? 'Sample data' : 'Progress is sample data'}</span>`;
  }
  async function setLevel(k) {
    if (k === S.level || !LV[k]) return;
    closeLook();
    const dir = LV[k].no > L().no ? -1 : 1;
    await anim(planEl, [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: `0 ${dir * 24}px` }], { duration: 180, fill: 'none', easing: 'ease-in' }).finished;
    S.level = k; try { localStorage.setItem('plan.level', k); } catch (e) { /* storage off */ }
    if (S.results) clearResults(false);
    draw(); apply(fitView()); lastPts = []; replan({ instant: true });
    renderTB(); renderSched();
    anim(planEl, [{ opacity: 0, translate: `0 ${-dir * 24}px` }, { opacity: 1, translate: '0 0' }], { duration: 300, fill: 'none' });
    entrance(true);
  }

  /* ================= entrance: the structure builds ================= */
  function entrance(quick) {
    if (reduced()) return;
    const t0 = quick ? 0 : 120;
    $$('.wall', lines).forEach((w, i) => anim(w, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: quick ? 420 : 700, delay: t0 + Math.floor(i / 2) * (quick ? 40 : 90), easing: 'cubic-bezier(.6,0,.3,1)', fill: 'backwards' }));
    $$('.room', lines).forEach((w, i) => anim(w, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 500, delay: t0 + (quick ? 120 : 380) + i * (quick ? 10 : 22), fill: 'backwards' }));
    $$('.wingname, .room', labels).forEach((d, i) => anim(d, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: t0 + (quick ? 200 : 600) + i * (quick ? 6 : 14), fill: 'backwards' }));
    $$('g.hatch', lines).forEach((g, gi) => [...g.children].forEach((ln, j) => anim(ln, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 360, delay: t0 + (quick ? 300 : 900) + gi * 30 + j * 35, fill: 'backwards' })));
    $$('.cloud', lines).forEach(c => anim(c, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 700, delay: t0 + (quick ? 400 : 1300), fill: 'backwards' }));
  }

  /* ================= title block: the session builder ================= */
  function summary(Lv, sel) {
    const parts = [];
    Lv.wings.forEach(w => {
      const on = w.live.filter(r => sel.has(r.id));
      if (!on.length) return;
      if (on.length === w.live.length && w.live.length > 1) parts.push(`all ${w.name}`);
      else on.forEach(r => parts.push(r.name));
    });
    if (parts.length > 3) return parts.slice(0, 2).join(' + ') + ` + ${parts.length - 2} more`;
    return parts.join(' + ');
  }
  function orderSVG(o) {
    return `<svg class="od" viewBox="0 0 24 24" aria-hidden="true"><path d="${o.d}"/>${o.dots.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6"/>`).join('')}</svg>`;
  }
  const LEN_X = [62, 114, 166, 218]; // scale bar tick positions (0 at x=10)
  function renderTB() {
    const Lv = L(), sel = selected(), { all, qs } = plan();
    const n = sel.size, paused = S.session && S.session.level === Lv && !S.session.done;
    tb.classList.toggle('results', !!S.results);
    if (S.results) return renderResults();
    const sum = summary(Lv, sel);
    const pos = S.len === 'all' || S.len >= all.length ? 3 : LENS.indexOf(S.len);
    tb.innerHTML = `
      <button class="tb-grab" id="tbGrab" aria-expanded="${S.tbOpen}" aria-label="Show ordering and length"><i></i></button>
      <div class="tb-cell tb-route">
        <p class="tb-sum">${n ? sum : 'Mark rooms to plan a route'}</p>
        <p class="tb-count">${n ? `<b>${n}</b> room${n === 1 ? '' : 's'} · <b>${qs.length}</b> stop${qs.length === 1 ? '' : 's'}${qs.length < all.length ? ` <span>of ${all.length}</span>` : ''}` : '<span>Tap a room or a wing name, or drag a window across the plan.</span>'}</p>
      </div>
      <div class="tb-fold">
        <div class="tb-cell tb-order" role="radiogroup" aria-label="Order of the stops">
          ${ORDERS.map(o => `<button class="ord${S.order === o.id ? ' on' : ''}" role="radio" aria-checked="${S.order === o.id}" data-o="${o.id}"><svg class="tick" viewBox="0 0 14 14" aria-hidden="true"><rect x="1" y="1" width="12" height="12"/><path pathLength="1" d="M3.5 7.5 L6 10 L11 3.5"/></svg>${orderSVG(o)}<span>${o.name}</span></button>`).join('')}
        </div>
        <div class="tb-cell tb-len">
          <svg class="scale" id="scale" viewBox="0 0 230 40" role="slider" tabindex="0" aria-label="Length of the route" aria-valuemin="0" aria-valuemax="3" aria-valuenow="${pos}" aria-valuetext="${pos === 3 ? 'all ' + all.length : LENS[pos]} stops">
            ${[0, 1, 2, 3].map(i => `<rect class="seg${i % 2 ? ' b' : ''}" x="${i ? LEN_X[i - 1] : 10}" y="16" width="${LEN_X[i] - (i ? LEN_X[i - 1] : 10)}" height="6"/>`).join('')}
            <line class="t0" x1="10" y1="13" x2="10" y2="25"/><text x="10" y="37">0</text>
            ${LENS.map((v, i) => { const dis = v !== 'all' && v >= all.length; return `<g class="tk${dis ? ' dis' : ''}${i === pos ? ' on' : ''}" data-i="${i}"><line x1="${LEN_X[i]}" y1="13" x2="${LEN_X[i]}" y2="25"/><text x="${LEN_X[i]}" y="37">${v}</text><rect class="hit" x="${LEN_X[i] - 20}" y="0" width="40" height="40"/></g>`; }).join('')}
            <g class="handle" id="handle" style="transform:translateX(${LEN_X[pos]}px)"><path d="M0 13 L-6 3 H6 Z"/><line x1="0" y1="13" x2="0" y2="25"/></g>
          </svg>
          <p class="tb-lenv"><b>${qs.length}</b> stop${qs.length === 1 ? '' : 's'}</p>
        </div>
      </div>
      <div class="tb-cell tb-go">
        <p class="tb-dwg"><b>L${Lv.no}</b> ${Lv.key} ${Lv.title}</p>
        ${paused ? `<button class="link" id="discard">Discard</button>` : n ? `<button class="link" id="clear">Clear</button>` : ''}
        <button class="stamp" id="go" ${qs.length || paused ? '' : 'disabled'}>${paused ? `Continue at stop ${S.session.i + 1}` : 'Walk the route'}</button>
      </div>`;
    tb.classList.toggle('open', S.tbOpen);
    $$('.ord', tb).forEach(b => b.addEventListener('click', () => setOrder(b.dataset.o)));
    $('#go', tb).addEventListener('click', () => paused ? resume() : start());
    $('#clear', tb)?.addEventListener('click', () => setSel([...selected()], false));
    $('#discard', tb)?.addEventListener('click', () => { S.session = null; renderTB(); });
    $('#tbGrab', tb).addEventListener('click', () => { S.tbOpen = !S.tbOpen; tb.classList.toggle('open', S.tbOpen); $('#tbGrab').setAttribute('aria-expanded', S.tbOpen); });
    wireScale();
    placeTB();
  }
  function setOrder(o) {
    if (o === S.order && o !== 'shuf') return;
    if (o === 'shuf' && S.order === 'shuf') S.seed++;
    S.order = o;
    if (S.session && S.session.level === L() && !S.session.done) S.session = null;
    $$('.ord', tb).forEach(b => { const on = b.dataset.o === o; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); if (on) anim(b.querySelector('.tick path'), [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 260 }); });
    replan();
  }
  function setLen(i) {
    const { all } = plan();
    i = Math.max(0, Math.min(3, i));
    while (i < 3 && LENS[i] >= all.length) i++;
    const v = LENS[i]; if (v === S.len) { renderTB(); return; }
    S.len = v;
    if (S.session && S.session.level === L() && !S.session.done) S.session = null;
    replan();
  }
  function wireScale() {
    const sc = $('#scale', tb); if (!sc) return;
    const toI = e => { const b = sc.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 230; let best = 0; LEN_X.forEach((t, i) => { if (Math.abs(t - x) < Math.abs(LEN_X[best] - x)) best = i; }); return best; };
    let drag = false;
    sc.addEventListener('pointerdown', e => { drag = true; sc.setPointerCapture(e.pointerId); const h = $('#handle', sc); h.style.transform = `translateX(${Math.max(10, Math.min(218, (e.clientX - sc.getBoundingClientRect().left) / sc.getBoundingClientRect().width * 230))}px)`; e.preventDefault(); });
    sc.addEventListener('pointermove', e => { if (!drag) return; const b = sc.getBoundingClientRect(); $('#handle', sc).style.transform = `translateX(${Math.max(10, Math.min(218, (e.clientX - b.left) / b.width * 230))}px)`; });
    sc.addEventListener('pointerup', e => { if (!drag) return; drag = false; setLen(toI(e)); });
    sc.addEventListener('keydown', e => {
      const cur = +sc.getAttribute('aria-valuenow');
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); setLen(cur + 1); setTimeout(() => $('#scale', tb)?.focus(), 0); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); let i = cur - 1; const { all } = plan(); while (i > 0 && LENS[i] >= all.length) i--; S.len = LENS[Math.max(0, i)] === S.len ? S.len : LENS[Math.max(0, i)]; replan(); setTimeout(() => $('#scale', tb)?.focus(), 0); }
    });
  }
  // on desktop the title block sits in the drawing's reserved corner (bottom right)
  function placeTB() {
    if (phone()) { tb.style.width = tb.style.height = ''; return; }
    const v = fitView(), Lv = L(), sw = stage.clientWidth, sh = stage.clientHeight;
    const x = v.tx + Lv.reserve[0] * v.s, y = v.ty + Lv.reserve[1] * v.s;
    tb.style.width = Math.max(400, sw - 16 - x) + 'px';
    tb.style.maxHeight = Math.max(330, sh - 16 - y) + 'px';
  }

  /* ================= room schedule (grouped navigator) ================= */
  const collapsed = new Set();
  function progSquare(r) {
    const p = P[key(r)], n = Math.min(p.n, 9);
    let s = `<svg class="psq${r.empty ? ' empty' : ''}" viewBox="0 0 16 16" aria-hidden="true"><defs><clipPath id="pc-${r.level.key}-${r.id}"><rect x="1" y="1" width="14" height="14"/></clipPath></defs><g clip-path="url(#pc-${r.level.key}-${r.id})" style="stroke-width:${(0.5 + 1.4 * (p.m ?? 0)).toFixed(2)};opacity:${p.fresh ? 1 : ageOp(p.days)}">`;
    for (let i = 0; i < n; i++) { const u = -16 + 32 * (i + 1) / (n + 1); s += `<line x1="${u.toFixed(1)}" y1="16" x2="${(u + 16).toFixed(1)}" y2="0"/>`; }
    return s + `</g><rect class="fr" x="1" y="1" width="14" height="14"/></svg>`;
  }
  function wingProg(w) {
    const rs = w.rooms.filter(r => P[key(r)].n);
    const marks = w.rooms.reduce((s, r) => s + r.marks, 0) || 1;
    const m = rs.reduce((s, r) => s + (P[key(r)].m || 0) * r.marks, 0) / marks; // mark-weighted, untouched rooms count as 0
    return `<svg class="wbar" viewBox="0 0 40 6" aria-label="${Math.round(m * 100)}% of the wing's marks covered (sample)"><rect class="bg" x="0" y="1" width="40" height="4"/><rect class="fg" x="0" y="1" width="${(40 * m).toFixed(1)}" height="4"/></svg>`;
  }
  function renderSched() {
    const Lv = L(), sel = selected();
    sched.innerHTML = `<div class="sc-head"><p class="sc-t"><b>L${Lv.no}</b> ${Lv.key} room schedule</p><button class="link sc-close" id="schedClose">Close</button></div>
      <div class="sc-body">${Lv.wings.map(w => {
        const live = w.live, on = live.filter(r => sel.has(r.id)).length, st = !live.length ? 'dis' : on === live.length ? 'all' : on ? 'some' : 'none', open = !collapsed.has(Lv.key + w.id);
        return `<section class="sc-wing${open ? ' open' : ''}" data-wing="${w.id}">
          <div class="sc-wrow">
            <button class="sc-fold" aria-expanded="${open}" data-w="${w.id}"><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M3 1 L7 5 L3 9"/></svg><b>${w.no}</b><span>${w.name}</span></button>
            ${wingProg(w)}<span class="sc-m">${w.marks}</span>
            <button class="box ${st}" data-wbox="${w.id}" role="checkbox" aria-checked="${st === 'all' ? 'true' : st === 'some' ? 'mixed' : 'false'}" ${st === 'dis' ? 'disabled' : ''} aria-label="All rooms in ${w.name}"><svg viewBox="0 0 14 14" aria-hidden="true"><rect x="1" y="1" width="12" height="12"/><path class="ck" d="M3.5 7.5 L6 10 L11 3.5"/><path class="dash" d="M4 7 H10"/></svg></button>
          </div>
          <div class="sc-rooms"><div>${w.rooms.map(r => `
            <div class="sc-room${r.empty ? ' empty' : ''}${sel.has(r.id) ? ' on' : ''}" data-room="${r.id}">
              <button class="box ${sel.has(r.id) ? 'all' : 'none'}" role="checkbox" aria-checked="${sel.has(r.id)}" ${r.empty ? 'disabled' : ''} data-rbox="${r.id}" aria-label="${r.no} ${txt(r.name)}"><svg viewBox="0 0 14 14" aria-hidden="true"><rect x="1" y="1" width="12" height="12"/><path class="ck" d="M3.5 7.5 L6 10 L11 3.5"/></svg></button>
              <span class="sc-no">${r.no}</span><span class="sc-nm">${r.name}${r.empty ? '<small>no questions yet</small>' : ''}</span>
              ${progSquare(r)}<span class="sc-m">${r.marks}</span>
            </div>`).join('')}</div></div>
        </section>`;
      }).join('')}</div>`;
    $('#schedClose').addEventListener('click', () => openSched(false));
    $$('.sc-fold', sched).forEach(b => b.addEventListener('click', () => {
      const id = Lv.key + b.dataset.w, sec = b.closest('.sc-wing');
      collapsed.has(id) ? collapsed.delete(id) : collapsed.add(id);
      sec.classList.toggle('open', !collapsed.has(id)); b.setAttribute('aria-expanded', !collapsed.has(id));
    }));
    $$('[data-wbox]', sched).forEach(b => b.addEventListener('click', () => toggleWing(Lv.wings.find(w => w.id === b.dataset.wbox))));
    $$('[data-rbox]', sched).forEach(b => b.addEventListener('click', () => tapRoom(Lv.rooms.find(r => r.id === b.dataset.rbox))));
    $$('.sc-room', sched).forEach(row => {
      const id = row.dataset.room;
      row.addEventListener('pointerenter', () => hot(id, true)); row.addEventListener('pointerleave', () => hot(id, false));
      row.addEventListener('click', e => { if (e.target.closest('.box')) return; const r = Lv.rooms.find(x => x.id === id); tapRoom(r); });
    });
  }
  function openSched(on) {
    S.sched = on; document.body.classList.toggle('sched-open', on);
    $('#schedTab').setAttribute('aria-expanded', on);

  }
  $('#schedTab').addEventListener('click', () => openSched(!S.sched));

  /* ================= look inside a room (fixtures) ================= */
  function scaleSVG(svgHTML, k) {
    return svgHTML.replace(/width="([\d.]+)" height="([\d.]+)"/, (m, w, h) => `width="${(w * k).toFixed(0)}" height="${(h * k).toFixed(0)}"`);
  }
  function lookInside(r) {
    if (r.empty) return;
    S.focus = r;
    const g = region(); let reg = g;
    if (!phone()) reg = { x: g.x + 40, y: g.y + 40, w: Math.min(g.w, (tb.getBoundingClientRect().left || g.w) - 40) - 40, h: g.h - 80 };
    apply(frame(r.rect, 8, 6, reg), true);
    $('#fitBtn').hidden = false;
    setTimeout(() => showFixtures(r), reduced() ? 0 : 520);
  }
  function showFixtures(r) {
    if (S.focus !== r) return;
    let x = r.rect[0] * S.s + S.tx, y = r.rect[1] * S.s + S.ty, w = r.rect[2] * S.s, h = r.rect[3] * S.s;
    if (phone()) { x = 8; y = 52; w = stage.clientWidth - 16; h = stage.clientHeight - 52 - tb.offsetHeight - 8; document.body.classList.add('focus'); }
    Object.assign(fixturesEl.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    const cells = r.level.key === 'CM2031'
      ? r.ents.map((e, i) => `<figure class="fx"><figcaption><b>${r.no}.${i + 1}</b> ${e.name}</figcaption><div class="fx-rx">${e.r.map(s => scaleSVG(s, 0.9)).join('<i>+</i>')}<span class="fx-ar"><small>${e.above}</small><svg viewBox="0 0 60 8" preserveAspectRatio="none"><path d="M0 4 H56 M51 1 L57 4 L51 7"/></svg></span>${e.p.map(s => scaleSVG(s, 0.9)).join('<i>+</i>')}</div></figure>`).join('')
      : r.items.map((it, i) => `<figure class="fx"><figcaption><b>${r.no}.${i + 1}</b> ${it.marks}-mark item, answer in ${it.unit}</figcaption><div class="fx-p">${it.prompt}</div></figure>`).join('');
    fixturesEl.innerHTML = `<div class="fx-head"><b>${r.no}</b> ${r.name}<span>${r.chunks.map(c => c.blurb.split('. ')[0]).join(' · ')}.</span></div><div class="fx-grid">${cells}</div>`;
    fixturesEl.hidden = false;
    anim(fixturesEl, [{ opacity: 0 }, { opacity: 1 }], { duration: 260, fill: 'none' });
  }
  function closeLook(animate) {
    if (!S.focus) return false;
    S.focus = null; fixturesEl.hidden = true; document.body.classList.remove('focus');
    apply(fitView(), animate);
    return true;
  }
  $('#fitBtn').addEventListener('click', () => { if (!closeLook(true)) apply(fitView(), true); });

  /* ================= pointer: CAD selection window, pan, zoom ================= */
  let dragged = false, ptr = null, longT = 0, lastPointer = 'mouse';
  const pinch = new Map(); let pinch0 = null;
  function planPt(cx, cy) { const b = stage.getBoundingClientRect(); return [(cx - b.left - S.tx) / S.s, (cy - b.top - S.ty) / S.s]; }
  function winRooms(a, b, crossing) {
    const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
    return L().rooms.filter(r => {
      const [x, y, w, h] = r.rect;
      return crossing ? !(x > x1 || x + w < x0 || y > y1 || y + h < y0) : (x >= x0 && x + w <= x1 && y >= y0 && y + h <= y1);
    });
  }
  stage.addEventListener('pointerdown', e => { lastPointer = e.pointerType; }, true);
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('.fixtures, .zh, .toast')) return;
    if (S.focus && !e.target.closest('.room')) { closeLook(true); return; }
    pinch.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch.size === 2) { const [a, b] = [...pinch.values()]; pinch0 = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: S.s, tx: S.tx, ty: S.ty, cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2 }; clearTimeout(longT); if (ptr) { ptr = null; win.hidden = true; } return; }
    dragged = false;
    const pan = e.button === 1 || e.pointerType === 'touch' || spaceDown;
    ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, tx: S.tx, ty: S.ty, mode: pan ? 'pan' : 'win', a: planPt(e.clientX, e.clientY), shift: e.shiftKey || e.altKey };
    if (e.pointerType === 'touch') longT = setTimeout(() => { if (ptr && !dragged) { ptr.mode = 'win'; stage.classList.add('winning'); touchHint(); } }, 420);
  });
  window.addEventListener('pointermove', e => {
    if (pinch.has(e.pointerId)) pinch.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch.size === 2 && pinch0) {
      const [a, b] = [...pinch.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), bx = stage.getBoundingClientRect();
      const ns = Math.max(fitView().s * 0.9, Math.min(6, pinch0.s * d / pinch0.d)), cx = pinch0.cx - bx.left, cy = pinch0.cy - bx.top;
      dragged = true; apply({ s: ns, tx: cx - (cx - pinch0.tx) * ns / pinch0.s, ty: cy - (cy - pinch0.ty) * ns / pinch0.s }); return;
    }
    if (!ptr || ptr.id !== e.pointerId) return;
    const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y;
    if (!dragged && Math.hypot(dx, dy) < 6) return;
    if (!dragged) { dragged = true; clearTimeout(longT); if (ptr.mode === 'win') { win.hidden = false; stage.classList.add('winning'); } }
    if (ptr.mode === 'pan') { apply({ tx: ptr.tx + dx, ty: ptr.ty + dy }); stage.classList.add('panning'); if (S.focus) { S.focus = null; fixturesEl.hidden = true; } return; }
    const bx = stage.getBoundingClientRect(), crossing = dx < 0;
    Object.assign(win.style, { left: Math.min(ptr.x, e.clientX) - bx.left + 'px', top: Math.min(ptr.y, e.clientY) - bx.top + 'px', width: Math.abs(dx) + 'px', height: Math.abs(dy) + 'px' });
    win.classList.toggle('crossing', crossing);
    win.dataset.kind = crossing ? 'Crossing: rooms it touches' : 'Window: rooms fully inside';
    const caught = new Set(winRooms(ptr.a, planPt(e.clientX, e.clientY), crossing).filter(r => !r.empty).map(r => r.id));
    $$('.room', labels).forEach(d => d.classList.toggle('pre', caught.has(d.dataset.id)));
    ptr.caught = caught;
  });
  const endPtr = e => {
    pinch.delete(e.pointerId); if (pinch.size < 2) pinch0 = null;
    clearTimeout(longT);
    if (!ptr || ptr.id !== e.pointerId) { setTimeout(() => { dragged = false; }, 0); return; }
    if (dragged && ptr.mode === 'win') {
      const ids = [...(ptr.caught || [])];
      $$('.room.pre', labels).forEach(d => d.classList.remove('pre'));
      win.hidden = true;
      if (ids.length) {
        const remove = ptr.shift || ids.every(id => selected().has(id));
        const n = setSel(ids, !remove);
        toast(`${remove ? 'Removed' : 'Added'} ${n || ids.length} room${(n || ids.length) === 1 ? '' : 's'}`);
      }
    }
    stage.classList.remove('panning', 'winning');
    ptr = null;
    setTimeout(() => { dragged = false; }, 0);
  };
  window.addEventListener('pointerup', endPtr); window.addEventListener('pointercancel', endPtr);
  stage.addEventListener('wheel', e => {
    if (e.target.closest('.fixtures')) return;
    e.preventDefault();
    if (S.focus) { S.focus = null; fixturesEl.hidden = true; }
    const bx = stage.getBoundingClientRect(), cx = e.clientX - bx.left, cy = e.clientY - bx.top;
    const ns = Math.max(fitView().s * 0.9, Math.min(6, S.s * Math.exp(-e.deltaY * 0.0015)));
    apply({ s: ns, tx: cx - (cx - S.tx) * ns / S.s, ty: cy - (cy - S.ty) * ns / S.s });
  }, { passive: false });
  let spaceDown = false;
  window.addEventListener('keyup', e => { if (e.key === ' ') spaceDown = false; });

  /* ================= the walk: question sheets ================= */
  function start(qs) {
    qs = qs || S.qs; if (!qs.length) return;
    closeLook();
    if (S.results) clearResults(false);
    S.session = { level: L(), qs: qs.slice(), i: 0, res: qs.map(() => null), detail: qs.map(() => null), view0: { s: S.s, tx: S.tx, ty: S.ty }, pts: S.routePts.slice(), d: S.routeD, segs: S.routeSegs.slice(), done: false };
    if (qs !== S.qs) { const pts = stopPoints(qs), rp = routePath(pts, qs.map(q => q.room)); Object.assign(S.session, { pts, d: rp.d, segs: rp.segs }); }
    enter();
  }
  function resume() { if (!S.session) return; S.session.view0 = { s: S.s, tx: S.tx, ty: S.ty }; enter(); }
  async function enter() {
    const ss = S.session, q = ss.qs[ss.i];
    document.body.classList.add('walking');
    // the plan zooms into where you are going, then the sheet slides up over it. For CM2031 that is the route's
    // rooms, not the current one: the room would give away the answer to "which wing?".
    const hide = q.kind !== 'numeric' && ss.res[ss.i] === null;
    const rr = hide ? null : labels.querySelector(`.room[data-id="${q.room.id}"]`); rr?.classList.add('here');
    apply(frame(hide ? bbox(ss.qs.map(x => x.room.rect)) : q.room.rect, 40, 5), true);
    await wait(reduced() ? 0 : 480);
    renderSheet(true);
    sheet.hidden = false;
    anim(sheet, [{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }], { duration: 480, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'none' });
    if (reduced()) anim(sheet, [{ opacity: 0 }, { opacity: 1 }], { duration: 1 });
    rr?.classList.remove('here');
  }
  async function leave(toResults) {
    const ss = S.session;
    if (!sheet.hidden) {
      await anim(sheet, [{ transform: 'translateY(0)' }, { transform: 'translateY(100%)' }], { duration: 360, easing: 'cubic-bezier(.5,0,.8,.3)', fill: 'none' }).finished;
      sheet.hidden = true;
    }
    document.body.classList.remove('walking');
    if (toResults) return showResults();
    apply(ss.view0, true); // back where you were
    renderTB();
    setTimeout(() => { $$('.room', labels).forEach(r => { const room = L().rooms.find(x => x.id === r.dataset.id); if (room) drawHatch(room, true); }); }, 560);
    $('#go', tb)?.focus({ preventScroll: true });
  }

  const num = s => { const t = String(s).replace(/<[^>]+>/g, '').replace(/[−–]/g, '-').replace(/[\s,]/g, ''); return t === '' || t === '-' ? NaN : Number(t); };
  const same = (a, b) => Math.abs(a - b) <= Math.abs(b) * 0.005 + 1e-9;
  function rxnHTML(e, hideProduct, k) {
    const mols = arr => arr.map(s => scaleSVG(s, k)).join('<span class="plus">+</span>');
    return `<figure class="rxn" aria-label="Reaction with ${txt(e.above)}">
      <div class="mols">${mols(e.r)}</div>
      <div class="arr"><span class="above">${e.above}</span><svg viewBox="0 0 140 12" preserveAspectRatio="none" aria-hidden="true"><path d="M0 6 H134 M126 1 L136 6 L126 11"/></svg></div>
      <div class="mols prod${hideProduct ? ' hidden' : ''}" id="prod">${hideProduct ? `<div class="pbox"><span>Draw it on paper, then reveal</span></div>` : mols(e.p)}</div>
    </figure>`;
  }
  function keycaps(kind, st) {
    if (phone()) return '';
    const k = (c, t) => `<li><kbd>${c}</kbd>${t}</li>`;
    const rows = { predict: st.revealed ? (st.mark == null ? k('1', 'had it') + k('2', 'missed it') : k('Enter', 'next stop')) : k('Space', 'reveal'),
      pattern: st.pick == null ? k('A–E', 'pick a wing') : k('Enter', 'next stop'),
      numeric: k('Enter', st.checked ? 'check / next' : 'check') + k('Space', 'guided step, then worked example') }[kind];
    return `<ul class="keys">${rows}${k('Esc', 'back to the plan')}</ul>`;
  }
  const shown = i => { const ss = S.session; return i >= 0 && (ss.qs[i].kind === 'numeric' || ss.res[i] !== null); };
  const roomHTML = (q, on) => on ? `<b class="sh-no" id="shNo">${q.room.no}</b><span id="shNm">${q.room.name}<small>${q.room.wing.no} · ${q.room.wing.name}</small></span>`
    : `<b class="sh-no" id="shNo">?</b><span id="shNm">Room hidden until you answer<small>it would give the answer away</small></span>`;
  function sheetTB() {
    const ss = S.session, q = ss.qs[ss.i], right = ss.res.filter(x => x === true).length, wrong = ss.res.filter(x => x === false).length;
    return `<aside class="sh-tb">
      <div class="sh-kp">${miniPlan(ss.level, { route: 'M0 0', pts: ss.pts })}</div>
      <div class="sh-room" id="shRoom">${roomHTML(q, shown(ss.i))}</div>
      <div class="sh-stop"><span>Stop <b id="shI">${ss.i + 1}</b> of ${ss.qs.length}</span><span class="tally" id="tally">${right} ✓ · ${wrong} ✗</span></div>
      <div class="sh-keys" id="shKeys"></div>
      <button class="link sh-back" id="shBack">Back to the plan</button>
    </aside>`;
  }
  function renderSheet(first) {
    const ss = S.session, q = ss.qs[ss.i];
    if (first || !sheet.querySelector('.sh-tb')) {
      sheet.innerHTML = `<div class="sh-main" id="shMain"></div>${sheetTB()}`;
      $('#shBack').addEventListener('click', () => leave(false));
      markMini();
    }
    const main = $('#shMain');
    main.innerHTML = '';
    const st = ss.detail[ss.i] || (ss.detail[ss.i] = {});
    if (q.kind === 'predict') predictView(main, q, st);
    else if (q.kind === 'pattern') patternView(main, q, st);
    else numericView(main, q, st);
    refreshKeys();
    sheet.scrollTop = 0;
  }
  function refreshKeys() { const ss = S.session, q = ss.qs[ss.i]; $('#shKeys').innerHTML = keycaps(q.kind, ss.detail[ss.i] || {}); }
  function record(ok) {
    const ss = S.session; if (ss.res[ss.i] !== null) return;
    ss.res[ss.i] = ok;
    const p = P[key(ss.qs[ss.i].room)];
    p.m = p.m == null ? (ok ? 0.6 : 0.3) : Math.max(0, Math.min(1, p.m + 0.2 * ((ok ? 1 : 0) - p.m)));
    p.n++; p.fresh++;
    const right = ss.res.filter(x => x === true).length, wrong = ss.res.filter(x => x === false).length;
    $('#tally').textContent = `${right} ✓ · ${wrong} ✗`;
    const c = sheet.querySelector(`.mstop[data-i="${ss.i}"]`); if (c) c.classList.add(ok ? 'ok' : 'no');
    // a CM2031 room is revealed by the answer: the dot walks into it now
    if (ss.qs[ss.i].kind !== 'numeric') { setRoom(true); walkDot(ss.i - 1, ss.i); }
    renderSched();
  }
  function setRoom(animate) {
    const ss = S.session, box = $('#shRoom'); if (!box) return;
    box.innerHTML = roomHTML(ss.qs[ss.i], shown(ss.i));
    if (animate) anim($('#shNo'), [{ transform: 'translateY(60%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, fill: 'none' });
  }
  function nextBtn() { const ss = S.session; return `<button class="stamp next" id="next">${ss.i + 1 < ss.qs.length ? 'Next stop' : 'See the results'}<kbd>Enter</kbd></button>`; }
  function wireNext(scope) { $('#next', scope)?.addEventListener('click', next); }
  async function next() {
    const ss = S.session; if (ss.res[ss.i] === null) return;
    if (ss.i + 1 >= ss.qs.length) { ss.done = true; return leave(true); }
    const from = ss.i; ss.i++;
    const q = ss.qs[ss.i], moved = q.room !== ss.qs[from].room;
    const main = $('#shMain');
    await anim(main, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-12px)' }], { duration: 160, fill: 'none', easing: 'ease-in' }).finished;
    renderSheet(false);
    $('#shI').textContent = ss.i + 1;
    if (moved || !shown(ss.i)) setRoom(true);
    if (shown(ss.i)) walkDot(from, ss.i);
    sheet.querySelectorAll('.mr').forEach(r => r.classList.toggle('cur', shown(ss.i) && r.dataset.id === q.room.id));
    void moved;
    anim(main, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 300, fill: 'none' });
  }
  // the mini plan shows the route walked so far; the dot stands at the last stop whose room is known
  function walkedD(k) { const ss = S.session; if (k < 0) return 'M0 0'; let d = `M${ss.pts[0][0]},${ss.pts[0][1]}`; for (let i = 0; i < k; i++) { const g = ss.segs[i]; d += ` Q${g.c[0]},${g.c[1]} ${g.p1[0]},${g.p1[1]}`; } return d; }
  function markMini() {
    const ss = S.session, k = shown(ss.i) ? ss.i : ss.i - 1;
    ss.res.forEach((r, i) => { const c = sheet.querySelector(`.mstop[data-i="${i}"]`); if (c) { c.classList.toggle('seen', i <= k); if (r !== null) c.classList.add(r ? 'ok' : 'no'); } });
    sheet.querySelector('.mroute')?.setAttribute('d', walkedD(k));
    const dot = sheet.querySelector('.mdot'), p = ss.pts[Math.max(0, k)];
    if (dot && p) { dot.setAttribute('cx', p[0]); dot.setAttribute('cy', p[1]); dot.classList.toggle('away', k < 0); }
    sheet.querySelectorAll('.mr').forEach(r => r.classList.toggle('cur', k === ss.i && r.dataset.id === ss.qs[ss.i].room.id));
  }
  function walkDot(from, to) {
    const ss = S.session, dot = sheet.querySelector('.mdot'), path = sheet.querySelector('.mroute');
    sheet.querySelectorAll('.mr').forEach(r => r.classList.toggle('cur', r.dataset.id === ss.qs[to].room.id));
    const c = sheet.querySelector(`.mstop[data-i="${to}"]`); c && c.classList.add('seen');
    if (!dot || !path) return;
    dot.classList.remove('away');
    const sg = from >= 0 ? ss.segs[to - 1] : null, done = () => { path.setAttribute('d', walkedD(to)); const p = ss.pts[to]; dot.setAttribute('cx', p[0]); dot.setAttribute('cy', p[1]); };
    if (reduced() || !sg || to !== from + 1) { done(); if (!reduced()) anim(dot, [{ opacity: 0, transform: 'scale(2)' }, { opacity: 1, transform: 'none' }], { duration: 300, fill: 'none' }); return; }
    // walk the leg (a quadratic Bezier, eased) and draw it behind the dot
    const leg = sv('path', { class: 'mroute leg', d: `M${sg.p0[0]},${sg.p0[1]} Q${sg.c[0]},${sg.c[1]} ${sg.p1[0]},${sg.p1[1]}`, pathLength: 1 });
    path.after(leg);
    const t0 = performance.now(), dur = Math.min(900, 360 + Math.hypot(sg.p1[0] - sg.p0[0], sg.p1[1] - sg.p0[1]) * 0.6);
    const step = t => {
      const u = Math.min(1, (t - t0) / dur), e = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2, m = 1 - e;
      dot.setAttribute('cx', m * m * sg.p0[0] + 2 * m * e * sg.c[0] + e * e * sg.p1[0]); dot.setAttribute('cy', m * m * sg.p0[1] + 2 * m * e * sg.c[1] + e * e * sg.p1[1]);
      leg.style.strokeDashoffset = 1 - e;
      if (u < 1) requestAnimationFrame(step); else { leg.remove(); done(); }
    };
    requestAnimationFrame(step);
  }

  function predictView(main, q, st) {
    const e = q.entry;
    main.innerHTML = `<h2 class="q">Draw the product.</h2>
      ${rxnHTML(e, !st.revealed, phone() ? 1.15 : 2)}
      <div class="after" id="after"></div>`;
    const after = $('#after', main);
    const paint = () => {
      if (!st.revealed) { after.innerHTML = `<button class="stamp" id="reveal">Reveal the product<kbd>Space</kbd></button>`; $('#reveal', after).addEventListener('click', reveal); return; }
      after.innerHTML = `<p class="info"><b>${e.name}.</b> ${e.change}.</p>
        ${st.mark == null ? `<div class="marks" role="group" aria-label="Mark yourself"><button class="mk" data-v="1"><span class="mk-g">✓</span>I had it<kbd>1</kbd></button><button class="mk" data-v="0"><span class="mk-g">✗</span>I missed it<kbd>2</kbd></button></div>`
        : `<div class="verdict ${st.mark ? 'ok' : 'no'}"><span class="vs">${st.mark ? '✓' : '✗'}</span>${st.mark ? 'Marked right.' : 'Marked wrong.'} ${nextBtn()}</div>`}
        <p class="rule">${e.rule}</p>`;
      $$('.mk', after).forEach(b => b.addEventListener('click', () => selfMark(b.dataset.v === '1')));
      wireNext(after);
      const vs = $('.vs', after); if (vs && st.justMarked) { st.justMarked = false; anim(vs, [{ transform: 'scale(1.8) rotate(-12deg)', opacity: 0 }, { transform: 'scale(1) rotate(-6deg)', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.3,1.4,.5,1)' }); }
    };
    const reveal = () => {
      if (st.revealed) return; st.revealed = true;
      const prod = $('#prod', main);
      prod.classList.remove('hidden');
      prod.innerHTML = e.p.map(s => scaleSVG(s, phone() ? 1.15 : 2)).join('<span class="plus">+</span>');
      // draw the product: bonds stroke in, then atoms appear
      $$('path', prod).forEach((p, i) => { p.setAttribute('pathLength', 1); anim(p, [{ strokeDasharray: '1 1', strokeDashoffset: 1 }, { strokeDasharray: '1 1', strokeDashoffset: 0 }], { duration: 380, delay: i * 18, fill: 'backwards', easing: 'ease-out' }); });
      $$('.f, text', prod).forEach((t, i) => anim(t, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 250 + i * 10, fill: 'backwards' }));
      paint(); refreshKeys();
    };
    const selfMark = ok => { if (st.mark != null) return; st.mark = ok; st.justMarked = true; record(ok); paint(); refreshKeys(); $('#next', main)?.focus({ preventScroll: true }); };
    st.reveal = reveal; st.selfMark = selfMark;
    if (st.revealed) { $('#prod', main).classList.remove('hidden'); }
    paint();
  }
  function patternView(main, q, st) {
    const e = q.entry, cats = D.cm2031.categories;
    main.innerHTML = `<h2 class="q">Which wing does this reaction belong in?</h2>
      ${rxnHTML(e, false, phone() ? 1 : 1.45)}
      <ol class="cats" id="cats">${cats.map((c, i) => `<li><button class="cat" data-c="${c.id}"><kbd>${KEYS[i]}</kbd><b>${c.name}</b><span>${c.arrow}</span><i class="cm" aria-hidden="true"></i></button></li>`).join('')}</ol>
      <div class="after" id="after"></div>`;
    const paint = () => {
      const after = $('#after', main);
      $$('.cat', main).forEach(b => {
        const c = b.dataset.c, isRight = c === e.cat || e.accept.includes(c);
        b.disabled = st.pick != null;
        b.classList.toggle('picked', st.pick === c);
        b.classList.toggle('right', st.pick != null && isRight);
        b.classList.toggle('wrong', st.pick === c && !isRight);
        b.querySelector('.cm').textContent = st.pick == null ? '' : (st.pick === c ? (isRight ? '✓' : '✗') : (c === e.cat ? 'filed here' : (isRight ? 'also accepted' : '')));
      });
      if (st.pick == null) { after.innerHTML = ''; return; }
      const ok = st.pick === e.cat || e.accept.includes(st.pick);
      const home = cats.find(c => c.id === e.cat);
      after.innerHTML = `<div class="verdict ${ok ? 'ok' : 'no'}"><span class="vs">${ok ? '✓' : '✗'}</span>${ok ? 'Right wing.' : `Filed under ${KEYS[cats.indexOf(home)]}, ${home.name}.`} ${nextBtn()}</div>
        <p class="info"><b>${e.name}.</b> ${e.catNote || home.blurb}</p>`;
      wireNext(after);
      if (st.justPicked) { st.justPicked = false; anim($('.vs', after), [{ transform: 'scale(1.8) rotate(-12deg)', opacity: 0 }, { transform: 'scale(1) rotate(-6deg)', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.3,1.4,.5,1)' }); }
    };
    const pick = c => { if (st.pick != null) return; st.pick = c; st.justPicked = true; record(c === e.cat || e.accept.includes(c)); paint(); refreshKeys(); $('#next', main)?.focus({ preventScroll: true }); if (phone()) $('#after', main).scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'nearest' }); };
    $$('.cat', main).forEach(b => b.addEventListener('click', () => pick(b.dataset.c)));
    st.pickKey = i => pick(cats[i].id);
    paint();
  }
  function numericView(main, q, st) {
    const it = q.item;
    main.innerHTML = `<div class="q prompt">${it.prompt}</div>
      <div class="ansrow"><label for="ans" class="vh">Answer in ${txt(it.unit)}</label><input id="ans" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="your answer" value="${st.value ?? ''}"><span class="unit">${it.unit}</span><button class="stamp" id="chk">Check<kbd>Enter</kbd></button></div>
      <p class="sf">${it.sf} significant figures · ${it.marks} marks</p>
      <div id="fb" class="fb" aria-live="polite"></div>
      <div class="reveals">
        <button class="link rv" id="rvStep" aria-expanded="${!!st.step}">Guided step</button>
        <button class="link rv" id="rvWork" aria-expanded="${!!st.work}">Worked example</button>
      </div>
      <div class="guided" id="guided" ${st.step ? '' : 'hidden'}>
        <p class="hint">${it.hint}</p>
        ${it.steps.map((s, i) => `<div class="steprow"><label for="st${i}">${s.label} =</label><input id="st${i}" inputmode="decimal" autocomplete="off" data-v="${s.value}"><span class="unit">${s.unit}</span><button class="link" data-step="${i}">Check step</button><span class="stepfb" id="stfb${i}"></span></div>`).join('')}
      </div>
      <div class="worked" id="worked" ${st.work ? '' : 'hidden'}>${it.worked}</div>`;
    const inp = $('#ans', main), fb = $('#fb', main);
    const paintFb = () => {
      if (!st.checked) { fb.innerHTML = ''; return; }
      const v = num(st.lastValue);
      if (same(v, num(it.answer))) { fb.innerHTML = `<div class="verdict ok"><span class="vs">✓</span>Right: ${it.answer} ${it.unit}. ${nextBtn()}</div>`; }
      else {
        const s = it.slips.find(s => same(v, num(s.number)) && !st.notThis?.includes(s.id));
        fb.innerHTML = s
          ? `<div class="diag"><p class="dg-h">Your number fits a slip: <b>${s.label}</b></p><p class="dg-fix">${s.fix}</p><p class="dg-meta">Error class, if it is this one: ${s.err}.</p><button class="link" id="notThis">Not this one</button></div>`
          : `<div class="diag"><p class="dg-h">No slip I know gives this number.</p><p class="dg-fix">${st.notThis?.length ? 'Noted: it goes on the list of unexplained answers. ' : ''}Try the guided step, or open the worked example.</p></div>`;
        fb.insertAdjacentHTML('beforeend', `<div class="verdict no"><span class="vs">✗</span>Recorded as a miss. Change the number and press Enter to try again. ${nextBtn()}</div>`);
        $('#notThis', fb)?.addEventListener('click', () => { (st.notThis = st.notThis || []).push(s.id); paintFb(); });
      }
      wireNext(fb);
      if (st.justChecked) { st.justChecked = false; const vs = $('.vs', fb); vs && anim(vs, [{ transform: 'scale(1.8) rotate(-12deg)', opacity: 0 }, { transform: 'scale(1) rotate(-6deg)', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.3,1.4,.5,1)' }); anim(fb, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, fill: 'none' }); }
    };
    const check = () => {
      const v = num(inp.value);
      if (Number.isNaN(v)) { fb.innerHTML = '<p class="dg-h">Type a number first.</p>'; return; }
      if (st.checked && inp.value === st.lastValue && S.session.res[S.session.i] !== null) { next(); return; }
      st.checked = true; st.lastValue = inp.value; st.value = inp.value; st.justChecked = true;
      record(same(v, num(it.answer)));
      paintFb(); refreshKeys();
    };
    $('#chk', main).addEventListener('click', check);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); check(); } });
    inp.addEventListener('input', () => { st.value = inp.value; });
    const showStep = () => { st.step = true; const g = $('#guided', main); if (g.hidden) { g.hidden = false; anim(g, [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, fill: 'none' }); } $('#rvStep', main).setAttribute('aria-expanded', true); };
    const showWork = () => { st.work = true; const w = $('#worked', main); if (w.hidden) { w.hidden = false; anim(w, [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, fill: 'none' }); } $('#rvWork', main).setAttribute('aria-expanded', true); };
    $('#rvStep', main).addEventListener('click', () => { if (st.step) { st.step = false; $('#guided', main).hidden = true; $('#rvStep', main).setAttribute('aria-expanded', false); } else showStep(); });
    $('#rvWork', main).addEventListener('click', () => { if (st.work) { st.work = false; $('#worked', main).hidden = true; $('#rvWork', main).setAttribute('aria-expanded', false); } else showWork(); });
    st.revealNext = () => { if (!st.step) showStep(); else if (!st.work) showWork(); };
    $$('[data-step]', main).forEach(b => b.addEventListener('click', () => {
      const i = +b.dataset.step, si = $('#st' + i, main), out = $('#stfb' + i, main), v = num(si.value);
      out.textContent = Number.isNaN(v) ? 'Type a number first.' : same(v, num(si.dataset.v)) ? `Right: ${it.steps[i].value}.` : `Not ${si.value}. Checked to 0.5%.`;
    }));
    $$('[id^=st]', main).forEach(si => si.tagName === 'INPUT' && si.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); main.querySelector(`[data-step="${si.id.slice(2)}"]`).click(); } }));
    paintFb();
    if (!phone()) setTimeout(() => inp.focus({ preventScroll: true }), reduced() ? 0 : 500);
  }

  /* ================= results ================= */
  async function showResults() {
    const ss = S.session;
    S.results = { ss };
    // frame the route, beside the title block
    renderTB();
    const bb = bbox(ss.qs.map(q => q.room.rect)), fv = fitView(), tr = tb.getBoundingClientRect();
    const g = region(), reg = phone() ? { x: g.x, y: g.y, w: g.w, h: Math.max(200, tr.top - g.y - 8) } : { x: g.x, y: g.y, w: Math.max(300, tr.left - g.x - 16), h: g.h };
    const fr = frame(bb, 36, fv.s * 1.8, reg);
    const scr = [bb[0] * fv.s + fv.tx, bb[1] * fv.s + fv.ty, (bb[0] + bb[2]) * fv.s + fv.tx, (bb[1] + bb[3]) * fv.s + fv.ty];
    const clear = phone() ? scr[3] < tr.top : (scr[2] < tr.left || scr[3] < tr.top);
    apply(fr.s > fv.s * 1.25 || !clear ? fr : fv, true);
    if (phone()) { S.tbOpen = true; tb.classList.add('open'); }
    await wait(560);
    // stamp each stop in sequence, then draw the new hatch lines into their rooms
    const stops = $$('.stop', $('#stops'));
    // the walk may be a subset (misses); match stops by position on the shown route
    const shown = S.qs === ss.qs || (S.qs.length === ss.qs.length && S.qs.every((q, i) => q.id === ss.qs[i].id));
    if (!shown) { await replanTo(ss); }
    const st2 = $$('.stop', $('#stops'));
    st2.forEach((s, i) => {
      const r = ss.res[i]; if (r == null) return;
      setTimeout(() => {
        s.classList.add(r ? 'ok' : 'no'); s.firstChild.textContent = r ? '✓' : '✗';
        anim(s, [{ scale: 1.9, rotate: '-14deg', opacity: 0 }, { scale: 1, rotate: '-6deg', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.3,1.4,.5,1)', fill: 'none' });
        const row = tb.querySelector(`[data-ri="${i}"]`); row && row.classList.add('in');
      }, reduced() ? 0 : i * 110);
    });
    await wait(st2.length * 110 + 200);
    const rooms = [...new Set(ss.qs.map(q => q.room))];
    rooms.forEach((r, i) => setTimeout(() => drawHatch(r, true), reduced() ? 0 : i * 160));
    drawLevels();
    void stops;
  }
  async function replanTo(ss) {
    // show the walked route (e.g. "walk the misses") on the plan for the results
    S.qs = ss.qs; const box = $('#stops'); box.innerHTML = ''; lastPts = [];
    $('#route').setAttribute('d', ss.d); $('#rmaskPath').setAttribute('d', ss.d);
    ss.pts.forEach((p, i) => { const s = el('div', 'stop', `<span>${i + 1}</span>`); s.style.left = p[0] + 'px'; s.style.top = p[1] + 'px'; box.appendChild(s); });
    lastPts = ss.pts.slice();
  }
  function renderResults() {
    const ss = S.results.ss, right = ss.res.filter(x => x).length, misses = ss.qs.filter((q, i) => ss.res[i] === false);
    tb.innerHTML = `
      <button class="tb-grab" id="tbGrab" aria-expanded="${S.tbOpen}" aria-label="Show the list"><i></i></button>
      <div class="tb-cell tb-route"><p class="tb-score"><b>${right}</b> of ${ss.qs.length} right</p></div>
      <div class="tb-fold"><ol class="tb-res">${ss.qs.map((q, i) => `<li data-ri="${i}" class="${ss.res[i] ? 'ok' : 'no'}"><span class="ri">${i + 1}</span><span class="rm">${q.room.no}</span><span class="rq">${q.kind === 'numeric' ? `${q.item.marks}-mark item` : q.entry.name}<small>${kindName(q.kind)}</small></span><span class="rv">${ss.res[i] ? '✓' : '✗'}</span></li>`).join('')}</ol></div>
      <div class="tb-cell tb-go">
        <button class="link" id="done">Back to planning</button>
        <button class="stamp" id="again" ${misses.length ? '' : 'disabled'}>${misses.length ? `Walk the misses <small>${misses.length} stop${misses.length === 1 ? '' : 's'}</small>` : 'No misses'}</button>
      </div>`;
    tb.classList.toggle('open', S.tbOpen);
    $('#done', tb).addEventListener('click', () => clearResults(true));
    $('#again', tb).addEventListener('click', () => { const m = misses; clearResults(false, true); start(m); });
    $('#tbGrab', tb).addEventListener('click', () => { S.tbOpen = !S.tbOpen; tb.classList.toggle('open', S.tbOpen); });
    placeTB();
  }
  function clearResults(animate, keepRoute) {
    S.results = null; S.session = null;
    $$('.stop', $('#stops')).forEach(s => s.remove()); lastPts = [];
    if (!keepRoute) replan({ instant: !animate });
    if (animate) apply(fitView(), true);
    renderTB(); renderSched();
  }

  /* ================= keyboard ================= */
  document.addEventListener('keydown', e => {
    if (e.key === ' ' && !e.target.closest('input, button, [role=button], [role=slider]') && sheet.hidden) spaceDown = true;
    if (!sheet.hidden && S.session) {
      const ss = S.session, st = ss.detail[ss.i] || {}, q = ss.qs[ss.i], inInput = e.target.tagName === 'INPUT';
      if (e.key === 'Escape') { e.preventDefault(); leave(false); return; }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (q.kind === 'predict') {
        if (e.key === ' ' && !st.revealed) { e.preventDefault(); st.reveal(); return; }
        if (st.revealed && st.mark == null && (e.key === '1' || e.key === '2')) { e.preventDefault(); st.selfMark(e.key === '1'); return; }
      }
      if (q.kind === 'pattern' && st.pick == null && /^[a-e]$/i.test(e.key)) { e.preventDefault(); st.pickKey(KEYS.indexOf(e.key.toUpperCase())); return; }
      if (q.kind === 'numeric' && e.key === ' ' && !inInput) { e.preventDefault(); st.revealNext(); return; }
      if (e.key === 'Enter' && !inInput && ss.res[ss.i] !== null && !e.target.closest('button:not(#next)')) { e.preventDefault(); next(); return; }
      return;
    }
    if (e.key === 'Escape') {
      if (S.sched) { openSched(false); $('#schedTab').focus(); return; }
      if (S.focus) { closeLook(true); return; }
      if (!isFit()) { apply(fitView(), true); return; }
    }
  });

  /* ================= boot ================= */
  draw();
  apply(fitView());
  replan({ instant: true });
  renderTB(); renderSched();
  if (phone()) openSched(true);
  entrance(false);
  let rz = 0;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (!S.focus) apply(fitView()); placeTB(); if (phone() && !S.sched) openSched(true); }, 80); });

  // hooks for the screenshot and video scripts
  window.PLAN = {
    S, LV, P, resetHint: () => { hinted = false; touchTaps = 0; },
    level: k => setLevel(k),
    select: ids => setSel(ids, true), clear: () => setSel([...selected()], false),
    wing: id => toggleWing(L().wings.find(w => w.id === id)),
    order: o => setOrder(o), len: i => setLen(i),
    sched: on => openSched(on), look: id => lookInside(L().rooms.find(r => r.id === id)),
    start: () => start(), fit: () => apply(fitView(), true),
  };
})();
