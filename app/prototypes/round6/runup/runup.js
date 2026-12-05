/* Design C, Run-up: home is organised by the assessments ahead. A time ruler runs from today to the final; each
   assessment is an ink rule, its mock (7 days before, decision 5) a hairline. Below, one column per assessment lists
   the chunks it covers, each with a mastery stroke against the target tick. Choosing a column sets the scope.
   Dates are last year's until calendar.json has this year's, and say so. */
(function () {
  'use strict';
  const { D, MOD, $, $$, esc, rank, scopes, scopeWord, openMenu, say, TARGET, STAGES, assessments } = window.R6;
  const S = { code: 'CM2041', scope: null, hover: null, order: 'sched' };
  const DAY = 864e5, NOW = D.now;
  const fmt = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const ORD = [['sched', 'in the scheduler’s order'], ['weak', 'weakest first'], ['inter', 'interleaved']];
  let stage, read, dock;
  const A = () => assessments(S.code).map((a) => ({ ...a, t: Date.parse(a.when) })).sort((x, y) => x.t - y.t);
  function home(st, rd, dk) { stage = st; read = rd; dock = dk; if (!S.scope) S.scope = A().find((a) => a.t > NOW).id; paint(); }
  function paint() {
    const M = MOD[S.code], as = A(), end = as[as.length - 1].t + 0.12 * (as[as.length - 1].t - NOW), span = end - NOW;
    const x = (t) => (100 * (t - NOW) / span).toFixed(2) + '%';
    const months = []; for (let d = new Date(NOW); d.getTime() < end; d.setMonth(d.getMonth() + 1, 1)) months.push(new Date(d.getFullYear(), d.getMonth(), 1).getTime());
    const Rk = rank(S.code, S.scope), pick = Rk.find((r) => !r.out);
    stage.innerHTML = `<div class="ru">
      <p class="mods">${D.modules.map((m) => `<button type="button" data-a="mod" data-code="${m.code}" aria-pressed="${m.code === S.code}">${m.word}</button>`).join('<span class="sl">/</span>')}<span class="ph">* dates are placeholders until this year's are set</span></p>
      <div class="ruler" aria-hidden="true">
        ${months.filter((t) => t > NOW).map((t) => `<span class="mo" style="left:${x(t)}">${new Date(t).toLocaleDateString('en-GB', { month: 'short' })}</span>`).join('')}
        <span class="today" style="left:0">today</span>
        ${as.map((a) => `<span class="mock" style="left:${x(a.t - 7 * DAY)}" title="mock ${a.id}"></span><span class="as${a.id === S.scope ? ' on' : ''}" style="left:${x(a.t)}"><b>${a.id === 'final' ? 'Final' : a.id}</b></span>`).join('')}
      </div>
      <div class="cols" style="--n:${as.length}">${as.map((a) => col(a, M, pick)).join('')}</div></div>`;
    readout(); ticket(pick);
  }
  function col(a, M, pick) {
    const cs = M.chunks.filter((c) => c.scope.includes(a.id)).sort((p, q) => q.marks - p.marks);
    const below = cs.filter((c) => !c.s || c.s.m < TARGET).length, days = Math.round((a.t - NOW) / DAY), mk = cs.reduce((t, c) => t + c.marks, 0);
    return `<section class="col${a.id === S.scope ? ' on' : ''}"><button type="button" class="chd" data-a="as" data-id="${a.id}" aria-pressed="${a.id === S.scope}">
        <span class="an">${a.id === 'final' ? 'Final' : a.id}</span><span class="ad">${fmt(a.t)}${a.placeholder ? '*' : ''} · ${days} days</span>
        <span class="ab"><b>${below}</b> of ${cs.length} chunks below target · mock ${fmt(a.t - 7 * DAY)}</span></button>
      <ol>${cs.map((c) => { const m = c.s ? c.s.m : 0; return `<li><button type="button" class="row${pick && pick.c.id === c.id && a.id === S.scope ? ' pick' : ''}" data-a="row" data-id="${c.id}" style="--m:${m}">
        <span class="id">${c.id}</span><span class="nm">${esc(c.name)}</span><span class="mk">${c.marks}</span>
        <span class="bar" aria-hidden="true"><i style="width:${(m * 100).toFixed(0)}%"></i><u style="left:${TARGET * 100}%"></u></span></button></li>`; }).join('')}</ol></section>`;
  }
  function readout() {
    const c = S.hover && MOD[S.code].chunks.find((x) => x.id === S.hover);
    if (!c) {
      read.innerHTML = `<h2>The run-up</h2><p>Columns are the assessments ahead, each with the chunks past papers show it covers. The stroke under each chunk is your mastery; the tick is the ${Math.round(TARGET * 100)}% target.</p>
        <p>Choose a column to aim practice at it. The ▸ marks the scheduler's pick for that column.</p>
        <p>Hairlines on the ruler are the mocks, seven days before each assessment, on the held-out papers.</p>
        <p class="sm">* Placeholder dates. CM2031's CAs sit where last year's did; the rest are guesses from the notes' months. Real dates go in calendar.json once the semester starts.</p>
        <p class="hd2">Keys</p><p class="sm">1–5 pages · M module · ← → assessment · S start</p>`; return;
    }
    const s = c.s;
    read.innerHTML = `<h2>${c.id} ${esc(c.name)}</h2><dl><dt>marks</dt><dd>${c.marks}</dd><dt>mastery</dt><dd>${s ? Math.round(s.m * 100) + '%' : 'untried'}</dd><dt>stage</dt><dd>${s ? STAGES[s.stage] : '–'}</dd><dt>last</dt><dd>${s ? (s.days ? s.days + ' d ago' : 'today') : '–'}</dd>${s && s.err ? `<dt>last error</dt><dd>${s.err}</dd>` : ''}<dt>in</dt><dd>${c.scope.join(', ')}</dd></dl>`;
  }
  function ticket(pick) {
    const a = A().find((x) => x.id === S.scope), days = Math.round((a.t - NOW) / DAY);
    dock.innerHTML = `<div class="ticket"><p class="sent">Aim at <span class="w" data-a="pickas">${a.id === 'final' ? 'the final' : a.id}</span><span class="nx">, ${days} days away,</span> <span class="w" data-a="ord">${ORD.find((o) => o[0] === S.order)[1]}</span>${pick ? `<span class="nx">: first ${esc(pick.c.name)}</span>` : ''}.</p>
      <a class="start" href="#/practise"><span class="tri"></span>Start <span class="kc" style="color:inherit;border-color:currentColor">S</span></a></div>`;
  }
  const setAs = (id) => { S.scope = id; paint(); say(`Aiming at ${id}.`); };
  document.addEventListener('click', (e) => {
    if (document.body.dataset.page !== 'home') return;
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'mod') { S.code = b.dataset.code; S.scope = A().find((x) => x.t > NOW).id; paint(); }
    else if (a === 'as') setAs(b.dataset.id);
    else if (a === 'row') { S.hover = b.dataset.id; readout(); }
    else if (a === 'pickas') openMenu(b, A().map((x) => [x.id, x.id === 'final' ? 'the final' : x.id, `${fmt(x.t)}${x.placeholder ? ' (placeholder date)' : ''}`]), S.scope, setAs);
    else if (a === 'ord') openMenu(b, ORD, S.order, (v) => { S.order = v; paint(); });
  });
  document.addEventListener('mouseover', (e) => { if (document.body.dataset.page !== 'home') return; const b = e.target.closest('.row'); const id = b ? b.dataset.id : null; if (id !== S.hover) { S.hover = id; readout(); } });
  R6.shell({ homeWord: 'run-up', home, key: (e) => {
    const as = A(), i = as.findIndex((x) => x.id === S.scope);
    if (e.key === 'm') { S.code = S.code === 'CM2041' ? 'CM2031' : 'CM2041'; S.scope = A().find((x) => x.t > NOW).id; paint(); }
    else if (e.key === 'ArrowRight' && i < as.length - 1) setAs(as[i + 1].id);
    else if (e.key === 'ArrowLeft' && i > 0) setAs(as[i - 1].id);
    else if (e.key === 's') location.hash = '#/practise';
  } });
})();
