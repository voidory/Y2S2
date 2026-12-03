// Direction D, "explorable essay". Vanilla ES module. Numbers come from the app's own generators (read only).
import { GENS, parseNum, markNumeric, TEX_MACROS, MATH_SPLIT } from '../../src/gen.js';
import { candidates, diagnose, isClean, TOL } from '../../src/slips.js';

const F = window.FIXTURE;
const SP = F.sampleProgress;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const SVGNS = 'http://www.w3.org/2000/svg';
const sv = (tag, attrs = {}, parent) => { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
const close = (x, y, tol = TOL) => Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) <= tol * Math.max(Math.abs(y), 1e-300);

// TeX in slips.js strings ($...$) rendered with the vendored KaTeX.
const MACROS = { ...TEX_MACROS };
function tex(s) {
  return String(s).split(MATH_SPLIT).map((p, i) => {
    if (!(i % 2)) return p;
    const disp = p.startsWith('$$');
    return window.katex.renderToString(p.slice(disp ? 2 : 1, disp ? -2 : -1), { macros: MACROS, throwOnError: false, displayMode: disp });
  }).join('');
}

// Numbers for display: grouped integers when large, 3 s.f. otherwise, proper minus sign.
function fmt(x, sf = 3) {
  if (!Number.isFinite(x)) return '—';
  const a = Math.abs(x);
  let s;
  if (a >= 1000) s = Math.round(a).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  else if (a === 0) s = '0';
  else if (a < 0.001) { const [m, e] = a.toExponential(sf - 1).split('e'); s = `${m} × 10<sup>${Number(e) < 0 ? '−' : ''}${Math.abs(Number(e))}</sup>`; }
  else s = String(Number(a.toPrecision(sf)));
  return (x < 0 ? '−' : '') + s;
}
const fmtPlain = (x, sf) => fmt(x, sf).replace(/<sup>(.*?)<\/sup>/, '^$1');
const W = (k, c, text) => `<span class="w ${c}" data-k="${k}">${text}</span>`;
const N = s => `<span class="num">${s}</span>`;

