// More (phones): the pages that are not in the tab bar, as large rows, with saving at the bottom.
// On a wide screen the same pages are the small links at the top right, so this page is rarely reached there.

import { issueState, store } from './store.js';
import { WORD, app, currentModule, dock, issuesFor, pagesFor, plural, read, stage } from './core.js';

const ROWS = {
  log: 'Every attempt, with its error class',
  lectures: 'Summaries that cite the slides; the short reels',
  learn: 'Mechanisms, arrow by arrow',
  lexicon: 'Reagents and what they do',
  resolve: 'Open decisions that hold questions out of practice',
  files: 'Save or load progress; content packs',
  atlas: 'The reactions as a map', forms: 'Conditions and equations', stats: 'Patterns and the run-up',
};

export function renderMore() {
  document.body.dataset.read = 'none';
  const P = store.progress, un = store.unsaved(), ud = store.unsavedDecisions();
  const code = currentModule()?.code, rows = pagesFor(code).more;
  const open = issuesFor(code).filter(i => issueState(i, P.decisions) === 'open').length;
  const lecs = (globalThis.__Y2S2_LECTURES__?.lectures || []).filter(L => L.module === code);
  const note = {
    log: plural(P.attempts.filter(a => String(a.chunk).startsWith(`${code}/`)).length, 'attempt'),
    lectures: lecs.length ? plural(lecs.length, 'lecture') : '',
    lexicon: plural(app.content.lexicon.length, 'entry').replace('entrys', 'entries'),
    learn: plural(app.mechById.size, 'mechanism'),
    resolve: open ? `${open} open` : 'nothing open',
    files: store.writeFailed ? 'storage refused: save now' : un + ud ? `${un + ud} not in a file` : P.savedAt ? 'all saved' : '',
  };
  stage.innerHTML = `<div class="pg more"><h1 class="vh">More: ${WORD[code] || code}</h1><ul class="more-l">${rows.map(r => [r, r, ROWS[r] || '']).map(([r, name, what]) => `<li><a href="#/${r}"><span class="mw">${name}</span><span class="md">${what}</span>${note[r] ? `<span class="mn${r === 'files' && (un + ud || store.writeFailed) || r === 'resolve' && open ? ' hot' : ''}">${note[r]}</span>` : ''}<span class="chev" aria-hidden="true">›</span></a></li>`).join('')}</ul>
    <p class="sm more-f">Progress is kept in this browser. Save it to a file now and then: that file is what survives clearing site data or moving to another device.</p></div>`;
  read.innerHTML = '';
  dock.innerHTML = `<div class="ticket"><p class="sent">${store.writeFailed ? '<b>Storage refused.</b> Save now.' : un + ud ? `${plural(un + ud, 'change')} only in this browser.` : 'Everything is in a file.'}</p><button type="button" class="${un + ud || store.writeFailed ? 'start' : 'quiet'}" data-a="save">Save progress</button></div>`;
}
