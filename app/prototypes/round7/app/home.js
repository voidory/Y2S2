/* Round 7 Practise (home): round 6's Index, the home page is a typographic index of the module's chunks. Size = audited marks (three steps),
   weight = mastery, a vermilion caret = the scheduler's pick, inversion = selected. The dock is one sentence whose
   words set module, scope, order and length. Selecting chunks narrows the session to them. */
(function () {
  'use strict';
  const { D, MOD, $, $$, esc, rank, scopes, scopeWord, openMenu, say, TARGET, STAGES } = window.R6;
  const S = { code: 'CM2041', scope: 'all', order: 'sched', len: 10, sel: new Set(), hover: null };
  const ORD = [['sched', 'the scheduler’s order', 'marks × gap to target × how overdue'], ['weak', 'weakest first', 'lowest mastery first'], ['inter', 'interleaved', 'chunks take turns'], ['due', 'most overdue first', 'longest since you last tried']];
  const LEN = [[5, 'five'], [10, 'ten'], [20, 'twenty'], ['all', 'all the']];
  const tier = (m) => (m >= 50 ? 3 : m >= 20 ? 2 : 1);
  let stage, read, dock;

  function home(st, rd, dk) { stage = st; read = rd; dock = dk; paint(); }
  function paint() {
    const M = MOD[S.code], R = rank(S.code, S.scope), pick = R.find((r) => !r.out), byId = Object.fromEntries(R.map((r) => [r.c.id, r]));
    const areas = Object.entries(M.areas);
    const total = M.chunks.reduce((t, c) => t + c.marks, 0), at = M.chunks.filter((c) => c.s && c.s.m >= TARGET).reduce((t, c) => t + c.marks, 0);
    stage.innerHTML = `<div class="ix">
      <p class="mods" role="tablist" aria-label="Module">${D.modules.map((m) => `<button type="button" role="tab" data-a="mod" data-code="${m.code}" aria-selected="${m.code === S.code}">${m.word}<span class="cc">${m.code}</span></button>`).join('<span class="sl">/</span>')}
        <span class="tally">${Math.round(100 * at / total)}% of ${total} audited marks at the ${Math.round(TARGET * 100)}% target</span></p>
      <div class="cols" style="--n:${areas.length}">${areas.map(([a, name]) => {
        const cs = M.chunks.filter((c) => c.id[0] === a), mk = cs.reduce((t, c) => t + c.marks, 0);
        return `<section class="col"><h2 class="ah">${esc(name)}<span>${mk} marks</span></h2><ol>${cs.map((c) => {
          const r = byId[c.id], m = c.s ? c.s.m : 0;
          return `<li><button type="button" class="ch t${tier(c.marks)}${r.out ? ' out' : ''}${S.sel.has(c.id) ? ' sel' : ''}${pick && pick.c.id === c.id && !S.sel.size ? ' pick' : ''}" data-a="ch" data-id="${c.id}" style="--m:${m}" aria-pressed="${S.sel.has(c.id)}">
            <span class="id">${c.id}</span><span class="nm">${esc(c.name)}</span><span class="pc">${c.s ? Math.round(m * 100) + '%' : 'new'}</span>${c.s && c.s.err ? `<span class="le">${c.s.err}</span>` : ''}</button></li>`;
        }).join('')}</ol></section>`;
      }).join('')}</div></div>`;
    readout();
    ticket(pick);
  }
  function readout() {
    const M = MOD[S.code], id = S.hover || (S.sel.size === 1 ? [...S.sel][0] : null), c = id && M.chunks.find((x) => x.id === id);
    if (!c) {
      const F = ST.findings();
      const fl = F.flags.filter((f) => f.chunks.some((k) => k.startsWith(S.code))).slice(0, 2);
      const head = !F.active ? `<p class="hd2">Stats</p><p class="sm">Patterns are looked for after ${F.need} attempts; ${F.total} so far.</p>`
        : fl.length ? `<h2>From Stats</h2>${fl.map((f, i) => `<div class="fx"><p class="fxn">${f.chunks.map((k) => k.split('/')[1]).join(' · ')}: ${f.name.toLowerCase()}</p><p class="sm">${f.says.split('. ')[0]}.</p><button type="button" class="fxb" data-a="fix" data-i="${i}">▸ ${f.fix.label}</button></div>`).join('')}<p><a class="link" href="#/stats">All ${F.flags.length} patterns, with the evidence →</a></p>`
        : `<p class="hd2">Stats</p><p class="sm">No patterns in ${S.code} right now.</p>`;
      read.innerHTML = head + `<h2 style="margin-top:var(--sp5)">How to read it</h2><p>Each line is a chunk. <b>Size</b> is the marks it carried in past papers; <b>weight</b> is your mastery, so the page darkens as you learn.</p>
        <p>The <span style="color:var(--act)">▸</span> marks what the scheduler would give you next. Faded chunks are outside the scope set in the sentence below.</p>
        <p>Click chunks to practise only those; click again to clear.</p>
        <p class="hd2">Keys</p><p class="sm">1–5 pages · M module · S start</p>`; return;
    }
    const s = c.s;
    read.innerHTML = `<h2>${c.id} ${esc(c.name)}</h2><dl><dt>marks</dt><dd>${c.marks}</dd><dt>mastery</dt><dd>${s ? Math.round(s.m * 100) + '%' : 'untried'}</dd><dt>stage</dt><dd>${s ? STAGES[s.stage] : '–'}</dd><dt>last</dt><dd>${s ? (s.days ? s.days + ' d ago' : 'today') : '–'}</dd>${s && s.err ? `<dt>last error</dt><dd>${s.err}</dd>` : ''}<dt>in</dt><dd>${c.scope.join(', ')}</dd></dl>
      <p class="sm">${esc(c.kind)} · ${c.s ? c.s.n + ' attempts' : 'no attempts yet'}</p>`;
  }
  function ticket(pick) {
    const sel = [...S.sel], M = MOD[S.code];
    const what = sel.length ? `<span class="w" data-a="clear" title="Clear the selection">${sel.length === 1 ? esc(M.chunks.find((c) => c.id === sel[0]).name) : sel.length + ' chosen chunks'}</span>`
      : `<span class="w" data-a="scope" aria-haspopup="menu">${esc(scopeWord(S.code, S.scope))}</span>`;
    const lenW = LEN.find((l) => l[0] === S.len)[1];
    dock.innerHTML = `<div class="ticket"><p class="sent">Practise <span class="w" data-a="len" aria-haspopup="menu">${lenW}</span> questions from ${what}, <span class="w" data-a="ord" aria-haspopup="menu">${ORD.find((o) => o[0] === S.order)[1]}</span>${pick && !sel.length ? `<span class="nx">, starting with ${esc(pick.c.name)}</span>` : ''}.</p>
      <a class="start" href="#/session"><span class="tri"></span>Start <span class="kc" style="color:inherit;border-color:currentColor">S</span></a></div>`;
  }
  document.addEventListener('click', (e) => {
    if (document.body.dataset.page !== 'practise') return;
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'mod') { S.code = b.dataset.code; S.scope = 'all'; S.sel.clear(); paint(); }
    else if (a === 'ch') { const id = b.dataset.id; S.sel.has(id) ? S.sel.delete(id) : S.sel.add(id); paint(); }
    else if (a === 'clear') { S.sel.clear(); paint(); }
    else if (a === 'fix') { const F = ST.findings(); const fl = F.flags.filter((f) => f.chunks.some((k) => k.startsWith(S.code))); ST.startFix(fl[+b.dataset.i]); }
    else if (a === 'scope') openMenu(b, scopes(S.code), S.scope, (v) => { S.scope = v; paint(); say(`Scope: ${scopeWord(S.code, v)}.`); });
    else if (a === 'ord') openMenu(b, ORD, S.order, (v) => { S.order = v; paint(); });
    else if (a === 'len') openMenu(b, LEN.map(([v, l]) => [String(v), l]), String(S.len), (v) => { S.len = v === 'all' ? 'all' : +v; paint(); });
  });
  document.addEventListener('mouseover', (e) => { if (document.body.dataset.page !== 'practise') return; const b = e.target.closest('.ch'); const id = b ? b.dataset.id : null; if (id !== S.hover) { S.hover = id; if (read) readout(); } });
  document.addEventListener('focusin', (e) => { const b = e.target.closest && e.target.closest('.ch'); if (b) { S.hover = b.dataset.id; readout(); } });
  window.Home = home;
  window.Home.key = (e) => { if (e.key === 'm') { S.code = S.code === 'CM2041' ? 'CM2031' : 'CM2041'; S.sel.clear(); paint(); } else if (e.key === 's') location.hash = '#/session'; };
})();