// ------------------------------------------------------------------------------------------------------------------
// Ladder: sections carry data-rung; the rail (wide screens) or crumb bar (narrow) shows where on the ladder you are.
const RUNGS = {
  cm2041: [['module', 'Module map'], ['chunk', 'Chunk'], ['gen', 'Every item of a kind'], ['item', 'One item']],
  cm2031: [['module', 'Module map'], ['family', 'Family'], ['pair', 'Two entries side by side'], ['entry', 'One entry']],
};
let MOD = 'cm2041';
function buildRail() {
  const ol = $('#rungs');
  ol.innerHTML = '';
  ol.insertAdjacentHTML('beforebegin', '');
  for (const [k, t] of RUNGS[MOD]) {
    const li = el('li', '', t);
    li.dataset.r = k;
    li.onclick = () => { const s = $(`#${MOD} [data-rung="${k}"]`); if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    ol.appendChild(li);
  }
  updateRail();
}
function updateRail() {
  const secs = $$(`#${MOD} [data-rung]`);
  let cur = secs[0];
  const line = innerHeight * 0.38;
  for (const s of secs) if (s.getBoundingClientRect().top < line) cur = s;
  if (!cur) return;
  const r = cur.dataset.rung;
  for (const li of $$('#rungs li')) li.className = li.dataset.r === r ? 'on' : '';
  $('#crumb').textContent = cur.dataset.crumb || '';
  const label = RUNGS[MOD].find(x => x[0] === r)?.[1] || '';
  $('#crumbbar').innerHTML = `<span class="lv">${label} ·</span><b>${cur.dataset.crumb || ''}</b>`;
}
let railRaf = 0;
addEventListener('scroll', () => { if (!railRaf) railRaf = requestAnimationFrame(() => { railRaf = 0; updateRail(); }); }, { passive: true });

// ------------------------------------------------------------------------------------------------------------------
// The slip spectrum: a number line with the answer and every slip's number for the current parameters.
const measure = (() => { const c = document.createElement('canvas').getContext('2d'); return (t, w = 500) => { c.font = `${w} 12px "IBM Plex Sans", sans-serif`; return c.measureText(t).width; }; })();
const COLOR = { ans: 'var(--ink)', c1: 'var(--f1)', c2: 'var(--f2)', c3: 'var(--f3)', c4: 'var(--f4)', g: 'var(--ink-3)' };
const GENERIC_NAMES = { sign: 'sign flipped', x1000: '×1000', div1000: '÷1000' };

function niceStep(span, n) {
  const raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
  return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p;
}

class Spectrum {
  constructor(host, cfg) {
    this.cfg = cfg;
    this.p = { ...cfg.params };
    this.user = null; this.userP = null; this.lit = null; this.hover = null; this.rejected = false;
    this.generic = false;
    this.open = !cfg.gated;
    this.scale = null;  // null = automatic
    this.nodes = new Map();
    host.classList.add('spec-fig');
    const fig = el('figure', 'wide');
    fig.innerHTML = `<p class="figlabel">${cfg.title}</p>`;
    this.wrap = el('div', 'spec'); fig.appendChild(this.wrap);
    this.svg = sv('svg', { role: 'img', 'aria-label': 'Number line of the answer and each slip' }, this.wrap);
    this.gAxis = sv('g', { class: 'axis' }, this.svg);
    this.gMarks = sv('g', {}, this.svg);
    this.gLabels = sv('g', {}, this.svg);
    this.gYou = sv('g', { class: 'you', opacity: 0 }, this.svg);
    sv('path', { d: 'M-6,-15 L6,-15 L0,-2 Z', fill: 'var(--ink)' }, this.gYou);
    sv('line', { x1: 0, x2: 0, y1: -2, y2: 6, stroke: 'var(--ink)', 'stroke-width': 1.5 }, this.gYou);
    this.youText = sv('text', { y: 34, 'text-anchor': 'middle' }, this.gYou);
    if (cfg.gated) {
      this.gate = el('div', 'gate', `<div>Answer first: the marks appear when you check a number or open the worked example.<br><button class="quiet" type="button">Show the marks anyway</button></div>`);
      this.gate.querySelector('button').onclick = () => this.unlock();
      this.wrap.appendChild(this.gate);
    }
    // controls under the figure
    const ctrls = el('div', 'ctrls');
    this.sliders = {};
    for (const s of cfg.sliders) {
      const c = el('div', 'ctrl');
      const lab = el('label'); const id = `${cfg.id}-${s.key}`; lab.htmlFor = id;
      const inp = el('input'); Object.assign(inp, { type: 'range', id, min: s.min, max: s.max, step: s.step, value: this.p[s.key] });
      inp.oninput = () => { this.p[s.key] = Number(inp.value); this.render(); };
      c.append(lab, inp); ctrls.appendChild(c);
      this.sliders[s.key] = { inp, lab, s };
    }
    const row2 = el('div', 'ctrl');
    row2.innerHTML = `<span class="opt"><span class="lab">Scale</span><button type="button" data-s="lin">linear</button><button type="button" data-s="log">log</button></span>
      <span class="opt"><button type="button" data-g="1" aria-pressed="false">add sign and ×1000 slips</button></span>`;
    row2.style.flexWrap = 'wrap';
    for (const b of $$('[data-s]', row2)) b.onclick = () => { this.scale = b.dataset.s; this.render(); };
    const gb = $('[data-g]', row2);
    gb.onclick = () => { this.generic = !this.generic; gb.setAttribute('aria-pressed', 'false'); gb.textContent = this.generic ? 'hide sign and ×1000 slips' : 'add sign and ×1000 slips'; this.render(); };
    this.scaleBtns = $$('[data-s]', row2);
    ctrls.appendChild(row2);
    const drop = el('div', 'ctrl drop');
    drop.innerHTML = `<label for="${cfg.id}-drop">Drop a number on the line</label><input class="numin small" id="${cfg.id}-drop" inputmode="decimal" autocomplete="off" placeholder="e.g. ${fmtPlain(cfg.example ?? 0)}"><span class="unit" style="font-size:15px">${cfg.unit}</span>`;
    const dIn = $('input', drop);
    dIn.oninput = () => { const x = parseNum(dIn.value); this.rejected = false; this.setUser(x, { ...this.p }); };
    this.dropIn = dIn;
    ctrls.appendChild(drop);
    fig.appendChild(ctrls);
    this.readout = el('p', 'readout'); fig.appendChild(this.readout);
    host.appendChild(fig);
    this.prose = el('div', 'col prose'); host.appendChild(this.prose);
    // hover links between words and marks
    this.prose.addEventListener('mouseover', e => { const w = e.target.closest('.w'); this.hover = w ? w.dataset.k : null; this.paintLit(); });
    this.prose.addEventListener('mouseout', () => { this.hover = null; this.paintLit(); });
    new ResizeObserver(() => this.render()).observe(this.wrap);
    document.fonts?.ready.then(() => this.render());
    this.render();
  }
  unlock() { this.open = true; this.gate?.remove(); this.gate = null; this.render(); }
  values(p = this.p) { return { ...p, ...GENS[this.cfg.gen].solve(p) }; }
  marks(values, p = this.p) {
    const out = [{ k: 'answer', x: values.ans, c: 'ans', short: 'answer' }];
    for (const c of candidates(this.cfg.gen, values, p)) {
      if (c.kind === 'specific') { const n = this.cfg.names[c.slip.id]; out.push({ k: c.slip.id, x: c.vals.ans, c: n.c, short: n.short, slip: c.slip }); }
      else if (c.kind === 'generic' && this.generic) out.push({ k: 'g-' + c.slip.id, x: c.vals.ans, c: 'g', short: GENERIC_NAMES[c.slip.id], slip: c.slip });
    }
    return out;
  }
  setUser(x, p) {
    this.user = Number.isFinite(x) ? x : null; this.userP = p;
    if (this.user != null && !this.open) this.unlock();
    this.dropped = true;
    this.render();
  }
  dropAt(x, params) {
    for (const k in params) { this.p[k] = params[k]; if (this.sliders[k]) this.sliders[k].inp.value = params[k]; }
    this.dropIn.value = x == null ? '' : String(x).replace('-', '−');
    this.rejected = false;
    this.unlock();
    this.setUser(x, { ...params });
  }
  reject() { this.rejected = true; this.render(); }
  sameP() { return this.userP && Object.keys(this.p).every(k => this.p[k] === this.userP[k]); }

  // scale: linear (with an axis break for far outliers) or symmetric log
  makeScale(ms, w) {
    const xs = ms.map(m => m.x);
    const mags = xs.map(Math.abs).filter(a => a > 0).sort((a, b) => a - b);
    const med = mags[Math.floor(mags.length / 2)] || 1;
    const far = x => Math.abs(x) > 12 * med;
    // Default: linear, with far slips parked past a break, so near slips stay apart. Log is one click away.
    const auto = this.cfg.scale || 'lin';
    const kind = this.scale || auto;
    this.scaleBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.s === kind)));
    const L = 16, R = w - 16;
    if (kind === 'log') {
      const c = Math.max(Math.abs(ms[0].x) / 8, 1e-12);
      const f = x => Math.sign(x) * Math.log10(1 + Math.abs(x) / c);
      const fx = [...xs.map(f), 0];
      let lo = Math.min(...fx), hi = Math.max(...fx); const pad = (hi - lo) * 0.06 || 1; lo -= pad; hi += pad;
      const X = x => L + (f(x) - lo) / (hi - lo) * (R - L);
      const ticks = [0];
      for (let k = -6; k <= 9; k++) for (const s of [1, -1]) { const v = s * Math.pow(10, k); if (Math.abs(v) >= c * 2 && f(v) > lo && f(v) < hi) ticks.push(v); }
      return { kind, X, ticks, inRange: () => true, L, R, note: 'log scale (symmetric)' };
    }
    const core = xs.filter(x => !far(x));
    let lo = Math.min(0, ...core), hi = Math.max(0, ...core);
    const pad = (hi - lo) * 0.07 || 1; lo -= pad; hi += pad;
    const hasL = xs.some(x => far(x) && x < lo), hasR = xs.some(x => far(x) && x > hi);
    const l2 = hasL ? L + 64 : L, r2 = hasR ? R - 64 : R;
    const X0 = x => l2 + (x - lo) / (hi - lo) * (r2 - l2);
    const X = x => (x < lo ? (hasL ? L + 18 : L) : x > hi ? (hasR ? R - 18 : R) : X0(x));
    const step = niceStep(hi - lo, Math.max(2, Math.floor((r2 - l2) / 70)));
    const ticks = []; for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(Math.abs(v) < step / 1e6 ? 0 : v);
    return { kind, X, ticks, inRange: x => x >= lo && x <= hi, L, R, l2, r2, hasL, hasR, note: hasL || hasR ? 'linear, with far slips past the break' : 'linear' };
  }

  render() {
    const w = Math.max(280, this.wrap.clientWidth);
    const values = this.values();
    const ms = this.marks(values);
    this.ms = ms; this.vals = values;
    const S = this.makeScale(ms, w);
    // label rows, greedy
    const placed = [];
    const items = ms.map(m => ({ m, x: S.X(m.x), text: `${m.short} ${fmtPlain(m.x)}` }))
      .sort((a, b) => (a.m.k === 'answer' ? -1 : b.m.k === 'answer' ? 1 : a.x - b.x));
    for (const it of items) {
      it.w = measure(it.text, it.m.k === 'answer' ? 600 : 500) + 4;
      let lx = Math.min(Math.max(it.x - it.w / 2, 0), w - it.w);
      let row = 0;
      while (placed.some(p => p.row === row && lx < p.lx + p.w + 8 && p.lx < lx + it.w + 8)) row++;
      it.lx = lx; it.row = row; placed.push(it);
    }
    const rows = Math.max(1, ...placed.map(p => p.row + 1));
    const axisY = 46 + rows * 19;
    const H = axisY + 46;
    this.svg.setAttribute('width', w); this.svg.setAttribute('height', H); this.svg.setAttribute('viewBox', `0 0 ${w} ${H}`);
    // axis
    const A = this.gAxis; A.innerHTML = '';
    sv('line', { class: 'base', x1: S.L, x2: S.R, y1: axisY, y2: axisY }, A);
    if (S.kind === 'lin' && S.hasL) { sv('path', { d: `M${S.L + 36},${axisY - 6} l6,12 M${S.L + 42},${axisY - 6} l6,12`, stroke: 'var(--ink)' }, A); sv('rect', { x: S.L + 38, y: axisY - 2, width: 8, height: 4, fill: 'var(--paper)' }, A); }
    if (S.kind === 'lin' && S.hasR) { sv('rect', { x: S.R - 46, y: axisY - 2, width: 8, height: 4, fill: 'var(--paper)' }, A); sv('path', { d: `M${S.R - 48},${axisY - 6} l6,12 M${S.R - 42},${axisY - 6} l6,12`, stroke: 'var(--ink)' }, A); }
    for (const t of S.ticks) {
      const x = S.X(t);
      sv('line', { x1: x, x2: x, y1: axisY, y2: axisY + (t === 0 ? 7 : 4) }, A);
      const tx = sv('text', { x, y: axisY + 17, 'text-anchor': 'middle', class: t === 0 ? 'zero' : '' }, A); tx.textContent = fmtPlain(t, 2);
    }
    const tag = sv('text', { x: S.R, y: 12, 'text-anchor': 'end', class: 'scaletag' }, A); tag.textContent = `${this.cfg.unitText} · ${S.note}`;
    // marks: persistent groups so they slide
    const seen = new Set();
    for (const it of items) {
      const m = it.m; seen.add(m.k);
      let n = this.nodes.get(m.k);
      if (!n) {
        const g = sv('g', { class: 'mk' }, this.gMarks);
        const col = COLOR[m.c];
        const lead = sv('line', { class: 'lead', stroke: col }, g);
        const halo = sv('circle', { class: 'halo', r: 10, fill: 'none', stroke: col, 'stroke-width': 1.5 }, g);
        const dot = m.k === 'answer'
          ? sv('rect', { x: -2, y: -9, width: 4, height: 18, fill: col }, g)
          : sv('circle', { r: 5.5, fill: col, stroke: 'var(--paper)', 'stroke-width': 1.5 }, g);
        const lbl = sv('g', { class: 'lbl' }, this.gLabels);
        const text = sv('text', { fill: col }, lbl);
        const ring = this.cfg.openSlip === m.k ? sv('circle', { r: 9, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 1, 'stroke-dasharray': '2 2' }, g) : null;
        for (const e of [g, lbl]) {
          e.addEventListener('mouseenter', () => { this.hover = m.k; this.paintLit(); });
          e.addEventListener('mouseleave', () => { this.hover = null; this.paintLit(); });
        }
        n = { g, lead, dot, lbl, text, ring, halo };
        this.nodes.set(m.k, n);
      }
      n.text.textContent = it.text;
      if (m.k === 'answer') n.text.setAttribute('font-weight', 600);
      n.g.style.transform = `translate(${it.x}px, ${axisY}px)`;
      const ly = -(26 + it.row * 19);
      n.lbl.style.transform = `translate(${it.lx}px, ${axisY + ly}px)`;
      n.lead.setAttribute('x1', 0); n.lead.setAttribute('y1', m.k === 'answer' ? -10 : -6);
      n.lead.setAttribute('x2', Math.min(Math.max(0, it.lx - it.x + 6), it.lx - it.x + it.w - 6)); n.lead.setAttribute('y2', ly + 4);
      n.g.style.display = n.lbl.style.display = this.open ? '' : 'none';
    }
    for (const [k, n] of this.nodes) if (!seen.has(k)) { n.g.remove(); n.lbl.remove(); this.nodes.delete(k); }
    // the user's number
    const showUser = this.open && this.user != null && this.sameP();
    if (showUser) {
      const ux = S.X(this.user);
      this.youText.textContent = `yours ${fmtPlain(this.user)}`;
      const tw = measure(this.youText.textContent, 600);
      this.youText.setAttribute('x', Math.max(tw / 2 - ux, Math.min(0, w - ux - tw / 2)));
      this.youText.setAttribute('y', 40);
      if (this.dropped) { // fall from above
        this.gYou.style.transition = 'none';
        this.gYou.style.transform = `translate(${ux}px, ${axisY - 70}px)`; this.gYou.setAttribute('opacity', 0);
        this.gYou.getBoundingClientRect();
        this.gYou.style.transition = '';
        this.dropped = false;
      }
      requestAnimationFrame(() => { this.gYou.style.transform = `translate(${ux}px, ${axisY}px)`; this.gYou.setAttribute('opacity', 1); });
    } else this.gYou.setAttribute('opacity', 0);
    // nearest slip
    this.lit = null; this.fit = null;
    if (showUser && !this.rejected) {
      const d = diagnose(this.cfg.gen, values, String(this.user), {}, this.p);
      let best = null;
      for (const m of ms) { const r = Math.abs(this.user - m.x) / Math.max(Math.abs(m.x), 1e-12); if (!best || r < best.r) best = { m, r }; }
      this.near = best;
      this.lit = best.m.k;
      this.fit = close(this.user, values.ans) ? 'answer' : d.matches.length ? d.matches[0] : null;
    }
    this.paintLit();
    this.renderReadout();
    this.renderProse();
    this.cfg.onRender?.(this);
  }
  paintLit() {
    const k = this.hover || this.lit;
    for (const [key, n] of this.nodes) {
      for (const e of [n.g, n.lbl]) {
        e.classList.toggle('lit', key === k);
        e.classList.toggle('dim', !!this.lit && !this.hover && key !== k);
      }
    }
    for (const w of $$('.w', this.prose)) w.classList.toggle('lit', w.dataset.k === k);
  }
  renderReadout() {
    const ro = this.readout;
    for (const s of this.cfg.sliders) this.sliders[s.key].lab.innerHTML = `${s.label} = <span class="v">${fmt(this.p[s.key], 4)}</span> ${s.unit || ''}`;
    if (!this.open) { ro.innerHTML = ''; return; }
    if (this.user == null) { ro.innerHTML = 'Type a number above, or check an answer to the question, and it drops onto the line.'; return; }
    if (!this.sameP()) { ro.innerHTML = 'Your number was for the question’s own values. <button class="quiet" type="button">Put them back</button>'; $('button', ro).onclick = () => this.dropAt(this.user, this.userP); return; }
    if (this.rejected) { ro.innerHTML = 'Set aside: no slip claimed for this number.'; return; }
    const u = `<b>${fmt(this.user)}</b>`;
    if (this.fit === 'answer') { ro.innerHTML = `${u} is the answer, within 1%.`; return; }
    if (this.fit && this.fit.key) {
      const id = this.fit.key.split('.')[1];
      const nm = this.cfg.names[id]?.word || (GENERIC_NAMES[id] ? `the “${GENERIC_NAMES[id]}” slip` : 'a slip');
      const also = this.fit.also ? ` together with “${GENERIC_NAMES[this.fit.also.split('.')[1]]}”` : '';
      ro.innerHTML = `${u} fits ${nm}${also}, within 1%.`;
      return;
    }
    const nm = this.near.m.k === 'answer' ? 'the answer' : this.cfg.names[this.near.m.k]?.word || `“${this.near.m.short}”`;
    ro.innerHTML = `Nearest is ${nm} at ${fmt(this.near.m.x)}, ${Math.round(this.near.r * 100)}% away. No slip I know gives ${u}.`;
  }
  renderProse() {
    if (!this.cfg.prose) return;
    const by = Object.fromEntries(this.ms.map(m => [m.k, m]));
    this.prose.innerHTML = this.cfg.prose(this.vals, by, this.p);
  }
  set(k, v) { this.p[k] = v; if (this.sliders[k]) this.sliders[k].inp.value = v; this.render(); }
}

