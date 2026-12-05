/* Round 7 shell: Practise is home (the Index), then Atlas, Forms, Stats, Log. A practice session is its own page
   (#/session) under Practise. Stats findings are shared state: Practise shows the top two, Stats shows all. */
(function () {
  'use strict';
  const { D, $ } = window.R6;
  const PAGES = ['practise', 'atlas', 'forms', 'stats', 'log'];
  // shared state: what the user set on Stats (thresholds, history cut, dismissed flags), and the findings
  const ST = window.ST = { cut: 'all', minTotal: 40, minSide: 3, dismissed: [], plan: null };
  ST.now = () => D.cuts[ST.cut];
  ST.findings = () => window.Detect.detect(D.attempts, ST.now(), { minTotal: ST.minTotal, minSide: ST.minSide, dismissed: ST.dismissed });
  ST.applyMastery = () => { const M = D.mastery[ST.cut]; D.modules.forEach((m) => m.chunks.forEach((c) => { c.s = M[`${m.code}/${c.id}`] || null; })); };
  ST.applyMastery();
  ST.startFix = (f) => { ST.plan = { label: f.fix.label + ' · ' + f.chunks.map((k) => k.split('/')[1]).join(', '), plan: f.fix.plan }; location.hash = '#/session'; };
  const top = $('#top'), stage = $('#stage'), read = $('#read'), dock = $('#dock');
  let page = 'practise';
  function nav() {
    const cur = page === 'session' ? 'practise' : page;
    const n = ST.findings().flags.length;
    top.innerHTML = `<p class="mark">Y2S2</p><p class="nav" role="navigation" aria-label="Pages">${PAGES.map((p, i) => `<a href="#/${p}"${cur === p ? ' aria-current="page"' : ''}>${p}${p === 'stats' && n ? `<span class="fl">${n}</span>` : ''}<span class="k">${i + 1}</span></a>`).join('<span class="sl">/</span>')}</p>
      <span class="right"><a class="unsaved" href="#/log">3 attempts not saved to a file</a><span class="sample">sample data</span></span>`;
  }
  function route() {
    R6.closeMenu();
    page = (location.hash.replace('#/', '') || 'practise').split('/')[0];
    if (![...PAGES, 'session'].includes(page)) page = 'practise';
    document.body.dataset.page = page; nav(); stage.scrollTop = 0;
    if (page === 'practise') return window.Home(stage, read, dock);
    if (page === 'stats') return window.Stats(stage, read, dock);
    if (page === 'session') { const plan = ST.plan; ST.plan = null; return R6.practice(stage, read, dock, { backLabel: 'practise', plan, onBack: () => { location.hash = '#/practise'; } }); }
    if (page === 'log') { R6.onLog = () => R6.log(stage, read); R6.log(stage, read); dock.innerHTML = `<div class="ticket"><p class="sent">The patterns read from this log are on Stats.</p><a class="start" href="#/stats" style="background:var(--ink)">Stats</a></div>`; return; }
    const w = page === 'atlas' ? ['Atlas', 'CM2031: the reactions, four arrangements'] : ['Forms', 'CM2041: conditions to equations'];
    stage.innerHTML = `<div class="embedph"><b>${w[0]}</b><p>${w[1]}.</p><p>In the app the view fills this area, its own words join this top line, and keys go straight to it.</p></div>`;
    read.innerHTML = `<h2>${w[0]}</h2><p class="sm">Unchanged from the locked prototype; only its frame is new.</p>`;
    dock.innerHTML = `<div class="ticket"><p class="sent">${page === 'atlas' ? 'Pick a group or single glyphs.' : 'A perfect gas changes state <span class="w">reversibly</span> <span class="w">adiabatically</span>.'}</p><span class="start" style="opacity:.35"><span class="tri"></span>Start</span></div>`;
  }
  ST.refresh = () => { nav(); };
  window.addEventListener('hashchange', route);
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('.menu')) return;
    if (page === 'session' && R6.practiceKey(e)) return;
    if (e.target.matches && e.target.matches('input, select, textarea')) return;
    if (/^[1-5]$/.test(e.key) && page !== 'session') { location.hash = '#/' + PAGES[+e.key - 1]; return; }
    if (page === 'practise' && window.Home.key) window.Home.key(e);
  });
  window.addEventListener('load', route);
})();
