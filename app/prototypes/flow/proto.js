/* Electron flow: style prototype. Vanilla JS, no build. Content from window.FIXTURE only;
   the source/sink mapping below is Claude's reading of the family names (see NOTES.md). */
(function () {
  'use strict';
  const F = window.FIXTURE;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pretty = (s) => s.replace(/sp3/g, 'sp³');
  const P = F.sampleProgress || {};

  /* ---------- glyphs (Trousdale-style node shapes; ink fill = sample progress) ---------- */
  let gid = 0;
  function shapePath(shape, s) {
    const r = s / 2, q = r - 1.4;
    const poly = (n, rot, rr = q) => Array.from({ length: n }, (_, i) => {
      const a = rot + (i * 2 * Math.PI) / n; return (r + rr * Math.cos(a)).toFixed(2) + ',' + (r + rr * Math.sin(a)).toFixed(2);
    }).join(' ');
    switch (shape) {
      case 'circle': return `<circle cx="${r}" cy="${r}" r="${q}"/>`;
      case 'square': return `<rect x="${r - q * 0.82}" y="${r - q * 0.82}" width="${q * 1.64}" height="${q * 1.64}"/>`;
      case 'tri': return `<polygon points="${r},${1.4} ${s - 1.4},${s - 2.6} ${1.4},${s - 2.6}"/>`;
      case 'hex': return `<polygon points="${poly(6, Math.PI / 6)}"/>`;
      case 'diamond': return `<polygon points="${poly(4, 0)}"/>`;
      case 'star': {
        const pts = Array.from({ length: 16 }, (_, i) => {
          const a = -Math.PI / 2 + (i * Math.PI) / 8, rr = i % 2 ? q * 0.5 : q;
          return (r + rr * Math.cos(a)).toFixed(2) + ',' + (r + rr * Math.sin(a)).toFixed(2);
        }).join(' ');
        return `<polygon points="${pts}"/>`;
      }
    }
    return '';
  }
  function glyph(shape, s = 18, fill = 0, cls = '') {
    const id = 'gc' + gid++, d = shapePath(shape, s);
    const ink = fill > 0 ? `<clipPath id="${id}">${d}</clipPath><rect class="ink" clip-path="url(#${id})" x="0" y="${(s * (1 - fill)).toFixed(1)}" width="${s}" height="${(s * fill).toFixed(1)}"/>` : '';
    return `<svg class="glyph ${cls}" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" aria-hidden="true"><g class="bg">${d}</g>${ink}<g class="ol">${d}</g></svg>`;
  }
  const pinSrc = (mod) => mod === 'cm2031'
    ? '<svg class="pin" width="14" height="8" viewBox="0 0 14 8" aria-hidden="true"><circle cx="3.5" cy="4" r="2.2"/><circle cx="10.5" cy="4" r="2.2"/></svg>'
    : '<svg class="pin" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><rect x="1.5" y="1.5" width="7" height="7"/></svg>';
  const pinSnk = () => '<svg class="pin hollow" width="11" height="11" viewBox="0 0 11 11" aria-hidden="true"><circle cx="5.5" cy="5.5" r="4"/></svg>';

  /* ---------- CM2031 model: electron source → electron sink ---------- */
  const CAT = {
    ab: { label: 'Acid–base', glyph: 'circle' },
    pin: { label: 'π nucleophiles', glyph: 'tri' },
    pel: { label: 'π electrophiles', glyph: 'square' },
    sel: { label: 'σ electrophiles', glyph: 'hex' },
  };
  const M31 = {
    mod: 'cm2031',
    title: 'CM2031', name: F.cm2031.name,
    headL: 'Electron sources', headR: 'Electron sinks',
    subL: 'where the pair comes from', subR: 'where it goes',
    sources: [
      { id: 'lp', label: 'Lone pair', short: 'Lone pair', sub: 'Nu:⁻ and bases: N₃⁻, CN⁻, RO⁻, R₂NH' },
      { id: 'pi', label: 'C=C, C≡C π', short: 'C=C π', sub: 'alkenes, alkynes' },
      { id: 'ar', label: 'Arene π', short: 'Arene', sub: 'aromatic rings' },
      { id: 'enol', label: 'Enolate', short: 'Enolate', sub: 'LDA or NaOEt on a carbonyl' },
      { id: 'cm', label: 'C–M', short: 'C–M', sub: 'RMgBr, RLi, R₂CuLi, acetylides' },
      { id: 'hyd', label: 'Hydride', short: 'H⁻', sub: 'NaBH₄, LiAlH₄' },
    ],
    sinks: [
      { id: 'hp', label: 'H⁺', sub: 'acids' },
      { id: 'ep', label: 'E⁺', sub: 'Br₂/FeBr₃, HNO₃/H₂SO₄, Hg²⁺, R₂BH, NBS' },
      { id: 'co', label: 'C=O', sub: 'aldehydes, ketones, esters' },
      { id: 'en', label: 'C=C–C=O', short: 'C=C–C=O', sub: 'enones, acrylates' },
      { id: 'arl', label: 'Ar–LG', sub: 'ArN₂⁺; electron-poor Ar–X' },
      { id: 'cx', label: 'sp³ C–LG', short: 'C–LG', sub: 'R–Br, R–I, R–OTs' },
    ],
    cats: CAT,
    nodes: [
      { key: 'chunk:Q1', chunk: 'CM2031/Q1', cat: 'ab', pairs: [['lp', 'hp']], chunkOnly: true },
      { key: 'E⁺ → π', cat: 'pin', pairs: [['pi', 'ep']] },
      { key: 'E⁺ → arene (SEAr)', cat: 'pin', pairs: [['ar', 'ep']] },
      { key: 'Enolates', cat: 'pin', pairs: [['enol', 'cx'], ['enol', 'ep']],
        note: 'Alkylation sends the pair to C–LG; in the haloform reaction it goes to Br₂ (E⁺).' },
      { key: 'chunk:Q7', chunk: 'CM2031/Q7', cat: 'pin', pairs: [['enol', 'co']], chunkOnly: true },
      { key: 'Nu → C=O', cat: 'pel', pairs: [['cm', 'co']], note: 'All three entries in this sample are organometallic nucleophiles.' },
      { key: 'Reduction', cat: 'pel', pairs: [['hyd', 'co']],
        note: 'Lindlar (H₂ on a Pd catalyst) is in this family but is not a hydride: it is drawn in the margin.' },
      { key: 'chunk:Q4', chunk: 'CM2031/Q4', cat: 'pel', pairs: [['lp', 'co']], chunkOnly: true },
      { key: 'Nu → C=C–C=O', cat: 'pel', pairs: [['cm', 'en'], ['enol', 'en'], ['lp', 'en']] },
      { key: 'Nu → arene', cat: 'pel', pairs: [['lp', 'arl']], check: true,
        note: 'Placement unsure. The three entries are diazonium chemistry: diazotisation is an N lone pair attacking NO⁺, and Sandmeyer is usually drawn as one-electron transfer from Cu(I), not a two-electron arrow.' },
      { key: 'Nu → sp3 C–LG', cat: 'sel', pairs: [['lp', 'cx']],
        note: 'Tosylation sits here because it makes the leaving group; in that step the O lone pair attacks S, not C.' },
      { key: 'Elimination', cat: 'sel', pairs: [['lp', 'cx']],
        note: 'The base takes a β-H and the C–LG bond is the sink. Acid dehydration (E1) starts the other way: the OH lone pair takes H⁺.' },
    ],
    margin: [
      { key: 'Oxidation', note: 'Electrons leave the substrate for the oxidant: not one pair from a source to a sink.' },
      { key: 'Radical', note: 'One-electron (fishhook) arrows, not a pair.' },
      { key: 'Organometallics', link: 'cm', note: 'Makes the C–M source: Mg or Li insertion, Li–halogen exchange.' },
    ],
    entryPair: { 'cuprate-conjugate': ['cm', 'en'], michael: ['enol', 'en'], 'hetero-michael': ['lp', 'en'],
      haloform: ['enol', 'ep'], 'kinetic-enolate': ['enol', 'cx'], 'thermodynamic-enolate': ['enol', 'cx'], lindlar: null },
  };
  const chunk31 = Object.fromEntries(F.cm2031.chunks.map((c) => ['CM2031/' + c.id, c]));
  const entriesByFam = {};
  F.cm2031.entries.forEach((e) => (entriesByFam[e.family] = entriesByFam[e.family] || []).push(e));
  M31.nodes.forEach((n) => {
    n.entries = entriesByFam[n.key] || [];
    if (n.chunkOnly) {
      const c = chunk31[n.chunk];
      n.label = c.name; n.chunks = [n.chunk];
      n.sub = `${n.chunk.split('/')[1]} · ${c.marks} marks · chunk only`;
    } else {
      n.label = pretty(n.key);
      n.chunks = [...new Set(n.entries.map((e) => e.chunk))];
      n.sub = `${n.entries.length} ${n.entries.length === 1 ? 'entry' : 'entries'}`;
    }
    n.glyph = CAT[n.cat].glyph; n.size = 19;
  });
  M31.margin.forEach((m) => { m.entries = entriesByFam[m.key] || []; m.chunks = [...new Set(m.entries.map((e) => e.chunk))]; });
  const placed = new Set([...M31.nodes, ...M31.margin].flatMap((n) => n.chunks));
  M31.unplaced = F.cm2031.chunks.filter((c) => !placed.has('CM2031/' + c.id));

  /* ---------- CM2041 model: what the question gives → what it asks ---------- */
  const KIND = {
    computation: { glyph: 'square', label: 'computation' },
    derivation: { glyph: 'tri', label: 'derivation' },
    data: { glyph: 'diamond', label: 'from data' },
    transfer: { glyph: 'hex', label: 'transfer' },
    explanation: { glyph: 'circle', label: 'explanation or recall' },
    recall: { glyph: 'circle', label: 'explanation or recall' },
  };
  const PAIRS41 = {
    T1: [['g_path', 'a_wq']], T2: [['g_path', 'a_S']], T3: [['g_vdw', 'a_Z']], T4: [['g_cp', 'a_H2']],
    T5: [['g_cycle', 'a_eta']], T6: [['g_concept', 'a_expl'], ['g_vdw', 'a_expl']],
    K1: [['g_k', 'a_conc']], K2: [['g_data', 'a_fit']], K3: [['g_stoich', 'a_p']], K4: [['g_mech', 'a_law']],
    K5: [['g_mech', 'a_law']], K6: [['g_mech', 'a_law'], ['g_data', 'a_fit']], K7: [['g_k', 'a_tmax']],
    S1: [['g_surf', 'a_force']], S2: [['g_charge', 'a_energy']], S3: [['g_graph', 'a_expl']], S4: [['g_concept', 'a_expl']],
  };
  const M41 = {
    mod: 'cm2041',
    title: 'CM2041', name: F.cm2041.name,
    headL: 'What the question gives', headR: 'What it asks for',
    subL: 'my reading of each chunk', subR: '',
    sources: [
      { id: 'g_path', label: 'n, T₁, V₁ → V₂, a path', sub: 'reversible or not; isothermal or adiabatic' },
      { id: 'g_cp', label: 'ΔrH° at T₁, ΔrCp°' },
      { id: 'g_vdw', label: 'van der Waals a, b' },
      { id: 'g_cycle', label: 'a cycle, leg by leg' },
      { id: 'g_k', label: 'rate constants', sub: 'k and [A]₀; or k₁, k₂' },
      { id: 'g_data', label: 'rate or concentration data', sub: 'initial rates, half-lives, plots' },
      { id: 'g_stoich', label: 'a gas reaction at constant V' },
      { id: 'g_mech', label: 'a mechanism', sub: 'elementary steps' },
      { id: 'g_surf', label: 'surface tensions' },
      { id: 'g_charge', label: 'charges and dipoles' },
      { id: 'g_graph', label: 'an energy–distance graph' },
      { id: 'g_concept', label: 'a named idea', sub: 'state function, Stern layer…' },
    ],
    sinks: [
      { id: 'a_wq', label: 'w, q, ΔU, ΔH' },
      { id: 'a_S', label: 'ΔS' },
      { id: 'a_Z', label: 'Z, B, Boyle temperature' },
      { id: 'a_H2', label: 'ΔrH° at T₂' },
      { id: 'a_eta', label: 'efficiency' },
      { id: 'a_conc', label: '[A] at t, t½' },
      { id: 'a_fit', label: 'order, k, K_M, v_max', sub: 'read from data or a plot' },
      { id: 'a_p', label: 'partial and total pressures' },
      { id: 'a_law', label: 'a rate law', sub: 'and its limiting cases' },
      { id: 'a_tmax', label: 't at maximum [B]' },
      { id: 'a_force', label: 'contact angle, force balance' },
      { id: 'a_energy', label: 'an interaction energy' },
      { id: 'a_expl', label: 'a short explanation' },
    ],
    cats: { T: { label: 'Thermodynamics' }, K: { label: 'Kinetics' }, S: { label: 'Surfaces and interactions' } },
    nodes: F.cm2041.chunks.map((c) => ({
      key: 'CM2041/' + c.id, cat: c.id[0], label: c.name, chunk: 'CM2041/' + c.id, chunks: ['CM2041/' + c.id],
      sub: `${c.id} · ${c.marks} marks`, pairs: PAIRS41[c.id] || [], glyph: (KIND[c.kind] || KIND.computation).glyph,
      size: Math.round(11 + Math.sqrt(c.marks) * 1.25), c,
    })),
    margin: [],
    unplaced: [],
  };
  const items41 = F.cm2041.items;
  // Givens copied by hand from each item's prompt (mock only; the real pack would need structured givens).
  const GIVENS = {
    't1-rev-adiabatic-work': ['<i>n</i> = 2 mol', '<i>T</i><sub>1</sub> = 250 K', '<i>V</i><sub>1</sub> = 21 dm<sup>3</sup>', '<i>V</i><sub>2</sub> = 8 dm<sup>3</sup>', '<i>C</i><sub><i>V</i>,m</sub> = 3/2 <i>R</i>'],
    't4-kirchhoff': ['Δ<sub>r</sub><i>H</i>° = −118 kJ mol<sup>−1</sup> at 298.15 K', 'Δ<sub>r</sub><i>C<sub>p</sub></i>° = −60 J K<sup>−1</sup> mol<sup>−1</sup>', '<i>T</i><sub>2</sub> = 640 K'],
  };

  const progressOf = (chunks) => {
    let best = null;
    (chunks || []).forEach((id) => { const p = P[id]; if (p && (!best || p.n > best.n)) best = p; });
    return best;
  };

  /* ---------- state ---------- */
  const S = { mod: 'cm2031', hover: null, pinned: null, open: null };
  const model = () => (S.mod === 'cm2031' ? M31 : M41);
  const vertical = () => window.matchMedia('(max-width: 760px)').matches;

  /* ---------- map ---------- */
  const arrowSm = '<svg class="ar" width="16" height="10" viewBox="0 0 16 10" aria-hidden="true"><path d="M0 5H12"/><path class="h" d="M10 1.2 16 5 10 8.8 11.6 5Z"/></svg>';
  function renderRows41() {
    const M = M41;
    const uniq = (a) => [...new Set(a)];
    const rows = Object.keys(M.cats).map((k) => `<section class="rband">
        <h3 class="band-lab"><span>${esc(M.cats[k].label)}</span></h3>
        ${M.nodes.filter((n) => n.cat === k).map((n) => {
          const pr = progressOf(n.chunks), c = n.c;
          const g = uniq(n.pairs.map((p) => lab(M, 's', p[0]))), a = uniq(n.pairs.map((p) => lab(M, 'k', p[1])));
          const items = items41.map((it, i) => ({ it, i })).filter((x) => x.it.chunk === n.key);
          return `<div class="row${S.openRow === n.key ? ' open' : ''}" data-key="${n.key}">
            <button class="row-main" type="button" aria-expanded="${S.openRow === n.key}">
              <span class="rg">${g.map(esc).join('<br>')}</span>${arrowSm}
              <span class="rc">${glyph(n.glyph, Math.min(n.size, 20), pr ? pr.m : 0)}<span class="rn"><span class="nm">${esc(c.name)}</span><small>${c.id} · ${c.marks} marks</small></span></span>${arrowSm}
              <span class="ra">${a.map(esc).join('<br>')}</span>
            </button>
            <div class="row-more">
              <p>${esc(c.blurb)}</p>
              <p class="meta">${esc((KIND[c.kind] || {}).label || c.kind)}${P[n.key] ? ` · sample: ${P[n.key].n} attempts, ${Math.round(P[n.key].m * 100)}%${P[n.key].openSlip ? `, open slip “${esc(P[n.key].openSlip)}”` : ''}` : ''}</p>
              ${items.length ? items.map((x) => `<a class="go" href="#/practice/${x.i}">Practise →</a>`).join(' ') : '<p class="meta">No practice item for this chunk in the sample.</p>'}
            </div>
          </div>`;
        }).join('')}
      </section>`).join('');
    $('#view').innerHTML = `<main class="home rowsview" data-mod="cm2041">
      <div class="mapcol">
        <div class="map-title">
          <h1><span class="code">${M.title}</span> ${esc(M.name)}</h1>
          <p class="how">One row per chunk: what the question gives → the chunk → what it asks for. Tap a row for more.</p>
        </div>
        <div class="rowhead"><span>given</span><span>chunk</span><span>asked</span></div>
        <div class="rows">${rows}</div>
      </div>
      <aside class="index" id="index"></aside>
    </main>`;
    $$('.row-main').forEach((b) => b.addEventListener('click', () => {
      const row = b.parentElement, k = row.dataset.key, was = row.classList.contains('open');
      $$('.row.open').forEach((r) => { r.classList.remove('open'); $('.row-main', r).setAttribute('aria-expanded', 'false'); });
      if (!was) { row.classList.add('open'); b.setAttribute('aria-expanded', 'true'); }
      S.openRow = was ? null : k;
    }));
    renderIndex();
  }

  function renderMap(mod) {
    const M = mod === 'cm2031' ? M31 : M41;
    S.mod = mod; S.vert = vertical();
    if (mod === 'cm2041' && S.vert) return renderRows41();
    const bands = Object.keys(M.cats).map((k) => {
      const ns = M.nodes.filter((n) => n.cat === k);
      const cat = M.cats[k];
      return `<section class="band" data-cat="${k}">
        <h3 class="band-lab">${cat.glyph ? glyph(cat.glyph, 11) : ''}<span>${esc(cat.label)}</span></h3>
        <div class="fams">${ns.map((n) => {
          const pr = progressOf(n.chunks);
          return `<button class="node fam${n.chunkOnly ? ' chunk-only' : ''}${pr ? ' touched' : ''}${n.check ? ' unsure' : ''}" data-key="${esc(n.key)}" type="button">
            ${glyph(n.glyph, n.size, pr ? pr.m : 0, n.chunkOnly ? 'dashed' : '')}
            <span class="lab"><span class="nm">${esc(n.label)}${n.check ? ' <i class="q" title="placement unsure">?</i>' : ''}</span><small>${esc(n.sub)}</small></span>
          </button>`;
        }).join('')}</div></section>`;
    }).join('');
    const col = (list, side) => list.map((s) => `<button class="node ${side}" data-id="${s.id}" type="button">
        ${side === 'snk' ? pinSnk() : ''}<span class="lab"><span class="nm">${s.short ? `<span class="lg">${esc(s.label)}</span><span class="sh">${esc(s.short)}</span>` : esc(s.label)}</span>${s.sub ? `<small>${esc(s.sub)}</small>` : ''}</span>${side === 'src' ? pinSrc(mod) : ''}
      </button>`).join('');
    const margin = M.margin.length ? `<div class="margin">
        <p class="margin-lab">Outside the two columns</p>
        <div class="margin-nodes">${M.margin.map((m) => `<button class="node mar" data-key="${esc(m.key)}" type="button">
          ${glyph('star', 17, 0)}<span class="lab"><span class="nm">${esc(m.key)}</span><small>${m.entries.length} entries · ${esc(m.note)}</small></span></button>`).join('')}</div>
      </div>` : '';
    $('#view').innerHTML = `<main class="home" data-mod="${mod}">
      <div class="mapcol">
        <div class="map-title">
          <h1><span class="code">${M.title}</span> ${esc(M.name)}</h1>
          <p class="how">${mod === 'cm2031'
            ? 'Point at a source or a sink: the arrows show where its electrons can go. Tap a crossing to open its entries.'
            : 'Left: what a question gives. Right: what it asks for. The chunks are the arrows between; size is marks.'}</p>
        </div>
        <div class="board">
          <svg class="wires" aria-hidden="true"></svg><svg class="wires top" aria-hidden="true"></svg>
          <div class="heads"><p class="hl">${esc(M.headL)}${M.subL ? `<small>${esc(M.subL)}</small>` : ''}</p><p class="hm" aria-hidden="true">→</p><p class="hr">${esc(M.headR)}${M.subR ? `<small>${esc(M.subR)}</small>` : ''}</p></div>
          <div class="cols">
            <div class="col src">${col(M.sources, 'src')}</div>
            <div class="mid">${bands}</div>
            <div class="col snk">${col(M.sinks, 'snk')}</div>
          </div>
          ${margin}
        </div>
      </div>
      <aside class="index" id="index"></aside>
    </main>`;
    bindMap();
    renderIndex();
    requestAnimationFrame(drawWires);
  }

  function focusPairs(f) {
    const M = model(), out = [];
    if (!f) return out;
    M.nodes.forEach((n) => n.pairs.forEach((p) => {
      if ((f.t === 'src' && p[0] === f.id) || (f.t === 'snk' && p[1] === f.id) || (f.t === 'fam' && n.key === f.id)) out.push({ n, p });
    }));
    return out;
  }
  const curFocus = () => S.hover || S.pinned;

  function anchor(el, board) {
    const b = board.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height / 2 };
  }
  function curve(a, b, vert, bend = 0.5) {
    if (vert) { const d = (b.y - a.y) * bend; return `M${a.x.toFixed(1)},${a.y.toFixed(1)} C${a.x.toFixed(1)},${(a.y + d).toFixed(1)} ${b.x.toFixed(1)},${(b.y - d).toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)}`; }
    const d = (b.x - a.x) * bend;
    return `M${a.x.toFixed(1)},${a.y.toFixed(1)} C${(a.x + d).toFixed(1)},${a.y.toFixed(1)} ${(b.x - d).toFixed(1)},${b.y.toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)}`;
  }
  // stop the arrowhead just short of the sink pin
  const shorten = (a, b, vert, by = 6) => (vert ? { x: b.x, y: b.y - by } : { x: b.x - by, y: b.y });

  // Phone: orthogonal routing with separate lanes, 7 px apart, so parallel runs never merge.
  function rounded(pts, r = 6) {
    const P2 = pts.filter((q, i) => i === 0 || Math.hypot(q.x - pts[i - 1].x, q.y - pts[i - 1].y) > 0.5);
    let d = `M${P2[0].x.toFixed(1)},${P2[0].y.toFixed(1)}`;
    for (let i = 1; i < P2.length - 1; i++) {
      const p = P2[i - 1], c = P2[i], n = P2[i + 1];
      const d1 = Math.hypot(c.x - p.x, c.y - p.y), d2 = Math.hypot(n.x - c.x, n.y - c.y), rr = Math.min(r, d1 / 2, d2 / 2);
      const a = { x: c.x + ((p.x - c.x) * rr) / d1, y: c.y + ((p.y - c.y) * rr) / d1 }, b = { x: c.x + ((n.x - c.x) * rr) / d2, y: c.y + ((n.y - c.y) * rr) / d2 };
      d += ` L${a.x.toFixed(1)},${a.y.toFixed(1)} Q${c.x.toFixed(1)},${c.y.toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)}`;
    }
    const l = P2[P2.length - 1];
    return d + ` L${l.x.toFixed(1)},${l.y.toFixed(1)}`;
  }
  function lanes(fp, pos, board) {
    const GAP = 7, W = board.offsetWidth, mid = W / 2;
    const srcPins = $$('.node.src .pin', board).map((e) => anchor(e, board).y), snkPins = $$('.node.snk .pin', board).map((e) => anchor(e, board).y);
    const srcBottom = Math.max(...srcPins), snkTop = Math.min(...snkPins);
    const s1 = [], s2 = [], k1 = new Set(), k2 = new Set();
    fp.forEach(({ n, p }) => {
      if (!pos['s:' + p[0]] || !pos['f:' + n.key] || !pos['k:' + p[1]]) return;
      const a = p[0] + '>' + n.key, b = n.key + '>' + p[1];
      if (!k1.has(a)) { k1.add(a); s1.push({ src: p[0], fam: n.key, dash: n.chunkOnly }); }
      if (!k2.has(b)) { k2.add(b); s2.push({ fam: n.key, snk: p[1], dash: n.chunkOnly }); }
    });
    const spread = (list, item, key) => { const g = list.filter((x) => x[key] === item[key]); return (g.indexOf(item) - (g.length - 1) / 2) * GAP; };
    let out = '', kL = 0, kR = 0, gL = 0, gR = 0;
    s1.forEach((s, i) => {
      const a = pos['s:' + s.src], f = pos['f:' + s.fam], left = f.x < mid;
      const sx = a.x + spread(s1, s, 'src'), yc = srcBottom + 12 + GAP * i;
      const xl = left ? 4 + GAP * kL++ : W - 4 - GAP * kR++;
      const fy = f.y + spread(s1, s, 'fam');
      const pts = [{ x: sx, y: a.y + 4 }, { x: sx, y: yc }, { x: xl, y: yc }, { x: xl, y: fy }, { x: f.x, y: fy }];
      out += `<path class="w lit"${s.dash ? ' stroke-dasharray="4 4"' : ''} d="${rounded(pts)}"/>`;
    });
    s2.forEach((s, i) => {
      const f = pos['f:' + s.fam], b = pos['k:' + s.snk], left = f.x < mid;
      const xg = left ? mid - 4 - GAP * gL++ : mid + 4 + GAP * gR++;
      const fy = f.y + spread(s2, s, 'fam'), yk = snkTop - 14 - GAP * i, bx = b.x + spread(s2, s, 'snk');
      const pts = [{ x: f.x, y: fy }, { x: xg, y: fy }, { x: xg, y: yk }, { x: bx, y: yk }, { x: bx, y: b.y - 8 }];
      out += `<path class="w lit"${s.dash ? ' stroke-dasharray="4 4"' : ''} d="${rounded(pts)}" marker-end="url(#head)"/>`;
    });
    return out;
  }

  function drawWires() {
    const board = $('.board'); if (!board) return;
    const [svg, top] = $$('.wires', board), M = model(), vert = vertical();
    [svg, top].forEach((x) => { x.setAttribute('width', board.offsetWidth); x.setAttribute('height', board.offsetHeight); });
    const pos = {};
    $$('.node.src', board).forEach((el) => (pos['s:' + el.dataset.id] = anchor($('.pin', el), board)));
    $$('.node.snk', board).forEach((el) => (pos['k:' + el.dataset.id] = anchor($('.pin', el), board)));
    $$('.node.fam', board).forEach((el) => (pos['f:' + el.dataset.key] = anchor($('.glyph', el), board)));
    let base = '', lit = '';
    const seen = new Set();
    M.nodes.forEach((n) => n.pairs.forEach((p) => {
      const a = pos['s:' + p[0]], f = pos['f:' + n.key], b = pos['k:' + p[1]];
      if (!a || !f || !b) return;
      const dash = n.chunkOnly ? ' stroke-dasharray="3 4"' : '';
      const k1 = p[0] + '>' + n.key, k2 = n.key + '>' + p[1];
      if (!seen.has(k1)) { seen.add(k1); base += `<path class="w"${dash} d="${curve(a, f, vert)}"/>`; }
      if (!seen.has(k2)) { seen.add(k2); base += `<path class="w"${dash} d="${curve(f, shorten(f, b, vert), vert)}" marker-end="url(#head-faint)"/>`; }
    }));
    const fp = focusPairs(curFocus());
    if (vert) lit += lanes(fp, pos, board);
    else fp.forEach(({ n, p }) => {
      const a = pos['s:' + p[0]], f = pos['f:' + n.key], b = pos['k:' + p[1]];
      if (!a || !f || !b) return;
      const dash = n.chunkOnly ? ' stroke-dasharray="4 4"' : '';
      lit += `<path class="w lit"${dash} d="${curve(a, f, vert)}"/><path class="w lit"${dash} d="${curve(f, shorten(f, b, vert, 7), vert)}" marker-end="url(#head)"/>`;
    });
    // margin link (Organometallics makes the C–M source)
    const f = curFocus();
    M.margin.forEach((m) => {
      if (!m.link) return;
      if (f && ((f.t === 'mar' && f.id === m.key) || (f.t === 'src' && f.id === m.link))) {
        const el = $(`.node.mar[data-key="${CSS.escape(m.key)}"] .glyph`, board), src = $(`.node.src[data-id="${m.link}"] .pin`, board);
        if (el && src) {
          const a = anchor(el, board), b = anchor(src, board);
          const d = `M${a.x},${a.y} C${a.x},${a.y - 120} ${b.x + (vert ? 0 : 60)},${b.y + (vert ? 80 : 0)} ${b.x + (vert ? 0 : 8)},${b.y + (vert ? 8 : 0)}`;
          lit += `<path class="w lit" stroke-dasharray="2 4" d="${d}" marker-end="url(#head)"/>`;
        }
      }
    });
    svg.innerHTML = `<g class="base">${base}</g>`; top.innerHTML = lit;
    // light up / dim nodes
    const on = new Set();
    fp.forEach(({ n, p }) => { on.add('s:' + p[0]); on.add('k:' + p[1]); on.add('f:' + n.key); });
    if (f && f.t === 'mar') { on.add('m:' + f.id); const m = M.margin.find((x) => x.key === f.id); if (m && m.link) on.add('s:' + m.link); }
    if (f && f.t === 'src') M.margin.forEach((m) => { if (m.link === f.id) on.add('m:' + m.key); });
    if (f) { if (f.t === 'src') on.add('s:' + f.id); if (f.t === 'snk') on.add('k:' + f.id); }
    board.classList.toggle('focused', !!f);
    $$('.node', board).forEach((el) => {
      const k = el.classList.contains('src') ? 's:' + el.dataset.id : el.classList.contains('snk') ? 'k:' + el.dataset.id
        : el.classList.contains('fam') ? 'f:' + el.dataset.key : 'm:' + el.dataset.key;
      el.classList.toggle('lit', on.has(k));
      el.classList.toggle('pinned', !!(S.pinned && ((S.pinned.t === 'src' && k === 's:' + S.pinned.id) || (S.pinned.t === 'snk' && k === 'k:' + S.pinned.id) || (S.pinned.t === 'fam' && k === 'f:' + S.pinned.id) || (S.pinned.t === 'mar' && k === 'm:' + S.pinned.id))));
    });
  }

  function bindMap() {
    const board = $('.board');
    const canHover = window.matchMedia('(hover: hover)').matches;
    const key = (el) => el.classList.contains('src') ? { t: 'src', id: el.dataset.id } : el.classList.contains('snk') ? { t: 'snk', id: el.dataset.id }
      : el.classList.contains('fam') ? { t: 'fam', id: el.dataset.key } : { t: 'mar', id: el.dataset.key };
    $$('.node', board).forEach((el) => {
      if (canHover) {
        el.addEventListener('mouseenter', () => { S.hover = key(el); drawWires(); if (S.hover.t === 'src' || S.hover.t === 'snk') renderIndex(); });
        el.addEventListener('mouseleave', () => { const h = S.hover; S.hover = null; drawWires(); if (h && (h.t === 'src' || h.t === 'snk')) renderIndex(); });
      }
      el.addEventListener('click', () => {
        const k = key(el);
        const same = S.pinned && S.pinned.t === k.t && S.pinned.id === k.id;
        S.pinned = same ? null : k;
        if (k.t === 'fam' || k.t === 'mar') S.open = same ? null : k;
        else S.open = same ? null : k;
        S.hover = null;
        drawWires(); renderIndex();
        if (vertical() && S.open && (k.t === 'fam' || k.t === 'mar')) $('#index').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  /* ---------- index panel (Trousdale) ---------- */
  function mol(svg, scale) {
    return svg.replace(/width="(\d+)" height="(\d+)"/, (_, w, h) => `width="${Math.round(w * scale)}" height="${Math.round(h * scale)}"`);
  }
  function entryRow(e, M) {
    const p = M.entryPair && e.id in M.entryPair ? M.entryPair[e.id] : null;
    const pairTxt = p ? `${lab(M, 's', p[0])} → ${lab(M, 'k', p[1])}` : (M.entryPair && e.id in M.entryPair && M.entryPair[e.id] === null ? 'margin: not a hydride' : '');
    return `<li><a href="#/entry/${e.id}"><span class="t"><span class="nm">${e.name}</span><span class="ab">${e.above}</span>${pairTxt ? `<span class="pp">${esc(pairTxt)}</span>` : ''}${e.differs ? '<span class="neq-mini" title="course ≠ textbook">≠</span>' : ''}</span><span class="pd">${e.p.map((s) => mol(s, 0.55)).join('')}</span></a></li>`;
  }
  const lab = (M, side, id) => (side === 's' ? M.sources : M.sinks).find((x) => x.id === id).label;
  const chunkLine = (id) => {
    const [m, c] = id.split('/');
    const ch = (m === 'CM2031' ? F.cm2031.chunks : F.cm2041.chunks).find((x) => x.id === c);
    const pr = P[id];
    return `<li><span class="cid">${c}</span> ${esc(ch.name)} <span class="mk">${ch.marks} marks</span>${pr ? `<span class="sp">sample: ${pr.n} attempts, ${Math.round(pr.m * 100)}%${pr.openSlip ? `, open slip “${esc(pr.openSlip)}”` : ''}</span>` : ''}</li>`;
  };

  function renderIndex() {
    const ix = $('#index'); if (!ix) return;
    const M = model(), o = S.open;
    let detail = '';
    const fc = curFocus();
    if (fc && (fc.t === 'src' || fc.t === 'snk') && $('.board')) {
      const node = (fc.t === 'src' ? M.sources : M.sinks).find((x) => x.id === fc.id);
      const fp = focusPairs(fc);
      detail += `<section class="ix-sec open detail focus">
        <h4>${fc.t === 'src' ? pinSrc(M.mod) : pinSnk()}<span>${esc(node.label)}</span></h4>
        ${node.sub ? `<p class="blurb">${esc(node.sub)}</p>` : ''}
        <p class="flowline">${fp.map(({ n, p }) => esc(`${lab(M, 's', p[0])} → ${n.label} → ${lab(M, 'k', p[1])}`)).join('<br>')}</p>
      </section>`;
    }
    if (o && (o.t === 'fam' || o.t === 'mar')) {
      const n = o.t === 'fam' ? M.nodes.find((x) => x.key === o.id) : M.margin.find((x) => x.key === o.id);
      if (M.mod === 'cm2031') {
        const pairs = (n.pairs || []).map((p) => `${lab(M, 's', p[0])} → ${lab(M, 'k', p[1])}`);
        const twins = o.t === 'fam' ? M.nodes.filter((x) => x !== n && x.pairs.some((p) => n.pairs.some((q) => q[0] === p[0] && q[1] === p[1]))) : [];
        detail = `<section class="ix-sec open detail">
          <h4>${o.t === 'fam' ? glyph(n.glyph, 12) : glyph('star', 12)}<span>${esc(o.t === 'fam' ? n.label : n.key)}</span><button class="x" type="button" aria-label="Close">−</button></h4>
          <p class="flowline">${o.t === 'fam' ? `${pairs.map(esc).join('<br>')}<span class="cat">${esc(CAT[n.cat].label)}</span>` : 'outside the source → sink scheme'}</p>
          ${n.note ? `<p class="note${n.check ? ' unsure' : ''}">${n.check ? '<b>?</b> ' : ''}${esc(n.note)}</p>` : ''}
          ${twins.length ? `<p class="twin">Same arrow, different outcome: <b>${twins.map((t) => esc(t.label)).join(', ')}</b> runs the same source → sink. A contrasting case.</p>` : ''}
          <ul class="chunks">${n.chunks.map(chunkLine).join('')}</ul>
          ${n.entries.length ? `<ol class="entries">${n.entries.map((e) => entryRow(e, M)).join('')}</ol>` : '<p class="note">No lexicon entries in this sample. The chunk is placed by its name and blurb only.</p>'}
        </section>`;
      } else {
        const c = n.c, items = items41.map((it, i) => ({ it, i })).filter((x) => x.it.chunk === n.key);
        detail = `<section class="ix-sec open detail">
          <h4>${glyph(n.glyph, 12)}<span>${esc(c.name)}</span><button class="x" type="button" aria-label="Close">−</button></h4>
          <p class="flowline">${n.pairs.map((p) => esc(`${lab(M, 's', p[0])} → ${lab(M, 'k', p[1])}`)).join('<br>')}<span class="cat">${c.marks} marks · ${esc((KIND[c.kind] || {}).label || c.kind)}</span></p>
          <p class="blurb">${esc(c.blurb)}</p>
          <ul class="chunks">${chunkLine(n.key)}</ul>
          ${items.length ? items.map((x) => `<p><a class="go" href="#/practice/${x.i}">Practise this chunk →</a></p>`).join('') : '<p class="note">No practice item for this chunk in the sample.</p>'}
        </section>`;
      }
    }
    const intro = M.mod === 'cm2031'
      ? `Every reaction here is one electron source giving a pair to one electron sink (Flynn and Ogilvie 2015). Families sit where the arrows cross. The left column and the right column do not move between visits.`
      : `A chunk is an arrow from what a question gives to what it asks for. The given and asked labels are my reading of each chunk's blurb, not exam wording.`;
    const secs = Object.keys(M.cats).map((k) => {
      const ns = M.nodes.filter((n) => n.cat === k);
      return `<section class="ix-sec" data-cat="${k}">
        <h4>${M.cats[k].glyph ? glyph(M.cats[k].glyph, 11) : '<span class="dot"></span>'}<span>${esc(M.cats[k].label)}</span><span class="pm">+</span></h4>
        <ul class="ix-list">${ns.map((n) => `<li><button type="button" data-key="${esc(n.key)}">${esc(n.label)}</button><span>${esc(n.sub)}</span></li>`).join('')}</ul>
      </section>`;
    }).join('');
    const legend = M.mod === 'cm2041' ? `<p class="legend">${['computation', 'derivation', 'data', 'transfer', 'explanation'].map((k) => `${glyph(KIND[k].glyph, 11)} ${KIND[k].label}`).join('<br>')}</p>` : '';
    const unplaced = M.unplaced && M.unplaced.length ? `<section class="ix-sec"><h4><span class="dot hollow"></span><span>Not on the map yet</span><span class="pm">+</span></h4>
        <ul class="ix-list">${M.unplaced.map((c) => `<li><span class="plain">${c.id} ${esc(c.name)}</span><span>${c.marks} marks</span></li>`).join('')}</ul></section>` : '';
    ix.innerHTML = `${detail}
      <section class="ix-sec open">
        <h4>${glyph('star', 12, 1)}<span>Index</span></h4>
        <p class="intro">${intro}</p>${legend}
      </section>
      ${secs}${unplaced}
      <p class="sample">Ink inside a glyph is <b>sample progress</b> (made-up data from the fixture), not yours.</p>`;
    $$('.ix-sec h4', ix).forEach((h) => h.addEventListener('click', (ev) => {
      const sec = h.parentElement;
      if (sec.classList.contains('detail')) { if (ev.target.closest('.x')) { S.open = null; S.pinned = null; drawWires(); renderIndex(); } return; }
      sec.classList.toggle('open'); const pm = $('.pm', h); if (pm) pm.textContent = sec.classList.contains('open') ? '−' : '+';
    }));
    $$('.ix-list button', ix).forEach((b) => b.addEventListener('click', () => {
      S.open = { t: 'fam', id: b.dataset.key }; S.pinned = { t: 'fam', id: b.dataset.key }; drawWires(); renderIndex();
    }));
  }

  /* ---------- practice item (CM2041) ---------- */
  const num = (s) => { const t = String(s).replace(/−/g, '-').replace(/\s|,/g, ''); return t === '' ? NaN : Number(t); };
  const same = (a, b, sf) => isFinite(a) && isFinite(b) && Number(a.toPrecision(sf)) === Number(b.toPrecision(sf));

  function renderPractice(i) {
    S.mod = 'cm2041';
    const it = items41[i] || items41[0];
    const ch = F.cm2041.chunks.find((c) => 'CM2041/' + c.id === it.chunk);
    const pr = P[it.chunk];
    const step = it.steps && it.steps[0];
    const open = pr && pr.openSlip ? it.slips.find((s) => s.id === pr.openSlip) : null;
    $('#view').innerHTML = `<main class="practice">
      <aside class="rail">
        <a class="back" href="#/cm2041">← CM2041 map</a>
        <p class="r-chunk"><span class="cid">${ch.id}</span> ${esc(ch.name)}</p>
        <p class="r-marks">${it.marks} marks · ${it.sf} s.f.</p>
        <ol class="stages" aria-label="Stage">${['worked', 'guided', 'independent', 'timed'].map((s) => `<li class="${s === 'guided' ? 'now' : ''}">${s}</li>`).join('')}</ol>
        ${open ? `<p class="r-slip">Open slip (sample data): ${open.label}</p>` : ''}
        <p class="r-proto">Prototype: try ${esc(it.answer)}, or ${it.slips.map((s) => esc(s.number)).join(', ')}, or any other number.</p>
        ${items41.length > 1 ? `<p class="r-next">${items41.map((x, j) => j === i ? `<b>item ${j + 1}</b>` : `<a href="#/practice/${j}">item ${j + 1}</a>`).join(' · ')}</p>` : ''}
      </aside>
      <section class="pmain">
        <p class="prompt">${it.prompt}</p>
        <div class="work">
          <svg class="fw" aria-hidden="true"></svg>
          <div class="flow">
            <div class="fnode given"><span class="fl">${glyph('square', 12, 1)} given</span><span class="gv">${(GIVENS[it.id] || ['the data above']).join('<br>')}</span></div>
            ${step ? `<label class="fnode step"><span class="fl">${step.label} =</span><span class="inp"><input id="in-step" inputmode="decimal" autocomplete="off" aria-label="guided step"><span class="u">${step.unit}</span></span><small>guided step</small></label>` : ''}
            <label class="fnode ans"><span class="fl">answer</span><span class="inp"><input id="in-ans" inputmode="decimal" autocomplete="off" aria-label="answer"><span class="u">${it.unit}</span></span><small>to ${it.sf} s.f.</small></label>
            <button class="check" id="check" type="button">Check</button>
          </div>
          <div class="diag" id="diag" hidden></div>
        </div>
        <div class="more">
          <button class="quiet" type="button" data-t="hint">Hint</button>
          <button class="quiet" type="button" data-t="worked">Worked example</button>
        </div>
        <div class="reveal" id="reveal" hidden></div>
      </section>
    </main>`;
    glueMath($('.prompt'));
    const st = S.pst = { outcome: null, slip: null, dismissed: false, value: '' };
    const draw = () => drawFlow(st);
    $('#check').addEventListener('click', () => check(it, st, draw));
    $$('.flow input').forEach((x) => x.addEventListener('keydown', (e) => { if (e.key === 'Enter') check(it, st, draw); }));
    $$('.more .quiet').forEach((b) => b.addEventListener('click', () => {
      const r = $('#reveal'), t = b.dataset.t, was = r.dataset.t === t && !r.hidden;
      r.hidden = was; r.dataset.t = t;
      $$('.more .quiet').forEach((x) => x.classList.toggle('on', !was && x === b));
      r.innerHTML = t === 'hint' ? `<p>${it.hint}</p>` : `<p>${it.worked}</p>`;
      glueMath(r);
      draw();
    }));
    requestAnimationFrame(draw);
  }

  // Keep "(" + inline math + ")" (and trailing punctuation) on one line.
  function glueMath(root) {
    $$('.katex', root).forEach((k) => {
      if (k.parentElement.closest('.katex')) return;
      const prev = k.previousSibling, next = k.nextSibling;
      const pm = prev && prev.nodeType === 3 ? prev.data.match(/\S+$/) : null;
      const nm = next && next.nodeType === 3 ? next.data.match(/^[^\s]+/) : null;
      if (!pm && !nm) return;
      const wrap = document.createElement('span'); wrap.className = 'nowrap';
      k.parentNode.insertBefore(wrap, k);
      if (pm) { prev.data = prev.data.slice(0, -pm[0].length); wrap.appendChild(document.createTextNode(pm[0])); }
      wrap.appendChild(k);
      if (nm) { next.data = next.data.slice(nm[0].length); wrap.appendChild(document.createTextNode(nm[0])); }
    });
  }

  function check(it, st, draw) {
    const v = num($('#in-ans').value), sv = $('#in-step') ? num($('#in-step').value) : NaN;
    const d = $('#diag'); d.hidden = false;
    st.dismissed = false;
    if (!isFinite(v)) { st.outcome = null; d.hidden = true; draw(); return; }
    const raw = $('#in-ans').value.trim().replace(/-/g, '−');
    const step = it.steps && it.steps[0];
    const stepNote = step && isFinite(sv)
      ? (same(sv, num(step.value), 4) ? `<p class="stepnote">Your ${step.label} matches the expected step.</p>` : `<p class="stepnote">Your ${step.label} (${esc(String($('#in-step').value).replace(/-/g, '−'))} ${step.unit}) differs from the expected step.</p>`)
      : '';
    if (same(v, num(it.answer), it.sf)) {
      st.outcome = 'right';
      d.innerHTML = `<div class="landing right"><span class="pin"></span><b class="numv">${esc(raw)} ${it.unit}</b></div><div class="explain"><p><b>Right.</b> It lands where the arrow goes.</p>${stepNote}</div>`;
    } else {
      const slip = it.slips.find((s) => same(v, num(s.number), it.sf));
      if (slip) {
        st.outcome = 'slip'; st.slip = slip;
        d.innerHTML = `<div class="landing"><span class="pin"></span><b class="numv">${esc(raw)} ${it.unit}</b><span class="brlab">${slip.label}</span></div>
          <div class="explain" id="explain"><p>Your number fits a slip: <b>${slip.label}</b>.</p><p class="fix">${slip.fix}</p>${stepNote}
          <p class="meta">error class: ${esc(slip.err)} · <button type="button" class="quiet" id="notthis">Not this one</button></p></div>`;
        $('#notthis').addEventListener('click', () => {
          st.dismissed = true;
          $('.brlab', d).textContent = 'set aside';
          $('#explain').innerHTML = `<p>Set aside. No other slip I know gives this number, so it goes on the list of unexplained answers (prototype: nothing is saved).</p>`;
          draw();
        });
      } else {
        st.outcome = 'none';
        d.innerHTML = `<div class="landing"><span class="pin"></span><b class="numv">${esc(raw)} ${it.unit}</b></div><div class="explain"><p>No slip I know gives this number.</p>${stepNote}<p class="meta">The worked example is below if you want it.</p></div>`;
      }
    }
    glueMath(d);
    draw();
  }

  function drawFlow(st) {
    const work = $('.work'); if (!work) return;
    const svg = $('.fw', work), vert = vertical();
    svg.setAttribute('width', work.offsetWidth); svg.setAttribute('height', work.offsetHeight);
    const nodes = $$('.fnode', work).map((el) => el.getBoundingClientRect());
    const b = work.getBoundingClientRect();
    const rel = (r) => ({ l: r.left - b.left, r: r.right - b.left, t: r.top - b.top, bt: r.bottom - b.top, cx: r.left - b.left + r.width / 2, cy: r.top - b.top + r.height / 2 });
    const R = nodes.map(rel);
    let out = '';
    const segs = [];
    for (let i = 0; i < R.length - 1; i++) {
      const a = R[i], c = R[i + 1];
      const p1 = vert ? { x: 18, y: a.bt + 4 } : { x: a.r + 10, y: a.cy };
      const p2 = vert ? { x: 18, y: c.t - 6 } : { x: c.l - 12, y: c.cy };
      segs.push([p1, p2]);
      const strong = st.outcome === 'right' && i === R.length - 2;
      out += `<path class="fwl${strong ? ' strong' : ''}" d="M${p1.x},${p1.y} L${p2.x},${p2.y}" marker-end="url(#head)"/>`;
    }
    const d = $('#diag');
    if (st.outcome && st.outcome !== 'right' && !d.hidden && segs.length) {
      const [p1, p2] = segs[segs.length - 1];
      const m = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
      d.style.marginLeft = vert ? '' : Math.round(m.x + 36) + 'px';
      const pin = rel($('.landing .pin', d).getBoundingClientRect());
      const e = { x: pin.cx, y: pin.cy };
      const path = `M${m.x},${m.y} C${m.x},${(m.y + (e.y - m.y) * 0.75).toFixed(1)} ${e.x - 34},${e.y} ${e.x - 8},${e.y}`;
      const dashed = st.outcome === 'none' || st.dismissed;
      out += `<circle class="fork" cx="${m.x}" cy="${m.y}" r="2.6"/><path class="branch${dashed ? ' dashed' : ''}" d="${path}" marker-end="url(#head)"/>`;
    }
    svg.innerHTML = out;
  }

  /* ---------- lexicon entry (CM2031) ---------- */
  const BASIS = { notes: 'lecture notes', key: 'answer key', script: 'handwritten script' };
  function famOf(e) {
    const n = M31.nodes.find((x) => x.key === e.family), m = M31.margin.find((x) => x.key === e.family);
    let pair = null;
    if (e.id in M31.entryPair) pair = M31.entryPair[e.id]; else if (n) pair = n.pairs[0];
    return { n, m, pair };
  }
  function miniFlow(e) {
    const { n, pair } = famOf(e);
    if (!n || !pair) return `<p class="note">${esc(e.family)} sits outside the two columns.</p>`;
    const W = 300, H = 92, a = { x: 10, y: 30 }, f = { x: W / 2, y: 62 }, b = { x: W - 12, y: 30 };
    return `<svg class="mini" viewBox="0 0 ${W} ${H}" width="100%" aria-label="${esc(lab(M31, 's', pair[0]))} to ${esc(lab(M31, 'k', pair[1]))}">
      <path class="w lit" d="${curve(a, f, false)}"/><path class="w lit" d="${curve(f, { x: b.x - 7, y: b.y }, false)}" marker-end="url(#head)"/>
      <circle class="pd" cx="${a.x - 3}" cy="${a.y}" r="2.2"/><circle class="pd" cx="${a.x + 4}" cy="${a.y}" r="2.2"/>
      <circle class="ph" cx="${b.x}" cy="${b.y}" r="4"/>
      <g transform="translate(${f.x - 9},${f.y - 9})">${shapeSvgInline(n.glyph, 18)}</g>
      <text x="${a.x - 6}" y="${a.y - 12}" class="ml">${esc(lab(M31, 's', pair[0]))}</text>
      <text x="${b.x + 4}" y="${b.y - 12}" class="ml" text-anchor="end">${esc(lab(M31, 'k', pair[1]))}</text>
      <text x="${f.x}" y="${f.y + 24}" class="ml" text-anchor="middle">${esc(n.label)}</text></svg>`;
  }
  const shapeSvgInline = (shape, s) => `<g class="glyph"><g class="bg">${shapePath(shape, s)}</g><g class="ol">${shapePath(shape, s)}</g></g>`;

  function renderEntry(id) {
    S.mod = 'cm2031';
    const e = F.cm2031.entries.find((x) => x.id === id) || F.cm2031.entries.find((x) => x.id === 'e2-zaitsev-hofmann');
    const { n, m, pair } = famOf(e);
    const ch = chunk31[e.chunk];
    const scale = vertical() ? 1.05 : 1.6;
    const plus = '<span class="plus">+</span>';
    const twins = n ? M31.nodes.filter((x) => x.pairs.some((p) => pair && p[0] === pair[0] && p[1] === pair[1])).flatMap((x) => x.entries).filter((x) => x.id !== e.id) : [];
    const crumb = n ? `${esc(CAT[n.cat].label)} · ${esc(lab(M31, 's', pair[0]))} → ${esc(lab(M31, 'k', pair[1]))}` : 'outside the two columns';
    $('#view').innerHTML = `<main class="entry">
      <section class="emain">
        <p class="crumb"><a href="#/cm2031" class="back" data-fam="${esc(e.family)}">← CM2031 map</a> <span>${crumb}</span></p>
        <h1>${e.name}</h1>
        <figure class="rxn">
          <div class="side">${e.r.map((s) => mol(s, scale)).join(plus)}</div>
          <div class="rarrow"><span class="above">${e.above}</span><svg viewBox="0 0 120 12" width="120" height="12" aria-hidden="true"><path d="M2,6 L110,6" class="ra"/><path d="M106,1.5 L118,6 L106,10.5 L108.5,6 Z" class="rh"/></svg></div>
          <div class="side">${e.p.map((s) => mol(s, scale)).join(plus)}</div>
        </figure>
        <p class="change">${e.change}</p>
        <p class="rule">${e.rule}</p>
        <dl class="facts">
          <dt>Reagent</dt><dd>${e.reagent}</dd>
          <dt>Seen</dt><dd>${(e.seen || []).map(esc).join('<br>')}</dd>
          <dt>Chunk</dt><dd>${ch ? `${ch.id} ${esc(ch.name)}, ${ch.marks} marks` : esc(e.chunk)}</dd>
        </dl>
        ${(e.differs || []).map((d) => `<section class="neq">
          <p class="neq-head"><span class="neq-badge" aria-label="course differs from textbook">≠</span> Course ≠ textbook <span class="basis">evidence: ${esc(BASIS[d.basis] || d.basis)} · ${esc(d.source)}</span></p>
          <dl><dt>Course</dt><dd>${d.course}</dd><dt>Textbook</dt><dd>${d.textbook}</dd><dt>Write</dt><dd>${d.use}</dd></dl>
        </section>`).join('')}
      </section>
      <aside class="eside">
        <h4>Where it sits</h4>
        ${miniFlow(e)}
        ${n && n.note ? `<p class="note">${esc(n.note)}</p>` : ''}
        ${twins.length ? `<h4>Same arrow, other outcomes</h4><ol class="entries">${twins.map((t) => entryRow(t, M31)).join('')}</ol>` : ''}
      </aside>
    </main>`;
    $('.crumb .back').addEventListener('click', () => {
      const fk = n ? n.key : m ? m.key : null;
      if (fk) { S.open = { t: n ? 'fam' : 'mar', id: fk }; S.pinned = { t: n ? 'fam' : 'mar', id: fk }; }
    });
  }

  /* ---------- router ---------- */
  function route() {
    const h = location.hash.replace(/^#\/?/, '') || 'cm2031';
    const [a, b] = h.split('/');
    const prevMod = S.mod;
    if (a === 'cm2041' || a === 'cm2031') {
      if (a !== prevMod) { S.open = null; S.pinned = null; }
      S.hover = null; renderMap(a);
    } else if (a === 'practice') renderPractice(Number(b) || 0);
    else if (a === 'entry') renderEntry(b);
    else renderMap('cm2031');
    $$('.mods a').forEach((x) => x.classList.toggle('on', x.dataset.mod === S.mod));
    document.body.dataset.view = a;
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if ($('.home') && S.vert !== vertical()) renderMap(S.mod); else if ($('.board')) drawWires(); if ($('.work')) drawFlow(S.pst || {}); }, 60); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if ($('.board')) drawWires(); if ($('.work')) drawFlow(S.pst || {}); });
  route();
})();