// ------------------------------------------------------------------------------------------------------------------
// The practice item (fixture item), with a fake check that feeds the spectrum.
function practiceItem(host, item, spec, itemParams, genName) {
  const [code, cid] = item.chunk.split('/');
  const box = el('div', 'item');
  const step = item.steps?.[0];
  box.innerHTML = `
    <p class="kicker">Try one · <b>${item.marks} marks</b> · answer to ${item.sf} significant figures</p>
    <p class="prompt">${item.prompt}</p>
    ${step ? `<div class="step"><p class="stepq">Guided step, optional: first find ${step.label}.</p>
      <div class="answerline"><input class="numin small" data-step inputmode="decimal" autocomplete="off" aria-label="Step value"><span class="unit">${step.unit || ''}</span></div></div>` : ''}
    <div class="answerline">
      <input class="numin" data-ans inputmode="decimal" autocomplete="off" aria-label="Answer"><span class="unit">${item.unit}</span>
      <button class="go" type="button" data-check>Check</button>
    </div>
    <p><button class="quiet" type="button" data-hint>Hint</button> &nbsp; <button class="quiet" type="button" data-worked>Worked example</button></p>
    <div class="hint" data-hintbox hidden>${item.hint}</div>
    <div class="verdict" data-verdict></div>
    <div class="worked" data-workedbox hidden>${item.worked}</div>`;
  host.appendChild(box);
  const ans = $('[data-ans]', box), stepIn = $('[data-step]', box), verdict = $('[data-verdict]', box);
  $('[data-hint]', box).onclick = () => { $('[data-hintbox]', box).hidden = !$('[data-hintbox]', box).hidden; };
  $('[data-worked]', box).onclick = () => { const wb = $('[data-workedbox]', box); wb.hidden = !wb.hidden; if (!wb.hidden) spec.unlock(); };
  const check = () => {
    const x = parseNum(ans.value);
    if (x == null) { verdict.innerHTML = `<p class="note">Not a number yet. Digits, a decimal point and optional e-notation, e.g. 1.23e-4.</p>`; return; }
    const target = parseNum(item.answer);
    const mark = markNumeric(ans.value, target, { marks: item.marks, sf: item.sf });
    const values = { ...itemParams, ...GENS[genName].solve(itemParams) };
    const entered = step && stepIn.value.trim() ? { [step.key]: stepIn.value } : {};
    const d = diagnose(genName, values, ans.value, entered, itemParams);
    let stepNote = '';
    if (step && stepIn.value.trim()) {
      const sOk = close(parseNum(stepIn.value), parseNum(step.value));
      stepNote = sOk ? `<p class="meta">Your ${step.label} is right, so the slip comes after that step.</p>` : `<p class="meta">Your ${step.label} is off as well (it should be ${step.value} ${step.unit || ''}), so the slip is at or before that step.</p>`;
    }
    if (mark.ok) {
      verdict.innerHTML = `<p class="ok">Right: ${item.answer} ${item.unit}.${mark.sfWrong ? ` <span class="note">${mark.note}</span>` : ''}</p>`;
    } else {
      // fixture slips first (the brief's fake check), then the app's generic slips
      const fs = item.slips.find(s => close(x, parseNum(s.number)));
      let lab, fix, err;
      if (fs) { lab = fs.label; fix = fs.fix; err = fs.err; }
      else if (d.matches.length) { const m = d.matches[0]; lab = tex(m.slip.label) + (m.extra ? `, and ${tex(m.extra.label).toLowerCase()}` : ''); fix = tex(m.slip.fix); err = m.slip.err; }
      if (lab) {
        verdict.innerHTML = `<div class="diag"><p class="h">Your number fits a slip: <span class="lab">${lab}</span></p>
          <p class="fix">${fix}</p>${stepNote}<p class="meta">Error class it implies: ${err}. The slips are Claude-written guesses, matched within 1%.</p>
          <button class="quiet" type="button" data-not>Not this one</button></div>`;
        $('[data-not]', verdict).onclick = () => {
          verdict.innerHTML = `<div class="diag"><p class="h">Set aside.</p><p class="meta">The attempt stays in the log as unexplained, so the slip list can grow from real errors.</p></div>`;
          spec.reject();
        };
      } else {
        verdict.innerHTML = `<div class="diag"><p class="h">No slip I know gives this number.</p>${stepNote}<p class="meta">Compare with the worked example, or drop other numbers on the line below.</p></div>`;
      }
    }
    spec.dropAt(x, itemParams);
  };
  $('[data-check]', box).onclick = check;
  ans.addEventListener('keydown', e => { if (e.key === 'Enter') check(); });
}

