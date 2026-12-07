// Resolve: open problems in the content (modules/CM2031/issues.json), parked until the user decides.
// Each issue says what is wrong and lists the questions it holds out of practice. Picking the option the items
// already follow (asIs) puts them back at once; any other choice waits for Claude to rewrite them, from the
// decisions saved in the progress file.

import { issueState, store } from './store.js';
import { WORD, app, applyParking, currentModule, dock, esc, issuesFor, nav, plural, read, rich, stage, toast } from './core.js';

const STATE = { open: 'Open', waiting: 'Decided: waiting for Claude', settled: 'Settled' };
const filt = { show: 'all' };

export function renderResolve() {
  const code = currentModule()?.code;
  const I = code ? issuesFor(code) : app.content.issues, D = store.progress.decisions || {};
  if (!I.length) { stage.innerHTML = '<div class="pg"><h1>Nothing to resolve</h1><p class="lede">No content pack with open problems is loaded.</p></div>'; read.innerHTML = ''; dock.innerHTML = ''; return; }
  const st = i => issueState(i, D);
  const shown = I.filter(i => filt.show === 'all' || (filt.show === 'open' ? st(i) === 'open' : st(i) !== 'open'));
  const cats = [...new Set(shown.map(i => i.category))];
  stage.innerHTML = `<div class="pg"><h1>To resolve${code ? `: ${esc(WORD[code] || code)}` : ''}</h1>
    <p class="lede">${code === 'CM2041' ? 'The open decisions for CM2041, and the rule for held-out papers that covers both courses. The organic problems are under organic.' : 'Every open decision: rules for the whole programme (scope, held-out papers, which source wins), then problems found while writing the CM2031 items, where the key and the lecture notes disagree, where the course and the textbook disagree, where the key gives no answer, and what is not yet checked.'} Questions tied to an open problem are left out of practice until you decide.</p>
    ${cats.map(c => `<h2 class="h2" id="cat-${esc(c)}">${esc(shown.find(i => i.category === c).categoryName)}</h2>${shown.filter(i => i.category === c).map(issueHTML).join('')}`).join('') || '<p class="lede">Nothing here.</p>'}</div>`;
  const held = app.allItems.length - app.content.items.length;
  const n = k => I.filter(i => st(i) === k).length;
  read.innerHTML = `<h2>How this works</h2>
    <p class="sm">Pick an option for each problem. The option that matches what the questions already say puts them back into practice straight away. Any other choice waits until Claude rewrites the questions, so save your progress file afterwards: it carries your decisions and notes.</p>
    <p class="hd2">Show</p><p class="picks">${[['all', 'all'], ['open', 'open'], ['decided', 'decided']].map(([v, l]) => `<button type="button" data-a="iss-show" data-v="${v}" aria-pressed="${filt.show === v}">${l}</button>`).join('')}</p>
    <dl><dt>open</dt><dd>${n('open')}</dd><dt>waiting for Claude</dt><dd>${n('waiting')}</dd><dt>settled</dt><dd>${n('settled')}</dd><dt>questions held out</dt><dd>${held}</dd></dl>
    <p class="hd2">Kinds</p><ul class="plain">${[...new Set(I.map(i => i.category))].map(c => `<li><a class="link" href="#/resolve" data-a="iss-jump" data-cat="${esc(c)}">${esc(I.find(i => i.category === c).categoryName)}</a> <span class="sm">${I.filter(i => i.category === c).length}</span></li>`).join('')}</ul>`;
  dock.innerHTML = `<div class="ticket"><p class="sent">${plural(n('open'), 'problem')} open; ${plural(held, 'question')} held out of practice.</p><button type="button" class="start ink" data-a="save">Save progress file</button></div>`;
}

