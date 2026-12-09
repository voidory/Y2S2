// Sessions: practice (solve) and naming rounds (triage). Session specs and picks come from plan.js.

import { fill, fmtNum, generate, markNumeric } from './gen.js';
import { STEPS, cleanSeed, diagnose, slipInfo, slipState } from './slips.js';
import { ERRORS, ERROR_HINT, STAGES, itemGens, targetSecs } from './model.js';
import { store } from './store.js';
import { fixSpec, sessionPick, triageStems } from './plan.js';
import { $, app, areaName, lectureLinks, lectureLinksHTML, beyondHTML, checkHTML, currentModule, differsHTML, dock, esc, findings, fmtTime, go, hooks, idOf, KC, modOf, nameOf, nav, plural, rand32, read, rich, say, setTimer, shownM, stage, stopTimer, taughtHTML, toast, ui, uid } from './core.js';

let S = null;            // the running session: { spec, ss, results, cur, tri, done }
const TRIAGE_SECS = 20;
export const resetSession = () => { S = null; };
// Shake a dock element on a rejected or wrong answer. Retriggers on each call; CSS drops it under reduced-motion.
function shake(el) { if (!el) return; el.classList.remove('refuse'); void el.offsetWidth; el.classList.add('refuse'); }
export function startFix(f) { startSession(fixSpec(f, app.content)); }

// A session object for a spec, or null (with a toast) when the spec can't be filled.
function makeSession(spec) {
  const s = { spec, ss: { picks: [], skipped: new Set() }, results: [], cur: null, done: false };
  if (spec.mode !== 'triage') return s;
  const stems = triageStems(app.content, spec);
  if (!stems.length) { toast('Naming needs items in at least two chunks: choose more chunks or a wider scope.'); return null; }
  s.tri = { i: 0, locked: false, stems: stems.map(item => {
    const seed = rand32(), gv = item.gen ? generate(item.gen, seed) : null;
    return { item, seed, html: gv ? fill(item.prompt, gv.values, gv.params, item.sf) : item.prompt };
  }) };
  return s;
}
export function startSession(spec) {
  const s = makeSession(spec);
  if (!s) return;
  S = s;
  if (location.hash === '#/session') hooks.route(); else location.hash = '#/session';
}

function makeCur(pick) {
  const it = pick.item, attempts = store.progress.attempts;
  const seed = it.gen ? cleanSeed(it.gen, rand32) : rand32();
  const open = it.gen ? Object.values(slipState(attempts, itemGens(app.content))).filter(s => s.open && s.gen === it.gen) : [];
  return {
    pick, it, seed, stage: pick.stage, start: Date.now(), phase: 'ask', result: null, ticks: new Set(), err: null,
    steps: {}, diag: null, slip: null, slip2: null, slipBy: null, because: open,
    g: it.gen ? generate(it.gen, seed) : null, wg: it.gen ? generate(it.gen, (seed ^ 0x5bd1e995) >>> 0) : null,
    showModel: pick.stage === 0 && it.type === 'self',
  };
}
// Self items: each rubric point carries its marks (past-paper items have `weights` summing to the part's marks;
// others count each point equally), so the score is the share of marks ticked.
const weights = it => it.weights || (it.rubric || [1]).map(() => 1);
const score = c => {
  if (c.it.type === 'numeric') return c.result ? c.result.score : 0;
  const w = weights(c.it), tot = w.reduce((a, b) => a + b, 0);
  return [...c.ticks].reduce((a, i) => a + (w[i] || 0), 0) / tot;
};
// One optional tap before the answer is shown: how sure you are. A right answer marked a guess never lengthens the
// spacing (model.js), and Stats compares how often each rating was right.
const CONF = [['sure', 'sure'], ['unsure', 'unsure'], ['guess', 'a guess']];
const confHTML = c => `<p class="conf" role="group" aria-label="How sure are you? Optional">How sure? ${CONF.map(([v, l]) => `<button type="button" data-a="s-conf" data-v="${v}" aria-pressed="${c.conf === v}">${l}</button>`).join('<span class="sl">/</span>')} <span class="sm">optional, before you check</span></p>`;
const timerText = (c, s, target) => (c.stage === 3 ? `${fmtTime(s)} of ${fmtTime(target)}` : fmtTime(s));
const planBanner = () => (S.spec.plan ? `<p class="plan"><b>${esc(S.spec.label)}</b>: ${esc(S.spec.plan)}. <span>Set up by Stats.</span></p>` : '');
function qline(done, res) {
  const n = Number.isFinite(S.spec.n) ? S.spec.n : Math.max(done + 1, 10);
  return `<ol class="qline" aria-label="${done} of ${Number.isFinite(S.spec.n) ? n : 'an open number of'} questions done">${Array.from({ length: n }, (_, i) => `<li class="${i < done ? `done${res[i] ? '' : ' x'}` : i === done ? 'now' : ''}"></li>`).join('')}</ol>`;
}
const ptop = (done, res, clock = '') => `<div class="ptop"><button type="button" class="back" data-a="s-back">← practice ${KC('Esc')}</button>${qline(done, res)}<span class="clock" id="clock">${clock}</span></div>`;