// ------------------------------------------------------------------------------------------------------------------
// Small multiples: the same spectrum for every value of one parameter, as multiples of the answer.
function multiples(host, spec, key, title) {
  const fig = el('figure', 'wide');
  fig.innerHTML = `<p class="figlabel">${title}</p>`;
  const box = el('div', 'multiples'); fig.appendChild(box);
  const cap = el('figcaption'); fig.appendChild(cap);
  host.appendChild(fig);
  const s = spec.cfg.sliders.find(x => x.key === key);
  const vals = []; for (let v = s.min; v <= s.max + 1e-9; v += s.step) vals.push(Number(v.toFixed(6)));
  const draw = () => {
    const w = Math.max(200, box.clientWidth - 62);
    const c = 0.35, f = r => Math.sign(r) * Math.log10(1 + Math.abs(r) / c);
    const rows = vals.map(v => { const p = { ...spec.p, [key]: v }; const values = spec.values(p); return { v, p, values, ms: spec.marks(values, p).filter(m => m.c !== 'g'), clean: isClean(spec.cfg.gen, values) }; });
    let lo = f(-1.2), hi = 0;
    for (const r of rows) for (const m of r.ms) { const q = f(m.x / r.values.ans); lo = Math.min(lo, q); hi = Math.max(hi, q); }
    hi += 0.05;
    const X = r => 8 + (f(r) - lo) / (hi - lo) * (w - 16);
    box.innerHTML = '';
    // header axis
    const head = el('div', 'row'); head.style.cursor = 'default';
    head.innerHTML = '<span class="k">× answer</span>';
    const hs = sv('svg', { width: w, height: 18 }); head.appendChild(hs); box.appendChild(head);
    let lastX = -1e9;
    for (const t of [-1, 0, 1, 2, 5, 10, 20, 50]) {
      if (f(t) < lo || f(t) > hi || X(t) - lastX < 24) continue;
      lastX = X(t);
      const tx = sv('text', { x: X(t), y: 13, 'text-anchor': 'middle', 'font-size': 11, fill: t === 1 ? 'var(--ink)' : 'var(--ink-3)', 'font-weight': t === 1 ? 600 : 400 }, hs);
      tx.textContent = String(t).replace('-', '−');
    }
    for (const r of rows) {
      const row = el('div', 'row' + (r.v === spec.p[key] ? ' cur' : ''));
      row.innerHTML = `<span class="k">${s.label.replace(/<[^>]+>/g, m => m)} = ${r.v}</span>`;
      const svg = sv('svg', { width: w, height: 22 }); row.appendChild(svg);
      sv('line', { x1: X(-1.2), x2: w - 8, y1: 11, y2: 11, stroke: 'var(--hair)' }, svg);
      sv('line', { x1: X(0), x2: X(0), y1: 6, y2: 16, stroke: 'var(--ink-3)' }, svg);
      for (const m of r.ms) {
        const x = X(m.x / r.values.ans);
        if (m.k === 'answer') sv('rect', { x: x - 1.5, y: 3, width: 3, height: 16, fill: 'var(--ink)' }, svg);
        else sv('circle', { cx: x, cy: 11, r: 4.5, fill: COLOR[m.c] }, svg);
      }
      if (!r.clean) { const t = sv('text', { x: w - 8, y: 15, 'text-anchor': 'end', class: 'clash' }, svg); t.textContent = 'two marks within 3%: not drawn'; }
      row.onclick = () => spec.set(key, r.v);
      box.appendChild(row);
    }
    const bad = rows.filter(r => !r.clean).length;
    cap.innerHTML = `Each row is the question with ${s.label} changed and everything else as in the figure above, every mark divided by that row’s answer (log scale; the black bar at 1 is the answer). ${W('cp', 'c3', 'The C<sub>p</sub> slip')} never moves: it is always ${N('5/3')} of the answer. ${bad ? `${bad} row${bad > 1 ? 's are' : ' is'} marked “not drawn”: the app would skip ${bad > 1 ? 'those questions' : 'that question'}, because two marks there are too close to tell apart.` : 'At these V<sub>1</sub> and T<sub>1</sub> every row is clean (no two marks within 3%), so the app could draw any of them.'} Tap a row to load it above.`;
  };
  spec.cfg.onRender = () => draw();
  new ResizeObserver(() => draw()).observe(box);
  draw();
}

