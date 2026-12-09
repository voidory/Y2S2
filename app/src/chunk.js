// Chunk page: one chunk's items, attempts and findings.

import { blankFill } from './gen.js';
import { PARAMS, STAGES, rank } from './model.js';
import { store } from './store.js';
import { ASK, KIND, app, areaName, lectureLinks, lectureLinesHTML, asName, chunkOf, dock, esc, findings, fmtTime, isTriage, mechHTML, modOf, neqBadge, pct, peek, shownM, plural, read, rich, schemeHTML, stage, when } from './core.js';
import { startSession } from './session.js';
import { entries } from './lexicon.js';

export function renderChunk(key) {
  const { mod, chunk, code, id } = chunkOf(key);
  if (!chunk) { stage.innerHTML = `<div class="pg"><h1>Chunk not found</h1><p class="lede">There is no chunk called ${esc(key)} in the loaded content.</p></div>`; read.innerHTML = ''; dock.innerHTML = ''; return; }
  const { list } = rank(app.content, store.progress.attempts, Date.now(), code);
  const v = list.find(x => x.key === key).v;
  const items = app.content.items.filter(i => i.chunk === key);
  const lexIn = app.content.lexicon.filter(e => e.chunk === key), lexDiff = lexIn.filter(e => e.differs).length;
  const drawn = lexIn.filter(e => e.r), mechs = [...lexIn.flatMap(e => e.mech || []), ...(chunk.mechs || [])];
  const atts = store.progress.attempts.filter(a => a.chunk === key && !isTriage(a)).sort((a, b) => b.t - a.t);
  const tri = store.progress.attempts.filter(a => a.chunk === key && a.kind === 'triage');
  const facts = [['area', esc(areaName(mod, id[0]))], ['kind', esc(KIND[chunk.kind] || chunk.kind || '')], ['marks', chunk.notes ? 'none on open papers: a notes-only chunk, weighted as 4 marks' : chunk.marks],
    ['stage', v.seen ? STAGES[v.stage] : 'not started'], ['mastery', v.seen && v.free ? `${pct(v.m)} (target ${pct(PARAMS.target)})` : v.seen ? 'learning: shown after a first attempt at independent or timed' : 'untried'],
    ...(v.seen ? [['half-life', `${v.h.toFixed(1)} days`], ['last', v.elapsed < 1 ? 'today' : `${Math.round(v.elapsed)} days ago`]] : []),
    ...(v.lastErr ? [['last error', `${esc(v.lastErr)}${v.repeat ? ', twice' : ''}`]] : []),
    ...(tri.length ? [['triage', `${tri.filter(a => a.score >= 1).length} of ${tri.length} named`]] : []),
    ['in', esc((chunk.scope || []).map(asName).join(', ') || '–')]];
  stage.innerHTML = `<div class="pg wide"><div class="chead" style="--m:${shownM(v).toFixed(3)}"><span class="code">${esc(code)} ${esc(id)}</span><h1>${esc(chunk.name)}</h1></div>
    <p class="lede">${peekWords(esc(chunk.blurb || ''), lexIn)}</p>
    <dl class="facts">${facts.map(([k, x]) => `<div><dt>${k}</dt><dd>${x}</dd></div>`).join('')}</dl>
    ${(lk => lk.length ? `<h2 class="h2">In the lectures <span class="sm">${plural(lk.length, 'claim')}</span></h2>${lectureLinesHTML(lk)}` : '')(lectureLinks(key))}
    ${mechHTML(mechs)}
    ${drawn.length ? `<h2 class="h2">Reactions <span class="sm">${entries(lexIn.length)}${lexDiff ? `, ${lexDiff} where the course and the textbook differ` : ''} · <button type="button" class="link" data-a="lex-chunk" data-key="${esc(key)}">open them in the lexicon</button></span></h2>
      <div class="strip" role="list">${drawn.map(e => `<a class="strip-i" role="listitem" href="#/lexicon" data-a="lex-show" data-entry="${esc(e.id)}"><b>${e.nameHTML || esc(e.name)}${e.differs ? ' <span class="neq" title="Course and textbook differ">≠</span>' : ''}</b><span class="thumb">${schemeHTML(e)}</span></a>`).join('')}</div>`
      : lexIn.length ? `<p><button type="button" class="link" data-a="lex-chunk" data-key="${esc(key)}">${entries(lexIn.length)} in the lexicon</button>${lexDiff ? `, ${lexDiff} where the course and the textbook differ` : ''}.</p>` : ''}
    <h2 class="h2">Questions <span class="sm">${items.length}</span></h2>${items.length ? `<table class="itbl"><thead><tr><th>Question</th><th>Kind</th><th>Marks</th><th>Basis</th><th><span class="vh">Action</span></th></tr></thead><tbody>${items.map(it => {
      const ent = it.entry && app.lexById.get(it.entry);
      const q = ent ? `<span class="thumb">${rich(it.prompt)}</span>` : `<span class="clamp">${rich(blankFill(it.prompt).replace(/<figure[\s\S]*?<\/figure>|<table[\s\S]*?<\/table>/g, ' (figure) ').replace(/<x-(?:mols|scheme)\b[^>]*><\/x-(?:mols|scheme)>/g, ' (structures) '))}</span>`;
      return `<tr><td class="q">${q}${ent ? `<small>${ent.nameHTML || esc(ent.name)} ${neqBadge(ent)}</small>` : ''}</td><td>${ent ? ASK[it.ask] || 'Self-marked' : it.type === 'numeric' ? 'Numeric' : 'Self-marked'}</td><td class="n">${plural(it.marks, 'mark')}</td>
        <td class="sm">${it.author === 'claude' ? (ent ? 'Claude-written drill' : 'Claude-written') : esc(it.source)}</td><td><button type="button" class="act-w" data-a="practice-item" data-key="${esc(key)}" data-item="${esc(it.id)}">Try</button></td></tr>`; }).join('')}</tbody></table>` : '<p class="sm">No items yet.</p>'}
    <h2 class="h2">Attempts</h2>${atts.length ? `<ol class="tbl">${atts.slice(0, 30).map(a => `<li><span>${when(a.t)} · ${Math.round(a.score * a.marks * 10) / 10} of ${a.marks} at ${STAGES[a.stage] || ''}${a.err ? ` · <b>${esc(a.err)}</b>` : ''}</span><span class="n">${fmtTime(a.secs || 0)}</span><span></span></li>`).join('')}</ol>` : '<p class="sm">No attempts yet.</p>'}</div>`;
  const fl = findings().flags.filter(f => f.chunks.includes(key));
  // The readout only carries Stats findings here; with none, the stage takes the full width.
  read.innerHTML = fl.length ? `<h2>From Stats</h2>${fl.map(f => `<div class="fx"><p class="fxn">${esc(f.name)}</p><button type="button" class="fxb" data-a="fix" data-key="${esc(f.key)}">▸ ${esc(f.fix.label)}</button></div>`).join('')}` : '';
  document.body.dataset.read = fl.length ? '' : 'none';
  dock.innerHTML = `<div class="ticket"><p class="sent">Five questions from ${esc(chunk.name)}.</p><a class="quiet" href="#/practice">index</a>${items.length ? `<button type="button" class="start" data-a="practice-chunk" data-key="${esc(key)}"><span class="tri"></span>Start</button>` : ''}</div>`;
}

