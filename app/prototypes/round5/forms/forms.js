/* Forms: the physical side. Each family is a parent principle and the forms it takes under stated conditions.
   The dock is the situation as one sentence; its blanks are the conditions. Setting them lights the forms that apply;
   clicking a form sets the sentence to its conditions. Triage: a stem, you set the sentence (no solving), then the
   form is revealed (covered first where the form must be recalled). Steady state: a derivation with subgoal labels. */
(function () {
  'use strict';
  const { families: FAM, stems: STEMS } = window.FORMS;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const MACROS = { '\\conc': '[\\mathrm{#1}]', '\\dd': '\\mathrm{d}', '\\un': '\\,\\mathrm{#1}', '\\rad': '{}^{\\bullet}' };
  const tex = (t, display) => { try { return window.katex.renderToString(t, { displayMode: !!display, macros: MACROS, throwOnError: false, output: 'html' }); } catch (e) { return t; } };
  const store = { get(k, d) { try { const v = localStorage.getItem('forms5.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('forms5.' + k, JSON.stringify(v)); } catch (e) { /* fine */ } } };
  const say = (m) => { const l = $('#live'); if (l) { l.textContent = ''; setTimeout(() => { l.textContent = m; }, 30); } };
  const phone = () => matchMedia('(max-width: 760px)').matches;

  const S = { f: 0, mode: 'map', sel: {}, on: null, cover: store.get('cover', false), tri: null, step: 0, menu: null, menuFor: null };
  const fam = () => FAM[S.f];
  const groups = (F) => F.sentence.filter((x) => x.g);
  const defaults = (F) => Object.fromEntries(groups(F).map((g) => [g.g, g.opts[0][0]]));
  const matches = (f, sel) => (f.match ? f.match(sel) : Object.entries(f.when).every(([k, v]) => sel[k] === v));
  const label = (F, g, v) => { const G = groups(F).find((x) => x.g === g); const o = G && G.opts.find((x) => x[0] === v); return o ? o[1] : null; };

  /* ------------------------------------------------------------ pieces */
  function famsHTML() {
    return '<span class="lead">Physical:</span>' + FAM.map((F, i) => `<button type="button" role="tab" class="fam" data-act="fam" data-i="${i}" aria-selected="${i === S.f}">${F.word}<span class="k" aria-hidden="true">${i + 1}</span><span class="mk">${F.marks}</span></button>`).join('<span class="sl" aria-hidden="true">/</span>');
  }
  function plotSVG(p) {
    const y0 = p.slope < 0 ? 16 : 46, y1 = p.slope < 0 ? 46 : 16;
    return `<svg class="plot" viewBox="0 0 132 66" aria-label="${p.y} against t is a straight line, ${p.note}"><text x="26" y="8">${p.y}</text><line class="ax" x1="24" y1="12" x2="24" y2="50"/><line class="ax" x1="24" y1="50" x2="128" y2="50"/><line class="ln" x1="28" y1="${y0}" x2="122" y2="${y1}"/><text x="128" y="64" text-anchor="end">t</text><text x="26" y="64">${p.note}</text></svg>`;
  }
  function tagHTML(F, f) {
    if (F.recall) return 'recall · no sheet';
    return f.sheet ? 'on the sheet' : 'not one line on the sheet';
  }
  function formHTML(F, f, opts = {}) {
    const m = opts.match != null ? opts.match : matches(f, S.sel), on = S.on === f.id && !opts.noSel;
    const covered = opts.covered != null ? opts.covered : S.cover;
    const eqs = covered ? `<button type="button" class="cover" data-act="uncover" data-id="${f.id}">write it first, then show</button>`
      : `<div class="eqline"><div class="eqs">${f.eq.map((e) => `<div>${tex(e)}</div>`).join('')}</div>${f.plot ? plotSVG(f.plot) : ''}</div>`;
    return `<div class="form${m ? ' match' : ''}${on ? ' on' : ''}" role="button" tabindex="0" data-act="form" data-id="${f.id}" aria-pressed="${on}"><span class="nm">${f.name}</span><span class="cd">${f.cond}</span>${eqs}<span class="tag">${tagHTML(F, f)}</span></div>`;
  }

  /* ------------------------------------------------------------ map */
  function renderMap() {
    const F = fam();
    if (F.ladder) return renderLadder();
    $('#stage').innerHTML = `<p class="given">${F.given}</p>
      <div class="parent"><p class="pl">From</p>${F.parent.map((p) => `<span class="eq">${tex(p)}</span>`).join('')}<p class="pn">${F.parentNote}</p></div>
      <div class="bracket" aria-hidden="true"></div>
      <div class="forms" role="list">${F.forms.map((f) => formHTML(F, f)).join('')}</div>`;
    readForm();
  }
  function readForm() {
    const F = fam(), el = $('#read');
    const f = F.forms.find((x) => x.id === S.on);
    if (!f) {
      const lit = F.forms.filter((x) => matches(x, S.sel));
      el.innerHTML = `<h2>${F.word}</h2><p class="sm">${F.marks} audited marks · ${F.chunks}</p>
        <p>Set the sentence below to a situation: the forms that apply light up. Or click a form: the sentence shows the conditions it needs.</p>
        <p class="hd2">Now lit (${lit.length})</p><ul>${lit.map((x) => `<li>${x.name}</li>`).join('') || '<li>none</li>'}</ul>
        <p class="sm">${F.recall ? 'This family is recalled in the exam: cover the equations and write them before you look.' : 'The sheet prints most of these; the exam tests choosing the right line and chaining two of them.'}</p>
        <p><button type="button" class="ctl" data-act="cover">${S.cover ? 'Show the equations' : 'Cover the equations'}</button></p>`;
      return;
    }
    el.innerHTML = `<h2>${f.name}</h2><p class="sm">${f.cond}</p>
      <div class="big">${f.eq.map((e) => `<div>${tex(e, false)}</div>`).join('')}</div>
      <p class="hd2">From the parent</p><div>${f.from.map((e) => `<div>${tex(e)}</div>`).join('')}</div>
      ${F.recall ? '<p class="hd2">In the exam</p><p>Not printed: recall it.</p>' : f.sheet ? `<p class="hd2">On the sheet as</p><p class="sheet">“${f.sheet}”</p>` : `<p class="hd2">On the sheet</p><p>${f.sheetNote}</p>`}
      ${f.slips ? `<p class="hd2">Slips the app watches for here</p><ul>${f.slips.map((s) => `<li>${s}</li>`).join('')}</ul><p class="sm">Claude's guesses from app/src/slips.js, until your own errors replace them.</p>` : ''}
      <p><button type="button" class="ctl" data-act="clear">Back to the family</button></p>`;
  }

  /* ------------------------------------------------------------ ladder (steady state) */
  function renderLadder() {
    const F = fam(), L = F.ladders[S.sel.mech], show = S.sel.show;
    const n = L.steps.length, upto = show === 'all' ? n : S.step;
    const used = new Set(L.steps.map((s) => s.l));
    $('#stage').innerHTML = `<p class="given">${F.given}</p>
      <div class="ladder"><div class="lh"><h2>${L.title}</h2><p class="src">${L.source}</p><span class="tg">${tex(L.scheme, true)}</span><span class="tg">Show: ${tex(L.target)}</span></div>
      ${L.steps.map((s, i) => {
        const hid = i >= upto, next = i === upto && show !== 'all';
        return `<div class="rung${hid ? ' hid' : ''}${next ? ' next' : ''}"><div class="lab"><span class="n">${i + 1}</span>${F.labels[s.l]}</div><div class="bd">${hid ? (next ? `<button type="button" class="reveal" data-act="step">${show === 'fade' ? 'Written it? Show this step' : 'Show this step'}</button>` : '') : ''}<div class="tex">${tex(s.tex, true)}</div></div></div>`;
      }).join('')}</div>`;
    $('#read').innerHTML = `<h2>Same labels, every mechanism</h2>
      <p>The six subgoals of a steady-state derivation. Each mechanism uses the ones it needs; the steps change, the labels don't.</p>
      <ol class="checklist">${Object.entries(F.labels).map(([k, t], i) => `<li class="${used.has(k) ? '' : 'skip'}"><span class="n">${i + 1}</span>${t}</li>`).join('')}</ol>
      <p class="sm">Why labels: in Catrambone's experiments, labelled groups of steps in worked examples improved transfer to problems that needed changed steps. Switch the mechanism to see the same labels over different algebra.</p>
      <p class="sm">${F.marks} audited marks across K4, K5 and the limiting cases; K6 (enzymes) is the same pattern.</p>`;
  }

  /* ------------------------------------------------------------ triage */
  function shuffle(a, seed) { const r = [...a]; let s = seed; for (let i = r.length - 1; i > 0; i--) { s = (s * 9301 + 49297) % 233280; const j = Math.floor((s / 233280) * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; }
  function startTri() {
    const F = fam(), list = STEMS[F.id]; if (!list) return;
    S.mode = 'tri'; S.on = null;
    S.tri = { order: shuffle(list.map((_, i) => i), Date.now() % 233280), i: 0, checked: false, right: 0, done: false, shown: false, t0: Date.now() };
    S.sel = Object.fromEntries(groups(F).map((g) => [g.g, null]));
    renderAll(); say('Triage: read the situation, set the sentence, then check. No solving.');
  }
  // the CM2041 chunk a stem belongs to: the family's, except that order-from-data stems (half-lives, initial rates) are K2
  const chunkOf = (F, st) => (F.id === 'rate' ? (['half', 'init'].includes(st.ans.data) ? 'K2' : 'K1') : F.chunk);
  function stem() { const T = S.tri; return STEMS[fam().id][T.order[T.i]]; }
  const accepts = (a, v) => (Array.isArray(a) ? a.includes(v) : a === v);
  function renderTri() {
    const F = fam(), T = S.tri;
    if (T.done) {
      $('#stage').innerHTML = `<div class="tri"><p class="vd">${T.right} of ${T.order.length} situations read right.</p><p class="how">Each one was a selection decision only. A wrong word here is a selection error in the error log, not an execution one.</p></div>`;
      $('#read').innerHTML = `<h2>Triage</h2><p>Practice the family again, or go back to the map.</p>`;
      return;
    }
    const st = stem();
    let s = st.s;
    if (T.checked) st.cues.forEach(([w]) => { s = s.replace(w, `<mark>${w}</mark>`); });
    const ansForms = F.forms.filter((f) => matches(f, Object.fromEntries(Object.entries(st.ans).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]))));
    const ok = T.checked && groups(F).every((g) => accepts(st.ans[g.g], S.sel[g.g]));
    $('#stage').innerHTML = `<div class="tri"><p class="prog">${T.i + 1} / ${T.order.length} · ${F.word}</p><p class="stem">${s}</p><p class="src">Claude-written situation.</p>
      ${!T.checked ? `<p class="how">Set each blank in the sentence below to match this situation, then check. Don't solve it: name the form.</p>` : `
        <p class="vd">${ok ? 'Read right.' : 'Not quite.'}</p>
        <ul class="cues">${st.cues.map(([w, m]) => `<li><span class="w">“${w}”</span> → ${m}</li>`).join('')}</ul>
        <div class="forms">${ansForms.map((f) => formHTML(F, f, { match: true, noSel: true, covered: F.recall && !T.shown })).join('')}</div>`}</div>`;
    $('#read').innerHTML = `<h2>Read the situation</h2><p>The exam names the process in words, not symbols: “rigid” means constant volume, “slowly, frictionless” means reversible, “insulated” means q = 0 or an isolated pair.</p>
      <p class="sm">Training sorting by principle rather than surface (Chi et al. 1981; Dufresne et al. 1992): here, the principle is the set of conditions, and the stem's words are the cues.</p>
      ${F.recall ? '<p class="sm">This family has no sheet: after checking, write the form before you show it.</p>' : ''}`;
  }
  function check() {
    const F = fam(), T = S.tri; if (!T || T.checked || T.done) return;
    if (groups(F).some((g) => S.sel[g.g] == null)) { say('Fill every blank first.'); return; }
    T.checked = true;
    const st = stem(), ok = groups(F).every((g) => accepts(st.ans[g.g], S.sel[g.g]));
    if (ok) T.right++;
    const log = store.get('triage', []); log.push({ t: Date.now(), fam: F.id, stem: T.order[T.i], ok, sel: { ...S.sel } }); store.set('triage', log);
    // In the app: a triage attempt (names the form, solves nothing), so it measures selection and never moves mastery.
    if (window.Y2) window.Y2.log({ chunk: 'CM2041/' + chunkOf(F, st), item: `forms/${F.id}/${T.order[T.i]}`, kind: 'triage', src: 'forms', score: ok ? 1 : 0,
      picked: 'CM2041/' + chunkOf(F, { ans: S.sel }),
      stage: 2, secs: Math.round((Date.now() - (T.t0 || Date.now())) / 1000), err: ok ? null : 'selection', errBy: ok ? undefined : 'drill', answer: JSON.stringify(S.sel) });
    renderAll(); say(ok ? 'Read right.' : 'Not quite: the cue words are marked.');
  }
  function next() {
    const F = fam(), T = S.tri; if (!T) return;
    if (!T.checked) return check();
    T.i++; T.checked = false; T.shown = false; T.t0 = Date.now();
    if (T.i >= T.order.length) T.done = true;
    S.sel = Object.fromEntries(groups(F).map((g) => [g.g, null]));
    renderAll();
  }
  function endTri() { S.mode = 'map'; S.tri = null; S.sel = defaults(fam()); renderAll(); }

  /* ------------------------------------------------------------ dock */
  function renderDock() {
    const F = fam(), T = S.tri;
    const parts = F.sentence.map((x) => {
      if (x.t) return x.t;
      const v = S.sel[x.g], lab = v == null ? '______' : label(F, x.g, v);
      let st = '';
      if (T && T.checked && !T.done) st = accepts(stem().ans[x.g], v) ? ' ok' : ' no';
      return `<button type="button" class="slot${v == null ? ' blank' : ''}${st}" data-act="slot" data-g="${x.g}" aria-haspopup="menu" aria-label="${x.g}: ${v == null ? 'not set' : lab}">${lab}</button>`;
    }).join('');
    let btn = '';
    if (F.ladder) {
      const L = F.ladders[S.sel.mech];
      btn = S.sel.show !== 'all' && S.step < L.steps.length ? `<button type="button" class="start" data-act="step">Next step</button>` : (S.sel.show !== 'all' ? `<button type="button" class="start" data-act="restep">Again</button>` : '');
    } else if (S.mode === 'tri') {
      btn = T.done ? `<button type="button" class="ctl" data-act="endtri">Back to the map</button><button type="button" class="start" data-act="tri">Again</button>`
        : `<button type="button" class="ctl" data-act="endtri">Stop</button>${T.checked && F.recall && !T.shown ? '<button type="button" class="ctl" data-act="showform">Show the form</button>' : ''}<button type="button" class="start" data-act="next">${T.checked ? 'Next' : 'Check'}</button>`;
    } else {
      const n = (STEMS[F.id] || []).length;
      btn = n ? `<button type="button" class="start" data-act="tri">Triage ${n}</button>` : '';
    }
    $('#ticket').innerHTML = `<p class="sent">${parts}</p>${btn}`;
  }
  function openMenu(btn) {
    closeMenu();
    const F = fam(), g = btn.dataset.g, G = groups(F).find((x) => x.g === g), cur = S.sel[g];
    const m = document.createElement('div'); m.className = 'menu'; m.setAttribute('role', 'menu');
    m.innerHTML = G.opts.map(([v, l]) => `<button type="button" role="menuitemradio" aria-checked="${v === cur}" data-act="pick" data-g="${g}" data-v="${v}">${l}</button>`).join('');
    const dock = $('.dock'); dock.appendChild(m); S.menu = m; S.menuFor = btn;
    if (!phone()) {
      const d = dock.getBoundingClientRect(), b = btn.getBoundingClientRect();
      m.style.bottom = (d.bottom - b.top + 6) + 'px';
      m.style.left = Math.max(8, Math.min(b.left - d.left, d.width - m.offsetWidth - 8)) + 'px';
    }
    const first = m.querySelector('[aria-checked="true"]') || m.querySelector('button'); first.focus();
  }
  function closeMenu() { if (S.menu) { S.menu.remove(); S.menu = null; S.menuFor = null; } }
  function pick(g, v) {
    closeMenu();
    const T = S.tri; if (T && T.checked) return;
    S.sel[g] = v;
    if (fam().ladder) S.step = 0;
    if (S.mode === 'map') S.on = null;
    renderAll(true);
    if (S.mode === 'map' && !fam().ladder) say(`${fam().forms.filter((f) => matches(f, S.sel)).length} forms apply.`);
    const b = $(`.slot[data-g="${g}"]`); if (b) b.focus();
  }

  /* ------------------------------------------------------------ wiring */
  function renderAll() {
    $('#fams').innerHTML = famsHTML();
    if (S.mode === 'tri') renderTri(); else renderMap();
    renderDock();
  }
  function setFam(i) { if (i === S.f && S.mode === 'map') return; S.f = i; S.mode = 'map'; S.tri = null; S.on = null; S.step = 0; S.sel = defaults(fam()); $('#stage').scrollTop = 0; renderAll(); say(fam().word); }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) { if (S.menu && !e.target.closest('.menu')) closeMenu(); return; }
    const a = b.dataset.act, F = fam();
    if (a !== 'slot' && a !== 'pick') closeMenu();
    if (a === 'fam') setFam(+b.dataset.i);
    else if (a === 'slot') { if (S.menu && S.menuFor === b) closeMenu(); else openMenu(b); }
    else if (a === 'pick') { e.stopPropagation(); pick(b.dataset.g, b.dataset.v); }
    else if (a === 'form') {
      if (S.mode !== 'map' || e.target.closest('[data-act="uncover"]')) return;
      const f = F.forms.find((x) => x.id === b.dataset.id);
      if (S.on === f.id) S.on = null; else { S.on = f.id; S.sel = { ...S.sel, ...f.when }; }
      renderAll(); say(S.on ? `${f.name}: the sentence now shows its conditions.` : 'Selection cleared.');
    }
    else if (a === 'uncover') { e.stopPropagation(); const c = b.closest('.eqline, .form'); const f = F.forms.find((x) => x.id === b.dataset.id); b.outerHTML = `<div class="eqline"><div class="eqs">${f.eq.map((q) => `<div>${tex(q)}</div>`).join('')}</div>${f.plot ? plotSVG(f.plot) : ''}</div>`; if (S.tri) S.tri.shown = true; renderDock(); }
    else if (a === 'showform') { S.tri.shown = true; renderAll(); }
    else if (a === 'cover') { S.cover = !S.cover; store.set('cover', S.cover); renderAll(); }
    else if (a === 'clear') { S.on = null; renderAll(); }
    else if (a === 'tri') startTri();
    else if (a === 'next') next();
    else if (a === 'endtri') endTri();
    else if (a === 'step') { S.step++; renderAll(); const r = $$('.rung')[S.step - 1]; if (r) r.querySelector('.bd').scrollIntoView({ block: 'nearest' }); }
    else if (a === 'restep') { S.step = 0; renderAll(); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (S.menu) {
      const items = $$('button', S.menu), i = items.indexOf(document.activeElement);
      if (e.key === 'Escape') { e.preventDefault(); const p = S.menuFor; closeMenu(); p.focus(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
      return;
    }
    if (/^[1-4]$/.test(e.key)) { e.preventDefault(); setFam(+e.key - 1); }
    else if (e.key === 'Enter' && S.mode === 'tri' && !(e.target.closest && e.target.closest('button'))) { e.preventDefault(); next(); }
    else if (e.key === ' ' && fam().ladder && S.sel.show !== 'all' && !(e.target.closest && e.target.closest('button'))) { e.preventDefault(); if (S.step < fam().ladders[S.sel.mech].steps.length) { S.step++; renderAll(); } }
    else if (e.key === 'Escape' && S.mode === 'map' && S.on) { S.on = null; renderAll(); }
    else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.form[role=button]')) { e.preventDefault(); e.target.click(); }
  });

  S.sel = defaults(fam());
  renderAll();
  window.__forms = { S, FAM, STEMS, setFam, startTri, check, next, pick, matches };
})();
