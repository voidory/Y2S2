/* Design B, Bench: the lattice kept as the toy front door, redrawn in ink. Each hexagon is a chunk; its six bonds
   close as mastery rises (thick ink), and a ring appears at the target. The scheduler's pick has a vermilion rim.
   The triage ring sits in the stage's corner as a drawn benzene with plain mono counters (no LCD); it reacts:
   a radical dot on a streak of three, a + after two misses, a halo after nine of ten. */
(function () {
  'use strict';
  const { D, MOD, $, $$, esc, rank, scopes, scopeWord, openMenu, say, TARGET, STAGES } = window.R6;
  const S = { code: 'CM2041', scope: 'all', n: 10, secs: 20, hover: null, game: null };
  const NUM = { 5: 'five', 10: 'ten', 20: 'twenty' };
  const R = 44, SQ3 = Math.sqrt(3);
  const center = (col, row) => [R * SQ3 * (col + 0.5 * (row & 1)) + R * SQ3 / 2 + 6, R * 1.5 * row + R + 34];
  const verts = (cx, cy, r) => [0, 1, 2, 3, 4, 5].map((i) => { const a = Math.PI / 180 * (60 * i - 90); return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
  const pts = (v) => v.map((p) => p.map((x) => x.toFixed(1)).join(',')).join(' ');
  let stage, read, dock;

  function layout(M) {
    const groups = []; M.chunks.forEach((c) => { const g = groups.find((x) => x.a === c.id[0]); g ? g.cs.push(c) : groups.push({ a: c.id[0], cs: [c] }); });
    const w = groups.length > 2 ? 3 : 4, pos = {};
    groups.forEach((g, gi) => g.cs.forEach((c, i) => { pos[c.id] = [gi * (w + 1) + (i % w), Math.floor(i / w)]; }));
    const C = groups.length * (w + 1), Rw = Math.max(...groups.map((g) => Math.ceil(g.cs.length / w)));
    return { pos, groups, C, Rw, w };
  }
  function hex(c, r, col, row, pick) {
    const [cx, cy] = center(col, row), v = verts(cx, cy, R - 4), s = c.s, m = s ? s.m : 0, bonds = s ? Math.round(m * 6) : 0;
    const arom = s && m >= TARGET && s.stage >= 2, playing = !!S.game;
    const edges = v.map((p, i) => { const q = v[(i + 1) % 6]; return `<line class="${i < bonds ? 'bd' : 'op'}" x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${q[0].toFixed(1)}" y2="${q[1].toFixed(1)}"/>`; }).join('');
        return `<g class="hx${r.out && !playing ? ' out' : ''}${pick && !playing ? ' pick' : ''}" data-a="hx" data-id="${c.id}" tabindex="0" role="button" aria-label="${c.id} ${esc(c.name)}${s ? ', ' + Math.round(m * 100) + ' percent' : ', untried'}">
      <polygon class="sh" points="${pts(v)}"/>${pick && !playing ? `<polygon class="rim" points="${pts(verts(cx, cy, R + 1))}"/>` : ''}${edges}
      ${arom ? `<circle class="ar" cx="${cx}" cy="${cy}" r="${R * 0.48}"/>` : ''}
      <text class="id" x="${cx}" y="${cy - (playing ? 8 : 2)}">${c.id}</text>${playing ? c.short.split('|').map((w, i) => `<text class="sn nm" x="${cx}" y="${cy + 8 + i * 11}">${esc(w)}</text>`).join('') : `<text class="sn" x="${cx}" y="${cy + 13}">${s ? Math.round(m * 100) + '%' : 'new'}</text>`}</g>`;
  }
  function home(st, rd, dk) { stage = st; read = rd; dock = dk; paint(); }
  function paint() {
    const M = MOD[S.code], Rk = rank(S.code, S.scope), by = Object.fromEntries(Rk.map((r) => [r.c.id, r])), pick = Rk.find((r) => !r.out);
    const L = layout(M), W = R * SQ3 * (L.C - 0.5) + 12, H = R * 1.5 * (L.Rw - 1) + 2 * R + 44;
    const labels = L.groups.map((g, gi) => { const [x] = center(gi * (L.w + 1), 0); const mk = g.cs.reduce((t, c) => t + c.marks, 0); return `<text class="al" x="${(x - R * SQ3 / 2).toFixed(1)}" y="14">${esc(M.areas[g.a])}<tspan class="mk"> ${mk} marks</tspan></text>`; }).join('');
    stage.innerHTML = `<div class="bn">
      <div class="bhead"><p class="mods">${D.modules.map((m) => `<button type="button" data-a="mod" data-code="${m.code}" aria-pressed="${m.code === S.code}">${m.word}</button>`).join('<span class="sl">/</span>')}</p>
        <div class="inst" aria-label="Triage instrument">${ring()}<p class="ctr"><span id="cl">${S.game ? S.game.left : S.secs}</span><small>seconds</small></p><p class="ctr"><span id="cr">${S.game ? S.game.score : '–'}</span><small>named</small></p></div></div>
      <svg class="lat" viewBox="0 0 ${W.toFixed(0)} ${H.toFixed(0)}" role="group" aria-label="${M.code} lattice">${labels}${M.chunks.map((c) => hex(c, by[c.id], ...L.pos[c.id], pick && pick.c.id === c.id)).join('')}</svg></div>`;
    readout(); ticket(pick);
  }
  function ring() {
    const g = S.game, st = !g ? 'calm' : g.done ? (g.score >= 9 ? 'arom' : 'calm') : g.miss >= 2 ? 'cat' : g.streak >= 3 ? 'rad' : 'calm';
    const inner = st === 'rad' ? '<circle class="dot" r="5"/>' : st === 'cat' ? '<path class="plus" d="M-8 0H8M0-8V8"/>' : '<circle class="in" r="12"/>';
    return `<button type="button" class="ring ${st}" data-a="${g && !g.done ? 'stop' : 'play'}" aria-label="${g && !g.done ? 'End the round' : 'Play a triage round'}"><svg viewBox="-36 -36 72 72" aria-hidden="true">${st === 'arom' ? `<polygon class="halo" points="${pts(verts(0, 0, 33))}"/>` : ''}<polygon class="hexa" points="${pts(verts(0, 0, 25))}"/>${inner}</svg><span>${{ calm: '', rad: 'radical', cat: 'unstable', arom: 'aromatic' }[st]}</span></button>`;
  }
  function readout() {
    if (S.game) { read.innerHTML = `<div class="stem" id="stem"></div><p class="sm">Tap the hexagon this belongs to; don't solve it. Triage measures selection, so it never moves mastery. Demo stems are the chunks' own descriptions; the app uses real question text.</p>`; stemPaint(); return; }
    const c = S.hover && MOD[S.code].chunks.find((x) => x.id === S.hover);
    if (!c) {
      const nx = rank(S.code, S.scope).find((r) => !r.out);
      read.innerHTML = `<h2>The bench</h2><p>Each hexagon is a chunk. Its bonds close as your mastery rises; a ring appears at the ${Math.round(TARGET * 100)}% target once you work independently.</p>
        <p>The vermilion rim is the scheduler's pick. Faded hexagons are outside the scope.</p>
        ${nx ? `<p class="hd2">Next up</p><p><a class="link" href="#/practise">Practise ${nx.c.id} ${esc(nx.c.name)} →</a></p>` : ''}
        <p class="hd2">Keys</p><p class="sm">1–5 pages · M module · P play</p>`; return;
    }
    const s = c.s;
    read.innerHTML = `<h2>${c.id} ${esc(c.name)}</h2><dl><dt>marks</dt><dd>${c.marks}</dd><dt>mastery</dt><dd>${s ? Math.round(s.m * 100) + '%' : 'untried'}</dd><dt>bonds</dt><dd>${s ? Math.round(s.m * 6) : 0} of 6</dd><dt>stage</dt><dd>${s ? STAGES[s.stage] : '–'}</dd>${s && s.err ? `<dt>last error</dt><dd>${s.err}</dd>` : ''}<dt>in</dt><dd>${c.scope.join(', ')}</dd></dl><p><a class="link" href="#/practise">Practise ${c.id} →</a></p>`;
  }
  function ticket() {
    if (S.game && !S.game.done) { dock.innerHTML = `<div class="ticket"><p class="sent">Question ${S.game.i + 1} of ${S.game.qs.length}: tap its chunk.</p><button type="button" class="start" data-a="stop" style="background:var(--ink)">End round</button></div>`; return; }
    dock.innerHTML = `<div class="ticket"><p class="sent">Name the chunk of <span class="w" data-a="n">${NUM[S.n]}</span> questions, <span class="w" data-a="secs">${S.secs} seconds</span> each, from <span class="w" data-a="scope">${esc(scopeWord(S.code, S.scope))}</span>.</p>
      <button type="button" class="start" data-a="play"><span class="tri"></span>${S.game ? 'Again' : 'Play'} <span class="kc" style="color:inherit;border-color:currentColor">P</span></button></div>`;
  }
  /* triage round */
  function play() {
    const M = MOD[S.code], pool = M.chunks.filter((c) => R6.inScope(c, S.scope));
    const qs = Array.from({ length: S.n }, () => pool[Math.floor(Math.random() * pool.length)]);
    S.game = { qs, i: 0, score: 0, streak: 0, miss: 0, left: S.secs, done: false, say: '' };
    clearInterval(S.timer); S.timer = setInterval(tick, 1000); paint();
  }
  function tick() { const g = S.game; if (!g || g.done) return clearInterval(S.timer); g.left--; const el = $('#cl'); if (el) el.textContent = g.left; if (g.left <= 0) answer(null); }
  function answer(id) {
    const g = S.game, want = g.qs[g.i].id, ok = id === want;
    if (ok) { g.score++; g.streak++; g.miss = 0; } else { g.streak = 0; g.miss++; }
    g.say = ok ? 'Right.' : id ? `It was ${want}, ${g.qs[g.i].name}.` : `Time: it was ${want}.`;
    g.i++; g.left = S.secs;
    if (g.i >= g.qs.length) { g.done = true; clearInterval(S.timer); }
    paint(); say(g.say);
  }
  function stemPaint() {
    const el = $('#stem'), g = S.game; if (!el || !g) return;
    if (g.done) { el.innerHTML = `<p class="sq">${g.score} of ${g.qs.length} named.</p><p class="ss">${g.score >= 9 ? 'Aromatic.' : 'Play again, or practise the ones you missed.'}</p>`; return; }
    const c = g.qs[g.i];
    el.innerHTML = `<p class="sc">${g.i + 1} / ${g.qs.length}</p><p class="sq">${esc(stemOf(c))}</p><p class="ss">${esc(g.say || 'Tap the chunk this belongs to.')}</p>`;
  }
  const stemOf = (c) => D.blurbs[c.id] || c.name;
  document.addEventListener('click', (e) => {
    if (document.body.dataset.page !== 'home') return;
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'mod') { if (S.game) return; S.code = b.dataset.code; S.scope = 'all'; paint(); }
    else if (a === 'hx') { if (S.game && !S.game.done) answer(b.dataset.id); else { S.hover = b.dataset.id; readout(); } }
    else if (a === 'play') play();
    else if (a === 'stop') { clearInterval(S.timer); S.game = null; paint(); }
    else if (a === 'scope') openMenu(b, scopes(S.code), S.scope, (v) => { S.scope = v; paint(); });
    else if (a === 'n') openMenu(b, [['5', 'five'], ['10', 'ten'], ['20', 'twenty']], String(S.n), (v) => { S.n = +v; paint(); });
    else if (a === 'secs') openMenu(b, [['10', '10 seconds', 'exam triage pace'], ['20', '20 seconds'], ['30', '30 seconds']], String(S.secs), (v) => { S.secs = +v; paint(); });
  });
  document.addEventListener('mouseover', (e) => { if (document.body.dataset.page !== 'home' || S.game) return; const g = e.target.closest('.hx'); const id = g ? g.dataset.id : null; if (id !== S.hover) { S.hover = id; readout(); } });
  window.addEventListener('hashchange', () => { if (S.game) { clearInterval(S.timer); S.game = null; } });
  R6.shell({ homeWord: 'bench', home, key: (e) => { if (e.key === 'm' && !S.game) { S.code = S.code === 'CM2041' ? 'CM2031' : 'CM2041'; paint(); } else if (e.key === 'p') play(); } });
})();