export function renderSession() {
  if (!S && currentModule()) S = makeSession(hooks.homeSpec());
  if (!S) { go('practice'); return; }
  if (S.tri) { renderTriage(); return; }
  if (!S.cur && !S.done) {
    const pick = sessionPick(app.content, store.progress.attempts, S.spec, S.ss);
    if (pick) S.cur = makeCur(pick); else S.done = true;
  }
  if (S.done) { renderSummary(); return; }
  renderQuestion();
}

function renderQuestion() {
  const c = S.cur, { it, pick, g, wg, stage: st } = c;
  const marks = it.marks, target = targetSecs(marks);
  const T = tpl => (g ? fill(tpl, g.values, g.params, it.sf) : tpl);
  const Wk = tpl => fill(tpl, wg.values, wg.params, it.sf);
  const secs = Math.round(((c.end || Date.now()) - c.start) / 1000);
  const source = it.author === 'claude' ? 'Claude-written' : esc(it.source || '');
  const e = it.entry ? app.lexById.get(it.entry) : null;
  // While answering, only where it is taught (a pointer, not the answer); the rest can give the answer away, so it
  // shows with the model answer (worked stage, or after Show answer).
  const pointer = e ? taughtHTML(e) : '';
  const notes = e ? taughtHTML(e) + beyondHTML(e) + differsHTML(e) + checkHTML(e) : '';
  const srcNote = it.check ? `<section class="unsettled"><h3><span class="qm" aria-hidden="true">!</span>About the source</h3><p>${rich(it.check)}</p></section>` : '';
  const model = `<h2>Model answer</h2><div class="ans">${rich(it.answer)}</div>${srcNote}`;
  const after = e ? `${notes}${e.key ? `<p class="open-h">How the keys mark it</p><p>${e.key}</p>` : ''}
    <p class="sm">${esc(e.name)}${e.seen?.length ? `. Seen in ${esc(e.seen.join(', '))}` : ''}. <a class="link" href="#/lexicon" data-a="lex-show" data-entry="${esc(e.id)}">Open in the lexicon</a></p>` : '';
  // the lecture claims that teach this item (a pointer, like "where it is taught"; opens in a new tab)
  const lk = lectureLinks(pick.key, it.id), lec = lk.length ? `<p class="hd2">In the lecture</p>${lectureLinksHTML(lk, { max: 3, tab: true })}` : '';
  const noHelp = '<h2>No help at this stage</h2><p class="sm">Switch to worked or guided above if you need it; the attempt is then logged at that stage.</p>';
  let main = '', aside = '', dk = '';
  if (c.phase === 'ask') {
    if (it.type === 'numeric') {
      const steps = st === 1 ? STEPS[it.gen] || [] : [];
      main = confHTML(c) + (steps.length ? `<div class="steps"><p class="lab">Intermediate first: it shows where a slip happened.</p>${steps.map(s => `<label class="step"><span>${rich(s.label)}</span><input data-step="${s.key}" inputmode="decimal" autocomplete="off" spellcheck="false"><span class="unit">${s.unit || ''}</span></label>`).join('')}</div>` : '');
      aside = st === 0 ? `<h2>Worked example, other numbers</h2><div class="ans"><p>${rich(Wk(it.prompt))}</p><p>${rich(Wk(it.worked))}</p></div>`
        : st === 1 && it.hint ? `<h2>Hint</h2><p>${rich(T(it.hint))}</p>` : st >= 2 ? noHelp : '';
      if (st < 2) aside += lec;
      aside += `<p class="hd2">How it is marked</p><p class="sm">${it.sf ? `${it.sf} significant figures; a wrong number of figures costs a mark.` : 'A whole number.'} E-notation works, as in 1.23e-4.</p>`;
      dk = `<form class="ticket" data-form="numeric"><label class="answer"><span>Answer</span><input id="v" inputmode="decimal" autocomplete="off" spellcheck="false" aria-label="Your answer"><span class="unit">${rich(T(it.unit || ''))}</span></label>
        <button type="button" class="quiet" data-a="s-skip">skip</button><button class="start" type="submit">Check ${KC('Enter')}</button></form>`;
    } else if (c.showModel) {
      main = '<p class="say">Study the model answer <span class="where-side">beside the question</span><span class="where-below">below</span>, then hide it and write your own from memory.</p>';
      aside = model + notes + lec;
      dk = `<div class="ticket"><p class="sent">Read it, then hide it and write it.</p><button type="button" class="quiet" data-a="s-skip">skip</button><button type="button" class="start" data-a="s-hide">Hide and answer ${KC('Enter')}</button></div>`;
    } else {
      main = `<p class="say">${it.ask === 'product' || it.ask === 'reagent' ? 'Draw it on paper.' : 'Write or draw your answer on paper.'} Then show the model answer and mark yourself point by point.</p>${confHTML(c)}`;
      aside = st >= 2 ? noHelp : `${st === 1 && it.hint ? `<h2>Hint</h2><p>${rich(T(it.hint))}</p>` : ''}${pointer}${lec}`;
      dk = `<div class="ticket"><p class="sent">Done it on paper?</p><button type="button" class="quiet" data-a="s-skip">skip</button><button type="button" class="start" data-a="s-reveal">Show answer ${KC('Space')}</button></div>`;
    }
  } else {
    const full = score(c) >= 1, slow = st === 3 && secs > target;
    if (full && slow && !c.err) c.err = 'time';
    if (it.type === 'numeric') {
      const got = Math.round(c.result.score * marks * 10) / 10;
      main = `<p class="verdict${c.result.ok ? '' : ' no'}">${c.result.score === 1 ? 'Right' : c.result.ok ? 'Value right' : 'Not right'}: ${got} <span class="of">of ${marks}</span>.</p>
        <p class="say">You wrote ${esc(c.answer)}. ${esc(c.result.note)}</p>${diagHTML(c)}`;
      aside = `<h2>Worked solution</h2><div class="ans"><p>${rich(T(it.worked))}</p></div>${lec}`;
    } else {
      main = `<ol class="rubric"><li><span class="cap">Tick each point your answer made</span></li>${(it.rubric || ['Matches the model answer']).map((r, i) => `<li><label><input type="checkbox" data-tick="${i}"${c.ticks.has(i) ? ' checked' : ''}><span>${rich(r)}</span>${it.weights ? `<span class="pts">${plural(it.weights[i], 'mark')}</span>` : ''}</label></li>`).join('')}</ol>`;
      aside = model + after + lec;
    }
    main += `<p class="pace">${fmtTime(secs)} taken, against a CA pace of ${fmtTime(target)}.</p>${errHTML(c, full, slow)}<p class="lognote" id="lognote" role="alert"></p>`;
    dk = `<div class="ticket"><p class="sent" id="logsent">${logSentence(c)}</p><button type="button" class="quiet" data-a="s-log-stop">log and stop</button><button type="button" class="start" data-a="s-log">Log and next ${KC('Enter')}</button></div>`;
  }
  const v = pick.v;
  stage.innerHTML = `<div class="pv qin enter">${ptop(S.results.length, S.results.map(r => r.score >= 1), timerText(c, secs, target))}
    <div class="phead" style="--m:${shownM(v).toFixed(3)}"><a class="code" href="#/chunk/${esc(pick.key)}">${esc(pick.chunk.id)}</a><h2 class="fn">${esc(pick.chunk.name)}</h2>
      <p class="stagew" role="group" aria-label="Stage for this question">${STAGES.map((s, i) => `<button type="button" data-a="s-stage" data-stage="${i}" aria-pressed="${i === st}"${c.phase === 'ask' ? '' : ' disabled'}>${s}</button>`).join('<span class="sl">/</span>')}</p>
      <p class="fa">${plural(marks, 'mark')} · ${source}</p></div>
    ${planBanner()}
    <div class="pbody" id="pbody">${c.phase === 'ask' && c.because?.length ? `<p class="because">Picked to check an open slip: ${c.because.map(s => rich(slipInfo(s.key)?.label || '')).join('; ')}.</p>` : ''}<div class="prompt">${rich(T(it.prompt))}</div>${main}</div></div>`;
  read.innerHTML = aside;
  // An answer or a worked example is study material, not help: the readout widens to sit beside the question.
  document.body.dataset.read = c.showModel || c.phase !== 'ask' || (it.type === 'numeric' && st === 0) ? 'wide' : '';
  dock.innerHTML = dk;
  const inp = stage.querySelector('[data-step]') || $('v');
  if (inp) inp.focus({ preventScroll: true });
  if (c.phase === 'ask' && !c.showModel) {
    setTimer(() => {
      const el = $('clock');
      if (!el) { stopTimer(); return; }
      const s = Math.round((Date.now() - c.start) / 1000);
      el.textContent = timerText(c, s, target);
      el.classList.toggle('over', c.stage === 3 && s > target);
    }, 1000);
  }
}
const logSentence = c => (needsErr(c) && !c.err ? 'Name what went wrong, then log it.' : 'Goes into the one attempt log.');
function needsErr(c) {
  const full = score(c) >= 1, slow = c.stage === 3 && (c.end - c.start) / 1000 > targetSecs(c.it.marks);
  return !full || slow;
}
function errHTML(c, full, slow) {
  return `<div id="errset"${!full || slow ? '' : ' hidden'}><p class="errs"><span id="errlead">${full ? 'Right but slow: confirm' : 'What went wrong?'}</span> ${ERRORS.map(e => `<button type="button" data-a="s-err" data-e="${e}" aria-pressed="${c.err === e}">${e}</button>`).join('<span class="sl"> / </span>')}</p>
    <p class="errhint" id="errhint">${c.err ? ERROR_HINT[c.err] : ''}</p></div>`;
}

