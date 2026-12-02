import { STAGE_LABEL, ERRORS, ERROR_HINT, PARAMS, rank, pickNext, replay, view, targetSecs } from './model.js';
import { generate, fill, markNumeric } from './gen.js';
import { store, mergePacks, readFile, BUNDLED_PACKS } from './store.js';
import { plate } from './plates.js';

const $view = document.getElementById('view');
let bundled = [];
let content = { modules: [], items: [] };
const ui = { sort: 'priority', mode: 'mastery', selected: null, hover: null, logFilter: null, lastBonds: {} };
const session = { cur: null, forceItem: null, forceChunk: null, forceStage: null, lastChunk: null, timer: null };

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const fmtTime = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

async function loadContent() {
  bundled = [];
  if (BUNDLED_PACKS.length) bundled = BUNDLED_PACKS.map(p => ({ ...p, bundled: true }));
  else {
    try { const r = await fetch('../content/cm2041.json'); if (r.ok) bundled.push({ ...(await r.json()), bundled: true }); } catch { /* no bundled pack */ }
  }
  content = mergePacks([...bundled, ...store.packs]);
}
const currentModule = () => content.modules.find(m => m.code === store.prefs.module) || content.modules[0];

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 2600);
}

/* ---------------- Seven-segment LCD ---------------- */
const SEG = { a: [3, 0, 12, 3], b: [15, 3, 3, 12], c: [15, 17, 3, 12], d: [3, 29, 12, 3], e: [0, 17, 3, 12], f: [0, 3, 3, 12], g: [3, 14.5, 12, 3] };
const DIG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', ' ': '' };
function lcd(text, label) {
  const glyph = ch => ch === ':'
    ? `<svg viewBox="0 0 6 32" style="width:6px"><rect class="on" x="1" y="9" width="4" height="4"/><rect class="on" x="1" y="20" width="4" height="4"/></svg>`
    : `<svg viewBox="0 0 18 32">${Object.entries(SEG).map(([k, [x, y, w, h]]) => `<rect class="${(DIG[ch] ?? '').includes(k) ? 'on' : 'off'}" x="${x}" y="${y}" width="${w}" height="${h}" rx="1"/>`).join('')}</svg>`;
  return `<span class="lcd" role="img" aria-label="${esc(label)}">${[...text].map(glyph).join('')}</span>`;
}
const pad3 = n => String(Math.max(0, Math.min(999, Math.round(n)))).padStart(3, ' ');

/* ---------------- Shell layout ---------------- */
function stage({ left = '', panel = '', body = '', strip = '', right = '' }) {
  return `<div class="stage">
    <div class="rail left">${left}</div>
    <section class="instrument">${panel ? `<div class="panel">${panel}</div>` : ''}${body}${strip}</section>
    <div class="rail right">${right}</div>
  </div>`;
}
function saveRail() {
  const n = store.unsaved();
  return `<p class="cap">${n > 0 ? `${plural(n, 'attempt')} not in a file` : store.progress.attempts.length ? 'All attempts saved to a file' : 'Nothing to save yet'}</p>
    <button class="pill" data-act="save">Save progress</button>
    <button class="pill" data-act="load-progress">Load progress</button>`;
}

/* ---------------- Lattice ---------------- */
const R = 40, SQ3 = Math.sqrt(3);
const center = (col, row) => [R * SQ3 * (col + 0.5 * (row & 1)) + R * SQ3 / 2, R * 1.5 * row + R];
const vertices = (cx, cy, r = R) => [0, 1, 2, 3, 4, 5].map(i => { const a = Math.PI / 180 * (60 * i - 90); return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });

function layout(mod, narrow) {
  const groups = [];
  for (const c of mod.chunks) {
    const g = groups.find(x => x.a === c.id[0]);
    g ? g.cs.push(c) : groups.push({ a: c.id[0], cs: [c] });
  }
  const pos = {};
  let C, Rw;
  if (!narrow) {
    const w = 3;
    C = groups.length * (w + 1) + 1;
    Rw = Math.max(...groups.map(g => Math.ceil(g.cs.length / w))) + 2;
    groups.forEach((g, gi) => g.cs.forEach((c, i) => { pos[c.id] = [1 + gi * (w + 1) + (i % w), 1 + Math.floor(i / w)]; }));
  } else {
    const w = 4; C = 6; let row = 1;
    for (const g of groups) {
      g.cs.forEach((c, i) => { pos[c.id] = [1 + (i % w), row + Math.floor(i / w)]; });
      row += Math.ceil(g.cs.length / w) + 1;
    }
    Rw = row + 1 - 1;
  }
  return { pos, C, Rw };
}

const AREA = { T: 'Thermodynamics', K: 'Kinetics', S: 'Interactions and surfaces' };

