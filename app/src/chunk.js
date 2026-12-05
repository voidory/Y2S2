// Chunk page: one chunk's items, attempts and findings.

import { blankFill } from './gen.js';
import { PARAMS, STAGES, rank } from './model.js';
import { store } from './store.js';
import { ASK, KIND, app, areaName, asName, chunkOf, dock, esc, findings, fmtTime, isTriage, modOf, neqBadge, pct, plural, read, rich, stage, when } from './core.js';
import { startSession } from './session.js';
import { entries } from './lexicon.js';

export function renderChunk(key) {
  const { mod, chunk, code, id } = chunkOf(key);
  if (!chunk) { stage.innerHTML = `<div class="pg"><h1>Chunk not found</h1><p class="lede">There is no chunk called ${esc(key)} in the loaded content.</p></div>`; read.innerHTML = ''; dock.innerHTML = ''; return; }
  const { list } = rank(app.content, store.progress.attempts, Date.now(), code);
  const v = list.find(x => x.key === key).v;
  const items = app.content.items.filter(i => i.chunk === key);
  const lexIn = app.content.lexicon.filter(e => e.chunk === key), lexDiff = lexIn.filter(e => e.differs).length;
  const atts = store.progress.attempts.filter(a => a.chunk === key && !isTriage(a)).sort((a, b) => b.t - a.t);
  const tri = store.progress.attempts.filter(a => a.chunk === key && a.kind === 'triage');
  stage.innerHTML = `<div class="pg"><div class="chead" style="--m:${v.seen ? v.m.toFixed(3) : 0}"><span class="code">${esc(code)} ${esc(id)}</span><h1>${esc(chunk.name)}</h1></div>
    <p class="lede">${esc(chunk.blurb || '')}</p>
    ${lexIn.length ? `<p><button type="button" class="link" data-a="lex-chunk" data-key="${esc(key)}">${entries(lexIn.length)} in the lexicon</button>${lexDiff ? `, ${lexDiff} where the course and the textbook differ` : ''}.</p>` : ''}
    <h2 class="h2">Items</h2>${items.length ? `<ol class="items">${items.map(it => { const ent = it.entry && app.lexById.get(it.entry); return `<li><span>${ent ? `${ASK[it.ask] || ''}: ${ent.nameHTML || esc(ent.name)} ${neqBadge(ent)}` : rich(blankFill(it.prompt))}
      <small>${it.type === 'numeric' ? 'Numeric, fresh numbers each time' : 'Self-marked against a rubric'} · ${plural(it.marks, 'mark')} · ${it.author === 'claude' ? 'Claude-written' : esc(it.source)}</small></span>
      <button type="button" class="act-w" data-a="practise-item" data-key="${esc(key)}" data-item="${esc(it.id)}">Practise</button></li>`; }).join('')}</ol>` : '<p class="sm">No items yet.</p>'}
    <h2 class="h2">Attempts</h2>${atts.length ? `<ol class="tbl">${atts.slice(0, 30).map(a => `<li><span>${when(a.t)} · ${Math.round(a.score * a.marks * 10) / 10} of ${a.marks} at ${STAGES[a.stage] || ''}${a.err ? ` · <b>${esc(a.err)}</b>` : ''}</span><span class="n">${fmtTime(a.secs || 0)}</span><span></span></li>`).join('')}</ol>` : '<p class="sm">No attempts yet.</p>'}</div>`;
  const fl = findings().flags.filter(f => f.chunks.includes(key));
  read.innerHTML = `<h2>${esc(id)}</h2><dl><dt>area</dt><dd>${esc(areaName(mod, id[0]))}</dd><dt>kind</dt><dd>${esc(KIND[chunk.kind] || chunk.kind || '')}</dd><dt>marks</dt><dd>${chunk.marks}</dd>
    <dt>stage</dt><dd>${v.seen ? STAGES[v.stage] : 'not started'}</dd><dt>mastery</dt><dd>${v.seen ? `${pct(v.m)} (target ${pct(PARAMS.target)})` : 'untried'}</dd>
    ${v.seen ? `<dt>half-life</dt><dd>${v.h.toFixed(1)} days</dd><dt>last</dt><dd>${v.elapsed < 1 ? 'today' : `${Math.round(v.elapsed)} days ago`}</dd>` : ''}
    ${v.lastErr ? `<dt>last error</dt><dd>${esc(v.lastErr)}${v.repeat ? ', twice' : ''}</dd>` : ''}${tri.length ? `<dt>triage</dt><dd>${tri.filter(a => a.score >= 1).length} of ${tri.length} named</dd>` : ''}
    <dt>in</dt><dd>${esc((chunk.scope || []).map(asName).join(', ') || '–')}</dd></dl>
    ${fl.length ? `<p class="hd2">From Stats</p>${fl.map(f => `<div class="fx"><p class="fxn">${esc(f.name)}</p><button type="button" class="fxb" data-a="fix" data-key="${esc(f.key)}">▸ ${esc(f.fix.label)}</button></div>`).join('')}` : ''}`;
  dock.innerHTML = `<div class="ticket"><p class="sent">Practise five questions from ${esc(chunk.name)}.</p><a class="quiet" href="#/practise">index</a>${items.length ? `<button type="button" class="start" data-a="practise-chunk" data-key="${esc(key)}"><span class="tri"></span>Start</button>` : ''}</div>`;
}

const focusModule = key => { const code = String(key).split('/')[0]; if (modOf(code)) store.setPref('module', code); };
export const chunkActions = {
  'practise-chunk': el => { focusModule(el.dataset.key); startSession({ mode: 'solve', code: el.dataset.key.split('/')[0], seq: [el.dataset.key], n: 5 }); },
  'practise-item': el => { focusModule(el.dataset.key); startSession({ mode: 'solve', code: el.dataset.key.split('/')[0], seq: [el.dataset.key], items: [el.dataset.item], n: 1 }); },
};