// What the numbers say: step values, then the slip (or slips) the answer fits.
function diagHTML(c) {
  const d = c.diag;
  if (!d) return '';
  const steps = d.steps.length ? `<ul class="step-check">${d.steps.map(s => `<li class="${s.ok ? 'ok' : 'bad'}">${rich(s.label)}: you wrote ${esc(s.input)}${s.ok ? ', right' : `; it is ${fmtNum(s.want, 4)}${s.unit ? ` ${s.unit}` : ''}`}.</li>`).join('')}</ul>` : '';
  if (c.result.ok) return steps && d.steps.some(s => !s.ok) ? `<div class="diag">${steps}<p>The answer is right, but this step isn't: check how you got it.</p></div>` : steps;
  const where = d.where === 'after' ? ' Your step is right, so the slip came after it.' : d.where === 'before' ? ' Your step is already off, so the slip came at or before it.' : '';
  const lab = m => `${rich(m.slip.label)}${m.extra ? `, and ${rich(m.extra.label).toLowerCase()}` : ''}`;
  const fix = m => `<p>${rich(m.slip.fix)}</p>${m.extra ? `<p>${rich(m.extra.fix)}</p>` : ''}`;
  if (c.slipBy === 'none') return `<div class="diag">${steps}<p>Noted: not that slip.${where} Name what went wrong below.</p></div>`;
  if (!d.matches.length) return `<div class="diag">${steps}<h3>No slip I know gives this number</h3><p>${where.trim() || 'Compare your working with the worked solution <span class="where-side">beside it</span><span class="where-below">below</span>.'}</p><p class="sm">Your numbers are kept in the log, so new slips can be added from what you actually do.</p></div>`;
  if (d.matches.length === 1) {
    const m = d.matches[0];
    return `<div class="diag">${steps}<h3>Your number fits a slip</h3><p><b>${lab(m)}.</b></p>${fix(m)}
      <p class="sm">${m.byStep ? 'Your step value fits it too. ' : where.trim() ? `${where.trim()} ` : ''}Inferred from your numbers, so it may be wrong. <button type="button" class="link" data-a="s-slip-none">Not this one</button></p></div>`;
  }
  return `<div class="diag">${steps}<h3>Your number fits more than one slip: which was it?</h3>${where ? `<p>${where.trim()}</p>` : ''}
    <div class="slipc">${d.matches.map((m, i) => `<button type="button" data-a="s-slip" data-i="${i}" aria-pressed="${c.slip === m.key && c.slip2 === m.also}"><b>${lab(m)}</b><small>${rich(m.slip.fix)}</small></button>`).join('')}
    <button type="button" data-a="s-slip" data-i="-1" aria-pressed="${c.slipBy === 'none'}"><b>Something else</b></button></div></div>`;
}