// Reagent words in a chunk's description that name one of its reactions become peeks: the short reagent above the
// arrow (TsCl, PBr3) or a named reaction's first word (Mitsunobu). Whole words, first occurrence only.
function peekWords(text, lexIn) {
  const plain = h => String(h || '').replace(/<[^>]+>/g, '');
  const seen = new Set();
  for (const e of lexIn.filter(x => x.r)) {
    const words = [plain(e.above).split(/[,;(]/)[0].trim(), /^[A-Z][a-z]{3,}/.test(e.name) ? e.name.split(/[\s:–-]/)[0] : ''].filter(w => w && w.length > 2 && !/\s/.test(w));
    for (const w of words) {
      if (seen.has(w)) continue;
      const re = new RegExp(`(^|[\\s(;,])(${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?=[\\s),;.:]|$)`);
      if (re.test(text)) { text = text.replace(re, (m, pre, word) => `${pre}${peek(e.id, word)}`); seen.add(w); }
    }
  }
  return text;
}

const focusModule = key => { const code = String(key).split('/')[0]; if (modOf(code)) store.setPref('module', code); };
export const chunkActions = {
  'practice-chunk': el => { focusModule(el.dataset.key); startSession({ mode: 'solve', code: el.dataset.key.split('/')[0], seq: [el.dataset.key], n: 5 }); },
  'practice-item': el => { focusModule(el.dataset.key); startSession({ mode: 'solve', code: el.dataset.key.split('/')[0], seq: [el.dataset.key], items: [el.dataset.item], n: 1 }); },
};
