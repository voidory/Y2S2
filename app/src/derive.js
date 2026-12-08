// Derivation ladders for the lecture outline (CM2041 first): a derivation as labelled steps, worked, then faded.
//   Worked: every step shown, each with its subgoal label (what the step is for) and the principle that licenses it.
//   Write it yourself: the last k steps are hidden but keep their labels, so each blank says what to produce. For
//   each hidden step you name the principle (pick one of four), write the step on paper, show it, and mark yourself.
//   A run is logged as a guided attempt (kind "learn", src "derive"); all right hides one more step next time, under
//   half hides one fewer (the learn page's rule).
// Grounds (reports/physical-outline_v1_2026-12-08.md): subgoal labels help transfer (Catrambone); backward fading
// beats example–problem pairs (Renkl & Atkinson); fading plus "which principle?" prompts gave near and far transfer
// (Atkinson, Renkl & Merrill 2003). The pick is a menu, not a written explanation, to keep the prompt cheap.
import { store } from './store.js';
import { esc, hooks, nav, rich, uid } from './core.js';

const MARK = { had: 1, part: 0.5, miss: 0 };
const MARK_WORD = { had: 'had it', part: 'partly', miss: 'missed it' };
const fades = () => store.prefs.deriveFade || {};
const R = new Map();  // node key → the run in progress { k, picks: [], shown: [], marks: [], start }
const CTX = new Map(); // node key → { node, P (principles), chunk, lecture }
const tex = s => `<div class="dv-tex">${rich(`$$${s}$$`)}</div>`;