function checkNumeric() {
  const c = S?.cur, inp = $('v');
  if (!c || c.phase !== 'ask') return;
  const ins = [...stage.querySelectorAll('[data-step]'), inp].filter(Boolean);
  if (!inp || !inp.value.trim()) {
    const at = ins.indexOf(document.activeElement);
    if (at >= 0 && at < ins.length - 1) { ins[at + 1].focus(); return; } // Enter in a step moves on
    toast('Type an answer first.'); shake(dock.querySelector('.ticket')); inp?.focus(); return;
  }
  stopTimer();
  c.end = Date.now(); c.answer = inp.value;
  c.steps = Object.fromEntries([...stage.querySelectorAll('[data-step]')].map(x => [x.dataset.step, x.value.trim()]).filter(([, v]) => v));
  c.result = markNumeric(inp.value, c.g.values.ans, { marks: c.it.marks, sf: c.it.sf });
  c.diag = c.it.gen ? diagnose(c.it.gen, c.g.values, inp.value, c.steps) : null;
  const m = c.diag?.matches;
  if (m?.length === 1) { c.slip = m[0].key; c.slip2 = m[0].also; c.err = m[0].slip.err; c.slipBy = 'auto'; }
  c.phase = 'mark'; renderQuestion();
  if (!c.result.ok) shake(dock.querySelector('.ticket'));
}

