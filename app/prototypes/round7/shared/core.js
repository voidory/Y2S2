/* Round 6 shared core: data access, the scheduler's ranking (same formula as app/src/model.js, on sample progress),
   sentence menus, and the practice and log screens that all three shell designs share. Exposes window.R6. */
(function () {
  'use strict';
  const D = window.D6;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const MOD = Object.fromEntries(D.modules.map((m) => [m.code, m]));
  const TARGET = 0.85;
  const STAGES = ['worked', 'guided', 'independent', 'timed'];
  const ERR = { selection: 'picked the wrong method or chunk', execution: 'right method, a slip in algebra, arithmetic or drawing', recall: 'forgot a formula, reagent or fact', explanation: 'reasoning incomplete or a link missing', time: 'right, but too slow for exam pace' };
  const say = (t) => { const l = $('#live'); if (l) { l.textContent = ''; requestAnimationFrame(() => { l.textContent = t; }); } };

  // scope: 'all' | 'CA1' | 'CA2' | 'final' | 'area:X'
  const inScope = (c, scope) => !scope || scope === 'all' || (scope.startsWith('area:') ? c.id.startsWith(scope.slice(5)) : (c.scope || []).includes(scope));
  // priority as in model.js: marks weight × (gap to target + uncertainty) × overdue
  function rank(code, scope = 'all') {
    const m = MOD[code], max = Math.max(...m.chunks.map((c) => c.marks));
    return m.chunks.map((c) => {
      const s = c.s, mm = s ? s.m : 0.5, conf = s ? s.n / (s.n + 3) : 0, due = s ? 1 + Math.min(2, s.days / 4) : 1;
      const p = inScope(c, scope) ? Math.sqrt(c.marks / max) * (Math.max(0, TARGET - mm) + 0.25 * (1 - conf)) * due * (s && s.err ? 1.2 : 1) : -1;
      return { key: `${code}/${c.id}`, code, c, p, out: !inScope(c, scope) };
    }).sort((a, b) => b.p - a.p);
  }
  const next = (code, scope) => rank(code, scope).find((r) => !r.out) || null;
  function scopes(code) {
    const m = MOD[code], o = [['all', 'everything', 'every chunk']];
    ['CA1', 'CA2', 'final'].forEach((k) => { if (m.chunks.some((c) => c.scope.includes(k))) o.push([k, k === 'final' ? 'the final' : k, `${m.chunks.filter((c) => c.scope.includes(k)).length} chunks, from the audits`]); });
    Object.entries(m.areas).forEach(([a, n]) => o.push([`area:${a}`, n.toLowerCase().replace(/^ito/, 'Ito').replace(/^qiao/, 'Qiao'), `the ${a} chunks`]));
    return o;
  }
  const scopeWord = (code, s) => (scopes(code).find((x) => x[0] === s) || scopes(code)[0])[1];
  // assessments with a date to show: the real date if set, else a PLACEHOLDER. Only CM2031's CA dates follow last year
  // (week 5; 7 Apr). CM2041's follow its notes' months (CA1 Feb, CA2 Apr); both finals are guesses. All are labelled.
  const LAST = { 'CM2031/CA1': '2027-02-08', 'CM2031/CA2': '2027-04-06', 'CM2031/final': '2027-05-04', 'CM2041/CA1': '2027-02-15', 'CM2041/CA2': '2027-04-12', 'CM2041/final': '2027-05-07' };
  const assessments = (code) => D.calendar.assessments.filter((a) => a.module === code).map((a) => ({ ...a, when: a.date || LAST[`${code}/${a.id}`], placeholder: !a.date }));

  /* ---- sentence menus: the words are the controls */
  let menuEl = null, menuFor = null;
  function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; if (menuFor) menuFor.setAttribute('aria-expanded', 'false'); menuFor = null; } }
  function openMenu(btn, opts, cur, onPick) {
    if (menuFor === btn) return closeMenu();
    closeMenu();
    const m = document.createElement('div'); m.className = 'menu'; m.setAttribute('role', 'menu');
    m.innerHTML = opts.map(([v, l, note]) => `<button type="button" role="menuitemradio" aria-checked="${v === cur}" data-v="${esc(v)}">${l}${note ? `<small>${note}</small>` : ''}</button>`).join('');
    document.body.appendChild(m); menuEl = m; menuFor = btn; btn.setAttribute('aria-expanded', 'true');
    const b = btn.getBoundingClientRect(), up = b.top > innerHeight / 2;
    m.style.left = Math.max(8, Math.min(b.left, innerWidth - m.offsetWidth - 8)) + 'px';
    if (up) m.style.bottom = (innerHeight - b.top + 6) + 'px'; else m.style.top = (b.bottom + 6) + 'px';
    m.addEventListener('click', (e) => { const x = e.target.closest('button'); if (!x) return; e.stopPropagation(); const v = x.dataset.v; closeMenu(); onPick(v); btn.focus(); });
    m.addEventListener('keydown', (e) => {
      const it = $$('button', m), i = it.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); it[(i + 1) % it.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); it[(i - 1 + it.length) % it.length].focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); closeMenu(); btn.focus(); }
    });
    ($('[aria-checked="true"]', m) || $('button', m)).focus();
  }
  document.addEventListener('click', (e) => { if (menuEl && !e.target.closest('.menu') && e.target !== menuFor) closeMenu(); });

  /* ---- practice: a two-question sample session (one real CM2041 numeric item, one real CM2031 product drill) */
  const SHAFT = '<svg viewBox="0 0 200 14" preserveAspectRatio="none" aria-hidden="true"><path d="M0 7H188"/><path class="hd" d="M200 7 186 1V13Z"/></svg>';
  const num = (s) => parseFloat(String(s).replace('−', '-').replace(/\s/g, '').replace(/[×x]10\^?/i, 'e'));
  const P = { qs: ['num', 'self'], i: 0, res: [], t0: 0, timer: null, st: {} };
  function chunkOf(key) { const [code, id] = key.split('/'); return MOD[code].chunks.find((c) => c.id === id); }
  function practice(host, read, dock, opts = {}) {
    P.host = host; P.read = read; P.dock = dock; P.opts = opts; P.i = 0; P.res = [];
    renderQ();
  }
  function renderQ() {
    const q = P.qs[P.i], it = q === 'num' ? D.items.num : D.items.self, c = chunkOf(it.chunk), st = (P.st = { phase: 'ask', err: null, open: {} });
    const stage = c.s ? c.s.stage : 0;
    P.t0 = Date.now(); clearInterval(P.timer);
    P.host.innerHTML = `<div class="pv">
      <div class="ptop"><button type="button" class="back" data-p="back">← ${esc(P.opts.backLabel || 'Back')} <span class="kc">Esc</span></button>
        <ol class="qline" aria-label="Session progress">${P.qs.map((_, i) => `<li class="${i < P.i ? 'done' + (P.res[i] ? '' : ' x') : i === P.i ? 'now' : ''}"></li>`).join('')}</ol>
        <span class="clock" id="clock">0:00</span></div>
      <div class="phead" style="--m:${c.s ? c.s.m : 0}"><span class="code">${it.chunk.split('/')[1]}</span><h2 class="fn">${esc(c.name)}</h2>
        <p class="stagew" role="group" aria-label="Stage">${STAGES.map((s, i) => `<button type="button" aria-pressed="${i === stage}">${s}</button>`).join('<span class="sl">/</span>')}</p>
        <p class="fa">${it.marks} mark${it.marks > 1 ? 's' : ''} · ${q === 'num' ? 'Claude-written item' : 'Claude-written drill'}</p></div>
      ${P.opts.plan ? `<p class="plan"><b>${esc(P.opts.plan.label)}</b>: ${esc(P.opts.plan.plan)}. <span>Set up by Stats; the questions below are the prototype's two samples.</span></p>` : ''}
      <div class="pbody" id="pbody"></div></div>`;
    paintBody();
    P.timer = setInterval(() => { const el = $('#clock'); if (!el) return clearInterval(P.timer); const s = Math.round((Date.now() - P.t0) / 1000); el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; el.classList.toggle('over', s > it.marks * 36); }, 1000);
  }
  function paintBody() {
    const q = P.qs[P.i], st = P.st, b = $('#pbody');
    if (q === 'num') {
      const it = D.items.num;
      b.innerHTML = `<p class="prompt">${it.prompt}</p>${st.phase === 'ask' ? '' : resultNum()}`;
      P.read.innerHTML = `<h2>Help, if you need it</h2><p class="sm">Opening one is fine: the attempt is logged at the stage you used.</p>
        ${[['hint', 'Hint', it.hint], ['step', 'Intermediate step', `${it.steps[0].label} = ${it.steps[0].value} ${it.steps[0].unit}`], ['worked', 'Worked solution', it.worked]].map(([k, l, h]) => `<button type="button" class="reveal" data-p="open" data-k="${k}" aria-expanded="${!!st.open[k]}">${l}</button><div class="rv"${st.open[k] ? '' : ' hidden'}>${h}</div>`).join('')}
        <p class="hd2">How it is marked</p><p class="sm">${it.sf} significant figures; a wrong number of figures costs one mark (the CM2041 rule).</p>`;
      P.dock.innerHTML = st.phase === 'ask'
        ? `<form class="ticket" data-p="check"><label class="answer"><span>Answer</span><input id="ans" inputmode="decimal" autocomplete="off" spellcheck="false" aria-label="Your answer"><span class="unit">${it.unit}</span></label><button class="start" type="submit">Check <span class="kc" style="color:inherit;border-color:currentColor">Enter</span></button></form>`
        : nextDock();
      const inp = $('#ans'); if (inp) inp.focus({ preventScroll: true });
    } else {
      const it = D.items.self, shown = st.phase !== 'ask';
      b.innerHTML = `<p class="prompt">Draw the product on paper, then reveal it.</p>
        <div class="rx">${it.r.join('')}<div class="arrow"><div class="above">${it.above}</div>${SHAFT}</div>${shown ? it.p.join('') : '<div class="blank">your product, on paper</div>'}</div>
        ${shown ? `<div class="diag"><h3>${it.name}: ${it.change}</h3><p>${it.rule}</p><p class="sm" style="color:var(--grey);font-size:13px">Seen in ${it.seen.map(esc).join(', ')}.</p></div>` : ''}
        ${st.phase === 'mark' || st.phase === 'done' ? errHTML() : ''}`;
      P.read.innerHTML = `<h2>${it.name}</h2><p class="sm">${it.author}.</p><p class="hd2">Mark yourself</p><p>Right skeleton and the right new group: had it. Anything else: missed it, then say why.</p>`;
      P.dock.innerHTML = st.phase === 'ask' ? `<div class="ticket"><p class="sent">Drawn it?</p><button type="button" class="start" data-p="reveal">Reveal <span class="kc" style="color:inherit;border-color:currentColor">Space</span></button></div>`
        : st.phase === 'self' ? `<div class="ticket"><p class="sent">Did you have it?</p><button type="button" class="start" data-p="had" style="background:var(--ink)">Had it <span class="kc" style="color:inherit;border-color:currentColor">1</span></button><button type="button" class="start" data-p="missed" style="background:var(--ink)">Missed it <span class="kc" style="color:inherit;border-color:currentColor">2</span></button></div>`
        : nextDock();
    }
  }
  function resultNum() {
    const it = D.items.num, st = P.st, v = num(st.val), a = num(it.answer);
    const ok = Math.abs(v - a) <= Math.abs(a) * 0.005;
    const slip = ok ? null : it.slips.find((s) => Math.abs(v - num(s.number)) <= Math.abs(num(s.number)) * 0.01);
    st.ok = ok; if (slip && !st.err && st.slipOk !== false) st.err = slip.err;
    return `<p class="verdict${ok ? '' : ' no'}">${ok ? `Right: ${it.answer} ${it.unit}. ${it.marks} of ${it.marks}.` : `Not right: you wrote ${esc(st.val)} ${it.unit}.`}</p>
      ${slip && st.slipOk !== false ? `<div class="diag"><h3>Your number fits a slip</h3><p>${slip.label}.</p><div>${slip.fix}</div><p><button type="button" class="link" data-p="notslip">Not this one</button></p></div>`
        : !ok ? `<div class="diag"><h3>No slip I know gives this number</h3><p>Compare with the worked solution in the right column.</p></div>` : ''}
      ${ok ? '' : errHTML()}`;
  }
  function errHTML() {
    const st = P.st;
    return `<p class="errs">What went wrong? ${Object.keys(ERR).map((k) => `<button type="button" data-p="err" data-e="${k}" aria-pressed="${st.err === k}">${k}</button>`).join('<span class="sl"> / </span>')}</p><p class="errhint">${st.err ? ERR[st.err] : ''}</p>`;
  }
  function nextDock() {
    const last = P.i === P.qs.length - 1, need = P.qs[P.i] === 'num' ? !P.st.ok && !P.st.err : P.st.phase === 'mark' && !P.st.err;
    return `<div class="ticket"><p class="sent">${need ? 'Name the error, then log it.' : 'Logged to the one attempt log.'}</p><button type="button" class="start" data-p="next"${need ? ' disabled style="opacity:.35"' : ''}>${last ? 'Results' : 'Next'} <span class="kc" style="color:inherit;border-color:currentColor">Enter</span></button></div>`;
  }
  function advance() {
    const st = P.st, q = P.qs[P.i];
    if ((q === 'num' && !st.ok && !st.err) || (q === 'self' && st.phase === 'mark' && !st.err)) return say('Name the error first.');
    P.res[P.i] = q === 'num' ? st.ok : st.phase === 'done' && !st.err;
    if (P.i < P.qs.length - 1) { P.i++; renderQ(); return; }
    clearInterval(P.timer);
    const right = P.res.filter(Boolean).length;
    P.host.innerHTML = `<div class="pv"><div class="ptop"><button type="button" class="back" data-p="back">← ${esc(P.opts.backLabel || 'Back')}</button><ol class="qline">${P.qs.map((_, i) => `<li class="done${P.res[i] ? '' : ' x'}"></li>`).join('')}</ol><span></span></div>
      <div class="pbody"><p class="verdict">${right} of ${P.qs.length}.</p><p class="prompt" style="font-size:var(--t3)">Both attempts are in the log with their error class. In the app, the scheduler now re-ranks the chunks: a repeated error class pulls its chunk forward.</p></div></div>`;
    P.dock.innerHTML = `<div class="ticket"><p class="sent">Again with the misses only?</p><button type="button" class="start" data-p="again"><span class="tri"></span>Again</button></div>`;
    P.read.innerHTML = '<h2>Session</h2><p class="sm">Sample session: one real CM2041 item and one real CM2031 drill.</p>';
  }
  function onClick(e) {
    const b = e.target.closest('[data-p]'); if (!b || !P.host || !P.host.contains(b) && !P.dock.contains(b) && !P.read.contains(b)) return;
    const a = b.dataset.p, st = P.st;
    if (a === 'back') { clearInterval(P.timer); P.opts.onBack && P.opts.onBack(); }
    else if (a === 'open') { st.open[b.dataset.k] = !st.open[b.dataset.k]; b.setAttribute('aria-expanded', st.open[b.dataset.k]); b.nextElementSibling.hidden = !st.open[b.dataset.k]; }
    else if (a === 'reveal') { st.phase = 'self'; paintBody(); }
    else if (a === 'had') { st.phase = 'done'; paintBody(); }
    else if (a === 'missed') { st.phase = 'mark'; paintBody(); }
    else if (a === 'err') { st.err = b.dataset.e; if (P.qs[P.i] === 'self') st.phase = 'mark'; paintBody(); }
    else if (a === 'notslip') { st.slipOk = false; st.err = null; paintBody(); }
    else if (a === 'next') advance();
    else if (a === 'again') { P.i = 0; P.res = []; renderQ(); }
  }
  document.addEventListener('click', onClick);
  document.addEventListener('submit', (e) => { if (e.target.dataset.p !== 'check') return; e.preventDefault(); const v = $('#ans').value.trim(); if (!v) return say('Type an answer first.'); P.st.val = v; P.st.phase = 'mark'; paintBody(); });
  function practiceKey(e) {
    if (!P.host || !P.host.isConnected || !$('.pv', P.host)) return false;
    if (e.target.matches && e.target.matches('input')) return false;
    const st = P.st, q = P.qs[P.i];
    if (e.key === 'Escape') { $('[data-p="back"]', P.host).click(); return true; }
    if (q === 'self' && st.phase === 'ask' && e.key === ' ') { e.preventDefault(); st.phase = 'self'; paintBody(); return true; }
    if (q === 'self' && st.phase === 'self' && (e.key === '1' || e.key === '2')) { st.phase = e.key === '1' ? 'done' : 'mark'; paintBody(); return true; }
    if (e.key === 'Enter' && st.phase !== 'ask') { advance(); return true; }
    return false;
  }

  /* ---- log: grouped by day; the error classes are the filter, set as a sentence */
  const LG = { f: null };
  function log(host, read) {
    const rows = D.log.filter((a) => !LG.f || a.err === LG.f).sort((a, b) => b.t - a.t);
    const n = (k) => D.log.filter((a) => a.err === k).length;
    const lost = D.log.filter((a) => a.score < 1).length;
    const days = new Map();
    rows.forEach((a) => { const d = new Date(a.t).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); if (!days.has(d)) days.set(d, []); days.get(d).push(a); });
    host.innerHTML = `<div class="lg">
      <p class="errsum">${lost} of ${D.log.length} attempts lost marks: ${Object.keys(ERR).map((k) => `<button type="button" data-l="${k}" aria-pressed="${LG.f === k}"><b>${n(k)}</b> ${k}</button>`).join(', ')}.</p>
      ${[...days].map(([d, list]) => `<h3 class="day">${d}</h3><ol>${list.map((a) => { const c = chunkOf(a.chunk); return `<li style="--m:${c.s ? c.s.m : 0}">
        <span class="tm">${new Date(a.t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span><span class="cd">${a.chunk.split('/')[1]}</span>
        <span class="nm">${esc(a.name)}</span><span class="sc">${Math.round(a.score * a.marks * 10) / 10} of ${a.marks}</span>
        <span class="er">${a.err ? `<b>${a.err}</b>` : ''}</span><span class="src${a.src === 'triage' ? ' tri' : ''}">${a.src}${a.src === 'triage' ? ' (no mastery)' : ''}</span><span class="sec">${Math.floor(a.secs / 60)}:${String(a.secs % 60).padStart(2, '0')}</span></li>`; }).join('')}</ol>`).join('')}
    </div>`;
    read.innerHTML = `<h2>The error log</h2><p>Every attempt from every view: practice, Atlas, Forms and triage. Click an error class to filter.</p>
      <p class="hd2">Rule</p><p>No repeat errors. A class that appears twice in a row on a chunk pulls that chunk forward in the scheduler.</p>
      <p><a class="link" href="#" data-l="csv">Download errors.csv</a></p><p class="sm">Sample data.</p>`;
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-l]'); if (!b) return; e.preventDefault(); if (b.dataset.l === 'csv') return say('In the app this downloads errors.csv.'); LG.f = LG.f === b.dataset.l ? null : b.dataset.l; if (R6.onLog) R6.onLog(); });

  const R6 = { D, MOD, $, $$, esc, rank, next, scopes, scopeWord, inScope, assessments, openMenu, closeMenu, practice, practiceKey, log, say, TARGET, STAGES, chunkOf };
  window.R6 = R6;
})();
