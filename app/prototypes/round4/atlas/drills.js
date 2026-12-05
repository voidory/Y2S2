/* Atlas: the options of the choice drills (translate, disconnect), and the rule they must keep: no distractor may share
   the asked value with the key. Pure functions over the data (atlas, layout), so drills.test.mjs can run every question
   in node. session.js calls them with the page's state; the seed is the session count. */
(function (root) {
  'use strict';
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  const rng = (seed) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const shuffle = (a, rr) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rr() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function make({ A, V, nameHTML = (r) => r.name, esc = (s) => String(s) }) {
    const R = Object.fromEntries(A.reactions.map((r) => [r.id, r]));
    const FG = Object.fromEntries(A.fg.map((f) => [f.id, f]));
    const MOT = Object.fromEntries(A.motifs.map((m) => [m.id, m]));
    const hasEx = (r) => !!(r.ex && r.from && r.from.length && r.to && r.to.length);
    const edgeParts = (g) => { const [pa, cc] = g.replace(/^(edge|syn):/, '').split('|'), [x, y] = pa.split('>'); return { x, y, cc: !!cc }; };

    /* ---- the asked value. Translate to mech, dis: the reaction's place (one group); to rea: its reagent family; to
       fg: the class move (in -> out, C–C or not). An fg option is also true when the reaction lists both classes. */
    function trueFor(vid, r, g) {
      if (vid === 'fg') { const e = edgeParts(g); return r.from.includes(e.x) && r.to.includes(e.y) && e.cc === !!r.cc; }
      if (vid === 'rea') return g === 'rc:' + (r.reagentClass || '__none');
      return V[vid].place[r.id] === g;
    }
    function optLabel(vid, o) {
      if (o.label) return o.label;
      if (vid === 'fg') { const e = edgeParts(o.g); return `${FG[e.x].short} → ${FG[e.y].short}${e.cc ? ', C–C bond made' : ''}`; }
      const g = V[vid].groups[o.g]; return g ? g.name : o.g;
    }

    /* ---- translate: place the reaction in another view */
    function translateOpts(q, seed = 0) {
      const r = R[q.r], v = V[q.to], rr = rng(hash(q.r + q.to + seed));
      const ans = q.to === 'fg' ? 'edge:' + r.from[0] + '>' + r.to[0] + (r.cc ? '|cc' : '') : q.to === 'rea' ? 'rc:' + (r.reagentClass || '__none') : v.place[q.r];
      let cands = [];
      if (q.to === 'mech') {
        const [src, snk] = (ans.startsWith('cell:') ? ans.slice(5).split('|') : [null, null]);
        cands = Object.keys(v.groups).filter((g) => g.startsWith('cell:') || g.startsWith('det:')).map((g) => {
          const [a, b] = g.startsWith('cell:') ? g.slice(5).split('|') : [null, null];
          const d = src ? (a === src ? 0 : 1) + (b === snk ? 0 : 1) + (v.groups[g].members.length ? 0 : 0.3) : (g.startsWith('det:') ? 0 : 1.5);
          return { g, d: d + rr() * 0.5 };
        });
      } else if (q.to === 'fg') {
        const a = r.from[0], b = r.to[0];
        cands = Object.keys(v.groups).filter((g) => g.startsWith('edge:')).map((g) => {
          const e = edgeParts(g);
          return { g, d: (e.x === a ? 0 : 1) + (e.y === b ? 0 : 1) + (e.cc === !!r.cc ? 0 : 0.5) + rr() * 0.5 };
        });
        // the same move with the C–C reading flipped is the most useful distractor; add it if no reaction draws it
        cands.push({ g: 'syn:' + a + '>' + b + (r.cc ? '' : '|cc'), d: 0.2 });
        A.fg.filter((f) => f.id !== b && f.id !== a && FG[b] && (f.band === FG[b].band || f.ox === FG[b].ox)).slice(0, 6)
          .forEach((f) => cands.push({ g: 'syn:' + a + '>' + f.id + (r.cc ? '|cc' : ''), d: 1 + rr() }));
      } else if (q.to === 'rea') {
        const col = String(v.place[q.r]).split('|')[1];
        cands = Object.keys(v.groups).filter((g) => g.startsWith('rc:')).map((g) => ({ g, d: (v.groups['rcell:' + g.slice(3) + '|' + col] || { members: [] }).members.length ? 0 : 1 + rr() }));
      } else {
        const tier = (g) => (g.startsWith('nomotif') ? 3 : (v.marks.find((m) => m.g === g) || {}).y || 0);
        cands = Object.keys(v.groups).filter((g) => g.startsWith('motif:') || g.startsWith('nomotif:')).map((g) => ({ g, d: Math.abs(tier(g) - tier(ans)) / 100 + rr() }));
      }
      // the rule: a distractor must be false for this reaction in the asked dimension, and read differently from the key
      const keyLabel = optLabel(q.to, { g: ans });
      const seen = new Set([keyLabel]);
      cands = cands.sort((x, y) => x.d - y.d).filter((c) => {
        if (c.g === ans || trueFor(q.to, r, c.g)) return false;
        const l = optLabel(q.to, c); if (seen.has(l)) return false; seen.add(l); return true;
      });
      const opts = [{ g: ans, right: true }, ...cands.slice(0, 4)].map((o) => ({ ...o, label: optLabel(q.to, o) }));
      return shuffle(opts, rng(hash('o' + q.r + seed)));
    }

    /* ---- disconnect, part 1: which motif does the product hold? Distractors: other motifs, or "no motif" */
    function motifOpts(q, seed = 0) {
      const r = R[q.r], rr = rng(hash('m' + q.r + seed));
      const others = A.motifs.filter((m) => m.id !== r.motif).map((m) => ({ g: 'motif:' + m.id, d: rr() }));
      const opts = [{ g: 'motif:' + r.motif, right: true }, ...others.sort((a, b) => a.d - b.d).slice(0, 3), { g: 'nomotif:cc' }].slice(0, 5)
        .map((o) => { const m = o.g.startsWith('motif:') ? MOT[o.g.slice(6)] : null; return { ...o, label: m ? m.name : V.dis.groups[o.g].name, sc: m && m.glyph ? esc(m.glyph) : '' }; });
      return shuffle(opts, rng(hash('mo' + q.r)));
    }
    /* ---- disconnect, part 2: which reaction makes it? Every reaction tagged with the same motif is right; the
       distractors come only from reactions with another motif (C–C makers first: the plausible ones) */
    function rxnOpts(q, seed = 0) {
      const r = R[q.r], rr = rng(hash('x' + q.r + seed));
      const pool = A.reactions.filter((x) => x.id !== r.id && hasEx(x) && x.motif !== r.motif && x.name !== r.name).map((x) => ({ id: x.id, d: (x.motif ? 0 : x.cc ? 1 : 2) + rr() * 1.5 }));
      const opts = [{ id: r.id, right: true }, ...pool.sort((a, b) => a.d - b.d).slice(0, 4)].map((o) => ({ ...o, html: nameHTML(R[o.id]), motif: R[o.id].motif || null }));
      return shuffle(opts, rng(hash('xo' + q.r)));
    }
    const sameMotif = (rid) => A.reactions.filter((x) => x.motif && x.motif === R[rid].motif && hasEx(x)).map((x) => x.id);

    /* ---- the check, over every question the page can make: returns the breaches (empty when the rule holds) */
    function check(seeds = [0, 1, 2, 3]) {
      const bad = []; let n = 0;
      for (const r of A.reactions) {
        if (!hasEx(r)) continue;
        for (const seed of seeds) {
          for (const to of ['mech', 'fg', 'dis', 'rea']) {
            if (!V[to].place[r.id] || V[to].place[r.id] === 'tray') continue;
            const o = translateOpts({ r: r.id, to }, seed); n++;
            if (o.filter((x) => x.right).length !== 1) bad.push(`translate ${r.id} → ${to}: ${o.filter((x) => x.right).length} keys`);
            o.filter((x) => !x.right).forEach((x) => { if (trueFor(to, r, x.g)) bad.push(`translate ${r.id} → ${to}: distractor "${x.label}" is true`); });
            const labels = o.map((x) => x.label); if (new Set(labels).size !== labels.length) bad.push(`translate ${r.id} → ${to}: two options read the same`);
          }
          if (r.motif && MOT[r.motif]) {
            const m = motifOpts({ r: r.id }, seed), x = rxnOpts({ r: r.id }, seed); n += 2;
            m.filter((o) => !o.right).forEach((o) => { if (o.g === 'motif:' + r.motif) bad.push(`motif ${r.id}: distractor is the key motif`); });
            x.filter((o) => !o.right).forEach((o) => { if (o.motif === r.motif) bad.push(`reaction ${r.id}: distractor ${o.id} makes the same motif`); });
          }
        }
      }
      return { questions: n, bad };
    }
    return { translateOpts, motifOpts, rxnOpts, optLabel, trueFor, sameMotif, check };
  }
  root.AtlasDrills = { make, hash, rng };
})(typeof window !== 'undefined' ? window : globalThis);
