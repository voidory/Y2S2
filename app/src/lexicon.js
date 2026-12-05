// Lexicon: the CM2031 reagent lookup, filtered by topic, chunk, search and course-vs-textbook.

import { $, app, beyondHTML, checkHTML, chunkOf, differsHTML, dock, esc, go, nameOf, neqBadge, plural, read, schemeHTML, stage, taughtHTML, ui } from './core.js';

export const entries = n => `${n} ${n === 1 ? 'entry' : 'entries'}`;
export function renderLexicon() {
  const L = app.content.lexicon, f = ui.lex;
  if (!L.length) { stage.innerHTML = '<div class="pg"><h1>No lexicon loaded</h1><p class="lede">The lexicon comes with the CM2031 pack.</p></div>'; read.innerHTML = ''; dock.innerHTML = ''; return; }
  const topics = [...new Set(L.map(e => e.topic))];
  stage.innerHTML = `<div class="pg"><h1>Lexicon</h1><p class="sm" id="lex-count" aria-live="polite"></p><div id="lex-list"></div></div>`;
  read.innerHTML = `<h2>Look it up</h2><p class="sm">CM2031 reagents: what each does, the rule that decides the product, and where it came up in the audited papers. RDKit checks every example reaction.</p>
    <label class="search"><span class="vh">Search the lexicon</span><input id="lex-q" type="search" placeholder="NaBH4, Michael, epoxide" value="${esc(f.q)}" autocomplete="off" spellcheck="false"></label>
    <p class="hd2">Topic</p><p class="picks"><button type="button" data-a="lex-topic" data-topic="" aria-pressed="${!f.topic}">all</button>${topics.map(t => `<button type="button" data-a="lex-topic" data-topic="${esc(t)}" aria-pressed="${f.topic === t}">${esc(t.replace('-', '–'))}</button>`).join('')}</p>
    <p class="picks"><button type="button" data-a="lex-differs" aria-pressed="${f.differs}">≠ only where course and textbook differ (${L.filter(e => e.differs).length})</button></p>
    ${f.chunk ? `<p class="sm">Chunk: ${esc(nameOf(f.chunk))}. <button type="button" class="link" data-a="lex-chunk" data-key="">Show every chunk</button></p>` : ''}`;
  dock.innerHTML = '<div class="ticket"><p class="sent">Lookup, not study: each entry links to its drills.</p><button type="button" class="start ink" data-a="start-default"><span class="tri"></span>Practise next</button></div>';
  paintLexList();
  if (ui.lexFocus) {
    const el = $(`lx-${ui.lexFocus}`);
    ui.lexFocus = null;
    if (el) { el.classList.add('focus'); el.scrollIntoView({ block: 'start' }); }
  }
}
function paintLexList() {
  const f = ui.lex, q = f.q.trim().toLowerCase();
  const shown = app.content.lexicon.filter(e => (!f.topic || e.topic === f.topic) && (!f.chunk || e.chunk === f.chunk) && (!f.differs || e.differs) && (!q || e.text.includes(q)));
  const count = $('lex-count'), list = $('lex-list');
  if (!count || !list) return;
  count.textContent = shown.length === app.content.lexicon.length ? entries(shown.length) : `${shown.length} of ${entries(app.content.lexicon.length)}`;
  list.innerHTML = shown.map(lexEntryHTML).join('') || '<p class="lede">Nothing matches. Try a reagent, a reaction name or a functional group.</p>';
}
function lexEntryHTML(e) {
  const its = app.content.items.filter(i => i.entry === e.id);
  const first = its.find(i => i.ask === 'product') || its[0];
  const { chunk } = chunkOf(e.chunk);
  return `<article class="lx" id="lx-${esc(e.id)}">
    <header class="lx-head"><h2>${e.nameHTML || esc(e.name)}</h2>${neqBadge(e)}</header>
    <p class="lx-meta">${esc(e.topic.replace('-', '–'))} · ${esc(e.family)}${chunk ? ` · <a href="#/chunk/${esc(e.chunk)}">${esc(chunk.name)}</a>` : ''}</p>
    ${e.r ? schemeHTML(e) : ''}
    <dl class="lx-body"><div><dt>Reagent</dt><dd>${e.reagent}</dd></div><div><dt>Change</dt><dd>${e.change}</dd></div><div><dt>Rule</dt><dd>${e.rule}</dd></div>
      ${e.key ? `<div><dt>Keys</dt><dd>${e.key}</dd></div>` : ''}${e.seen?.length ? `<div><dt>Seen in</dt><dd>${e.seen.map(esc).join(', ')}</dd></div>` : ''}</dl>
    ${taughtHTML(e)}${beyondHTML(e)}${differsHTML(e)}${checkHTML(e)}
    ${first ? `<div class="acts"><button type="button" class="act-w" data-a="practise-item" data-key="${esc(e.chunk)}" data-item="${esc(first.id)}">Practise this</button><span class="sm">${plural(its.length, 'drill')}</span></div>` : ''}
  </article>`;
}

export const lexiconActions = {
  'lex-topic': el => { ui.lex.topic = el.dataset.topic; renderLexicon(); },
  'lex-differs': () => { ui.lex.differs = !ui.lex.differs; renderLexicon(); },
  'lex-chunk': (el, e) => { e?.preventDefault(); ui.lex = { topic: '', q: '', differs: false, chunk: el.dataset.key || '' }; go('lexicon'); },
  'lex-show': (el, e) => { e?.preventDefault(); ui.lex = { topic: '', q: '', differs: false, chunk: '' }; ui.lexFocus = el.dataset.entry; go('lexicon'); },
};

document.addEventListener('input', e => {
  if (e.target.id !== 'lex-q') return;
  ui.lex.q = e.target.value;
  clearTimeout(paintLexList.h); paintLexList.h = setTimeout(paintLexList, 120);
});
