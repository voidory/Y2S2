/* Atlas: one set of reaction glyphs, four arrangements (mechanism, functional group, disconnection, reagent).
   Objects: window.ATLAS.reactions (stage A, or the stub). Content: window.CM2031 (items, lexicon, molecule SVGs).
   Positions: window.LAYOUT (frozen by make_layout.mjs). Built on round 2's Index: palette, type, ticket, question view. */
(function () {
  'use strict';
  const A = window.ATLAS, C = window.CM2031, LAY = window.LAYOUT;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => RM.matches;
  const phone = () => innerWidth <= 760;
  const EASE = 'cubic-bezier(.2,.7,.1,1)', EASE_IO = 'cubic-bezier(.65,0,.35,1)';
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // Anybody's "=" and "≡" are too narrow to read as bonds: set them in the body face
  const bd = (t) => esc(t).replace(/[=≡]/g, (m) => `<span class="bd">${m}</span>`);
  const strip = (h) => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent.replace(/\s+/g, ' ').trim(); };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('atlas4.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('atlas4.' + k, JSON.stringify(v)); } catch (e) { /* private mode: fine */ } },
  };
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  const rng = (seed) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const say = (t) => { const l = $('#live'); l.textContent = ''; requestAnimationFrame(() => { l.textContent = t; }); };
  // chemistry strings from the atlas use plain digits ("NaBH4", "H3O+"); set them as formulae
  const chem = (s) => esc(s).replace(/([A-Za-z\)\]])(\d+)/g, '$1<sub>$2</sub>').replace(/(<\/sub>|[A-Za-z])([+−-])(?=$|[\s,;)])/g, '$1<sup>$2</sup>');

  const SVG = {
    tri: '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 .8 9.4 5 1.5 9.2Z"/></svg>',
    yes: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8.6 6.2 12.6 14 3.4"/></svg>',
    no: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3 13 13M13 3 3 13"/></svg>',
    back: '<svg viewBox="0 0 16 12" width="16" height="12" aria-hidden="true"><path d="M15 6H2M6.5 1.5 2 6l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
    plus: '<svg class="plus" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2V18M2 10H18"/></svg>',
    shaft: '<svg class="shaft" viewBox="0 0 200 14" preserveAspectRatio="none" aria-hidden="true"><path d="M0 7H188"/><path class="hd" d="M200 7 186 1V13Z"/></svg>',
  };

  /* ------------------------------------------------------------------ data */
  const RX = A.reactions;
  const R = Object.fromEntries(RX.map((r) => [r.id, r]));
  const LX = Object.fromEntries(C.lexicon.map((e) => [e.id, e]));
  const ITEM = Object.fromEntries(C.items.map((i) => [i.id, i]));
  const MOL = C.molecules;
  const CHUNK = Object.fromEntries(C.modules[0].chunks.map((c) => [c.id, c]));
  const byId = (arr) => Object.fromEntries((arr || []).map((x) => [x.id, x]));
  const FG = byId(A.fg), SRC = byId(A.sources), SNK = byId(A.sinks), CAT = byId(A.cats), RC = byId(A.reagentClasses), MOT = byId(A.motifs);
  const VIEWS = LAY.views, V = byId(VIEWS);
  const VORDER = ['mech', 'fg', 'dis', 'rea'];
  const hasEx = (r) => !!(r.ex && r.from && r.from.length && r.to && r.to.length);
  // class moves a reaction makes: the substrate's lost group -> the product's gained group, and each partner's lost
  // group -> the same product group (CO2 + RMgX -> acid also says what CO2 becomes). The C–H pseudo-group never counts.
  const moves = (r) => { if (!hasEx(r)) return []; const b = r.to[0], out = [[r.from[0], b]];
    (r.fromPartner || []).forEach((p) => { if (p !== b && p !== 'ch' && !out.some((m) => m[0] === p)) out.push([p, b]); }); return out; };
  const order = Object.fromEntries(RX.map((r, i) => [r.id, i]));
  const code = (r) => (r.chunk || '').split('/')[1] || '';
  const nameHTML = (r) => (LX[r.id] && LX[r.id].nameHTML) || esc(r.name);
  const prov = (r, f) => (r.provisional || []).includes(f);
  // the move a reaction's track makes on the functional-group map: level of its first class out minus first class in.
  // mv: the class-table move (first class in to first class out), which the functional-group tracks draw.
  // tilt: what the glyph shows. The redox change at carbon (dOx, RDKit) where it is computed; where a C–C bond is made or
  // broken dOx is null, and the class move stands in. The two disagree in sign for 16 reactions (Pinnick, NaBH₄ on a
  // keto ester, Birch, …) because the first class in and out are different carbons, so the tilt must not be the class move.
  const lvOf = (id) => (FG[id] && FG[id].ox != null ? FG[id].ox : null);
  const mv = (r) => (hasEx(r) && lvOf(r.from[0]) != null && lvOf(r.to[0]) != null ? lvOf(r.to[0]) - lvOf(r.from[0]) : null);
  const tilt = (r) => (r.dOx != null ? r.dOx : mv(r));
  const PW = LAY.pitch, PAD = LAY.pad, GAPX = LAY.gapx ?? 4, IW = LAY.iw || {};
  const short = (r) => r.short || r.name;
  // two frozen layouts (key open: 960 px of map; key closed: 1240 px); the page uses the widest that fits and stretches it
  const SETS = LAY.sets || { [LAY.ref.w]: LAY.views }, REFS = Object.keys(SETS).map(Number).sort((a, b) => a - b);
  let curRef = REFS[0];
  function useRef(w) {
    const r = [...REFS].reverse().find((x) => x <= w + 0.5) ?? REFS[0];
    if (r === curRef) return false;
    curRef = r; SETS[r].forEach((sv) => Object.assign(V[sv.id], sv));
    VIEWS.forEach((v) => { REF[v.id] = slotsFor(v, { w: v.w || LAY.ref.w, h: v.h }); });
    return true;
  }

  /* ------------------------------------------------------------------ progress (sample, deterministic; in-memory copy) */
  // In the app, mastery comes from its model (window.Y2.state.atlas: reaction id -> {m, n}); opened alone, it is sample data.
  const P = {}, LIVE = window.Y2 && window.Y2.state && window.Y2.state.atlas;
  if (LIVE) RX.forEach((r) => { const x = LIVE[r.id]; P[r.id] = x ? { m: x.m, n: x.n, seen: true } : { m: 0, n: 0, seen: false }; });
  else RX.forEach((r) => {
    const h = hash('atlas:' + r.id), seen = h % 10 < 6;
    P[r.id] = seen ? { m: Math.round(((h >>> 8) % 100) * 0.0085 * 100) / 100, n: 1 + ((h >>> 4) % 7), seen: true } : { m: 0, n: 0, seen: false };
  });
  const groupM = (ids) => { let a = 0, w = 0; ids.forEach((id) => { const mk = R[id].marks || 1; a += P[id].m * mk; w += mk; }); return w ? a / w : 0; };
  const groupMarks = (ids) => ids.reduce((s, id) => s + (R[id].marks || 0), 0);

  /* ------------------------------------------------------------------ state */
  const S = {
    view: VORDER.includes(store.get('view')) ? store.get('view') : 'mech',
    sel: new Set(store.get('sel', []).filter((id) => R[id])),
    order: store.get('order', 'inter'), cap: store.get('cap', 10),
    mode: 'map', session: null, results: null, runs: 0, focus: null,
    key: !store.get('visited', false), // the key column: open on the first visit, closed by default after that
  };
  store.set('visited', true);
  if (LIVE) document.querySelectorAll('.sample').forEach((x) => x.remove());
  const ORD = [
    { id: 'inter', label: 'interleaved', note: 'reactions take turns' },
    { id: 'group', label: 'by group', note: 'in course order' },
    { id: 'weak', label: 'weakest first', note: 'lowest mastery first' },
    { id: 'kind', label: 'by kind', note: 'recall, then translation' },
    { id: 'shuffle', label: 'shuffled', note: 'seeded random' },
  ];
  if (!ORD.some((o) => o.id === S.order)) S.order = 'inter';
  const CAPS = [5, 10, 20, 'all'];
  if (!CAPS.includes(S.cap)) S.cap = 10;
  const KIND = { predict: 'product', reagent: 'reagent', rule: 'explain', translate: 'translate', route: 'route', disconnect: 'disconnect' };

  /* ------------------------------------------------------------------ the glyph: tilt = change in oxidation level, bar = C–C bond made, ring = no example */
  function glyphSVG(r) {
    if (!hasEx(r)) return '<svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="4.2"/></svg>';
    const d = r.mv !== undefined ? r.mv : tilt(r), ang = d == null || d === 0 ? 0 : (d > 0 ? 1 : -1) * (Math.abs(d) >= 2 ? 50 : 28);
    const a = (ang * Math.PI) / 180, L = 13, x0 = 9 - (Math.cos(a) * L) / 2, y0 = 9 + (Math.sin(a) * L) / 2, x1 = 9 + (Math.cos(a) * L) / 2, y1 = 9 - (Math.sin(a) * L) / 2;
    const ux = Math.cos(a), uy = -Math.sin(a), hx = x1 - ux * 4.6, hy = y1 - uy * 4.6, nx = -uy * 3, ny = ux * 3;
    const head = `<path class="hd${d == null ? ' open' : ''}" d="M${x1.toFixed(2)} ${y1.toFixed(2)}L${(hx + nx).toFixed(2)} ${(hy + ny).toFixed(2)}L${(hx - nx).toFixed(2)} ${(hy - ny).toFixed(2)}Z"/>`;
    const shaft = `<path d="M${x0.toFixed(2)} ${y0.toFixed(2)}L${(x1 - ux * 3).toFixed(2)} ${(y1 - uy * 3).toFixed(2)}"/>`;
    const mx = 9 - ux * 1.5, my = 9 - uy * 1.5, bar = r.cc ? `<path d="M${(mx + nx * 1.45).toFixed(2)} ${(my + ny * 1.45).toFixed(2)}L${(mx - nx * 1.45).toFixed(2)} ${(my - ny * 1.45).toFixed(2)}"/>` : '';
    return `<svg viewBox="0 0 18 18" aria-hidden="true">${shaft}${bar}${head}</svg>`;
  }
  function glyphLabel(r) {
    const p = P[r.id];
    const d = tilt(r);
    return `${r.name}. ${hasEx(r) ? (d > 0 ? 'an oxidation, ' + d + ' level' + (d > 1 ? 's' : '') : d < 0 ? 'a reduction, ' + -d + ' level' + (d < -1 ? 's' : '') : d === 0 ? 'no change in oxidation level' : 'no level for one of its classes') + (r.cc ? ', C–C bond made' : '') : 'no example reaction'}. ${p.seen ? 'Mastery ' + Math.round(p.m * 100) + '%' : 'Not practiced yet'}.`;
  }
  const GL = {};
  function makeGlyphs() {
    RX.forEach((r) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'gl'; b.dataset.r = r.id; b.dataset.act = 'glyph';
      b.style.setProperty('--m', P[r.id].m);
      b.innerHTML = glyphSVG(r) + `<span class="nm">${esc(short(r)).replace(/ \+ /g, '<span class="op">+</span>')}</span>`;
      if (IW[r.id]) b.style.width = IW[r.id] + 'px';
      b.setAttribute('aria-label', glyphLabel(r));
      b.setAttribute('aria-pressed', S.sel.has(r.id));
      if (S.sel.has(r.id)) b.classList.add('on');
      GL[r.id] = b;
    });
  }

  /* ------------------------------------------------------------------ geometry: reference units -> px */
  // x stretches to the box (never below the reference: the key column closes first); y stretches to fill a short view
  // and stays 1 for a tall one, which then scrolls
  function geo(v, box) {
    const sx = box.w / (v.w || LAY.ref.w), sy = v.h <= box.h ? Math.min(box.h / v.h, 1.3) : 1;
    return { sx, sy, X: (x) => x * sx, Y: (y) => y * sy };
  }
  // item positions (top-left of each glyph + label) for every reaction placed in view v: the packing rule of
  // make_layout.mjs (left to right, wrap before the right padding), run on the stretched box
  function slotsFor(v, box) {
    const g = geo(v, box), out = {}, pad = v.pad ?? PAD;
    for (const [gid, gr] of Object.entries(v.groups)) {
      if (!gr.members.length || !gr.box) continue;
      const bx = g.X(gr.box.x), by = g.Y(gr.box.y), bw = g.X(gr.box.w);
      // make_layout's packing: table cells stack one item per line; trays and wide cells flow with a wide gap
      const stack = v.stack && !gr.flow, G = stack ? (v.gapx ?? GAPX) : (v.gapf ?? v.gapx ?? GAPX);
      const ids = gr.members.filter((id) => v.place[id] === gid);
      if (stack) { // aligned columns: column width = the widest item at the reference width; the stretch spreads the columns
        const cw = Math.max(18, ...ids.map((id) => IW[id] || 18)), k = Math.max(1, Math.floor((gr.box.w - 2 * pad + G) / (cw + G)));
        ids.forEach((id, i) => { out[id] = { x: bx + pad + (i % k) * g.X(cw + G), y: by + pad + Math.floor(i / k) * PW, g: gid, w: IW[id] || 18 }; });
        continue;
      }
      // wrap where make_layout wrapped (reference units), so the reserved lines match; the stretch only widens gaps
      let x = pad, y = pad;
      ids.forEach((id) => {
        const w = IW[id] || 18;
        if (x > pad && x + w > gr.box.w - pad + 0.01) { x = pad; y += PW; }
        out[id] = { x: bx + pad + g.X(x - pad), y: by + y, g: gid, w }; x += w + G;
      });
    }
    return out;
  }
  const scalePath = (d, g) => { let i = 0; return d.replace(/-?\d+(\.\d+)?/g, (n) => (i++ % 2 === 0 ? g.X(+n) : g.Y(+n)).toFixed(1)); };

  /* ------------------------------------------------------------------ map: desktop (frozen layout) */
  const mapBox = () => {
    const m = $('#map'), s = $('.stage'), cs = getComputedStyle(m);
    return { w: s ? s.clientWidth : m.clientWidth, h: m.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) };
  };
  // size the stage for a view: pick the reference layout by width, then height = the view's (scrolls when taller)
  function fitStage(vid) {
    const st = $('.stage'); if (!st) return;
    useRef(mapBox().w);
    const v = V[vid], g = geo(v, mapBox());
    st.style.height = (v.h * g.sy).toFixed(0) + 'px';
    const hh = (v.head || 0) * g.sy, hd = $('.heads', st); if (hd) hd.style.height = hh.toFixed(0) + 'px';
    // focus and scrollIntoView stop below the sticky head, not under it
    $('#map').style.scrollPaddingTop = (hh + 8).toFixed(0) + 'px';
  }
  function groupState(gid, v = V[S.view]) {
    const gr = v.groups[gid]; if (!gr) return { cls: '', m: 0 };
    const mem = gr.members, n = mem.filter((id) => S.sel.has(id)).length;
    return { cls: !mem.length ? 'empty' : n === mem.length ? 'on' : n ? 'part' : '', m: groupM(mem), n: mem.length };
  }
  function labHTML(mk, v, g) {
    const st = mk.g ? groupState(mk.g, v) : { cls: '', m: 0 };
    const tag = mk.g ? 'button' : 'span';
    const tr = mk.a === 'middle' ? 'translate(-50%, 0)' : mk.a === 'end' ? 'translate(-100%, 0)' : 'none';
    let wd = '';
    if (mk.c.includes('rch') || mk.c.includes('brkl')) {
      const all = Object.values(v.groups).filter((x) => x && (mk.c.includes('rch') ? true : true));
      const max = Math.max(1, ...v.marks.filter((m) => m.g && m.c === mk.c).map((m) => groupMarks(v.groups[m.g].members)));
      wd = `--wd:${(groupMarks(v.groups[mk.g].members) / max).toFixed(3)};`;
      void all;
    }
    const n = mk.g && st.n != null && /rowh|colh|rch|tierh|bandh|detc/.test(mk.c) ? `<span class="n">${st.n}</span>` : '';
    const maxw = mk.c.includes('vert') ? '' : `max-width:${Math.max(40, g.X(mk.w || 200) + 6).toFixed(0)}px;` + (mk.sub ? `width:${g.X(mk.w).toFixed(0)}px;` : '');
    const sub = mk.sub ? `<span class="sub">${esc(mk.sub)}</span>` : '';
    return `<${tag} ${tag === 'button' ? 'type="button" data-act="group" ' : ''}class="lab ${mk.c} ${st.cls}" ${mk.g ? `data-g="${esc(mk.g)}"` : ''} style="left:${g.X(mk.x).toFixed(1)}px;top:${g.Y(mk.y).toFixed(1)}px;transform:${tr};--m:${st.m.toFixed(3)};${wd}${maxw}" ${mk.title ? `title="${esc(mk.title)}"` : ''}${mk.g ? ` aria-label="${esc(groupAria(mk.g, v))}"` : ''}>${bd(mk.s)}${n}${sub}</${tag}>`;
  }
  function groupAria(gid, v) {
    const gr = v.groups[gid], st = groupState(gid, v);
    return `${gr.name}: ${gr.members.length ? gr.members.length + ' reaction' + (gr.members.length === 1 ? '' : 's') + (st.cls === 'on' ? ', selected' : st.cls === 'part' ? ', partly selected' : '') : 'nothing in this course sits here'}`;
  }
  // one view's drawing, in two layers: the body (rules, labels, cell hit areas) and the head (column heads, brackets,
  // band legend), which sticks to the top of the map while the body scrolls under it
  function buildLayer(vid) {
    const v = V[vid], box = mapBox(), g = geo(v, box);
    const parts = { 0: { svg: '', labs: '' }, 1: { svg: '', labs: '' } };
    for (const mk of v.marks) {
      const P2 = parts[mk.hd ? 1 : 0];
      if (mk.t === 'line') P2.svg += `<line class="${mk.c}" x1="${g.X(mk.x1).toFixed(1)}" y1="${g.Y(mk.y1).toFixed(1)}" x2="${g.X(mk.x2).toFixed(1)}" y2="${g.Y(mk.y2).toFixed(1)}"/>`;
      else if (mk.t === 'bracket') { const x1 = g.X(mk.x1), x2 = g.X(mk.x2), y = g.Y(mk.y); P2.svg += `<path class="brk" d="M${x1} ${y + 6}V${y}H${x2}V${y + 6}"/>`; }
      else if (mk.t === 'vbracket') { const x = g.X(mk.x), y1 = g.Y(mk.y1), y2 = g.Y(mk.y2); P2.svg += `<path class="brk" d="M${x + 6} ${y1}H${x}V${y2}H${x + 6}"/>`; }
      else if (mk.t === 'text') P2.labs += labHTML(mk, v, g);
      else if (mk.t === 'motif') {
        const st = groupState(mk.g, v);
        P2.labs += `<button type="button" data-act="group" data-g="${esc(mk.g)}" class="motif ${st.cls}${v.groups[mk.g].members.length ? '' : ' empty'}" style="left:${g.X(mk.x).toFixed(1)}px;top:${g.Y(mk.y).toFixed(1)}px;width:${g.X(mk.w).toFixed(1)}px;--m:${st.m.toFixed(3)}" aria-label="${esc(groupAria(mk.g, v))}" title="${esc(mk.name || mk.s)}"><span class="hl"><span class="nm">${bd(mk.s)}</span>${mk.glyph ? `<span class="sc">${esc(mk.glyph)}</span>` : ''}</span>${mk.line ? `<span class="ln">${mk.line}</span>` : ''}</button>`;
      }
    }
    let hits = '';
    for (const [gid, gr] of Object.entries(v.groups)) {
      if (!gr.box) continue;
      const st = groupState(gid, v);
      hits += `<div class="hit ${st.cls}" data-act="group" data-g="${esc(gid)}" style="left:${g.X(gr.box.x).toFixed(1)}px;top:${g.Y(gr.box.y).toFixed(1)}px;width:${g.X(gr.box.w).toFixed(1)}px;height:${g.Y(gr.box.h).toFixed(1)}px">${gr.members.length ? '' : '<span class="gap">nothing in this course sits here</span>'}</div>`;
    }
    const H = (v.h * g.sy).toFixed(0), HH = ((v.head || 0) * g.sy).toFixed(0);
    const L = document.createElement('div'); L.className = 'vl'; L.dataset.v = vid;
    L.innerHTML = `<svg class="rules" width="${box.w}" height="${H}" aria-hidden="true">${parts[0].svg}</svg><div class="hits">${hits}</div><div class="labs">${parts[0].labs}</div>`;
    const Hd = document.createElement('div'); Hd.className = 'vhd'; Hd.dataset.v = vid;
    Hd.innerHTML = `<svg class="rules" width="${box.w}" height="${HH}" aria-hidden="true">${parts[1].svg}</svg><div class="labs">${parts[1].labs}</div>`;
    L.head = Hd;
    return L;
  }
  function placeGlyphsDesktop(vid) {
    const v = V[vid], slots = slotsFor(v, mapBox()), layer = $('.slots');
    layer.innerHTML = '';
    RX.forEach((r) => {
      const s = slots[r.id]; if (!s) return;
      const d = document.createElement('div'); d.className = 'slot'; d.style.left = s.x.toFixed(1) + 'px'; d.style.top = s.y.toFixed(1) + 'px';
      d.appendChild(GL[r.id]); layer.appendChild(d);
    });
  }

  /* ------------------------------------------------------------------ map: phone (a list form of the same groups) */
  function buildList(vid) {
    const v = V[vid];
    const ul = document.createElement('ul'); ul.className = 'plist'; ul.dataset.v = vid;
    ul.innerHTML = v.list.map((row) => {
      const hs = row.g ? groupState(row.g, v) : { cls: '', m: 0 };
      const items = row.items.map((it) => {
        const gid = it.g, gr = v.groups[gid]; if (!gr) return '';
        const st = groupState(gid, v);
        if (!gr.members.length && /^edge:/.test(gid)) return '';
        return `<li class="pl${gr.members.length ? '' : ' empty-line'}"><button type="button" class="lb ${st.cls}" data-act="group" data-g="${esc(gid)}" style="--m:${st.m.toFixed(3)}" aria-label="${esc(groupAria(gid, v))}">${bd(it.label)}</button><span class="gs" data-slots="${esc(gid)}">${gr.members.filter((id) => v.place[id] === gid).map((id) => `<span class="slot" data-slot="${id}"></span>`).join('')}</span></li>`;
      }).join('');
      return `<li>${row.g ? `<button type="button" class="ph ${hs.cls}" data-act="group" data-g="${esc(row.g)}" style="--m:${hs.m.toFixed(3)}" aria-label="${esc(groupAria(row.g, v))}">${bd(row.head)}</button>` : `<p class="ph">${bd(row.head)}</p>`}<ul class="plist2" style="list-style:none;margin:0;padding:0">${items}</ul></li>`;
    }).join('');
    return ul;
  }
  function placeGlyphsPhone(ul) {
    $$('[data-slot]', ul).forEach((s) => s.appendChild(GL[s.dataset.slot]));
  }

  /* ------------------------------------------------------------------ render + switch (FLIP: every glyph flies to its new place) */
  function renderMap() {
    const map = $('#map');
    map.innerHTML = '<div class="stage"><div class="heads"></div><svg class="tracks" aria-hidden="true"></svg><div class="layers"></div><div class="slots"></div></div>';
    if (phone()) {
      const st = $('.stage'); st.innerHTML = '';
      const ul = buildList(S.view); st.appendChild(ul); placeGlyphsPhone(ul);
    } else {
      fitStage(S.view);
      const L = buildLayer(S.view); $('.layers').appendChild(L); $('.heads').appendChild(L.head);
      placeGlyphsDesktop(S.view);
    }
    renderViews(); readIdle(); tracks(null);
  }
  // the key column opened or closed, or the window resized: same view, new width; the glyphs glide to their new places
  function relayout() {
    if (S.mode === 'q') return;
    if (S.mode === 'routes') { if (window.__atlasRoutes) window.__atlasRoutes.render(false); return; }
    const first = {}; RX.forEach((r) => { const b = GL[r.id]; if (b.isConnected) first[r.id] = b.getBoundingClientRect(); });
    const top = $('#map').scrollTop;
    renderMap(); refreshSel(S.mode !== 'results');
    $('#map').scrollTop = top;
    if (!reduced() && !phone()) flip(first, S.view, 420);
  }
  function renderViews() {
    $('#views').innerHTML = '<span class="lead">Arrange by</span>' + VORDER.map((id, i) => `<button type="button" role="tab" class="vw" data-act="view" data-v="${id}" aria-selected="${id === S.view && S.mode !== 'routes'}" style="--m:${id === S.view && S.mode !== 'routes' ? 1 : 0.15}">${esc(V[id].word)}<span class="k" aria-hidden="true">${i + 1}</span></button>`).join('<span class="sl" aria-hidden="true">/</span>')
      + `<span class="sl" aria-hidden="true">·</span><button type="button" role="tab" class="vw rtab" data-act="routes" aria-selected="${S.mode === 'routes'}" style="--m:${S.mode === 'routes' ? 1 : 0.15}">routes<span class="k" aria-hidden="true">5</span></button>`;
  }
  let switching = false;
  function setView(vid) {
    if (vid === S.view || switching || S.mode !== 'map') return;
    const from = S.view; S.view = vid; store.set('view', vid);
    $$('.vw').forEach((b) => { const on = b.dataset.v === vid; b.setAttribute('aria-selected', on); b.style.setProperty('--m', on ? 1 : 0.15); });
    const first = {}; RX.forEach((r) => { const b = GL[r.id]; if (b.isConnected) first[r.id] = b.getBoundingClientRect(); });
    const stage = $('.stage');
    if (phone()) {
      const map = $('#map'), top = map.scrollTop;
      stage.innerHTML = ''; const ul = buildList(vid); stage.appendChild(ul); placeGlyphsPhone(ul);
      map.scrollTop = Math.min(top, map.scrollHeight);
      if (!reduced()) $$('.ph, .lb', ul).forEach((x) => x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, delay: 380, fill: 'backwards' }));
    } else {
      const old = $('.layers .vl'), oldH = $('.heads .vhd');
      fitStage(vid); $('#map').scrollTop = 0;
      const nl = buildLayer(vid);
      $('.layers').appendChild(nl); $('.heads').appendChild(nl.head);
      placeGlyphsDesktop(vid);
      if (reduced()) { old.remove(); if (oldH) oldH.remove(); }
      else {
        [old, oldH].forEach((o) => { if (!o) return; o.style.pointerEvents = 'none'; o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: 'linear', fill: 'forwards' }).onfinish = () => o.remove(); });
        [nl, nl.head].forEach((o) => o.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, delay: 480, easing: 'linear', fill: 'backwards' }));
      }
    }
    if (!reduced()) flip(first, vid);
    tracks(null, true);
    readIdle(true);
    say(`Arranged by ${V[vid].word}. ${V[vid].axes[0]}`);
    switching = true; setTimeout(() => { switching = false; }, reduced() ? 0 : 880);
    void from;
  }
  function flip(first, vid, dur = 560) {
    const v = V[vid], vh = innerHeight;
    // stagger by destination group, in reading order of the new view
    const last = {}; RX.forEach((r) => { if (GL[r.id].isConnected) last[r.id] = GL[r.id].getBoundingClientRect(); });
    const gpos = {}; Object.entries(last).forEach(([id, rc]) => { const g = v.place[id]; if (!gpos[g] || rc.top * 4000 + rc.left < gpos[g]) gpos[g] = Math.round(rc.top / 8) * 8 * 4000 + rc.left; });
    const gr = Object.keys(gpos).sort((a, b) => gpos[a] - gpos[b]), rank = Object.fromEntries(gr.map((g, i) => [g, i])), n = Math.max(1, gr.length - 1);
    Object.entries(last).forEach(([id, b]) => {
      const a = first[id]; if (!a) { GL[id].animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 500, fill: 'backwards' }); return; }
      const dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
      if ((a.bottom < -vh * 0.5 || a.top > vh * 1.5) && (b.bottom < -vh * 0.5 || b.top > vh * 1.5)) return; // phone: far off screen, jump
      GL[id].animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: dur, delay: 60 + (rank[v.place[id]] / n) * 240 * (dur / 560), easing: EASE, fill: 'backwards' });
    });
  }

  /* ------------------------------------------------------------------ functional-group tracks: glyph -> the class it makes (run time) */
  let trackHov = null;
  function tracks(hov = trackHov, fade = false) {
    trackHov = hov;
    const t = $('.stage svg.tracks'); if (!t) return;
    if (S.view !== 'fg' || phone()) { t.innerHTML = ''; return; }
    const v = V.fg, box = mapBox(), g = geo(v, box), slots = slotsFor(v, box);
    t.setAttribute('width', box.w); t.setAttribute('height', $('.stage').clientHeight);
    const lab = {}; v.marks.forEach((m) => { if (m.t === 'text' && m.g && m.g.startsWith('node:')) lab[m.g.slice(5)] = { x: g.X(m.x) + g.X(m.w) / 2 - 4, y: g.Y(m.y) + 10, hw: g.X(m.w) / 2 + 2 }; });
    const one = (id, cls) => {
      const r = R[id], s = slots[id], b = r && hasEx(r) && lab[r.to[0]]; if (!s || !b) return '';
      const ax = s.x + 9, ay = s.y + 9, sw = clamp(1 + (r.marks || 0) * 0.2, 1, 2.6).toFixed(2);
      let d;
      if (r.from[0] === r.to[0]) d = `M${ax - 4} ${ay - 10}C${ax - 22} ${ay - 40} ${ax + 22} ${ay - 40} ${ax + 4} ${ay - 10}`;
      else {
        const dx = b.x - ax, dy = b.y - ay, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
        const cut = Math.min(Math.abs(ux) > 1e-3 ? b.hw / Math.abs(ux) : 1e9, Math.abs(uy) > 1e-3 ? 13 / Math.abs(uy) : 1e9) + 3;
        const sx = ax + ux * 11, sy = ay + uy * 11, ex = b.x - ux * cut, ey = b.y - uy * cut;
        if (!r.cc) d = `M${sx.toFixed(1)} ${sy.toFixed(1)}L${ex.toFixed(1)} ${ey.toFixed(1)}`;
        else { let px = -uy, py = ux; if (py > 0) { px = -px; py = -py; } const bu = Math.max(16, L * 0.2); d = `M${sx.toFixed(1)} ${sy.toFixed(1)}Q${((sx + ex) / 2 + px * bu).toFixed(1)} ${((sy + ey) / 2 + py * bu).toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`; }
      }
      return `<path class="tk ${cls}" d="${d}" style="stroke-width:${sw}px" marker-end="url(#tkh-${cls})"/>`;
    };
    const sel = RX.filter((r) => S.sel.has(r.id) && r.id !== hov).map((r) => one(r.id, 'sel')).join('');
    t.innerHTML = `<defs>${['sel', 'hov'].map((c) => `<marker id="tkh-${c}" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="9" markerHeight="9" orient="auto"><path class="tkh ${c}" d="M0 0 10 5 0 10Z"/></marker>`).join('')}</defs>${sel}${hov ? one(hov, 'hov') : ''}`;
    if (fade && !reduced()) t.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, delay: 620, fill: 'backwards' });
  }

  /* ------------------------------------------------------------------ selection (a set of reaction ids; persists across views) */
  function refreshSel(idle = true) {
    const v = V[S.view];
    RX.forEach((r) => { const b = GL[r.id], on = S.sel.has(r.id); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    $$('[data-g]', $('#map')).forEach((el) => {
      const gid = el.dataset.g, st = groupState(gid, v);
      if (el.matches('path.edge, path.edge.cc')) { el.classList.toggle('on', st.cls === 'on'); return; }
      if (el.matches('path.ehit')) return;
      el.classList.remove('on', 'part'); if (st.cls === 'on' || st.cls === 'part') el.classList.add(st.cls);
      if (el.getAttribute('aria-label') != null) el.setAttribute('aria-label', groupAria(gid, v));
    });
    store.set('sel', [...S.sel]);
    tracks();
    if (S.mode === 'results') endResults(false);
    updateTicket(); if (idle) readIdle(true);
  }
  function toggleGlyph(id) {
    const on = !S.sel.has(id); on ? S.sel.add(id) : S.sel.delete(id);
    refreshSel(false); readGlyph(id);
    say(`${R[id].name} ${on ? 'added' : 'removed'}. ${ticketText()}`);
  }
  function toggleGroup(gid) {
    const v = V[S.view], gr = v.groups[gid]; if (!gr) return;
    if (!gr.members.length) {
      const el = $(`#map [data-g="${CSS.escape(gid)}"]:not(path)`); if (el) { el.classList.remove('refuse'); void el.offsetWidth; el.classList.add('refuse'); }
      readGroup(gid); say(`${gr.name}: nothing in this course sits here.`); return;
    }
    const all = gr.members.every((id) => S.sel.has(id));
    gr.members.forEach((id) => (all ? S.sel.delete(id) : S.sel.add(id)));
    refreshSel(false); readGroup(gid);
    if (!all && !reduced()) gr.members.forEach((id, i) => GL[id].animate([{ transform: 'scale(.4)' }, { transform: 'none' }], { duration: 300, delay: i * 24, easing: EASE }));
    say(`${all ? 'Removed' : 'Added'} ${gr.name}. ${ticketText()}`);
  }

  /* ------------------------------------------------------------------ readout: where a reaction sits in every view */
  function whereText(r, vid) {
    const pv = (f) => (prov(r, f) ? ' <span class="pv">· provisional</span>' : '');
    if (vid === 'mech') {
      if (r.source && r.sink && SRC[r.source] && SNK[r.sink]) return `${esc(SRC[r.source].name)} → ${esc(SNK[r.sink].name)}${pv('source')}`;
      return `${esc((CAT[r.cat] || {}).name || 'not filed')}: no single source and sink${pv('cat')}`;
    }
    if (vid === 'fg') {
      if (!hasEx(r)) return 'no example, so no class change';
      const lv = (f) => (lvOf(f) == null ? '' : ` <span class="lv">${lvOf(f)}</span>`);
      return `${r.from.map((f) => esc(FG[f] ? FG[f].short : f) + lv(f)).join(' + ')} → ${r.to.map((f) => esc(FG[f] ? FG[f].short : f) + lv(f)).join(' + ')}${r.cc ? '; C–C made' : ''}${pv('from')}`;
    }
    if (vid === 'dis') {
      if (!hasEx(r)) return 'no example, so no product to read';
      return `${r.motif && MOT[r.motif] ? esc(MOT[r.motif].name) : r.cc ? 'C–C made, no listed motif' : 'functional group change only'}${pv('motif')}`;
    }
    const g = V.rea.groups[V.rea.place[r.id]];
    return `${esc(r.reagentClass && RC[r.reagentClass] ? RC[r.reagentClass].name : 'not classed')}${g ? ', ' + esc(g.name.split(' at ')[1] || '') : ''}${pv('reagentClass')}`;
  }
  const REF = {}; VIEWS.forEach((v) => { REF[v.id] = slotsFor(v, { w: v.w || LAY.ref.w, h: v.h }); });
  // a small multiple: every reaction as a dot at its reference place; the subject filled; a group framed
  function miniMap(vid, { me = [], pick = null, frame = null, w = 124, cls = '' } = {}) {
    // tall views are squeezed vertically (at most 0.62 of the width): a map of where, not a picture
    const v = V[vid], k = w / (v.w || LAY.ref.w), ky = Math.min(k, (w * 0.62) / v.h), h = Math.max(30, Math.round(v.h * ky)), S2 = REF[vid];
    const mine = new Set(me);
    let s = `<svg class="${cls}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">`;
    const rect = (b, c, d) => `<rect class="${c}" x="${(b.x0 * k - d).toFixed(1)}" y="${(b.y0 * ky - d).toFixed(1)}" width="${((b.x1 - b.x0) * k + 2 * d).toFixed(1)}" height="${((b.y1 - b.y0) * ky + 2 * d).toFixed(1)}"/>`;
    if (frame && v.groups[frame]) { const b = groupBounds(vid, frame); if (b) s += rect(b, 'mf', 3); }
    if (pick && v.groups[pick]) { const b = groupBounds(vid, pick); if (b) s += rect(b, 'pk', 4); }
    for (const [id, p] of Object.entries(S2)) {
      const on = mine.has(id), sz = on ? 6 : 2.4;
      s += `<rect class="${on ? 'me' : 'd'}" x="${(p.x * k + 9 * k - sz / 2).toFixed(1)}" y="${(p.y * ky + 9 * ky - sz / 2).toFixed(1)}" width="${sz}" height="${sz}"/>`;
    }
    return s + '</svg>';
  }
  function groupBounds(vid, gid) {
    const v = V[vid], gr = v.groups[gid];
    if (gr.box) return { x0: gr.box.x, y0: gr.box.y, x1: gr.box.x + gr.box.w, y1: gr.box.y + gr.box.h };
    if (gr.bead) return { x0: gr.bead.x - 14, y0: gr.bead.y - 14, x1: gr.bead.x + 14, y1: gr.bead.y + 14 };
    const pts = gr.members.map((id) => REF[vid][id]).filter(Boolean);
    if (!pts.length) { const mk = v.marks.find((m) => m.g === gid); return mk ? { x0: mk.x - 10, y0: mk.y, x1: mk.x + 10, y1: mk.y + 14 } : null; }
    return { x0: Math.min(...pts.map((p) => p.x)), y0: Math.min(...pts.map((p) => p.y)), x1: Math.max(...pts.map((p) => p.x)) + 18, y1: Math.max(...pts.map((p) => p.y)) + 18 };
  }
  function molsSmall(smiles, maxW, maxH) {
    const svgs = smiles.map((s) => MOL[s]).filter(Boolean);
    if (!svgs.length) return '';
    const dims = svgs.map((s) => s.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).slice(1).map(Number));
    const k = Math.min(maxH / Math.max(...dims.map((d) => d[1])), maxW / dims.reduce((a, d) => a + d[0], 0), 0.9);
    return svgs.map((s, i) => s.replace(/width="([\d.]+)" height="([\d.]+)"/, `width="${(dims[i][0] * k).toFixed(1)}" height="${(dims[i][1] * k).toFixed(1)}"`)).join('<span class="plus">+</span>');
  }
  function provLine(r) {
    const f = (r.provisional || []).filter((x) => ['source', 'sink', 'cat', 'reagentClass', 'motif', 'from', 'to', 'dOx', 'cc'].includes(x));
    const stub = (r.flags || []).includes('stub');
    const basis = r.notesRef ? (r.filingBasis === 'textbook' ? `Mechanism and reagent class: textbook (the notes show no mechanism). ` : `Mechanism and reagent class from the notes, ${esc(r.notesRef)}. `) : '';
    return `<p class="sm">${basis}${f.length ? 'Filed by Claude, provisional: ' + esc(f.map((x) => ({ reagentClass: 'reagent class', cat: 'category', dOx: 'redox count', cc: 'C–C', from: 'classes in', to: 'classes out' }[x] || x)).join(', ')) + '.' : ''}${stub ? ' Stub tags (stage A not in yet).' : ''}${(r.flags || []).some((x) => /^axis:/.test(x)) ? ' Flagged: this move between levels on the functional-group map is not the redox change at carbon.' : ''}</p>`;
  }
  function readGlyph(id) {
    const r = R[id], lx = LX[id], p = P[id], el = $('#read'); el.classList.remove('idle');
    S.focus = id;
    const rxs = lx && lx.r && lx.r.length ? `<div class="rxs" aria-hidden="true">${molsSmall(lx.r, 100, 58)}<span class="ar2"><span>${lx.above || ''}</span><svg viewBox="0 0 60 8" preserveAspectRatio="none"><path d="M0 4H54"/><path class="hd" d="M60 4 53 0.5V7.5Z"/></svg></span>${molsSmall(lx.p, 100, 58)}</div>` : `<p class="none">No example reaction: an explain-type entry.</p>`;
    el.innerHTML = `<h2 style="--m:${p.m}">${nameHTML(r)}<span class="c">${esc(code(r))}</span></h2>
      <p class="sm">${p.seen ? 'Mastery ' + Math.round(p.m * 100) + '% · ' + p.n + ' attempts' : 'Not practiced yet'} · ${(r.items || []).length} drill item${(r.items || []).length === 1 ? '' : 's'}${S.sel.has(id) ? ' · <b>selected</b>' : ''}</p>
      ${rxs}
      <div class="mults">${VORDER.map((vid) => `<div class="mult${vid === S.view ? ' cur' : ''}">${miniMap(vid, { me: [id] })}<span class="cap"><b>${esc(V[vid].word)}</b>${whereText(r, vid)}</span></div>`).join('')}</div>
      ${provLine(r)}${dataNotes((r.flags || []).filter((x) => x !== 'stub' && !/^(dOx|axis:)/.test(x)).map((x) => x.replace(/^stub: /, '').replace(/\.?$/, '.')).join(' '))}`;
    $$('.gl.hov').forEach((g) => g.classList.remove('hov'));
    peek(`<b>${nameHTML(r)}</b><span>${whereText(r, S.view)}</span><span class="q">${p.seen ? Math.round(p.m * 100) + '%' : 'not practiced'}</span>`);
  }
  function readGroup(gid) {
    const v = V[S.view], gr = v.groups[gid], el = $('#read'); if (!gr) return; el.classList.remove('idle');
    const mem = gr.members, sel = mem.filter((id) => S.sel.has(id)).length;
    el.innerHTML = `<h2 style="--m:${groupM(mem).toFixed(3)}">${esc(gr.name)}</h2>
      ${gr.what ? `<p class="sm">${esc(gr.what)}</p>` : ''}
      ${mem.length ? `<p>${mem.length} reaction${mem.length === 1 ? '' : 's'} · ${Math.round(groupMarks(mem))} marks · mastery ${Math.round(groupM(mem) * 100)}%${sel ? ` · ${sel} selected` : ''}</p>
        <div class="mults">${VORDER.filter((x) => x !== S.view).map((vid) => `<div class="mult">${miniMap(vid, { me: mem })}<span class="cap"><b>${esc(V[vid].word)}</b>where these land</span></div>`).join('')}</div>
        <p class="sm">Tap to ${sel === mem.length ? 'remove them from' : 'add them to'} the session.</p>` : '<p class="none">Nothing in this course sits here. The gap is shown, not hidden.</p>'}${dataNotes(gr.notes)}`;
    peek(`<b>${esc(gr.name)}</b><span>${mem.length ? mem.length + ' reaction' + (mem.length === 1 ? '' : 's') + ' · ' + Math.round(groupMarks(mem)) + ' marks' : 'nothing in this course sits here'}</span>${gr.line ? `<span>${gr.line}</span>` : ''}`);
  }
  // how a tag was computed (SMARTS, atom maps, what the code counts): kept, but behind a disclosure, not in the chemistry
  const dataNotes = (t) => (t ? `<details class="dn"><summary>data notes</summary><p class="sm">${esc(t)}</p></details>` : '');
  // with the key column closed, the top line names what the pointer is on
  function peek(html) { const p = $('#peek'); if (p) p.innerHTML = html || ''; }
  function setKey(on, quiet) {
    S.key = on; $('#app').classList.toggle('keyoff', !on);
    const b = $('#keyt'); if (b) { b.setAttribute('aria-expanded', on); b.textContent = on ? 'close key' : 'key'; }
    if (!quiet) { relayout(); say(on ? 'Key open: axes, glyphs and the queue.' : 'Key closed: the map takes the width.'); }
  }
  function keyHTML() {
    const k = (r, t) => `<span>${glyphSVG(r)}</span><span>${t}</span>`;
    const g = (m, cc) => ({ ex: 1, from: [1], to: [1], mv: m, cc });
    return `<div class="key">${k(g(1), 'tilts up: an oxidation at carbon (steeper: 2 or more levels)')}${k(g(-1), 'tilts down: a reduction. Where a C–C bond is made or broken: the move between class levels')}${k(g(0, true), 'cross-bar: a C–C bond is made')}${k({}, 'ring: no example reaction')}<span class="inv">${glyphSVG(g(0))}</span><span>selected · stroke weight = mastery</span></div>`;
  }
  let idleT = 0;
  function readIdle(soon) {
    clearTimeout(idleT);
    const go = () => {
      if (S.mode === 'routes') return;
      if (S.mode === 'results') return readResults();
      const v = V[S.view], el = $('#read'), pl = plan(); el.classList.add('idle');
      S.focus = null; peek('');
      const q = pl.qs.length ? `<p class="hd2">Next in the session</p><ol class="queue" id="queue">${queueHTML(pl.qs)}</ol>` : '';
      el.innerHTML = `<ul class="ax">${v.axes.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>${pl.qs.length ? '' : keyHTML()}${q}
        ${A.stub ? '<p class="sm">Running on a stub of the atlas (13 lexicon entries, stub tags) until stage A lands.</p>' : ''}`;
      fitQueue();
    };
    if (soon) idleT = setTimeout(go, 0); else go();
  }
  function fitQueue() {
    const q = $('#queue'), el = $('#read'); if (!q) return;
    const lis = $$('li', q); let i = lis.length - 1;
    while (i > 0 && el.scrollHeight > el.clientHeight + 1) { lis[i].remove(); i--; }
  }
  function queueHTML(qs, res) {
    return qs.slice(0, 14).map((q, i) => {
      const r = R[q.r], mk = res ? `<span>${res[i] ? SVG.yes : SVG.no}</span>` : '';
      return `<li data-k="${q.key}" style="--m:${P[q.r].m}"><span class="i">${i + 1}</span><span class="n">${mk} ${esc(r.name)}</span><span class="k">${KIND[q.k]}</span></li>`;
    }).join('') + (qs.length > 14 ? `<li class="more">+${qs.length - 14} more</li>` : '');
  }

  window.__atlasParts = { moves, A, C, LAY, R, RX, LX, ITEM, MOL, CHUNK, FG, SRC, SNK, CAT, RC, MOT, V, VORDER, P, S, ORD, CAPS, KIND, SVG, GL,
    setKey, relayout, peek, dataNotes, short,
    $, $$, esc, bd, strip, clamp, wait, store, hash, rng, say, chem, reduced, phone, EASE, EASE_IO, hasEx, mv, lvOf, order, code, nameHTML, prov, groupM, groupMarks,
    glyphSVG, glyphLabel, makeGlyphs, tracks, renderMap, setView, refreshSel, toggleGlyph, toggleGroup, readGlyph, readGroup, readIdle, whereText, miniMap, groupBounds, REF, queueHTML, molsSmall, provLine, geo, slotsFor, scalePath, fitQueue };
  // part 2 (proto2.js) adds the ticket, sessions, drills and results, and starts the page
  function plan() { return window.__atlasPlan ? window.__atlasPlan() : { qs: [], all: [] }; }
  function ticketText() { return window.__atlasTicketText ? window.__atlasTicketText() : ''; }
  function updateTicket() { if (window.__atlasUpdateTicket) window.__atlasUpdateTicket(); }
  function endResults(r) { if (window.__atlasEndResults) window.__atlasEndResults(r); }
  function readResults() { if (window.__atlasReadResults) window.__atlasReadResults(); }
})();