const runsOf = k => store.progress.attempts.filter(a => a.src === 'derive' && a.ref === k);
// four principle options for a step: the right one first in the data, shuffled by a stable order per step
function options(c, i) {
  const right = c.node.steps[i].why, keys = Object.keys(c.P);
  const near = [...new Set(c.node.steps.map(s => s.why))].filter(k => k !== right);
  const pool = [...near, ...keys.filter(k => k !== right && !near.includes(k))].slice(0, 3);
  const all = [right, ...pool];
  const h = [...`${c.node.id}${i}`].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  return all.map((k, j) => [k, (h >> (j * 3)) & 7]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
}

export function deriveHTML(node, ctx) {
  const k = `${ctx.lecture}/${node.id}`;
  CTX.set(k, { node, ...ctx });
  const c = CTX.get(k), run = R.get(k), n = node.steps.length;
  const hide = run ? run.k : 0, first = n - hide;
  const done = run && run.marks.filter(Boolean).length === hide;
  const runs = runsOf(k), last = runs[runs.length - 1];
  const steps = node.steps.map((s, i) => {
    const hidden = i >= first, cur = hidden && run && !done && i === first + run.marks.filter(Boolean).length;
    const shown = !hidden || run?.shown[i];
    const pick = run?.picks[i];
    const princ = `<span class="dv-why" title="the principle">${esc(c.P[s.why] || s.why)}</span>`;
    let body;
    if (!hidden) body = `${tex(s.tex)}${princ}`;
    else if (!cur && !shown) body = '<p class="dv-blank">write this step</p>';
    else {
      const pickHTML = pick == null
        ? `<p class="dv-q">Which principle gets you this step?</p><div class="dv-opts">${options(c, i).map(o => `<button type="button" data-a="dv-pick" data-k="${esc(k)}" data-i="${i}" data-o="${esc(o)}">${esc(c.P[o] || o)}</button>`).join('')}</div>`
        : `<p class="dv-picked ${pick === s.why ? 'ok' : 'no'}">${pick === s.why ? 'Right' : `Not quite: you picked "${esc(c.P[pick] || pick)}"`}. ${princ}</p>`;
      const showHTML = pick == null ? '' : !shown ? `<p class="dv-act"><span class="sm">Write it on paper, then</span> <button type="button" class="start" data-a="dv-show" data-k="${esc(k)}" data-i="${i}">show the step</button></p>`
        : `${tex(s.tex)}${run.marks[i] ? `<p class="dv-marked">${MARK_WORD[run.marks[i]]}</p>` : `<p class="dv-act">Your step was… ${Object.keys(MARK).map(m => `<button type="button" data-a="dv-mark" data-k="${esc(k)}" data-i="${i}" data-m="${m}">${MARK_WORD[m]}</button>`).join('')}</p>`}`;
      body = cur || shown ? `${pickHTML}${showHTML}` : '';
      if (!cur && shown) body = `${tex(s.tex)}${princ}${run.marks[i] ? `<p class="dv-marked">${MARK_WORD[run.marks[i]]}</p>` : ''}`;
    }
    return `<li class="dv-s${hidden ? ' hid' : ''}${cur ? ' cur' : ''}"><p class="dv-goal"><b>${i + 1}</b> ${esc(s.goal)}</p>${body}</li>`;
  }).join('');
  const nextK = fades()[k] || 1;
  let foot;
  if (!run) foot = `<p class="dv-foot"><button type="button" class="start" data-a="dv-start" data-k="${esc(k)}">Write it yourself · last ${nextK} of ${n} step${n > 1 ? 's' : ''} hidden</button> <span class="sm">${runs.length ? `${runs.length} run${runs.length > 1 ? 's' : ''}, last ${Math.round(last.score * 100)}%` : 'Read it worked first, then hide the end and write it.'}</span></p>`;
  else if (done) {
    const sc = run.marks.filter(Boolean).reduce((s, m) => s + MARK[m], 0) / hide, pr = run.picks.filter((p, i) => p != null && p === node.steps[i].why).length;
    foot = `<p class="dv-foot"><span><b>${Math.round(sc * 100)}%</b> of the hidden steps, ${pr} of ${hide} principle${hide > 1 ? 's' : ''} named. Logged as a guided attempt. Next time: last ${fades()[k] || hide} hidden.</span>
      <button type="button" data-a="dv-again" data-k="${esc(k)}">again</button> <button type="button" class="link" data-a="dv-stop" data-k="${esc(k)}">show it worked</button></p>`;
  } else foot = `<p class="dv-foot sm">${hide} hidden. Each blank keeps its label: that is what the step must produce. <button type="button" class="link" data-a="dv-stop" data-k="${esc(k)}">stop and show it worked</button></p>`;
  return `<div class="dv" data-k="${esc(k)}"><div class="dv-given"><p><span class="dv-lab">from</span>${tex(node.given || '')}</p><p><span class="dv-lab">to</span>${tex(node.target)}</p></div>
    <ol class="dv-steps">${steps}</ol>${foot}</div>`;
}

function finish(k) {
  const c = CTX.get(k), run = R.get(k), marked = run.marks.filter(Boolean);
  const sc = marked.reduce((s, m) => s + MARK[m], 0) / marked.length;
  store.addAttempt({ id: uid(), t: Date.now(), kind: 'learn', src: 'derive', ref: k, chunk: c.chunk || null, item: null, stage: 1,
    score: Math.round(sc * 1000) / 1000, marks: marked.length, fade: run.k, steps: run.marks.map(m => m || null),
    principles: run.picks.map((p, i) => (p == null ? null : p === c.node.steps[i].why)), secs: Math.round((Date.now() - run.start) / 1000), err: null });
  const n = c.node.steps.length, next = sc >= 1 ? Math.min(n, run.k + 1) : sc < 0.5 ? Math.max(1, run.k - 1) : run.k;
  store.setPref('deriveFade', { ...fades(), [k]: next });
  nav();
}
const redraw = k => hooks.outline?.repaint?.(CTX.get(k)?.node.id);
export const deriveActions = {
  'dv-start': el => { const k = el.dataset.k, c = CTX.get(k); R.set(k, { k: Math.min(c.node.steps.length, fades()[k] || 1), picks: [], shown: [], marks: [], start: Date.now() }); redraw(k); },
  'dv-again': el => deriveActions['dv-start'](el),
  'dv-stop': el => { R.delete(el.dataset.k); redraw(el.dataset.k); },
  'dv-pick': el => { const run = R.get(el.dataset.k); if (!run) return; run.picks[+el.dataset.i] = el.dataset.o; redraw(el.dataset.k); },
  'dv-show': el => { const run = R.get(el.dataset.k); if (!run) return; run.shown[+el.dataset.i] = true; redraw(el.dataset.k); },
  'dv-mark': el => {
    const k = el.dataset.k, run = R.get(k);
    if (!run) return;
    run.marks[+el.dataset.i] = el.dataset.m;
    if (run.marks.filter(Boolean).length === run.k) finish(k);
    redraw(k);
  },
};
export const deriveRunning = () => R.size > 0;