function logAttempt(stop) {
  const c = S.cur, s = score(c);
  const errVisible = !$('errset')?.hidden;
  if (errVisible && !c.err) { $('lognote').textContent = 'Name what went wrong first: the scheduler uses it to catch repeat errors.'; return; }
  store.addAttempt({
    id: uid(), t: Date.now(), chunk: c.pick.key, item: c.it.id, stage: c.stage, score: Math.round(s * 1000) / 1000,
    marks: c.it.marks, secs: Math.round((c.end - c.start) / 1000), err: errVisible ? c.err : null,
    seed: c.it.gen ? c.seed : undefined, answer: c.answer, ticks: c.it.type === 'self' ? [...c.ticks] : undefined,
    slip: c.slip || undefined, slip2: c.slip2 || undefined, slipBy: c.slip ? c.slipBy : undefined,
    steps: Object.keys(c.steps || {}).length ? c.steps : undefined,
    unmatched: c.diag && !c.result?.ok && !c.diag.matches.length ? true : undefined,
    fix: S.spec.fix || undefined,
    // For checking the scheduler (model.js calibration): what it expected, how fresh the memory was, how sure you were.
    pred: c.pick.v?.seen ? Math.round(c.pick.v.m * 1000) / 1000 : undefined,
    ret: c.pick.v?.seen ? Math.round(c.pick.v.R * 1000) / 1000 : undefined,
    conf: c.conf || undefined,
  });
  S.results.push({ key: c.pick.key, score: s, marks: c.it.marks, err: errVisible ? c.err : null, stage: c.stage });
  S.ss.picks.push({ key: c.pick.key, item: c.it.id });
  S.cur = null;
  if (stop) S.done = true;
  nav();
  say(`Logged: ${Math.round(s * c.it.marks * 10) / 10} of ${c.it.marks} marks on ${c.pick.chunk.id}.`);
  renderSession();
}