// ------------------------------------------------------------------------------------------------------------------
// CM2041 page
const CM41 = F.cm2041;
const GROUPS41 = [['T', 'Thermodynamics'], ['K', 'Kinetics'], ['S', 'Surfaces']];
const PAGES41 = { T1: '#t1', T4: '#t4' };
function prog(code, id) { return SP[`${code}/${id}`]; }

function map41(host) {
  const sec = el('section', 'wide');
  sec.dataset.rung = 'module'; sec.dataset.crumb = 'CM2041, all chunks';
  sec.innerHTML = `<div class="col" style="padding:0">
    <p>Every block below is one chunk of the module, as wide as the marks it carried in the audited papers. Thermodynamics and kinetics are about the same size; surfaces is a fifth of either. Read it left to right, the way the exam paper runs. A block fills with ink as you practise it; an empty outline is a chunk not yet touched. The <span style="color:var(--act)">underlined</span> blocks have a page further down.</p></div>`;
  const fig = el('figure'); fig.style.margin = '18px 0 0';
  const strip = el('div', 'strip'); fig.appendChild(strip);
  const ruler = el('div', 'ruler'); fig.appendChild(ruler);
  const lens = el('div', 'lens'); fig.appendChild(lens);
  sec.appendChild(fig);
  host.appendChild(sec);
  let sel = 'T1';
  const showLens = id => {
    const c = CM41.chunks.find(x => x.id === id); const p = prog('CM2041', id);
    lens.innerHTML = `<p class="t">${c.id} · ${c.name}<small>${c.marks} marks · ${c.kind}</small></p><p>${c.blurb}</p>
      <p>${p ? `<span class="sample">Sample progress: ${p.n} attempts, level ${Math.round(p.m * 100)}%${p.openSlip ? ', one slip open' : ''}.</span>` : '<span class="sample">Not touched yet.</span>'}
      ${PAGES41[id] ? ` <a href="${PAGES41[id]}">Go down to its page</a>` : ''}</p>`;
    $$('.seg', strip).forEach(s => s.classList.toggle('sel', s.dataset.id === id));
  };
  const draw = () => {
    const wFull = fig.clientWidth;
    const narrow = innerWidth <= 760;
    const groups = GROUPS41.map(([k, name]) => ({ k, name, chunks: CM41.chunks.filter(c => c.id[0] === k) }));
    const totals = groups.map(g => g.chunks.reduce((s, c) => s + c.marks, 0));
    let ppm;
    if (narrow) ppm = Math.min(...groups.map((g, i) => (wFull - 2 * (g.chunks.length - 1)) / totals[i]));
    else ppm = (wFull - 14 * (groups.length - 1) - groups.reduce((s, g) => s + 2 * (g.chunks.length - 1), 0)) / totals.reduce((a, b) => a + b, 0);
    strip.innerHTML = '';
    groups.forEach((g, i) => {
      const gd = el('div', 'grp');
      gd.innerHTML = `<div class="gname"><b>${g.name}</b> · ${totals[i]} marks</div>`;
      const segs = el('div', 'segs');
      for (const c of g.chunks) {
        const p = prog('CM2041', c.id);
        const b = el('button', 'seg' + (p ? ' touched' : '') + (p && p.m > 0.5 ? ' done' : ''));
        b.type = 'button'; b.dataset.id = c.id; b.style.width = `${c.marks * ppm}px`;
        b.title = `${c.id} ${c.name} · ${c.marks} marks`;
        b.innerHTML = `${p ? `<span class="fill" style="height:calc((100% - 20px) * ${p.m})"></span>` : ''}${c.marks * ppm >= 20 ? `<span class="id">${c.id}</span>` : ''}${PAGES41[c.id] ? '<span class="page"></span>' : ''}`;
        b.onmouseenter = () => showLens(c.id);
        b.onmouseleave = () => showLens(sel);
        b.onclick = () => { sel = c.id; showLens(c.id); };
        segs.appendChild(b);
      }
      gd.appendChild(segs); strip.appendChild(gd);
    });
    ruler.innerHTML = `<i style="width:${50 * ppm}px"></i>50 marks <span class="sample" style="margin-left:auto">ink = sample progress (made-up data)</span>`;
    showLens(sel);
  };
  new ResizeObserver(draw).observe(fig);
  draw();
}

function chunkHead(host, code, id, anchor, area) {
  const c = (code === 'CM2041' ? CM41 : F.cm2031).chunks.find(x => x.id === id);
  const p = prog(code, id);
  const sec = el('section', 'col chunk-head');
  sec.id = anchor; sec.dataset.rung = 'chunk'; sec.dataset.crumb = `${id} ${c.name}`;
  sec.innerHTML = `<p class="kicker">${area} · <b>${id}</b> · ${c.marks} marks · ${c.kind}</p><h2>${c.name}</h2>
    <p class="lede">${c.blurb}</p>${p ? `<p class="sample">Sample progress: ${p.n} attempts, level ${Math.round(p.m * 100)}%${p.openSlip ? '. One slip is open: the dashed ring in the figure below' : ''}.</p>` : ''}`;
  host.appendChild(sec);
}

