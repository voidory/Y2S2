/* Atlas, part 3: routes. The compound classes on a fixed grid (families across, oxidation level up); reactions are the
   arrows between them. Three modes, chosen in the dock sentence:
   - explore: click a class; arrows show what it becomes (or what makes it), one step solid and two steps faint;
   - route:   click a start, then a target; every path of up to three steps is drawn and listed with its reagents;
   - recall:  the arrows are hidden; click the classes you think it becomes (or comes from), then check.
   Positions never move (they are frozen in layout.js by make_layout.mjs), so where a class sits can be learned. Arrows are
   drawn only around the class in focus, never all at once. The graph is the lexicon's example reactions, first class in to
   first class out, as in the functional-group view; a class-level move is generic, not a claim about every substrate. */
(function () {
  'use strict';
  const X = window.__atlasParts, AT = window.__atlas;
  const { A, R, RX, LX, FG, S, $, $$, esc, bd, store, say, reduced, phone, hasEx, short, setView, refreshSel, readIdle, nameHTML } = X;
  const LR = X.LAY.routes; if (!LR) return;
  const REFS = Object.keys(LR).map(Number).sort((a, b) => a - b);

  /* ---------------------------------------------------------------- the class graph */
  const OUT = {}, IN = {}, SAME = {};
  RX.forEach((r) => X.moves(r).forEach(([a, b]) => {
    if (a === b) { (SAME[a] ||= []).push(r.id); return; }
    ((OUT[a] ||= {})[b] ||= []).push(r.id);
    ((IN[b] ||= {})[a] ||= []).push(r.id);
  }));
  const nbr = (c, dir) => Object.keys((dir === 'out' ? OUT : IN)[c] || {});
  const rxns = (a, b) => (OUT[a] && OUT[a][b]) || [];
  const degree = (c) => nbr(c, 'out').length + nbr(c, 'in').length;
  const endOK = (c) => FG[c] && (!FG[c].kind || FG[c].kind === 'claim');
  // every simple class path a -> b of at most 3 steps, shortest first
  const MAXP = 12;
  function classPaths(a, b, max = 3) {
    const out = [];
    const go = (x, p) => { if (x === b && p.length > 1) { out.push(p); return; } if (p.length > max) return; nbr(x, 'out').forEach((y) => { if (!p.includes(y)) go(y, [...p, y]); }); };
    go(a, [a]);
    return out.sort((p, q) => p.length - q.length);
  }

  /* ---------------------------------------------------------------- state */
  const E = { on: false, mode: 'explore', dir: 'out', focus: null, from: null, to: null, picks: new Set(), checked: false };
  const REC = () => store.get('recall', {});
  const recKey = (c, dir) => c + '|' + dir;

  /* ---------------------------------------------------------------- geometry */
  let L = LR[REFS[0]], G = { sx: 1, sy: 1 };
  function pickLayout() {
    const box = $('#routes'), w = box.clientWidth - parseFloat(getComputedStyle(box).paddingLeft) - parseFloat(getComputedStyle(box).paddingRight);
    const r = [...REFS].reverse().find((x) => x <= w + 0.5) ?? REFS[0];
    L = LR[r]; G = { sx: w / L.w, sy: 1, w };
  }
  const NX = (x) => x * G.sx, NY = (y) => y * G.sy;
  function rect(c) { const n = L.nodes[c]; return { x: NX(n.x), y: NY(n.y), w: n.w, h: n.h, cx: NX(n.x) + n.w / 2, cy: NY(n.y) + n.h / 2 }; }
  // where the segment from the centre of a box towards p leaves the box (plus a margin)
  function exitPt(b, px, py, m = 4) {
    const dx = px - b.cx, dy = py - b.cy, hw = b.w / 2 + m, hh = b.h / 2 + m;
    const t = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
    return { x: b.cx + dx * t, y: b.cy + dy * t };
  }
  function edgePath(a, b) {
    const A1 = rect(a), B1 = rect(b), dx = B1.cx - A1.cx, dy = B1.cy - A1.cy, len = Math.hypot(dx, dy) || 1;
    const bend = Math.min(60, len * 0.18), mx = (A1.cx + B1.cx) / 2 - (dy / len) * bend, my = (A1.cy + B1.cy) / 2 + (dx / len) * bend;
    const p0 = exitPt(A1, mx, my), p1 = exitPt(B1, mx, my, 6);
    return `M${p0.x.toFixed(1)} ${p0.y.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }

  /* ---------------------------------------------------------------- what is drawn: node classes and edges for the state */
  function picture() {
    const node = {}, edges = [], nps = {};
    const set = (c, k) => { (node[c] ||= new Set()).add(k); };
    if (E.mode === 'explore' && E.focus) {
      const f = E.focus, one = nbr(f, E.dir), two = new Set();
      set(f, 'focus');
      one.forEach((c) => { set(c, 'n1'); edges.push(E.dir === 'out' ? { a: f, b: c, k: 'one', n: rxns(f, c).length } : { a: c, b: f, k: 'one', n: rxns(c, f).length }); });
      one.forEach((c) => nbr(c, E.dir).forEach((d) => {
        if (d === f || one.includes(d)) return;
        two.add(d); edges.push(E.dir === 'out' ? { a: c, b: d, k: 'two', n: rxns(c, d).length } : { a: d, b: c, k: 'two', n: rxns(d, c).length });
      }));
      two.forEach((c) => set(c, 'n2'));
    } else if (E.mode === 'route') {
      if (E.from) set(E.from, 'start');
      if (E.to) set(E.to, 'end');
      if (E.from && E.to) {
        // the listed routes only (at most 12); each edge remembers which routes use it, so a route can be lit alone
        const seen = {};
        classPaths(E.from, E.to).slice(0, MAXP).forEach((p, j) => p.forEach((c, i) => {
          set(c, 'onpath'); (nps[c] ||= []).push(j);
          if (!i) return;
          const k = p[i - 1] + '>' + c;
          if (!seen[k]) { seen[k] = { a: p[i - 1], b: c, k: 'path', n: rxns(p[i - 1], c).length, ps: [] }; edges.push(seen[k]); }
          seen[k].ps.push(j);
        }));
      } else if (E.from) nbr(E.from, 'out').forEach((c) => set(c, 'n1'));
    } else if (E.mode === 'recall' && E.focus) {
      const f = E.focus, truth = new Set(nbr(f, E.dir));
      set(f, 'focus');
      E.picks.forEach((c) => set(c, 'pick'));
      if (E.checked) {
        truth.forEach((c) => { set(c, E.picks.has(c) ? 'hit' : 'miss'); edges.push(E.dir === 'out' ? { a: f, b: c, k: E.picks.has(c) ? 'one' : 'missed', n: rxns(f, c).length } : { a: c, b: f, k: E.picks.has(c) ? 'one' : 'missed', n: rxns(c, f).length }); });
        E.picks.forEach((c) => { if (!truth.has(c)) set(c, 'wrong'); });
      }
    }
    return { node, edges, nps, focusing: !!(E.focus || E.from) };
  }

  /* ---------------------------------------------------------------- render: desktop (grid) and phone (list) */
  function render(animate = true) {
    const root = $('#routes'); if (!root || !E.on) return;
    const pic = picture();
    if (phone()) return renderPhone(root, pic);
    pickLayout();
    let heads = '', axis = '';
    L.bands.forEach((b) => { heads += `<span class="rbh" style="left:${NX(b.x).toFixed(1)}px;width:${NX(b.w).toFixed(1)}px">${bd(b.short)}</span>`; });
    let rules = '';
    L.bands.slice(1).forEach((b) => { rules += `<line class="hair" x1="${NX(b.x).toFixed(1)}" y1="${L.top - 6}" x2="${NX(b.x).toFixed(1)}" y2="${L.h}"/>`; });
    L.levels.forEach((lv, i) => {
      rules += `<line class="${i ? 'hair' : 'heavy'}" x1="0" y1="${lv.y}" x2="${G.w.toFixed(1)}" y2="${lv.y}"/>`;
      axis += `<span class="rlv" style="top:${(lv.y + 8).toFixed(1)}px">${lv.ox == null ? '—' : lv.ox}</span>`;
    });
    rules += `<line class="heavy" x1="0" y1="${L.h}" x2="${G.w.toFixed(1)}" y2="${L.h}"/>`;
    const ew = (n) => (1.3 + Math.min(n - 1, 3) * 0.7).toFixed(2);
    const edges = pic.edges.map((e, i) => `<path class="re ${e.k}"${e.ps ? ` data-ps=" ${e.ps.join(' ')} "` : ''} d="${edgePath(e.a, e.b)}" style="stroke-width:${ew(e.n)}px;--i:${i}" marker-end="url(#rh-${e.k})"><title>${esc(FG[e.a].short)} → ${esc(FG[e.b].short)}: ${e.n} reaction${e.n === 1 ? '' : 's'}</title></path>`).join('');
    const mk = (k) => `<marker id="rh-${k}" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="9" markerHeight="9" orient="auto"><path class="rhd ${k}" d="M0 0 10 5 0 10Z"/></marker>`;
    const nodes = Object.keys(L.nodes).map((c) => {
      const n = L.nodes[c], st = pic.node[c] ? [...pic.node[c]].join(' ') : '', none = degree(c) ? '' : ' none';
      const dim = pic.focusing && !pic.node[c] ? ' dim' : '';
      return `<button type="button" class="rn ${st}${none}${dim}" data-act="rnode" data-c="${c}"${pic.nps[c] ? ` data-ps=" ${pic.nps[c].join(' ')} "` : ''} style="left:${NX(n.x).toFixed(1)}px;top:${NY(n.y).toFixed(1)}px;min-width:${Math.min(n.w, 40)}px" title="${esc(FG[c].name)}" aria-label="${esc(nodeAria(c, pic))}">${bd(FG[c].short)}</button>`;
    }).join('');
    root.innerHTML = `<div class="rstage" style="height:${L.h + 8}px"><div class="rheads">${heads}</div>${axis}
      <svg class="rrules" width="${G.w.toFixed(0)}" height="${L.h + 8}" aria-hidden="true">${rules}</svg>
      <svg class="redges${animate && !reduced() ? ' draw' : ''}" width="${G.w.toFixed(0)}" height="${L.h + 8}" aria-hidden="true"><defs>${['one', 'two', 'path', 'missed'].map(mk).join('')}</defs>${edges}</svg>
      <div class="rnodes${pic.focusing ? ' focusing' : ''}">${nodes}</div></div>`;
    if (animate && !reduced()) $$('.redges .re', root).forEach((p) => { const l = p.getTotalLength(); p.style.strokeDasharray = p.classList.contains('two') || p.classList.contains('missed') ? '' : l; if (!p.style.strokeDasharray) return; p.animate([{ strokeDashoffset: l }, { strokeDashoffset: 0 }], { duration: 420, delay: Math.min(+p.style.getPropertyValue('--i') * 25, 300), easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' }).onfinish = () => { p.style.strokeDasharray = ''; }; });
    panel(); dock();
  }
  function nodeAria(c, pic) {
    const st = pic.node[c] ? [...pic.node[c]] : [];
    const words = { focus: 'in focus', n1: 'one step', n2: 'two steps', start: 'start', end: 'target', onpath: 'on a route', pick: 'your pick', hit: 'right', miss: 'missed', wrong: 'wrong' };
    return `${FG[c].name}, level ${FG[c].ox ?? 'none'}${st.length ? ': ' + st.map((s) => words[s]).join(', ') : ''}${degree(c) ? '' : ', no reactions in the course'}`;
  }
  function renderPhone(root, pic) {
    const lv = [4, 3, 2, 1, 0, null].filter((o) => A.fg.some((f) => (f.ox ?? null) === o));
    root.innerHTML = `<div class="rpanel" id="rpanel"></div><ul class="rlist">${lv.map((o) => `<li><p class="ph">level ${o == null ? '—' : o}</p><div class="rrow">${A.fg.filter((f) => (f.ox ?? null) === o).map((f) => {
      const st = pic.node[f.id] ? [...pic.node[f.id]].join(' ') : '', dim = pic.focusing && !pic.node[f.id] ? ' dim' : '';
      return `<button type="button" class="rn ${st}${degree(f.id) ? '' : ' none'}${dim}" data-act="rnode" data-c="${f.id}" aria-label="${esc(nodeAria(f.id, pic))}">${bd(f.short)}</button>`;
    }).join('')}</div></li>`).join('')}</ul>`;
    panel(); dock();
  }

  /* ---------------------------------------------------------------- the readout: what the state means, in words */
  const rxLine = (ids) => ids.map((id) => `<span class="rx1"><b>${esc(short(R[id] || { name: id }))}</b>${LX[id] && LX[id].above ? ` <span class="rg">${LX[id].above}</span>` : ''}</span>`).join('');
  function panel() {
    const el = phone() ? $('#rpanel') : $('#read'); if (!el) return;
    let h = '';
    const nm = (c) => `<b>${bd(FG[c].short)}</b>`;
    if (E.mode === 'explore') {
      if (!E.focus) h = `<p class="hd2">Routes</p><p>Every compound class has a fixed place: families across, oxidation level up. Click a class to draw ${E.dir === 'out' ? 'what it becomes' : 'what makes it'}: one step solid, two steps faint.</p><p class="sm">Arrows are the lexicon's example reactions, first class in to first class out. A class-level step is generic: check it fits your substrate.</p>`;
      else {
        const f = E.focus, one = nbr(f, E.dir), n2 = new Set(); one.forEach((c) => nbr(c, E.dir).forEach((d) => { if (d !== f && !one.includes(d)) n2.add(d); }));
        h = `<h2 class="rh2">${bd(FG[f].short)} <span class="c">${esc(FG[f].name)} · level ${FG[f].ox ?? '—'}</span></h2>
          <p class="hd2">${E.dir === 'out' ? 'Becomes, in one step' : 'Made from, in one step'} (${one.length})</p>
          ${one.length ? `<ul class="rsteps">${one.map((c) => `<li><span class="to">${E.dir === 'out' ? '→' : '←'} ${nm(c)}</span>${rxLine(E.dir === 'out' ? rxns(f, c) : rxns(c, f))}</li>`).join('')}</ul>` : `<p class="sm">Nothing in the lexicon ${E.dir === 'out' ? 'starts from' : 'makes'} this class.</p>`}
          ${SAME[f] && SAME[f].length && E.dir === 'out' ? `<p class="hd2">Keeps the class (${SAME[f].length})</p><ul class="rsteps"><li>${rxLine(SAME[f])}</li></ul>` : ''}
          <p class="sm">Two steps: ${n2.size ? [...n2].map((c) => bd(FG[c].short)).join(', ') : 'none'}.</p>
          <p class="racts"><button type="button" class="ctl" data-act="rgo" data-m="recall">Recall this from memory</button></p>`;
      }
    } else if (E.mode === 'route') {
      if (!E.from) h = `<p class="hd2">Route</p><p>Click the start class, then the target. Every path of up to three steps is drawn and listed.</p>`;
      else if (!E.to) h = `<p class="hd2">Route from ${nm(E.from)}</p><p>Now click the target. Classes one step away are marked.</p>`;
      else {
        const ps = classPaths(E.from, E.to);
        h = `<p class="hd2">${nm(E.from)} to ${nm(E.to)}: ${ps.length ? ps.length + ' route' + (ps.length === 1 ? '' : 's') + ' of up to three steps' : 'no route of up to three steps'}</p>
          ${ps.slice(0, MAXP).map((p, j) => `<div class="rpath" data-i="${j}" tabindex="0"><p class="rp">${p.map((c) => bd(FG[c].short)).join(' <span class="ar">→</span> ')}</p><ol>${p.slice(1).map((c, i) => `<li>${rxLine(rxns(p[i], c))}</li>`).join('')}</ol></div>`).join('')}
          ${ps.length > MAXP ? `<p class="sm">+${ps.length - MAXP} more three-step routes, not drawn.</p>` : ''}
          ${ps.length > 1 ? '<p class="sm">Point at a route to light it alone on the map.</p>' : ''}
          <p class="sm">Generic, at the class level: a route here is a sequence of course reactions, not a checked synthesis of a given target.</p>`;
      }
    } else if (E.mode === 'recall') {
      if (!E.focus) h = `<p class="hd2">Recall</p><p>Click a class, or take the next one due. Then click every class you think it ${E.dir === 'out' ? 'becomes' : 'is made from'} in one step, and check.</p><p class="racts"><button type="button" class="ctl" data-act="rnext">Next class due</button></p>`;
      else {
        const f = E.focus, truth = nbr(f, E.dir), hits = truth.filter((c) => E.picks.has(c)).length, wrong = [...E.picks].filter((c) => !truth.includes(c));
        h = `<h2 class="rh2">${bd(FG[f].short)} <span class="c">${esc(FG[f].name)}</span></h2><p>What can it ${E.dir === 'out' ? 'become' : 'be made from'} in one step? ${truth.length} class${truth.length === 1 ? '' : 'es'} in the course.</p>`;
        if (!E.checked) h += `<p class="sm">Picked: ${E.picks.size ? [...E.picks].map((c) => bd(FG[c].short)).join(', ') : 'none yet'}.</p><p class="racts"><button type="button" class="start" data-act="rcheck">Check</button></p>`;
        else h += `<p class="vd">${hits} of ${truth.length}${wrong.length ? `, ${wrong.length} wrong` : ''}.</p>
          ${truth.length ? `<ul class="rsteps">${truth.map((c) => `<li class="${E.picks.has(c) ? 'ok' : 'no'}"><span class="to">${E.picks.has(c) ? '✓' : 'missed'} ${nm(c)}</span>${rxLine(E.dir === 'out' ? rxns(f, c) : rxns(c, f))}</li>`).join('')}</ul>` : ''}
          ${wrong.length ? `<p class="sm">Not one step in the course: ${wrong.map((c) => bd(FG[c].short)).join(', ')}.</p>` : ''}
          <p class="racts"><button type="button" class="ctl" data-act="rnext">Next class due</button> <button type="button" class="ctl" data-act="rretry">Again</button></p>${histLine(f)}`;
      }
    }
    el.innerHTML = h;
  }
  function histLine(c) {
    const hs = REC()[recKey(c, E.dir)] || []; if (!hs.length) return '';
    return `<p class="sm">Your recalls of this class: ${hs.slice(-6).map((x) => `${x.hit}/${x.n}${x.wrong ? ' (' + x.wrong + ' wrong)' : ''}`).join(' · ')}.</p>`;
  }

  /* ---------------------------------------------------------------- the dock: one sentence, its words are the controls */
  function dock() {
    const t = $('#ticket'); if (!t) return;
    const mode = (m, w) => `<button type="button" class="ctl rmode${E.mode === m ? ' on' : ''}" data-act="rgo" data-m="${m}" aria-pressed="${E.mode === m}">${w}</button>`;
    const dir = E.mode === 'route' ? '' : `<span class="dot" aria-hidden="true">·</span><button type="button" class="ctl ord" data-act="rdir">${E.dir === 'out' ? 'what it becomes' : 'what makes it'}</button>`;
    const n = E.focus && E.mode === 'explore' ? practiceIds(E.focus).length : 0;
    t.innerHTML = `<p class="sent">${mode('explore', 'Explore')} / ${mode('route', 'route')} / ${mode('recall', 'recall')}${dir}</p>
      ${n ? `<button type="button" class="start" data-act="rpractise">Practise its ${n}</button>` : '<span></span>'}`;
  }
  // the reactions behind the focus: those that start from it (or make it), plus those that keep it
  const practiceIds = (c) => (E.dir === 'out' ? [...Object.values(OUT[c] || {}).flat(), ...(SAME[c] || [])] : Object.values(IN[c] || {}).flat());

  /* ---------------------------------------------------------------- actions */
  function enter() {
    if (E.on || S.mode !== 'map') return;
    E.on = true; S.mode = 'routes';
    $('#map').hidden = true; $('#routes').hidden = false; $('#app').classList.add('routing'); $$('.hint').forEach((h) => h.remove());
    renderTabs(); render(true);
    say('Routes: compound classes on a fixed grid. Click a class.');
  }
  function exit() {
    if (!E.on) return;
    E.on = false; S.mode = 'map';
    $('#routes').hidden = true; $('#map').hidden = false; $('#app').classList.remove('routing');
    $('#ticket').innerHTML = ''; X.renderMap(); refreshSel();
  }
  function renderTabs() {
    $$('.vw').forEach((b) => { const on = !E.on && b.dataset.v === S.view; b.setAttribute('aria-selected', on); b.style.setProperty('--m', on ? 1 : 0.15); });
    const t = $('.vw.rtab'); if (!t) return; // proto.js renderViews draws it
    t.setAttribute('aria-selected', E.on); t.style.setProperty('--m', E.on ? 1 : 0.15);
  }
  function clickNode(c) {
    if (E.mode === 'explore') { E.focus = E.focus === c ? null : c; render(); if (E.focus) say(`${FG[c].name}: ${nbr(c, E.dir).length} classes in one step.`); }
    else if (E.mode === 'route') {
      if (!E.from || (E.from && E.to)) { if (!endOK(c)) return say(`${FG[c].name} is a pseudo-class or overlay; pick a real class to start.`); E.from = c; E.to = null; }
      else if (c === E.from) E.from = null;
      else E.to = c;
      render();
      if (E.from && E.to) say(`${classPaths(E.from, E.to).length} routes from ${FG[E.from].name} to ${FG[E.to].name}.`);
    } else if (E.mode === 'recall') {
      if (!E.focus || E.checked) { startRecall(c); return; }
      if (c === E.focus) return;
      E.picks.has(c) ? E.picks.delete(c) : E.picks.add(c); render(false);
    }
  }
  function startRecall(c) { E.mode = 'recall'; E.focus = c; E.picks = new Set(); E.checked = false; render(); say(`Recall: what can ${FG[c].name} ${E.dir === 'out' ? 'become' : 'be made from'}? Click the classes, then check.`); }
  function check() {
    if (E.mode !== 'recall' || !E.focus || E.checked) return;
    E.checked = true;
    const truth = nbr(E.focus, E.dir), hit = truth.filter((c) => E.picks.has(c)).length, wrong = [...E.picks].filter((c) => !truth.includes(c)).length;
    const rec = REC(), k = recKey(E.focus, E.dir); (rec[k] ||= []).push({ t: Date.now(), n: truth.length, hit, wrong }); store.set('recall', rec);
    // class-map recall measures the graph, not one chunk: logged with kind 'map', which never moves chunk mastery
    if (window.Y2) window.Y2.log({ chunk: 'CM2031/map', item: `atlas/map/${E.focus}/${E.dir}`, kind: 'map', score: truth.length ? Math.max(0, hit - wrong) / truth.length : 1,
      stage: 2, err: hit === truth.length && !wrong ? null : 'recall', errBy: 'drill', answer: [...E.picks].join(' ') });
    render(); say(`${hit} of ${truth.length}${wrong ? ', ' + wrong + ' wrong' : ''}.`);
  }
  // next due: classes with at least two arrows this way; never tried first, then the weakest last score, then the oldest
  function nextDue() {
    const rec = REC(), cs = A.fg.map((f) => f.id).filter((c) => endOK(c) && nbr(c, E.dir).length >= 2 && c !== E.focus);
    const score = (c) => { const h = rec[recKey(c, E.dir)]; if (!h || !h.length) return [-1, 0]; const l = h[h.length - 1]; return [(l.hit - l.wrong) / Math.max(1, l.n), l.t]; };
    cs.sort((a, b) => { const x = score(a), y = score(b); return x[0] - y[0] || x[1] - y[1] || a.localeCompare(b); });
    if (cs.length) startRecall(cs[0]);
  }
  function practise() {
    const ids = practiceIds(E.focus); if (!ids.length) return;
    S.sel.clear(); ids.forEach((id) => S.sel.add(id));
    const v = 'fg'; exit();
    if (S.view !== v) setView(v); else refreshSel();
    say(`${ids.length} reactions selected. Start a session from the ticket.`);
  }

  /* ---------------------------------------------------------------- wiring */
  // capture phase: the route actions, and leaving routes before an arrangement word does its usual work
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'routes') { e.stopPropagation(); return E.on ? null : enter(); }
    if (a === 'view' && E.on) { exit(); return; }
    if (!E.on) return;
    const acts = { rnode: () => clickNode(b.dataset.c), rgo: () => {
        // the class in hand carries over: explore's focus or route's start
        const m = b.dataset.m, held = E.mode === 'route' ? E.from : E.focus;
        if (m === E.mode) return;
        if (m === 'recall' && held) return startRecall(held);
        E.mode = m; E.picks = new Set(); E.checked = false;
        if (m === 'route') { E.from = held && endOK(held) ? held : null; E.to = null; E.focus = null; } else { E.focus = held; E.from = E.to = null; }
        render();
      },
      rdir: () => { E.dir = E.dir === 'out' ? 'in' : 'out'; E.picks = new Set(); E.checked = false; render(); say(E.dir === 'out' ? 'What it becomes.' : 'What makes it.'); },
      rcheck: check, rnext: nextDue, rretry: () => startRecall(E.focus), rpractise: practise };
    if (acts[a]) { e.stopPropagation(); acts[a](); }
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || S.mode === 'q') return;
    if (e.target.matches && e.target.matches('input, textarea')) return;
    if (e.key === '5' && !E.on) { e.preventDefault(); e.stopPropagation(); enter(); return; }
    if (!E.on) return;
    if (/^[1-4]$/.test(e.key)) { exit(); return; } // session.js then switches the arrangement
    if (e.key === 'Escape') { e.stopPropagation(); if (E.focus || E.from) { E.focus = null; E.from = E.to = null; E.picks = new Set(); E.checked = false; render(); } else exit(); }
    if (e.key === 'Enter' && E.mode === 'recall' && E.focus && !E.checked && !(e.target.closest && e.target.closest('button'))) { e.preventDefault(); check(); }
  }, true);
  // pointing at a listed route lights that route alone
  const lightRoute = (j) => {
    const st = $('#routes .rstage'); if (!st) return;
    st.classList.toggle('one', j != null);
    $$('#routes [data-ps]').forEach((el) => el.classList.toggle('lit', j != null && el.dataset.ps.includes(' ' + j + ' ')));
  };
  ['pointerover', 'focusin'].forEach((ev) => document.addEventListener(ev, (e) => { if (!E.on || E.mode !== 'route') return; const r = e.target.closest && e.target.closest('.rpath'); lightRoute(r ? +r.dataset.i : null); }));
  let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (E.on) { render(false); } }, 200); });
  window.__atlasRoutes = { E, enter, exit, render, classPaths, nbr, check, nextDue, startRecall, clickNode, OUT, IN };
})();