function chunkHex(c, r, col, row, next) {
  const [cx, cy] = center(col, row);
  const v = r.v;
  const vs = vertices(cx, cy, R - 3);
  const pts = vs.map(p => p.join(',')).join(' ');
  const bonds = r.hasItems && v.seen ? Math.round(v.m * 6) : 0;
  const prev = ui.lastBonds[r.key] ?? 0;
  const arom = v.seen && v.m >= PARAMS.target && v.stage >= 2;
  const edges = vs.map((p, i) => {
    const q = vs[(i + 1) % 6];
    const solid = i < bonds;
    return `<line class="bond${solid ? '' : ' open'}${solid && i >= prev ? ' fresh' : ''}" style="animation-delay:${(i - prev) * 90}ms" x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${q[0].toFixed(1)}" y2="${q[1].toFixed(1)}"/>`;
  }).join('');
  ui.lastBonds[r.key] = bonds;
  let fillStyle = '', sub = '';
  if (ui.mode === 'mastery') sub = !r.hasItems ? 'empty' : v.seen ? `${Math.round(v.m * 100)}%` : 'new';
  if (ui.mode === 'due') { if (v.seen) fillStyle = `fill:var(--pink);fill-opacity:${Math.min(0.5, v.due * 0.22).toFixed(2)}`; sub = v.seen ? `${Math.round(v.elapsed)}d` : '–'; }
  if (ui.mode === 'marks') { fillStyle = `fill:var(--ink);fill-opacity:${(0.04 + 0.3 * (c.marks / r.max)).toFixed(2)}`; sub = `${c.marks}m`; }
  if (ui.mode === 'errors') sub = v.lastErr ? v.lastErr.slice(0, 5) : '';
  const cls = ['hex', 'chunk', r.hasItems ? '' : 'empty', next ? 'next' : '', ui.selected === r.key ? 'selected' : ''].join(' ');
  const outline = vertices(cx, cy, R + 1).map(p => p.join(',')).join(' ');
  return `<g class="${cls}" data-act="select" data-key="${esc(r.key)}" tabindex="0" role="button"
      aria-label="${esc(c.id)} ${esc(c.name)}, ${r.hasItems ? (v.seen ? `${Math.round(v.m * 100)} percent` : 'not yet tried') : 'no items yet'}${next ? ', next up' : ''}">
    <polygon class="shape" points="${pts}" style="${fillStyle}"/>
    ${ui.selected === r.key ? `<polygon class="outline" points="${outline}"/>` : ''}
    ${edges}
    ${arom ? `<circle class="arom" cx="${cx}" cy="${cy}" r="${R * 0.5}"/>` : ''}
    <text x="${cx}" y="${cy - (sub ? 6 : 0)}">${esc(c.id)}</text>
    ${sub ? `<text class="sub${ui.mode === 'errors' ? ' err' : ''}" x="${cx}" y="${cy + 11}">${esc(sub)}</text>` : ''}
    ${v.repeat ? `<text class="err" x="${cx + R * 0.52}" y="${cy - R * 0.5}">×</text>` : ''}
  </g>`;
}