function buildCM2041() {
  const host = $('#cm2041');
  map41(host);

  // ---- T1 page
  chunkHead(host, 'CM2041', 'T1', 't1', 'Thermodynamics');
  const it0 = CM41.items[0];
  const P0 = { n: 2, T1: 250, V1: 21, V2: 8 };  // the fixture item's own values (its prompt)
  const s1 = el('section', 'col'); s1.dataset.rung = 'item'; s1.dataset.crumb = 'T1, reversible adiabatic work'; host.appendChild(s1);
  const figHost = el('div'); figHost.dataset.rung = 'item'; figHost.dataset.crumb = 'T1, where each slip lands';
  const names0 = {
    'gamma-exponent': { word: 'the γ slip', short: 'γ slip', c: 'c1' },
    isothermal: { word: 'the isothermal shortcut', short: 'isothermal', c: 'c2' },
    cp: { word: 'the C<sub>p</sub> slip', short: 'Cp slip', c: 'c3' },
    'ratio-flipped': { word: 'the flipped ratio', short: 'flipped ratio', c: 'c4' },
  };
  let spec1;
  const intro = el('div', 'col');
  intro.innerHTML = `<h3>Where each slip lands</h3><p>A wrong number is rarely random. Below, the answer and every slip the app knows for this question sit on one line, each computed from the same numbers as the answer. Drag a slider and they all move together; type a number and it drops onto the line.</p>`;
  spec1 = new Spectrum(figHost, {
    id: 'sp1', gen: 'revAdiabaticWork', params: P0, gated: true, unit: 'kJ', unitText: 'w / kJ', example: 9.38,
    title: 'Figure 1. The answer and four slips, for 2 mol of monatomic gas compressed reversibly and adiabatically',
    openSlip: SP['CM2041/T1']?.openSlip,
    names: names0,
    sliders: [
      { key: 'V2', label: 'V<sub>2</sub>', min: 2, max: 8, step: 1, unit: 'dm<sup>3</sup>' },
      { key: 'V1', label: 'V<sub>1</sub>', min: 10, max: 30, step: 1, unit: 'dm<sup>3</sup>' },
      { key: 'T1', label: 'T<sub>1</sub>', min: 250, max: 350, step: 5, unit: 'K' },
    ],
    prose: (v, m) => {
      const a = m.answer.x, g = m['gamma-exponent'], iso = m.isothermal, cp = m.cp, fl = m['ratio-flipped'];
      const isoGap = Math.abs(iso.x - a) / Math.abs(a);
      const p1 = `<p>For these values the ${W('answer', 'c-ans', 'answer')} is ${N(fmt(a) + ' kJ')}. ${W('gamma-exponent', 'c1', 'The γ slip')}, using γ as the exponent for <i>T</i> and <i>V</i>, lands at ${N(fmt(g.x) + ' kJ')}, ${N(fmt(g.x / a, 2) + ' times')} the answer. ${W('isothermal', 'c2', 'The isothermal shortcut')} keeps the temperature fixed and gives ${N(fmt(iso.x) + ' kJ')}. ${W('cp', 'c3', 'The C<sub>p</sub> slip')} gives ${N(fmt(cp.x) + ' kJ')}: with ${tex('$C_{p,\\mathrm{m}} = \\tfrac52 R$')} in place of ${tex('$\\tfrac32 R$')} it is always five thirds of the answer. ${W('ratio-flipped', 'c4', 'The flipped ratio')} is the only mark below zero, at ${N(fmt(fl.x) + ' kJ')}: it has the gas cool as it is compressed.</p>`;
      const p2 = isoGap < 0.12
        ? `<p>Now the compression is gentle (${N(`V<sub>1</sub>/V<sub>2</sub> = ${fmt(v.V1 / v.V2, 3)}`)}), and ${W('isothermal', 'c2', 'the isothermal shortcut')} sits only ${N(Math.round(isoGap * 100) + '%')} from the ${W('answer', 'c-ans', 'answer')}: the temperature hardly rises, so ignoring the rise costs little. ${W('gamma-exponent', 'c1', 'The γ slip')} has come in to ${N(fmt(g.x / a, 2) + '×')}.</p>`
        : `<p>Make the compression gentler (drag V<sub>2</sub> up, or V<sub>1</sub> down) and ${W('isothermal', 'c2', 'the isothermal shortcut')} creeps towards the ${W('answer', 'c-ans', 'answer')}; it is ${N(Math.round(isoGap * 100) + '%')} away now. Make it harsher and ${W('gamma-exponent', 'c1', 'the γ slip')} runs away from everything else.</p>`;
      return p1 + p2;
    },
  });
  practiceItem(s1, it0, spec1, P0, 'revAdiabaticWork');
  host.append(intro, figHost);

  // generator rung: small multiples
  const s2 = el('section', 'col'); s2.dataset.rung = 'gen'; s2.dataset.crumb = 'T1, every V₂ the generator can draw';
  s2.innerHTML = `<h3>Step up: every question of this kind</h3><p>The app draws this question with new numbers each time. Step up a level and look at all of them at once: one row per V<sub>2</sub>, with every mark divided by its own answer, so the answer sits at 1 in every row.</p>`;
  host.appendChild(s2);
  const mHost = el('div'); s2.after(mHost); mHost.dataset.rung = 'gen'; mHost.dataset.crumb = s2.dataset.crumb;
  multiples(mHost, spec1, 'V2', 'Figure 2. The same marks for V<sub>2</sub> = 2 to 8 dm<sup>3</sup>');

  // ---- T4 page
  chunkHead(host, 'CM2041', 'T4', 't4', 'Thermodynamics');
  const it1 = CM41.items[1];
  const P1 = { dH: -118, dCp: -60, T2: 640 };
  const s3 = el('section', 'col'); s3.dataset.rung = 'item'; s3.dataset.crumb = 'T4, Kirchhoff'; host.appendChild(s3);
  const fig2 = el('div'); fig2.dataset.rung = 'item'; fig2.dataset.crumb = 'T4, where each slip lands';
  const names1 = {
    'j-plus-kj': { word: 'the J + kJ slip', short: 'J + kJ', c: 'c1' },
    't-not-dt': { word: 'the T-for-ΔT slip', short: 'T for ΔT', c: 'c2' },
    subtracted: { word: 'the subtraction slip', short: 'subtracted', c: 'c3' },
  };
  const spec2 = new Spectrum(fig2, {
    id: 'sp2', gen: 'kirchhoff', params: P1, gated: true, unit: 'kJ mol<sup>−1</sup>', unitText: 'ΔrH° / kJ mol⁻¹', example: -156,
    title: 'Figure 3. Kirchhoff: the answer and three slips, one of them far off the line',
    names: names1,
    sliders: [
      { key: 'T2', label: 'T<sub>2</sub>', min: 350, max: 900, step: 5, unit: 'K' },
      { key: 'dCp', label: 'Δ<sub>r</sub>C<sub>p</sub>°', min: -60, max: 60, step: 0.5, unit: 'J K<sup>−1</sup> mol<sup>−1</sup>' },
    ],
    prose: (v, m) => {
      const a = m.answer.x, j = m['j-plus-kj'], t = m['t-not-dt'], s = m.subtracted;
      const side = (x) => (Math.abs(x) > Math.abs(a) ? 'further from zero' : 'nearer zero');
      return `<p>The ${W('answer', 'c-ans', 'answer')} is ${N(fmt(a) + ' kJ mol<sup>−1</sup>')}. ${W('j-plus-kj', 'c1', 'The J + kJ slip')} adds a correction in joules to an enthalpy in kilojoules and lands at ${N(fmt(j.x))}, about ${N(fmt(Math.abs(j.x / a), 2) + ' times')} the answer. On a plain line it would squeeze everything else into a few pixels, so it waits past the break at the edge. Switch to log and it comes back into the line, at the price of bunching the other three together.</p>
        <p>${W('t-not-dt', 'c2', 'The T-for-ΔT slip')} (${N(fmt(t.x))}) is ${N(Math.round(Math.abs(t.x - a) / Math.abs(a) * 100) + '%')} off, ${side(t.x)}; ${W('subtracted', 'c3', 'the subtraction slip')} (${N(fmt(s.x))}) is ${N(Math.round(Math.abs(s.x - a) / Math.abs(a) * 100) + '%')} off, ${side(s.x)}. Turn Δ<sub>r</sub>C<sub>p</sub>° towards zero and all three close in on the answer: with no heat-capacity change there is nothing to get wrong.</p>`;
    },
  });
  practiceItem(s3, it1, spec2, P1, 'kirchhoff');
  host.appendChild(fig2);
}

