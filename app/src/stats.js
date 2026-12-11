// Stats: the pattern findings (detect.js) with their fixes, mastery against the run-up to each assessment, the
// scheduler's calibration, and the log of every attempt (log.js) as the last section.

import { slipInfo } from './slips.js';
import { logHTML } from './log.js';
import { CALIBRATION_MIN, PARAMS, calibration, rank } from './model.js';
import { store } from './store.js';
import { app, asName, assessments, chunkSchemes, currentModule, detectPrefs, dock, dot, esc, findings, idOf, mastText, modOf, nameOf, nav, noContent, openMenu, pct, read, rich, say, schemeHTML, setDetect, shownM, stage, ui, when, WORD } from './core.js';

export function renderStats() {
  if (!app.content.modules.length) return noContent();
  const code = currentModule().code;
  const F = findings(code), p = detectPrefs();
  ui.statsCode = code;
  const log = logHTML();   // the log is this page's last section (11 Dec): patterns, run-up, calibration, then every attempt
  // The page is long since the log joined it: a contents line jumps to each section (buttons, not #anchors, which the router owns).
  const n = store.progress.attempts.filter(a => String(a.chunk).startsWith(`${code}/`)).length;
  const toc = [['st-pat', 'patterns'], ['st-run', 'run-up'], ['st-cal', 'is the scheduler right'], ['log', `every attempt (${n})`]];
  stage.innerHTML = `<div class="sx"><p class="sx-toc" role="navigation" aria-label="On this page">${toc.map(([id, w]) => `<button type="button" class="link" data-a="st-jump" data-to="${id}">${w}</button>`).join('<span class="sl">·</span>')}</p>${findingsHTML(F, p)}${runupHTML(F, code)}${calibrationHTML()}${log.body}</div>`;
  read.innerHTML = `<h2>How it decides</h2>
    <p>Nothing is looked for until the log holds <b>${p.minTotal}</b> attempts (${F.total} now). After that, each pattern compares two kinds of attempt on one chunk and needs <b>${p.minSide}</b> on each side.</p>
    <ol class="dets">${F.status.map(s => `<li class="${!F.active ? 'off' : s.count ? 'on' : ''}"><b>${esc(s.name)}</b><span class="st">${!F.active ? 'warming up' : s.count ? `${s.count} found` : 'watching'}</span><small>needs ${esc(s.needs)}</small></li>`).join('')}</ol>
    <p class="hd2">How sure</p><p class="sm">Each pattern is a proxy, chosen by Claude's judgement from general findings on scaffolding, spacing and overconfidence; none is checked against your marks yet. After each mock, the patterns that predicted lost marks stay and the rest are dropped. "Not useful" is recorded for the same check.</p>
    <div class="side-log">${log.side}</div>`;
  const topF = F.flags[0];
  dock.innerHTML = `<div class="ticket"><p class="sent">Look for patterns after <span class="w" data-a="st-min" aria-haspopup="menu">${p.minTotal}</span> attempts, with <span class="w" data-a="st-side" aria-haspopup="menu">${p.minSide}</span> on each side.</p>
    ${topF ? `<button type="button" class="start" data-a="fix" data-key="${esc(topF.key)}"><span class="tri"></span>${esc(topF.fix.label)} · ${topF.chunks.map(idOf).join(', ')}</button>` : `<button type="button" class="start" data-a="start-default"><span class="tri"></span>Start practice</button>`}</div>`;
}
function findingsHTML(F, p) {
  if (!F.active) {
    return `<section class="warm" id="st-pat"><p class="big">Not looking yet: <b>${F.total}</b> of ${F.need} attempts.</p>
      <div class="meter" aria-hidden="true"><i style="width:${Math.min(100, 100 * F.total / F.need)}%"></i></div>
      <p class="sm">Below ${F.need} attempts, a pattern is more likely to be chance than you. Keep going; patterns appear here once there is enough to go on.</p></section>`;
  }
  const dis = p.dismissed.length ? `<span class="sm"> · ${p.dismissed.length} dismissed <button type="button" class="link" data-a="st-undismiss">restore</button></span>` : '';
  if (!F.flags.length) return `<section class="warm" id="st-pat"><p class="big">Watching ${F.total} attempts. <b>No patterns</b> yet.${dis}</p><p class="sm">Each pattern needs ${p.minSide} attempts on each side of its comparison on one chunk. The list on the right says what each one waits for.</p></section>`;
  return `<section class="fl" id="st-pat"><p class="big"><b>${F.flags.length}</b> pattern${F.flags.length > 1 ? 's' : ''} in ${F.total} attempts${dis}</p>
    <ol>${F.flags.map((f, i) => `<li class="f${i === 0 ? ' top' : ''}">
      <p class="cd">${f.chunks.map(k => esc(idOf(k))).join('<span class="amp">·</span>')}</p>
      <div class="bd"><h3>${esc(f.name)}<span class="chn">${f.chunks.map(k => esc(nameOf(k))).join(' and ')}</span></h3>
        <p class="says">${esc(f.says)}</p>
        <p class="ev">${f.evidence.map(([l, xs]) => `<span class="evl">${esc(l)}</span><span class="dots">${xs.map(a => `<span title="${when(a.t)}${a.note ? `: ${esc(a.note)}` : ''}${a.secs && f.kind === 'slow' ? `: ${a.secs} s` : ''}">${['confusion', 'habit', 'slow'].includes(f.kind) ? '×' : dot(a)}</span>`).join('')}</span>`).join('')}</p>
        ${f.kind === 'confusion' ? `<p class="sm">${f.evidence[0][1].map(a => `${when(a.t)}: ${esc(a.note)}`).join(' · ')}</p>${pairHTML(f.chunks)}` : ''}
        ${f.kind === 'habit' ? `<p class="sm">${rich(slipInfo(f.slip)?.label || f.slip)} · ${f.evidence[0][1].map(a => `${when(a.t)} ${esc(idOf(a.chunk))}`).join(' · ')}</p>` : ''}
      </div>
      <div class="act"><button type="button" class="fixb" data-a="fix" data-key="${esc(f.key)}">▸ ${esc(f.fix.label)}</button><p class="sm">${esc(f.fix.plan)}</p><button type="button" class="link" data-a="st-dismiss" data-key="${esc(f.key)}">not useful</button></div></li>`).join('')}</ol></section>`;
}
function runupHTML(F, code) {
  const DAY = 864e5, NOW = Date.now();
  const mod = modOf(code);
  const as = assessments(code).map(a => ({ ...a, t: Date.parse(a.when) })).filter(a => a.t > NOW).sort((x, y) => x.t - y.t);
  const { list } = rank(app.content, store.progress.attempts, NOW, code);
  const byId = Object.fromEntries(list.map(r => [r.chunk.id, r]));
  const fmt = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const flagged = new Set(F.flags.flatMap(f => f.chunks));
  const modsW = `<span class="mods">${esc(WORD[code] || code)}</span>`;
  const anyPh = as.some(a => a.placeholder);
  if (!as.length) return `<section class="ru" id="st-run"><h2 class="sh">Mastery against the run-up ${modsW}</h2><p class="sm">No assessment dates ahead. Set them in calendar.json.</p></section>`;
  const end = as.at(-1).t + 0.12 * (as.at(-1).t - NOW), span = end - NOW, x = t => `${(100 * (t - NOW) / span).toFixed(2)}%`;
  const months = [];
  for (let d = new Date(NOW); d.getTime() < end; d.setMonth(d.getMonth() + 1, 1)) months.push(new Date(d.getFullYear(), d.getMonth(), 1).getTime());
  return `<section class="ru" id="st-run"><h2 class="sh">Mastery against the run-up ${modsW}<span class="ph">as of today${anyPh ? ' · * placeholder dates, not yet known' : ''}</span></h2>
    <div class="ruler" aria-hidden="true">${months.filter(t => t > NOW).map(t => `<span class="mo" style="left:${x(t)}">${new Date(t).toLocaleDateString('en-GB', { month: 'short' })}</span>`).join('')}
      <span class="today" style="left:0">today</span>${as.map(a => `<span class="mock" style="left:${x(a.t - 7 * DAY)}"></span><span class="as" style="left:${x(a.t)}"><b>${asName(a.id)}</b></span>`).join('')}</div>
    <div class="cols" style="--n:${as.length}">${as.map(a => {
      const cs = mod.chunks.filter(c => (c.scope || []).includes(a.id)).sort((p, q) => q.marks - p.marks);
      const below = cs.filter(c => { const v = byId[c.id]?.v; return !v?.seen || !v.free || v.m < PARAMS.target; }).length;
      return `<section class="col"><p class="chd"><span class="an">${asName(a.id)}</span><span class="ad">${fmt(a.t)}${a.placeholder ? '*' : ''} · ${Math.round((a.t - NOW) / DAY)} days · mock ${fmt(a.t - 7 * DAY)}</span><span class="ab"><b>${below}</b> of ${cs.length} below target</span></p>
        <ol>${cs.map(c => { const v = byId[c.id]?.v, m = shownM(v); return `<li class="row" style="--m:${m.toFixed(3)}"><span class="id">${esc(c.id)}${flagged.has(`${code}/${c.id}`) ? '<i class="fg" title="a pattern names this chunk">!</i>' : ''}</span><a class="nm" href="#/chunk/${esc(`${code}/${c.id}`)}">${esc(c.name)}</a><span class="mk">${mastText(v)}</span><span class="bar"><i style="width:${(m * 100).toFixed(0)}%"></i><u style="left:${PARAMS.target * 100}%"></u></span></li>`; }).join('')}</ol></section>`;
    }).join('')}</div></section>`;
}