function renderSummary() {
  const R = S.results, full = R.filter(r => r.score >= 1).length;
  const F = findings();
  stage.innerHTML = `<div class="pv">${ptop(R.length, R.map(r => r.score >= 1))}
    <div class="pbody">${planBanner()}${R.length ? `<p class="verdict">${full} of ${R.length} at full marks.</p>
      <ol class="summary">${R.map(r => `<li><span class="cd">${esc(idOf(r.key))}</span><span>${esc(nameOf(r.key))}</span><span class="sc">${Math.round(r.score * r.marks * 10) / 10} of ${r.marks} · ${STAGES[r.stage]}</span><span class="er">${r.err ? `<b>${esc(r.err)}</b>` : ''}</span></li>`).join('')}</ol>
      <p class="say">Every attempt is in the log with its error class. The scheduler has re-ranked the chunks: a repeated error class or an open slip pulls its chunk forward.</p>${saveNudge()}`
      : '<p class="verdict no">No questions here.</p><p class="say">No chunk in this set has items. Choose other chunks or a wider scope on the practice page.</p>'}</div></div>`;
  read.innerHTML = `<h2>Session</h2><p class="sm">${F.active ? `Stats reads ${F.total} attempts and shows ${plural(F.flags.length, 'pattern')}.` : `Stats starts looking for patterns at ${F.need} attempts; ${F.total} so far.`}</p><p><a class="link" href="#/stats">Stats →</a></p>`;
  dock.innerHTML = `<div class="ticket"><p class="sent">${R.length ? 'Again, the same way?' : 'Back to the index.'}</p><button type="button" class="quiet" data-a="s-back">practice</button>${R.length ? `<button type="button" class="start" data-a="s-again"><span class="tri"></span>Again</button>` : ''}</div>`;
}

