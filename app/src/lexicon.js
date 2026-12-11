// Lexicon: the CM2031 reagent lookup, filtered by topic, chunk, search, course-vs-textbook and (since 11 Dec, when it
// took over the learn index) mechanisms to learn: each row says where you are with its mechanism, and the filter's
// dock starts the next one. #/learn opens the lexicon with that filter on (main.js).

import { learnDone, learnStatus, LEARN_HOW, mechList, nextMech } from './learn.js';
import { $, app, beyondHTML, checkHTML, chunkOf, differsHTML, dock, esc, go, mechHTML, nameOf, neqBadge, plural, read, schemeHTML, stage, taughtHTML, ui } from './core.js';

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
    <p class="picks"><button type="button" data-a="lex-mech" aria-pressed="${f.mech}">only entries with a mechanism to learn (${app.mechById.size} mechanisms)</button></p>
    ${f.chunk ? `<p class="sm">Chunk: ${esc(nameOf(f.chunk))}. <button type="button" class="link" data-a="lex-chunk" data-key="">Show every chunk</button></p>` : ''}
    ${f.mech ? `<p class="hd2">Learning a mechanism</p>${LEARN_HOW}` : ''}`;
  const next = f.mech && nextMech();
  dock.innerHTML = next ? `<div class="ticket"><p class="sent">Next: ${next.M.title}.</p><a class="start" href="#/learn/${esc(next.M.id)}"><span class="tri"></span>Learn it</a></div>`
    : f.mech ? '<div class="ticket"><p class="sent">Every mechanism predicted in full. The drills are the test now.</p><a class="start" href="#/practice">Practice</a></div>'
    : '<div class="ticket"><p class="sent">Lookup, not study: each entry links to its drills and its mechanism.</p><button type="button" class="start ink" data-a="start-default"><span class="tri"></span>Start practice</button></div>';
  paintLexList();
  if (ui.lexFocus) {
    ui.lexOpen = ui.lexFocus; ui.lexFocus = null;
    paintLexList();
    $(`lx-${ui.lexOpen}`)?.scrollIntoView({ block: 'start' });
  }
}
function paintLexList() {
  const f = ui.lex, q = f.q.trim().toLowerCase();
  const shown = app.content.lexicon.filter(e => (!f.topic || e.topic === f.topic) && (!f.chunk || e.chunk === f.chunk) && (!f.differs || e.differs) && (!f.mech || e.mech?.length) && (!q || e.text.includes(q)));
  // the few mechanisms on no lexicon entry (a chunk's own), listed after the entries so the filter shows every one
  const loose = f.mech && !f.topic && !f.differs ? mechList().filter(r => !app.content.lexicon.some(e => e.mech?.some(M => M.id === r.M.id)) && (!f.chunk || r.key === f.chunk) && (!q || r.M.title.toLowerCase().includes(q))) : [];
  const count = $('lex-count'), list = $('lex-list');
  if (!count || !list) return;
  count.textContent = (shown.length === app.content.lexicon.length ? entries(shown.length) : `${shown.length} of ${entries(app.content.lexicon.length)}`) + (loose.length ? `, and ${loose.length} ${loose.length === 1 ? 'mechanism' : 'mechanisms'} on no entry` : '');
  list.innerHTML = shown.length || loose.length ? `${shown.length ? `<ol class="lxl">${shown.map(e => (e.id === ui.lexOpen ? lexEntryHTML(e) : lexRowHTML(e))).join('')}</ol>` : ''}
    ${loose.length ? `<h2 class="h2">Mechanisms on no entry</h2><ol class="lrn-l">${loose.map(r => { const n = r.M.steps.length; return `<li><a href="#/learn/${esc(r.M.id)}"><span class="lrn-t">${r.M.title}</span><span class="lrn-n">${esc(r.chunk.id)} · ${plural(n, 'step')}</span><span class="lrn-s${learnDone(r.M.id, n) ? ' ok' : ''}">${esc(learnStatus(r.M.id, n))}</span></a></li>`; }).join('')}</ol>` : ''}`
    : '<p class="lede">Nothing matches. Try a reagent, a reaction name or a functional group.</p>';
}
// Where you are with an entry's mechanisms, in a few words (rows, with the filter on), and with each one (the open entry).
function mechWord(e) {
  const Ms = e.mech || [];
  if (!Ms.length) return '';
  if (Ms.length === 1) { const n = Ms[0].steps.length; return `mechanism: ${learnStatus(Ms[0].id, n)}`; }
  const d = Ms.filter(M => learnDone(M.id, M.steps.length)).length;
  return `${Ms.length} mechanisms${d ? `, ${d} predicted in full` : ''}`;
}
const mechNote = M => esc(learnStatus(M.id, M.steps.length));
// One line per entry: name and change, the example reaction drawn small, topic and papers. Opens in place.
// With the mechanism filter on, a row also carries a direct link into its next walkthrough (one click, as the old
// learn index had), beside the button that opens the entry.
function lexRowHTML(e) {
  const go = ui.lex.mech && e.mech?.length ? (e.mech.find(M => !learnDone(M.id, M.steps.length)) || e.mech[0]) : null;
  return `<li class="lxr${go ? ' has-go' : ''}" id="lx-${esc(e.id)}"><button type="button" data-a="lex-open" data-entry="${esc(e.id)}" aria-expanded="false">
    <span class="lxr-n"><b>${e.nameHTML || esc(e.name)}</b>${e.differs ? ' <span class="neq" title="Course and textbook differ">≠</span>' : ''}${e.mech?.length && !ui.lex.mech ? ` <span class="sm">${e.mech.length > 1 ? `${e.mech.length} mechanisms` : 'mechanism'}</span>` : ''}<small>${e.change}</small>${ui.lex.mech && e.mech?.length ? `<small class="lxr-m">${esc(mechWord(e))}</small>` : ''}</span>
    <span class="lxr-s thumb">${e.r ? schemeHTML(e) : '<span class="sm">explain-type: no single reaction</span>'}</span>
    <span class="lxr-t">${esc(e.topic.replace('-', '–'))}</span><span class="lxr-p" title="Seen in ${e.seen?.length || 0} audited question parts">${e.seen?.length || 0}×</span></button>${go ? `<a class="lxr-go" href="#/learn/${esc(go.id)}" aria-label="Learn ${esc(go.title.replace(/<[^>]+>/g, ''))} step by step">learn ›</a>` : ''}</li>`;
}
function lexEntryHTML(e) {
  const its = app.content.items.filter(i => i.entry === e.id);
  const first = its.find(i => i.ask === 'product') || its[0];
  const { chunk } = chunkOf(e.chunk);
  return `<li class="lx open" id="lx-${esc(e.id)}">
    <header class="lx-head"><h2>${e.nameHTML || esc(e.name)}</h2>${neqBadge(e)}<button type="button" class="link lx-close" data-a="lex-open" data-entry="${esc(e.id)}" aria-expanded="true">close</button></header>
    <p class="lx-meta">${esc(e.topic.replace('-', '–'))} · ${esc(e.family)}${chunk ? ` · <a href="#/chunk/${esc(e.chunk)}">${esc(chunk.name)}</a>` : ''}</p>
    ${e.r ? schemeHTML(e) : ''}${mechHTML(e.mech, mechNote)}
    <dl class="lx-body"><div><dt>Reagent</dt><dd>${e.reagent}</dd></div><div><dt>Change</dt><dd>${e.change}</dd></div><div><dt>Rule</dt><dd>${e.rule}</dd></div>
      ${e.key ? `<div><dt>Keys</dt><dd>${e.key}</dd></div>` : ''}${e.seen?.length ? `<div><dt>Seen in</dt><dd>${e.seen.map(esc).join(', ')}</dd></div>` : ''}</dl>
    ${taughtHTML(e)}${beyondHTML(e)}${differsHTML(e)}${checkHTML(e)}
    ${first ? `<div class="acts"><button type="button" class="act-w" data-a="practice-item" data-key="${esc(e.chunk)}" data-item="${esc(first.id)}">Drill it</button><span class="sm">${plural(its.length, 'drill')}</span></div>` : ''}
  </li>`;
}

export const lexiconActions = {
  'lex-topic': el => { ui.lex.topic = el.dataset.topic; renderLexicon(); },
  'lex-differs': () => { ui.lex.differs = !ui.lex.differs; renderLexicon(); },
  'lex-mech': () => { ui.lex.mech = !ui.lex.mech; renderLexicon(); },
  'lex-chunk': (el, e) => { e?.preventDefault(); ui.lex = { topic: '', q: '', differs: false, mech: false, chunk: el.dataset.key || '' }; go('lexicon'); },
  'lex-open': el => { const id = el.dataset.entry; ui.lexOpen = ui.lexOpen === id ? null : id; paintLexList(); $(`lx-${id}`)?.querySelector('button')?.focus({ preventScroll: true }); },
  'lex-show': (el, e) => { e?.preventDefault(); ui.lex = { topic: '', q: '', differs: false, mech: false, chunk: '' }; ui.lexFocus = el.dataset.entry; go('lexicon'); },
};

document.addEventListener('input', e => {
  if (e.target.id !== 'lex-q') return;
  ui.lex.q = e.target.value;
  clearTimeout(paintLexList.h); paintLexList.h = setTimeout(paintLexList, 120);
});