function renderLattice() {
  const mod = currentModule();
  if (!mod) {
    $view.innerHTML = stage({ body: `<div class="sheet"><h1 class="title">No content loaded</h1><p class="lead">Load a content pack to build the lattice.</p><a class="pill go" style="width:auto;display:inline-block" href="#/files">Open files</a></div>` });
    return;
  }
  document.getElementById('wm-module').textContent = mod.code;
  const now = Date.now();
  const { list } = rank(content, store.progress.attempts, now, mod.code);
  const max = Math.max(...mod.chunks.map(c => c.marks || 1));
  const byKey = Object.fromEntries(list.map(r => [r.key, { ...r, max }]));
  const pn = pickNext(content, store.progress.attempts, { now, moduleCode: mod.code, avoid: session.lastChunk });
  const narrow = window.innerWidth < 700;
  const { pos, C, Rw } = layout(mod, narrow);

  // Filler lattice: the empty sheet the chunks are fused into.
  const used = new Set(Object.values(pos).map(p => p.join(',')));
  let filler = '';
  for (let row = 0; row < Rw; row++) for (let col = 0; col < C; col++) {
    if (used.has(`${col},${row}`)) continue;
    const [cx, cy] = center(col, row);
    const vs = vertices(cx, cy, R - 3);
    filler += `<g class="hex filler"><path d="M${vs.map(p => p.map(n => n.toFixed(1)).join(' ')).join(' L')} Z"/></g>`;
  }
  // Area labels sit above each group.
  const areaLabels = [];
  const seenArea = new Set();
  for (const c of mod.chunks) {
    if (seenArea.has(c.id[0])) continue; seenArea.add(c.id[0]);
    const [col, row] = pos[c.id];
    const [cx, cy] = center(col, row);
    const total = mod.chunks.filter(x => x.id[0] === c.id[0]).reduce((t, x) => t + x.marks, 0);
    areaLabels.push(`<text x="${cx - R * SQ3 / 2}" y="${cy - R * 1.25}" style="font-family:var(--mono);font-size:12px;fill:var(--ink-soft)">${esc(AREA[c.id[0]] || c.id[0])}, ${total} marks</text>`);
  }
  const hexes = mod.chunks.map(c => { const [col, row] = pos[c.id]; return chunkHex(c, byKey[`${mod.code}/${c.id}`], col, row, pn && pn.key === `${mod.code}/${c.id}`); }).join('');
  const W = R * SQ3 * (C + 0.5), H = R * 1.5 * (Rw - 1) + 2 * R;

  const total = mod.chunks.reduce((t, c) => t + c.marks, 0);
  const atTarget = list.filter(r => r.v.seen && r.v.m >= PARAMS.target).reduce((t, r) => t + r.chunk.marks, 0);
  const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0);
  const today = store.progress.attempts.filter(a => a.t >= dayStart.getTime()).length;

  const modes = [['mastery', 'Mastery'], ['due', 'Due'], ['marks', 'Marks'], ['errors', 'Errors']];
  const left = `${content.modules.length > 1 ? `<p class="cap">Module</p>${content.modules.map(m => `<button class="pill" data-act="module" data-code="${esc(m.code)}" aria-pressed="${m.code === mod.code}">${esc(m.code)}</button>`).join('')}` : ''}
    <p class="cap">Colour the lattice by</p>
    ${modes.map(([k, l]) => `<button class="pill" data-act="mode" data-mode="${k}" aria-pressed="${ui.mode === k}">${l}</button>`).join('')}`;
  const right = `<p class="cap">${pn ? `Next: ${esc(pn.chunk.id)}` : 'Nothing to practise'}</p>
    <a class="pill go" href="#/practice" data-act="practise-next" ${pn ? '' : 'aria-disabled="true"'}>Practise next</a>
    ${saveRail()}`;
  const panel = `
    <div class="readout">${lcd(pad3(100 * atTarget / total), `${Math.round(100 * atTarget / total)} percent of marks at target`)}<small>% of audited marks at target</small></div>
    <button class="ring-btn" data-act="practise-next" aria-label="Practise next${pn ? `: ${esc(pn.chunk.name)}` : ''}">
      <svg viewBox="-29 -29 58 58" aria-hidden="true"><polygon points="${vertices(0, 0, 26).map(p => p.join(',')).join(' ')}"/><circle r="12"/></svg>
    </button>
    <div class="readout right"><small>attempts today</small>${lcd(pad3(today), `${today} attempts today`)}</div>`;
  const body = `<div class="field"><svg viewBox="0 0 ${W.toFixed(0)} ${H.toFixed(0)}" role="group" aria-label="${esc(mod.code)} skill lattice">${filler}${areaLabels.join('')}${hexes}</svg></div>`;
  $view.innerHTML = stage({ left, panel, body, strip: `<div class="strip" id="strip"></div>`, right });
  ui.byKey = byKey;
  renderStrip();
}

function renderStrip() {
  const el = document.getElementById('strip');
  if (!el) return;
  const key = ui.hover || ui.selected;
  const r = key && ui.byKey?.[key];
  if (!r) {
    el.innerHTML = `<span class="hint">Each hexagon is a chunk. Bonds close as mastery rises, and a ring appears at the 85% target. Select a hexagon to see it, or press the pink ring to practise the scheduler's pick.</span>`;
    return;
  }
  const v = r.v;
  el.innerHTML = `<span class="id">${esc(r.chunk.id)}</span><span class="name">${esc(r.chunk.name)}</span>
    <dl><div><dt>marks</dt><dd>${r.chunk.marks}</dd></div>
    <div><dt>stage</dt><dd>${v.seen ? STAGE_LABEL[v.stage] : '–'}</dd></div>
    <div><dt>mastery</dt><dd>${v.seen ? `${Math.round(v.m * 100)}%` : 'untried'}</dd></div>
    <div><dt>evidence</dt><dd>${v.seen ? `${plural(v.n, 'try')}`.replace('trys', 'tries') : 'none'}</dd></div>
    <div><dt>last</dt><dd>${v.seen ? (v.elapsed < 1 ? 'today' : `${Math.round(v.elapsed)} d ago`) : '–'}</dd></div>
    ${v.lastErr ? `<div><dt>last error</dt><dd>${esc(v.lastErr)}${v.repeat ? ' (twice)' : ''}</dd></div>` : ''}</dl>
    <a class="pill" style="margin-left:auto" href="#/chunk/${esc(r.key)}">Open ${esc(r.chunk.id)}</a>
    ${r.hasItems ? `<button class="pill go" style="margin-left:0" data-act="practise-chunk" data-key="${esc(r.key)}">Practise ${esc(r.chunk.id)}</button>` : ''}`;
}

/* ---------------- Practice ---------------- */
function newRound() {
  let pick;
  const attempts = store.progress.attempts;
  if (session.forceChunk) {
    const { list, state } = rank(content, attempts, Date.now());
    const r = list.find(x => x.key === session.forceChunk);
    const items = content.items.filter(i => i.chunk === session.forceChunk);
    const seen = state[session.forceChunk]?.lastItem || {};
    items.sort((x, y) => (seen[x.id] ?? 0) - (seen[y.id] ?? 0));
    const chosen = items.find(i => i.id === session.forceItem) || items[0];
    pick = r && items.length ? { ...r, item: chosen, stage: r.v.stage } : null;
    session.forceChunk = null; session.forceItem = null;
  } else {
    pick = pickNext(content, attempts, { moduleCode: currentModule()?.code, avoid: session.lastChunk });
  }
  if (!pick) { session.cur = null; return; }
  const it = pick.item;
  const seed = (Math.random() * 2 ** 32) >>> 0;
  const st = pick.stage;
  session.cur = {
    pick, it, seed, stage: st, start: Date.now(), phase: 'ask', result: null, ticks: new Set(), err: null,
    g: it.gen ? generate(it.gen, seed) : null, wg: it.gen ? generate(it.gen, (seed ^ 0x5bd1e995) >>> 0) : null,
    showModel: st === 0 && it.type === 'self',
  };
}