/* ---- triage: name each question's chunk, solve nothing. Measures selection; never moves mastery. */
function renderTriage() {
  const T = S.tri;
  if (T.i >= T.stems.length) { renderTriageDone(); return; }
  const s = T.stems[T.i];
  const keys = [...new Set(S.spec.chunks || T.stems.map(x => x.item.chunk))];
  const code = keys[0].split('/')[0], mod = modOf(code);
  const inSet = new Set(keys);
  const chunks = mod.chunks.filter(c => inSet.has(`${code}/${c.id}`));
  const areas = [...new Set(chunks.map(c => c.id[0]))];
  const res = T.stems.slice(0, T.i).map(x => x.right);
  stage.innerHTML = `<div class="pv">${ptop(T.i, res, `${TRIAGE_SECS} s`)}
    ${planBanner()}
    <div class="pbody"><div class="tri-stem">${rich(s.html)}</div><p class="tri-say" id="trisay"></p>
    <div class="cols board" style="--n:${areas.length}">${areas.map(a => `<section class="col"><h2 class="ah">${esc(areaName(mod, a))}</h2><ol>${chunks.filter(c => c.id[0] === a).map(c => `<li><button type="button" class="ch t1" data-a="t-pick" data-key="${esc(`${code}/${c.id}`)}"><span class="id">${esc(c.id)}</span><span class="nm">${esc(c.name)}</span><span class="pc"></span></button></li>`).join('')}</ol></section>`).join('')}</div></div></div>`;
  const right = res.filter(Boolean).length;
  read.innerHTML = `<h2>Name the chunk</h2><p>Which chunk does this question belong to? Don't solve it. ${TRIAGE_SECS} seconds each.</p><p class="sm">This measures selection: picking the method is the first mark you can lose. It never moves mastery. What you pick is kept, so Stats can see which chunks you mix up.</p>
    <dl><dt>named</dt><dd>${right} of ${T.i}</dd></dl>`;
  dock.innerHTML = `<div class="ticket"><p class="sent">${T.i + 1} of ${T.stems.length}: name the chunk.</p><button type="button" class="quiet" data-a="t-end">end round</button></div>`;
  T.locked = false; T.t0 = performance.now();
  stopTimer();
  setTimer(() => {
    const el = $('clock'), left = Math.max(0, Math.ceil(TRIAGE_SECS - (performance.now() - T.t0) / 1000));
    if (!el) { stopTimer(); return; }
    el.textContent = `${left} s`; el.classList.toggle('over', left <= 5);
    if (left <= 0) triageAnswer(null);
  }, 200);
}
function triageAnswer(key) {
  const T = S?.tri;
  if (!T || T.locked || T.i >= T.stems.length) return;
  T.locked = true; stopTimer();
  const s = T.stems[T.i], secs = Math.min(TRIAGE_SECS, (performance.now() - T.t0) / 1000), right = key === s.item.chunk;
  s.right = right; s.picked = key;
  store.addAttempt({ id: uid(), t: Date.now(), kind: 'triage', src: 'triage', chunk: s.item.chunk, picked: key, item: s.item.id,
    seed: s.item.gen ? s.seed : undefined, score: right ? 1 : 0, marks: 1, stage: 2, secs: Math.round(secs * 10) / 10,
    err: right ? null : 'selection', errBy: right ? undefined : 'drill', fix: S.spec.fix || undefined });
  nav();
  const btn = k => (k ? stage.querySelector(`[data-a="t-pick"][data-key="${CSS.escape(k)}"]`) : null);
  if (right) btn(key)?.classList.add('hit');
  else { btn(key)?.classList.add('miss'); btn(s.item.chunk)?.classList.add('reveal'); shake(dock.querySelector('.ticket')); }
  const ans = `${idOf(s.item.chunk)} ${nameOf(s.item.chunk)}`;
  const el = $('trisay');
  if (el) { el.textContent = right ? 'Right.' : key ? `It was ${ans}.` : `Time ran out: it was ${ans}.`; el.className = `tri-say ${right ? '' : 'bad'}`; }
  setTimeout(() => { if (S?.tri === T && ui.page === 'session') { T.i += 1; renderTriage(); } }, right ? 650 : 1700);
}
function renderTriageDone() {
  stopTimer();
  const T = S.tri, done = T.stems.filter(x => x.right != null), right = done.filter(x => x.right).length;
  const missed = done.filter(x => !x.right);
  stage.innerHTML = `<div class="pv">${ptop(done.length, done.map(x => x.right))}<div class="pbody">${planBanner()}<p class="verdict">${right} of ${done.length} named.</p>
    ${saveNudge()}${missed.length ? `<ol class="summary">${missed.map(x => `<li><span class="cd">${esc(idOf(x.item.chunk))}</span><span>${esc(nameOf(x.item.chunk))}</span><span class="sc">${x.picked ? `you chose ${esc(idOf(x.picked))}` : 'time ran out'}</span><span class="er">${x.picked ? esc(nameOf(x.picked)) : ''}</span></li>`).join('')}</ol>` : done.length ? '<p class="say">Every question named correctly.</p>' : ''}</div></div>`;
  read.innerHTML = '<h2>Round complete</h2><p class="sm">Each answer is in the log as a triage attempt, with what you picked.</p>';
  dock.innerHTML = `<div class="ticket"><p class="sent">Another round?</p><button type="button" class="quiet" data-a="s-back">practice</button><button type="button" class="start" data-a="s-again"><span class="tri"></span>Again</button></div>`;
}

