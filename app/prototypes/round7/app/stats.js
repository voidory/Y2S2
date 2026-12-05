/* Round 7 Stats: built on the log. Top: the patterns the detectors found, each with its evidence and one fix.
   Below: Run-up's mastery columns, one per assessment, under a time ruler. The dock sentence holds the thresholds:
   nothing is looked for until the log has `minTotal` attempts, and each comparison needs `minSide` on each side. */
(function () {
  'use strict';
  const { D, MOD, $, esc, openMenu, say, TARGET, assessments } = window.R6;
  const { mark, when } = window.Detect;
  const DAY = 864e5;
  const CUTW = { days3: 'the first three days', week1: 'the first week', week2: 'the first two weeks', all: 'all three weeks' };
  const S = { code: 'CM2041' };
  let stage, read, dock, F;
  const code = (k) => k.split('/')[1];
  const nm = (k) => { const [m, id] = k.split('/'); return MOD[m].chunks.find((c) => c.id === id).name; };

  function Stats(st, rd, dk) { stage = st; read = rd; dock = dk; paint(); }
  function paint() {
    ST.applyMastery(); F = ST.findings(); ST.refresh();
    stage.innerHTML = `<div class="sx">${findings()}${runup()}</div>`;
    side(); ticket();
  }
  function findings() {
    if (!F.active) {
      const pct = Math.min(100, 100 * F.total / F.need);
      return `<section class="warm"><p class="big">Not looking yet: <b>${F.total}</b> of ${F.need} attempts.</p>
        <div class="meter" aria-hidden="true"><i style="width:${pct}%"></i></div>
        <p class="sm">Below ${F.need} attempts, a pattern is more likely to be chance than you. Keep practising; patterns appear here once there is enough to go on.</p></section>`;
    }
    if (!F.flags.length) return `<section class="warm"><p class="big">Watching ${F.total} attempts. <b>No patterns</b> yet.</p><p class="sm">Each pattern needs ${F.o.minSide} attempts on each side of its comparison on one chunk. The list on the right says what each one waits for.</p></section>`;
    return `<section class="fl"><p class="big"><b>${F.flags.length}</b> pattern${F.flags.length > 1 ? 's' : ''} in ${F.total} attempts${ST.dismissed.length ? `<span class="sm"> · ${ST.dismissed.length} dismissed <button type="button" class="link" data-s="undismiss">restore</button></span>` : ''}</p>
      <ol>${F.flags.map((f, i) => `<li class="f${i === 0 ? ' top' : ''}">
        <p class="cd">${f.chunks.map(code).join('<span class="amp">·</span>')}</p>
        <div class="bd"><h3>${esc(f.name)}<span class="ch">${f.chunks.map((k) => esc(nm(k))).join(' and ')}</span></h3>
          <p class="says">${esc(f.says)}</p>
          <p class="ev">${f.evidence.map(([l, xs]) => `<span class="evl">${l}</span><span class="dots">${xs.map((a) => `<span title="${when(a.t)}${a.note ? ': ' + esc(a.note) : ''}${a.secs && f.kind === 'slow' ? ': ' + a.secs + ' s' : ''}">${f.kind === 'confusion' || f.kind === 'habit' || f.kind === 'slow' ? '×' : mark(a)}</span>`).join('')}</span>`).join('')}</p>
          ${f.kind === 'confusion' ? `<p class="sm">${f.evidence[0][1].map((a) => `${when(a.t)}: ${esc(a.note)}`).join(' · ')}</p>` : ''}
          ${f.kind === 'habit' ? `<p class="sm">J and kJ, or another factor of 1000 (the app's slip “out by a factor of 1000”) · ${f.evidence[0][1].map((a) => `${when(a.t)} ${code(a.chunk)}`).join(' · ')}</p>` : ''}
        </div>
        <div class="act"><button type="button" class="fixb" data-s="fix" data-i="${i}">▸ ${esc(f.fix.label)}</button><p class="sm">${esc(f.fix.plan)}</p><button type="button" class="link" data-s="dismiss" data-k="${esc(f.key)}">not useful</button></div></li>`).join('')}</ol></section>`;
  }
  function runup() {
    const as = assessments(S.code).map((a) => ({ ...a, t: Date.parse(a.when) })).sort((x, y) => x.t - y.t);
    const NOW = D.now, end = as[as.length - 1].t + 0.12 * (as[as.length - 1].t - NOW), span = end - NOW, x = (t) => (100 * (t - NOW) / span).toFixed(2) + '%';
    const months = []; for (let d = new Date(NOW); d.getTime() < end; d.setMonth(d.getMonth() + 1, 1)) months.push(new Date(d.getFullYear(), d.getMonth(), 1).getTime());
    const fmt = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    const M = MOD[S.code], flagged = new Set(F.flags.flatMap((f) => f.chunks));
    return `<section class="ru"><h2 class="sh">Mastery against the run-up <span class="mods">${D.modules.map((m) => `<button type="button" data-s="mod" data-code="${m.code}" aria-pressed="${m.code === S.code}">${m.word}</button>`).join('<span class="sl">/</span>')}</span>
        <span class="ph">${ST.cut === 'all' ? 'as of today' : 'as of ' + fmt(ST.now())} · * placeholder dates</span></h2>
      <div class="ruler" aria-hidden="true">${months.filter((t) => t > NOW).map((t) => `<span class="mo" style="left:${x(t)}">${new Date(t).toLocaleDateString('en-GB', { month: 'short' })}</span>`).join('')}
        <span class="today" style="left:0">today</span>${as.map((a) => `<span class="mock" style="left:${x(a.t - 7 * DAY)}"></span><span class="as" style="left:${x(a.t)}"><b>${a.id === 'final' ? 'Final' : a.id}</b></span>`).join('')}</div>
      <div class="cols" style="--n:${as.length}">${as.map((a) => {
        const cs = M.chunks.filter((c) => c.scope.includes(a.id)).sort((p, q) => q.marks - p.marks), below = cs.filter((c) => !c.s || c.s.m < TARGET).length;
        return `<section class="col"><p class="chd"><span class="an">${a.id === 'final' ? 'Final' : a.id}</span><span class="ad">${fmt(a.t)}* · ${Math.round((a.t - NOW) / DAY)} days · mock ${fmt(a.t - 7 * DAY)}</span><span class="ab"><b>${below}</b> of ${cs.length} below target</span></p>
          <ol>${cs.map((c) => { const m = c.s ? c.s.m : 0; return `<li class="row" style="--m:${m}"><span class="id">${c.id}${flagged.has(`${S.code}/${c.id}`) ? '<i class="fg" title="a pattern names this chunk">!</i>' : ''}</span><span class="nm">${esc(c.name)}</span><span class="mk">${c.s ? Math.round(m * 100) + '%' : 'new'}</span><span class="bar"><i style="width:${(m * 100).toFixed(0)}%"></i><u style="left:${TARGET * 100}%"></u></span></li>`; }).join('')}</ol></section>`;
      }).join('')}</div></section>`;
  }
  function side() {
    read.innerHTML = `<h2>How it decides</h2>
      <p>Nothing is looked for until the log holds <b>${ST.minTotal}</b> attempts (${F.total} now). After that, each pattern compares two kinds of attempt on one chunk and needs <b>${ST.minSide}</b> on each side.</p>
      <ol class="dets">${F.status.map((s) => `<li class="${!F.active ? 'off' : s.count ? 'on' : ''}"><b>${esc(s.name)}</b><span class="st">${!F.active ? 'warming up' : s.count ? s.count + ' found' : 'watching'}</span><small>needs ${esc(s.needs)}</small></li>`).join('')}</ol>
      <p class="hd2">How sure</p><p class="sm">Each pattern is a proxy, chosen by Claude's judgement from general findings on scaffolding, spacing and overconfidence; none is checked against your marks yet. After each mock, the patterns that predicted lost marks stay and the rest are dropped. "Not useful" is recorded for the same check.</p>
      <p class="sm">Sample history: six patterns planted on purpose. Set "showing" below to an earlier point to see the warm-up.</p>`;
  }
  function ticket() {
    const top = F.flags[0];
    dock.innerHTML = `<div class="ticket"><p class="sent">Look for patterns after <span class="w" data-s="min">${ST.minTotal}</span> attempts, with <span class="w" data-s="side">${ST.minSide}</span> on each side. Showing <span class="w" data-s="cut">${CUTW[ST.cut]}</span>.</p>
      ${top ? `<button type="button" class="start" data-s="fix" data-i="0"><span class="tri"></span>${esc(top.fix.label)} · ${top.chunks.map(code).join(', ')}</button>` : `<a class="start" href="#/session"><span class="tri"></span>Practise next</a>`}</div>`;
  }
  document.addEventListener('click', (e) => {
    if (document.body.dataset.page !== 'stats') return;
    const b = e.target.closest('[data-s]'); if (!b) return;
    const a = b.dataset.s;
    if (a === 'fix') ST.startFix(F.flags[+b.dataset.i]);
    else if (a === 'dismiss') { ST.dismissed.push(b.dataset.k); paint(); say('Dismissed. It is kept for the mock check.'); }
    else if (a === 'undismiss') { ST.dismissed = []; paint(); }
    else if (a === 'mod') { S.code = b.dataset.code; paint(); }
    else if (a === 'min') openMenu(b, [['20', '20', 'quick, more false alarms'], ['40', '40', 'default'], ['80', '80', 'cautious'], ['200', '200', 'very cautious']], String(ST.minTotal), (v) => { ST.minTotal = +v; paint(); });
    else if (a === 'side') openMenu(b, [['2', '2', 'quick, noisy'], ['3', '3', 'default'], ['4', '4'], ['5', '5', 'cautious']], String(ST.minSide), (v) => { ST.minSide = +v; paint(); });
    else if (a === 'cut') openMenu(b, Object.entries(CUTW).map(([k, l]) => [k, l, `${D.attempts.filter((x) => x.t <= D.cuts[k]).length} attempts`]), ST.cut, (v) => { ST.cut = v; paint(); });
  });
  window.Stats = Stats;
})();