function issueHTML(i) {
  const D = store.progress.decisions || {}, d = D[i.id] || {}, st = issueState(i, D);
  const its = i.items.map(id => app.allItems.find(x => x.id === id)).filter(Boolean);
  const lex = (i.lex || []).map(id => app.lexById.get(id)).filter(Boolean);
  const drills = app.allItems.filter(x => (x.parked || []).includes(i.id) && x.entry).length;
  const row = (k, v) => (v ? `<div><dt>${k}</dt><dd>${v}</dd></div>` : '');
  const affects = [i.refs?.length ? `Questions: ${i.refs.map(esc).join(', ')}` : '', lex.length ? `Lexicon: ${lex.map(e => `<a class="link" href="#/lexicon" data-a="lex-show" data-entry="${esc(e.id)}"${e.r ? ` data-peek="${esc(e.id)}"` : ''}>${esc(e.name)}</a>`).join(', ')}${drills ? ` (${plural(drills, 'drill')})` : ''}` : '',
    i.park ? '' : 'Nothing is held out for this one.'].filter(Boolean).join(' · ');
  const effect = !i.park ? '' : st === 'settled' ? 'Back in practice.' : st === 'waiting' ? 'Held out until Claude rewrites the questions to match your choice.' : 'Held out of practice until you decide.';
  return `<article class="iss" id="iss-${esc(i.id)}" data-state="${st}">
    <header class="lx-head"><h3>${i.title}</h3><span class="iss-st">${STATE[st]}</span></header>
    <p class="sm">${affects}</p>
    <p>${i.problem}</p>
    <dl class="lx-body">${row('Course', i.course)}${row('Key', i.key)}${row('Textbook', i.textbook)}${row('Claude’s take', i.take)}</dl>
    ${its.length ? `<details class="iss-q"><summary>Show the ${its.length === 1 ? 'question' : `${its.length} questions`}</summary>${its.map(it => `<div class="iss-item"><p class="sm">${esc(it.source || it.id)}</p>${rich(it.prompt)}<details><summary>Answer as written now</summary>${rich(it.answer)}</details></div>`).join('')}</details>` : ''}
    <p class="hd2">Your decision${d.choice ? ` <button type="button" class="link" data-a="iss-pick" data-id="${esc(i.id)}" data-opt="">undo</button>` : ''}</p>
    <div class="slipc iss-opts" role="group" aria-label="Options">${i.options.map(o => `<button type="button" data-a="iss-pick" data-id="${esc(i.id)}" data-opt="${esc(o.id)}" aria-pressed="${d.choice === o.id}"><b>${esc(o.label)}</b><small>${o.asIs ? 'As the questions say now: picking it puts them straight back into practice.' : 'Claude rewrites the questions to match.'}</small></button>`).join('')}</div>
    <label class="iss-note"><span class="vh">Note on ${esc(i.id)}</span><textarea rows="1" data-iss-note="${esc(i.id)}" placeholder="A note for Claude (optional): why, or what to change">${esc(d.note || '')}</textarea></label>
    ${effect ? `<p class="sm">${effect}</p>` : ''}
  </article>`;
}

function rerender(id) {
  applyParking(); nav();
  const y = stage.scrollTop;
  renderResolve();
  stage.scrollTop = y;
  if (id) document.querySelector(`#iss-${CSS.escape(id)} [aria-pressed="true"]`)?.focus();
}

export const resolveActions = {
  'iss-pick': el => {
    const id = el.dataset.id, opt = el.dataset.opt, D = store.progress.decisions || {};
    const note = D[id]?.note || '';
    store.setDecision(id, opt || note ? { choice: opt || null, note } : null);
    toast(opt ? 'Decision recorded. Save your progress file to keep it.' : 'Decision undone.');
    rerender(id);
  },
  'iss-show': el => { filt.show = el.dataset.v; renderResolve(); },
  'iss-jump': (el, e) => { e?.preventDefault(); filt.show = 'all'; renderResolve(); document.getElementById(`cat-${el.dataset.cat}`)?.scrollIntoView({ block: 'start' }); },
};

document.addEventListener('change', e => {
  const id = e.target.dataset?.issNote;
  if (!id) return;
  const D = store.progress.decisions || {}, choice = D[id]?.choice ?? null, note = e.target.value.trim();
  store.setDecision(id, choice || note ? { choice, note } : null);
  nav();
});
