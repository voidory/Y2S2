/* Site plan prototype. Static mock: real content from ../fixture.js, sample progress only. */
(function () {
  'use strict';
  const F = window.FIXTURE;
  const P = F.sampleProgress;
  const W = 1000, H = 800;
  const NS = 'http://www.w3.org/2000/svg';
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const sv = (tag, a = {}) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); return e; };
  const phone = () => window.matchMedia('(max-width: 760px)').matches;
  const famHTML = f => f.replace('sp3', 'sp<sup>3</sup>');
  const row = (k, v, cls = '') => `<div class="tb-row ${cls}"><span>${k}</span><span>${v}</span></div>`;
  const BASIS = { notes: 'lecture notes', key: 'answer key', script: 'handwritten script' };

  /* ---------- progress (sample) ---------- */
  function prog(keys) {
    let n = 0, mw = 0, slip = null;
    keys.forEach(k => { const p = P[k]; if (p) { n += p.n; mw += p.m * p.n; if (p.openSlip) slip = { chunk: k, id: p.openSlip }; } });
    return { n, m: n ? mw / n : 0, slip };
  }

  /* ---------- squarified treemap: rooms inside a wing ---------- */
  function worst(row, s) {
    const sum = row.reduce((a, b) => a + b.a, 0);
    const mx = Math.max(...row.map(r => r.a)), mn = Math.min(...row.map(r => r.a));
    return Math.max(s * s * mx / (sum * sum), sum * sum / (s * s * mn));
  }
  function squarify(items, x, y, w, h) {
    const total = items.reduce((a, b) => a + b.weight, 0);
    let rest = items.map(it => ({ it, a: it.weight * w * h / total }));
    let rx = x, ry = y, rw = w, rh = h;
    while (rest.length) {
      const short = Math.min(rw, rh);
      let row = [rest[0]], best = worst(row, short), i = 1;
      while (i < rest.length) { const r2 = row.concat(rest[i]); const w2 = worst(r2, short); if (w2 <= best) { row = r2; best = w2; i++; } else break; }
      rest = rest.slice(row.length);
      const sum = row.reduce((a, b) => a + b.a, 0);
      if (rw >= rh) { const cw = sum / rh; let cy = ry; row.forEach(r => { const hh = r.a / cw; r.it.rect = [rx, cy, cw, hh]; cy += hh; }); rx += cw; rw -= cw; }
      else { const ch = sum / rw; let cx = rx; row.forEach(r => { const ww = r.a / ch; r.it.rect = [cx, ry, ww, ch]; cx += ww; }); ry += ch; rh -= ch; }
    }
    items.forEach(it => { it.rect = it.rect.map(v => Math.round(v)); });
  }

  /* ---------- the two levels ---------- */
  const STAIR = [370, 640, 190, 110];
  function buildCM2041() {
    const wings = [
      { id: 'T', name: 'Thermodynamics', rect: [30, 60, 530, 500], open: ['right', 'bottom'] },
      { id: 'K', name: 'Kinetics', rect: [600, 60, 370, 690], open: ['left'] },
      { id: 'S', name: 'Surfaces', rect: [30, 600, 300, 170], open: ['top', 'right'] },
    ];
    const rooms = [];
    wings.forEach(w => {
      const rs = F.cm2041.chunks.filter(c => c.id[0] === w.id).map(c => ({
        id: c.id, no: c.id, name: c.name, nameHTML: c.name, marks: c.marks, kind: c.kind, blurb: c.blurb, wing: w,
        weight: c.marks, keys: ['CM2041/' + c.id],
        fixtures: F.cm2041.items.filter(i => i.chunk === 'CM2041/' + c.id).map((i, k) => ({ no: c.id + '.' + (k + 1), type: 'item', item: i })),
      }));
      squarify(rs, ...w.rect);
      w.marks = rs.reduce((a, r) => a + r.marks, 0);
      rooms.push(...rs);
    });
    return {
      key: 'CM2041', no: 2, title: 'Physical chemistry', wings, rooms,
      scale: 'Room area ∝ marks in the audited papers', unit: 'marks',
    };
  }
  function buildCM2031() {
    const W1 = [
      { id: 'A', name: 'σ electrophiles', rect: [30, 60, 370, 300], open: ['bottom'], fams: ['Nu → sp3 C–LG', 'Elimination'] },
      { id: 'B', name: 'π electrophiles', rect: [440, 60, 530, 300], open: ['bottom'], fams: ['Nu → C=O', 'Nu → C=C–C=O', 'Nu → arene'] },
      { id: 'C', name: 'π nucleophiles', rect: [30, 400, 300, 350], open: ['right', 'top'], fams: ['E⁺ → π', 'E⁺ → arene (SEAr)', 'Enolates'] },
      { id: 'D', name: 'Acid–base', rect: [370, 400, 190, 200], open: ['top'], fams: [] },
      { id: 'E', name: 'Annex: redox, radical, organometallic', rect: [600, 400, 370, 230], open: ['top', 'left'], fams: ['Reduction', 'Oxidation', 'Radical', 'Organometallics'] },
    ];
    const chunkById = Object.fromEntries(F.cm2031.chunks.map(c => [c.id, c]));
    const rooms = [];
    W1.forEach(w => {
      let rs = w.fams.map((f, i) => {
        const ents = F.cm2031.entries.filter(e => e.family === f);
        const chunks = [...new Set(ents.map(e => e.chunk.split('/')[1]))];
        return {
          id: w.id + (i + 1), no: w.id + (i + 1), name: f, nameHTML: famHTML(f), wing: w, weight: Math.max(2, ents.length),
          keys: chunks.map(c => 'CM2031/' + c), chunks: chunks.map(c => chunkById[c]),
          fixtures: ents.map((e, k) => ({ no: w.id + (i + 1) + '.' + (k + 1), type: 'entry', entry: e })),
        };
      });
      if (w.id === 'D') {
        const q1 = chunkById.Q1;
        rs = [{ id: 'D1', no: 'D1', name: q1.name, nameHTML: q1.name, wing: w, weight: 1, proposed: true, keys: ['CM2031/Q1'], chunks: [q1], fixtures: [],
          note: 'Proposed room. Chunk Q1 has no lexicon family in this fixture yet.' }];
      }
      squarify(rs, ...w.rect);
      rooms.push(...rs);
    });
    // Store: chunks with no family in the fixture yet, as dashed lockers (not placed in a wing: that is a judgement still to make).
    const placed = new Set(rooms.flatMap(r => r.keys));
    const unfitted = F.cm2031.chunks.filter(c => !placed.has('CM2031/' + c.id));
    const store = { id: 'F', name: 'Store: chunks not yet fitted out', rect: [600, 670, 370, 100], open: ['top'], store: true };
    const cols = Math.ceil(unfitted.length / 2), lw = store.rect[2] / cols, lh = store.rect[3] / 2;
    unfitted.forEach((c, i) => {
      rooms.push({ id: c.id, no: c.id, name: c.name, nameHTML: c.name, wing: store, weight: 1, proposed: true, locker: true,
        keys: ['CM2031/' + c.id], chunks: [c], fixtures: [],
        rect: [Math.round(store.rect[0] + (i % cols) * lw), Math.round(store.rect[1] + Math.floor(i / cols) * lh), Math.round(lw), Math.round(lh)],
        note: 'Locker in the store: this chunk has no lexicon entries in the fixture, so it has no room yet.' });
    });
    W1.push(store);
    return { key: 'CM2031', no: 1, title: 'Organic chemistry', wings: W1, rooms, scale: 'Rooms by pattern of electron flow; room area ∝ lexicon entries', unit: 'entries' };
  }
  const LEVELS = { CM2031: buildCM2031(), CM2041: buildCM2041() };
  Object.values(LEVELS).forEach(L => L.rooms.forEach(r => { r.p = prog(r.keys); r.level = L; }));

  /* ---------- state ---------- */
  const st = { level: 'CM2031', s: 1, tx: 0, ty: 0, room: null, ruleY: null, kpOpen: !phone() };
  try { const v = localStorage.getItem('siteplan.level'); if (LEVELS[v]) st.level = v; } catch (e) { /* storage off */ }
  const L = () => LEVELS[st.level];

  const stage = $('#stage'), plan = $('#plan'), lines = $('#lines'), labels = $('#labels');
  const rule = $('#rule'), cuts = $('#cuts'), ticks = $('#ticks');

  /* ---------- drawing ---------- */
  function rectEl(r, cls) { return sv('rect', { x: r[0], y: r[1], width: r[2], height: r[3], class: cls }); }
  function doorFor(room) {
    const [x, y, w, h] = room.rect, wr = room.wing.rect, dw = Math.min(26, w * 0.3, h * 0.3);
    const on = { top: y === wr[1], bottom: y + h === wr[1] + wr[3], left: x === wr[0], right: x + w === wr[0] + wr[2] };
    let side = (room.wing.open || []).find(s => on[s]);
    if (!side) side = y > wr[1] ? 'top' : (x > wr[0] ? 'left' : 'bottom');
    const geo = {
      top: { s: [x + 14, y], a: [1, 0], n: [0, 1] }, bottom: { s: [x + 14, y + h], a: [1, 0], n: [0, -1] },
      left: { s: [x, y + 14], a: [0, 1], n: [1, 0] }, right: { s: [x + w, y + 14], a: [0, 1], n: [-1, 0] },
    }[side];
    return { side, ...geo, dw };
  }
  function drawDoor(g, d) {
    const [sx, sy] = d.s, [ax, ay] = d.a, [nx, ny] = d.n, dw = d.dw;
    const p1 = [sx + ax * dw, sy + ay * dw], leaf = [sx + nx * dw, sy + ny * dw];
    const cx = sx - ax * 2 - nx * 4, cy = sy - ay * 2 - ny * 4;
    g.appendChild(sv('rect', { x: Math.min(cx, cx + ax * (dw + 4) + nx * 8), y: Math.min(cy, cy + ay * (dw + 4) + ny * 8), width: Math.abs(ax * (dw + 4) + nx * 8) || 8, height: Math.abs(ay * (dw + 4) + ny * 8) || 8, class: 'gap' }));
    const sweep = (ax * ny - ay * nx) > 0 ? 1 : 0;
    g.appendChild(sv('path', { d: `M${sx},${sy} L${leaf[0]},${leaf[1]} M${p1[0]},${p1[1]} A${dw},${dw} 0 0 ${sweep} ${leaf[0]},${leaf[1]}`, class: 'door' }));
  }
  function hatch(g, room) {
    const n = room.p.n; if (!n) return;
    const [x, y, w, h] = room.rect, id = 'clip-' + room.level.key + '-' + room.id;
    const cp = sv('clipPath', { id }); cp.appendChild(rectEl(room.rect)); g.appendChild(cp);
    const hg = sv('g', { 'clip-path': `url(#${id})`, class: 'hatch' });
    hg.style.setProperty('--hw', (0.8 + 1.6 * room.p.m).toFixed(2));
    for (let i = 0; i < n; i++) {
      const u = -h + (w + h) * (i + 1) / (n + 1);
      hg.appendChild(sv('line', { x1: x + u, y1: y + h, x2: x + u + h, y2: y }));
    }
    g.appendChild(hg);
  }
  function cloud(g, r) {
    const [x, y, w, h] = [r[0] + 8, r[1] + 8, r[2] - 16, r[3] - 16], step = 22;
    let d = `M${x},${y}`;
    const seg = (x0, y0, x1, y1) => { const len = Math.hypot(x1 - x0, y1 - y0), k = Math.max(1, Math.round(len / step)); for (let i = 1; i <= k; i++) { const px = x0 + (x1 - x0) * i / k, py = y0 + (y1 - y0) * i / k; d += ` A${len / k / 2},${len / k / 2} 0 0 1 ${px},${py}`; } };
    seg(x, y, x + w, y); seg(x + w, y, x + w, y + h); seg(x + w, y + h, x, y + h); seg(x, y + h, x, y);
    g.appendChild(sv('path', { d, class: 'cloud' }));
    const tx = x + w - 10, ty = y + 6;
    g.appendChild(sv('path', { d: `M${tx},${ty} l14,24 l-28,0 z`, class: 'revtri' }));
    const t = sv('text', { x: tx, y: ty + 20, class: 'revno', 'text-anchor': 'middle' }); t.textContent = '1'; g.appendChild(t);
  }
  function drawStair(g) {
    const [x, y, w, h] = STAIR;
    g.appendChild(rectEl(STAIR, 'wall-o'));
    g.appendChild(sv('rect', { x: x + 5, y: y + 5, width: w - 10, height: h - 10, class: 'wall-i' }));
    const tg = sv('g', { class: 'treads' });
    for (let i = 1; i < 12; i++) { const tx = x + 16 + i * (w - 32) / 12; tg.appendChild(sv('line', { x1: tx, y1: y + 22, x2: tx, y2: y + h - 22 })); }
    tg.appendChild(sv('line', { x1: x + 16, y1: y + h / 2, x2: x + w - 26, y2: y + h / 2, class: 'run' }));
    tg.appendChild(sv('path', { d: `M${x + w - 34},${y + h / 2 - 7} L${x + w - 22},${y + h / 2} L${x + w - 34},${y + h / 2 + 7}`, class: 'run' }));
    g.appendChild(tg);
  }

  function draw() {
    const Lv = L();
    lines.innerHTML = ''; labels.innerHTML = '';
    document.body.dataset.level = Lv.key;
    const defs = sv('defs'); lines.appendChild(defs);
    const gRooms = sv('g'), gHatch = sv('g'), gWalls = sv('g'), gDoors = sv('g'), gMarks = sv('g');
    lines.append(gHatch, gRooms, gWalls, gDoors, gMarks);

    Lv.rooms.forEach(r => {
      hatch(gHatch, r);
      const cls = 'room' + (r.p.n ? ' used' : '') + (r.proposed ? ' proposed' : '');
      const re = rectEl(r.rect, cls); re.dataset.id = r.id; gRooms.appendChild(re);
      if (!r.locker) drawDoor(gDoors, doorFor(r));
      if (r.p.slip) cloud(gMarks, r.rect);
    });
    Lv.wings.forEach(w => {
      if (w.id === 'D' || w.store) { gWalls.appendChild(rectEl(w.rect, 'wall-o dashed')); return; }
      gWalls.appendChild(rectEl(w.rect, 'wall-o'));
      const [x, y, ww, hh] = w.rect;
      gWalls.appendChild(sv('rect', { x: x + 5, y: y + 5, width: ww - 10, height: hh - 10, class: 'wall-i' }));
    });
    drawStair(gWalls);
    // doors must cut the double walls: re-append doors above walls
    lines.appendChild(gDoors); lines.appendChild(gMarks);

    // HTML labels
    Lv.wings.forEach(w => {
      const t = el('div', 'wingname', `<span>${w.id === 'F' ? '' : w.id + ' '}</span>${w.name}${w.marks ? ` <em>${w.marks} marks</em>` : ''}`);
      Object.assign(t.style, { left: w.rect[0] + 'px', top: (w.rect[1] - 6) + 'px', width: w.rect[2] + 'px' });
      labels.appendChild(t);
    });
    const stl = el('button', 'stairlabel', `Stair to Level ${Lv.no === 1 ? 2 : 1} <span>${Lv.no === 1 ? 'CM2041' : 'CM2031'}</span>`);
    Object.assign(stl.style, { left: STAIR[0] + 'px', top: STAIR[1] + 'px', width: STAIR[2] + 'px', height: STAIR[3] + 'px' });
    stl.addEventListener('click', e => { e.stopPropagation(); setLevel(Lv.no === 1 ? 'CM2041' : 'CM2031'); });
    labels.appendChild(stl);

    Lv.rooms.forEach(r => {
      const d = el('div', 'rm' + (r.p.n ? ' used' : '') + (r.proposed ? ' proposed' : '') + (r.locker ? ' locker' : ''));
      d.dataset.id = r.id;
      Object.assign(d.style, { left: r.rect[0] + 'px', top: r.rect[1] + 'px', width: r.rect[2] + 'px', height: r.rect[3] + 'px' });
      const meta = r.marks != null ? `${r.marks} marks` : r.locker ? `${r.chunks[0].marks} marks` : r.proposed ? `${r.chunks[0].marks} marks · proposed` : `${r.fixtures.length} entries`;
      const lab = el('div', 'rl', `<b>${r.no}</b><span class="nm">${r.nameHTML}</span><span class="mt">${meta}${r.p.n ? ` · ${r.p.n} attempts` : ''}</span>${r.p.slip ? '<span class="mt slip">△1 open slip</span>' : ''}`);
      d.appendChild(lab);
      if (r.fixtures.length) {
        const fx = el('div', 'fx');
        r.fixtures.forEach(f => {
          const b = el('button', 'fix');
          if (f.type === 'entry') b.innerHTML = `<span class="tag">${f.no}</span><span class="fn">${f.entry.name}</span><span class="fm">${f.entry.p.join('')}</span>`;
          else b.innerHTML = `<span class="tag">${f.no}</span><span class="fn">${f.item.marks}-mark item</span><span class="fp">${f.item.prompt}</span>`;
          b.addEventListener('click', e => { e.stopPropagation(); openSheet(r, f); });
          fx.appendChild(b);
        });
        d.appendChild(fx);
      }
      d.addEventListener('click', () => { if (!dragMoved) zoomTo(r); });
      labels.appendChild(d);
    });
    drawKeyPlan();
    renderChrome();
  }

  /* ---------- key plan ---------- */
  const kp = $('#kpSvg');
  function drawKeyPlan() {
    kp.innerHTML = '';
    L().wings.forEach(w => kp.appendChild(rectEl(w.rect, 'kp-wing' + (w.id === 'D' || w.store ? ' dashed' : ''))));
    L().rooms.forEach(r => kp.appendChild(rectEl(r.rect, 'kp-room' + (r.p.n ? ' used' : ''))));
    kp.appendChild(rectEl(STAIR, 'kp-wing'));
    kp.appendChild(sv('rect', { id: 'kpView', class: 'kp-view' }));
    kp.appendChild(sv('circle', { id: 'kpHere', r: 18, class: 'kp-here' }));
  }
  function updateKeyPlan() {
    const v = $('#kpView'), here = $('#kpHere'); if (!v) return;
    const sw = stage.clientWidth, sh = stage.clientHeight;
    const x = Math.max(0, -st.tx / st.s), y = Math.max(0, -st.ty / st.s);
    const x2 = Math.min(W, (sw - st.tx) / st.s), y2 = Math.min(H, (sh - st.ty) / st.s);
    v.setAttribute('x', x); v.setAttribute('y', y); v.setAttribute('width', Math.max(0, x2 - x)); v.setAttribute('height', Math.max(0, y2 - y));
    const r = st.room;
    here.style.display = r ? '' : 'none';
    if (r) { here.setAttribute('cx', r.rect[0] + r.rect[2] / 2); here.setAttribute('cy', r.rect[1] + r.rect[3] / 2); }
    kp.querySelectorAll('.kp-room').forEach((e, i) => e.classList.toggle('here', !!r && L().rooms[i] === r));
  }
  kp.addEventListener('click', e => {
    const pt = kp.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    const p = pt.matrixTransform(kp.getScreenCTM().inverse());
    const r = L().rooms.find(r => p.x >= r.rect[0] && p.x <= r.rect[0] + r.rect[2] && p.y >= r.rect[1] && p.y <= r.rect[1] + r.rect[3]);
    if (r) zoomTo(r); else fit(true);
  });
  $('#kpToggle').addEventListener('click', () => { st.kpOpen = !st.kpOpen; applyKp(); });
  function applyKp() { $('#keyplan').classList.toggle('closed', !st.kpOpen); $('#kpToggle').setAttribute('aria-expanded', st.kpOpen); }

  /* ---------- view transform ---------- */
  function apply(anim) {
    plan.classList.toggle('anim', !!anim);
    plan.style.transform = `translate(${st.tx}px,${st.ty}px) scale(${st.s})`;
    plan.style.setProperty('--k', 1 / st.s);
    labels.querySelectorAll('.rm').forEach(d => {
      const r = L().rooms.find(x => x.id === d.dataset.id); const sw = r.rect[2] * st.s, sh = r.rect[3] * st.s;
      d.classList.toggle('tiny', sw < 64 || sh < 44);
      d.classList.toggle('roomy', sw > 300 && sh > 220);
      d.classList.toggle('small', sw < 112);
    });
    labels.querySelectorAll('.wingname').forEach(d => d.classList.toggle('tiny', st.s < 0.5));
    stage.classList.toggle('zoomed', !!st.room || st.s > fitScale() * 1.05);
    updateKeyPlan();
    if (anim) setTimeout(() => { updateRule(); }, 520); else updateRule();
  }
  // the part of the stage the plan may use: on a wide screen the right column belongs to the title block
  function region() {
    const sw = stage.clientWidth, sh = stage.clientHeight;
    if (phone()) return { x: 4, y: 4, w: sw - 8, h: sh - 8 };
    if (sw > 1100) return { x: 16, y: 64, w: sw - 16 - 380, h: sh - 64 - 12 };
    return { x: 16, y: 120, w: sw - 32, h: sh - 136 };
  }
  function fitScale() { const g = region(); return Math.min(g.w / W, g.h / H); }
  function fit(anim) {
    const g = region(); st.s = fitScale();
    st.tx = g.x + (g.w - W * st.s) / 2; st.ty = g.y + (g.h - H * st.s) / 2;
    const wasRoom = st.room;
    st.room = null; apply(anim); renderDock();
    if (wasRoom && st.ruleSaved != null) { setRule(st.ruleSaved); st.ruleSaved = null; }
    labels.querySelectorAll('.rm').forEach(d => d.classList.remove('current'));
  }
  function zoomTo(r) {
    const g = region(), sh = stage.clientHeight;
    const gh = phone() ? g.h - RULE_H : g.h - 70; // keep the parked rule and its captions off the room
    const s = Math.min(g.w / r.rect[2], gh / r.rect[3]) * 0.84;
    st.s = Math.max(fitScale(), Math.min(s, 4));
    st.tx = g.x + g.w / 2 - (r.rect[0] + r.rect[2] / 2) * st.s;
    st.ty = g.y + gh / 2 - (r.rect[1] + r.rect[3] / 2) * st.s;
    if (!st.room) st.ruleSaved = st.ruleY;
    st.room = r; apply(true); renderDock();
    setRule(sh - RULE_H - 4);
    labels.querySelectorAll('.rm').forEach(d => d.classList.toggle('current', d.dataset.id === r.id));
  }
  $('#fitBtn').addEventListener('click', () => fit(true));

  // pan by drag, zoom by wheel / pinch
  let dragMoved = false;
  const ptrs = new Map(); let pinch0 = null, panStart = null;
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('.rule, .keyplan, .cuts button, .fix, .stairlabel')) return;
    ptrs.set(e.pointerId, [e.clientX, e.clientY]); dragMoved = false;
    panStart = { x: e.clientX, y: e.clientY, tx: st.tx, ty: st.ty };
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: st.s, tx: st.tx, ty: st.ty, cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2 }; }
  });
  window.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    const box = stage.getBoundingClientRect();
    if (ptrs.size === 2 && pinch0) {
      const [a, b] = [...ptrs.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const ns = Math.max(fitScale() * 0.8, Math.min(5, pinch0.s * d / pinch0.d));
      const cx = pinch0.cx - box.left, cy = pinch0.cy - box.top;
      st.tx = cx - (cx - pinch0.tx) * ns / pinch0.s; st.ty = cy - (cy - pinch0.ty) * ns / pinch0.s; st.s = ns; dragMoved = true; apply(false); return;
    }
    const dx = e.clientX - panStart.x, dy = e.clientY - panStart.y;
    if (Math.abs(dx) + Math.abs(dy) > 5) dragMoved = true;
    if (dragMoved) { st.tx = panStart.tx + dx; st.ty = panStart.ty + dy; apply(false); stage.classList.add('panning'); }
  });
  const endPtr = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = null; stage.classList.remove('panning'); setTimeout(() => { if (!ptrs.size) dragMoved = false; }, 0); };
  window.addEventListener('pointerup', endPtr); window.addEventListener('pointercancel', endPtr);
  stage.addEventListener('wheel', e => {
    if (e.target.closest('.keyplan')) return;
    e.preventDefault();
    const box = stage.getBoundingClientRect(), cx = e.clientX - box.left, cy = e.clientY - box.top;
    const ns = Math.max(fitScale() * 0.8, Math.min(5, st.s * Math.exp(-e.deltaY * 0.0015)));
    st.tx = cx - (cx - st.tx) * ns / st.s; st.ty = cy - (cy - st.ty) * ns / st.s; st.s = ns; apply(false);
  }, { passive: false });

  /* ---------- the slide rule: a section line you drag across the plan ---------- */
  const RULE_H = 30;
  function ruleLimits() { return [phone() ? 4 : 60, stage.clientHeight - RULE_H - 4]; }
  function setRule(y) { const [a, b] = ruleLimits(); st.ruleY = Math.max(a, Math.min(b, y)); rule.style.top = st.ruleY + 'px'; updateRule(); }
  function updateRule() {
    if (st.ruleY == null) return;
    const sw = stage.clientWidth;
    // ticks: plan coordinates, step chosen so ticks stay >= 7px apart
    const steps = [5, 10, 20, 50, 100, 200]; const step = steps.find(s => s * st.s >= 7) || 200;
    ticks.setAttribute('viewBox', `0 0 ${sw} ${RULE_H}`); ticks.setAttribute('width', sw); ticks.setAttribute('height', RULE_H);
    let t = '';
    const x0 = Math.ceil((-st.tx / st.s) / step) * step;
    for (let u = x0; u * st.s + st.tx < sw; u += step) {
      const x = (u * st.s + st.tx).toFixed(1), major = u % (step * 5) === 0;
      t += `<line x1="${x}" y1="0" x2="${x}" y2="${major ? 9 : 5}"/>`;
      if (major) t += `<text x="${+x + 3}" y="${RULE_H - 4}">${u}</text>`;
    }
    ticks.innerHTML = t;
    const py = (st.ruleY + RULE_H / 2 - st.ty) / st.s;
    rule.setAttribute('aria-valuenow', Math.round(py));
    const cut = L().rooms.filter(r => py >= r.rect[1] && py <= r.rect[1] + r.rect[3]).sort((a, b) => a.rect[0] - b.rect[0]);
    const inPlan = py >= 0 && py <= H;
    const marks = cut.reduce((a, r) => a + (r.marks || 0), 0);
    $('#ruleLabel').innerHTML = !inPlan ? 'Section A–A · off the plan' :
      `Section A–A · y ${Math.round(py)} · cuts ${cut.length} room${cut.length === 1 ? '' : 's'}${marks ? ` · ${marks} marks` : ''}`;
    labels.querySelectorAll('.rm').forEach(d => d.classList.toggle('cut', cut.some(r => r.id === d.dataset.id)));
    lines.querySelectorAll('rect.room').forEach(e => e.classList.toggle('cut', cut.some(r => r.id === e.dataset.id)));
    // caption strip
    cuts.innerHTML = '';
    cuts.style.top = (st.ruleY + RULE_H) + 'px';
    const below = st.ruleY + RULE_H + 64 < stage.clientHeight;
    cuts.classList.toggle('above', !below);
    if (!below) cuts.style.top = (st.ruleY - 58) + 'px';
    cut.forEach(r => {
      const x = Math.max(0, r.rect[0] * st.s + st.tx), x2 = Math.min(sw, (r.rect[0] + r.rect[2]) * st.s + st.tx);
      if (x2 - x < 4) return;
      const b = el('button', 'cap' + (r.p.n ? ' used' : ''), `<i></i><span class="t"><b>${r.no}</b> ${r.nameHTML}</span><small>${capMeta(r)}</small>`);
      Object.assign(b.style, { left: x + 'px', width: (x2 - x) + 'px' });
      b.title = r.name;
      b.addEventListener('click', () => zoomTo(r));
      cuts.appendChild(b);
    });
    if (phone() && !st.room) renderDock();
  }
  function capMeta(r) {
    const m = r.marks != null ? r.marks + ' marks' : r.chunks ? r.chunks.map(c => c.id).join(', ') : '';
    return `${m} · ${r.p.n ? r.p.n + ' attempts' : 'untouched'}`;
  }
  let ruleDrag = null;
  rule.addEventListener('pointerdown', e => { ruleDrag = { y: e.clientY, top: st.ruleY }; rule.setPointerCapture(e.pointerId); rule.classList.add('dragging'); e.preventDefault(); });
  rule.addEventListener('pointermove', e => { if (ruleDrag) setRule(ruleDrag.top + e.clientY - ruleDrag.y); });
  const endRule = () => { ruleDrag = null; rule.classList.remove('dragging'); };
  rule.addEventListener('pointerup', endRule); rule.addEventListener('pointercancel', endRule);
  rule.addEventListener('keydown', e => {
    const d = { ArrowUp: -8, ArrowDown: 8, PageUp: -60, PageDown: 60 }[e.key];
    if (d) { setRule(st.ruleY + d * (e.shiftKey ? 4 : 1)); e.preventDefault(); }
  });

  /* ---------- chrome: header, levels, title block, dock ---------- */
  function renderChrome() {
    const Lv = L();
    $('#dwgTitle').innerHTML = `Level ${Lv.no} plan · ${Lv.key} ${Lv.title}`;
    const lv = $('#levels'); lv.innerHTML = '';
    ['CM2041', 'CM2031'].forEach(k => {
      const o = LEVELS[k];
      const b = el('button', 'lvl' + (k === st.level ? ' on' : ''), `<svg viewBox="15 45 970 740" aria-hidden="true">${o.wings.map(w => `<rect x="${w.rect[0]}" y="${w.rect[1]}" width="${w.rect[2]}" height="${w.rect[3]}"/>`).join('')}</svg><span><b>Level ${o.no}</b> ${k}</span>`);
      b.setAttribute('aria-pressed', k === st.level);
      b.addEventListener('click', () => setLevel(k));
      lv.appendChild(b);
    });
    const tb = $('#tblock');
    tb.innerHTML = `
      ${row('Drawing', `<b>Level ${Lv.no} plan · ${Lv.key}</b>`, 'tb-title')}
      ${row('Scale', Lv.scale)}
      ${legendHTML(Lv)}
      ${row('Note', 'Hatching shows sample progress (made up), not yours.', 'tb-sample')}
      ${row('Use', 'Drag the blue rule to cut a section; click a room to enter it.', 'tb-help')}`;
  }
  function legendHTML(Lv) {
    return `<div class="tb-legend">
        <div><svg viewBox="0 0 40 20"><rect x="2" y="2" width="36" height="16" class="lg-faint"/></svg>Untouched room: outline only</div>
        <div><svg viewBox="0 0 40 20"><rect x="2" y="2" width="36" height="16" class="lg-ink"/><line x1="6" y1="18" x2="22" y2="2"/><line x1="18" y1="18" x2="34" y2="2"/></svg>One diagonal per attempt; heavier when scores are higher</div>
        <div><svg viewBox="0 0 40 20"><rect x="2" y="2" width="36" height="16" class="lg-dash"/></svg>Proposed: chunk with no lexicon family yet</div>
        ${Lv.key === 'CM2041' ? '<div><svg viewBox="0 0 40 20"><path d="M4,10 a5,5 0 0 1 8,-5 a5,5 0 0 1 9,0 a5,5 0 0 1 9,0 a5,5 0 0 1 6,8 a5,5 0 0 1 -6,6 a5,5 0 0 1 -9,0 a5,5 0 0 1 -9,0 a5,5 0 0 1 -8,-9z" class="lg-cloud"/></svg>Revision cloud: an open slip</div>' : ''}
      </div>`;
  }
  function setLevel(k) {
    if (k === st.level) return;
    st.level = k; try { localStorage.setItem('siteplan.level', k); } catch (e) { /* storage off */ }
    plan.classList.add('swap');
    setTimeout(() => { draw(); fit(false); plan.classList.remove('swap'); }, 160);
  }

  function renderDock() {
    const dock = $('#dock'); const r = st.room;
    dock.classList.toggle('open', !!r || phone());
    if (!r) {
      if (!phone()) { dock.innerHTML = ''; return; }
      const py = (st.ruleY + RULE_H / 2 - st.ty) / st.s;
      const cut = L().rooms.filter(x => py >= x.rect[1] && py <= x.rect[1] + x.rect[3]).sort((a, b) => a.rect[0] - b.rect[0]);
      dock.innerHTML = `<h2 class="dk-h">Section A–A cuts ${cut.length} room${cut.length === 1 ? '' : 's'}</h2>
        <ol class="dk-cuts">${cut.map(x => `<li><button data-id="${x.id}"><b>${x.no}</b><span>${x.nameHTML}</span><small>${capMeta(x)}</small></button></li>`).join('') || '<li class="none">Drag the blue rule over the plan.</li>'}</ol>
        <p class="dk-note">Drag the blue rule to cut through the plan; tap a room to enter it.</p>
        ${row('Scale', L().scale)}
        ${legendHTML(L())}
        ${row('Note', 'Hatching shows sample progress (made up), not yours.')}`;
      dock.querySelectorAll('button[data-id]').forEach(b => b.addEventListener('click', () => zoomTo(L().rooms.find(x => x.id === b.dataset.id))));
      return;
    }
    const chunkLine = r.marks != null
      ? row('Marks', `${r.marks} in the audited papers · ${r.kind}`)
      : row('Chunks', r.chunks.map(c => `${c.id} ${c.name} (${c.marks} marks)`).join('; '));
    dock.innerHTML = `
      <div class="dk-head"><span class="dk-no">${r.no}</span><div><div class="dk-wing">${r.wing.store ? 'Store' : 'Wing ' + r.wing.id + ' · ' + r.wing.name}</div><h2>${r.nameHTML}</h2></div>
        <button class="dk-close" aria-label="Back to the whole level">Whole level</button></div>
      ${chunkLine}
      ${row('Attempts', r.p.n ? `${r.p.n}, mean score ${(r.p.m * 100).toFixed(0)}% (sample)` : 'None yet')}
      ${r.p.slip ? row('△1', `Open slip: ${slipLabel(r.p.slip.id)}`, 'slipnote') : ''}
      ${r.blurb ? `<p class="dk-blurb">${r.blurb}</p>` : ''}
      ${r.note ? `<p class="dk-blurb">${r.note}</p>` : ''}
      ${r.chunks && !r.proposed ? `<p class="dk-blurb">${r.chunks.map(c => c.blurb).join(' ')}</p>` : ''}
      <h3 class="dk-fx">${r.fixtures.length ? 'Fixtures' : 'No fixtures in this fixture file'}</h3>
      <ol class="dk-list">${r.fixtures.map((f, i) => `<li><button data-i="${i}"><b>${f.no}</b> ${f.type === 'entry' ? f.entry.name + `<small>${f.entry.above}</small>` : `${f.item.marks}-mark item <small>${f.item.unit}</small>`}</button></li>`).join('')}</ol>`;
    dock.querySelector('.dk-close').addEventListener('click', () => fit(true));
    dock.querySelectorAll('button[data-i]').forEach(b => b.addEventListener('click', () => openSheet(r, r.fixtures[+b.dataset.i])));
  }
  function slipLabel(id) {
    for (const it of F.cm2041.items) { const s = it.slips.find(s => s.id === id); if (s) return s.label; }
    return id;
  }

  /* ---------- room sheets ---------- */
  const sheet = $('#sheet');
  function keyPlanSVG(r) {
    const Lv = r.level;
    return `<svg class="tb-kp" viewBox="15 45 970 740" aria-label="Key plan: room ${r.no} on level ${Lv.no}">${Lv.wings.map(w => `<rect class="kp-wing${w.id === 'D' || w.store ? ' dashed' : ''}" x="${w.rect[0]}" y="${w.rect[1]}" width="${w.rect[2]}" height="${w.rect[3]}"/>`).join('')}${Lv.rooms.map(x => `<rect class="kp-room${x === r ? ' here' : ''}" x="${x.rect[0]}" y="${x.rect[1]}" width="${x.rect[2]}" height="${x.rect[3]}"/>`).join('')}<circle class="kp-here" r="22" cx="${r.rect[0] + r.rect[2] / 2}" cy="${r.rect[1] + r.rect[3] / 2}"/></svg>`;
  }
  function titleBlock(r, f, extra) {
    return `<aside class="sh-tb">
      ${keyPlanSVG(r)}
      ${row('Level', `${r.level.no} · ${r.level.key}`)}
      ${row('Wing', `${r.wing.id} · ${r.wing.name}`)}
      ${row('Room', `${r.no} · ${r.nameHTML}`)}
      ${extra}
      ${row('Fixture', `<b>${f.no}</b>`, 'tb-big')}
    </aside>`;
  }
  function openSheet(r, f) {
    sheet.hidden = false; document.body.classList.add('sheet-open');
    sheet.innerHTML = '';
    const top = el('div', 'sh-top', `<span class="sh-crumb">Room ${r.no} · ${r.nameHTML} · <b>${f.no}</b></span><button class="sh-back">Back to plan</button>`);
    sheet.appendChild(top);
    const body = el('div', 'sh-body');
    sheet.appendChild(body);
    if (f.type === 'item') practiceSheet(body, r, f); else lexiconSheet(body, r, f);
    glueDom(body);
    top.querySelector('.sh-back').addEventListener('click', closeSheet);
    sheet.scrollTop = 0;
    const first = sheet.querySelector('input'); if (first && !phone()) first.focus({ preventScroll: true });
  }
  function closeSheet() { sheet.hidden = true; document.body.classList.remove('sheet-open'); }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!sheet.hidden) closeSheet(); else if (st.room) fit(true); } });

  // keep punctuation on the same line as adjacent maths: wrap "(" + KaTeX + "." in a nowrap span
  const glue = h => h;
  function glueDom(root) {
    root.querySelectorAll('.katex').forEach(k => {
      if (k.closest('.katex-display') || k.parentElement.classList.contains('nw')) return;
      const nx = k.nextSibling, pv = k.previousSibling;
      const tail = nx && nx.nodeType === 3 && /^[.,;:)]/.test(nx.data);
      const head = pv && pv.nodeType === 3 && /\($/.test(pv.data);
      if (!tail && !head) return;
      const w = document.createElement('span'); w.className = 'nw';
      k.replaceWith(w);
      if (head) { pv.data = pv.data.slice(0, -1); w.append('('); }
      w.append(k);
      if (tail) { w.append(nx.data[0]); nx.data = nx.data.slice(1); }
    });
  }
  const num = s => { const t = String(s).replace(/<[^>]+>/g, '').replace(/[−–]/g, '-').replace(/[\s,]/g, ''); return t === '' ? NaN : Number(t); };
  const same = (a, b) => Math.abs(a - b) <= Math.abs(b) * 0.005 + 1e-9;

  function practiceSheet(body, r, f) {
    const it = f.item;
    const main = el('div', 'sh-main');
    main.innerHTML = `
      <p class="sh-kicker">Practice · guided stage</p>
      <div class="prompt">${glue(it.prompt)}</div>
      <section class="detail">
        <h3><span class="dcirc">1</span>Guided step</h3>
        ${it.steps.map((s, i) => `<div class="ans-row step"><label for="st${i}">${glue(s.label)} =</label><input id="st${i}" inputmode="decimal" autocomplete="off" data-v="${s.value}"><span class="unit">${s.unit}</span><button class="quiet chk-step" data-i="${i}">Check step</button></div><p class="fb step-fb" id="stfb${i}"></p>`).join('')}
        <button class="quiet" id="hintBtn">Show the formula</button>
        <div class="hint" id="hint" hidden>${glue(it.hint)}</div>
      </section>
      <div class="ans-row final"><label for="ans">Answer</label><input id="ans" inputmode="decimal" autocomplete="off" aria-describedby="fb"><span class="unit">${it.unit}</span><button class="act" id="chk">Check</button></div>
      <p class="sf-note">${it.sf} significant figures</p>
      <div id="fb" class="fbwrap" aria-live="polite"></div>
      <section class="detail worked">
        <button class="quiet" id="wkBtn" aria-expanded="false"><span class="dcirc">2</span>Show the worked example</button>
        <div class="wk" id="wk" hidden>${it.worked}</div>
      </section>`;
    body.appendChild(main);
    body.insertAdjacentHTML('beforeend', titleBlock(r, f, `
      ${row('Chunk', `${r.no} · ${r.marks} marks in audit`)}
      ${row('Item', `${it.marks} marks · Claude-written variant`)}
      ${row('Stage', 'worked → <b>guided</b> → independent → timed')}`));
    const fb = $('#fb', main);
    const check = () => {
      const v = num($('#ans', main).value);
      if (Number.isNaN(v)) { fb.innerHTML = '<p class="fb">Type a number first.</p>'; return; }
      if (same(v, num(it.answer))) { fb.innerHTML = `<div class="verdict right"><b>Right.</b> ${it.answer} ${it.unit}.</div>`; return; }
      const s = it.slips.find(s => same(v, num(s.number)));
      if (s) {
        fb.innerHTML = `<div class="diag"><p class="dg-h">Your number fits a slip: <b>${glue(s.label)}</b></p><p class="dg-fix">${glue(s.fix)}</p><p class="dg-meta">Error class if it is this one: ${s.err}</p><button class="quiet" id="notThis">Not this one</button></div>`;
        glueDom(fb);
        $('#notThis', fb).addEventListener('click', () => { fb.innerHTML = '<div class="diag"><p class="dg-h">Noted: not that slip. No other slip I know gives this number, so it goes on the list of unexplained answers.</p></div>'; });
      } else fb.innerHTML = '<div class="diag"><p class="dg-h">No slip I know gives this number.</p><p class="dg-fix">Try the guided step, or open the worked example.</p></div>';
    };
    $('#chk', main).addEventListener('click', check);
    $('#ans', main).addEventListener('keydown', e => { if (e.key === 'Enter') check(); });
    main.querySelectorAll('.chk-step').forEach(b => b.addEventListener('click', () => {
      const i = +b.dataset.i, inp = $('#st' + i, main), out = $('#stfb' + i, main), v = num(inp.value);
      out.innerHTML = Number.isNaN(v) ? 'Type a number first.' : same(v, num(inp.dataset.v)) ? `Right: ${it.steps[i].value} ${it.steps[i].unit}.` : `Not ${inp.value}. The step value is checked to 0.5%.`;
    }));
    $('#hintBtn', main).addEventListener('click', e => { $('#hint', main).hidden = false; e.target.hidden = true; });
    $('#wkBtn', main).addEventListener('click', e => { const w = $('#wk', main); w.hidden = !w.hidden; e.currentTarget.setAttribute('aria-expanded', !w.hidden); e.currentTarget.lastChild.textContent = w.hidden ? 'Show the worked example' : 'Hide the worked example'; });
  }

  function lexiconSheet(body, r, f) {
    const e = f.entry;
    const main = el('div', 'sh-main');
    const ch = r.chunks.find(c => 'CM2031/' + c.id === e.chunk) || {};
    main.innerHTML = `
      <p class="sh-kicker">Lexicon entry · ${famHTML(e.family)}</p>
      <h1 class="lx-name">${e.name}</h1>
      <figure class="rxn" aria-label="Reaction: reactants, reagent ${e.above.replace(/<[^>]+>/g, '')}, products">
        <div class="mols">${e.r.join('<span class="plus">+</span>')}</div>
        <div class="arrow"><span class="above">${e.above}</span><svg viewBox="0 0 120 12" preserveAspectRatio="none"><line x1="0" y1="6" x2="114" y2="6"/><path d="M106,1 L118,6 L106,11"/></svg></div>
        <div class="mols">${e.p.join('<span class="plus">+</span>')}</div>
      </figure>
      <p class="lx-reagent"><span>Reagent</span>${e.reagent}</p>
      <p class="lx-change"><span>Change</span>${e.change}</p>
      <p class="lx-rule">${e.rule}</p>
      ${(e.differs || []).map(d => `
        <section class="differs">
          <p class="df-h"><span class="ne" aria-label="Course differs from textbook">≠</span> Course ≠ textbook <small>evidence: ${BASIS[d.basis] || d.basis}, ${d.source}</small></p>
          <dl><dt>Course</dt><dd>${d.course}</dd><dt>Textbook</dt><dd>${d.textbook}</dd><dt>Write</dt><dd>${d.use}</dd></dl>
        </section>`).join('')}
      <p class="lx-seen"><span>Seen in</span>${e.seen.length ? e.seen.join('; ') : 'not yet in an audited paper'}</p>`;
    body.appendChild(main);
    body.insertAdjacentHTML('beforeend', titleBlock(r, f, row('Chunk', `${ch.id || ''} · ${ch.name || ''} · ${ch.marks != null ? ch.marks + ' marks in audit' : ''}`)));
  }

  /* ---------- boot ---------- */
  draw();
  applyKp();
  fit(false);
  setRule(Math.round(st.ty + 205 * st.s - RULE_H / 2));
  window.addEventListener('resize', () => { fit(false); setRule(st.ruleY); });

  // hooks for the screenshot script
  window.SP = {
    level: k => { if (k !== st.level) { st.level = k; draw(); fit(false); setRule(st.ruleY); } },
    zoom: id => zoomTo(L().rooms.find(r => r.id === id)),
    rule: y => setRule(y),
    open: (id, i = 0) => { const r = L().rooms.find(r => r.id === id); openSheet(r, r.fixtures[i]); },
    openEntry: eid => { for (const r of L().rooms) { const f = r.fixtures.find(f => f.entry && f.entry.id === eid); if (f) return openSheet(r, f); } },
  };
})();
