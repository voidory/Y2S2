/* Table: the course as a periodic table of reactions.
   Rows = where the electron pair comes from (source). Columns = what takes it (sink). A family sits at its
   coordinates; a category is a band of rows or columns. Type weight = mastery (Index's rule), type size = audited marks.
   Positions come from layout.js (frozen) and tags.js (Claude's provisional filing).
   Everything shown comes from window.DATA; progress is DATA.sample (made up) plus answers given on this page. */
(function () {
  'use strict';
  const D = window.DATA, TG = window.TAGS, LY = window.LAYOUT;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => RM.matches;
  const phone = () => innerWidth <= 760;
  const EASE = 'cubic-bezier(.2,.7,.1,1)', EASE_IO = 'cubic-bezier(.65,0,.35,1)';
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const strip = (h) => { const d = document.createElement('div'); d.innerHTML = h; $$('.katex-mathml', d).forEach((x) => x.remove()); return d.textContent.replace(/\s+/g, ' ').trim(); };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('table3.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('table3.' + k, JSON.stringify(v)); } catch (e) { /* private mode: fine */ } },
  };
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  const rng = (seed) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const say = (t) => { const l = $('#live'); l.textContent = ''; requestAnimationFrame(() => { l.textContent = t; }); };

  const SVG = {
    arrow: '<svg class="ar" viewBox="0 0 26 12" aria-hidden="true"><path d="M1 6H24M18.5 1.2 24 6 18.5 10.8"/></svg>',
    eq: '<svg class="ar eq" viewBox="0 0 26 12" aria-hidden="true"><path d="M1 4.3H24L19.5 1M25 7.7H2L6.5 11"/></svg>',
    tri: '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 .8 9.4 5 1.5 9.2Z"/></svg>',
    yes: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8.6 6.2 12.6 14 3.4"/></svg>',
    no: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3 13 13M13 3 3 13"/></svg>',
    chev: '<svg class="chev" viewBox="0 0 14 14" aria-hidden="true"><path d="M5 2.5 9.5 7 5 11.5"/></svg>',
    back: '<svg viewBox="0 0 16 12" width="16" height="12" aria-hidden="true"><path d="M15 6H2M6.5 1.5 2 6l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
    slip: '<svg viewBox="0 0 12 11" width="11" height="10" aria-hidden="true" style="vertical-align:-1px"><path d="M6 1 11 10H1Z" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
    // schematic electron-flow curl (generic, not a mechanism)
    by: '<svg class="by" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 2 8 8M8 2 2 8"/></svg>',
    curl: '<svg class="curl" viewBox="0 0 100 40" aria-hidden="true"><path class="cv" d="M4 34C18 0 66 -4 86 24"/><path class="hd" d="M95 37 78 28.5 91.5 17Z"/></svg>',
  };
  const ts = (s) => esc(s)
    .replace(/\s*→\s*/g, ' <span class="arw">' + SVG.arrow + '<span class="vh">→</span></span> ')
    .replace(/\s*⇌\s*/g, ' <span class="arw">' + SVG.eq + '<span class="vh">⇌</span></span> ')
    .trim();

  /* ------------------------------------------------------------------ model */
  const LET = 'ABCDE';
  const entryById = Object.fromEntries(D.cm2031.entries.map((e) => [e.id, e]));
  const itemById = Object.fromEntries(D.cm2041.items.map((i) => [i.id, i]));
  const M = {};
  (function build31() {
    const a = D.cm2031, cm = Object.fromEntries(a.chunks.map((c) => [c.id, c.marks]));
    M.cm2031 = {
      code: 'CM2031', unitWord: 'family', unitsWord: 'families', atomWord: 'reaction',
      groups: a.categories.map((c, gi) => {
        const fams = a.families.filter((f) => f.cat === c.id);
        const ch = new Set(); fams.forEach((f) => f.chunks.forEach((x) => ch.add(x)));
        return {
          id: c.id, letter: LET[gi], name: c.name, arrow: c.arrow, blurb: c.blurb,
          marks: [...ch].reduce((s, x) => s + (cm[x] || 0), 0),
          units: fams.map((f, i) => ({ id: f.id, g: c.id, code: LET[gi] + (i + 1), name: f.name, arrow: f.arrow, marks: f.marks, note: f.note, chunks: f.chunks, atoms: f.entries.slice(), q: f.entries.length * 2, entries: f.entries, sample: f.sample })),
        };
      }),
    };
  })();
  (function build41() {
    const b = D.cm2041;
    M.cm2041 = {
      code: 'CM2041', unitWord: 'chunk', unitsWord: 'chunks', atomWord: 'item',
      groups: b.areas.map((ar) => {
        const ch = b.chunks.filter((c) => c.area === ar.id);
        return {
          id: ar.id, letter: ar.id, name: ar.name, arrow: null, blurb: null, marks: ch.reduce((s, c) => s + c.marks, 0),
          units: ch.map((c) => ({ id: c.id, g: ar.id, code: c.id, name: c.name, arrow: c.kind, kind: c.kind, marks: c.marks, note: c.blurb, atoms: c.items.slice(), q: c.items.length, items: c.items, sample: c.sample })),
        };
      }),
    };
  })();
  const MODS = ['cm2031', 'cm2041'];
  for (const mod of MODS) {
    const mm = M[mod];
    mm.max = Math.max(...mm.groups.map((g) => g.marks));
    mm.byId = {}; mm.order = []; mm.atomU = {};
    mm.groups.forEach((g) => g.units.forEach((u) => { mm.byId[u.id] = u; mm.order.push(u.id); u.atoms.forEach((a) => { mm.atomU[a] = u.id; }); }));
    mm.gById = Object.fromEntries(mm.groups.map((g) => [g.id, g]));
    mm.rows = TG[mod].rows; mm.cols = TG[mod].cols;
    mm.rowById = Object.fromEntries(mm.rows.map((r) => [r.id, r]));
    mm.colById = Object.fromEntries(mm.cols.map((c) => [c.id, c]));
  }
  // Pieces: one family in one cell (or one span of cells), holding the reactions filed there.
  (function pieces() {
    const t = TG.cm2031, mm = M.cm2031; mm.pieces = [];
    for (const id of mm.order) {
      const u = mm.byId[id];
      if (u.atoms.length) {
        const by = {};
        u.atoms.forEach((a) => { const c = t.entry[a]; if (!c) return; const cols = [].concat(c[1]); const k = c[0] + ':' + cols.join('+'); (by[k] = by[k] || { u: id, row: c[0], cols, atoms: [] }).atoms.push(a); });
        Object.entries(by).forEach(([k, p]) => mm.pieces.push({ id: id + '@' + k, key: k, ...p }));
      } else if (t.place[id]) {
        const [row, c] = t.place[id], cols = [].concat(c);
        mm.pieces.push({ id: id + '@' + row + ':' + cols.join('+'), key: row + ':' + cols.join('+'), u: id, row, cols, atoms: [] });
      }
    }
    const m4 = M.cm2041; m4.pieces = m4.order.map((id) => { const u = m4.byId[id]; return { id: id + '@', key: u.g + ':' + u.kind, u: id, row: u.g, cols: [u.kind], atoms: u.atoms }; });
  })();
  const U = (mod, id) => M[mod].byId[id];
  const ORD = [
    { id: 'inter', label: 'interleaved', note: 'families take turns' },
    { id: 'group', label: 'by group', note: 'in table order' },
    { id: 'weak', label: 'weakest first', note: 'lowest mastery first' },
    { id: 'due', label: 'due', note: 'longest unpractised first' },
    { id: 'shuffle', label: 'shuffled', note: 'seeded random' },
  ];
  const CAPS = [5, 10, 20, 'all'];
  const KIND = { predict: 'product', pattern: 'pattern', num: 'number' };
  const sizeClass = (marks) => (marks >= 100 ? 5 : marks >= 30 ? 4 : marks >= 10 ? 3 : 2);
  const atomName = (mod, a) => (mod === 'cm2031' ? strip(entryById[a].name) : strip(itemById[a].prompt).slice(0, 60) + '…');

  /* ------------------------------------------------------------------ progress (in-memory copy of the sample) */
  const P = {};
  function fakeHist(id, m, n) {
    const k = Math.min(n, 10), r = Math.round(m * k), h = Array.from({ length: k }, (_, i) => (i < r ? 1 : 0)), R = rng(hash(id));
    for (let i = h.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [h[i], h[j]] = [h[j], h[i]]; }
    return h;
  }
  for (const mod of MODS) for (const id of M[mod].order) {
    const s = U(mod, id).sample;
    P[mod + ':' + id] = s ? { m: s.m, n: s.n, days: s.daysAgo, hist: fakeHist(id, s.m, s.n), slip: s.openSlip || null, seen: true }
      : { m: 0, n: 0, days: null, hist: [], slip: null, seen: false };
  }
  const pr = (mod, id) => P[mod + ':' + id];
  const wMean = (mod, ids) => { let a = 0, w = 0; ids.forEach((id) => { const u = U(mod, id); a += pr(mod, id).m * u.marks; w += u.marks; }); return w ? a / w : 0; };
  const groupM = (mod, g) => wMean(mod, g.units.map((u) => u.id));
  const unitsIn = (mod, f) => [...new Set(M[mod].pieces.filter(f).map((p) => p.u))];
  const rowM = (mod, r) => wMean(mod, unitsIn(mod, (p) => p.row === r));
  const colM = (mod, c) => wMean(mod, unitsIn(mod, (p) => p.cols.includes(c)));

  /* ------------------------------------------------------------------ state */
  const S = {
    mod: MODS.includes(store.get('mod')) ? store.get('mod') : 'cm2031',
    sel: { cm2031: new Set(store.get('sel.cm2031', [])), cm2041: new Set(store.get('sel.cm2041', [])) },
    order: ORD.some((o) => o.id === store.get('order')) ? store.get('order') : 'inter',
    cap: CAPS.includes(store.get('cap')) ? store.get('cap') : 10,
    navBy: Object.assign({ cm2031: 'cat', cm2041: 'cat' }, store.get('navBy', {})),
    oexp: {},
    view: 'index', session: null, runs: 0, results: null,
  };
  for (const mod of MODS) for (const a of [...S.sel[mod]]) if (!M[mod].atomU[a]) S.sel[mod].delete(a);
  const saveSel = () => MODS.forEach((m) => store.set('sel.' + m, [...S.sel[m]]));
  const selOf = (mod, atoms) => { const s = S.sel[mod]; let k = 0; atoms.forEach((a) => s.has(a) && k++); return !atoms.length ? 'empty' : k === 0 ? 'off' : k === atoms.length ? 'on' : 'part'; };

  /* ------------------------------------------------------------------ session planning */
  const qkey = (q) => q.k + ':' + (q.e ? q.e.id : q.it.id);
  function qsFor(mod, uid, onlySel = true) {
    const u = U(mod, uid), on = (a) => !onlySel || S.sel[mod].has(a);
    if (mod === 'cm2031') {
      const E = u.entries.filter(on).map((id) => entryById[id]);
      return [...E.map((e) => ({ k: 'predict', u: uid, e })), ...E.map((e) => ({ k: 'pattern', u: uid, e }))];
    }
    return u.items.filter(on).map((id) => ({ k: 'num', u: uid, it: itemById[id] }));
  }
  function plan(mod = S.mod, order = S.order, cap = S.cap) {
    const units = M[mod].order.filter((id) => U(mod, id).atoms.some((a) => S.sel[mod].has(a)));
    const queues = units.map((id) => ({ id, p: pr(mod, id), qs: qsFor(mod, id) }));
    let out;
    if (order === 'group') out = queues.flatMap((x) => x.qs);
    else if (order === 'weak') out = [...queues].sort((a, b) => (a.p.seen ? a.p.m : 0.5) - (b.p.seen ? b.p.m : 0.5)).flatMap((x) => x.qs);
    else if (order === 'due') out = [...queues].sort((a, b) => (b.p.seen ? b.p.days : Infinity) - (a.p.seen ? a.p.days : Infinity)).flatMap((x) => x.qs);
    else if (order === 'shuffle') {
      out = queues.flatMap((x) => x.qs); const R = rng(hash('seed' + S.runs + units.join()));
      for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
      for (let i = 0; i < out.length; i++) { // keep each predict before its own pattern question
        if (out[i].k !== 'pattern') continue;
        const j = out.findIndex((q, x) => x > i && q.k === 'predict' && q.e === out[i].e);
        if (j > i) [out[i], out[j]] = [out[j], out[i]];
      }
    } else { // interleaved: round-robin across families, so neighbours differ
      out = []; const qq = queues.map((x) => [...x.qs]);
      while (qq.some((x) => x.length)) qq.forEach((x) => { if (x.length) out.push(x.shift()); });
    }
    return { units, all: out, qs: cap === 'all' ? out : out.slice(0, cap) };
  }

  /* ------------------------------------------------------------------ small renderers */
  function ticks(p, fresh = 0) {
    if (!p.hist.length) return '<span class="ticks none" aria-hidden="true"></span>';
    return `<span class="ticks" aria-hidden="true">${p.hist.map((h, i) => `<i class="${h ? '' : 'x'}${i >= p.hist.length - fresh ? ' new' : ''}"></i>`).join('')}</span>`;
  }
  const pct = (m) => Math.round(m * 100) + '%';
  function unitLabel(mod, u) {
    const p = pr(mod, u.id);
    if (!u.q) return `${u.name}: no questions yet, ${u.marks} marks in the audit`;
    return `${u.name}: ${u.q} question${u.q === 1 ? '' : 's'}, ${u.marks} marks, ${p.seen ? 'mastery ' + pct(p.m) + ', ' + p.n + ' attempts' : 'not practised yet'}`;
  }
  function slipLabel(mod, u) {
    const p = pr(mod, u.id);
    if (mod !== 'cm2041' || !p.slip) return '';
    for (const id of u.items) { const s = itemById[id].slips.find((x) => x.id === p.slip); if (s) return `<span class="slip">${SVG.slip} open slip: ${s.label}</span>`; }
    return '';
  }
  // Where a family sits, in words: "enol, enolate → C–LG, E⁺"
  function coordText(mod, uid) {
    const mm = M[mod], ps = mm.pieces.filter((p) => p.u === uid);
    if (!ps.length) return mod === 'cm2031' ? 'no single source and sink' : '';
    const rows = [...new Set(ps.map((p) => p.row))], cols = [...new Set(ps.flatMap((p) => p.cols))];
    const rn = rows.map((r) => (r === '*' ? 'any C=O' : mm.rowById[r].name)), cn = cols.map((c) => mm.colById[c].name);
    return mod === 'cm2031' ? `${rn.join('; ')} → ${cn.join(', ')}` : `${rn.join('; ')} × ${cn.join(', ')}`;
  }

  /* ------------------------------------------------------------------ the table */
  // grid lines: 1 gutter (row-category brackets), 2 row heads, 3.. sink columns.
  // grid rows: 1 brackets, 2 column heads, 3 property lane, 4.. lanes.
  let G = null; // geometry of the rendered table
  function geom(mod) {
    const ly = LY[mod], nar = phone() ? 1 : 0, mm = M[mod];
    const laneStart = {}; let n = 0;
    mm.rows.forEach((r) => { laneStart[r.id] = n; n += ly.rows[r.id][nar].length; });
    const colLine = Object.fromEntries(mm.cols.map((c, i) => [c.id, 3 + i]));
    const HEAD = 3;
    const rowLine = (r, l) => (r === '*' ? 3 : HEAD + 1 + laneStart[r] + l);
    return { ly, nar, laneStart, colLine, rowLine, lanes: n };
  }
  function segHTML(mod, seg, g) {
    const u = U(mod, seg.u), p = pr(mod, u.id), empty = !u.atoms.length;
    const [r0, l0, r1, l1, c0, c1] = seg.a, multi = !!seg.marks;
    const rs = g.rowLine(r0, l0), re = g.rowLine(r1, l1) + 1, cs = g.colLine[c0], ce = g.colLine[c1] + 1;
    const ps = M[mod].pieces.filter((x) => x.u === u.id);
    const mk = (atoms) => atoms.length ? `<span class="mk" aria-hidden="true">${atoms.map((a) => `<i data-a="${a}" title="${esc(atomName(mod, a))}"></i>`).join('')}</span>` : '';
    let inline = '', placed = '';
    if (!multi) inline = mk(u.atoms);
    else seg.marks.forEach(([dl, dc, key, how]) => {
      const pc = ps.find((x) => x.key === key); if (!pc) return;
      if (how === 'inline') inline = mk(pc.atoms);
      else placed += `<span class="mkp" style="grid-row:${dl + 1};grid-column:${dc + 1}">${mk(pc.atoms)}</span>`;
    });
    const cls = ['seg', 's' + sizeClass(u.marks), empty ? 'empty' : '', multi ? 'multi' : '', re - rs > 1 ? 'tall' : '', r0 !== r1 ? 'vspan' : '', ce - cs > 1 ? 'hspan' : '', r0 === '*' ? 'prop' : ''].filter(Boolean).join(' ');
    return `<button type="button" class="${cls}" data-act="unit" data-u="${u.id}" style="grid-row:${rs}/${re};grid-column:${cs}/${ce};--m:${p.m}"
      aria-pressed="false"${empty ? ' aria-disabled="true"' : ''} aria-label="${esc(unitLabel(mod, u) + '. ' + coordText(mod, u.id))}">
      ${ce - cs > 1 ? '<i class="sp sph" aria-hidden="true"></i>' : ''}${r0 !== r1 ? '<i class="sp spv" aria-hidden="true"></i>' : ''}<span class="nm"><span class="full">${ts(u.name)}</span><span class="cd">${u.code}</span>${inline}<span class="delta"></span></span>${placed}</button>`;
  }
  function headsHTML(mod, g) {
    const mm = M[mod], ly = g.ly, nar = g.nar;
    let h = '';
    mm.cols.forEach((c) => {
      h += `<button type="button" class="chd" data-act="col" data-c="${c.id}" style="grid-row:2;grid-column:${g.colLine[c.id]};--m:${colM(mod, c.id).toFixed(3)}" aria-label="Column ${esc(c.name)}: ${esc(c.sub)}. Select everything in this column.">
        <span class="hn">${esc(nar ? c.short : c.name)}</span></button>`;
    });
    mm.rows.forEach((r) => {
      const n = ly.rows[r.id][nar].length, top = g.rowLine(r.id, 0);
      h += `<button type="button" class="rh" data-act="row" data-r="${r.id}" style="grid-column:2;grid-row:${top}/${top + n};--m:${rowM(mod, r.id).toFixed(3)}" aria-label="Row ${esc(r.name)}${r.sub ? ': ' + esc(r.sub) : ''}. Select everything in this row.">
        <span class="hn">${esc(nar ? r.short : r.name)}</span></button>`;
    });
    // grid rules: heavier where the blocks change (σ sinks | E⁺ | π sinks; n, σ sources | π sources)
    const majorCols = mod === 'cm2031' ? ['H', 'E', 'CO'] : [mm.cols[0].id];
    mm.cols.forEach((c, i) => { h += `<i class="gl gv${majorCols.includes(c.id) ? ' major' : ''}" style="grid-column:${g.colLine[c.id]};grid-row:2/-1" data-i="${i}"></i>`; });
    h += `<i class="gl gv end" style="grid-column:${g.colLine[mm.cols[mm.cols.length - 1].id]};grid-row:2/-1"></i>`;
    const majorRows = mod === 'cm2031' ? ['n', 'pi'] : [mm.rows[0].id];
    mm.rows.forEach((r, i) => { h += `<i class="gl gh${majorRows.includes(r.id) ? ' major' : ''}" style="grid-row:${g.rowLine(r.id, 0)};grid-column:2/-1" data-i="${i}"></i>`; });
    h += `<i class="gl gh major end" style="grid-row:-2;grid-column:2/-1"></i>`;
    return h;
  }
  function bracketsHTML(mod, g) {
    if (mod !== 'cm2031') return '';
    const t = TG.cm2031, mm = M.cm2031;
    return mm.groups.map((gr) => {
      const rg = t.regions[gr.id]; if (!rg || rg.detached) return '';
      const st = `--wd:${(gr.marks / mm.max).toFixed(3)};--m:${groupM(mod, gr).toFixed(3)}`;
      const lab = `<span class="bl">${gr.letter}</span><span class="bn">${ts(gr.name)}</span>`;
      if (rg.cols) return `<button type="button" class="brk bc" data-act="cat" data-g="${gr.id}" style="grid-row:1;grid-column:${g.colLine[rg.cols[0]]}/${g.colLine[rg.cols[rg.cols.length - 1]] + 1};${st}" aria-label="${esc(gr.name)}: ${gr.marks} marks. Select the whole category.">${lab}<span class="ln" aria-hidden="true"></span></button>`;
      const a = g.rowLine(rg.rows[0], 0), b = g.rowLine(rg.rows[rg.rows.length - 1], g.ly.rows[rg.rows[rg.rows.length - 1]][g.nar].length - 1) + 1;
      return `<button type="button" class="brk br" data-act="cat" data-g="${gr.id}" style="grid-column:1;grid-row:${a}/${b};${st}" aria-label="${esc(gr.name)}: ${gr.marks} marks. Select the whole category.">${lab}<span class="ln" aria-hidden="true"></span></button>`;
    }).join('');
  }
  function detachedHTML(mod) {
    if (mod !== 'cm2031') return '';
    const t = TG.cm2031, mm = M.cm2031, gr = mm.gById.out;
    const st = `--wd:${(gr.marks / mm.max).toFixed(3)};--m:${groupM(mod, gr).toFixed(3)}`;
    let col = 1, heads = '', fams = '';
    t.detached.forEach((d) => {
      const dn = phone() && d.name === 'radical' ? 'rad.' : d.name; // one narrow column on phone
      heads += `<span class="dh" style="grid-row:1;grid-column:${col}/${col + d.fams.length}" title="${esc(d.name)}">${esc(dn)}<span class="ln" aria-hidden="true"></span></span>`;
      d.fams.forEach((id) => {
        const u = U(mod, id), p = pr(mod, id), empty = !u.atoms.length;
        fams += `<button type="button" class="seg det-f s${sizeClass(u.marks)}${empty ? ' empty' : ''}" data-act="unit" data-u="${id}" style="grid-row:2;grid-column:${col};--m:${p.m}" aria-pressed="false"${empty ? ' aria-disabled="true"' : ''} aria-label="${esc(unitLabel(mod, u) + '. ' + u.arrow + (t.detNote[id] ? ', ' + t.detNote[id] : ''))}">
          <span class="nm"><span class="full">${ts(u.name)}</span><span class="cd">${u.code}</span>${u.atoms.length ? `<span class="mk" aria-hidden="true">${u.atoms.map((a) => `<i data-a="${a}" title="${esc(atomName(mod, a))}"></i>`).join('')}</span>` : ''}<span class="delta"></span></span></button>`;
        col++;
      });
    });
    return `<section class="det" aria-label="Outside the four"><button type="button" class="brk bd" data-act="cat" data-g="out" style="${st}" aria-label="Outside the four: ${gr.marks} marks. Select the whole category.">
      <span class="bl">E</span><span class="bn">${ts(gr.name)}</span></button>
      <div class="dgrid" style="grid-template-columns:repeat(${col - 1},minmax(0,1fr))">${heads}${fams}</div></section>`;
  }
  const LEGEND = (mod) => `<span class="cx2 lg"><span><b class="kw">Weight</b> mastery · <b class="ks">Size</b> marks</span>${mod === 'cm2031' ? '<span><i class="km"></i> a reaction with questions</span>' : '<span><i class="km"></i> an item with questions</span>'}<span class="q">Grey: no questions yet</span></span>`;
  const CORNER = {
    cm2031: () => `<span class="cx1"><span class="src">source</span>${SVG.curl}<span class="snk">sink</span></span>${LEGEND('cm2031')}`,
    cm2041: () => `<span class="cx1"><span class="src">area</span>${SVG.by}<span class="snk">question type</span></span><span class="cx2 q">Physical chemistry has no source or sink, so the columns are question types.</span>${LEGEND('cm2041')}`,
  };
  function renderMap(entrance) {
    const mod = S.mod, mm = M[mod]; G = geom(mod); const g = G, ly = g.ly;
    const colsT = mm.cols.map((c) => `minmax(0,${ly.cols[c.id][g.nar]}fr)`).join(' ');
    const lanes = mm.rows.flatMap((r) => ly.rows[r.id][g.nar].map((h) => h + 'px')).join(' ');
    const head = phone() ? (mod === 'cm2031' ? '22px 30px 18px' : '0 34px 0') : (mod === 'cm2031' ? '32px 40px 22px' : '0 124px 0');
    const gut = mod === 'cm2031' ? (phone() ? '14px' : '36px') : '0', rh = phone() ? '42px' : (mod === 'cm2031' ? '160px' : '200px');
    const map = $('#map');
    map.innerHTML = `<div class="tabwrap" id="tabwrap">
      <div class="tab" id="tab" style="grid-template-columns:${gut} ${rh} ${colsT};grid-template-rows:${head} ${lanes} 0">
        <div class="corner" aria-hidden="true" id="corner">${CORNER[mod]()}</div>
        ${bracketsHTML(mod, g)}${headsHTML(mod, g)}${ly.segs.map((s) => segHTML(mod, s, g)).join('')}
      </div>
      <div class="xh" aria-hidden="true"></div><div class="xv" aria-hidden="true"></div><div class="range" aria-hidden="true"><span class="cap"></span></div>
    </div>${detachedHTML(mod)}
    <p class="rd" id="rd" aria-hidden="true"></p>
    <p class="key"><span><b class="kw">Weight</b> = mastery</span><span><b class="ks">Size</b> = audited marks</span><span><i class="km"></i> = one reaction with questions</span><span class="kg">Grey, narrow = no questions yet</span></p>`;
    map.dataset.mod = mod;
    $$('.mod').forEach((b) => b.setAttribute('aria-selected', b.dataset.mod === mod));
    readout(null);
    syncSel({ instant: true });
    if (!$('#outline').hidden) renderOutline();
    updateTicket(); updateQueue(true);
    if (entrance && !reduced()) buildIn();
  }
  // Entrance: the axes are ruled first, the heads are set, then every family drops into its cell in reading order.
  function buildIn() {
    const wrap = $('#tabwrap'); const W = wrap.getBoundingClientRect();
    $$('.gv').forEach((l, i) => l.animate([{ transform: 'scaleY(0)' }, { transform: 'none' }], { duration: 620, delay: 40 * i, easing: EASE_IO, fill: 'backwards' }));
    $$('.gh').forEach((l, i) => l.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 680, delay: 120 + 50 * i, easing: EASE_IO, fill: 'backwards' }));
    $$('.chd, .rh').forEach((h, i) => h.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 260 + 30 * i, easing: EASE, fill: 'backwards' }));
    $$('.brk:not(.bd)').forEach((b, i) => { b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 500 + 80 * i, fill: 'backwards' }); const ln = $('.ln', b); ln && ln.animate([{ transform: b.classList.contains('br') ? 'scaleY(0)' : 'scaleX(0)' }, { transform: 'none' }], { duration: 520, delay: 500 + 80 * i, easing: EASE_IO, fill: 'backwards' }); });
    $$('.corner > *').forEach((c, i) => c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 400 + i * 120, fill: 'backwards' }));
    const segs = $$('#tab .seg').map((el) => ({ el, r: el.getBoundingClientRect() })).sort((a, b) => (a.r.top - b.r.top) || (a.r.left - b.r.left));
    segs.forEach(({ el, r }, i) => {
      const m = +el.style.getPropertyValue('--m');
      const d = 620 + ((r.top - W.top) * 0.9 + (r.left - W.left) * 0.35);
      el.animate([{ '--m': 0, opacity: 0, transform: 'translateY(-10px)' }, { '--m': m, opacity: 1, transform: 'none' }], { duration: 640, delay: d, easing: EASE, fill: 'backwards' });
    });
    const det = $('.det');
    if (det) {
      det.animate([{ opacity: 0, transform: 'translateY(28px)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: 1250, easing: EASE, fill: 'backwards' });
      $$('.det .seg', det).forEach((el, i) => { const m = +el.style.getPropertyValue('--m'); el.animate([{ '--m': 0 }, { '--m': m }], { duration: 700, delay: 1400 + i * 50, easing: EASE, fill: 'backwards' }); });
    }
    $$('.key').forEach((k) => k.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 1600, fill: 'backwards' }));
  }

  /* ------------------------------------------------------------------ table geometry, hover read-out */
  function bounds() {
    const w = $('#tabwrap').getBoundingClientRect();
    const rows = M[S.mod].rows.map((r) => { const b = $(`.rh[data-r="${r.id}"]`).getBoundingClientRect(); return { id: r.id, top: b.top - w.top, bottom: b.bottom - w.top }; });
    const cols = M[S.mod].cols.map((c) => { const b = $(`.chd[data-c="${c.id}"]`).getBoundingClientRect(); return { id: c.id, left: b.left - w.left, right: b.right - w.left }; });
    const rh = $('.rh').getBoundingClientRect(), ch = $('.chd').getBoundingClientRect();
    return { w, rows, cols, headL: rh.left - w.left, headR: rh.right - w.left, colTop: ch.top - w.top, colBot: ch.bottom - w.top, bodyTop: rows[0].top, bodyBot: rows[rows.length - 1].bottom, bodyL: cols[0].left, bodyR: cols[cols.length - 1].right };
  }
  // which cell is under (x, y): ri / ci, or -1 on the row heads / column heads
  function cellAt(B, x, y, clampIt) {
    const lx = x - B.w.left, ly = y - B.w.top;
    let ri = B.rows.findIndex((r) => ly >= r.top && ly < r.bottom), ci = B.cols.findIndex((c) => lx >= c.left && lx < c.right);
    if (clampIt) {
      if (ri < 0 && ly >= B.bodyTop - 2) ri = ly < B.bodyTop ? 0 : B.rows.length - 1;
      if (ci < 0 && lx >= B.headR) ci = lx < B.bodyL ? 0 : B.cols.length - 1;
    }
    if (ri >= 0 && ci < 0 && lx >= B.headL && lx < B.headR) return { ri, ci: -1, kind: 'row' };
    if (ci >= 0 && ri < 0 && ly >= B.colTop && ly < B.colBot) return { ri: -1, ci, kind: 'col' };
    if (ri >= 0 && ci >= 0) return { ri, ci, kind: 'body' };
    return null;
  }
  const piecesIn = (rows, cols) => M[S.mod].pieces.filter((p) => rows.includes(p.row) && p.cols.some((c) => cols.includes(c)));
  function readout(cell) {
    const mod = S.mod, mm = M[mod], corner = $('#corner'), rd = $('#rd');
    $$('.chd.x, .rh.x').forEach((h) => h.classList.remove('x'));
    const xh = $('.xh'), xv = $('.xv');
    if (!cell) {
      if (corner) corner.innerHTML = CORNER[mod]();
      if (rd) rd.innerHTML = '<span class="q">Touch a cell to read its coordinates.</span>';
      xh && xh.classList.remove('show'); xv && xv.classList.remove('show');
      return;
    }
    const B = cell.B, r = cell.ri >= 0 ? mm.rows[cell.ri] : null, c = cell.ci >= 0 ? mm.cols[cell.ci] : null;
    if (r) { $(`.rh[data-r="${r.id}"]`).classList.add('x'); const b = B.rows[cell.ri]; Object.assign(xh.style, { top: b.top + 'px', height: b.bottom - b.top + 'px', left: B.headL + 'px', width: B.bodyR - B.headL + 'px' }); xh.classList.add('show'); } else xh.classList.remove('show');
    if (c) { $(`.chd[data-c="${c.id}"]`).classList.add('x'); const b = B.cols[cell.ci]; Object.assign(xv.style, { left: b.left + 'px', width: b.right - b.left + 'px', top: B.colTop + 'px', height: B.bodyBot - B.colTop + 'px' }); xv.classList.add('show'); } else xv.classList.remove('show');
    const ps = piecesIn(r ? [r.id] : mm.rows.map((x) => x.id), c ? [c.id] : mm.cols.map((x) => x.id));
    const n = ps.reduce((s, p) => s + p.atoms.length, 0), aw = (k) => `${k} ${mm.atomWord}${k === 1 ? '' : 's'}`;
    const sep = mod === 'cm2031' ? SVG.curl : SVG.by;
    let head, what;
    if (r && c) {
      head = `<span class="src">${esc(r.name)}</span>${sep}<span class="snk">${esc(c.name)}</span>`;
      if (!ps.length) what = '<span class="q">Nothing in this course sits here.</span>';
      else {
        const full = ps.filter((p) => p.atoms.length), none = ps.filter((p) => !p.atoms.length);
        what = [...full.map((p) => `${esc(U(mod, p.u).name)} <span class="q">${aw(p.atoms.length)}</span>`),
          ...(none.length ? [`${none.map((p) => esc(U(mod, p.u).name)).join(', ')} <span class="q">no questions yet</span>`] : [])].join('<br>');
      }
    } else {
      const x = r || c, ref = r && r.ref ? ` · ${esc(r.ref.text)} ${U(mod, r.ref.fam).code} ${esc(U(mod, r.ref.fam).name)}` : '';
      head = `<span class="src">${esc(x.name)}</span>`;
      what = `${x.sub ? esc(x.sub) + ref + '<br>' : ''}<span class="q">${aw(n)} · tap to select the ${r ? 'row' : 'column'}</span>`;
    }
    if (corner) corner.innerHTML = `<span class="cx1">${head}</span><span class="cx2">${what}</span>`;
    if (rd) rd.innerHTML = `<b>${r ? esc(r.name) : ''}${r && c ? (mod === 'cm2031' ? ' → ' : ' × ') : ''}${c ? esc(c.name) : ''}</b>: ${what.replace(/<br>/g, '; ')}`;
  }
  // read-out for one element (keyboard focus, brackets, the detached row)
  function readoutEl(el) {
    const mod = S.mod, mm = M[mod], corner = $('#corner'), rd = $('#rd');
    if (!el) return readout(null);
    if (el.matches('.rh, .chd')) { const B = bounds(); return readout({ B, ri: el.dataset.r ? mm.rows.findIndex((x) => x.id === el.dataset.r) : -1, ci: el.dataset.c ? mm.cols.findIndex((x) => x.id === el.dataset.c) : -1 }); }
    readout(null);
    let head, what;
    if (el.matches('.brk')) {
      const g = mm.gById[el.dataset.g], n = g.units.reduce((s, u) => s + u.atoms.length, 0);
      head = `<span class="src">${g.letter} · ${ts(g.name)}</span>`;
      what = `${g.arrow ? ts(g.arrow) + ' · ' : ''}${g.marks} marks${g.id === 'out' ? '<br>No single source and sink, so no place in the table.' : ''}<br><span class="q">${n} ${mm.atomWord}s with questions · tap to select the category</span>`;
    } else if (el.matches('.seg')) {
      const u = U(mod, el.dataset.u), note = mod === 'cm2031' && TG.cm2031.detNote[u.id];
      head = `<span class="src">${u.code} · ${ts(u.name)}</span>`;
      what = `${ts(u.arrow)}${note ? ' · ' + esc(note) : ''}<br>${el.closest('.det') ? 'Outside the four: no coordinates' : ts(coordText(mod, u.id))}<br><span class="q">${u.atoms.length ? `${u.atoms.length} ${mm.atomWord}${u.atoms.length === 1 ? '' : 's'} · ${u.marks} marks` : `no questions yet · ${u.marks} marks`}</span>`;
    } else return;
    if (corner) corner.innerHTML = `<span class="cx1">${head}</span><span class="cx2">${what}</span>`;
    if (rd) rd.innerHTML = `<b>${head}</b>: ${what.replace(/<br>/g, '; ')}`;
  }

  /* ------------------------------------------------------------------ selection */
  function sweep(el, on, delay = 0, dir = 'h') {
    el.setAttribute('aria-pressed', on);
    if (el._sw) { el._sw.cancel(); el._sw = null; }
    if (reduced() || el.offsetParent === null) { el.classList.toggle('on', on); return; }
    const o = dir === 'v' ? (on ? 'top' : 'bottom') : (on ? 'left' : 'right'), f = dir === 'v' ? 'scaleY' : 'scaleX';
    if (!on) el.classList.remove('on');
    const kf = [{ transform: f + '(0)', transformOrigin: o }, { transform: f + '(1)', transformOrigin: o }];
    if (!on) kf.reverse();
    const a = el.animate(kf, { duration: 360, delay, easing: EASE_IO, pseudoElement: '::after', fill: 'both' });
    el._sw = a;
    a.onfinish = () => { if (on) el.classList.add('on'); a.cancel(); el._sw = null; };
  }
  // Bring every selectable element in line with S.sel. Elements that change state sweep, delayed by distance from `from`.
  function syncSel(o = {}) {
    const mod = S.mod, mm = M[mod];
    const dist = (el) => { if (!o.from) return 0; const r = el.getBoundingClientRect(); return Math.hypot(r.left + Math.min(r.width, 60) / 2 - o.from.x, r.top + r.height / 2 - o.from.y); };
    $$('#map .seg[data-u], #outline .of[data-u]').forEach((el) => {
      if (!mm.byId[el.dataset.u]) return; // a list left from the other module
      const atoms = el.dataset.atoms != null ? (el.dataset.atoms ? el.dataset.atoms.split(',') : []) : U(mod, el.dataset.u).atoms;
      const st = selOf(mod, atoms), prev = el.dataset.st || 'off';
      el.dataset.st = st;
      el.classList.toggle('part', st === 'part');
      const delay = o.instant ? 0 : clamp(dist(el) * 0.75, 0, 560);
      if ((st === 'on') !== (prev === 'on')) { if (o.instant) { el.classList.toggle('on', st === 'on'); el.setAttribute('aria-pressed', st === 'on'); } else sweep(el, st === 'on', delay, o.dir); }
      else el.setAttribute('aria-pressed', st === 'on' ? 'true' : st === 'part' ? 'mixed' : 'false');
      $$('.mk i', el).forEach((i) => { const on = S.sel[mod].has(i.dataset.a); if (on !== i.classList.contains('on')) { if (o.instant || reduced()) i.classList.toggle('on', on); else setTimeout(() => i.classList.toggle('on', on), delay + 120); } });
    });
    $$('.rh').forEach((h) => h.classList.toggle('has', mm.pieces.some((p) => p.row === h.dataset.r && p.atoms.some((a) => S.sel[mod].has(a)))));
    $$('.chd').forEach((h) => h.classList.toggle('has', mm.pieces.some((p) => p.cols.includes(h.dataset.c) && p.atoms.some((a) => S.sel[mod].has(a)))));
    $$('.brk').forEach((b) => { const g = mm.gById[b.dataset.g]; b.classList.toggle('has', g.units.some((u) => u.atoms.some((a) => S.sel[mod].has(a)))); });
  }
  function toggleAtoms(atoms, o = {}) {
    const set = S.sel[S.mod];
    if (!atoms.length) return null;
    const all = atoms.every((a) => set.has(a));
    atoms.forEach((a) => (all ? set.delete(a) : set.add(a)));
    syncSel(o); afterSel();
    return !all;
  }
  function refuse(el, msg) {
    if (el) { el.classList.remove('refuse'); void el.offsetWidth; el.classList.add('refuse'); }
    say(msg);
    const rd = $('#rd'); if (rd && phone()) rd.innerHTML = esc(msg);
  }
  const centre = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + 8, y: r.top + r.height / 2 }; };
  function toggleUnit(uid, el) {
    const u = U(S.mod, uid);
    if (!u.atoms.length) return refuse(el, `${u.name}: no questions yet, ${u.marks} marks in the audit. It cannot be added.`);
    const on = toggleAtoms(u.atoms, { from: el ? centre(el) : null });
    say(`${u.name} ${on ? 'added' : 'removed'}. ${ticketText()}`);
  }
  function toggleRow(rid, el) {
    const mm = M[S.mod], r = mm.rowById[rid], atoms = mm.pieces.filter((p) => p.row === rid).flatMap((p) => p.atoms);
    if (!atoms.length) return refuse(el, `${r.name}: nothing in this row has questions yet.`);
    const b = el.getBoundingClientRect(), on = toggleAtoms(atoms, { from: { x: b.right, y: b.top + b.height / 2 } });
    say(`${on ? 'Added' : 'Removed'} everything from ${r.name}. ${ticketText()}`);
  }
  function toggleCol(cid, el) {
    const mm = M[S.mod], c = mm.colById[cid], atoms = mm.pieces.filter((p) => p.cols.includes(cid)).flatMap((p) => p.atoms);
    if (!atoms.length) return refuse(el, `${c.name}: nothing in this column has questions yet.`);
    const b = el.getBoundingClientRect(), on = toggleAtoms(atoms, { from: { x: b.left + b.width / 2, y: b.bottom }, dir: 'v' });
    say(`${on ? 'Added' : 'Removed'} everything into ${c.name}. ${ticketText()}`);
  }
  function toggleCat(gid, el) {
    const g = M[S.mod].gById[gid], atoms = g.units.flatMap((u) => u.atoms);
    if (!atoms.length) return refuse(el, `${g.name}: no questions yet.`);
    const on = toggleAtoms(atoms, { from: el ? centre(el) : null, dir: el && el.classList.contains('bc') ? 'v' : 'h' });
    say(`${on ? 'Added' : 'Removed'} all of ${g.name}. ${ticketText()}`);
  }
  function afterSel() {
    if (S.view === 'results') endResults(false);
    saveSel(); updateTicket(); updateQueue(); if (!$('#outline').hidden) renderOutline(true);
  }

  /* phone: a tap on a cell whose families are too small to hit opens them as a list (same ink as the ordering wheel) */
  let picker = null;
  function crowdAt(x, y) {
    const B = bounds(), c = cellAt(B, x, y); if (!c || c.kind !== 'body') return null;
    const rb = B.rows[c.ri], cb = B.cols[c.ci], W = B.w;
    const box = { left: W.left + cb.left, right: W.left + cb.right, top: W.top + rb.top, bottom: W.top + rb.bottom };
    const segs = $$('#tab .seg').filter((el) => { const r = el.getBoundingClientRect(); return Math.min(r.right, box.right) - Math.max(r.left, box.left) > 2 && Math.min(r.bottom, box.bottom) - Math.max(r.top, box.top) > 2; });
    if (segs.length < 2 || !segs.some((el) => el.getBoundingClientRect().height < 32)) return null;
    segs.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
    return { c, B, box, segs };
  }
  function pickerRows() {
    const mod = S.mod;
    return picker.segs.map((el) => {
      const u = U(mod, el.dataset.u), empty = !u.atoms.length, st = selOf(mod, u.atoms);
      return `<li><button type="button" class="pk${empty ? ' empty' : ''}" data-act="pk" data-u="${u.id}" aria-pressed="${st === 'on' ? 'true' : st === 'part' ? 'mixed' : 'false'}"${empty ? ' aria-disabled="true"' : ''}>
        <span class="c">${u.code}</span><span class="n">${ts(u.name)}</span><span class="s">${empty ? 'no questions yet' : st === 'on' ? 'added' : st === 'part' ? 'part' : ''}</span></button></li>`;
    }).join('');
  }
  function openPicker(k) {
    closePicker(true);
    const mm = M[S.mod], r = mm.rows[k.c.ri], c = mm.cols[k.c.ci], wrap = $('#tabwrap'), W = wrap.getBoundingClientRect();
    picker = { ...k, el: document.createElement('div') };
    const el = picker.el; el.className = 'pick'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', `Families at ${r.name} → ${c.name}`);
    el.innerHTML = `<p class="ph">${esc(r.name)} → ${esc(c.name)}</p><ul>${pickerRows()}</ul><button type="button" class="pkx" data-act="pkclose">Done</button>`;
    wrap.appendChild(el);
    const w = el.offsetWidth, h = el.offsetHeight;
    el.style.left = clamp(k.box.left - W.left, 0, W.width - w) + 'px';
    const below = k.box.bottom - W.top + 4;
    el.style.top = (below + h > innerHeight - W.top - 8 && k.box.top - W.top - h - 4 > -W.top ? k.box.top - W.top - h - 4 : below) + 'px';
    $$('.seg.hl').forEach((s) => s.classList.remove('hl')); k.segs.forEach((s) => s.classList.add('hl'));
    if (!reduced()) el.animate([{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: EASE });
    say(`${k.segs.length} families at ${r.name} → ${c.name}. Pick one.`);
    const f = $('.pk:not(.empty)', el) || $('.pkx', el); f && f.focus({ preventScroll: true });
  }
  function closePicker(instant) {
    if (!picker) return;
    const p = picker; picker = null;
    p.segs.forEach((s) => s.classList.remove('hl'));
    if (instant || reduced()) p.el.remove(); else p.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160 }).onfinish = () => p.el.remove();
  }
  function pickerToggle(uid, btn) {
    const seg = $(`#tab .seg[data-u="${uid}"]`);
    if (!U(S.mod, uid).atoms.length) { refuse(btn, `${U(S.mod, uid).name}: no questions yet.`); return; }
    toggleUnit(uid, seg);
    $('ul', picker.el).innerHTML = pickerRows();
    const b = $(`.pk[data-u="${uid}"]`, picker.el); b && b.focus({ preventScroll: true });
  }

  /* drag across the table: a rectangular range of cells, as in a spreadsheet (or a band of rows / columns from the heads) */
  let drag = null, eatClick = false;
  function rangeOf(B, a, b) {
    const mm = M[S.mod], allR = mm.rows.map((r) => r.id), allC = mm.cols.map((c) => c.id);
    let r0, r1, c0, c1;
    if (a.kind === 'row') { r0 = Math.min(a.ri, b.ri < 0 ? a.ri : b.ri); r1 = Math.max(a.ri, b.ri < 0 ? a.ri : b.ri); c0 = 0; c1 = allC.length - 1; }
    else if (a.kind === 'col') { c0 = Math.min(a.ci, b.ci < 0 ? a.ci : b.ci); c1 = Math.max(a.ci, b.ci < 0 ? a.ci : b.ci); r0 = 0; r1 = allR.length - 1; }
    else { const bi = b.ri < 0 ? 0 : b.ri, bj = b.ci < 0 ? 0 : b.ci; r0 = Math.min(a.ri, bi); r1 = Math.max(a.ri, bi); c0 = Math.min(a.ci, bj); c1 = Math.max(a.ci, bj); }
    const rows = allR.slice(r0, r1 + 1), cols = allC.slice(c0, c1 + 1), ps = piecesIn(rows, cols);
    const left = a.kind === 'row' ? B.headL : B.cols[c0].left, top = a.kind === 'col' ? B.colTop : B.rows[r0].top;
    return { rows, cols, ps, atoms: [...new Set(ps.flatMap((p) => p.atoms))], box: { left, top, width: B.cols[c1].right - left, height: B.rows[r1].bottom - top } };
  }
  function bindTable() {
    const wrap = $('#map');
    wrap.addEventListener('pointermove', (e) => {
      if (drag || e.pointerType === 'touch' || picker) return;
      const el = e.target.closest('.brk, .det .seg');
      if (el) { const key = 'el:' + (el.dataset.g || el.dataset.u); if (key !== wrap._hk) { wrap._hk = key; readoutEl(el); } return; }
      if (!e.target.closest('#tabwrap')) { if (wrap._hk) { wrap._hk = ''; readout(null); } return; }
      const B = bounds(), c = cellAt(B, e.clientX, e.clientY);
      const key = c ? c.ri + ':' + c.ci : '';
      if (key !== wrap._hk) { wrap._hk = key; readout(c ? { ...c, B } : null); }
    });
    wrap.addEventListener('pointerleave', () => { if (!drag && !picker) { wrap._hk = ''; readout(null); } });
    wrap.addEventListener('focusin', (e) => { const el = e.target.closest('.seg, .rh, .chd, .brk'); if (el && el.matches(':focus-visible')) { wrap._hk = ''; readoutEl(el); } });
    wrap.addEventListener('pointerdown', (e) => {
      if (S.view !== 'index' && S.view !== 'results') return;
      if (!e.target.closest('#tabwrap') || e.button > 0 || e.target.closest('.brk, .pick')) return;
      const B = bounds(), c = cellAt(B, e.clientX, e.clientY);
      if (!c) return;
      drag = { B, a: c, x: e.clientX, y: e.clientY, on: false, id: e.pointerId };
      if (e.pointerType === 'touch') readout({ ...c, B });
    });
    addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
      drag.on = true; $('#tabwrap').classList.add('dragging');
      const b = cellAt(drag.B, e.clientX, e.clientY, true) || drag.a;
      const R = rangeOf(drag.B, drag.a, b); drag.R = R;
      const el = $('.range'); el.classList.add('show');
      Object.assign(el.style, { left: R.box.left + 'px', top: R.box.top + 'px', width: R.box.width + 'px', height: R.box.height + 'px' });
      const all = R.atoms.length && R.atoms.every((a) => S.sel[S.mod].has(a));
      const nr = R.rows.length, nc = R.cols.length;
      const aw = M[S.mod].atomWord + (R.atoms.length === 1 ? '' : 's'), act = R.atoms.length ? (all ? 'remove' : 'add') : '';
      $('.range .cap').textContent = phone() ? `${nr} × ${nc} · ${R.atoms.length} ${aw}${act ? ' · ' + act : ''}`
        : `${nr} row${nr === 1 ? '' : 's'} × ${nc} column${nc === 1 ? '' : 's'} · ${R.atoms.length} ${aw}${act ? ' · release to ' + act : ''}`;
      el.classList.toggle('rt', R.box.left + R.box.width / 2 > drag.B.w.width / 2);
      const cand = new Set(R.ps.filter((p) => p.atoms.length).map((p) => p.u));
      $$('#tab .seg').forEach((s) => s.classList.toggle('cand', cand.has(s.dataset.u)));
      readout({ ri: drag.a.kind === 'col' ? -1 : M[S.mod].rows.findIndex((r) => r.id === R.rows[0]), ci: drag.a.kind === 'row' ? -1 : M[S.mod].cols.findIndex((c) => c.id === R.cols[0]), B: drag.B });
    });
    const end = (e) => {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      const d = drag; drag = null;
      $('#tabwrap').classList.remove('dragging'); $('.range').classList.remove('show'); $$('.seg.cand').forEach((s) => s.classList.remove('cand'));
      if (!d.on || !d.R) return;
      eatClick = true; setTimeout(() => { eatClick = false; }, 60);
      if (!d.R.atoms.length) { say('Nothing in that range has questions yet.'); return; }
      const on = toggleAtoms(d.R.atoms, { from: { x: d.x, y: d.y } });
      say(`${on ? 'Added' : 'Removed'} ${d.R.atoms.length} ${M[S.mod].atomWord}s from ${d.R.rows.length} rows by ${d.R.cols.length} columns. ${ticketText()}`);
    };
    addEventListener('pointerup', end); addEventListener('pointercancel', end);
  }

  /* ------------------------------------------------------------------ navigator: the same table as a list, grouped by category, by source or by sink */
  const NAVBY = { cm2031: [['cat', 'category'], ['row', 'source'], ['col', 'sink']], cm2041: [['cat', 'area'], ['col', 'question type']] };
  function navGroups(mod) {
    const mm = M[mod], by = S.navBy[mod];
    const coords = (p) => (p.row === '*' ? 'any C=O' : mm.rowById[p.row].name) + (mod === 'cm2031' ? ' → ' : ' × ') + p.cols.map((c) => mm.colById[c].name).join(', ');
    if (by === 'cat') return mm.groups.map((g) => ({ id: g.id, l: g.letter, name: g.name, m: groupM(mod, g), items: g.units.map((u) => ({ u: u.id, atoms: null, sub: coordText(mod, u.id) })) }));
    const axis = by === 'row' ? mm.rows : mm.cols;
    const gs = axis.map((x) => {
      const ps = mm.pieces.filter((p) => (by === 'row' ? p.row === x.id : p.cols.includes(x.id)));
      return { id: x.id, l: x.short, name: x.name, m: by === 'row' ? rowM(mod, x.id) : colM(mod, x.id), items: ps.map((p) => ({ u: p.u, atoms: p.atoms, sub: (U(mod, p.u).atoms.length > p.atoms.length && p.atoms.length ? p.atoms.map((a) => atomName(mod, a)).join(', ') : coords(p)) })) };
    });
    if (mod === 'cm2031') { const g = mm.gById.out; gs.push({ id: 'out', l: 'E', name: g.name + ' (no coordinates)', m: groupM(mod, g), items: g.units.map((u) => ({ u: u.id, atoms: null, sub: u.arrow })) }); }
    return gs;
  }
  function renderOutline(keep) {
    const mod = S.mod, o = $('#outline'), by = S.navBy[mod], k = mod + by;
    const gs = navGroups(mod);
    if (!S.oexp[k]) S.oexp[k] = new Set(gs.slice(0, 2).map((g) => g.id));
    const sc = o.scrollTop;
    o.innerHTML = `<div class="ohint"><span>Group by</span> ${NAVBY[mod].map(([id, t]) => `<button type="button" class="tl nb" data-act="navby" data-by="${id}" aria-pressed="${by === id}">${t}</button>`).join(' ')}<button type="button" class="tl oclose" data-act="outline">Close</button></div>`
      + gs.map((g) => {
        const ex = S.oexp[k].has(g.id);
        return `<section class="og" data-g="${g.id}"><button type="button" class="ogh" data-act="og" data-g="${g.id}" aria-expanded="${ex}" style="--m:${g.m.toFixed(3)}">
          <span class="l">${esc(g.l)}</span><span class="n">${ts(g.name)}</span><span class="hb" role="img" aria-label="mastery ${pct(g.m)}"><i></i></span>${SVG.chev}</button>
          <div class="ogl${ex ? ' ' : ' shut'}"><div><ul>${g.items.map((it) => {
            const u = U(mod, it.u), p = pr(mod, u.id), atoms = it.atoms || u.atoms, empty = !atoms.length;
            const a = it.atoms ? ` data-act="atoms" data-atoms="${atoms.join(',')}"` : ' data-act="unit"';
            return `<li><button type="button" class="of${empty ? ' empty' : ''}"${a} data-u="${u.id}" style="--m:${p.m}" aria-pressed="false"${empty ? ' aria-disabled="true"' : ''} aria-label="${esc(unitLabel(mod, u))}"${ex ? '' : ' tabindex="-1"'}>
              <span class="c">${u.code}</span><span class="n">${ts(u.name)}<span class="sb">${ts(it.sub)}</span></span>${empty ? '<span class="ny">no questions yet</span>' : ticks(p)}<span class="mm">${u.marks}</span></button></li>`;
          }).join('')}</ul></div></div></section>`;
      }).join('');
    if (keep) o.scrollTop = sc;
    syncSel({ instant: true });
  }
  function toggleOutline(force) {
    const o = $('#outline'), open = force ?? o.hidden;
    if (open === !o.hidden) return;
    if (open) {
      renderOutline(); o.hidden = false;
      if (!reduced()) o.animate([{ transform: phone() ? 'translateY(-24px)' : 'translateX(-100%)', opacity: phone() ? 0 : 1 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: EASE });
      if (!reduced()) $$('.og', o).forEach((s, i) => s.animate([{ opacity: 0, transform: 'translateX(-16px)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 120 + i * 50, easing: EASE, fill: 'backwards' }));
      setTimeout(() => { const f = $('.ogh', o); f && f.focus({ preventScroll: true }); }, 30);
    } else {
      const done = () => { o.hidden = true; $$('.seg.hl').forEach((s) => s.classList.remove('hl')); const t = $('.otog'); t && t.focus({ preventScroll: true }); };
      if (reduced()) done(); else o.animate([{ transform: 'none', opacity: 1 }, { transform: phone() ? 'translateY(-24px)' : 'translateX(-100%)', opacity: phone() ? 0 : 1 }], { duration: 300, easing: EASE_IO }).onfinish = done;
    }
    $$('.otog').forEach((t) => t.setAttribute('aria-expanded', open));
  }
  function toggleOg(gid) {
    const mod = S.mod, k = mod + S.navBy[mod], ex = !S.oexp[k].has(gid);
    ex ? S.oexp[k].add(gid) : S.oexp[k].delete(gid);
    const sec = $(`.og[data-g="${gid}"]`);
    $('.ogh', sec).setAttribute('aria-expanded', ex);
    $('.ogl', sec).classList.toggle('shut', !ex);
    $$('.of', sec).forEach((b) => (ex ? b.removeAttribute('tabindex') : b.setAttribute('tabindex', '-1')));
    if (ex && !reduced()) $$('.of', sec).forEach((b, i) => b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 60 + 30 * i, fill: 'backwards' }));
  }
  // hovering a list row outlines its family on the table
  document.addEventListener('pointerover', (e) => {
    const of = e.target.closest && e.target.closest('.of[data-u]');
    $$('.seg.hl').forEach((s) => s.classList.remove('hl'));
    if (of) $$(`.map .seg[data-u="${of.dataset.u}"]`).forEach((s) => s.classList.add('hl'));
  });

  /* ------------------------------------------------------------------ ticket: one sentence whose words are the controls */
  function joinAnd(parts) { return parts.length <= 1 ? parts.join('') : parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1]; }
  // Say the selection in the table's own terms when it is exactly some rows or columns; else by category, family, reaction.
  function whatParts(mod = S.mod) {
    const mm = M[mod], sel = S.sel[mod]; if (!sel.size) return [];
    const full = (atoms) => atoms.length && atoms.every((a) => sel.has(a));
    const rowA = (r) => mm.pieces.filter((p) => p.row === r).flatMap((p) => p.atoms), colA = (c) => mm.pieces.filter((p) => p.cols.includes(c)).flatMap((p) => p.atoms);
    const fr = mm.rows.filter((r) => full(rowA(r.id))), fc = mm.cols.filter((c) => full(colA(c.id)));
    const covers = (list, get) => { const u = new Set(list.flatMap((x) => get(x.id))); return u.size === sel.size; };
    const rowT = (r) => (mod === 'cm2031' ? `every ${r.noun} reaction` : `all of ${r.name}`), colT = (c) => (mod === 'cm2031' ? `everything into ${c.name}` : `every ${c.name}`);
    if (fc.length && fc.length <= 2 && covers(fc, colA)) return fc.map((c) => ({ t: colT(c) }));
    if (fr.length && fr.length <= 2 && covers(fr, rowA)) return fr.map((r) => ({ t: rowT(r) }));
    if (fr.length && fc.length && fr.length + fc.length <= 2) { // one row and one column
      const u = new Set([...fr.flatMap((r) => rowA(r.id)), ...fc.flatMap((c) => colA(c.id))]);
      if (u.size === sel.size) return [...fr.map((r) => ({ t: rowT(r) })), ...fc.map((c) => ({ t: colT(c) }))];
    }
    const parts = [];
    for (const g of mm.groups) {
      const av = g.units.filter((u) => u.atoms.length);
      if (av.length > 1 && av.every((u) => full(u.atoms))) { parts.push({ t: 'all ' + g.name.charAt(0).toLowerCase() + g.name.slice(1) }); continue; }
      av.forEach((u) => { const st = selOf(mod, u.atoms); if (st === 'on') parts.push({ t: u.name }); else if (st === 'part') u.atoms.filter((a) => sel.has(a)).forEach((a) => parts.push({ t: atomName(mod, a) })); });
    }
    if (parts.length > 3) return [...parts.slice(0, 2), { t: `${parts.length - 2} more`, more: true }];
    return parts;
  }
  const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function ticketText() {
    const pl = plan(); if (!pl.units.length) return 'Nothing selected.';
    return `${cap1(joinAnd(whatParts().map((p) => p.t)))}: ${pl.qs.length} questions, ${ORD.find((o) => o.id === S.order).label}.`;
  }
  function updateTicket() {
    if (S.view === 'results') return;
    const t = $('#ticket'), pl = plan();
    if (!pl.units.length) {
      t.innerHTML = `<p class="sent"><span class="quiet">${S.mod === 'cm2031' ? 'Pick a family, a row, a column, or drag across the table.' : 'Pick a chunk, an area, a question type, or drag across the table.'}</span></p><button type="button" class="start" disabled>${SVG.tri}Start</button>`;
      return;
    }
    let len = $('.len', t);
    if (!len) {
      t.innerHTML = `<p class="sent"><span class="what"></span><span class="dot" aria-hidden="true">·</span><button type="button" class="ctl len" role="slider" aria-label="Number of questions: drag sideways, or use the arrow keys" aria-valuemin="0" aria-valuemax="3"><span class="num"></span><span class="scale" aria-hidden="true">${CAPS.map((c) => `<span>${c}</span>`).join('')}</span></button> <span class="qw"></span><span class="ofn quiet"></span><span class="dot" aria-hidden="true">·</span><button type="button" class="ctl ord" data-act="wheel" aria-haspopup="listbox" aria-expanded="false"></button></p>
        <button type="button" class="tclear" data-act="clear">clear</button><button type="button" class="start" data-act="start">${SVG.tri}Start</button>`;
      len = $('.len', t); bindLen(len);
    }
    $('.what', t).innerHTML = cap1(joinAnd(whatParts().map((p) => ts(p.t))));
    const n = pl.qs.length, ci = CAPS.indexOf(S.cap);
    $('.num', len).textContent = n;
    len.setAttribute('aria-valuenow', ci); len.setAttribute('aria-valuetext', `${n} question${n === 1 ? '' : 's'} (cap ${S.cap})`);
    $$('.scale span', len).forEach((s, i) => s.classList.toggle('on', i === ci));
    $('.qw', t).textContent = n === 1 ? 'question' : 'questions';
    $('.ofn', t).textContent = n < pl.all.length ? ` of ${pl.all.length}` : '';
    $('.ord', t).textContent = ORD.find((o) => o.id === S.order).label;
    const cats = new Set(pl.units.map((id) => U(S.mod, id).g)), w = $('.warn', t);
    const one = S.mod === 'cm2031' && cats.size === 1 && pl.qs.some((q) => q.k === 'pattern');
    if (one) {
      const g = M[S.mod].gById[[...cats][0]];
      const txt = `Pattern questions will all be ${g.name} — add another category to make them a real choice.`;
      if (!w) t.insertAdjacentHTML('beforeend', `<p class="warn" role="note">${ts(txt)}</p>`); else if (w.textContent !== txt) w.innerHTML = ts(txt);
    } else if (w) w.remove();
  }
  function roll(el) { if (!reduced() && el) el.animate([{ transform: 'translateY(45%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: EASE }); }
  function setCap(i) {
    i = clamp(i, 0, CAPS.length - 1);
    if (CAPS[i] === S.cap) return;
    S.cap = CAPS[i]; store.set('cap', S.cap);
    updateTicket(); roll($('.len .num')); updateQueue();
  }
  function bindLen(len) {
    let x0 = 0, i0 = 0, moved = false, down = false;
    len.addEventListener('pointerdown', (e) => { down = true; moved = false; x0 = e.clientX; i0 = CAPS.indexOf(S.cap); len.setPointerCapture(e.pointerId); len.classList.add('drag'); });
    len.addEventListener('pointermove', (e) => {
      if (!down) return; const dx = e.clientX - x0;
      if (Math.abs(dx) > 4) moved = true;
      if (moved) setCap(i0 + Math.round(dx / 34));
    });
    const up = () => { down = false; len.classList.remove('drag'); };
    len.addEventListener('pointerup', up); len.addEventListener('pointercancel', up);
    len.addEventListener('click', (e) => { e.preventDefault(); if (!moved) setCap((CAPS.indexOf(S.cap) + 1) % CAPS.length === 0 ? 0 : CAPS.indexOf(S.cap) + 1); moved = false; });
    len.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (d) { e.preventDefault(); e.stopPropagation(); setCap(CAPS.indexOf(S.cap) + d); }
    });
  }

  /* queue strip: the first questions, in session order; they move when the order changes (FLIP) */
  function cellHTML(mod, q, i, res) {
    const u = U(mod, q.u), p = pr(mod, q.u);
    const mark = res == null ? '' : `<span class="mark" aria-label="${res ? 'right' : 'missed'}">${res ? SVG.yes : SVG.no}</span>`;
    return `<li class="qc${res == null ? '' : res ? ' hit' : ' miss'}" data-k="${qkey(q)}" style="--m:${p.m}"><span class="i"><span>${i + 1} ${mark}</span><span>${u.code}</span></span><span class="n">${ts(u.name)}</span><span class="k">${KIND[q.k]}${res == null ? '' : res ? ' · right' : ' · missed'}</span></li>`;
  }
  function updateQueue(instant) {
    const q = $('#queue'), dock = $('#dock');
    if (S.view === 'results') return;
    const pl = plan();
    if (!pl.units.length) { dock.classList.remove('has'); q.setAttribute('aria-hidden', 'true'); return; }
    dock.classList.add('has'); q.removeAttribute('aria-hidden');
    const room = phone() ? 20 : Math.max(3, Math.floor((q.clientWidth - 140) / 120));
    const show = pl.qs.slice(0, room);
    const before = new Map($$('.qc[data-k]', q).map((el) => [el.dataset.k, el.getBoundingClientRect().left]));
    q.innerHTML = show.map((x, i) => cellHTML(S.mod, x, i)).join('') + (pl.qs.length > show.length ? `<li class="qc more"><span class="i">&nbsp;</span><span class="n">+${pl.qs.length - show.length}</span><span class="k">more</span></li>` : '');
    if (instant || reduced()) return;
    $$('.qc[data-k]', q).forEach((el, i) => {
      const x0 = before.get(el.dataset.k);
      if (x0 != null) {
        const dx = x0 - el.getBoundingClientRect().left;
        if (Math.abs(dx) > 0.5) el.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: 560, delay: Math.min(i * 18, 160), easing: EASE });
      } else el.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 60 + i * 28, easing: EASE, fill: 'backwards' });
    });
  }

  /* ordering wheel (a drum of five words, turned to the current one) */
  let wheel = null;
  function openWheel() {
    if (wheel) return closeWheel();
    const t = $('#ticket'), btn = $('.ord', t); if (!btn) return;
    const tr = t.getBoundingClientRect(), br = btn.getBoundingClientRect();
    wheel = document.createElement('div'); wheel.className = 'wheel'; wheel.tabIndex = -1;
    wheel.setAttribute('role', 'listbox'); wheel.setAttribute('aria-label', 'Order of questions');
    wheel.innerHTML = `<div class="sight"></div><ul>${ORD.map((o, i) => `<li role="option" id="ord-${o.id}" data-i="${i}">${o.label} <small>${o.note}</small></li>`).join('')}</ul>`;
    t.appendChild(wheel);
    const pad = 8, left = clamp(br.left - tr.left - 16, pad - tr.left, innerWidth - tr.left - wheel.offsetWidth - pad);
    wheel.style.left = left + 'px';
    wheel.style.bottom = (tr.bottom - br.top + 8) + 'px';
    const cur = ORD.findIndex((o) => o.id === S.order);
    setWheel((cur + 2) % ORD.length, true); wheel.offsetWidth; setWheel((cur + 1) % ORD.length); setTimeout(() => setWheel(ORD.findIndex((o) => o.id === S.order)), reduced() ? 0 : 90);
    if (!reduced()) wheel.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE });
    btn.setAttribute('aria-expanded', 'true');
    wheel.addEventListener('click', (e) => { // hit-test by the drawn rows: in the 3D drum the front word's box swallows clicks meant for its neighbours (fix from Lines)
      const li = (e.clientY && $$('li', wheel).find((l) => { const r = l.getBoundingClientRect(); return +l.style.opacity > 0.1 && e.clientY >= r.top && e.clientY < r.bottom; })) || e.target.closest('li'); if (li) { choose(+li.dataset.i); setTimeout(closeWheel, reduced() ? 0 : 380); } });
    wheel.addEventListener('wheel', (e) => { e.preventDefault(); choose(ORD.findIndex((o) => o.id === S.order) + (e.deltaY > 0 ? 1 : -1)); }, { passive: false });
    wheel.addEventListener('keydown', (e) => {
      const i = ORD.findIndex((o) => o.id === S.order);
      if (e.key === 'ArrowDown') { e.preventDefault(); choose(i + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); choose(i - 1); }
      else if (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); closeWheel(); }
    });
    wheel.focus({ preventScroll: true });
  }
  function setWheel(cur, instant) {
    if (!wheel) return;
    const lis = $$('li', wheel), n = lis.length, lh = lis[0].offsetHeight || 40, R = lh / (2 * Math.tan(Math.PI / 15));
    lis.forEach((li, j) => {
      let d = j - cur; if (d > n / 2) d -= n; if (d < -n / 2) d += n;
      const jump = li._d != null && Math.abs(d - li._d) > 2;
      if (instant || jump) li.style.transition = 'none';
      li.style.transform = `translateZ(${-R}px) rotateX(${-d * 24}deg) translateZ(${R}px)`;
      li.style.opacity = Math.max(0, 1 - Math.abs(d) * 0.34);
      li.classList.toggle('cur', d === 0); li.setAttribute('aria-selected', d === 0);
      if (instant || jump) { li.offsetWidth; li.style.transition = ''; }
      li._d = d;
    });
    wheel.setAttribute('aria-activedescendant', 'ord-' + ORD[cur].id);
  }
  function choose(i) {
    i = (i + ORD.length) % ORD.length;
    if (ORD[i].id !== S.order) {
      S.order = ORD[i].id; store.set('order', S.order);
      updateTicket(); roll($('.ord')); updateQueue();
      say(`Order: ${ORD[i].label}, ${ORD[i].note}.`);
    }
    setWheel(i);
  }
  function closeWheel() {
    if (!wheel) return;
    const w = wheel; wheel = null;
    const b = $('.ord'); if (b) { b.setAttribute('aria-expanded', 'false'); b.focus({ preventScroll: true }); }
    if (reduced()) w.remove(); else w.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(8px)' }], { duration: 180 }).onfinish = () => w.remove();
  }

  /* ------------------------------------------------------------------ ink morph: the family's cell grows into the question and back */
  const ink = () => $('#ink');
  function tf(r) { return `translate(${r.left}px, ${r.top}px) scale(${Math.max(r.width, 1) / innerWidth}, ${Math.max(r.height, 1) / innerHeight})`; }
  const FULL = () => ({ left: 0, top: 0, width: innerWidth, height: innerHeight });
  function morph(from, to, dur, easing = 'cubic-bezier(.75,0,.2,1)') {
    const k = ink(); k.style.visibility = 'visible';
    const a = k.animate([{ transform: tf(from) }, { transform: tf(to) }], { duration: dur, easing, fill: 'forwards' });
    return a.finished.then(() => a);
  }
  function inkOff(a) { const k = ink(); if (reduced()) { k.style.visibility = 'hidden'; a && a.cancel(); return Promise.resolve(); }
    const f = k.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' });
    return f.finished.then(() => { k.style.visibility = 'hidden'; f.cancel(); a && a.cancel(); }); }
  function visibleUnitEl(uid) {
    return $(`#map .seg[data-u="${uid}"]`) || $('#ticket .start') || $('#ticket');
  }

  /* ------------------------------------------------------------------ session */
  let busy = false;
  async function startSession(qs) {
    if (!qs.length || busy) return;
    busy = true; closeWheel(); toggleOutline(false);
    if (S.view === 'results') endResults(false);
    const mod = S.mod;
    S.runs++;
    const startM = {}; new Set(qs.map((q) => q.u)).forEach((u) => { startM[u] = pr(mod, u).m; });
    S.session = { mod, qs, i: 0, res: qs.map(() => null), startM, scroll: $('#map').scrollTop };
    readout(null);
    const from = visibleUnitEl(qs[0].u).getBoundingClientRect();
    if (!reduced()) await morph(from, FULL(), 520);
    S.view = 'q'; const qv = $('#qv'); qv.hidden = false; $('#app').setAttribute('aria-hidden', 'true');
    renderQFrame(); renderQ(false);
    if (!reduced()) {
      const line = $('.qline').getBoundingClientRect();
      const a = await morph(FULL(), line, 520, 'cubic-bezier(.6,0,.15,1)');
      await inkOff(a);
    }
    busy = false;
  }
  function renderQFrame() {
    const s = S.session;
    $('#qv').innerHTML = `<div class="qtop"><button type="button" class="qback" data-act="back" aria-label="Back to the table (Esc)">${SVG.back} Table <span class="kc">Esc</span></button>
      <ol class="qline" aria-label="Session progress">${s.qs.map((q, i) => `<li title="${esc(U(s.mod, q.u).name)} · ${KIND[q.k]}" data-i="${i}"></li>`).join('')}</ol>
      <span class="qcount" aria-live="polite"></span></div>
      <div class="qhead"></div><div class="qbody" id="qbody"><div class="qin"></div></div>
      <div class="keys" aria-hidden="true"></div><div class="fbk" id="fbk" role="region" aria-label="Feedback"></div>`;
    if (phone()) $$('.qback .kc').forEach((k) => k.remove());
  }
  function molScale(e, both) {
    const dim = (s) => { const m = s.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); return [+m[1], +m[2]]; };
    const sw = (arr) => arr.reduce((a, s) => a + dim(s)[0], 0) + (arr.length - 1) * 30;
    const wr = sw(e.r), wp = sw(e.p);
    if (phone()) return clamp((innerWidth - 2 * 16 - 8) / Math.max(wr, wp), 0.8, 1.55);
    const avail = Math.min(innerWidth - 220, 1180) - 260;
    return clamp(avail / (wr + (both ? wp : Math.max(wp, 140))), 0.9, 2.1);
  }
  function mols(arr, k, cls = '') {
    return arr.map((s) => s.replace(/width="([\d.]+)" height="([\d.]+)"/, (m, w, h) => `width="${(w * k).toFixed(1)}" height="${(h * k).toFixed(1)}"`).replace('<svg class="mol"', `<svg class="mol ${cls}"`))
      .join('<svg class="plus" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2V18M2 10H18"/></svg>');
  }
  const shaft = '<svg class="shaft" viewBox="0 0 200 14" preserveAspectRatio="none" aria-hidden="true"><path d="M0 7H188"/><path class="hd" d="M200 7 186 1V13Z"/></svg>';
  function rxHTML(e, k, showP) {
    const dims = e.p.map((s) => s.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).slice(1).map(Number));
    const pw = dims.reduce((a, d) => a + d[0], 0) * k + (dims.length - 1) * 30, ph = Math.max(...dims.map((d) => d[1])) * k;
    return `<div class="rx" role="img" aria-label="Reaction: reactant${e.r.length > 1 ? 's' : ''}, then ${esc(strip(e.above))}${showP ? ', then the product' : ', then a hidden product'}">
      <div class="side">${mols(e.r, k)}</div>
      <div class="arr"><div class="above">${e.above}</div>${shaft}</div>
      <div class="side pout" id="pside">${showP ? mols(e.p, k) : `<div class="pbox" style="width:${phone() ? '100%' : Math.max(220, pw + 24).toFixed(0) + 'px'};height:${Math.max(150, ph + 24).toFixed(0)}px"><span>Draw it on paper, then reveal</span></div>`}</div>
    </div>`;
  }
  function headHTML(q) {
    const s = S.session, u = U(s.mod, q.u), p = pr(s.mod, q.u);
    const hide = q.k === 'pattern' && !(s.st && s.st.done);
    if (hide) return `<span class="code">··</span><h2 class="fn hide" style="--m:.5">Which pattern?</h2><span class="fa"></span>`;
    return `<span class="code">${u.code}</span><h2 class="fn" style="--m:${p.m}">${ts(u.name)}</h2><span class="fa">${ts(u.arrow)}${slipLabel(s.mod, u)}</span>`;
  }
  function renderQ(animate = true) {
    const s = S.session, q = s.qs[s.i];
    s.st = { done: false, revealed: false };
    $$('.qline li').forEach((li, i) => { li.className = (i < s.i ? 'done' + (s.res[i] === false ? ' x' : '') : '') + (i === s.i ? ' now' : ''); });
    $('.qcount').textContent = `${s.i + 1} / ${s.qs.length}`;
    // CM2031: the family name gives the answer to an interleaved question away, so it waits until you answer
    $('.qhead').innerHTML = s.mod === 'cm2031' && q.k === 'predict' ? `<span class="code">··</span><h2 class="fn hide" style="--m:.5">What forms?</h2><span class="fa"></span>` : headHTML(q);
    const fb = $('#fbk'); fb.classList.remove('up'); fb.style.transform = ''; fb.innerHTML = '';
    const qin = $('.qin');
    let html = '';
    if (q.k === 'predict') {
      const k = molScale(q.e, false);
      html = `${rxHTML(q.e, k, false)}<div class="marks" id="acts"><button type="button" class="primary" data-act="reveal">Reveal <span class="kc">Space</span></button></div>`;
    } else if (q.k === 'pattern') {
      const k = molScale(q.e, true), cats = D.cm2031.categories, mm = M.cm2031;
      html = `${rxHTML(q.e, k, true)}<ol class="choices" id="choices">${cats.map((c, i) => `<li><button type="button" class="ch" data-act="pick" data-c="${c.id}" style="--wd:${(mm.gById[c.id].marks / mm.max).toFixed(3)}"><span class="kc">${LET[i]}</span><span class="cn">${ts(c.name)}</span><span class="v"></span></button></li>`).join('')}</ol>`;
    } else {
      const it = q.it;
      html = `<p class="prompt">${it.prompt}</p>
        <div class="ansrow"><input class="ans" id="ans" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="?" aria-label="Your answer, in ${esc(strip(it.unit))}"><span class="unit">${it.unit}</span>
        <button type="button" class="primary" data-act="check">Check <span class="kc">Enter</span></button></div>
        <div class="more"><button type="button" class="tl" data-act="rv" data-t="step" aria-expanded="false">Guided step</button><button type="button" class="tl" data-act="rv" data-t="worked" aria-expanded="false">Worked example</button></div>
        <div class="reveal" id="rv" hidden></div>
        <p class="try">Prototype: try ${esc(it.answer)}, a slip number (${it.slips.map((x) => esc(x.number)).join(', ')}) or any other number.</p>`;
    }
    qin.innerHTML = html; glueMath(qin); glueMath($('.qhead'));
    $('#qbody').scrollTop = 0;
    keysHint();
    if (animate && !reduced()) { qin.classList.remove('leave'); qin.classList.add('enter'); qin.addEventListener('animationend', () => qin.classList.remove('enter'), { once: true }); }
    if (q.k === 'num') setTimeout(() => { const a = $('#ans'); a && !phone() && a.focus({ preventScroll: true }); }, animate ? 60 : 600);
    else if (q.k === 'predict') setTimeout(() => { const b = $('.qin .primary'); b && !phone() && b.focus({ preventScroll: true }); }, 50);
    else { qin.tabIndex = -1; qin.focus({ preventScroll: true }); }
    say(`Question ${s.i + 1} of ${s.qs.length}. ${q.k === 'predict' ? 'Predict the product.' : q.k === 'pattern' ? 'Name the pattern: A to E.' : 'Calculate.'}`);
  }
  function keysHint() {
    const s = S.session, q = s.qs[s.i], st = s.st, k = (c, t) => `<span><span class="kc">${c}</span>${t}</span>`;
    let h = '';
    if (st.done) h = k('Enter', 'next');
    else if (q.k === 'predict') h = st.revealed ? k('1', 'had it') + k('2', 'missed') : k('Space', 'or') + k('Enter', 'reveal');
    else if (q.k === 'pattern') h = k('A–E', 'pick the pattern');
    else h = k('Enter', 'check') + k('Space', 'guided step, outside the box');
    $('.keys').innerHTML = h + k('Esc', 'table');
  }
  function reveal() {
    const s = S.session, q = s.qs[s.i]; if (q.k !== 'predict' || s.st.revealed) return;
    s.st.revealed = true;
    const k = molScale(q.e, false), side = $('#pside');
    side.innerHTML = mols(q.e.p, k);
    drawIn(side);
    $('#acts').innerHTML = `<button type="button" class="big" data-act="self" data-v="1">${SVG.yes} Had it <span class="k">1</span></button><button type="button" class="big" data-act="self" data-v="0">${SVG.no} Missed it <span class="k">2</span></button>`;
    if (!reduced()) $$('#acts .big').forEach((b, i) => b.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: 500 + i * 80, easing: EASE, fill: 'backwards' }));
    setTimeout(() => { const b = $('#acts .big'); b && !phone() && b.focus({ preventScroll: true }); }, 40);
    keysHint();
    say('Product drawn. Mark yourself: 1 had it, 2 missed it.');
  }
  function drawIn(root) {
    if (reduced()) return;
    const paths = $$('path', root), n = paths.length, step = Math.min(24, 700 / Math.max(n, 1));
    paths.forEach((p, i) => {
      if (p.classList.contains('f')) { p.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: 300 + i * step, fill: 'backwards' }); return; }
      const L = p.getTotalLength(); if (!L) return;
      p.style.strokeDasharray = L;
      const a = p.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: 300, delay: i * step, easing: 'ease-out', fill: 'backwards' });
      a.onfinish = () => { p.style.strokeDasharray = ''; };
    });
    $$('text', root).forEach((t, i) => t.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 250 + i * 30, fill: 'backwards' }));
  }
  function record(ok) {
    const s = S.session, q = s.qs[s.i], p = pr(s.mod, q.u);
    s.res[s.i] = ok; s.st.done = true;
    p.m = clamp(Math.round((p.m + (ok ? 0.1 : -0.05)) * 100) / 100, 0, 1); // prototype rule, not a model
    p.n++; p.days = 0; p.seen = true; p.hist = [...p.hist, ok ? 1 : 0].slice(-10);
    const li = $$('.qline li')[s.i]; li.className = 'done' + (ok ? '' : ' x');
    if (s.mod === 'cm2031' && q.k === 'predict') $('.qhead').innerHTML = headHTML(q);
    const fn = $('.qhead .fn');
    if (fn && !fn.classList.contains('hide')) {
      fn.style.setProperty('--m', p.m);
      const d = p.m - s.startM[q.u];
      fn.insertAdjacentHTML('beforeend', `<span class="dl">${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(2)}</span>`);
    }
  }
  // Where this reaction sits: a small copy of the table with its cell filled (CM2031).
  function miniHTML(e) {
    const t = TG.cm2031, c = t.entry[e.id], R = t.rows, C = t.cols, s = 11, gx = 3, w = C.length * (s + gx), h = R.length * (s + gx);
    let cells = '';
    R.forEach((r, i) => C.forEach((col, j) => {
      const on = c && c[0] === r.id && [].concat(c[1]).includes(col.id);
      cells += on ? `<rect x="${j * (s + gx)}" y="${i * (s + gx)}" width="${s}" height="${s}"/>` : `<circle cx="${j * (s + gx) + s / 2}" cy="${i * (s + gx) + s / 2}" r="1.3"/>`;
    }));
    const det = !c ? `<rect class="dt" x="0" y="${h + 6}" width="${w - gx}" height="5"/>` : `<rect class="dt o" x="0" y="${h + 6}" width="${w - gx}" height="5"/>`;
    const where = c ? `Filed at <b>${esc(t.rows.find((r) => r.id === c[0]).name)} → ${[].concat(c[1]).map((x) => esc(t.cols.find((y) => y.id === x).name)).join(' and ')}</b> in the table.` : 'Outside the four: no single source and sink, so it sits below the table.';
    return `<div class="mini"><svg viewBox="-1 -1 ${w + 1} ${h + 13}" width="${w + 1}" height="${h + 13}" aria-hidden="true">${cells}${det}</svg><p>${where}</p></div>`;
  }
  function feedback(html) {
    const fb = $('#fbk');
    const last = S.session.i === S.session.qs.length - 1;
    fb.innerHTML = `<div class="fbt">${html}</div><button type="button" class="primary" data-act="next">${last ? 'Results' : 'Next'} <span class="kc">Enter</span></button>`;
    if (phone()) $$('.kc', fb).forEach((k) => k.remove());
    glueMath(fb);
    fb.classList.add('up');
    if (reduced()) fb.style.transform = 'none';
    else fb.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 520, easing: EASE, fill: 'forwards' });
    const qb = $('#qbody'); qb.style.paddingBottom = (fb.offsetHeight + 40) + 'px';
    const keep = $('#choices') || $('#acts') || $('.ansrow');
    if (keep) { const over = keep.getBoundingClientRect().bottom - (innerHeight - fb.offsetHeight) + 16; if (over > 0) qb.scrollBy({ top: over, behavior: reduced() ? 'auto' : 'smooth' }); }
    keysHint();
    setTimeout(() => $('.primary', fb).focus({ preventScroll: true }), reduced() ? 0 : 200);
  }
  function seenLine(e) { return e.seen && e.seen.length ? `<p class="sm">Seen in ${e.seen.map(esc).join(', ')}.</p>` : ''; }
  function differsHTML(e) {
    if (!e.differs) return '';
    return e.differs.map((d) => `<div class="diff"><p><b>≠ ${d.basis === 'key' ? 'The key' : d.basis === 'script' ? 'A marked script' : 'The notes'} (${esc(d.source)}):</b> ${d.course}</p><p>Textbook: ${d.textbook}</p><p><b>Write:</b> ${d.use}</p></div>`).join('');
  }
  function selfMark(ok) {
    const s = S.session, q = s.qs[s.i]; if (q.k !== 'predict' || !s.st.revealed || s.st.done) return;
    record(ok);
    $$('#acts .big').forEach((b) => { b.disabled = true; if (+b.dataset.v === (ok ? 1 : 0)) { b.style.textDecoration = 'underline'; } else b.style.opacity = '.35'; });
    const e = q.e;
    feedback(`<p class="vd">${ok ? 'Had it.' : 'Missed.'}</p><p><b>${e.name}.</b> ${e.change}.</p><p>${e.rule}</p>${differsHTML(e)}${seenLine(e)}${miniHTML(e)}`);
  }
  function pick(cid) {
    const s = S.session, q = s.qs[s.i]; if (q.k !== 'pattern' || s.st.done) return;
    const e = q.e, ok = cid === e.cat || e.accept.includes(cid), cats = D.cm2031.categories, name = (id) => cats.find((c) => c.id === id).name;
    record(ok);
    const box = $('#choices'); box.classList.add('done');
    $$('.ch', box).forEach((b) => {
      const c = b.dataset.c; b.disabled = true; const v = $('.v', b);
      if (c === cid) { sweep(b, true); b.classList.add('picked'); if (!ok) b.classList.add('wrong'); v.innerHTML = ok ? `${SVG.yes} your pick` : `${SVG.no} your pick`; }
      if (c === e.cat) { b.classList.add('right'); if (c !== cid) v.innerHTML = `${SVG.yes} filed here`; }
      else if (e.accept.includes(c) && c !== cid) v.innerHTML = 'also accepted';
    });
    $('.qhead').innerHTML = headHTML(q);
    const fn = $('.qhead .fn'); if (fn && !reduced()) fn.animate([{ '--m': 0, opacity: 0 }, { '--m': pr(s.mod, q.u).m, opacity: 1 }], { duration: 900, easing: EASE });
    const u = U(s.mod, q.u);
    feedback(`<p class="vd">${ok ? 'Right.' : 'Missed.'}</p>
      <p>${e.name} sits in ${esc(u.name)}, filed under ${esc(name(e.cat))}${e.accept.length ? `; ${e.accept.map((a) => esc(name(a))).join(', ')} is also accepted` : ''}.</p>
      ${e.catNote ? `<p>${esc(e.catNote)}</p>` : ''}${miniHTML(e)}<p class="sm">The filing and the table position are Claude's and provisional.</p>`);
  }
  const num = (t) => { t = String(t).replace(/−/g, '-').replace(/[\s,]/g, ''); return t === '' ? NaN : Number(t); };
  const same = (a, b, sf) => isFinite(a) && isFinite(b) && Number(a.toPrecision(sf)) === Number(b.toPrecision(sf));
  function check() {
    const s = S.session, q = s.qs[s.i]; if (q.k !== 'num' || s.st.done) return;
    const inp = $('#ans'), it = q.it, v = num(inp.value);
    if (!isFinite(v)) { inp.classList.remove('refuse'); void inp.offsetWidth; inp.classList.add('refuse'); say('Type a number first.'); return; }
    const raw = esc(inp.value.trim().replace(/-/g, '−')), p = pr(s.mod, q.u);
    inp.disabled = true; $('.ansrow .primary').disabled = true;
    if (same(v, num(it.answer), it.sf)) { record(true); feedback(`<p class="vd">Right.</p><p>${raw} ${it.unit}.</p>`); return; }
    const slip = it.slips.find((x) => same(v, num(x.number), it.sf));
    record(false);
    if (slip) {
      const prev = p.slip; p.slip = slip.id;
      feedback(`<p class="vd">${raw} ${it.unit}</p><div id="diag"><p>Your number fits a slip: <b>${slip.label}</b>.</p><p>${slip.fix}</p>
        <p class="sm">Error class: ${esc(slip.err)}. <button type="button" class="tl" data-act="notthis">Not this one</button></p></div>`);
      S.session.st.prevSlip = prev;
    } else {
      feedback(`<p class="vd">${raw} ${it.unit}</p><p>No slip I know gives this number.</p><p class="sm">The guided step and the worked example are above. <button type="button" class="tl" data-act="rvw">Show the worked example</button></p>`);
    }
  }
  function notThis() {
    const s = S.session, q = s.qs[s.i], p = pr(s.mod, q.u);
    p.slip = s.st.prevSlip || null;
    const d = $('#diag'); if (!d) return;
    d.innerHTML = '<p>Set aside. No other slip I know gives this number, so it would go on the list of unexplained answers (prototype: nothing is saved).</p>';
    glueMath(d);
  }
  function rv(t) {
    const s = S.session, q = s.qs[s.i]; if (q.k !== 'num') return;
    const it = q.it, box = $('#rv'), btns = $$('.more .tl'), was = box.dataset.t === t && !box.hidden;
    box.hidden = was; box.dataset.t = t;
    btns.forEach((b) => b.setAttribute('aria-expanded', !was && b.dataset.t === t));
    if (was) return;
    const st = it.steps && it.steps[0];
    box.innerHTML = t === 'step' ? `<p>${it.hint}</p>${st ? `<p>Guided step: ${st.label} = ${esc(st.value)} ${st.unit}</p>` : ''}` : `<p>${it.worked}</p>`;
    glueMath(box);
    if (!reduced()) box.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: EASE });
  }
  async function next() {
    const s = S.session; if (!s || !s.st.done || busy) return;
    if (s.i >= s.qs.length - 1) return finish();
    busy = true;
    const fb = $('#fbk'), qin = $('.qin');
    if (!reduced()) {
      fb.animate([{ transform: 'none' }, { transform: 'translateY(100%)' }], { duration: 260, easing: EASE_IO, fill: 'forwards' });
      qin.classList.add('leave'); await wait(260); qin.classList.remove('leave');
    }
    $('#qbody').style.paddingBottom = '';
    s.i++; renderQ(true); busy = false;
  }
  async function back() {
    const s = S.session; if (!s || busy) return;
    if (s.res.some((r) => r != null)) return finish();
    busy = true;
    if (!reduced()) await morph($('.qline').getBoundingClientRect(), FULL(), 380);
    $('#qv').hidden = true; $('#app').removeAttribute('aria-hidden'); S.view = 'index'; S.session = null;
    $('#map').scrollTop = s.scroll;
    const to = visibleUnitEl(s.qs[0].u);
    if (!reduced()) { const a = await morph(FULL(), to.getBoundingClientRect(), 460, 'cubic-bezier(.6,0,.15,1)'); await inkOff(a); }
    to.focus({ preventScroll: true });
    busy = false;
  }

  /* ------------------------------------------------------------------ results: back on the table; each answered reaction is stamped in its cell, then its family re-weights */
  async function finish() {
    const s = S.session; if (busy) return; busy = true;
    const n = s.res.filter((r) => r != null).length;
    s.qs = s.qs.slice(0, n); s.res = s.res.slice(0, n);
    if (!reduced()) await morph($('.qline').getBoundingClientRect(), FULL(), 400);
    $('#qv').hidden = true; $('#app').removeAttribute('aria-hidden');
    S.view = 'results'; S.results = s; S.session = null;
    const inS = new Set(s.qs.map((q) => q.u)); const units = M[s.mod].order.filter((id) => inS.has(id));
    $('#map').scrollTop = s.scroll;
    renderResultsDock(s);
    const to = visibleUnitEl(s.qs[0].u);
    if (!reduced()) { const a = await morph(FULL(), to.getBoundingClientRect(), 480, 'cubic-bezier(.6,0,.15,1)'); await inkOff(a); }
    busy = false;
    $('#ticket .start').focus({ preventScroll: true });
    reweight(s, units);
  }
  function reweight(s, units) {
    const mod = s.mod, mm = M[mod];
    // per reaction: right only if every question on it was right
    const res = {}; s.qs.forEach((q, i) => { const a = q.e ? q.e.id : q.it.id; res[a] = (res[a] ?? true) && s.res[i]; });
    units.forEach((id, i) => {
      const p = pr(mod, id), d = p.m - s.startM[id];
      setTimeout(() => {
        $$(`[data-u="${id}"]`).forEach((el) => {
          el.style.setProperty('--m', p.m);
          if (el.classList.contains('seg') && !reduced()) { el.classList.add('rw'); setTimeout(() => el.classList.remove('rw'), 900); }
          const dl = $('.delta', el);
          if (dl) { dl.textContent = `${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(2)}`; dl.classList.add('show'); }
          el.setAttribute('aria-label', unitLabel(mod, U(mod, id)));
          const tk = $('.ticks', el); if (tk) tk.outerHTML = ticks(p, Math.min(s.qs.filter((q) => q.u === id).length, p.hist.length));
        });
        $$('#map .mk i').forEach((m) => { if (mm.atomU[m.dataset.a] === id && m.dataset.a in res) { m.classList.add(res[m.dataset.a] ? 'hit' : 'miss'); } });
        $$('.rh').forEach((h) => h.style.setProperty('--m', rowM(mod, h.dataset.r).toFixed(3)));
        $$('.chd').forEach((h) => h.style.setProperty('--m', colM(mod, h.dataset.c).toFixed(3)));
        $$('.brk').forEach((b) => b.style.setProperty('--m', groupM(mod, mm.gById[b.dataset.g]).toFixed(3)));
      }, reduced() ? 0 : 250 + i * 520);
    });
    const right = s.res.filter(Boolean).length;
    say(`Session done: ${right} of ${s.res.length} right. Each family in the session was re-weighted on the table.`);
  }
  function renderResultsDock(s) {
    const t = $('#ticket'), q = $('#queue'), dock = $('#dock');
    const right = s.res.filter(Boolean).length, miss = s.res.length - right;
    t.innerHTML = `<div class="score">${right}<small> of ${s.res.length} right</small></div>
      <p class="rline">Each ${M[s.mod].atomWord} is stamped in its cell (filled = right, struck = missed); each ${M[s.mod].unitWord}'s weight moved (prototype rule: +0.10 right, −0.05 missed).</p>
      <button type="button" class="tres" data-act="done">New selection</button>
      <button type="button" class="start" data-act="again"${miss ? '' : ' disabled'}>${SVG.tri}Again, misses only${miss ? ` (${miss})` : ''}</button>`;
    dock.classList.add('has');
    q.innerHTML = s.qs.map((x, i) => cellHTML(s.mod, x, i, s.res[i])).join('');
    q.removeAttribute('aria-hidden'); q.setAttribute('aria-label', 'Session results, question by question');
    if (!reduced()) $$('.qc', q).forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: 300 + i * 60, easing: EASE, fill: 'backwards' }));
  }
  function endResults(refresh = true) {
    S.view = 'index'; S.results = null;
    $$('.delta.show').forEach((d) => d.classList.remove('show'));
    $$('.mk i.hit, .mk i.miss').forEach((m) => m.classList.remove('hit', 'miss'));
    $('#queue').setAttribute('aria-label', 'First questions in this session');
    $('#ticket').innerHTML = '';
    if (refresh) { updateTicket(); updateQueue(true); }
  }
  function again() {
    const s = S.results; if (!s) return;
    const qs = s.qs.filter((q, i) => !s.res[i]);
    if (qs.length) startSession(qs);
  }

  /* KaTeX: keep "(" + math + ")" on one line */
  function glueMath(root) {
    $$('.katex', root).forEach((k) => {
      if (k.parentElement.closest('.katex') || k.parentElement.classList.contains('nowrap')) return;
      const prev = k.previousSibling, next = k.nextSibling;
      const pm = prev && prev.nodeType === 3 ? prev.data.match(/\S+$/) : null;
      const nm = next && next.nodeType === 3 ? next.data.match(/^[^\s]+/) : null;
      if (!pm && !nm) return;
      const w = document.createElement('span'); w.className = 'nowrap'; w.style.whiteSpace = 'nowrap';
      k.parentNode.insertBefore(w, k);
      if (pm) { prev.data = prev.data.slice(0, -pm[0].length); w.appendChild(document.createTextNode(pm[0])); }
      w.appendChild(k);
      if (nm) { next.data = next.data.slice(nm[0].length); w.appendChild(document.createTextNode(nm[0])); }
    });
  }

  /* ------------------------------------------------------------------ events */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (wheel && !e.target.closest('.wheel') && !(b && b.dataset.act === 'wheel')) closeWheel();
    if (picker && !e.target.closest('.pick')) { closePicker(); if (!(b && b.closest('#tab'))) return; }
    if (eatClick && e.target.closest('#tabwrap')) { e.preventDefault(); return; }
    if (!b || b.disabled || busy && b.dataset.act !== 'notthis') return;
    const a = b.dataset.act;
    if (a === 'unit') { const k = phone() && e.detail > 0 && b.closest('#tab') ? crowdAt(e.clientX, e.clientY) : null; if (k) openPicker(k); else toggleUnit(b.dataset.u, b); }
    else if (a === 'pk') pickerToggle(b.dataset.u, b);
    else if (a === 'pkclose') { const f = picker && picker.segs[0]; closePicker(); f && f.focus({ preventScroll: true }); }
    else if (a === 'atoms') { const at = b.dataset.atoms ? b.dataset.atoms.split(',') : []; if (!at.length) refuse(b, 'No questions yet.'); else { const on = toggleAtoms(at, { from: centre(b) }); say(`${on ? 'Added' : 'Removed'}. ${ticketText()}`); } }
    else if (a === 'row') toggleRow(b.dataset.r, b);
    else if (a === 'col') toggleCol(b.dataset.c, b);
    else if (a === 'cat') toggleCat(b.dataset.g, b);
    else if (a === 'outline') toggleOutline();
    else if (a === 'og') toggleOg(b.dataset.g);
    else if (a === 'navby') { S.navBy[S.mod] = b.dataset.by; store.set('navBy', S.navBy); renderOutline(); if (!reduced()) $$('.og', $('#outline')).forEach((s, i) => s.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: i * 40, easing: EASE, fill: 'backwards' })); }
    else if (a === 'wheel') openWheel();
    else if (a === 'clear') { const at = [...S.sel[S.mod]]; S.sel[S.mod].clear(); syncSel({ from: { x: innerWidth, y: innerHeight } }); afterSel(); say('Selection cleared.'); }
    else if (a === 'start') startSession(plan().qs);
    else if (a === 'again') again();
    else if (a === 'done') { endResults(); }
    else if (a === 'reveal') reveal();
    else if (a === 'self') selfMark(b.dataset.v === '1');
    else if (a === 'pick') pick(b.dataset.c);
    else if (a === 'check') check();
    else if (a === 'next') next();
    else if (a === 'back') back();
    else if (a === 'notthis') notThis();
    else if (a === 'rv') rv(b.dataset.t);
    else if (a === 'rvw') { if ($('#rv').hidden || $('#rv').dataset.t !== 'worked') rv('worked'); $('#rv').scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); }
  });
  $$('.mod').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.mod === S.mod || S.view === 'q') return;
    if (S.view === 'results') endResults(false);
    S.mod = b.dataset.mod; store.set('mod', S.mod); closeWheel();
    $('#ticket').innerHTML = ''; $('#outline').innerHTML = '';
    renderMap(true);
  }));
  let wasPhone = phone();
  addEventListener('resize', () => { if (S.view !== 'q' && phone() !== wasPhone) { wasPhone = phone(); renderMap(false); } else if (S.view === 'index') updateQueue(true); });

  // focus focusable map items with the arrow keys, by direction
  function moveFocus(dir) {
    const items = $$('#map .seg, #map .rh, #map .chd, #map .brk').filter((x) => x.offsetParent);
    const cur = document.activeElement;
    if (!items.includes(cur)) { const f = $('#map .seg:not(.empty)'); f && f.focus(); return; }
    const c = cur.getBoundingClientRect(), cx = c.left + c.width / 2, cy = c.top + c.height / 2;
    let best = null, bd = Infinity;
    items.forEach((el) => {
      if (el === cur) return; const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const dx = x - cx, dy = y - cy;
      const ok = dir === 'ArrowRight' ? r.left >= c.right - 4 : dir === 'ArrowLeft' ? r.right <= c.left + 4 : dir === 'ArrowDown' ? r.top >= c.bottom - 4 : r.bottom <= c.top + 4;
      if (!ok) return;
      const along = dir === 'ArrowRight' || dir === 'ArrowLeft' ? Math.abs(dx) : Math.abs(dy), across = dir === 'ArrowRight' || dir === 'ArrowLeft' ? Math.abs(dy) : Math.abs(dx);
      const d = along + across * 2.2; if (d < bd) { bd = d; best = el; }
    });
    if (best) { best.focus(); const r = best.getBoundingClientRect(); readout(null); }
  }

  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key, typing = e.target.matches && e.target.matches('input, textarea');
    if (S.view === 'q' && S.session) {
      if (busy) return;
      const s = S.session, q = s.qs[s.i];
      if (k === 'Escape') { e.preventDefault(); return back(); }
      if (k === 'Enter') {
        if (e.target.closest && e.target.closest('button') && !e.target.closest('.primary') && !s.st.done) return;
        e.preventDefault();
        if (s.st.done) return next();
        if (q.k === 'num') return check();
        if (q.k === 'predict' && !s.st.revealed) return reveal();
        return;
      }
      if (typing) return;
      if (k === ' ') {
        if (q.k === 'predict' && !s.st.revealed) { e.preventDefault(); return reveal(); }
        if (q.k === 'num' && !s.st.done) { e.preventDefault(); return rv('step'); }
        return;
      }
      if ((k === '1' || k === '2') && q.k === 'predict' && s.st.revealed && !s.st.done) { e.preventDefault(); return selfMark(k === '1'); }
      const ci = 'abcde'.indexOf(k.toLowerCase());
      if (ci >= 0 && k.length === 1 && q.k === 'pattern' && !s.st.done) { e.preventDefault(); return pick(D.cm2031.categories[ci].id); }
      return;
    }
    if (k === 'Escape') {
      if (wheel) return closeWheel();
      if (picker) { const f = picker.segs[0]; closePicker(); f && f.focus({ preventScroll: true }); return; }
      if (!$('#outline').hidden) return toggleOutline(false);
      if (S.view === 'results') return endResults();
      return;
    }
    if (k.startsWith('Arrow') && !typing && !wheel && !e.target.closest('.len')) {
      if (!$('#outline').hidden) {
        if (k !== 'ArrowDown' && k !== 'ArrowUp') return;
        const items = $$('#outline .ogh, #outline .of:not([tabindex="-1"])').filter((x) => x.offsetParent);
        e.preventDefault();
        const i = items.indexOf(document.activeElement);
        const n = i < 0 ? 0 : clamp(i + (k === 'ArrowDown' ? 1 : -1), 0, items.length - 1);
        items[n].focus(); items[n].scrollIntoView({ block: 'nearest' });
        return;
      }
      e.preventDefault(); moveFocus(k);
    }
  });

  /* ------------------------------------------------------------------ go */
  bindTable();
  const go = () => renderMap(true);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(go); else go();
  window.__table = { S, P, plan, M, G: () => G, picker: () => picker }; // for the test script
})();
