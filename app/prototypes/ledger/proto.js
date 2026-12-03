/* Ledger: the drill app as a spreadsheet. Vanilla JS; content from window.FIXTURE only. */
(() => {
  'use strict';
  const F = window.FIXTURE;
  const $ = (s, r = document) => r.querySelector(s);
  const scroller = $('#scroller'), fval = $('#fval'), namebox = $('#namebox');
  const tools = $('#tools'), statusEl = $('#status'), tabsEl = $('#tabs'), pop = $('#pop');

  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  const plain = html => { const t = document.createElement('template'); t.innerHTML = html; return t.content.textContent; };
  // TeX source of pre-rendered KaTeX HTML: what the formula bar shows for a CM2041 cell.
  function texSrc(html) {
    const t = document.createElement('template');
    t.innerHTML = html;
    t.content.querySelectorAll('.katex-display').forEach(d => {
      const a = d.querySelector('annotation');
      d.replaceWith('\n$$' + (a ? a.textContent : '') + '$$\n');
    });
    t.content.querySelectorAll('.katex').forEach(d => {
      const a = d.querySelector('annotation');
      d.replaceWith('$' + (a ? a.textContent : '') + '$');
    });
    return t.content.textContent.replace(/\n{2,}/g, '\n').trim();
  }
  // Keep punctuation glued to inline maths so "(" never ends a line before C_V,m.
  function glue(root) {
    root.querySelectorAll('.katex').forEach(k => {
      if (k.closest('.katex-display')) return;
      const prev = k.previousSibling, next = k.nextSibling;
      let pre = '', post = '';
      if (prev && prev.nodeType === 3) { const m = prev.data.match(/\S+$/); if (m) { pre = m[0]; prev.data = prev.data.slice(0, -pre.length); } }
      if (next && next.nodeType === 3) { const m = next.data.match(/^\S+/); if (m) { post = m[0]; next.data = next.data.slice(post.length); } }
      if (!pre && !post) return;
      const w = document.createElement('span');
      w.style.whiteSpace = 'nowrap';
      k.replaceWith(w);
      w.append(pre, k, post);
    });
    return root;
  }
  const colName = i => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const store = {
    get(k, d) { try { const v = localStorage.getItem('ledger.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('ledger.' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };
  const phone = () => matchMedia('(max-width: 640px)').matches;

  /* ---------------- the map: Flynn & Ogilvie categories (row groups) ---------------- */
  const CATS = [
    { id: 'ab', name: 'Acid–base', col: 'var(--c-ab)', fams: [], sub: '' },
    { id: 'pnu', name: 'π nucleophiles', col: 'var(--c-pnu)', fams: ['E⁺ → π', 'E⁺ → arene (SEAr)', 'Enolates'], sub: '+ electrophiles' },
    { id: 'pel', name: 'π electrophiles', col: 'var(--c-pel)', fams: ['Nu → C=O', 'Nu → C=C–C=O'], sub: '+ nucleophiles' },
    { id: 'sel', name: 'σ electrophiles', col: 'var(--c-sel)', fams: ['Nu → sp3 C–LG', 'Elimination'], sub: '+ nucleophiles, or + bases' },
    { id: 'out', name: 'Outside the scheme', col: 'var(--c-out)', fams: ['Reduction', 'Oxidation', 'Radical', 'Organometallics', 'Nu → arene'], sub: 'redox, radicals, organometallics; Nu → arene not yet placed' }
  ];
  const famCat = {};
  CATS.forEach(c => c.fams.forEach(f => { famCat[f] = c; }));
  const catOf = e => famCat[e.family] || CATS[4];
  const famOrder = CATS.flatMap(c => c.fams);

  const entries = F.cm2031.entries.map((e, i) => Object.assign({}, e, { _i: i }));
  const expert = entries.slice().sort((a, b) => {
    const fa = famOrder.indexOf(a.family), fb = famOrder.indexOf(b.family);
    return (fa < 0 ? 99 : fa) - (fb < 0 ? 99 : fb) || a._i - b._i;
  });
  expert.forEach((e, i) => { e._n = i + 1; });   // ledger number = place in the electron-flow order (stable)
  const chunk31 = Object.fromEntries(F.cm2031.chunks.map(c => [c.id, c]));

  const AREAS = [
    { id: 'T', name: 'Thermodynamics', col: 'var(--c-pnu)' },
    { id: 'K', name: 'Kinetics', col: 'var(--c-pel)' },
    { id: 'S', name: 'Surfaces and intermolecular forces', col: 'var(--c-sel)' }
  ];
  const chunks41 = F.cm2041.chunks.map((c, i) => Object.assign({}, c, { _i: i, _n: i + 1, _area: AREAS.find(a => a.id === c.id[0]) }));
  const items = F.cm2041.items;

  /* ---------------- sample progress -> attempts on day columns ---------------- */
  // FIXTURE.sampleProgress gives n attempts and a score m per chunk. Placing them on days is made up here
  // (seeded, so it is stable) and labelled as sample data on screen.
  const TODAY = new Date(2026, 11, 3);
  const DAYS = Array.from({ length: 14 }, (_, i) => { const d = new Date(TODAY); d.setDate(d.getDate() - 13 + i); return d; });
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dayLabel = d => d.getDate() + ' ' + MON[d.getMonth()];
  function hash(s) { let x = 2166136261; for (const ch of s) { x ^= ch.charCodeAt(0); x = Math.imul(x, 16777619); } return x >>> 0; }
  function rng(seed) { let x = seed || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; }
  const ATT = {};
  function sampleAttempts(chunkKey, rowKeys) {
    const p = F.sampleProgress[chunkKey];
    if (!p || !rowKeys.length) return;
    const r = rng(hash(chunkKey));
    const n = Math.min(p.n, 14), days = [];
    while (days.length < n) { const d = 13 - Math.floor(Math.pow(r(), 1.5) * 14); if (!days.includes(d)) days.push(d); }
    days.sort((a, b) => a - b);
    const nRight = Math.round(n * p.m);
    const right = new Set(days.map((d, i) => ({ i, s: r() + i / n })).sort((a, b) => b.s - a.s).slice(0, nRight).map(x => x.i));
    if (p.openSlip && right.has(n - 1)) { right.delete(n - 1); for (let i = 0; i < n - 1; i++) if (!right.has(i)) { right.add(i); break; } }
    days.forEach((d, i) => {
      const k = rowKeys[i % rowKeys.length];
      (ATT[k] = ATT[k] || {})[d] = { right: right.has(i), slip: p.openSlip && i === n - 1 ? p.openSlip : null, chunk: chunkKey, p };
    });
  }
  const byChunk = {};
  entries.forEach(e => { (byChunk[e.chunk] = byChunk[e.chunk] || []).push(e.id); });
  Object.keys(byChunk).forEach(k => sampleAttempts(k, byChunk[k]));
  chunks41.forEach(c => sampleAttempts('CM2041/' + c.id, [c.id]));
  const slipLabel = (chunkKey, slipId) => {
    for (const it of items) if (it.chunk === chunkKey) { const s = it.slips.find(x => x.id === slipId); if (s) return s.label; }
    return slipId;
  };

  /* ---------------- state ---------------- */
  const S = {
    sheet: store.get('sheet', 'cm2031'),
    sort: Object.assign({ cm2031: 'flow', cm2041: 'area' }, store.get('sort', {})),
    open: null,              // key of the expanded row
    cardsort: false,
    picks: {},               // card sort: entry id -> category id
    item: items[0].id
  };
  if (!['cm2031', 'cm2041', 'practice'].includes(S.sheet)) S.sheet = 'cm2031';

  /* ---------------- selection + formula bar ---------------- */
  const FX = new WeakMap();   // cell -> { text | html, ref? }
  let selected = null, noteEl = null;
  function setFx(cell, fx) { FX.set(cell, fx); return cell; }
  function showFx(ref, fx) {
    namebox.textContent = ref || '';
    fval.replaceChildren();
    if (!fx) return;
    if (fx.tag) fval.append(el('span', 'tag', fx.tag + '  '));
    if (fx.html != null) fval.append(el('span', '', fx.html));
    else if (fx.text != null) { const s = el('span', 'src'); s.textContent = fx.text; fval.append(s); }
  }
  function refOf(cell) {
    if (cell.dataset.ref) return cell.dataset.ref;
    const row = cell.closest('.row');
    const n = row && row.dataset.n ? row.dataset.n : '';
    if (cell.classList.contains('m')) return `A${n}:F${n}`;
    return (cell.dataset.col || '') + n;
  }
  function select(cell) {
    if (selected) selected.classList.remove('sel');
    document.querySelectorAll('.selrange').forEach(r => r.classList.remove('selrange'));
    selected = cell;
    closeNote();
    hidePop();
    if (!cell) { showFx('', null); return; }
    cell.classList.add('sel');
    showFx(refOf(cell), FX.get(cell));
    if (cell.classList.contains('cm') && cell._note) openNote(cell, cell._note());
  }
  function closeNote() { if (noteEl) { noteEl.remove(); noteEl = null; } }
  // A comment box attached to a cell, placed inside the sheet so it scrolls with it.
  function openNote(cell, content) {
    const sheet = cell.closest('.sheet');
    if (!sheet) return;
    const n = el('div', 'note');
    n.append(content);
    sheet.append(n);
    const sr = sheet.getBoundingClientRect(), cr = cell.getBoundingClientRect(), vr = scroller.getBoundingClientRect();
    const w = Math.min(300, vr.width - 20);
    n.style.width = w + 'px';
    let left = cr.right - sr.left + 10, top = cr.top - sr.top - 1;
    if (cr.right + 10 + w > vr.right - 6) {           // no room on the right: hang it below the cell
      left = Math.max(vr.left + 6, Math.min(cr.left, vr.right - w - 6)) - sr.left;
      top = cr.bottom - sr.top + 8;
      n.classList.add('below');
    }
    n.style.left = left + 'px';
    n.style.top = top + 'px';
    noteEl = n;
  }

  scroller.addEventListener('click', ev => {
    const cell = ev.target.closest('.c');
    if (!cell || ev.target.closest('a, button, select, input, .note, .xpanel')) return;
    if (cell.closest('.letters, .fields')) return;
    select(cell);
    if (cell._act) cell._act(ev);
  });
  scroller.addEventListener('keydown', ev => {
    const cell = ev.target.closest('.c');
    if (cell && cell._act && (ev.key === 'Enter' || ev.key === ' ') && ev.target === cell) { ev.preventDefault(); select(cell); cell._act(ev); }
  });
  scroller.addEventListener('scroll', () => {
    const c = pop._cell;
    if (pop.classList.contains('on') && c && c.isConnected && (c.matches(':hover') || c === selected)) showPop(c, pop._svgs);
    else hidePop();
  }, { passive: true });

  /* ---------------- pop-out drawing (the reference's hover image) ---------------- */
  function showPop(cell, svgs) {
    pop._cell = cell; pop._svgs = svgs;
    pop.innerHTML = svgs.join('<span style="font-size:18px">+</span>');
    pop.classList.add('on');
    const r = cell.getBoundingClientRect(), pr = pop.getBoundingClientRect();
    let left = r.left, top = r.top;
    if (left + pr.width > innerWidth - 6) left = innerWidth - pr.width - 6;
    if (top + pr.height > innerHeight - 6) top = r.bottom - pr.height;
    pop.style.left = Math.max(6, left) + 'px';
    pop.style.top = Math.max(6, top) + 'px';
  }
  function hidePop() { pop.classList.remove('on'); }

  /* ---------------- FLIP: rows slide to their new places ---------------- */
  function flip(container, mutate, opt = {}) {
    const dur = opt.dur || 900, stagger = opt.stagger == null ? 14 : opt.stagger;
    const before = new Map();
    for (const c of container.children) before.set(c, c.getBoundingClientRect().top);
    mutate();
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    let i = 0;
    const vh = innerHeight;
    for (const c of container.children) {
      const t1 = c.getBoundingClientRect().top;
      const t0 = before.get(c);
      if (t0 === undefined) {
        c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 350, delay: dur * 0.7, fill: 'backwards' });
        continue;
      }
      const dy = t0 - t1;
      if (Math.abs(dy) < 1) continue;
      if ((t0 < -200 && t1 < -200) || (t0 > vh + 200 && t1 > vh + 200)) continue; // off screen both ends
      c.style.zIndex = 3;
      const a = c.animate([{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0)' }],
        { duration: dur, delay: (i++) * stagger, easing: 'cubic-bezier(.3,.7,.15,1)', fill: 'backwards' });
      a.onfinish = () => { c.style.zIndex = ''; };
    }
  }

  /* ---------------- grid helpers ---------------- */
  function colsVar(widths) { return 'var(--w-num) ' + widths.join(' '); }
  function makeRow(cls, n) {
    const r = el('div', 'row' + (cls ? ' ' + cls : ''));
    if (n != null) r.dataset.n = n;
    return r;
  }
  function cell(cls, html, col, fx) {
    const c = el('div', 'c' + (cls ? ' ' + cls : ''), html);
    if (col) c.dataset.col = col;
    if (fx) FX.set(c, fx);
    return c;
  }
  // A merged cell spanning the visible width (sticky), used for titles and the opened entry.
  function mergedRow(cls, content) {
    const x = el('div', 'xrow' + (cls ? ' ' + cls : ''));
    x.append(el('div', 'stub'));
    const p = el('div', 'xpanel');
    if (typeof content === 'string') p.innerHTML = content; else p.append(content);
    x.append(p);
    return { x, p };
  }
  function lettersRow(defs) {
    const r = makeRow('letters');
    r.append(cell('num', ''));
    defs.forEach((d, i) => r.append(cell(d.frz ? 'frz' : '', colName(i))));
    return r;
  }
  function fieldsRow(defs) {
    const r = makeRow('fields');
    r.append(cell('num', ''));
    defs.forEach(d => r.append(cell((d.frz ? 'frz ' : '') + (d.day != null ? 'day' : '') + (d.day === 13 ? ' today' : ''), d.label, '', null)));
    return r;
  }
  function wideCell(cls, html, fx) {
    const c = cell('wide ' + (cls || ''), '', '', fx);
    c.append(el('span', 'stk', html));
    return c;
  }
  function titleBlock(title, sub) {
    const wrap = el('div', 'titles');
    const t = makeRow('tall', '1'); t.append(cell('num', '1'), wideCell('title', title));
    const s = makeRow('tall', '2'); s.append(cell('num', '2'), wideCell('sub', sub));
    wrap.append(t, s);
    return wrap;
  }
  function dayCells(row, key, startIdx) {
    const att = ATT[key] || {};
    DAYS.forEach((d, i) => {
      const a = att[i];
      const c = cell('day' + (a ? (a.right ? ' att' : ' miss') : ''), '', colName(startIdx + i));
      let text = dayLabel(d) + ': no attempt';
      if (a) text = `${dayLabel(d)}: one attempt, ${a.right ? 'right' : 'wrong'}  (sample data: ${a.chunk} has ${a.p.n} attempts, score ${a.p.m})`;
      setFx(c, { tag: 'sample', text });
      if (a && a.slip) {
        c.classList.add('cm');
        c._note = () => {
          const f = document.createDocumentFragment();
          f.append(el('div', 'k', 'Open slip (sample data)'));
          f.append(el('p', '', 'The last wrong answer fits: ' + slipLabel(a.chunk, a.slip) + '. It stays open until two right answers follow.'));
          return f;
        };
      }
      row.append(c);
    });
    row.append(cell('fill', ''));
  }

  /* ================= CM2031 sheet ================= */
  const D31 = [
    { k: 'name', label: 'entry', w: 'var(--w-name)', frz: true },
    { k: 'pat', label: 'pattern (electron flow)', w: '168px' },
    { k: 'chunk', label: 'chunk', w: '46px' },
    { k: 'reag', label: 'reagent', w: '170px' },
    { k: 'change', label: 'change', w: '250px' },
    { k: 'prod', label: 'product', w: '84px' },
    { k: 'seen', label: 'seen in', w: '132px' },
    { k: 'ne', label: '≠', w: '38px' },
    ...DAYS.map((d, i) => ({ k: 'd' + i, label: String(d.getDate()), w: '21px', day: i })),
    { k: 'fill', label: '', w: 'minmax(24px, 1fr)' }
  ];
  const C31 = Object.fromEntries(D31.map((d, i) => [d.k, colName(i)]));
  const BASIS = { notes: 'lecture notes', key: 'answer key', script: 'handwritten script' };

  function patCell(e) {
    const c = cell('pat', '', C31.pat);
    fillPat(c, e);
    return c;
  }
  function fillPat(c, e) {
    const cat = catOf(e);
    c.classList.remove('cm');
    c._note = null;
    c.replaceChildren();
    if (S.cardsort) {
      const pick = S.picks[e.id];
      const pc = pick && CATS.find(x => x.id === pick);
      const sw = el('span', 'sw'); sw.style.setProperty('--g', pc ? pc.col : 'transparent');
      const sel = el('select');
      sel.setAttribute('aria-label', 'Which electron-flow category is ' + plain(e.name) + '?');
      sel.append(new Option('pick a category', ''));
      CATS.forEach(x => sel.append(new Option(x.name, x.id, false, x.id === pick)));
      sel.addEventListener('change', () => { S.picks[e.id] = sel.value || undefined; fillPat(c, e); select(c); renderStatus(); });
      c.append(sw, sel, el('span', 'dd', '▼'));
      if (pick && pick !== cat.id) {
        c.classList.add('cm');
        c._note = () => {
          const f = document.createDocumentFragment();
          f.append(el('div', 'k', 'The map puts this elsewhere'));
          f.append(el('p', '', `${e.name}: <i>${e.family}</i>, filed under ${cat.name}.`));
          if (cat.id === 'out') f.append(el('p', 'err', 'Outside the scheme is this ledger’s filing for redox, radicals, organometallics and Nu → arene.'));
          return f;
        };
      }
      setFx(c, { tag: 'card sort', text: pick ? `you filed it under ${pc.name}` + (pick === cat.id ? ' (agrees with the map)' : ` (the map: ${cat.name})`) : 'Not filed yet: choose a category from the list.' });
      return;
    }
    const sw = el('span', 'sw'); sw.style.setProperty('--g', cat.col);
    c.append(sw, el('span', 'pt', e.family));
    setFx(c, { tag: 'pattern', text: `${e.family}  →  ${cat.name}` + (cat.sub ? ` (${cat.sub})` : '') });
  }

  function entryEl(e) {
    const wrap = el('div', 'ent');
    wrap.dataset.key = e.id;
    const r = makeRow(ATT[e.id] ? '' : 'untouched', e._n);
    const num = cell('num', String(e._n));
    num._act = () => toggleOpen(e.id);
    const name = cell('frz', e.name, C31.name, { tag: 'rule', text: e.rule });
    name.tabIndex = 0;
    name._act = () => toggleOpen(e.id);
    const ch = e.chunk.split('/')[1], chk = chunk31[ch];
    const ne = e.differs ? e.differs : null;
    const prod = cell('prod', e.p.join(''), C31.prod, { tag: 'product', text: 'RDKit drawing of the product' + (e.p.length > 1 ? 's' : '') + '. Hover (or select) to enlarge.' });
    prod.addEventListener('mouseenter', () => showPop(prod, e.p));
    prod.addEventListener('mouseleave', () => { if (selected !== prod) hidePop(); });
    prod._act = () => showPop(prod, e.p);
    r.append(
      num, name, patCell(e),
      cell('ctr', ch, C31.chunk, { tag: 'chunk', text: chk ? `${ch} ${chk.name}: ${chk.marks} marks. ${chk.blurb}` : ch }),
      cell('', e.above, C31.reag, { tag: 'reagent', html: e.reagent }),
      cell('', e.change, C31.change, { tag: 'change', html: e.change }),
      prod,
      cell('', e.seen ? e.seen[0] + (e.seen.length > 1 ? ` <span class="dim">+${e.seen.length - 1}</span>` : '') : '', C31.seen,
        { tag: 'seen in', text: e.seen ? e.seen.join(';  ') : 'No paper listed in the lexicon.' }),
      cell('ne ctr', ne ? `<b>≠${ne.length > 1 ? ne.length : ''}</b>` : '', C31.ne,
        { tag: '≠', text: ne ? ne.map(d => `${d.source} (${BASIS[d.basis] || d.basis}): course: ${plain(d.course)}  textbook: ${plain(d.textbook)}  write: ${plain(d.use)}`).join('\n') : 'Course and textbook agree here (no ≠ recorded).' })
    );
    dayCells(r, e.id, D31.findIndex(d => d.day === 0));
    wrap.append(r);
    if (S.open === e.id) wrap.append(entryPanel(e));
    return wrap;
  }

  function scaleSvg(svg, k) {
    const t = document.createElement('template'); t.innerHTML = svg;
    const s = t.content.firstElementChild;
    const w = +s.getAttribute('width');
    s.style.width = Math.round(w * k) + 'px';
    s.removeAttribute('height');
    return s.outerHTML;
  }
  function entryPanel(e) {
    const k = phone() ? 1 : 1.6;
    const cat = catOf(e);
    const ne = e.differs || [];
    const html = `
      <button class="lnk close" data-close>close ↑</button>
      <h2>${e.name}</h2>
      <p class="chg">${e.change}</p>
      <div class="rxn" aria-label="Reaction drawing">
        ${e.r.map(s => scaleSvg(s, k)).join('<span class="plus">+</span>')}
        <div class="arrow"><div class="ab">${e.above}</div><div class="ln"></div></div>
        ${e.p.map(s => scaleSvg(s, k)).join('<span class="plus">+</span>')}
      </div>
      <p class="rule">${e.rule}</p>
      <dl class="kv">
        <dt>reagent</dt><dd>${e.reagent}</dd>
        <dt>pattern</dt><dd>${e.family} · ${cat.name}</dd>
        ${e.seen ? `<dt>seen in</dt><dd>${e.seen.join('<br>')}</dd>` : ''}
      </dl>
      ${ne.map(d => `
        <div class="differs">
          <div class="hd"><span class="badge">≠ course</span><span class="basis">evidence: ${BASIS[d.basis] || d.basis} · ${d.source}</span></div>
          <dl class="kv"><dt>course</dt><dd>${d.course}</dd><dt>textbook</dt><dd>${d.textbook}</dd><dt>write</dt><dd>${d.use}</dd></dl>
        </div>`).join('')}`;
    const { x, p } = mergedRow('open', html);
    p.querySelector('[data-close]').addEventListener('click', () => toggleOpen(e.id));
    return x;
  }

  function groupHead(label, col, fams, n, extra) {
    const g = el('div', 'gwrap');
    const sp = makeRow('');
    sp.append(cell('num', ''), cell('frz', ''));
    for (let i = 1; i < 8; i++) sp.append(cell('', ''));
    DAYS.forEach(() => sp.append(cell('day', '')));
    sp.append(cell('fill', ''));
    const h = makeRow('ghead');
    h.style.setProperty('--g', col);
    const lab = cell('frz lbl', label, C31.name, { tag: 'group', text: label + (fams ? ':  ' + plain(fams) : '') });
    const fc = cell('fams span', fams || '', C31.pat);
    fc.style.gridColumn = 'span 4';
    h.append(cell('num', ''), lab, fc);
    for (let i = 5; i < 8; i++) h.append(cell('', ''));
    DAYS.forEach(() => h.append(cell('day', '')));
    h.append(cell('fill', ''));
    g.append(sp, h);
    if (extra) g.append(extra);
    if (n != null) g.dataset.n = n;
    return g;
  }

  let body31 = null, ents31 = {}, heads31 = {};
  function buildCM2031() {
    const sheet = el('div', 'sheet');
    sheet.style.setProperty('--cols', colsVar(D31.map(d => d.w)));
    sheet.append(lettersRow(D31));
    sheet.append(titleBlock(F.cm2031.name + ': reagent lexicon',
      'Rows: lexicon entries. Row groups: electron-flow categories (Flynn & Ogilvie 2015). Select a cell to read it in full above; click a name to open the entry.'));
    const f = fieldsRow(D31);
    f.dataset.n = '3';
    f.firstChild.textContent = '3';
    sheet.append(f);
    body31 = el('div', 'body');
    ents31 = {};
    entries.forEach(e => { ents31[e.id] = entryEl(e); });
    heads31 = {};
    CATS.forEach(c => {
      let extra = null;
      if (!c.fams.length) {
        const q = chunk31.Q1;
        extra = makeRow('phold tall');
        extra.append(cell('num', ''), wideCell('', `No lexicon entries in this fixture. Chunk Q1 ${q.name}, ${q.marks} marks.`, { tag: 'chunk', text: q.blurb }));
      }
      const fams = c.fams.length ? c.fams.join(' · ') + (c.sub ? ` <i>(${c.sub})</i>` : '') : `<i>(${c.sub || 'proton transfer'})</i>`;
      heads31[c.id] = groupHead(c.name, c.col, fams, null, extra);
    });
    heads31.name = groupHead('A–Z by name', 'var(--head)', '<i>surface order: watch column B scatter</i>');
    heads31.reagent = groupHead('A–Z by reagent', 'var(--head)', '<i>surface order: sorted on the reagent column</i>');
    body31.append(...order31());
    sheet.append(body31);
    return sheet;
  }
  function order31() {
    const mode = S.sort.cm2031;
    if (mode === 'flow') {
      const out = [];
      CATS.forEach(c => {
        out.push(heads31[c.id]);
        expert.filter(e => catOf(e) === c).forEach(e => out.push(ents31[e.id]));
      });
      return out;
    }
    const key = mode === 'name' ? (e => plain(e.name)) : (e => plain(e.above));
    const sorted = entries.slice().sort((a, b) => key(a).localeCompare(key(b), 'en', { sensitivity: 'base', ignorePunctuation: true }));
    return [heads31[mode], ...sorted.map(e => ents31[e.id])];
  }

  /* ================= CM2041 sheet ================= */
  const D41 = [
    { k: 'name', label: 'chunk', w: 'var(--w-name)', frz: true },
    { k: 'area', label: 'area', w: '52px' },
    { k: 'marks', label: 'marks', w: '120px' },
    { k: 'kind', label: 'kind', w: '100px' },
    { k: 'item', label: 'practice item', w: '200px' },
    ...DAYS.map((d, i) => ({ k: 'd' + i, label: String(d.getDate()), w: '21px', day: i })),
    { k: 'fill', label: '', w: 'minmax(24px, 1fr)' }
  ];
  const C41 = Object.fromEntries(D41.map((d, i) => [d.k, colName(i)]));
  const maxMarks = Math.max(...chunks41.map(c => c.marks));
  const KINDS = [...new Set(chunks41.map(c => c.kind))];

  function chunkEl(c) {
    const wrap = el('div', 'ent');
    wrap.dataset.key = c.id;
    const r = makeRow(ATT[c.id] ? '' : 'untouched', c._n);
    const num = cell('num', String(c._n)); num._act = () => toggleOpen(c.id);
    const name = cell('frz', c.name, C41.name, { tag: 'blurb', text: c.blurb });
    name.tabIndex = 0; name._act = () => toggleOpen(c.id);
    const area = cell('pat', `<span class="sw"></span><span class="pt">${c.id}</span>`, C41.area, { tag: 'area', text: `${c.id}: ${c._area.name}` });
    area.style.setProperty('--g', c._area.col);
    const bar = cell('bar', `<span class="b" style="width:${(c.marks / maxMarks * 100).toFixed(1)}%"></span><span class="v">${c.marks}</span>`, C41.marks,
      { tag: 'marks', text: `${c.marks} marks (chunk total in the audit)` });
    const its = items.filter(it => it.chunk === 'CM2041/' + c.id);
    const itemC = cell('item', its.map(it => `<a href="#practice/${it.id}" data-item="${it.id}">${it.id}</a>`).join(', '), C41.item,
      its.length ? { tag: 'prompt', text: texSrc(its[0].prompt) } : { tag: 'items', text: 'No practice item for this chunk in the fixture.' });
    r.append(num, name, area, bar, cell('', c.kind, C41.kind, { tag: 'kind', text: c.kind }), itemC);
    dayCells(r, c.id, D41.findIndex(d => d.day === 0));
    wrap.append(r);
    if (S.open === c.id) wrap.append(chunkPanel(c, its));
    return wrap;
  }
  function chunkPanel(c, its) {
    const p = F.sampleProgress['CM2041/' + c.id];
    const html = `
      <button class="lnk close" data-close>close ↑</button>
      <h2>${c.id} ${c.name}</h2>
      <p class="rule">${c.blurb}</p>
      <dl class="kv"><dt>marks</dt><dd>${c.marks}</dd><dt>kind</dt><dd>${c.kind}</dd>
      ${p ? `<dt>sample</dt><dd>${p.n} attempts, score ${p.m} (made-up data)</dd>` : ''}</dl>
      ${its.length ? `<ul class="items">${its.map(it => `<li><div>${it.prompt}</div><a href="#practice/${it.id}" data-item="${it.id}">Practise this item →</a></li>`).join('')}</ul>` : ''}`;
    const { x, p: panel } = mergedRow('open', html);
    glue(panel);
    panel.querySelector('[data-close]').addEventListener('click', () => toggleOpen(c.id));
    return x;
  }
  function groupHead41(label, col, sub) {
    const g = el('div', 'gwrap');
    const sp = makeRow('');
    sp.append(cell('num', ''), cell('frz', ''));
    for (let i = 1; i < 5; i++) sp.append(cell('', ''));
    DAYS.forEach(() => sp.append(cell('day', '')));
    sp.append(cell('fill', ''));
    const h = makeRow('ghead');
    h.style.setProperty('--g', col);
    const fc = cell('fams span', sub || '', C41.area);
    fc.style.gridColumn = 'span 4';
    h.append(cell('num', ''), cell('frz lbl', label, C41.name, { tag: 'group', text: label }), fc);
    DAYS.forEach(() => h.append(cell('day', '')));
    h.append(cell('fill', ''));
    g.append(sp, h);
    return g;
  }
  let body41 = null, ents41 = {}, heads41 = {};
  function buildCM2041() {
    const sheet = el('div', 'sheet');
    sheet.style.setProperty('--cols', colsVar(D41.map(d => d.w)));
    sheet.append(lettersRow(D41));
    sheet.append(titleBlock(F.cm2041.name,
      'Rows: chunks, with each chunk’s marks in the audit. Select a cell to read it in full above; a blue item opens the Practice sheet.'));
    const f = fieldsRow(D41); f.firstChild.textContent = '3'; sheet.append(f);
    body41 = el('div', 'body');
    ents41 = {};
    chunks41.forEach(c => { ents41[c.id] = chunkEl(c); });
    heads41 = {};
    AREAS.forEach(a => {
      const sum = chunks41.filter(c => c._area === a).reduce((s, c) => s + c.marks, 0);
      heads41['a' + a.id] = groupHead41(a.name, a.col, `<i>${sum} marks</i>`);
    });
    KINDS.forEach(k => { heads41['k' + k] = groupHead41(k, 'var(--head)', '<i>by kind of task: area colours scatter</i>'); });
    heads41.marks = groupHead41('By marks', 'var(--head)', '<i>highest first</i>');
    body41.append(...order41());
    sheet.append(body41);
    return sheet;
  }
  function order41() {
    const mode = S.sort.cm2041;
    if (mode === 'area') return AREAS.flatMap(a => [heads41['a' + a.id], ...chunks41.filter(c => c._area === a).map(c => ents41[c.id])]);
    if (mode === 'kind') return KINDS.flatMap(k => [heads41['k' + k], ...chunks41.filter(c => c.kind === k).map(c => ents41[c.id])]);
    return [heads41.marks, ...chunks41.slice().sort((a, b) => b.marks - a.marks || a._i - b._i).map(c => ents41[c.id])];
  }

  /* ---------------- open / close a row (the row grows) ---------------- */
  function toggleOpen(key) {
    const sheet = S.sheet;
    const body = sheet === 'cm2031' ? body31 : body41;
    const ents = sheet === 'cm2031' ? ents31 : ents41;
    const prev = S.open;
    flip(body, () => {
      if (prev && ents[prev]) { const x = ents[prev].querySelector('.xrow'); if (x) x.remove(); }
      S.open = prev === key ? null : key;
      if (S.open) {
        if (sheet === 'cm2031') ents[key].append(entryPanel(entries.find(e => e.id === key)));
        else { const c = chunks41.find(x => x.id === key); ents[key].append(chunkPanel(c, items.filter(it => it.chunk === 'CM2041/' + c.id))); }
      }
    }, { dur: 420, stagger: 0 });
    if (S.open) {
      const x = ents[key].querySelector('.xrow');
      x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
      if (prev !== key) requestAnimationFrame(() => scrollRowIntoView(ents[key]));
    }
    renderStatus();
  }
  function scrollRowIntoView(wrap) {
    const sr = scroller.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
    const head = 20 + parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--rh')) + 4;
    const target = scroller.scrollTop + (wr.top - sr.top) - head;
    if (wr.top < sr.top + head || wr.bottom > sr.bottom) scroller.scrollTo({ top: target, behavior: 'smooth' });
  }

  /* ================= Practice sheet ================= */
  function sigDigits(s) { const t = s.replace(/[−+-]/g, '').replace(/^0+\.?0*/, '').replace('.', ''); return t.length || 1; }
  function toNum(s) {
    s = String(s).trim().replace(/[−–]/g, '-').replace(/,/g, '.').replace(/\s+/g, '').replace(/×10\^?/, 'e');
    if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return NaN;
    return parseFloat(s);
  }
  function same(x, refStr, sf) {
    const ref = toNum(refStr);
    if (!isFinite(x) || !isFinite(ref)) return false;
    const p = Math.max(2, Math.min(sf || 3, sigDigits(refStr)));
    return Number(x.toPrecision(p)) === Number(ref.toPrecision(p));
  }

  function buildPractice() {
    const it = items.find(x => x.id === S.item) || items[0];
    const ch = chunks41.find(c => 'CM2041/' + c.id === it.chunk);
    const sheet = el('div', 'sheet psheet');
    sheet.style.setProperty('--cols', 'var(--w-num) repeat(6, minmax(0,1fr))');
    const L = makeRow('letters');
    L.append(cell('num', ''));
    for (let i = 0; i < 6; i++) L.append(cell('', colName(i)));
    sheet.append(L);
    let n = 0;
    const row = (cls) => { const r = makeRow(cls, ++n); r.append(cell('num', String(n))); sheet.append(r); return r; };

    const r1 = row();
    r1.append(cell('m meta', `CM2041 · <a href="#cm2041/${ch.id}">${ch.id} ${ch.name}</a> · ${it.marks} marks · give ${it.sf} significant figures`, '', { tag: 'item', text: it.id }));
    r1.lastChild.dataset.ref = 'A1:F1';

    const r2 = row('selrange');
    const pc = glue(cell('m prompt', it.prompt, '', { tag: 'prompt (TeX)', text: texSrc(it.prompt) }));
    pc.dataset.ref = 'A2:F2';
    r2.append(pc);

    row('blank').append(Object.assign(cell('m', ''), { }));

    // guided step(s)
    const stepRes = [];
    it.steps.forEach(st => {
      const r = row();
      const lab = cell('lab', `<span>Guided step</span> <span>${st.label} =</span>`, 'A', { tag: 'guided step', text: texSrc(st.label) + ' = ?  (' + st.unit + ')' });
      lab.dataset.ref = `A${n}:B${n}`;
      const inp = cell('inp', `<input inputmode="decimal" autocomplete="off" aria-label="Guided step value">`, 'C');
      inp.dataset.ref = `C${n}:D${n}`;
      const res = cell('res', '', 'F');
      r.append(lab, inp, cell('unit', st.unit, 'E', { tag: 'unit', text: st.unit }), res);
      stepRes.push({ st, input: inp.querySelector('input'), res });
      wireMirror(inp);
    });

    const ra = row();
    const aLab = cell('lab', 'Answer', 'A', { tag: 'answer', text: `${it.marks} marks, ${it.sf} s.f.` });
    aLab.dataset.ref = `A${n}:B${n}`;
    const aInp = cell('inp', `<input inputmode="decimal" autocomplete="off" aria-label="Answer in ${plain(it.unit)}">`, 'C');
    aInp.dataset.ref = `C${n}:D${n}`;
    const go = cell('go', '<button type="button">Check</button>', 'F');
    ra.append(aLab, aInp, cell('unit', it.unit, 'E', { tag: 'unit', html: it.unit }), go);
    wireMirror(aInp);
    const input = aInp.querySelector('input');

    const rr = row();
    const result = cell('m res', '', '');
    result.dataset.ref = `A${n}:F${n}`;
    rr.append(result);

    const rl = row();
    const links = cell('m links', '<button class="lnk" data-hint>Hint</button><button class="lnk" data-worked>Worked solution</button>', '');
    rl.append(links);
    const rh = row(); rh.hidden = true;
    const hintC = glue(cell('m reveal', `<span class="tag">Hint</span>${it.hint}`, '', { tag: 'hint (TeX)', text: texSrc(it.hint) }));
    rh.append(hintC);
    const rw = row(); rw.hidden = true;
    const workedC = glue(cell('m reveal', `<span class="tag">Worked solution</span>${it.worked}`, '', { tag: 'worked (TeX)', text: texSrc(it.worked) }));
    rw.append(workedC);
    links.querySelector('[data-hint]').addEventListener('click', () => { rh.hidden = !rh.hidden; if (!rh.hidden) select(hintC); });
    links.querySelector('[data-worked]').addEventListener('click', () => { rw.hidden = !rw.hidden; if (!rw.hidden) select(workedC); });
    for (let i = 0; i < 14; i++) row('blank').append(cell('m', ''));

    const dismissed = new Set();
    // The diagnosis is a cell comment: a corner triangle on the answer cell and a note box that hangs
    // from it into the row below (so it never covers Check or the answer).
    function comment(content) {
      aInp.classList.add('cm');
      const n = el('div', 'note inline');
      n.append(content);
      result.replaceChildren(n);
    }
    function check() {
      stepRes.forEach(({ st, input: si, res }) => {
        if (!si.value.trim()) { res.textContent = ''; return; }
        res.textContent = same(toNum(si.value), st.value, 4) ? 'right' : 'not this';
      });
      aInp.classList.remove('cm');
      result.replaceChildren();
      const v = toNum(input.value);
      FX.set(aInp, { text: '=' + input.value });
      select(aInp);
      if (!input.value.trim()) { result.textContent = 'Type a number into C' + ra.dataset.n + ' first.'; return; }
      if (!isFinite(v)) { result.textContent = 'That is not a number I can read.'; return; }
      if (same(v, it.answer, it.sf)) { result.innerHTML = `<b>Right:</b> ${it.answer} ${it.unit}.`; return; }
      const slip = it.slips.find(s => !dismissed.has(s.id) && same(v, s.number, it.sf));
      comment(noteFor(slip));
    }
    function noteFor(slip) {
      const f = document.createDocumentFragment();
      if (!slip) {
        f.append(el('div', 'k', 'No slip I know gives this number.'));
        f.append(el('p', 'err', 'Try the guided step, or open the hint.'));
        return f;
      }
      f.append(el('div', 'k', 'Your number fits a slip: ' + slip.label));
      f.append(glue(el('p', '', slip.fix)));
      f.append(el('p', 'err', 'error class: ' + slip.err));
      const p = el('p');
      const b = el('button', 'lnk', 'Not this one');
      b.type = 'button';
      b.addEventListener('click', () => {
        dismissed.add(slip.id);
        const g = document.createDocumentFragment();
        g.append(el('div', 'k', 'Noted: not this slip.'));
        g.append(el('p', 'err', 'No other slip I know gives this number.'));
        comment(g);
      });
      p.append(b);
      f.append(p);
      return f;
    }
    go.querySelector('button').addEventListener('click', check);
    sheet.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') { ev.preventDefault(); check(); } });
    input.addEventListener('input', () => { aInp.classList.remove('cm'); result.replaceChildren(); });

    // the prompt starts as the selected range, its TeX in the formula bar
    requestAnimationFrame(() => { showFx('A2:F2', FX.get(pc)); });
    return sheet;
  }
  function wireMirror(c) {
    const i = c.querySelector('input');
    i.addEventListener('focus', () => { select(c); showFx(c.dataset.ref, { text: i.value ? '=' + i.value : '' }); });
    i.addEventListener('input', () => { FX.set(c, { text: '=' + i.value }); showFx(c.dataset.ref, FX.get(c)); });
  }

  /* ---------------- toolbar, status bar, tabs ---------------- */
  function renderTools() {
    tools.replaceChildren();
    const grp = (label, opts, cur, on) => {
      const g = el('div', 'grp');
      g.append(el('span', 'lab', label));
      opts.forEach(([k, t]) => {
        const b = el('button', 'opt', t);
        b.type = 'button';
        b.setAttribute('aria-pressed', String(k === cur));
        b.addEventListener('click', () => { if (k !== cur) on(k); });
        g.append(b);
      });
      tools.append(g);
    };
    if (S.sheet === 'cm2031') {
      grp('Sort by', [['name', 'name A–Z'], ['reagent', 'reagent A–Z'], ['flow', 'electron flow']], S.sort.cm2031, k => resort('cm2031', k));
      const lab = el('label', 'chk');
      lab.innerHTML = `<input type="checkbox" ${S.cardsort ? 'checked' : ''}> card sort: file each row yourself`;
      lab.querySelector('input').addEventListener('change', ev => setCardsort(ev.target.checked));
      const g = el('div', 'grp'); g.append(lab); tools.append(g);
    } else if (S.sheet === 'cm2041') {
      grp('Sort by', [['kind', 'kind'], ['marks', 'marks'], ['area', 'area']], S.sort.cm2041, k => resort('cm2041', k));
    } else {
      grp('Item', items.map(it => [it.id, it.id]), S.item, k => { S.item = k; location.hash = 'practice/' + k; });
    }
    tools.append(el('span', 'spacer'));
    tools.append(el('span', 'sample', 'Day columns and dark cells: sample data'));
  }
  function renderStatus() {
    const parts = [];
    if (S.sheet === 'cm2031') {
      parts.push(`Rows: <b>${entries.length}</b> entries`);
      parts.push(`≠ course: <b>${entries.filter(e => e.differs).length}</b>`);
      parts.push(`Order: <b>${{ flow: 'electron flow (expert)', name: 'name (surface)', reagent: 'reagent (surface)' }[S.sort.cm2031]}</b>`);
      if (S.cardsort) {
        const filed = entries.filter(e => S.picks[e.id]);
        parts.push(`Card sort: filed <b>${filed.length}</b> of ${entries.length}, agreeing with the map <b>${filed.filter(e => S.picks[e.id] === catOf(e).id).length}</b>`);
      }
    } else if (S.sheet === 'cm2041') {
      parts.push(`Rows: <b>${chunks41.length}</b> chunks`);
      parts.push(`Sum of marks: <b>${chunks41.reduce((s, c) => s + c.marks, 0)}</b>`);
      parts.push(`Order: <b>${S.sort.cm2041}</b>`);
    } else {
      const it = items.find(x => x.id === S.item) || items[0];
      parts.push(`Item <b>${it.id}</b>`);
      parts.push(`Slips this item knows: <b>${it.slips.length}</b>`);
    }
    parts.push('<span>Sample progress is made up</span>');
    statusEl.innerHTML = parts.map(p => `<span>${p}</span>`).join('');
  }
  function renderTabs() {
    tabsEl.replaceChildren();
    [['cm2041', 'CM2041'], ['cm2031', 'CM2031'], ['practice', 'Practice']].forEach(([k, t]) => {
      const b = el('button', '', t);
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(S.sheet === k));
      b.addEventListener('click', () => { location.hash = k === 'practice' ? 'practice/' + S.item : k; });
      tabsEl.append(b);
    });
  }

  function resort(sheet, mode) {
    closeNote(); hidePop();
    S.sort[sheet] = mode;
    store.set('sort', S.sort);
    const body = sheet === 'cm2031' ? body31 : body41;
    flip(body, () => body.replaceChildren(...(sheet === 'cm2031' ? order31() : order41())));
    renderTools();
    renderStatus();
  }
  function setCardsort(on) {
    S.cardsort = on;
    entries.forEach(e => fillPat(ents31[e.id].querySelector('.c.pat'), e));
    if (on && S.sort.cm2031 === 'flow') resort('cm2031', 'name');
    else { renderTools(); renderStatus(); }
    select(null);
  }

  /* ---------------- routing ---------------- */
  function show() {
    const [sheet, arg] = (location.hash.slice(1) || S.sheet).split('/');
    S.sheet = ['cm2031', 'cm2041', 'practice'].includes(sheet) ? sheet : 'cm2031';
    store.set('sheet', S.sheet);
    if (S.sheet === 'practice' && arg && items.some(i => i.id === arg)) S.item = arg;
    S.open = S.sheet !== 'practice' && arg ? arg : null;
    selected = null; noteEl = null; hidePop();
    scroller.replaceChildren();
    scroller.scrollTo(0, 0);
    const sheetEl = S.sheet === 'cm2031' ? buildCM2031() : S.sheet === 'cm2041' ? buildCM2041() : buildPractice();
    scroller.append(sheetEl);
    renderTools(); renderStatus(); renderTabs();
    const t = sheetEl.querySelector('.titles .c.wide');
    if (t) showFx('A1', { tag: 'title', text: t.textContent });
    if (S.open) {
      const ents = S.sheet === 'cm2031' ? ents31 : ents41;
      if (ents[S.open]) requestAnimationFrame(() => {
        const nameCell = ents[S.open].querySelector('.c.frz');
        select(nameCell);
        const sr = scroller.getBoundingClientRect(), wr = ents[S.open].getBoundingClientRect();
        scroller.scrollTop += wr.top - sr.top - 20 - 26 - 4;
      });
    }
  }
  scroller.addEventListener('click', ev => {
    const a = ev.target.closest('a[data-item]');
    if (a) { S.item = a.dataset.item; }
  }, true);
  addEventListener('hashchange', show);
  show();
})();