export const statsActions = {
  'st-jump': el => document.getElementById(el.dataset.to)?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }),
  'st-dismiss': el => { setDetect({ dismissed: [...detectPrefs().dismissed, { key: el.dataset.key, t: Date.now() }] }); nav(); renderStats(); say('Dismissed. It is kept for the mock check.'); },
  'st-undismiss': () => { setDetect({ dismissed: [] }); nav(); renderStats(); },
  'st-min': el => openMenu(el, [['20', '20', 'quick, more false alarms'], ['40', '40', 'default'], ['80', '80', 'cautious'], ['200', '200', 'very cautious']], String(detectPrefs().minTotal), v => { setDetect({ minTotal: +v }); nav(); renderStats(); }),
  'st-side': el => openMenu(el, [['2', '2', 'quick, noisy'], ['3', '3', 'default'], ['4', '4', ''], ['5', '5', 'cautious']], String(detectPrefs().minSide), v => { setDetect({ minSide: +v }); nav(); renderStats(); }),
};

// Does the scheduler's prediction come true? Hidden until enough attempts carry one (see model.js calibration).
function calibrationHTML() {
  const C = calibration(store.progress.attempts);
  const head = '<h2 class="sh">Is the scheduler right about you?</h2>';
  if (C.n < CALIBRATION_MIN) {
    return `<section class="cal" id="st-cal">${head}<p class="sm">Each attempt now records the score the scheduler expected. Once ${CALIBRATION_MIN} attempts on chunks you had tried before have one (${C.n} so far), this compares expected with actual, and later the spacing settings can be fitted to your own record.</p></section>`;
  }
  const better = C.brier < C.base;
  const confRows = C.conf.filter(r => r.n);
  return `<section class="cal" id="st-cal">${head}
    <p class="sm">${C.n} attempts with a prediction. Prediction error (Brier score, lower is better): <b>${C.brier.toFixed(3)}</b>, against <b>${C.base.toFixed(3)}</b> for always guessing your average score. ${better ? 'The scheduler predicts better than that guess.' : '<b>The scheduler predicts no better than that guess</b>: its settings do not fit you yet.'}</p>
    <table class="dat"><tr><th>expected score</th><th>attempts</th><th>mean expected</th><th>mean actual</th></tr>${C.bins.map(b => `<tr><td>${pct(b.lo)}–${pct(b.hi)}</td><td>${b.n}</td><td>${b.n ? pct(b.pred) : '–'}</td><td>${b.n ? pct(b.score) : '–'}</td></tr>`).join('')}</table>
    ${confRows.length ? `<p class="sm">Full marks by how sure you said you were: ${confRows.map(r => `${esc(r.conf)} ${pct(r.full)} of ${r.n}`).join(' · ')}.${C.rated < 20 ? ' Too few to read much into yet.' : ''}</p>` : ''}</section>`;
}

// Two organic chunks you mix up, side by side: each one's first reaction, so the contrast is in view.
function pairHTML(keys) {
  const ex = keys.map(k => chunkSchemes(k)[0]);
  if (ex.some(e => !e)) return '';
  return `<div class="pair">${ex.map((e, i) => `<div><p class="sm">${esc(idOf(keys[i]))} · ${e.nameHTML || esc(e.name)}</p><span class="thumb">${schemeHTML(e)}</span></div>`).join('')}</div>`;
}