// ------------------------------------------------------------------------------------------------------------------
// CM2031
const CM31 = F.cm2031;
const CATS = [
  { name: 'Acid–base', sub: 'proton transfer', fams: [], ghost: 'Q1' },
  { name: 'π nucleophiles', sub: 'an electrophile meets a π bond', fams: ['E⁺ → π', 'E⁺ → arene (SEAr)', 'Enolates'] },
  { name: 'π electrophiles', sub: 'a nucleophile adds to C=O or C=C–C=O', fams: ['Nu → C=O', 'Nu → C=C–C=O'] },
  { name: 'σ electrophiles', sub: 'a nucleophile or base at sp³ C–LG', fams: ['Nu → sp3 C–LG', 'Elimination'] },
  { name: 'Outside or across', sub: 'redox, radicals, organometallics', fams: ['Reduction', 'Oxidation', 'Radical', 'Organometallics', 'Nu → arene'], outside: true },
];
const BASIS = { notes: 'lecture notes', key: 'answer key', script: 'handwritten script' };
const entry = id => CM31.entries.find(e => e.id === id);
const chunk31 = cid => CM31.chunks.find(c => c.id === cid.split('/')[1]);
const scaled = (svg, k) => svg.replace(/width="([\d.]+)" height="([\d.]+)"/, (m, w, h) => `width="${(w * k).toFixed(0)}" height="${(h * k).toFixed(0)}"`);
const bare = svg => svg.replace(/ width="[\d.]+" height="[\d.]+"/, '');
const arrowH = above => `<div class="arrow"><div class="above">${above}</div><svg viewBox="0 0 100 10" preserveAspectRatio="none"><line x1="0" y1="5" x2="94" y2="5"/><path d="M92,1 L100,5 L92,9 Z"/></svg></div>`;
const plus = '<span class="plus">+</span>';
function rxn(e, k = 1) { return `<div class="rxn">${e.r.map(s => scaled(s, k)).join(plus)}${arrowH(e.above)}${e.p.map(s => scaled(s, k)).join(plus)}</div>`; }
function neqBlock(e, small) {
  if (!e.differs) return '';
  return `<div class="neqblock"${small ? ' hidden' : ''}><h4><span class="badge">≠</span>Course and textbook differ${e.differs.length > 1 ? ` in ${e.differs.length} places` : ''}</h4>
    ${e.differs.map(d => `<div class="d"><span class="src">${d.source}, from the ${BASIS[d.basis] || d.basis}</span><dl>
      <dt>Course</dt><dd>${d.course}</dd><dt>Textbook</dt><dd>${d.textbook}</dd><dt>Write</dt><dd class="use">${d.use}</dd></dl></div>`).join('')}</div>`;
}

function map31(host) {
  const sec = el('section', 'wide');
  sec.dataset.rung = 'module'; sec.dataset.crumb = 'CM2031, all reagents by electron flow';
  sec.innerHTML = `<div class="col" style="padding:0"><p>The lexicon is laid out by what the electrons do, not by functional group: four columns after Flynn and Ogilvie, and a fifth for redox, radicals and organometallics, which sit outside or across them. Each square is one reagent entry, showing its product. Faint squares are untouched; practice develops them into full ink. A black ≠ marks an entry where the course and the textbook disagree.</p></div>`;
  const fig = el('figure'); fig.style.margin = '18px 0 0';
  const board = el('div', 'board'); fig.appendChild(board);
  const lens = el('div', 'lens'); fig.appendChild(lens);
  sec.appendChild(fig); host.appendChild(sec);
  let sel = 'e2-zaitsev-hofmann';
  const showLens = id => {
    const e = entry(id); const c = chunk31(e.chunk);
    lens.innerHTML = `<p class="t">${e.name}<small>${e.family} · ${c.id} ${c.name}, ${c.marks} marks</small></p>${rxn(e, 0.7)}<p>${e.rule}</p>
      <p class="sample">Seen: ${e.seen.join('; ')}${e.differs ? ' · course ≠ textbook' : ''}${id === 'e2-zaitsev-hofmann' ? ' · <a href="#e2">go down to its page</a>' : ''}</p>`;
    $$('.cell', board).forEach(s => s.classList.toggle('sel', s.dataset.id === id));
  };
  for (const cat of CATS) {
    const cd = el('div', 'cat' + (cat.outside ? ' outside' : ''));
    cd.innerHTML = `<p class="cname">${cat.name}</p><p class="csub">${cat.sub}</p>`;
    if (cat.ghost) { const q = CM31.chunks.find(c => c.id === cat.ghost); cd.insertAdjacentHTML('beforeend', `<div class="ghost">${q.id} ${q.name}, ${q.marks} marks. No reagent entries: it is ranking, not reactions.</div>`); }
    for (const fam of cat.fams) {
      const es = CM31.entries.filter(e => e.family === fam);
      if (!es.length) continue;
      const fd = el('div', 'fam'); fd.innerHTML = `<p class="fname">${fam.replace('sp3', 'sp³')}</p>`;
      const cells = el('div', 'cells');
      for (const e of es) {
        const p = SP[e.chunk];
        const b = el('button', 'cell' + (p ? ' touched' : ''));
        b.type = 'button'; b.dataset.id = e.id; b.title = e.name;
        b.innerHTML = bare(e.p[0]) + (e.differs ? '<span class="neq">≠</span>' : '') + (e.id === 'e2-zaitsev-hofmann' ? '<span class="page"></span>' : '');
        if (p) $('svg', b).style.opacity = 0.35 + 0.65 * p.m;
        b.onmouseenter = () => showLens(e.id); b.onmouseleave = () => showLens(sel);
        b.onclick = () => { sel = e.id; showLens(e.id); };
        cells.appendChild(b);
      }
      fd.appendChild(cells); cd.appendChild(fd);
    }
    board.appendChild(cd);
  }
  fig.insertAdjacentHTML('beforeend', '<p class="sample" style="margin-top:6px">Ink on the squares is sample progress (made-up data). Where “Nu → arene” sits is this prototype’s guess.</p>');
  showLens(sel);
}

const PAIRS = [
  { id: 'elim', label: 'E2 or E1', a: 'e2-zaitsev-hofmann', b: 'e1-dehydration',
    feats: [['reactant', 'starting material'], ['reagent', 'reagent'], ['product', 'alkene'], ['why', 'rule']],
    prose: (A, B) => `<p>${A} and ${B} start from the same five-carbon skeleton and both end at an alkene, but not the same alkene. The structures differ in two places, the group that leaves and the reagent; the products differ in where the double bond goes. Swap the highlight to look at one feature at a time.</p>` },
  { id: 'enol', label: 'kinetic or thermodynamic', a: 'kinetic-enolate', b: 'thermodynamic-enolate',
    feats: [['reagent', 'conditions'], ['product', 'product'], ['why', 'rule'], ['reactant', 'starting material']],
    prose: (A, B) => `<p>${A} and ${B} start from the same ketone and add the same methyl iodide. Only the base and the temperature change, and the methyl ends up on a different α-carbon.</p>` },
  { id: 'ox', label: 'dry or wet', a: 'pcc-pdc-dry', b: 'pdc-wet',
    feats: [['reagent', 'conditions'], ['product', 'product'], ['why', 'rule'], ['reactant', 'starting material']],
    prose: (A, B) => `<p>${A} and ${B} oxidise the same primary alcohol. One stops at the aldehyde, the other goes on to the acid; the rules below say water makes the difference.</p>` },
];

