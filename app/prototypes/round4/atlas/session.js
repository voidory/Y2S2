/* Atlas, part 2: the ticket, sessions, the six drill kinds, results, events. Uses the parts proto.js exposes. */
(function () {
  'use strict';
  const X = window.__atlasParts;
  const { A, R, RX, LX, ITEM, MOL, CHUNK, FG, CAT, RC, MOT, V, VORDER, P, S, ORD, CAPS, KIND, SVG, GL,
    $, $$, esc, bd, strip, clamp, wait, store, hash, rng, say, chem, reduced, phone, EASE, EASE_IO, hasEx, order, code, prov,
    makeGlyphs, renderMap, setView, refreshSel, toggleGlyph, toggleGroup, readGlyph, readGroup, readIdle, whereText, miniMap, queueHTML, glyphLabel } = X;

  /* ------------------------------------------------------------------ the class graph (functional-group view's drawn edges) */
  const EDGES = RX.filter((r) => hasEx(r) && r.from[0] !== r.to[0]).map((r) => ({ a: r.from[0], b: r.to[0], r: r.id, rg: reagentText(r) }));
  const OUT = {}; EDGES.forEach((e) => (OUT[e.a] ||= []).push(e));
  function reagentText(r) { return r.exReagent ? chem(r.exReagent) : LX[r.id] && LX[r.id].above ? LX[r.id].above : esc(r.name); }
  function dist(a, b, max = 3) { // BFS steps from a to b
    let fr = [a], seen = new Set([a]);
    for (let d = 0; d <= max; d++) { if (fr.includes(b)) return d; const nx = []; fr.forEach((x) => (OUT[x] || []).forEach((e) => { if (!seen.has(e.b)) { seen.add(e.b); nx.push(e.b); } })); fr = nx; }
    return Infinity;
  }
  function paths(a, b, max = 3) { // every simple path a -> b of at most max steps
    const out = [];
    const go = (x, p, seen) => { if (x === b && p.length) { out.push(p); return; } if (p.length >= max) return; (OUT[x] || []).forEach((e) => { if (!seen.has(e.b)) go(e.b, [...p, e], new Set([...seen, e.b])); }); };
    go(a, [], new Set([a]));
    return out;
  }
  function routeFor(rid, used) {
    const e = EDGES.find((x) => x.r === rid); if (!e) return null;
    const pre = [[]]; (EDGES.filter((x) => x.b === e.a)).forEach((x) => pre.push([x])); EDGES.filter((x) => x.b === e.a).forEach((x) => EDGES.filter((y) => y.b === x.a).forEach((y) => pre.push([y, x])));
    const suf = [[]]; (OUT[e.b] || []).forEach((x) => suf.push([x])); (OUT[e.b] || []).forEach((x) => (OUT[x.b] || []).forEach((y) => suf.push([x, y])));
    const cands = [];
    pre.forEach((p) => suf.forEach((s) => {
      const path = [...p, e, ...s]; if (path.length < 2 || path.length > 3) return;
      const st = path[0].a, tg = path[path.length - 1].b, nodes = [st, ...path.map((x) => x.b)];
      if (new Set(nodes).size !== nodes.length) return;
      if (dist(st, tg) < 2) return;
      if ([st, tg].some((c) => FG[c] && FG[c].kind && FG[c].kind !== 'claim')) return; // no C–H pseudo-class or overlay as an end
      // a sibling class (same band, same level: aldehyde and ketone) one step from the target: the course likely does it
      // in one step on the start class too, so a "2–3 steps" question would mislead
      if (EDGES.some((x) => x.b === tg && FG[x.a] && FG[st] && FG[x.a].band === FG[st].band && FG[x.a].ox === FG[st].ox)) return;
      cands.push({ st, tg, n: path.length });
    }));
    cands.sort((x, y) => x.n - y.n || (hash(x.st + x.tg) - hash(y.st + y.tg)));
    const c = cands.find((x) => !used.has(x.st + '>' + x.tg)); if (!c) return null;
    used.add(c.st + '>' + c.tg);
    return { k: 'route', r: rid, st: c.st, tg: c.tg, key: 'route:' + c.st + '>' + c.tg };
  }

  /* ------------------------------------------------------------------ session pool */
  const RANK = { predict: 0, reagent: 1, rule: 1, translate: 2, disconnect: 3, route: 4 };
  function qsFor(rid) {
    const r = R[rid], lx = LX[rid], out = [];
    (r.items || []).forEach((iid) => {
      const it = ITEM[iid]; if (!it) return;
      if (it.ask === 'product' && lx && lx.r && lx.r.length) out.push({ k: 'predict', r: rid, it: iid, key: 'p:' + rid });
      else if (it.ask === 'reagent' && lx && lx.r && lx.r.length) out.push({ k: 'reagent', r: rid, it: iid, key: 'g:' + rid });
      else if (it.ask === 'rule') out.push({ k: 'rule', r: rid, it: iid, key: 'x:' + rid });
    });
    if (hasEx(r)) {
      const others = VORDER.filter((v) => v !== S.view && V[v].place[rid] && V[v].place[rid] !== 'tray');
      if (others.length) out.push({ k: 'translate', r: rid, to: others[hash(rid + ':' + S.runs) % others.length], key: 't:' + rid });
    }
    if (hasEx(r) && r.motif && MOT[r.motif]) out.push({ k: 'disconnect', r: rid, key: 'd:' + rid });
    return out;
  }
  function plan(order = S.order, cap = S.cap) {
    const ids = RX.map((r) => r.id).filter((id) => S.sel.has(id));
    const queues = ids.map((id) => ({ id, qs: qsFor(id) })).filter((x) => x.qs.length);
    const used = new Set(), routes = [];
    ids.forEach((id, i) => { if (routes.length < Math.ceil(ids.length / 3) && (i % 3 === 0 || routes.length === 0)) { const q = routeFor(id, used); if (q) routes.push(q); } });
    routes.forEach((q) => { const x = queues.find((y) => y.id === q.r); if (x) x.qs.push(q); });
    let out;
    if (order === 'group') out = queues.flatMap((x) => x.qs);
    else if (order === 'weak') out = [...queues].sort((a, b) => (P[a.id].seen ? P[a.id].m : 0.5) - (P[b.id].seen ? P[b.id].m : 0.5)).flatMap((x) => x.qs);
    else if (order === 'kind') out = queues.flatMap((x) => x.qs).sort((a, b) => RANK[a.k] - RANK[b.k] || order2(a) - order2(b));
    else if (order === 'shuffle') {
      out = queues.flatMap((x) => x.qs); const rr = rng(hash('seed' + S.runs + ids.join()));
      for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rr() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    } else { out = []; const qq = queues.map((x) => [...x.qs]); while (qq.some((x) => x.length)) qq.forEach((x) => { if (x.length) out.push(x.shift()); }); }
    // within one reaction, recall before translation: the later kinds show the product
    const slots = {}; out.forEach((q, i) => (slots[q.r] ||= []).push(i));
    Object.values(slots).forEach((ix) => { const qs = ix.map((i) => out[i]).sort((a, b) => RANK[a.k] - RANK[b.k]); ix.forEach((i, j) => { out[i] = qs[j]; }); });
    return { ids, all: out, qs: cap === 'all' ? out : out.slice(0, cap) };
  }
  const order2 = (q) => order[q.r];
  window.__atlasPlan = () => plan();

  /* ------------------------------------------------------------------ ticket: one sentence whose words are the controls */
  const PHRASE = { row: (n) => 'from ' + n, col: (n) => 'into ' + n, cat: (n) => 'all ' + n.charAt(0).toLowerCase() + n.slice(1), node: (n) => n + ' →', band: (n) => n + ' classes', rc: (n) => 'all ' + n.toLowerCase(), ox: (n) => n, tier: (n) => n };
  function whatParts() {
    const v = V[S.view], left = new Set(S.sel), parts = [];
    const cands = Object.entries(v.groups).filter(([g, gr]) => g !== 'tray' && gr.members.length > 1 && gr.members.every((id) => S.sel.has(id))).sort((a, b) => b[1].members.length - a[1].members.length);
    for (const [gid, gr] of cands) {
      const nw = gr.members.filter((id) => left.has(id)); if (nw.length < 2 || nw.length < gr.members.length) continue;
      const pf = gid.split(':')[0]; parts.push((PHRASE[pf] || ((n) => n))(gr.name)); nw.forEach((id) => left.delete(id));
    }
    RX.forEach((r) => { if (left.has(r.id)) parts.push(r.name); });
    if (parts.length > 3) return [...parts.slice(0, 2), `${parts.length - 2} more`];
    return parts;
  }
  const joinAnd = (p) => (p.length <= 1 ? p.join('') : p.slice(0, -1).join(', ') + ' and ' + p[p.length - 1]);
  function ticketText() { const pl = plan(); if (!pl.ids.length) return 'Nothing selected.'; return `${joinAnd(whatParts())}: ${pl.qs.length} questions, ${ORD.find((o) => o.id === S.order).label}.`; }
  window.__atlasTicketText = ticketText;
  function updateTicket() {
    if (S.mode === 'results') return;
    const t = $('#ticket'), pl = plan();
    if (!pl.ids.length) {
      t.innerHTML = `<p class="sent"><span class="quiet">${phone() ? 'Tap a group or a glyph to practise it.' : 'Pick a group (a head, a cell, a class, a motif, a family) or single glyphs.'}</span></p><button type="button" class="start" disabled>${SVG.tri}Start</button>`;
      return;
    }
    let len = $('.len', t);
    if (!len) {
      t.innerHTML = `<p class="sent"><span class="what"></span><span class="dot" aria-hidden="true">·</span><button type="button" class="ctl len" role="slider" aria-label="Number of questions: drag sideways, or use the arrow keys" aria-valuemin="0" aria-valuemax="3"><span class="num"></span><span class="scale" aria-hidden="true">${CAPS.map((c) => `<span>${c}</span>`).join('')}</span></button> <span class="qw"></span><span class="ofn quiet"></span><span class="dot" aria-hidden="true">·</span><button type="button" class="ctl ord" data-act="wheel" aria-haspopup="listbox" aria-expanded="false"></button></p>
        <button type="button" class="tclear" data-act="clear">clear</button><button type="button" class="start" data-act="start">${SVG.tri}Start</button>`;
      len = $('.len', t); bindLen(len);
    }
    $('.what', t).textContent = joinAnd(whatParts());
    const n = pl.qs.length, ci = CAPS.indexOf(S.cap);
    $('.num', len).textContent = n;
    len.setAttribute('aria-valuenow', ci); len.setAttribute('aria-valuetext', `${n} question${n === 1 ? '' : 's'} (cap ${S.cap})`);
    $$('.scale span', len).forEach((s, i) => s.classList.toggle('on', i === ci));
    $('.qw', t).textContent = n === 1 ? 'question' : 'questions';
    $('.ofn', t).textContent = n < pl.all.length ? ` of ${pl.all.length}` : '';
    $('.ord', t).textContent = ORD.find((o) => o.id === S.order).label;
  }
  window.__atlasUpdateTicket = updateTicket;
  function roll(el) { if (el && !reduced()) el.animate([{ transform: 'translateY(45%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: EASE }); }
  function flipQueue() {
    const q = $('#queue'); const before = q ? new Map($$('li[data-k]', q).map((el) => [el.dataset.k, el.getBoundingClientRect().top])) : new Map();
    readIdle();
    if (reduced()) return;
    $$('#queue li[data-k]').forEach((el, i) => {
      const y0 = before.get(el.dataset.k);
      if (y0 != null) { const dy = y0 - el.getBoundingClientRect().top; if (Math.abs(dy) > 0.5) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 520, delay: Math.min(i * 16, 140), easing: EASE }); }
      else el.animate([{ opacity: 0, transform: 'translateX(12px)' }, { opacity: 1, transform: 'none' }], { duration: 340, delay: 40 + i * 24, easing: EASE, fill: 'backwards' });
    });
  }
  function setCap(i) { i = clamp(i, 0, CAPS.length - 1); if (CAPS[i] === S.cap) return; S.cap = CAPS[i]; store.set('cap', S.cap); updateTicket(); roll($('.len .num')); flipQueue(); }
  function bindLen(len) {
    let x0 = 0, i0 = 0, moved = false, down = false;
    len.addEventListener('pointerdown', (e) => { down = true; moved = false; x0 = e.clientX; i0 = CAPS.indexOf(S.cap); len.setPointerCapture(e.pointerId); len.classList.add('drag'); });
    len.addEventListener('pointermove', (e) => { if (!down) return; const dx = e.clientX - x0; if (Math.abs(dx) > 4) moved = true; if (moved) setCap(i0 + Math.round(dx / 34)); });
    const up = () => { down = false; len.classList.remove('drag'); };
    len.addEventListener('pointerup', up); len.addEventListener('pointercancel', up);
    len.addEventListener('click', (e) => { e.preventDefault(); if (!moved) setCap((CAPS.indexOf(S.cap) + 1) % CAPS.length); moved = false; });
    len.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); setCap(CAPS.indexOf(S.cap) + d); } });
  }
  /* ordering wheel (Index), clicks hit-tested against the drawn rows (round 3's fix) */
  let wheel = null;
  function openWheel() {
    if (wheel) return closeWheel();
    const t = $('#ticket'), btn = $('.ord', t); if (!btn) return;
    const tr = t.getBoundingClientRect(), br = btn.getBoundingClientRect();
    wheel = document.createElement('div'); wheel.className = 'wheel'; wheel.tabIndex = -1;
    wheel.setAttribute('role', 'listbox'); wheel.setAttribute('aria-label', 'Order of questions');
    wheel.innerHTML = `<div class="sight"></div><ul>${ORD.map((o, i) => `<li role="option" id="ord-${o.id}" data-i="${i}">${o.label} <small>${o.note}</small></li>`).join('')}</ul>`;
    t.appendChild(wheel);
    const pad = 8, left = clamp(br.left - tr.left - 16, pad - tr.left, innerWidth - tr.left - wheel.offsetWidth - pad);
    wheel.style.left = left + 'px'; wheel.style.bottom = (tr.bottom - br.top + 8) + 'px';
    const cur = ORD.findIndex((o) => o.id === S.order);
    setWheel((cur + 2) % ORD.length, true); void wheel.offsetWidth; setWheel((cur + 1) % ORD.length); setTimeout(() => setWheel(ORD.findIndex((o) => o.id === S.order)), reduced() ? 0 : 90);
    if (!reduced()) wheel.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE });
    btn.setAttribute('aria-expanded', 'true');
    wheel.addEventListener('click', (e) => {
      const li = (e.clientY && $$('li', wheel).find((l) => { const r = l.getBoundingClientRect(); return +l.style.opacity > 0.1 && e.clientY >= r.top && e.clientY < r.bottom; })) || e.target.closest('li');
      if (li) { choose(+li.dataset.i); setTimeout(closeWheel, reduced() ? 0 : 380); }
    });
    wheel.addEventListener('wheel', (e) => { e.preventDefault(); choose(ORD.findIndex((o) => o.id === S.order) + (e.deltaY > 0 ? 1 : -1)); }, { passive: false });
    wheel.addEventListener('keydown', (e) => {
      const i = ORD.findIndex((o) => o.id === S.order);
      if (e.key === 'ArrowDown') { e.preventDefault(); choose(i + 1); } else if (e.key === 'ArrowUp') { e.preventDefault(); choose(i - 1); }
      else if (['Enter', 'Escape', ' ', 'Tab'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); closeWheel(); }
    });
    wheel.focus({ preventScroll: true });
  }
  function setWheel(cur, instant) {
    if (!wheel) return;
    const lis = $$('li', wheel), n = lis.length, lh = lis[0].offsetHeight || 40, Rr = lh / (2 * Math.tan(Math.PI / 15));
    lis.forEach((li, j) => {
      let d = j - cur; if (d > n / 2) d -= n; if (d < -n / 2) d += n;
      const jump = li._d != null && Math.abs(d - li._d) > 2;
      if (instant || jump) li.style.transition = 'none';
      li.style.transform = `translateZ(${-Rr}px) rotateX(${-d * 24}deg) translateZ(${Rr}px)`;
      li.style.opacity = Math.max(0, 1 - Math.abs(d) * 0.34);
      li.classList.toggle('cur', d === 0); li.setAttribute('aria-selected', d === 0);
      if (instant || jump) { void li.offsetWidth; li.style.transition = ''; }
      li._d = d;
    });
    wheel.setAttribute('aria-activedescendant', 'ord-' + ORD[cur].id);
  }
  function choose(i) {
    i = (i + ORD.length) % ORD.length;
    if (ORD[i].id !== S.order) { S.order = ORD[i].id; store.set('order', S.order); updateTicket(); roll($('.ord')); flipQueue(); say(`Order: ${ORD[i].label}, ${ORD[i].note}.`); }
    setWheel(i);
  }
  function closeWheel() {
    if (!wheel) return;
    const w = wheel; wheel = null;
    const b = $('.ord'); if (b) { b.setAttribute('aria-expanded', 'false'); b.focus({ preventScroll: true }); }
    if (reduced()) w.remove(); else w.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(8px)' }], { duration: 180 }).onfinish = () => w.remove();
  }

  /* ------------------------------------------------------------------ ink morph (Index): the first glyph grows into the question */
  function tf(r) { return `translate(${r.left}px, ${r.top}px) scale(${Math.max(r.width, 1) / innerWidth}, ${Math.max(r.height, 1) / innerHeight})`; }
  const FULL = () => ({ left: 0, top: 0, width: innerWidth, height: innerHeight });
  function morph(from, to, dur, easing = 'cubic-bezier(.75,0,.2,1)') { const k = $('#ink'); k.style.visibility = 'visible'; const a = k.animate([{ transform: tf(from) }, { transform: tf(to) }], { duration: dur, easing, fill: 'forwards' }); return a.finished.then(() => a); }
  function inkOff(a) { const k = $('#ink'); if (reduced()) { k.style.visibility = 'hidden'; if (a) a.cancel(); return Promise.resolve(); } const f = k.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }); return f.finished.then(() => { k.style.visibility = 'hidden'; f.cancel(); if (a) a.cancel(); }); }
  function glyphRect(id) { const g = GL[id]; if (g && g.isConnected) { const r = g.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) return r; } return ($('#ticket .start') || $('#ticket')).getBoundingClientRect(); }

  /* ------------------------------------------------------------------ session */
  let busy = false;
  async function startSession(qs) {
    if (!qs.length || busy) return;
    busy = true; closeWheel();
    if (S.mode === 'results') endResults(false);
    S.runs++;
    const startM = {}; new Set(qs.map((q) => q.r)).forEach((id) => { startM[id] = P[id].m; });
    S.session = { qs, i: 0, res: qs.map(() => null), startM, scroll: $('#map').scrollTop };
    if (!reduced()) await morph(glyphRect(qs[0].r), FULL(), 520);
    S.mode = 'q'; $('#qv').hidden = false; $('#app').setAttribute('aria-hidden', 'true');
    renderQFrame(); renderQ(false);
    if (!reduced()) { const a = await morph(FULL(), $('.qline').getBoundingClientRect(), 520, 'cubic-bezier(.6,0,.15,1)'); await inkOff(a); }
    busy = false;
  }
  function renderQFrame() {
    const s = S.session;
    $('#qv').innerHTML = `<div class="qtop"><button type="button" class="qback" data-act="back" aria-label="Back to the map (Esc)">${SVG.back} Atlas <span class="kc">Esc</span></button>
      <ol class="qline" aria-label="Session progress">${s.qs.map((q, i) => `<li title="${esc(R[q.r].name)} · ${KIND[q.k]}" data-i="${i}"></li>`).join('')}</ol><span class="qcount" aria-live="polite"></span></div>
      <div class="qhead"></div><div class="qbody" id="qbody"><div class="qin"></div></div><div class="keys" aria-hidden="true"></div><div class="fbk" id="fbk" role="region" aria-label="Feedback"></div>`;
    if (phone()) $$('.qback .kc').forEach((k) => k.remove());
  }
  /* reactions drawn large (Index) */
  const dims = (s) => s.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).slice(1).map(Number);
  function molScale(arrs) {
    const sw = (arr) => arr.reduce((a, s) => a + dims(MOL[s] || '<svg viewBox="0 0 80 60"')[0], 0) + (arr.length - 1) * 30;
    const w = arrs.reduce((a, x) => a + sw(x), 0);
    if (phone()) return clamp((innerWidth - 40) / Math.max(...arrs.map(sw)), 0.7, 1.5);
    return clamp((Math.min(innerWidth - 220, 1180) - 240 - 30 * arrs.length) / w, 0.8, 2);
  }
  function mols(arr, k) {
    return arr.map((s) => (MOL[s] || '').replace(/width="([\d.]+)" height="([\d.]+)"/, (m, w, h) => `width="${(w * k).toFixed(1)}" height="${(h * k).toFixed(1)}"`)).join(SVG.plus);
  }
  function rxHTML(lx, k, { showP = true, hideA = false, label = 'Reaction' } = {}) {
    const ph = Math.max(...lx.p.map((s) => dims(MOL[s] || 'viewBox="0 0 80 60"')[1])) * k, pw = lx.p.reduce((a, s) => a + dims(MOL[s] || 'viewBox="0 0 80 60"')[0], 0) * k;
    const above = hideA ? `<div class="pbox small"><span>Write the reagents, then reveal</span></div>` : `<div class="above">${lx.above || ''}</div>`;
    return `<div class="rx" role="img" aria-label="${label}: ${hideA ? 'reactants, hidden reagents, product' : `reactants, then ${esc(strip(lx.above || ''))}`}${showP ? '' : ', then a hidden product'}">
      <div class="side">${mols(lx.r, k)}</div><div class="arr2" id="arr2">${above}${SVG.shaft}</div>
      <div class="side" id="pside">${showP ? mols(lx.p, k) : `<div class="pbox" style="width:${phone() ? '100%' : Math.max(220, pw + 24).toFixed(0) + 'px'};height:${Math.max(140, ph + 24).toFixed(0)}px"><span>Draw it on paper, then reveal</span></div>`}</div></div>`;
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
  const chunkName = (r) => (CHUNK[code(r)] || {}).name || r.family || '';
  function headHTML(q, done) {
    const r = R[q.r], p = P[q.r];
    const hide = { translate: 'Where does it sit?', disconnect: 'Which disconnection?', route: 'Route' }[q.k];
    if (hide && !done) return `<span class="code">··</span><h2 class="fn hide" style="--m:.4">${hide}</h2>${q.k === 'route' ? '<p class="fa"><b>Generic route, at the class level.</b> Real past-paper targets come later as a private pack.</p>' : ''}`;
    if (q.k === 'route') return `<span class="code">··</span><h2 class="fn" style="--m:.6">Route</h2><p class="fa"><b>Generic route, at the class level.</b> Real past-paper targets come later as a private pack.</p>`;
    return `<span class="code">${esc(code(r))}</span><h2 class="fn" style="--m:${p.m}">${done ? X.nameHTML(r) : esc(chunkName(r))}</h2><p class="fa">${KIND[q.k]} · ${(ITEM[q.it] && ITEM[q.it].author === 'claude') || !q.it ? 'Claude-written drill' : ''}</p>`;
  }
  const LET = 'ABCDE';
  function optsHTML(opts, act, id = 'choices') {
    return `<ol class="choices" id="${id}">${opts.map((o, i) => `<li><button type="button" class="ch" data-act="${act}" data-i="${i}"><span class="kc">${LET[i]}</span><span class="cn">${o.sc ? `<span class="sc">${o.sc}</span>` : ''}<span>${o.html || bd(o.label)}</span></span><span class="v"></span></button></li>`).join('')}</ol>`;
  }
  function renderQ(animate = true) {
    const s = S.session, q = s.qs[s.i], r = R[q.r], lx = LX[q.r];
    s.st = { done: false, revealed: false };
    $$('.qline li').forEach((li, i) => { li.className = (i < s.i ? 'done' + (s.res[i] === false ? ' x' : '') : '') + (i === s.i ? ' now' : ''); });
    $('.qcount').textContent = `${s.i + 1} / ${s.qs.length}`;
    $('.qhead').innerHTML = headHTML(q, false);
    const fb = $('#fbk'); fb.classList.remove('up'); fb.style.transform = ''; fb.innerHTML = '';
    const qin = $('.qin');
    let html = '';
    if (q.k === 'predict') html = `<p class="qtask">Draw the product.</p>${rxHTML(lx, molScale([lx.r, lx.p]), { showP: false })}<div class="marks" id="acts"><button type="button" class="primary" data-act="reveal">Reveal <span class="kc">Space</span></button></div>`;
    else if (q.k === 'reagent') html = `<p class="qtask">Give the reagents and conditions.</p>${rxHTML(lx, molScale([lx.r, lx.p]), { hideA: true })}<div class="marks" id="acts"><button type="button" class="primary" data-act="reveal">Reveal <span class="kc">Space</span></button></div>`;
    else if (q.k === 'rule') {
      const it = ITEM[q.it];
      html = `<p class="ptext">${cleanHTML(it.prompt)}</p><div class="pbox" id="pside" style="min-height:120px;max-width:640px"><span>Answer on paper, then reveal</span></div><div class="marks" id="acts"><button type="button" class="primary" data-act="reveal">Reveal <span class="kc">Space</span></button></div>`;
    } else if (q.k === 'translate') {
      q.opts = q.opts || translateOpts(q);
      html = `${rxHTML(lx, molScale([lx.r, lx.p]) * 0.82)}<p class="qtask">Where does it sit when arranged by <b>${esc(V[q.to].word)}</b>?</p>${optsHTML(q.opts, 'pick')}`;
    } else if (q.k === 'disconnect') {
      q.opts = q.opts || motifOpts(q); q.opts2 = q.opts2 || rxnOpts(q);
      html = `<div class="rx" role="img" aria-label="The product"><div class="side">${mols(lx.p, molScale([lx.p]) * 0.9)}</div></div><p class="qtask">1 · Which motif does this product hold?</p>${optsHTML(q.opts, 'pick')}<div class="part2" id="part2"></div>`;
    } else if (q.k === 'route') {
      s.st.cur = q.st; s.st.steps = [];
      html = `<p class="route" id="routeS"></p><p class="generic">Pick one reagent per step. Any route that reaches the target in at most three steps counts: every path is checked, not one key. Arrows come only from the lexicon's example reactions, so a step the course teaches on a sibling class (an example on a ketone, say) is not an arrow from an aldehyde here.</p><div id="ropts"></div>`;
    }
    qin.innerHTML = html;
    if (q.k === 'route') routeStep();
    $('#qbody').scrollTop = 0;
    keysHint();
    if (animate && !reduced()) { qin.classList.remove('leave'); qin.classList.add('enter'); qin.addEventListener('animationend', () => qin.classList.remove('enter'), { once: true }); }
    const f = $('.qin .primary') || null;
    if (f && !phone()) setTimeout(() => f.focus({ preventScroll: true }), 50); else { qin.tabIndex = -1; qin.focus({ preventScroll: true }); }
    say(`Question ${s.i + 1} of ${s.qs.length}: ${KIND[q.k]}.`);
  }
  const cleanHTML = (h) => String(h || '').replace(/<x-scheme[^>]*><\/x-scheme>/g, '');
  function keysHint() {
    const s = S.session, q = s.qs[s.i], st = s.st, k = (c, t) => `<span><span class="kc">${c}</span>${t}</span>`;
    let h = '';
    if (st.done) h = k('Enter', 'next');
    else if (['predict', 'reagent', 'rule'].includes(q.k)) h = st.revealed ? k('1', 'had it') + k('2', 'missed') : k('Space', 'reveal');
    else h = k('A–E', 'pick');
    $('.keys').innerHTML = h + k('Esc', 'map');
  }

  /* ---- self-marked kinds: predict, reagent, rule */
  function reveal() {
    const s = S.session, q = s.qs[s.i]; if (!['predict', 'reagent', 'rule'].includes(q.k) || s.st.revealed) return;
    s.st.revealed = true;
    const lx = LX[q.r];
    if (q.k === 'predict') { const side = $('#pside'); side.innerHTML = mols(lx.p, molScale([lx.r, lx.p])); drawIn(side); }
    else if (q.k === 'reagent') { const a = $('#arr2'); a.innerHTML = `<div class="above">${lx.above || ''}</div>${SVG.shaft}`; if (!reduced()) a.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400 }); }
    else { const it = ITEM[q.it], b = $('#pside'); b.outerHTML = `<div class="ans-html" id="pside">${cleanHTML(it.answer)}${it.rubric ? `<ol class="rubric">${it.rubric.map((x) => `<li>${x}</li>`).join('')}</ol>` : ''}</div>`; }
    $('#acts').innerHTML = `<button type="button" class="big" data-act="self" data-v="1">${SVG.yes} Had it <span class="k">1</span></button><button type="button" class="big" data-act="self" data-v="0">${SVG.no} Missed it <span class="k">2</span></button>`;
    if (!reduced()) $$('#acts .big').forEach((b, i) => b.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: 400 + i * 80, easing: EASE, fill: 'backwards' }));
    setTimeout(() => { const b = $('#acts .big'); if (b && !phone()) b.focus({ preventScroll: true }); }, 40);
    keysHint();
  }
  function selfMark(ok) {
    const s = S.session, q = s.qs[s.i]; if (!['predict', 'reagent', 'rule'].includes(q.k) || !s.st.revealed || s.st.done) return;
    record(ok);
    $$('#acts .big').forEach((b) => { b.disabled = true; if (+b.dataset.v === (ok ? 1 : 0)) b.style.textDecoration = 'underline'; else b.style.opacity = '.35'; });
    const lx = LX[q.r], r = R[q.r];
    feedback(`<p class="vd">${ok ? 'Had it.' : 'Missed.'}</p><p><b>${X.nameHTML(r)}.</b> ${lx.change || ''}.</p>${q.k === 'reagent' ? `<p>In general: ${lx.reagent || ''}.</p>` : ''}<p>${lx.rule || ''}</p>${differsHTML(lx)}${lx.seen && lx.seen.length ? `<p class="sm">Seen in ${lx.seen.map(esc).join(', ')}.</p>` : ''}<p class="sm">Claude-written drill from the lexicon; the example is checked by RDKit.</p>`);
  }
  function differsHTML(e) {
    if (!e.differs) return '';
    return e.differs.map((d) => `<div class="diff"><p><b>≠ ${d.basis === 'key' ? 'The key' : d.basis === 'script' ? 'A marked script' : 'The notes'} (${esc(d.source)}):</b> ${d.course}</p><p>Textbook: ${d.textbook}</p><p><b>Write:</b> ${d.use}</p></div>`).join('');
  }

  /* ---- translate: place the reaction in another view */
  function translateOpts(q) {
    const r = R[q.r], v = V[q.to], ans = q.to === 'fg' ? 'edge:' + r.from[0] + '>' + r.to[0] + (r.cc ? '|cc' : '') : v.place[q.r], rr = rng(hash(q.r + q.to + S.runs));
    let cands = [];
    if (q.to === 'mech') {
      const [src, snk] = (ans.startsWith('cell:') ? ans.slice(5).split('|') : [null, null]);
      cands = Object.keys(v.groups).filter((g) => (g.startsWith('cell:') || g.startsWith('det:')) && g !== ans).map((g) => {
        const [a, b] = g.startsWith('cell:') ? g.slice(5).split('|') : [null, null];
        const d = src ? (a === src ? 0 : 1) + (b === snk ? 0 : 1) + (v.groups[g].members.length ? 0 : 0.3) : (g.startsWith('det:') ? 0 : 1.5);
        return { g, d: d + rr() * 0.5 };
      });
    } else if (q.to === 'fg') {
      const a = r.from[0], b = r.to[0];
      cands = Object.keys(v.groups).filter((g) => g.startsWith('edge:') && g !== ans && !(r.from.includes(g.slice(5).split('>')[0]) && r.to.includes(g.slice(5).split('|')[0].split('>')[1]) && (g.endsWith('|cc') === !!r.cc))).map((g) => {
        const [pa, cc] = g.slice(5).split('|'), [x, y] = pa.split('>');
        return { g, d: (x === a ? 0 : 1) + (y === b ? 0 : 1) + (!!cc === !!r.cc ? 0 : 0.5) + rr() * 0.5 };
      });
      // the same move with the C–C reading flipped is the most useful distractor; add it if no reaction draws it
      const twin = 'syn:' + a + '>' + b + (r.cc ? '' : '|cc');
      cands.push({ g: twin, d: 0.2, label: `${FG[a].short} → ${FG[b].short}${r.cc ? '' : ', C–C bond made'}` });
      [...new Set(A.fg.filter((f) => f.id !== b && f.id !== a && FG[b] && (f.band === FG[b].band || f.ox === FG[b].ox)).map((f) => f.id))].slice(0, 6).forEach((y) => cands.push({ g: 'syn:' + a + '>' + y + (r.cc ? '|cc' : ''), d: 1 + rr(), label: `${FG[a].short} → ${FG[y].short}${r.cc ? ', C–C bond made' : ''}` }));
    } else if (q.to === 'rea') {
      const col = ans.split('|')[1];
      cands = Object.keys(v.groups).filter((g) => g.startsWith('rc:') && 'rc:' + (r.reagentClass || '__none') !== g).map((g) => ({ g, d: (v.groups['rcell:' + g.slice(3) + '|' + col] || { members: [] }).members.length ? 0 : 1 + rr() }));
    } else {
      const tier = (g) => (g.startsWith('nomotif') ? 3 : (V.dis.marks.find((m) => m.g === g) || {}).y || 0);
      cands = Object.keys(v.groups).filter((g) => (g.startsWith('motif:') || g.startsWith('nomotif:')) && g !== ans).map((g) => ({ g, d: Math.abs(tier(g) - tier(ans)) / 100 + rr() }));
    }
    const seen = new Set(); cands = cands.sort((a, b) => a.d - b.d).filter((c) => { const l = optLabel(q.to, c); if (seen.has(l)) return false; seen.add(l); return true; });
    const right = q.to === 'rea' ? 'rc:' + (r.reagentClass || '__none') : ans; // fg: the arrow (class in -> class out)
    const opts = [{ g: right, right: true }, ...cands.slice(0, 4)].map((o) => ({ ...o, label: optLabel(q.to, o) }));
    const r2 = rng(hash('o' + q.r + S.runs)); for (let i = opts.length - 1; i > 0; i--) { const j = Math.floor(r2() * (i + 1)); [opts[i], opts[j]] = [opts[j], opts[i]]; }
    return opts;
  }
  function optLabel(vid, o) {
    if (o.label) return o.label;
    const g = V[vid].groups[o.g]; if (!g) return o.g;
    if (vid === 'fg') { const [pa, cc] = o.g.slice(5).split('|'), [x, y] = pa.split('>'); return `${FG[x].short} → ${FG[y].short}${cc ? ', C–C bond made' : ''}`; }
    return g.name;
  }
  function pick(i) {
    const s = S.session, q = s.qs[s.i]; if (s.st.done) return;
    if (q.k === 'translate') {
      const o = q.opts[i]; if (!o) return; const ok = !!o.right;
      record(ok); markChoices('#choices', q.opts, i);
      const r = R[q.r], right = q.opts.find((x) => x.right), frame = q.to === 'rea' || q.to === 'fg' ? V[q.to].place[q.r] : right.g;
      $('.qhead').innerHTML = headHTML(q, true);
      const pf = q.to === 'rea' ? null : (V[q.to].groups[o.g] && !o.right ? o.g : null);
      feedback(`<p class="vd">${ok ? 'Right.' : 'Missed.'}</p><p>By ${esc(V[q.to].word)}, ${X.nameHTML(r)} sits at <b>${esc(right.label)}</b>.</p>
        <div class="fmap">${miniMap(q.to, { me: [q.r], frame, pick: pf, w: 260 })}<p class="cap sm">${esc(V[q.to].axes[0])}${pf ? ' Your pick is ringed with a dashed line.' : ''}</p></div>
        <p class="sm">${provField(q.to, r)}</p>`);
    } else if (q.k === 'disconnect') {
      if (!s.st.p1) {
        const o = q.opts[i]; if (!o) return;
        s.st.p1 = { ok: !!o.right, i }; markChoices('#choices', q.opts, i);
        $('#part2').innerHTML = `<p class="qtask">2 · Which reaction makes it?</p>${optsHTML(q.opts2, 'pick2', 'choices2')}`;
        if (!reduced()) $('#part2').animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 360, easing: EASE });
        const qb = $('#qbody'); qb.scrollBy({ top: $('#part2').getBoundingClientRect().top - innerHeight * 0.45, behavior: reduced() ? 'auto' : 'smooth' });
        say('Part 2: which reaction makes it? A to E.');
      }
    }
  }
  function pick2(i) {
    const s = S.session, q = s.qs[s.i]; if (q.k !== 'disconnect' || !s.st.p1 || s.st.done) return;
    const o = q.opts2[i]; if (!o) return; const ok2 = !!o.right, ok = ok2 && s.st.p1.ok;
    record(ok); markChoices('#choices2', q.opts2, i);
    const r = R[q.r], lx = LX[q.r], m = MOT[r.motif];
    $('.qhead').innerHTML = headHTML(q, true);
    feedback(`<p class="vd">${ok ? 'Right.' : s.st.p1.ok || ok2 ? 'Half right.' : 'Missed.'}</p>
      <p><b>${esc(m.name)}</b>, made by <b>${X.nameHTML(r)}</b> (${lx.above || ''}). ${m.disconnection ? 'Disconnect: ' + esc(m.disconnection.replace(/\.+$/, '')) + '.' : ''}</p>
      <p>${lx.change || ''}.</p><p class="sm">Both parts must be right to count. ${provField('dis', r)}</p>`);
  }
  function provField(vid, r) {
    const f = { mech: ['source', 'sink'], fg: ['from', 'to', 'cc'], dis: ['motif'], rea: ['reagentClass'] }[vid].filter((x) => prov(r, x));
    return f.length ? 'Filed by Claude, provisional.' + ((r.flags || []).includes('stub') ? ' Stub tags.' : '') : '';
  }
  function markChoices(sel, opts, i) {
    const box = $(sel); box.classList.add('done');
    $$('.ch', box).forEach((b, j) => {
      b.disabled = true; const v = $('.v', b);
      if (j === i) { b.classList.add('picked'); if (!opts[j].right) b.classList.add('wrong'); v.innerHTML = `${opts[j].right ? SVG.yes : SVG.no} your pick`; }
      if (opts[j].right) { b.classList.add('right'); if (j !== i) v.innerHTML = `${SVG.yes} right`; }
    });
  }
  function motifOpts(q) {
    const r = R[q.r], rr = rng(hash('m' + q.r + S.runs));
    const others = A.motifs.filter((m) => m.id !== r.motif).map((m) => ({ g: 'motif:' + m.id, d: rr() }));
    const opts = [{ g: 'motif:' + r.motif, right: true }, ...others.sort((a, b) => a.d - b.d).slice(0, 3), { g: 'nomotif:cc' }].slice(0, 5)
      .map((o) => { const m = o.g.startsWith('motif:') ? MOT[o.g.slice(6)] : null; return { ...o, label: m ? m.name : V.dis.groups[o.g].name, sc: m && m.glyph ? esc(m.glyph) : '' }; });
    const r2 = rng(hash('mo' + q.r)); for (let i = opts.length - 1; i > 0; i--) { const j = Math.floor(r2() * (i + 1)); [opts[i], opts[j]] = [opts[j], opts[i]]; }
    return opts;
  }
  function rxnOpts(q) {
    const r = R[q.r], rr = rng(hash('x' + q.r + S.runs));
    const pool = RX.filter((x) => x.id !== r.id && hasEx(x) && x.name !== r.name).map((x) => ({ id: x.id, d: (x.motif === r.motif ? 0 : x.cc ? 1 : 2) + rr() }));
    const opts = [{ id: r.id, right: true }, ...pool.sort((a, b) => a.d - b.d).slice(0, 4)].map((o) => ({ ...o, html: X.nameHTML(R[o.id]) }));
    const r2 = rng(hash('xo' + q.r)); for (let i = opts.length - 1; i > 0; i--) { const j = Math.floor(r2() * (i + 1)); [opts[i], opts[j]] = [opts[j], opts[i]]; }
    return opts;
  }

  /* ---- route: start class -> target class, one reagent per step; marked against every path */
  function routeSentence() {
    const s = S.session, q = s.qs[s.i], st = s.st;
    const steps = st.steps.map((e) => `<span class="rg">${e.rg}</span>→ <span class="st">${bd(FG[e.b].short)}</span>`).join(' ');
    return `Start: <b>${esc(FG[q.st].name)}</b>. Target: <b>${esc(FG[q.tg].name)}</b>, in 2–3 steps.<br><span class="st">${bd(FG[q.st].short)}</span> ${steps}${st.done ? '' : ' <span class="q">→ ?</span>'}`;
  }
  function routeStep() {
    const s = S.session, q = s.qs[s.i], st = s.st, left = 3 - st.steps.length;
    $('#routeS').innerHTML = routeSentence();
    const outs = OUT[st.cur] || [];
    const byRg = {}; outs.forEach((e) => { const k = strip(e.rg); (byRg[k] ||= []).push(e); });
    let opts = Object.values(byRg).map((es) => { const good = es.find((e) => e.b === q.tg || dist(e.b, q.tg, left - 1) <= left - 1); return { e: good || es[0], good: !!good }; });
    const rr = rng(hash(q.key + st.steps.length + S.runs));
    const valid = opts.filter((o) => o.good), bad = opts.filter((o) => !o.good).sort(() => rr() - 0.5);
    opts = [...valid.slice(0, 3), ...bad].slice(0, 5);
    if (opts.length < 4) { // reagents that act on neighbouring classes, not on this one: plausible, and wrong here
      const near = EDGES.filter((e) => e.a !== st.cur && FG[e.a] && FG[st.cur] && (FG[e.a].band === FG[st.cur].band || FG[e.a].ox === FG[st.cur].ox) && !opts.some((o) => strip(o.e.rg) === strip(e.rg)));
      near.sort(() => rr() - 0.5).slice(0, 4 - opts.length).forEach((e) => { if (!opts.some((o) => strip(o.e.rg) === strip(e.rg))) opts.push({ e, good: false, foreign: true }); });
    }
    for (let i = opts.length - 1; i > 0; i--) { const j = Math.floor(rr() * (i + 1)); [opts[i], opts[j]] = [opts[j], opts[i]]; }
    st.opts = opts;
    $('#ropts').innerHTML = opts.length ? `<p class="qtask">Step ${st.steps.length + 1}: what do you treat <b>${esc(FG[st.cur].name)}</b> with?</p>` + optsHTML(opts.map((o) => ({ html: o.e.rg })), 'rpick') : '<p>No reaction in the lexicon leaves this class.</p>';
    keysHint();
  }
  function rpick(i) {
    const s = S.session, q = s.qs[s.i], st = s.st; if (q.k !== 'route' || st.done) return;
    const o = st.opts[i]; if (!o) return;
    if (o.foreign) { st.dead = `${strip(o.e.rg)} acts on ${FG[o.e.a].name} in this course's lexicon, not on ${FG[st.cur].name}.`; return routeEnd(false); }
    st.steps.push(o.e); st.cur = o.e.b;
    if (st.cur === q.tg) return routeEnd(true);
    if (st.steps.length >= 3) return routeEnd(false);
    if (!reduced()) $('#ropts').animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 300 });
    routeStep();
  }
  function routeEnd(ok) {
    const s = S.session, q = s.qs[s.i], st = s.st;
    record(ok); st.done = true;
    $('#routeS').innerHTML = routeSentence();
    $('#ropts').innerHTML = '';
    const all = paths(q.st, q.tg, 3), best = all.slice().sort((a, b) => a.length - b.length)[0];
    feedback(`<p class="vd">${ok ? 'Reached it.' : 'Not reached.'}</p>
      ${st.dead ? `<p>${esc(st.dead)}</p>` : ''}
      <p>${all.length} reagent sequence${all.length === 1 ? '' : 's'} in the lexicon's examples reach ${esc(FG[q.tg].name)} from ${esc(FG[q.st].name)} in three steps or fewer${best ? `; one of the shortest: ${best.map((e) => `${bd(FG[e.a].short)} (${e.rg}) → `).join('')}${bd(FG[q.tg].short)}` : ''}.</p>
      <div class="fmap">${routeMap(st.steps, ok ? [] : (best || []), q)}<p class="cap sm">Your route in heavy ink${ok ? '' : '; a shortest route dashed'}. The functional-group view, small: up is a higher level.</p></div>
      <p class="sm">Generic, at the class level: real targets need the skeleton too. Class tags are ${A.stub ? 'stub tags' : 'computed from the examples'}.</p>`);
  }
  function routeMap(taken, alt, q) {
    // the functional-group view, small: every class a dot at its place; the route's classes named; levels as rules
    const v = V.fg, w = 440, k = w / (v.w || X.LAY.ref.w), h = Math.round(v.h * k);
    let s = `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">`;
    v.marks.filter((m) => m.t === 'line' && m.y1 === m.y2).forEach((m) => { s += `<path class="ln" d="M${(m.x1 * k).toFixed(1)} ${(m.y1 * k).toFixed(1)}H${(m.x2 * k).toFixed(1)}"/>`; });
    const node = {}; v.marks.filter((m) => m.t === 'text' && m.g && m.g.startsWith('node:')).forEach((m) => { node[m.g.slice(5)] = { x: (m.x + m.w / 2) * k, y: (m.y + 10) * k }; });
    const seg = (es, cls) => es.forEach((e) => { const a = node[e.a], b = node[e.b]; if (a && b) s += `<path class="${cls}" d="M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${b.x.toFixed(1)} ${b.y.toFixed(1)}"/>`; });
    seg(alt, 'alt'); seg(taken, 'tk');
    const on = new Set([q.st, q.tg, ...taken.map((e) => e.b), ...alt.map((e) => e.b)]);
    Object.entries(node).forEach(([id, p]) => { if (!on.has(id)) s += `<rect class="d" x="${(p.x - 1.5).toFixed(1)}" y="${(p.y - 1.5).toFixed(1)}" width="3" height="3"/>`; });
    Object.entries(node).forEach(([id, p]) => { if (on.has(id)) s += `<text x="${p.x.toFixed(1)}" y="${(p.y + 4).toFixed(1)}" text-anchor="middle" class="on${id === q.tg ? ' tg' : ''}">${esc(FG[id].short)}</text>`; });
    return s + '</svg>';
  }

  /* ---- shared: record, feedback, next, back */
  function record(ok) {
    const s = S.session, q = s.qs[s.i], p = P[q.r];
    s.res[s.i] = ok; s.st.done = true;
    p.m = clamp(Math.round((p.m + (ok ? 0.1 : -0.05)) * 100) / 100, 0, 1); p.n++; p.seen = true; // prototype rule, not a model
    const li = $$('.qline li')[s.i]; if (li) li.className = 'done' + (ok ? '' : ' x');
    const fn = $('.qhead .fn:not(.hide)');
    if (fn) { fn.style.setProperty('--m', p.m); const d = p.m - s.startM[q.r]; fn.insertAdjacentHTML('beforeend', `<span class="dl">${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(2)}</span>`); }
  }
  function feedback(html) {
    const fb = $('#fbk'), last = S.session.i === S.session.qs.length - 1;
    fb.innerHTML = `<div class="fbt">${html}</div><button type="button" class="primary" data-act="next">${last ? 'Results' : 'Next'} <span class="kc">Enter</span></button>`;
    if (phone()) $$('.kc', fb).forEach((k) => k.remove());
    fb.classList.add('up');
    if (reduced()) fb.style.transform = 'none'; else fb.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 520, easing: EASE, fill: 'forwards' });
    const qb = $('#qbody'); qb.style.paddingBottom = (fb.offsetHeight + 40) + 'px';
    const keep = $('#choices2') || $('#choices') || $('#acts') || $('#routeS');
    if (keep) { const over = keep.getBoundingClientRect().bottom - (innerHeight - fb.offsetHeight) + 16; if (over > 0) qb.scrollBy({ top: over, behavior: reduced() ? 'auto' : 'smooth' }); }
    keysHint();
    setTimeout(() => $('.primary', fb).focus({ preventScroll: true }), reduced() ? 0 : 200);
  }
  async function next() {
    const s = S.session; if (!s || !s.st.done || busy) return;
    if (s.i >= s.qs.length - 1) return finish();
    busy = true;
    if (!reduced()) { $('#fbk').animate([{ transform: 'none' }, { transform: 'translateY(100%)' }], { duration: 260, easing: EASE_IO, fill: 'forwards' }); $('.qin').classList.add('leave'); await wait(260); $('.qin').classList.remove('leave'); }
    $('#qbody').style.paddingBottom = '';
    s.i++; renderQ(true); busy = false;
  }
  async function back() {
    const s = S.session; if (!s || busy) return;
    if (s.res.some((r) => r != null)) return finish();
    busy = true;
    if (!reduced()) await morph($('.qline').getBoundingClientRect(), FULL(), 380);
    $('#qv').hidden = true; $('#app').removeAttribute('aria-hidden'); S.mode = 'map'; S.session = null;
    $('#map').scrollTop = s.scroll;
    if (!reduced()) { const a = await morph(FULL(), glyphRect(s.qs[0].r), 460, 'cubic-bezier(.6,0,.15,1)'); await inkOff(a); }
    GL[s.qs[0].r].focus({ preventScroll: true });
    busy = false;
  }

  /* ------------------------------------------------------------------ results: back on the open view; the session's glyphs re-weight in turn */
  async function finish() {
    const s = S.session; if (busy) return; busy = true;
    const n = s.res.filter((r) => r != null).length; s.qs = s.qs.slice(0, n); s.res = s.res.slice(0, n);
    if (!reduced()) await morph($('.qline').getBoundingClientRect(), FULL(), 400);
    $('#qv').hidden = true; $('#app').removeAttribute('aria-hidden');
    S.mode = 'results'; S.results = s; S.session = null;
    $('#map').scrollTop = s.scroll;
    renderResultsDock(s); readResults();
    if (!reduced()) { const a = await morph(FULL(), glyphRect(s.qs[0].r), 480, 'cubic-bezier(.6,0,.15,1)'); await inkOff(a); }
    busy = false;
    const b = $('#ticket .start'); if (b) b.focus({ preventScroll: true });
    reweight(s);
  }
  function reweight(s) {
    const ids = [...new Set(s.qs.map((q) => q.r))];
    ids.forEach((id, i) => setTimeout(() => {
      const g = GL[id]; g.style.setProperty('--m', P[id].m); g.setAttribute('aria-label', glyphLabel(R[id]));
      if (!reduced()) { g.classList.remove('ping'); void g.offsetWidth; g.classList.add('ping'); setTimeout(() => g.classList.remove('ping'), 950); }
      const v = V[S.view], gid = v.place[id];
      [gid, ...Object.keys(v.groups).filter((k) => v.groups[k].members.includes(id))].forEach((k) => $$(`#map [data-g="${CSS.escape(k)}"]`).forEach((el) => el.style.setProperty('--m', X.groupM(v.groups[k].members).toFixed(3))));
    }, reduced() ? 0 : 250 + i * 420));
    say(`Session done: ${s.res.filter(Boolean).length} of ${s.res.length} right. The glyphs in the session were re-weighted.`);
  }
  function renderResultsDock(s) {
    const right = s.res.filter(Boolean).length, miss = s.res.length - right;
    $('#ticket').innerHTML = `<div class="score">${right}<small> of ${s.res.length} right</small></div>
      <p class="rline">Each glyph's stroke moved with your answers (prototype rule: +0.10 right, −0.05 missed).</p>
      <button type="button" class="tres" data-act="done">New selection</button>
      <button type="button" class="start" data-act="again"${miss ? '' : ' disabled'}>${SVG.tri}Again, misses only${miss ? ` (${miss})` : ''}</button>`;
  }
  function readResults() {
    const s = S.results; if (!s) return;
    $('#read').classList.remove('idle');
    $('#read').innerHTML = `<p class="hd2">This session, question by question</p><ol class="queue" id="queue">${queueHTML(s.qs, s.res)}</ol><p class="sm">Arranged by ${esc(V[S.view].word)}: the glyphs that were in the session thicken or thin in turn.</p>`;
    X.fitQueue();
  }
  window.__atlasReadResults = readResults;
  function endResults(refresh = true) { S.mode = 'map'; S.results = null; $('#ticket').innerHTML = ''; if (refresh) { updateTicket(); readIdle(); } }
  window.__atlasEndResults = endResults;
  function again() { const s = S.results; if (!s) return; const qs = s.qs.filter((q, i) => !s.res[i]); if (qs.length) startSession(qs); }

  /* ------------------------------------------------------------------ events */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (wheel && !e.target.closest('.wheel') && !(b && b.dataset.act === 'wheel')) closeWheel();
    if (!b || b.disabled || busy) return;
    const a = b.dataset.act;
    if (a === 'view') setView(b.dataset.v);
    else if (a === 'glyph') toggleGlyph(b.dataset.r);
    else if (a === 'group') toggleGroup(b.dataset.g);
    else if (a === 'wheel') openWheel();
    else if (a === 'clear') { S.sel.clear(); refreshSel(); say('Selection cleared.'); }
    else if (a === 'start') startSession(plan().qs);
    else if (a === 'again') again();
    else if (a === 'done') { endResults(); refreshSel(); }
    else if (a === 'reveal') reveal();
    else if (a === 'self') selfMark(b.dataset.v === '1');
    else if (a === 'pick') pick(+b.dataset.i);
    else if (a === 'pick2') pick2(+b.dataset.i);
    else if (a === 'rpick') rpick(+b.dataset.i);
    else if (a === 'next') next();
    else if (a === 'back') back();
  });
  // hover and focus fill the readout; leaving the map returns it to the legend
  let hovT = 0;
  const onPoint = (e) => {
    if (S.mode === 'q' || phone()) return;
    const gl = e.target.closest && e.target.closest('.gl'), gr = !gl && e.target.closest && e.target.closest('[data-g]');
    clearTimeout(hovT);
    if (gl) { if (S.focus !== gl.dataset.r) readGlyph(gl.dataset.r); hoverEdge(gl.dataset.r); }
    else if (gr && $('#map').contains(gr)) { hovT = setTimeout(() => readGroup(gr.dataset.g), 60); hoverEdge(null); }
  };
  function hoverEdge(rid) { if (X.tracks) X.tracks(rid || null); }
  $('#map').addEventListener('pointerover', onPoint);
  $('#map').addEventListener('focusin', onPoint);
  $('#map').addEventListener('pointerleave', () => { if (S.mode !== 'q' && !phone()) { hovT = setTimeout(() => readIdle(), 250); hoverEdge(null); } });
  // phone: a tapped glyph also fills the readout strip
  $('#map').addEventListener('click', (e) => { const gl = e.target.closest('.gl'); if (gl && phone()) readGlyph(gl.dataset.r); });

  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key, typing = e.target.matches && e.target.matches('input, textarea');
    if (S.mode === 'q' && S.session) {
      if (busy) return;
      const s = S.session, q = s.qs[s.i];
      if (k === 'Escape') { e.preventDefault(); return back(); }
      if (k === 'Enter') {
        if (e.target.closest && e.target.closest('button') && !e.target.closest('.primary') && !s.st.done) return;
        e.preventDefault();
        if (s.st.done) return next();
        if (['predict', 'reagent', 'rule'].includes(q.k) && !s.st.revealed) return reveal();
        return;
      }
      if (typing) return;
      if (k === ' ' && ['predict', 'reagent', 'rule'].includes(q.k) && !s.st.revealed) { e.preventDefault(); return reveal(); }
      if ((k === '1' || k === '2') && s.st.revealed && !s.st.done) { e.preventDefault(); return selfMark(k === '1'); }
      const ci = 'abcde'.indexOf(k.toLowerCase());
      if (ci >= 0 && k.length === 1 && !s.st.done) {
        e.preventDefault();
        if (q.k === 'translate') return pick(ci);
        if (q.k === 'disconnect') return s.st.p1 ? pick2(ci) : pick(ci);
        if (q.k === 'route') return rpick(ci);
      }
      return;
    }
    if (k === 'Escape') { if (wheel) return closeWheel(); if (S.mode === 'results') { endResults(); refreshSel(); } return; }
    if (!typing && !wheel && /^[1-4]$/.test(k) && !(e.target.closest && e.target.closest('.len'))) { e.preventDefault(); setView(VORDER[+k - 1]); }
  });
  let rz = 0;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (S.mode !== 'q') { renderMap(); refreshSel(); } }, 120); });

  /* ------------------------------------------------------------------ go: the entrance builds the view, then the glyphs drop into place */
  function hintOnce() {
    if (phone() || store.get('hinted', false)) return;
    store.set('hinted', true);
    const v = $('#views'), r = v.getBoundingClientRect(), h = document.createElement('div');
    h.className = 'hint'; h.textContent = 'Switch the arrangement: every reaction flies to its place in the new view. Keys 1–4.';
    h.style.left = (r.left + 120) + 'px'; h.style.top = (r.bottom + 6) + 'px';
    document.body.appendChild(h);
    if (!reduced()) h.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 1600, fill: 'backwards' });
    const off = () => { if (!h.isConnected) return; if (reduced()) h.remove(); else h.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300 }).onfinish = () => h.remove(); };
    setTimeout(off, 6500); document.addEventListener('click', off, { once: true });
  }
  function entrance() {
    if (reduced()) return;
    const L = $('.vl') || $('.plist');
    if (L) $$('svg.rules line, svg.rules path', L).forEach((l, i) => l.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 80 + (i % 20) * 18, fill: 'backwards' }));
    $$('.lab, .motif, .ph, .lb').forEach((l, i) => { const m = +getComputedStyle(l).getPropertyValue('--m') || 0; l.animate([{ opacity: 0, '--m': 0 }, { opacity: 1, '--m': m }], { duration: 700, delay: 200 + Math.min(i, 30) * 22, easing: EASE, fill: 'backwards' }); });
    const ids = RX.map((r) => r.id).sort((a, b) => GL[a].getBoundingClientRect().top - GL[b].getBoundingClientRect().top || GL[a].getBoundingClientRect().left - GL[b].getBoundingClientRect().left);
    ids.forEach((id, i) => { const m = P[id].m; GL[id].animate([{ opacity: 0, transform: 'translateY(-14px)', '--m': 0 }, { opacity: 1, transform: 'none', '--m': m }], { duration: 560, delay: 420 + Math.min(i * (700 / ids.length), 700), easing: EASE, fill: 'backwards' }); });
  }
  const go = () => { makeGlyphs(); renderMap(); updateTicket(); entrance(); hintOnce(); };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(go); else go();
  // for tests and the demo recording: start a session from a chosen list of questions (qsFor / routeFor make them)
  window.__atlas = { S, P, plan, V, R, setView, EDGES, paths, routeFor, qsFor, start: (qs) => startSession(qs) };
})();