// After a session: if real work lives only in this browser, say so and offer the save right there.
function saveNudge() {
  if (!store.needsSave()) return '';
  const n = store.unsaved(), d = store.daysSinceSave();
  return `<p class="save-nudge" id="save-nudge">${plural(n, 'attempt')} ${n === 1 ? 'is' : 'are'} only in this browser (${d === Infinity ? 'never saved to a file' : `last file ${Math.floor(d)} day${Math.floor(d) === 1 ? '' : 's'} ago`}). Clearing site data or a new browser would lose ${n === 1 ? 'it' : 'them'}. <button type="button" class="start ink" data-a="save-nudge">Save progress</button></p>`;
}
export const sessionActions = {
  'save-nudge': () => { store.exportProgress(); toast(`Saved ${plural(store.progress.attempts.length, 'attempt')} to a file.`); document.getElementById('save-nudge')?.remove(); nav(); },
  's-back': () => { stopTimer(); go('practice'); },
  's-again': () => startSession(S.spec),
  's-stage': el => { const c = S.cur; c.stage = +el.dataset.stage; c.showModel = c.stage === 0 && c.it.type === 'self'; c.start = Date.now(); stopTimer(); renderQuestion(); },
  's-reveal': () => { stopTimer(); S.cur.end = Date.now(); S.cur.phase = 'mark'; renderQuestion(); },
  's-hide': () => { S.cur.showModel = false; S.cur.start = Date.now(); renderQuestion(); },
  's-conf': el => {
    const c = S.cur; c.conf = c.conf === el.dataset.v ? null : el.dataset.v; // a second tap clears it
    stage.querySelectorAll('[data-a="s-conf"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === c.conf)));
  },
  's-skip': () => { stopTimer(); S.ss.skipped.add(S.cur.it.id); S.cur = null; renderSession(); },
  's-err': el => {
    const c = S.cur; c.err = el.dataset.e;
    stage.querySelectorAll('[data-a="s-err"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.e === c.err)));
    $('errhint').textContent = ERROR_HINT[c.err]; $('lognote').textContent = ''; $('logsent').textContent = logSentence(c);
  },
  's-slip': el => {
    const c = S.cur, m = c.diag?.matches[+el.dataset.i];
    if (m) Object.assign(c, { slip: m.key, slip2: m.also, err: m.slip.err, slipBy: 'chosen' });
    else Object.assign(c, { slip: null, slip2: null, slipBy: 'none', err: null });
    renderQuestion();
  },
  's-slip-none': () => { Object.assign(S.cur, { slip: null, slip2: null, slipBy: 'none', err: null }); renderQuestion(); },
  's-log': () => logAttempt(false),
  's-log-stop': () => logAttempt(true),
  't-pick': el => triageAnswer(el.dataset.key),
  't-end': () => { stopTimer(); S.tri.stems = S.tri.stems.slice(0, S.tri.i); renderTriage(); },
};

export function sessionKey(e, typing) {
  if (e.key === 'Escape') { e.preventDefault(); sessionActions['s-back'](); return; }
  if (!S || S.tri) return;
  const c = S.cur;
  if (!c) { if (e.key === 'Enter' && S.done && !typing) { e.preventDefault(); sessionActions['s-again'](); } return; }
  const onButton = e.target.closest?.('button, a');
  if (c.phase === 'ask' && c.it.type === 'numeric') {
    // Enter in a step input moves on; the answer input submits its form
    if (e.key === 'Enter' && e.target.matches?.('[data-step]')) { e.preventDefault(); checkNumeric(); }
    return;
  }
  // Enter logs from anywhere in the marking phase, a ticked rubric box included (Enter never toggles a checkbox).
  if (c.phase === 'mark' && e.key === 'Enter' && !e.target.matches?.('textarea')) { e.preventDefault(); logAttempt(false); return; }
  if (typing || onButton) return;
  if (c.phase === 'ask' && c.showModel && e.key === 'Enter') { e.preventDefault(); sessionActions['s-hide'](); }
  else if (c.phase === 'ask' && !c.showModel && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); sessionActions['s-reveal'](); }
}

document.addEventListener('submit', e => { if (e.target.dataset.form === 'numeric') { e.preventDefault(); checkNumeric(); } });
document.addEventListener('change', e => {
  const c = S?.cur;
  if (!c || !e.target.matches('[data-tick]')) return;
  e.target.checked ? c.ticks.add(+e.target.dataset.tick) : c.ticks.delete(+e.target.dataset.tick);
  const full = score(c) >= 1, slow = c.stage === 3 && (c.end - c.start) / 1000 > targetSecs(c.it.marks);
  $('errset').hidden = full && !slow;
  $('errlead').textContent = full ? 'Right but slow: confirm' : 'What went wrong?';
  $('logsent').textContent = logSentence(c);
});