function score(c) {
  if (c.it.type === 'numeric') return c.result ? c.result.score : 0;
  return c.ticks.size / (c.it.rubric || [1]).length;
}

const meta = rows => `<dl class="meta">${rows.filter(Boolean).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const KIND = { computation: 'Computation', data: 'Data to model', derivation: 'Derivation', explanation: 'Explanation', transfer: 'Transfer', recall: 'Recall' };
const AREA_NAME = { T: 'Thermodynamics', K: 'Kinetics', S: 'Interactions and surfaces' };
const band = id => `<div class="band" aria-hidden="true">${plate(id, window.innerWidth, Math.max(90, Math.min(150, window.innerHeight * 0.16)))}</div>`;
const heroSize = () => [window.innerWidth, window.innerWidth <= 900 ? window.innerHeight * 0.52 : Math.min(window.innerHeight * 0.76, 700)];

function renderPractice() {
  clearInterval(session.timer);
  if (!session.cur || session.cur.phase === 'done' || session.forceChunk) newRound();
  const c = session.cur;
  if (!c) {
    $view.innerHTML = `<div class="detail"><div><h1 class="big">Nothing to practise</h1></div><div><p class="lede">No chunk has items yet. Load a content pack on the Files page.</p><div class="pill-row"><a class="pill go" href="#/files">Open files</a></div></div></div>`;
    return;
  }
  const { it, pick, g, wg, stage: st } = c;
  const marks = it.marks, target = targetSecs(marks);
  const T = tpl => (g ? fill(tpl, g.values, g.params, it.sf) : tpl);
  const Wk = tpl => fill(tpl, wg.values, wg.params, it.sf);
  const secs = Math.round(((c.end || Date.now()) - c.start) / 1000);

  let support = '';
  if (st === 0 && it.type === 'numeric') support = `<div class="box"><h3>Worked example, other numbers</h3><p>${Wk(it.prompt)}</p><p>${Wk(it.worked)}</p></div>`;
  if (st === 1 && it.hint) support = `<div class="box"><h3>Hint</h3><p>${T(it.hint)}</p></div>`;

  let work = '', acts = '';
  if (c.phase === 'ask') {
    if (it.type === 'numeric') {
      work = `<form class="answer" data-form="numeric"><label for="v" class="sr">Answer</label><input id="v" inputmode="decimal" autocomplete="off" placeholder="answer" aria-describedby="sfnote"><span class="unit">${T(it.unit || '')}</span></form>
        <p class="note" id="sfnote">${it.sf ? `Give ${it.sf} significant figures: a wrong number costs 1 mark.` : 'A whole number.'} Press Enter to check. E-notation works, e.g. 1.23e-4.</p>`;
      acts = `<button class="pill go" data-act="check">Check</button>`;
    } else if (c.showModel) {
      work = `<div class="box"><h3>Model answer: study it, then hide it and write your own</h3><p>${it.answer}</p></div>`;
      acts = `<button class="pill go" data-act="hide-model">Hide and answer</button>`;
    } else {
      work = `<p class="note">Write or draw your answer on paper. Then show the model answer and tick each point you made.</p>`;
      acts = `<button class="pill go" data-act="reveal">Show answer</button>`;
    }
    acts += `<button class="pill" data-act="skip">Skip item</button>`;
  } else {
    const full = score(c) >= 1;
    const slow = st === 3 && secs > target;
    if (full && slow && !c.err) c.err = 'time';
    if (it.type === 'numeric') {
      work = `<div class="box ${c.result.ok ? 'ok' : 'bad'}"><h3>${c.result.score === 1 ? 'Correct' : c.result.ok ? 'Value right' : 'Not right'}, ${Math.round(c.result.score * marks * 10) / 10} of ${marks} marks</h3><p>You wrote ${esc(c.answer)}. ${esc(c.result.note)}</p><p>${T(it.worked)}</p></div>`;
    } else {
      work = `<div class="box"><h3>Model answer</h3><p>${it.answer}</p></div>
        <fieldset><legend>Tick each point your answer made</legend>
        ${(it.rubric || ['Matches the model answer']).map((r, i) => `<label class="tick"><input type="checkbox" data-tick="${i}" ${c.ticks.has(i) ? 'checked' : ''}><span>${r}</span></label>`).join('')}</fieldset>`;
    }
    work += `<p class="note">Time ${fmtTime(secs)} against a CA pace of ${fmtTime(target)}.</p>
      <fieldset id="errset" ${!full || slow ? '' : 'hidden'}><legend>${full ? 'Right but slow: confirm' : 'What went wrong?'}</legend><div class="errs">
      ${ERRORS.map(e => `<label><input type="radio" name="err" value="${e}" ${c.err === e ? 'checked' : ''}><b>${e}</b><small>${ERROR_HINT[e]}</small></label>`).join('')}</div></fieldset>
      <p class="note" id="lognote" role="alert"></p>`;
    acts = `<button class="pill go" data-act="log">Log and next</button><button class="pill" data-act="log-stop">Log and stop</button>`;
  }

  $view.innerHTML = `${band(pick.chunk.id)}<div class="detail">
    <div class="side">
      <h1 class="big">${esc(pick.chunk.name)}</h1>
      <div class="clock"><span id="timer">${lcd(timerText(secs), 'elapsed time')}</span><small>${st === 3 ? `target ${fmtTime(target)}` : 'elapsed'}</small></div>
      ${meta([['Chunk', `<a href="#/chunk/${esc(pick.key)}">${esc(pick.chunk.id)}</a>`], ['Marks', marks], ['CA pace', fmtTime(target)], ['Source', it.author === 'claude' ? 'Claude-written' : esc(it.source)]])}
      <p class="cap">Stage for this item</p>
      <div class="pill-row">${STAGE_LABEL.map((l, i) => `<button class="pill" data-act="stage" data-stage="${i}" aria-pressed="${i === st}" ${c.phase === 'ask' ? '' : 'disabled'}>${l}</button>`).join('')}</div>
    </div>
    <div class="main">
      <p class="q">${T(it.prompt)}</p>
      ${c.phase === 'ask' ? support : ''}${work}
      <div class="pill-row acts">${acts}</div>
    </div></div>`;

  const inp = document.getElementById('v');
  if (inp) inp.focus({ preventScroll: true });
  if (c.phase === 'ask' && !c.showModel) {
    session.timer = setInterval(() => {
      const el = document.getElementById('timer');
      if (!el) return clearInterval(session.timer);
      el.innerHTML = lcd(timerText(Math.round((Date.now() - c.start) / 1000)), 'elapsed time');
    }, 1000);
  }
}
const timerText = s => { const m = Math.min(99, Math.floor(s / 60)); return `${String(m).padStart(2, ' ')}:${String(s % 60).padStart(2, '0')}`; };

function checkNumeric() {
  const c = session.cur, inp = document.getElementById('v');
  if (!inp || !inp.value.trim()) { toast('Type an answer first.'); inp?.focus(); return; }
  c.end = Date.now(); c.answer = inp.value;
  c.result = markNumeric(inp.value, c.g.values.ans, { marks: c.it.marks, sf: c.it.sf });
  c.phase = 'mark'; renderPractice();
}

function logAttempt(stop) {
  const c = session.cur;
  const s = score(c);
  const errVisible = !document.getElementById('errset')?.hidden;
  if (errVisible && !c.err) { document.getElementById('lognote').textContent = 'Choose what went wrong first: the scheduler uses it to catch repeat errors.'; return; }
  store.addAttempt({
    id: uid(), t: Date.now(), chunk: c.pick.key, item: c.it.id, stage: c.stage, score: Math.round(s * 1000) / 1000,
    marks: c.it.marks, secs: Math.round((c.end - c.start) / 1000), err: errVisible ? c.err : null,
    seed: c.it.gen ? c.seed : undefined, answer: c.answer, ticks: c.it.type === 'self' ? [...c.ticks] : undefined,
  });
  session.lastChunk = c.pick.key;
  c.phase = 'done';
  toast(`Logged: ${Math.round(s * c.it.marks * 10) / 10} of ${c.it.marks} marks on ${c.pick.chunk.id}.`);
  if (stop) location.hash = '#/lattice'; else renderPractice();
}

/* ---------------- Chunk gallery ---------------- */
function chunkStatus(r) {
  if (!r.hasItems) return 'no items yet';
  if (!r.v.seen) return 'untried';
  return `${Math.round(r.v.m * 100)}% at ${STAGE_LABEL[r.v.stage].toLowerCase()}`;
}

function renderChunks() {
  const mod = currentModule();
  if (!mod) { location.hash = '#/files'; return; }
  const now = Date.now();
  const { list } = rank(content, store.progress.attempts, now, mod.code);
  const pn = pickNext(content, store.progress.attempts, { now, moduleCode: mod.code, avoid: session.lastChunk });
  const by = ui.sort || 'priority';
  const rows = [...list];
  if (by === 'marks') rows.sort((a, b) => b.chunk.marks - a.chunk.marks);
  if (by === 'area') { const order = mod.chunks.map(c => c.id); rows.sort((a, b) => order.indexOf(a.chunk.id) - order.indexOf(b.chunk.id)); }
  if (by === 'priority' && pn) { const i = rows.findIndex(r => r.key === pn.key); rows.unshift(...rows.splice(i, 1)); }

  let html = '', i = 0, k = 0;
  while (i < rows.length) {
    const n = k++ % 2 === 0 ? 3 : 4;
    const part = rows.slice(i, i + n); i += n;
    html += `<div class="row r${n}">${part.map(r => {
      const [w, h] = n === 3 ? [600, 470] : [450, 450];
      const sat = r.v.seen ? r.v.m : 0;
      const isNext = pn && pn.key === r.key;
      return `<a class="tile${r.hasItems ? '' : ' empty'}" href="#/chunk/${esc(r.key)}" style="--sat:${sat.toFixed(2)}">
        <span class="img">${plate(r.chunk.id, w, h)}</span>
        <span class="t1">${esc(r.chunk.name)}</span>
        <span class="t2">${isNext ? '<b>Next up</b>/ ' : ''}${KIND[r.chunk.kind] || ''}/ ${r.chunk.marks} marks/ ${chunkStatus(r)}</span>
      </a>`;
    }).join('')}</div>`;
  }
  const sorts = [['priority', 'Priority'], ['marks', 'Marks'], ['area', 'Area']];
  $view.innerHTML = `<div class="galleryhead">
      <p class="note">Plates come into colour as a chunk is mastered. Grey means untried or weak.</p>
      <div class="pill-row" role="group" aria-label="Order chunks by">${sorts.map(([k2, l]) => `<button class="pill" data-act="sort" data-sort="${k2}" aria-pressed="${by === k2}">${l}</button>`).join('')}</div>
    </div><div class="gallery">${html}</div>`;
}

/* ---------------- Chunk page ---------------- */
function renderChunk(key) {
  const [code, id] = key.split('/');
  const mod = content.modules.find(m => m.code === code);
  const chunk = mod?.chunks.find(c => c.id === id);
  if (!chunk) { $view.innerHTML = `<div class="detail"><div><h1 class="big">Chunk not found</h1></div><div><p class="lede">There is no chunk called ${esc(key)} in the loaded content.</p><div class="pill-row"><a class="pill" href="#/chunks">See all chunks</a></div></div></div>`; return; }
  const now = Date.now();
  const { list } = rank(content, store.progress.attempts, now, code);
  const r = list.find(x => x.key === key);
  const v = r.v;
  const items = content.items.filter(i => i.chunk === key);
  const atts = store.progress.attempts.filter(a => a.chunk === key).sort((a, b) => b.t - a.t);
  const idx = mod.chunks.indexOf(chunk), nxt = mod.chunks[(idx + 1) % mod.chunks.length];
  document.body.classList.add('on-hero');
  $view.innerHTML = `<div class="hero">${plate(id, ...heroSize(), { top: 110 })}</div>
    <div class="detail">
      <div class="side">
        <h1 class="big">${esc(chunk.name)}</h1>
        ${meta([
          ['Chunk', `${esc(code)} ${esc(id)}`], ['Area', AREA_NAME[id[0]] || ''], ['Kind', KIND[chunk.kind] || ''], ['Audited marks', chunk.marks],
          ['Stage', v.seen ? STAGE_LABEL[v.stage] : 'Not started'], ['Mastery', v.seen ? `${Math.round(v.m * 100)}% (target ${Math.round(PARAMS.target * 100)}%)` : 'Untried'],
          ['Evidence', v.seen ? `${v.n} ${v.n === 1 ? 'attempt' : 'attempts'}` : 'None'], v.seen && ['Memory half-life', `${v.h.toFixed(1)} days`],
          v.seen && ['Last tried', v.elapsed < 1 ? 'Today' : `${Math.round(v.elapsed)} days ago`], v.lastErr && ['Last error', `${esc(v.lastErr)}${v.repeat ? ', twice running' : ''}`],
        ])}
        ${items.length ? `<div class="pill-row"><button class="pill go" data-act="practise-chunk" data-key="${esc(key)}">Practise this chunk</button></div>` : ''}
      </div>
      <div class="main">
        <p class="lede">${esc(chunk.blurb || '')}</p>
        <h2 class="h2">Items</h2>
        ${items.length ? `<ol class="items">${items.map(it => `<li><span><span class="it-text">${it.prompt.replace(/\{(\w+)\}/g, '…')}</span>
          <small>${it.type === 'numeric' ? 'Numeric, fresh numbers each time' : 'Self-marked against a rubric'}/ ${it.marks} marks/ ${it.author === 'claude' ? 'Claude-written' : esc(it.source)}</small></span>
          <button class="pill" data-act="practise-item" data-key="${esc(key)}" data-item="${esc(it.id)}">Practise</button></li>`).join('')}</ol>`
          : `<p class="note">No items yet. They come from the tutorial and worked-example packs still to be built.</p>`}
        <h2 class="h2">Attempts</h2>
        ${atts.length ? `<ol class="cv">${atts.slice(0, 30).map(a => `<li><span class="cv-when">${new Date(a.t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span><span>${Math.round(a.score * a.marks * 10) / 10}/${a.marks} at ${(STAGE_LABEL[a.stage] || '').toLowerCase()}</span><span>${a.err ? esc(a.err) : ''}</span><span class="cv-num">${fmtTime(a.secs || 0)}</span></li>`).join('')}</ol>`
          : `<p class="note">No attempts yet.</p>`}
      </div>
    </div>
    <a class="nextchunk" href="#/chunk/${esc(code)}/${esc(nxt.id)}"><span class="img">${plate(nxt.id, 900, 260)}</span><span><small>Next chunk</small><b>${esc(nxt.id)} ${esc(nxt.name)}</b></span></a>`;
}

/* ---------------- Log ---------------- */
function renderLog() {
  const all = [...store.progress.attempts].sort((a, b) => b.t - a.t);
  const at = ui.logFilter ? all.filter(a => a.err === ui.logFilter) : all;
  const name = key => { const [code, id] = key.split('/'); return content.modules.find(m => m.code === code)?.chunks.find(c => c.id === id)?.name || key; };
  const days = [];
  for (const a of at) {
    const d = new Date(a.t).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    (days.at(-1)?.d === d ? days.at(-1) : (days.push({ d, rows: [] }), days.at(-1))).rows.push(a);
  }
  const full = all.filter(a => a.score >= 1).length;
  $view.innerHTML = `<div class="detail">
    <div class="side">
      <h1 class="big">Log</h1>
      ${meta([['Attempts', all.length], ['Full marks', all.length ? `${full} (${Math.round(100 * full / all.length)}%)` : '–'], ...ERRORS.map(e => [e[0].toUpperCase() + e.slice(1) + ' errors', all.filter(a => a.err === e).length])])}
      <p class="cap">Show</p>
      <div class="pill-row"><button class="pill" data-act="log-filter" data-err="" aria-pressed="${!ui.logFilter}">All</button>
      ${ERRORS.map(e => `<button class="pill" data-act="log-filter" data-err="${e}" aria-pressed="${ui.logFilter === e}">${e}</button>`).join('')}</div>
    </div>
    <div class="main">
      ${!all.length ? `<p class="lede">No attempts yet. Each attempt you log appears here, newest first.</p><div class="pill-row"><a class="pill go" href="#/practice">Start practising</a></div>`
        : !at.length ? `<p class="lede">No attempts with ${esc(ui.logFilter)} errors.</p>`
        : days.map(day => `<section class="day"><h2 class="h2">${esc(day.d)}</h2><ol class="cv">${day.rows.map(a => `<li>
          <span class="cv-when">${new Date(a.t).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</span>
          <a href="#/chunk/${esc(a.chunk)}">${esc(a.chunk.split('/')[1])} ${esc(name(a.chunk))}</a>
          <span>${Math.round(a.score * a.marks * 10) / 10}/${a.marks} at ${(STAGE_LABEL[a.stage] || '').toLowerCase()}</span>
          <span>${a.err ? esc(a.err) : ''}</span><span class="cv-num">${fmtTime(a.secs || 0)}</span></li>`).join('')}</ol></section>`).join('')}
    </div></div>`;
}

/* ---------------- Files ---------------- */
function renderFiles() {
  const p = store.progress;
  const saved = p.savedAt ? new Date(p.savedAt).toLocaleString() : 'Never';
  $view.innerHTML = `<div class="detail">
    <div class="side">
      <h1 class="big">Files</h1>
      ${meta([['Attempts stored', p.attempts.length], ['Not yet in a file', store.unsaved()], ['Last saved', esc(saved)], ['Browser storage', store.persistent ? 'Working' : 'Blocked: progress lasts until this tab closes'], ['Content packs', bundled.length + store.packs.length]])}
    </div>
    <div class="main">
      <p class="lede">Progress is kept in this browser. Save a progress file to keep a copy or to move to another device. Loading one merges it with what is here, so nothing is overwritten.</p>
      <h2 class="h2">Progress</h2>
      <div class="pill-row"><button class="pill go" data-act="save">Save progress</button><button class="pill" data-act="load-progress">Load progress</button></div>
      <h2 class="h2">Content packs</h2>
      <p>Packs you load stay in this browser only, so past-paper items never have to be published with the site.</p>
      <ol class="cv">${bundled.map(b => `<li><span>${esc(b.name)}</span><span class="note">Built in, ${plural(b.items.length, 'item')}</span></li>`).join('')}
        ${store.packs.map(b => `<li><span>${esc(b.name)}</span><span class="note">${plural(b.items.length, 'item')}</span><button class="pill" data-act="remove-pack" data-name="${esc(b.name)}">Remove</button></li>`).join('')}</ol>
      <div class="pill-row"><button class="pill" data-act="load-pack">Load content pack</button></div>
      <h2 class="h2">Start over</h2>
      <p>Deletes every attempt stored in this browser. Save your progress first if you might want it back.</p>
      <div class="pill-row"><button class="pill" data-act="reset">Delete stored progress</button></div>
    </div></div>`;
}

/* ---------------- One set of listeners for everything ---------------- */
const picker = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json', hidden: true });
document.body.append(picker);
function pickFile(onFile) {
  picker.value = '';
  picker.onchange = async () => { const f = picker.files[0]; if (!f) return; try { await onFile(f, await readFile(f)); } catch (e) { toast(e.message); } };
  picker.click();
}

const actions = {
  mode: el => { ui.mode = el.dataset.mode; renderLattice(); },
  module: el => { store.setPref('module', el.dataset.code); ui.selected = null; renderLattice(); },
  select: el => { ui.selected = ui.selected === el.dataset.key ? null : el.dataset.key; renderLattice(); },
  'practise-next': (el, e) => { e.preventDefault(); session.forceChunk = null; if (session.cur?.phase !== 'ask') session.cur = null; go('practice'); },
  'practise-chunk': el => { session.forceChunk = el.dataset.key; go('practice'); },
  'practise-item': el => { session.forceChunk = el.dataset.key; session.forceItem = el.dataset.item; go('practice'); },
  sort: el => { ui.sort = el.dataset.sort; renderChunks(); },
  save: () => { store.exportProgress(); toast(`Saved ${plural(store.progress.attempts.length, 'attempt')} to a file.`); route(); },
  'load-progress': () => pickFile((f, obj) => { const n = store.importProgress(obj); toast(`Loaded ${f.name}: ${plural(n, 'new attempt')} merged.`); route(); }),
  'load-pack': () => pickFile(async (f, obj) => { store.addPack(obj); await loadContent(); toast(`Loaded ${obj.name || f.name}.`); route(); }),
  'remove-pack': async el => { store.removePack(el.dataset.name); await loadContent(); toast(`Removed ${el.dataset.name}.`); route(); },
  reset: () => { if (!confirm(`Delete all ${store.progress.attempts.length} stored attempts from this browser?`)) return; store.clearProgress(); session.cur = null; ui.lastBonds = {}; toast('Stored progress deleted.'); route(); },
  stage: el => { const c = session.cur; c.stage = +el.dataset.stage; c.showModel = c.stage === 0 && c.it.type === 'self'; c.start = Date.now(); renderPractice(); },
  check: () => checkNumeric(),
  reveal: () => { session.cur.end = Date.now(); session.cur.phase = 'mark'; renderPractice(); },
  'hide-model': () => { session.cur.showModel = false; session.cur.start = Date.now(); renderPractice(); },
  skip: () => { session.lastChunk = session.cur.pick.key; session.cur = null; renderPractice(); },
  log: () => logAttempt(false),
  'log-stop': () => logAttempt(true),
  'log-filter': el => { ui.logFilter = el.dataset.err || null; renderLog(); },
};

$view.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') return;
  const fn = actions[el.dataset.act];
  if (fn) fn(el, e);
});
$view.addEventListener('keydown', e => {
  const el = e.target.closest('g[data-act]');
  if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); actions[el.dataset.act](el, e); }
});
$view.addEventListener('submit', e => { if (e.target.dataset.form === 'numeric') { e.preventDefault(); checkNumeric(); } });
$view.addEventListener('change', e => {
  const c = session.cur;
  if (e.target.matches('[data-tick]')) {
    e.target.checked ? c.ticks.add(+e.target.dataset.tick) : c.ticks.delete(+e.target.dataset.tick);
    const full = score(c) >= 1, slow = c.stage === 3 && (c.end - c.start) / 1000 > targetSecs(c.it.marks);
    const set = document.getElementById('errset');
    set.hidden = full && !slow;
    set.querySelector('legend').textContent = full ? 'Right but slow: confirm' : 'What went wrong?';
  }
  if (e.target.name === 'err') c.err = e.target.value;
});
$view.addEventListener('mouseover', e => {
  const g = e.target.closest('g.chunk');
  const k = g ? g.dataset.key : null;
  if (k !== ui.hover) { ui.hover = k; renderStrip(); }
});
$view.addEventListener('focusin', e => { const g = e.target.closest('g.chunk'); if (g) { ui.hover = g.dataset.key; renderStrip(); } });

function go(r) { if (location.hash === `#/${r}`) route(); else location.hash = `#/${r}`; }

let lastWide = window.innerWidth >= 700;
window.addEventListener('resize', () => { const w = window.innerWidth >= 700; if (w !== lastWide && /lattice|^$/.test(location.hash.replace('#/', ''))) { lastWide = w; renderLattice(); } });

function route() {
  const parts = (location.hash.replace('#/', '') || 'lattice').split('/');
  const r = parts[0];
  const navKey = r === 'chunk' ? 'chunks' : r;
  document.querySelectorAll('[data-route]').forEach(a => a.dataset.route === navKey ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  clearInterval(session.timer);
  ui.hover = null;
  document.body.classList.remove('on-hero');
  document.body.dataset.page = r;
  if (r === 'chunk') return renderChunk(parts.slice(1).map(decodeURIComponent).join('/'));
  ({ lattice: renderLattice, chunks: renderChunks, practice: renderPractice, log: renderLog, files: renderFiles }[r] || renderLattice)();
}

window.addEventListener('hashchange', () => { route(); $view.focus({ preventScroll: true }); window.scrollTo(0, 0); });
window.addEventListener('beforeunload', e => { if (!store.persistent && store.unsaved() > 0) { e.preventDefault(); e.returnValue = ''; } });

(async () => { await loadContent(); route(); })();
