/* Round 6 shared shell: the top line (the nav is a sentence of words, as in Atlas), hash routing, and the pages every
   design shares (practise, log, and the Atlas/Forms slots). A design supplies its home page and the home dock. */
(function () {
  'use strict';
  const { $, esc } = window.R6;
  const PAGES = [['home', null], ['practise', 'practise'], ['atlas', 'atlas'], ['forms', 'forms'], ['log', 'log']];
  function shell(cfg) {
    const st = { page: 'home' };
    const top = $('#top'), stage = $('#stage'), read = $('#read'), dock = $('#dock');
    function nav() {
      top.innerHTML = `<p class="mark">Y2S2</p><p class="nav" role="navigation" aria-label="Pages">${PAGES.map(([p], i) => `<a href="#/${p}"${st.page === p ? ' aria-current="page"' : ''}>${p === 'home' ? cfg.homeWord : p}<span class="k">${i + 1}</span></a>`).join('<span class="sl">/</span>')}</p>
        <span class="right"><a class="unsaved" href="#/log">3 attempts not saved to a file</a><span class="sample">sample data</span></span>`;
    }
    function route() {
      R6.closeMenu();
      st.page = (location.hash.replace('#/', '') || 'home').split('/')[0];
      if (!PAGES.some(([p]) => p === st.page)) st.page = 'home';
      document.body.dataset.page = st.page;
      nav();
      stage.scrollTop = 0;
      if (st.page === 'home') { cfg.home(stage, read, dock); return; }
      if (st.page === 'practise') { R6.practice(stage, read, dock, { backLabel: cfg.homeWord, onBack: () => { location.hash = '#/home'; } }); return; }
      if (st.page === 'log') { R6.onLog = () => R6.log(stage, read); R6.log(stage, read); dock.innerHTML = `<div class="ticket"><p class="sent">Back to practice?</p><a class="start" href="#/practise" style="text-decoration:none"><span class="tri"></span>Practise next</a></div>`; return; }
      const w = st.page === 'atlas' ? ['Atlas', 'CM2031: the reactions, four arrangements'] : ['Forms', 'CM2041: conditions to equations'];
      stage.innerHTML = `<div class="embedph"><b>${w[0]}</b><p>${w[1]}.</p><p>In the app the view fills this whole area, and this top line becomes its first line.<br>Keys go straight to it when the page opens.</p></div>`;
      read.innerHTML = `<h2>${w[0]}, inside the shell</h2><p class="sm">Its own arrangement words (Atlas) or family words (Forms) sit on this same line, after the page words, so there is one header, not two.</p>`;
      dock.innerHTML = `<div class="ticket"><p class="sent">${st.page === 'atlas' ? 'Pick a group (a head, a cell, a class, a motif, a family) or single glyphs.' : 'A perfect gas changes state <span class="w">reversibly</span> <span class="w">adiabatically</span>.'}</p><span class="start" style="opacity:.35"><span class="tri"></span>Start</span></div>`;
    }
    window.addEventListener('hashchange', route);
    document.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('.menu')) return;
      if (st.page === 'practise' && R6.practiceKey(e)) return;
      if (e.target.matches && e.target.matches('input, select, textarea')) return;
      if (/^[1-5]$/.test(e.key) && st.page !== 'practise') { location.hash = '#/' + PAGES[+e.key - 1][0]; return; }
      if (st.page === 'home' && cfg.key) cfg.key(e);
    });
    route();
    return { route, st };
  }
  window.R6.shell = shell;
})();