function contrast(host) {
  const sec = el('section', 'col'); sec.dataset.rung = 'pair'; sec.dataset.crumb = 'E2 or E1';
  sec.innerHTML = `<h3>Step up: two entries side by side</h3>`;
  const prose = el('div'); sec.appendChild(prose);
  const fig = el('figure', 'wide'); fig.dataset.rung = 'pair'; fig.dataset.crumb = sec.dataset.crumb;
  fig.innerHTML = `<p class="figlabel">Figure 2. Contrasting cases</p>`;
  const ctl = el('div', 'ctrls'); ctl.style.marginTop = '0'; ctl.style.marginBottom = '14px';
  const pairOpt = el('span', 'opt'); pairOpt.innerHTML = '<span class="lab">Pair</span>' + PAIRS.map(p => `<button type="button" data-p="${p.id}">${p.label}</button>`).join('');
  const featOpt = el('span', 'opt');
  ctl.append(pairOpt, featOpt);
  const grid = el('div', 'pairs');
  const cap = el('figcaption');
  fig.append(ctl, grid, cap);
  host.append(sec, fig);
  let pair = PAIRS[0], hl = 'product';
  const MK = innerWidth > 760 ? 1.3 : 1;
  const varrow = above => `<div class="varrow"><svg viewBox="0 0 10 46"><line x1="5" y1="0" x2="5" y2="39"/><path d="M1,37 L5,46 L9,37 Z"/></svg><span class="above">${above}</span></div>`;
  const caseHTML = (e, side) => `<div class="case ${side}">
      <p class="cn"><span>${e.name}</span>${e.differs ? '<button class="badge" type="button" title="Course and textbook differ: show">≠</button>' : ''}</p>
      <div class="rx2">
        <div class="rmol part p-reactant">${e.r.map(x => scaled(x, MK)).join(plus)}</div>
        <div class="part p-reagent">${varrow(e.above)}</div>
        <div class="rmol part p-product">${e.p.map(x => scaled(x, MK)).join(plus)}</div>
      </div>
      <p class="chg part p-product">${e.change}</p>
      <p class="rule part p-why">${e.rule}</p>
      ${neqBlock(e, true)}
    </div>`;
  const draw = () => {
    const A = entry(pair.a), B = entry(pair.b);
    prose.innerHTML = pair.prose(`<span class="w c1" style="font-weight:600">${A.name}</span>`, `<span class="w c3" style="font-weight:600">${B.name}</span>`);
    $$('button', pairOpt).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p === pair.id)));
    if (!pair.feats.some(f => f[0] === hl)) hl = pair.feats[0][0];
    featOpt.innerHTML = '<span class="lab">Highlight</span>' + pair.feats.map(([k, t]) => `<button type="button" data-f="${k}" aria-pressed="${k === hl}">${t}</button>`).join('');
    $$('button', featOpt).forEach(b => b.onclick = () => { hl = b.dataset.f; draw(); });
    grid.dataset.hl = hl;
    grid.innerHTML = caseHTML(A, 'a') + caseHTML(B, 'b');
    $$('.case', grid).forEach(c => { const b = $('.cn .badge', c); if (b) b.onclick = () => { const n = $('.neqblock', c); n.hidden = !n.hidden; }; });
    sec.dataset.crumb = fig.dataset.crumb = pair.label;
    updateRail();
    // line up the matching parts of the two cases so the eye can compare across
    const align = () => {
      for (const cls of ['.cn', '.p-reactant', '.p-reagent', '.rmol.p-product', '.chg']) {
        const ps = $$(cls, grid); ps.forEach(p => { p.style.minHeight = ''; });
        const hmax = Math.max(...ps.map(p => p.getBoundingClientRect().height));
        ps.forEach(p => { p.style.minHeight = hmax + 'px'; });
      }
    };
    align(); requestAnimationFrame(align);
    const fname = pair.feats.find(f => f[0] === hl)[1];
    cap.innerHTML = `Highlighted: <b>${fname}</b>, in each entry’s colour; everything else is faded. ≠ opens where the course and textbook disagree.`;
  };
  $$('button', pairOpt).forEach(b => b.onclick = () => { pair = PAIRS.find(p => p.id === b.dataset.p); draw(); });
  draw();
}

function buildCM2031() {
  const host = $('#cm2031');
  map31(host);
  // family rung: the Elimination family as small multiples
  const fam = 'Elimination';
  const s0 = el('section', 'col chunk-head'); s0.dataset.rung = 'family'; s0.dataset.crumb = 'Elimination, three entries';
  const es = CM31.entries.filter(e => e.family === fam);
  s0.innerHTML = `<p class="kicker">σ electrophiles · <b>${fam}</b> · ${es.length} entries</p><h2>${fam}</h2>
    <p class="lede">Three entries share this pattern. Each makes a C=C; they differ in the substrate, the base or acid, and which hydrogen goes.</p>`;
  const famFig = el('div'); famFig.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:18px;margin:10px 0 0';
  for (const e of es) famFig.insertAdjacentHTML('beforeend', `<div style="border-top:1px solid var(--hair);padding-top:8px"><p class="kicker" style="margin-bottom:2px"><b>${e.name}</b>${e.differs ? ' <span class="badge" style="font-size:10px;padding:2px 4px">≠</span>' : ''}</p>${rxn(e, 0.7)}<p class="note" style="margin:4px 0 0">${e.change}</p></div>`);
  s0.appendChild(famFig);
  host.appendChild(s0);

  // entry rung: the showcase lexicon entry
  const e = entry('e2-zaitsev-hofmann'); const c = chunk31(e.chunk);
  const s1 = el('section', 'col chunk-head'); s1.id = 'e2'; s1.dataset.rung = 'entry'; s1.dataset.crumb = e.name;
  const k = innerWidth <= 760 ? 1.15 : 1.6;
  s1.innerHTML = `<p class="kicker">${e.family} · <b>${c.id}</b> ${c.name} · ${c.marks} marks</p><h2>${e.name}</h2>
    <figure class="entry-rxn" style="margin-left:0;margin-right:0">${rxn(e, k)}</figure>
    <p>${e.rule}</p>
    <dl class="facts"><dt>Reagent</dt><dd>${e.reagent}</dd><dt>Change</dt><dd>${e.change}</dd><dt>Seen</dt><dd>${e.seen.join('; ')}</dd></dl>
    ${neqBlock(e, false)}`;
  host.appendChild(s1);
  contrast(host);
}

// ------------------------------------------------------------------------------------------------------------------
const MODNAME = {
  cm2041: () => { const [a, b] = CM41.name.split(': '); return `${a}<span class="dek">${b}</span>`; },
  cm2031: () => { const [a, b] = CM31.name.split(': '); return `${a}<span class="dek">${b}</span>`; },
};
let built = {};
function show(mod) {
  MOD = mod;
  for (const m of ['cm2041', 'cm2031']) $('#' + m).hidden = m !== mod;
  $$('.switch a').forEach(a => { if (a.dataset.mod === mod) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  $('#modname').innerHTML = MODNAME[mod]();
  if (!built[mod]) { (mod === 'cm2041' ? buildCM2041 : buildCM2031)(); built[mod] = true; }
  buildRail();
}
$$('.switch a').forEach(a => a.onclick = ev => { ev.preventDefault(); history.replaceState(null, '', '#' + a.dataset.mod); show(a.dataset.mod); scrollTo(0, 0); });
show(location.hash === '#cm2031' ? 'cm2031' : 'cm2041');
scrollTo(0, 0);
// the module hash (#cm2041) also names its <main>, so the browser jumps past the masthead on load: undo that
addEventListener('load', () => setTimeout(() => scrollTo(0, 0), 0));
addEventListener('hashchange', () => { if (location.hash === '#cm2031' || location.hash === '#cm2041') { show(location.hash.slice(1)); scrollTo(0, 0); } });
