/* Cabinet: specimens you can pick up and sort. Static mock; vanilla JS. */
(() => {
'use strict';
const F = window.FIXTURE;
const ENT = F.cm2031.entries;
ENT.forEach((e, i) => { e.no = i + 1; });
const byId = Object.fromEntries(ENT.map(e => [e.id, e]));
const PROG = F.sampleProgress;

/* ---------- Flynn & Ogilvie 2015 categories, and how fixture families map onto them ----------
   Definitions follow app/prototypes/BRIEF.md. The family -> category map and the "why" lines are
   Claude-written; uncertain ones carry unsure:true and are listed in NOTES.md. */
const CATS = [
  { id: 'ab',  name: 'Acid–base',         mob: 'Acid–base',              def: 'Proton transfer.' },
  { id: 'pn',  name: 'π nucleophiles',    mob: 'π nucleo­philes',   def: 'A π bond attacks an electrophile: E⁺ → π, E⁺ → arene, enolates.' },
  { id: 'pe',  name: 'π electrophiles',   mob: 'π electro­philes',  def: 'A nucleophile attacks a π bond: Nu → C=O, Nu → C=C–C=O.' },
  { id: 'se',  name: 'σ electrophiles',   mob: 'σ electro­philes',  def: 'A nucleophile or base attacks across a C–LG σ bond: Nu → sp³ C–LG, elimination.' },
  { id: 'out', name: 'Outside the scheme', mob: 'Outside',               def: 'Redox, radicals and organometallics sit outside or across the four patterns.' },
];
const CAT = Object.fromEntries(CATS.map(c => [c.id, c]));
const FAM = {
  'Enolates':          { cat: 'pn',  why: 'The enolate’s C=C π bond attacks the electrophile.' },
  'E⁺ → π':            { cat: 'pn',  why: 'The alkene or alkyne π bond attacks the electrophile.' },
  'E⁺ → arene (SEAr)': { cat: 'pn',  why: 'The arene π system attacks the electrophile.' },
  'Nu → C=O':          { cat: 'pe',  why: 'The nucleophile adds to the carbon of C=O.' },
  'Nu → C=C–C=O':      { cat: 'pe',  why: 'The nucleophile adds at the β-carbon of the conjugated C=O.' },
  'Nu → sp3 C–LG':     { cat: 'se',  why: 'The nucleophile attacks across a C–LG σ bond.' },
  'Elimination':       { cat: 'se',  why: 'A base takes the H as the C–LG σ bond breaks: the same σ electrophile, attacked at H.' },
  'Reduction':         { cat: 'out', why: 'Redox is filed outside the four patterns.' },
  'Oxidation':         { cat: 'out', why: 'Redox is filed outside the four patterns.' },
  'Radical':           { cat: 'out', why: 'One-electron steps sit outside the two-electron patterns.' },
  'Organometallics':   { cat: 'out', why: 'Making the reagent (metal insertion, exchange) sits outside the four patterns.' },
  'Nu → arene':        { cat: 'out', why: '' },
};
/* Per-entry overrides: the sort is marked by mechanism, not by the family label. `also` = a second drawer accepted
   when the card does not fit one pattern cleanly; the card says so after Check. Every override is listed in NOTES.md. */
const MIXED = 'The diazonium cards are mixed, so they are filed outside as a group: diazotisation (the amine N attacks NO⁺), ' +
  'Sandmeyer (electron transfer from Cu, radical), Balz–Schiemann (loss of N₂ to an aryl cation).';
const HYDRIDE = { cat: 'pe', pile: 'Hydride → C=O', why: 'Hydride adds to the carbon of C=O: a Nu → C=O step.',
  also: ['out'], alsoWhy: 'it is also a reduction, which the scheme can file outside.' };
const ENTRY = {
  'nabh4': HYDRIDE,
  'lialh4': HYDRIDE,
  'lindlar': { cat: 'out', why: 'H₂ adds on the surface of a metal catalyst: no polar two-electron pattern.' },
  'diazotisation': { cat: 'out', why: MIXED, also: ['pe'], alsoWhy: 'the amine N attacks NO⁺, a nucleophile adding to a π electrophile.' },
  'sandmeyer': { cat: 'out', why: MIXED },
  'balz-schiemann': { cat: 'out', why: MIXED, also: ['se'], alsoWhy: 'N₂ leaves to give an aryl cation that fluoride captures, close to a σ electrophile losing its leaving group.' },
  'haloform': { also: ['pe'], alsoWhy: 'after the enolate halogenations, hydroxide adds to C=O and CBr₃⁻ leaves (Nu → C=O).' },
};
function truth(e) {
  const f = FAM[e.family], o = ENTRY[e.id] || {};
  return { cat: o.cat || f.cat, why: o.why || f.why, also: o.also || [], alsoWhy: o.alsoWhy || '', pile: o.pile || e.family, override: !!o.cat && o.cat !== f.cat };
}
const eitherText = t => `Either drawer accepted: ${[t.cat, ...t.also].map(k => CAT[k].name).join(' or ')}; ${t.alsoWhy}`;
const famShort = f => f.replace('sp3', 'sp³').replace(' (SEAr)', '');
/* ring order: sector -> family piles. Acid-base has no lexicon entry, so it holds an empty slot. */
const SECTORS = [
  { cat: 'ab',  fams: [] },
  { cat: 'pn',  fams: ['Enolates', 'E⁺ → π', 'E⁺ → arene (SEAr)'] },
  { cat: 'pe',  fams: ['Nu → C=O', 'Hydride → C=O', 'Nu → C=C–C=O'] },
  { cat: 'se',  fams: ['Nu → sp3 C–LG', 'Elimination'] },
  { cat: 'out', fams: ['Reduction', 'Oxidation', 'Radical', 'Organometallics', 'Nu → arene'] },
];
/* surface classes: what the starting material looks like (Claude's reading of each reactant drawing). */
const SURF = [
  { id: 'hal', name: 'Halides',            def: 'C–Br, C–I on the start.' },
  { id: 'oh',  name: 'Alcohols',           def: 'C–OH on the start.' },
  { id: 'co',  name: 'C=O compounds',      def: 'Aldehydes, ketones, esters, amides, enones.' },
  { id: 'cc',  name: 'Alkenes, alkynes',   def: 'C=C or C≡C, nothing else.' },
  { id: 'ar',  name: 'Arenes',             def: 'A benzene ring carries the change.' },
];
const SURF_OF = {
  'sn2-inversion': 'hal', 'sn2-cyanide': 'hal', 'tin-hydride': 'hal', 'giese': 'hal', 'e2-zaitsev-hofmann': 'hal',
  'e2-antiperiplanar': 'hal', 'organometallic-formation': 'hal', 'li-halogen-exchange': 'hal',
  'tosylation': 'oh', 'pcc-pdc-dry': 'oh', 'pdc-wet': 'oh', 'e1-dehydration': 'oh',
  'acetylide-carbonyl': 'co', 'grignard-carbonyl': 'co', 'grignard-ester': 'co', 'haloform': 'co', 'kinetic-enolate': 'co',
  'thermodynamic-enolate': 'co', 'cuprate-conjugate': 'co', 'michael': 'co', 'hetero-michael': 'co', 'nabh4': 'co', 'lialh4': 'co',
  'alkyne-hydration': 'cc', 'alkyne-hydroboration': 'cc', 'bromohydrin': 'cc', 'lindlar': 'cc', 'hbr-peroxide': 'cc',
  'benzylic-oxidation': 'ar', 'sear-directing': 'ar', 'nitration': 'ar', 'halogenation-arene': 'ar', 'diazotisation': 'ar',
  'sandmeyer': 'ar', 'balz-schiemann': 'ar',
};
const catOf = e => truth(e).cat;
const chunk31 = Object.fromEntries(F.cm2031.chunks.map(c => [c.id, c]));

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c));
  return el;
}
const isSmall = () => window.innerWidth < 700;
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hash01 = s => { let x = 2166136261; for (const ch of s) { x ^= ch.charCodeAt(0); x = Math.imul(x, 16777619); } return ((x >>> 0) % 10000) / 10000; };
const progOf = key => PROG[key] || null;
const num = s => parseFloat(String(s).replace(/[−–]/g, '-').replace(',', '.').replace(/\s/g, ''));

/* Reaction drawing scaled to fit a box: reactants (+) -> products. */
function rxn(e, { w, h: bh, max = 1, label = false, arrow = 20 }) {
  const parse = s => { const m = s.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); return { s, w: +m[1], h: +m[2] }; };
  const R = e.r.map(parse), P = e.p.map(parse);
  const all = R.concat(P);
  const arrW = label ? Math.max(arrow, 9 * e.above.replace(/<[^>]+>/g, '').length + 16) : arrow;
  const plus = (R.length - 1 + P.length - 1) * 12;
  const gaps = (all.length + R.length + P.length) * 3;
  const fixed = arrW + plus + gaps;
  const sw = all.reduce((a, m) => a + m.w, 0), mh = Math.max(...all.map(m => m.h));
  const sc = Math.max(0.12, Math.min(max, (w - fixed) / sw, bh / mh));
  const mol = m => { const sp = h('span', { class: 'm', html: m.s }); const sv = sp.firstElementChild; sv.setAttribute('width', (m.w * sc).toFixed(1)); sv.setAttribute('height', (m.h * sc).toFixed(1)); return sp; };
  const box = h('span', { class: 'rx' });
  R.forEach((m, i) => { if (i) box.append(h('span', { class: 'plus' }, '+')); box.append(mol(m)); });
  const ar = h('span', { class: 'arr' });
  if (label) ar.append(h('span', { class: 'lab', html: e.above }));
  ar.insertAdjacentHTML('beforeend', `<svg width="${arrW}" height="8" viewBox="0 0 ${arrW} 8"><path d="M1 4H${arrW - 2}M${arrW - 7} 1L${arrW - 1.5} 4L${arrW - 7} 7" fill="none" stroke="currentColor" stroke-width="1.1"/></svg>`);
  box.append(ar);
  P.forEach((m, i) => { if (i) box.append(h('span', { class: 'plus' }, '+')); box.append(mol(m)); });
  return box;
}

/* Specimen card: drawing + reagent, like a herbarium label. Names are kept off the card face so a sort
   tests the pattern, not the title. */
function specCard(e, { big = false, showProg = true } = {}) {
  const small = isSmall();
  const cw = big ? (small ? 150 : 176) : (small ? 92 : 128);
  const ch = big ? (small ? 112 : 132) : (small ? 70 : 96);
  const p = progOf(e.chunk);
  const card = h('div', { class: 'spec' + (big ? ' big' : '') + (p || !showProg ? '' : ' faint'), tabindex: '0', role: 'button', 'data-id': e.id,
    'aria-label': `Specimen ${e.no}: ${e.above.replace(/<[^>]+>/g, '')}` });
  card.style.setProperty('--cw', cw + 'px'); card.style.setProperty('--ch', ch + 'px');
  const top = h('div', { class: 'spec-top' }, h('span', null, `No. ${e.no}`),
    h('span', null, showProg ? e.chunk.split('/')[1] : '', e.differs && e.differs.length ? h('span', { class: 'ne', title: 'Course differs from textbook' }, '≠') : null));
  const padX = big ? 18 : (small ? 10 : 14);
  const drawH = ch - (big ? 44 : (small ? 30 : 38));
  card.append(top, h('div', { class: 'rx' }, rxn(e, { w: cw - padX, h: drawH, max: big ? 0.75 : 0.6, arrow: small && !big ? 12 : 16 })),
    h('div', { class: 'reag', html: e.above }));
  if (p && showProg) {
    const t = h('span', { class: 'tally', title: `${p.n} sample attempts` });
    for (let i = 0; i < Math.min(p.n, 8); i++) t.append(h('i'));
    card.append(t);
  }
  card._w = cw; card._h = ch;
  return card;
}

/* ---------- app state ---------- */
const S = {
  mod: 'cm2031', view31: 'ring', view41: 'area',
  rot: 0, fanned: null,
  sort: null,
};
S.rot = -ringSlots().slots.find(sl => sl.fam === 'Nu → sp3 C–LG').a; // first visit: the heaviest sector at the pointer
try { const v = localStorage.getItem('cabinet.rot2'); if (v !== null && !isNaN(+v)) S.rot = +v; } catch (_) {}

const stage = $('#stage'), overlay = $('#overlay'), views = $('#views');

function setHash() {
  const v = S.mod === 'cm2031' ? S.view31 : S.view41;
  history.replaceState(null, '', `#${S.mod}/${v}`);
}
function render() {
  document.querySelectorAll('.modules button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mod === S.mod));
  const opts = S.mod === 'cm2031'
    ? [['ring', 'ring'], ['pattern', 'pattern sort'], ['surface', 'surface sort']]
    : [['area', 'by area'], ['marks', 'by marks'], ['kind', 'by kind']];
  const cur = S.mod === 'cm2031' ? S.view31 : S.view41;
  views.replaceChildren(...opts.map(([k, lab]) => h('button', { type: 'button', 'aria-pressed': String(k === cur), onclick: () => {
    if (S.mod === 'cm2031') S.view31 = k; else S.view41 = k; setHash(); render();
  } }, lab)));
  stopRing();
  $('#sampleNote').hidden = S.mod === 'cm2031' && S.view31 !== 'ring';
  stage.className = 'stage';
  stage.replaceChildren();
  if (S.mod === 'cm2031') {
    if (S.view31 === 'ring') renderRing();
    else if (S.view31 === 'pattern') renderSort();
    else renderSurface();
  } else render41();
}
document.querySelectorAll('.modules button').forEach(b => b.addEventListener('click', () => { S.mod = b.dataset.mod; setHash(); render(); }));

/* =====================================================================
   CM2031 home: the ring. Sectors = Flynn & Ogilvie categories, piles = families.
   ===================================================================== */
let ringCtx = null;
const isPhone = () => window.innerWidth <= 480;
function ringGeom() {
  const W = window.innerWidth, H = window.innerHeight, small = W < 700, phone = W <= 480;
  const cw = small ? 92 : 128, ch = small ? 70 : 96;
  if (phone) {
    // Phone: a ring larger than the screen, its top arc on screen. The pile at the pointer is drawn large
    // (focus layer); its neighbours sit at the screen edges, partly off-screen.
    const slotDeg = ringSlots().slotDeg;
    const R = (W / 2 - 4) / Math.sin(slotDeg * Math.PI / 180);
    const focusY = Math.round(H * 0.36);
    return { W, H, small, phone, cw, ch, cx: W / 2, cy: focusY + R, R, focusY };
  }
  const cx = W / 2, cy = small ? H * 0.54 : H / 2 + 14;
  const R = small ? Math.min(W * 0.6, H * 0.31) : Math.min(W * 0.4, H * 0.385);
  return { W, H, small, phone, cw, ch, cx, cy, R };
}
function ringSlots() {
  const gap = 0.75; let u = 0; const slots = []; const secs = [];
  SECTORS.forEach(sec => {
    const s0 = u; u += gap / 2;
    const fams = sec.fams.length ? sec.fams : [null];
    fams.forEach(f => { slots.push({ cat: sec.cat, fam: f, u: u + 0.5 }); u += 1; });
    u += gap / 2; secs.push({ cat: sec.cat, u0: s0, u1: u });
  });
  const k = 360 / u;
  slots.forEach(s => { s.a = s.u * k; });
  secs.forEach(s => { s.a0 = s.u0 * k; s.a1 = s.u1 * k; s.am = (s.a0 + s.a1) / 2; });
  return { slots, secs, slotDeg: k };
}
function renderRing() {
  const ring = h('div', { class: 'ring', 'aria-label': 'Ring of specimen cards. Drag to spin.' });
  const svgNS = 'http://www.w3.org/2000/svg';
  const wheel = document.createElementNS(svgNS, 'svg'); wheel.setAttribute('class', 'wheel');
  const centre = h('div', { class: 'centre' });
  ring.append(wheel);
  const { slots, secs, slotDeg } = ringSlots();
  const piles = slots.map(sl => {
    const cards = sl.fam ? ENT.filter(e => truth(e).pile === sl.fam).map(e => {
      const c = specCard(e); c._jit = (hash01(e.id) - 0.5) * 9; return c;
    }) : [];
    if (!sl.fam) {
      const q1 = chunk31.Q1;
      const g = ringGeom();
      const el = h('div', { class: 'slot-empty', style: `--cw:${g.cw}px;--ch:${g.ch}px` },
        g.small ? h('span', null, h('b', null, `${q1.id}`), ` ${q1.marks} marks. No reagent cards.`)
          : h('span', null, 'No reagent cards. ', h('b', null, `${q1.id} ${q1.name}`), `: ${q1.marks} marks`));
      el._w = g.cw; el._h = g.ch; el._jit = -3;
      cards.push(el);
    }
    cards.forEach(c => ring.append(c));
    return { sl, cards };
  });
  const focus = h('div', { class: 'focus' });
  ring.append(centre, focus);
  stage.append(ring);
  ringCtx = { ring, wheel, centre, focus, piles, slots, secs, slotDeg, raf: 0, vel: 0, anim: null, lastSec: null, focusPile: undefined };
  if (isPhone()) {
    S.fanned = null;
    if (!pileAtPointer()) { // land on a pile so the first screen shows a readable card
      let best = 0, bd = 1e9;
      slots.forEach(sl => { const d = ((-(sl.a) - S.rot) % 360 + 540) % 360 - 180; if (Math.abs(d) < bd) { bd = Math.abs(d); best = d; } });
      S.rot += best;
    }
  }
  layoutRing();
  setFocus();
  bindRing();
}
function layoutRing() {
  const c = ringCtx; if (!c) return;
  const g = ringGeom();
  const rad = d => d * Math.PI / 180;
  c.piles.forEach(({ sl, cards }) => {
    const hide = g.phone && c.focusPile === sl.fam && sl.fam;
    cards.forEach(card => { card.style.visibility = hide ? 'hidden' : ''; });
    const th = rad(sl.a + S.rot);
    const st = Math.sin(th), ct = Math.cos(th);
    const x = g.cx + g.R * st, y = g.cy - g.R * ct;
    const base = g.phone ? 6 * Math.sin(th) : 16 * Math.sin(2 * th);
    const fan = S.fanned === sl.fam && sl.fam;
    const n = cards.length;
    cards.forEach((card, i) => {
      let ox, oy, r;
      if (fan) {
        const k = (i - (n - 1) / 2) * (card._w * 1.04);
        ox = ct * k - st * card._h * 0.35; oy = st * k + ct * card._h * 0.35;
        r = base * 0.4 + card._jit * 0.3;
      } else {
        ox = (i - (n - 1) / 2) * 5; oy = -(i - (n - 1) / 2) * 6; r = base + card._jit;
      }
      card.style.transform = `translate(${(x + ox - card._w / 2).toFixed(1)}px, ${(y + oy - card._h / 2).toFixed(1)}px) rotate(${r.toFixed(2)}deg)`;
      card.style.zIndex = fan ? 60 + i : Math.round(10 + (y / g.H) * 20) + i;
    });
  });
  drawWheel(g);
}
function arcPath(cx, cy, r, a0, a1) {
  // angles in degrees, 0 = top, clockwise. Draws upright text: flips on the lower half.
  const am = ((a0 + a1) / 2 % 360 + 360) % 360;
  const pt = a => [cx + r * Math.sin(a * Math.PI / 180), cy - r * Math.cos(a * Math.PI / 180)];
  if (am > 90 && am < 270) { const [x0, y0] = pt(a1), [x1, y1] = pt(a0); return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 0 0 ${x1.toFixed(1)} ${y1.toFixed(1)}`; }
  const [x0, y0] = pt(a0), [x1, y1] = pt(a1); return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
}
function drawWheel(g) {
  const c = ringCtx; const rot = S.rot;
  const rW = g.phone ? g.R - g.ch / 2 - 22 : g.R - g.ch / 2 - (g.small ? 18 : 34);
  const rFam = rW - 15, rSec = g.phone ? g.cy - 100 : g.small ? rW - 22 : rW - 44;
  const top = ((-rot) % 360 + 360) % 360;
  const cur = c.secs.find(s => top >= s.a0 && top < s.a1) || c.secs[0];
  let svg = `<circle class="hair" cx="${g.cx}" cy="${g.cy}" r="${rW}"/>`;
  c.secs.forEach(s => {
    const a = (s.a0 + rot) * Math.PI / 180;
    if (g.phone) { svg += `<line class="tick sec" x1="${g.cx + (rW - 9) * Math.sin(a)}" y1="${g.cy - (rW - 9) * Math.cos(a)}" x2="${g.cx + (rW + 9) * Math.sin(a)}" y2="${g.cy - (rW + 9) * Math.cos(a)}"/>`; return; }
    svg += `<line class="tick sec" x1="${g.cx + (rW - 9) * Math.sin(a)}" y1="${g.cy - (rW - 9) * Math.cos(a)}" x2="${g.cx + (rW + 9) * Math.sin(a)}" y2="${g.cy - (rW + 9) * Math.cos(a)}"/>`;
    const span = (s.a1 - s.a0) * 0.96;
    const id = 'sec-' + s.cat;
    svg += `<path id="${id}" d="${arcPath(g.cx, g.cy, rSec, s.am + rot - span / 2, s.am + rot + span / 2)}" fill="none"/>`;
    const lab = g.small && CAT[s.cat].name === 'Outside the scheme' ? 'outside' : CAT[s.cat].name;
    svg += `<text class="sec${s === cur ? ' on' : ''}" dy="${(((s.am + rot) % 360 + 360) % 360 > 90 && ((s.am + rot) % 360 + 360) % 360 < 270) ? 12 : 0}"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${lab}</textPath></text>`;
  });
  c.slots.forEach((sl, i) => {
    const a = (sl.a + rot) * Math.PI / 180;
    svg += `<line class="tick" x1="${g.cx + rW * Math.sin(a)}" y1="${g.cy - rW * Math.cos(a)}" x2="${g.cx + (rW + 6) * Math.sin(a)}" y2="${g.cy - (rW + 6) * Math.cos(a)}"/>`;
    if (!g.small && sl.fam) {
      const id = 'fam-' + i, span = c.slotDeg * 0.98;
      const am = ((sl.a + rot) % 360 + 360) % 360;
      svg += `<path id="${id}" d="${arcPath(g.cx, g.cy, rFam, sl.a + rot - span / 2, sl.a + rot + span / 2)}" fill="none"/>`;
      svg += `<text class="fam" dy="${am > 90 && am < 270 ? 9 : 0}"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${famShort(sl.fam)}</textPath></text>`;
    }
  });
  // fixed pointer at the top
  if (g.phone) {
    const at = pileAtPointer();
    const lab = CAT[cur.cat].name + (at && at.fam ? ` · ${famShort(at.fam)}` : '');
    svg += `<text class="sec on" x="${g.cx}" y="99" text-anchor="middle">${lab}</text>`;
  }
  if (g.phone) svg += `<line class="pointer" x1="${g.cx}" y1="107" x2="${g.cx}" y2="121"/><circle cx="${g.cx}" cy="121" r="2.6"/>`;
  else svg += `<line class="pointer" x1="${g.cx}" y1="${g.cy - rW - 16}" x2="${g.cx}" y2="${g.cy - rW}"/><circle cx="${g.cx}" cy="${g.cy - rW}" r="2.6"/>`;
  c.wheel.innerHTML = svg;
  c.wheel.setAttribute('width', g.W); c.wheel.setAttribute('height', g.H);
  if (c.lastSec !== cur.cat) { c.lastSec = cur.cat; fillCentre(cur.cat); }
  if (g.phone) { Object.assign(c.centre.style, { left: g.cx + 'px', top: Math.round(g.H * 0.70) + 'px', width: (g.W - 32) + 'px' }); return; }
  const cw = Math.max(160, (rSec - (g.small ? 18 : 30)) * 2 * 0.86);
  Object.assign(c.centre.style, { left: g.cx + 'px', top: g.cy + 'px', width: cw + 'px' });
}
function fillCentre(cat) {
  const c = ringCtx, C = CAT[cat];
  const sec = SECTORS.find(s => s.cat === cat);
  const fams = sec.fams.map(f => {
    const n = ENT.filter(e => truth(e).pile === f).length;
    return h('div', null, h('b', null, famShort(f)), ` · ${n} cards`);
  });
  const chunks = [...new Set(ENT.filter(e => catOf(e) === cat).map(e => e.chunk.split('/')[1]))].map(id => chunk31[id]);
  if (cat === 'ab') chunks.push(chunk31.Q1);
  const marks = chunks.reduce((a, ch) => a + ch.marks, 0);
  c.centre.replaceChildren(
    h('h2', null, C.name),
    h('p', { class: 'def' }, C.def),
    h('div', { class: 'fams' }, fams.length ? fams : h('div', null, 'No reagent cards in the lexicon.'),
      h('div', { style: 'margin-top:4px' }, `Chunks ${chunks.map(ch => ch.id).join(', ')}: ${marks} audited marks`)),
    h('div', { class: 'hint' }, isPhone() ? '(Drag sideways to spin. Tap a card at the edge to bring its pile here; tap a back card to bring it forward.)' : isSmall() ? '(Drag to spin. Tap a pile.)' : '(Drag or scroll to spin the ring. Point at a pile to fan it.)'));
}
function bindRing() {
  const c = ringCtx, ring = c.ring;
  let drag = null;
  const angleAt = (x, y) => { const g = ringGeom(); return Math.atan2(x - g.cx, -(y - g.cy)) * 180 / Math.PI; };
  ring.addEventListener('pointerdown', ev => {
    if (ev.button !== 0) return;
    cancelAnim();
    const card = ev.target.closest('.spec');
    drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, a: angleAt(ev.clientX, ev.clientY), rot: S.rot, moved: false, card, t: performance.now(), lastA: null, v: 0 };
    ring.setPointerCapture(ev.pointerId);
  });
  ring.addEventListener('pointermove', ev => {
    if (!drag || ev.pointerId !== drag.id) return;
    if (!drag.moved && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) > 6) { drag.moved = true; ring.classList.add('spinning'); if (S.fanned) { S.fanned = null; } clearFocus(); }
    if (!drag.moved) return;
    let a = angleAt(ev.clientX, ev.clientY), d = a - drag.a;
    if (d > 180) d -= 360; if (d < -180) d += 360;
    const now = performance.now();
    const prev = S.rot; S.rot = drag.rot + d;
    const dt = Math.max(1, now - drag.t); drag.v = (S.rot - prev) / dt * 16; drag.t = now;
    layoutRing();
  });
  const end = ev => {
    if (!drag || ev.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (!d.moved) {
      ring.classList.remove('spinning');
      if (d.card && d.card.classList.contains('fcard')) {
        const id = d.card.dataset.id, pile = truth(byId[id]).pile;
        if (+d.card.dataset.depth === 0) openEntry(id); else { S.front[pile] = id; renderFocus(); }
      } else if (d.card && isPhone()) {
        const pile = truth(byId[d.card.dataset.id]).pile;
        const sl = c.slots.find(x => x.fam === pile); if (sl) snap(sl);
      } else if (d.card) {
        const id = d.card.dataset.id, e = byId[id];
        if (S.fanned === truth(e).pile || ev.pointerType === 'mouse') openEntry(id);
        else { S.fanned = truth(e).pile; layoutRing(); }
      } else if (S.fanned) { S.fanned = null; layoutRing(); }
      return;
    }
    inertia(d.v);
  };
  ring.addEventListener('pointerup', end);
  ring.addEventListener('pointercancel', end);
  ring.addEventListener('wheel', ev => { ev.preventDefault(); cancelAnim(); ring.classList.add('spinning'); S.rot -= (ev.deltaY + ev.deltaX) * 0.06; layoutRing(); clearTimeout(c.wt); c.wt = setTimeout(() => snap(), 160); }, { passive: false });
  ring.addEventListener('pointerover', ev => {
    if (ev.pointerType !== 'mouse' || drag) return;
    const card = ev.target.closest('.spec'); if (!card) return;
    clearTimeout(c.unfan);
    const fam = truth(byId[card.dataset.id]).pile;
    if (S.fanned !== fam) { S.fanned = fam; layoutRing(); }
  });
  ring.addEventListener('pointerout', ev => {
    if (ev.pointerType !== 'mouse') return;
    const to = ev.relatedTarget && ev.relatedTarget.closest && ev.relatedTarget.closest('.spec');
    if (to) return;
    clearTimeout(c.unfan); c.unfan = setTimeout(() => { S.fanned = null; layoutRing(); }, 220);
  });
  ring.addEventListener('keydown', ev => {
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { S.rot += (ev.key === 'ArrowLeft' ? 1 : -1) * c.slotDeg; layoutRing(); saveRot(); }
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.dataset.id) { ev.preventDefault(); openEntry(ev.target.dataset.id); }
  });
}
/* Phone focus layer: the pile under the pointer, drawn large as a stack; back cards peek above the front one. */
S.front = {};
function pileAtPointer() {
  const c = ringCtx; let hit = null;
  c.slots.forEach(sl => { const d = ((-(sl.a) - S.rot) % 360 + 540) % 360 - 180; if (Math.abs(d) < c.slotDeg * 0.25) hit = sl; });
  return hit;
}
function clearFocus() { const c = ringCtx; if (!c || c.focusPile == null) return; c.focusPile = null; c.focus.replaceChildren(); layoutRing(); }
function setFocus() {
  const c = ringCtx; if (!c || !isPhone()) return;
  const sl = pileAtPointer();
  c.focusPile = sl && sl.fam ? sl.fam : null;
  renderFocus(); layoutRing();
}
function focusCard(e, fw) {
  const card = h('div', { class: 'spec fcard', tabindex: '0', role: 'button', 'data-id': e.id, 'aria-label': `Specimen ${e.no}` });
  card.style.setProperty('--cw', fw + 'px'); card.style.setProperty('--ch', 'auto');
  card.append(h('div', { class: 'spec-top' }, h('span', { html: `No. ${e.no} · ${e.above}` }),
    h('span', null, e.chunk.split('/')[1], e.differs && e.differs.length ? h('span', { class: 'ne' }, '≠') : null)));
  card.append(rxnV(e, fw - 24, 250));
  return card;
}
function rxnV(e, w, maxH) {
  // vertical reaction: reactants, then a down arrow with the reagent, then products; one scale for all
  const parse = s => { const m = s.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); return { s, w: +m[1], h: +m[2] }; };
  const R = e.r.map(parse), P = e.p.map(parse);
  const rowsH = (list, sc) => { let rows = [], cur = 0, hh = 0; list.forEach(m => { const mw = m.w * sc + (cur ? 14 : 0); if (cur && cur + mw > w) { rows.push(hh); cur = m.w * sc; hh = m.h * sc; } else { cur += mw; hh = Math.max(hh, m.h * sc); } }); rows.push(hh); return rows.reduce((a, b) => a + b, 0); };
  let sc = Math.min(1.5, w / Math.max(...R.concat(P).map(m => m.w)));
  for (let i = 0; i < 12 && rowsH(R, sc) + rowsH(P, sc) + 34 > maxH; i++) sc *= 0.92;
  const mol = m => { const sp = h('span', { class: 'm', html: m.s }); const sv = sp.firstElementChild; sv.setAttribute('width', (m.w * sc).toFixed(1)); sv.setAttribute('height', (m.h * sc).toFixed(1)); return sp; };
  const row = list => { const r = h('div', { class: 'vrow' }); list.forEach((m, i) => { if (i) r.append(h('span', { class: 'plus' }, '+')); r.append(mol(m)); }); return r; };
  const arr = h('div', { class: 'varr' });
  arr.insertAdjacentHTML('beforeend', '<svg width="10" height="26" viewBox="0 0 10 26"><path d="M5 1V24M1.5 18.5L5 24.5L8.5 18.5" fill="none" stroke="currentColor" stroke-width="1.1"/></svg>');
  arr.append(h('span', { class: 'lab', html: e.above }));
  const box = h('div', { class: 'rxv' }, row(R), arr, row(P));
  box._sc = sc;
  return box;
}
function renderFocus() {
  const c = ringCtx; if (!c) return;
  c.focus.replaceChildren();
  if (!c.focusPile) return;
  const g = ringGeom();
  const list = ENT.filter(e => truth(e).pile === c.focusPile);
  const frontId = S.front[c.focusPile] && list.some(e => e.id === S.front[c.focusPile]) ? S.front[c.focusPile] : list[0].id;
  const order = [frontId, ...list.map(e => e.id).filter(id => id !== frontId)]; // depth 0 = front
  const fw = Math.min(g.W - 120, 270), step = 30, top0 = 132;
  order.slice().reverse().forEach((id, k) => {
    const depth = order.length - 1 - k;
    const card = focusCard(byId[id], fw);
    card.dataset.depth = depth;
    const y = top0 + (order.length - 1 - depth) * step;
    const jit = (hash01(id) - 0.5) * 2.4;
    card.style.transform = `translate(${(g.W - fw) / 2}px, ${y}px) rotate(${jit.toFixed(2)}deg)`;
    card.style.zIndex = 100 + (order.length - depth);
    if (depth) card.classList.add('back');
    c.focus.append(card);
  });
}
function cancelAnim() { if (ringCtx && ringCtx.anim) { cancelAnimationFrame(ringCtx.anim); ringCtx.anim = null; } }
function inertia(v) {
  const c = ringCtx;
  const step = () => {
    v *= 0.94; S.rot += v; layoutRing();
    if (Math.abs(v) > 0.05) c.anim = requestAnimationFrame(step); else { c.anim = null; snap(); }
  };
  c.anim = requestAnimationFrame(step);
}
function snap(target) {
  const c = ringCtx; if (!c) return;
  // bring the nearest pile (or the target pile) to the pointer
  let best = 0, bd = 1e9;
  clearFocus();
  (target ? [target] : c.slots).forEach(s => { let d = ((-(s.a) - S.rot) % 360 + 540) % 360 - 180; if (Math.abs(d) < Math.abs(bd)) { bd = d; best = d; } });
  const from = S.rot, to = S.rot + best, t0 = performance.now();
  const step = now => {
    const k = Math.min(1, (now - t0) / 260), e = 1 - Math.pow(1 - k, 3);
    S.rot = from + (to - from) * e; layoutRing();
    if (k < 1) c.anim = requestAnimationFrame(step); else { c.anim = null; c.ring.classList.remove('spinning'); saveRot(); setFocus(); }
  };
  c.anim = requestAnimationFrame(step);
}
function saveRot() { try { localStorage.setItem('cabinet.rot2', String(S.rot % 360)); } catch (_) {} }
function stopRing() { cancelAnim(); ringCtx = null; }

/* =====================================================================
   The mechanic: pattern sort. Deal a hand, drag cards into drawers, Check.
   ===================================================================== */
function deal(seed) {
  const r = rng(seed);
  const pick = (arr, k) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, k); };
  const small = isSmall();
  const per = small ? { pn: 2, pe: 2, se: 2, out: 2 } : { pn: 3, pe: 2, se: 2, out: 3 };
  let hand = [];
  for (const [cat, k] of Object.entries(per)) hand = hand.concat(pick(ENT.filter(e => catOf(e) === cat), k).map(e => e.id));
  hand = pick(hand, hand.length);
  const cols = small ? 2 : 5, rows = Math.ceil(hand.length / cols);
  const cards = {};
  hand.forEach((id, i) => {
    const c = i % cols, rr = Math.floor(i / cols);
    cards[id] = { where: 'table', x: (c + 0.5) / cols + (r() - 0.5) * (small ? 0.06 : 0.05), y: (rr + 0.5) / rows + (r() - 0.5) * 0.08, rot: (r() - 0.5) * 12 };
  });
  return { seed, hand, cards, checked: null, open: null, dismissed: {} };
}
function renderSort() {
  if (!S.sort) S.sort = deal(7);
  const s = S.sort, small = isSmall();
  const wrap = h('div', { class: 'sortwrap' });
  const filed = s.hand.filter(id => s.cards[id].where !== 'table');
  const bar = h('div', { class: 'sortbar' },
    h('p', null, 'File each specimen by the pattern of electron flow, not by what the molecule looks like.'),
    h('button', { class: 'btn-act', type: 'button', disabled: filed.length ? null : true, onclick: () => { check(); } }, 'Check'),
    h('button', { class: 'btn-text', type: 'button', onclick: () => { S.sort = deal(s.seed + 1); renderSortInPlace(); } }, 'Deal again'));
  if (s.checked) {
    const res = s.checked;
    const right = Object.values(res).filter(Boolean).length, tot = Object.keys(res).length;
    const left = s.hand.length - tot;
    bar.append(h('span', { class: 'tally-line' }, `${right} of ${tot} in the right drawer` + (left ? ` · ${left} still on the table` : '')));
  }
  const table = h('div', { class: 'table' });
  wrap.append(bar, table);
  const tray = h('div', { class: 'tray' });
  CATS.forEach(C => tray.append(drawerEl(C, s, small)));
  wrap.append(tray);
  if (small && s.open) {
    const C = CAT[s.open];
    const sheet = h('div', { class: 'opensheet' });
    const items = s.hand.filter(id => s.cards[id].where === C.id);
    sheet.append(h('div', { class: 'drawer-head' }, h('div', null, h('h3', null, C.name), h('div', { class: 'd' }, C.def)),
      h('button', { class: 'sheet-close', type: 'button', onclick: () => { s.open = null; renderSortInPlace(); } }, 'Close drawer')));
    if (!items.length) sheet.append(h('div', { class: 'drawer-empty' }, 'Empty.'));
    items.forEach(id => sheet.append(slipEl(byId[id], s)));
    wrap.append(sheet);
  }
  stage.append(wrap);
  // table cards after layout
  requestAnimationFrame(() => {
    const tw = table.clientWidth, th = table.clientHeight;
    s.hand.forEach(id => {
      const st = s.cards[id]; if (st.where !== 'table') return;
      const card = specCard(byId[id], { big: true, showProg: false });
      card.classList.add('nofx');
      const x = Math.max(4, Math.min(tw - card._w - 4, st.x * tw - card._w / 2));
      const y = Math.max(4, Math.min(th - card._h - 4, st.y * th - card._h / 2));
      card.style.transform = `translate(${x}px, ${y}px) rotate(${st.rot}deg)`;
      card.addEventListener('pointerdown', ev => startDrag(ev, id, card));
      card.addEventListener('keydown', ev => { if (ev.key === 'Enter') kbFile(id); });
      table.append(card);
    });
  });
}
function renderSortInPlace() { stage.replaceChildren(); renderSort(); }
function drawerEl(C, s, small) {
  const items = s.hand.filter(id => s.cards[id].where === C.id);
  const d = h('div', { class: 'drawer' + (small && s.open === C.id ? ' open' : ''), 'data-cat': C.id });
  d.append(h('div', { class: 'drawer-head' }, h('h3', { html: small ? C.mob : C.name }), h('div', { class: 'd' }, C.def)));
  const body = h('div', { class: 'drawer-body' });
  if (!items.length) body.append(h('div', { class: 'drawer-empty' }, C.id === 'ab' ? 'Empty in the lexicon so far.' : 'Drop specimens here.'));
  items.forEach(id => body.append(slipEl(byId[id], s)));
  d.append(body);
  // phone: a closed drawer shows its contents as stacked slip edges
  const edges = h('span', { class: 'edges' });
  items.slice(0, 6).forEach((_, i) => edges.append(h('i', { style: `bottom:${i * 3}px` })));
  const wrong = s.checked ? items.filter(id => s.checked[id] === false).length : 0;
  d.append(h('div', { class: 'count' }, edges, h('span', null, String(items.length)), wrong ? h('span', { class: 'flag' }, `${wrong} note${wrong > 1 ? 's' : ''}`) : null));
  if (small) d.addEventListener('click', () => { s.open = s.open === C.id ? null : C.id; renderSortInPlace(); });
  return d;
}
function slipEl(e, s) {
  const sl = h('div', { class: 'slip', 'data-id': e.id });
  sl.append(rxn(e, { w: isSmall() ? 130 : 132, h: isSmall() ? 34 : 42, max: 0.5, arrow: 12 }), h('div', { class: 'reag', html: e.above }));
  const res = s.checked && e.id in s.checked ? s.checked[e.id] : null;
  const fm = truth(e);
  if (res === true) {
    const inMain = s.cards[e.id].where === fm.cat;
    sl.append(h('div', { class: 'mark' }, inMain ? `✓ Right drawer: ${famShort(fm.pile)}. ` : '✓ Accepted here. ', fm.also.length ? h('span', { class: 'either' }, eitherText(fm) + ' ') : null, h('button', { type: 'button', onclick: ev => { ev.stopPropagation(); openEntry(e.id); } }, 'Open card')));
  } else if (res === false) {
    sl.append(h('div', { class: 'note' },
      h('span', null, 'Belongs in ', h('b', null, CAT[fm.cat].name), ` (${famShort(fm.pile)}). ${fm.why} `),
      fm.also.length ? h('span', { class: 'unsure' }, eitherText(fm)) : null,
      h('button', { type: 'button', onclick: ev => { ev.stopPropagation(); openEntry(e.id); } }, 'Open card')));
  }
  sl.addEventListener('pointerdown', ev => { if (ev.target.closest('button')) return; startDrag(ev, e.id, sl); });
  return sl;
}
function check() {
  const s = S.sort; const res = {};
  s.hand.forEach(id => { const w = s.cards[id].where; if (w !== 'table') { const t = truth(byId[id]); res[id] = t.cat === w || t.also.includes(w); } });
  s.checked = res;
  if (isSmall()) { const firstWrong = CATS.find(C => s.hand.some(id => s.cards[id].where === C.id && res[id] === false)); s.open = firstWrong ? firstWrong.id : null; }
  renderSortInPlace();
}
function kbFile(id) { // keyboard fallback: cycle the card through drawers
  const s = S.sort; const order = CATS.map(c => c.id); const w = s.cards[id].where;
  s.cards[id].where = order[(order.indexOf(w) + 1) % order.length] || order[0];
  renderSortInPlace();
}
function startDrag(ev, id, src) {
  if (ev.button !== 0) return;
  ev.preventDefault();
  const s = S.sort, e = byId[id];
  const rect = src.getBoundingClientRect();
  const x0 = ev.clientX, y0 = ev.clientY;
  let ghost = null, hot = null, moved = false;
  const isCard = src.classList.contains('spec');
  const offX = isCard ? ev.clientX - (rect.left + rect.width / 2) : 0, offY = isCard ? ev.clientY - (rect.top + rect.height / 2) : 0;
  const rot = isCard ? s.cards[id].rot : 0;
  const move = mv => {
    if (mv.pointerId !== ev.pointerId) return;
    if (!moved && Math.hypot(mv.clientX - x0, mv.clientY - y0) < 5) return;
    if (!moved) {
      moved = true;
      ghost = specCard(e, { big: true, showProg: false }); ghost.classList.add('ghost');
      document.body.append(ghost); src.classList.add('lifted');
    }
    ghost.style.transform = `translate(${mv.clientX - offX - ghost._w / 2}px, ${mv.clientY - offY - ghost._h / 2}px) rotate(${rot * 0.4 + 2}deg) scale(1.04)`;
    const el = document.elementsFromPoint(mv.clientX, mv.clientY).find(n => n.classList && n.classList.contains('drawer') && n.closest('.tray'));
    const sheet = document.elementsFromPoint(mv.clientX, mv.clientY).find(n => n.classList && n.classList.contains('opensheet'));
    const next = el || (sheet && s.open ? document.querySelector(`.tray .drawer[data-cat="${s.open}"]`) : null);
    if (next !== hot) { if (hot) hot.classList.remove('hot'); hot = next; if (hot) hot.classList.add('hot'); }
  };
  const up = upEv => {
    if (upEv.pointerId !== ev.pointerId) return;
    window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
    if (!moved) { // a tap: after Check the card can be opened; before, it stays face down on the name
      if (isCard && s.checked && id in s.checked) openEntry(id);
      return;
    }
    ghost.remove();
    const st = s.cards[id];
    if (hot) {
      st.where = hot.dataset.cat;
    } else {
      const table = stage.querySelector('.table'); const tr = table.getBoundingClientRect();
      const cx = upEv.clientX - offX, cy = upEv.clientY - offY;
      if (cy < tr.bottom && cy > tr.top) { st.where = 'table'; st.x = (cx - tr.left) / tr.width; st.y = (cy - tr.top) / tr.height; st.rot = (Math.random() - 0.5) * 12; }
    }
    if (s.checked) delete s.checked[id];
    renderSortInPlace();
  };
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
}

/* Surface sort: the whole lexicon filed by what the starting material looks like. Read-only contrast:
   inside each drawer the cards are grouped by their real pattern, so the mixing shows. */
function renderSurface() {
  if (!S.sort) S.sort = deal(7);
  const s = S.sort;
  stage.classList.add('scroll');
  const wrap = h('div', { class: 'surface' });
  wrap.append(h('p', { class: 'lede', html:
    `All ${ENT.length} specimens filed by <em>what the starting material looks like</em>, the sort a novice makes ` +
    `(Galloway, Leung &amp; Flynn 2019). Inside each drawer the slips are grouped by their electron-flow pattern: ` +
    `every drawer mixes patterns. Cards from your current hand are marked ●. ` +
    `<span class="aside">Surface classes are Claude’s reading of each drawing.</span>` }));
  const cab = h('div', { class: 'cab' });
  SURF.forEach(C => {
    const items = ENT.filter(e => SURF_OF[e.id] === C.id);
    const pats = CATS.filter(K => items.some(e => catOf(e) === K.id));
    const d = h('div', { class: 'drawer' });
    d.append(h('div', { class: 'drawer-head' }, h('h3', null, C.name), h('div', { class: 'd' }, C.def),
      h('div', { class: 'mix' }, `${items.length} cards · ${pats.length} patterns`)));
    const body = h('div', { class: 'drawer-body' });
    pats.forEach(K => {
      body.append(h('div', { class: 'pgroup' }, K.name));
      items.filter(e => catOf(e) === K.id).forEach(e => {
        const sl = h('div', { class: 'slip ro', role: 'button', tabindex: '0', onclick: () => openEntry(e.id) });
        sl.append(rxn(e, { w: isSmall() ? 130 : 120, h: 34, max: 0.45, arrow: 12 }),
          h('div', { class: 'reag', html: (s.hand.includes(e.id) ? '● ' : '') + e.above }),
          h('div', { class: 'ptag' }, famShort(e.family)));
        body.append(sl);
      });
    });
    d.append(body); cab.append(d);
  });
  wrap.append(cab);
  stage.append(wrap);
}

/* =====================================================================
   Full specimen: one object on white. Drag or throw it; Esc puts it back.
   ===================================================================== */
const BASIS = { notes: 'lecture notes', key: 'answer key', script: 'handwritten script' };
function openEntry(id) {
  const e = byId[id];
  const fm = truth(e), C = CAT[fm.cat];
  const small = isSmall();
  const sheetW = Math.min(760, window.innerWidth - 32);
  const sheet = h('article', { class: 'sheet entry' });
  sheet.append(h('div', { class: 'handle' }, h('span', null, `No. ${e.no} · ${e.chunk.replace('/', ' ')}`), h('span', null, small ? 'drag here' : 'drag to move, flick to throw')));
  sheet.append(h('h2', { html: e.name }));
  sheet.append(h('p', { class: 'fam' }, h('b', null, famShort(e.family)), ` → ${C.name}`,
    fm.override ? ` (filed by mechanism, not by family: ${fm.why})` : (ENTRY[e.id] && ENTRY[e.id].why ? `. ${fm.why}` : ''),
    fm.also.length ? h('span', { class: 'either' }, ' ' + eitherText(fm)) : null));
  sheet.append(rxn(e, { w: sheetW - (small ? 40 : 70), h: small ? 90 : 120, max: small ? 1.05 : 1.45, label: true, arrow: 70 }));
  const dl = h('dl');
  dl.append(h('dt', null, 'Reagent'), h('dd', { html: e.reagent }));
  dl.append(h('dt', null, 'Change'), h('dd', { html: e.change }));
  dl.append(h('dt', null, 'Rule'), h('dd', { html: e.rule }));
  dl.append(h('dt', null, 'Seen'), h('dd', null, e.seen && e.seen.length ? e.seen.join('; ') : 'Not yet in an audited paper.'));
  sheet.append(dl);
  if (e.differs && e.differs.length) {
    const box = h('div', { class: 'differs' });
    e.differs.forEach(d => box.append(h('div', { class: 'ne-block' },
      h('div', { class: 'ne-head' }, h('span', { class: 'ne-badge' }, '≠'), h('span', null, `Course ≠ textbook · evidence: ${BASIS[d.basis] || d.basis}, ${d.source}`)),
      h('p', null, h('b', null, 'Course'), h('span', { html: d.course })),
      h('p', null, h('b', null, 'Textbook'), h('span', { html: d.textbook })),
      h('p', null, h('b', null, 'Write'), h('span', { html: d.use })))));
    sheet.append(box);
  }
  showOverlay(sheet, `#cm2031/card/${id}`);
  throwable(sheet, sheet.querySelector('.handle'));
}
function showOverlay(sheet, hashStr) {
  overlay.replaceChildren(
    h('button', { class: 'putback', type: 'button', onclick: closeOverlay }, 'Put it back'),
    sheet,
    h('p', { class: 'throwhint' }, 'Esc or click the white to put it back.'));
  overlay.hidden = false; overlay.scrollTop = 0;
  overlay.onclick = ev => { if (ev.target === overlay) closeOverlay(); };
  if (hashStr) history.replaceState(null, '', hashStr);
}
function closeOverlay() { overlay.hidden = true; overlay.replaceChildren(); setHash(); }
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !overlay.hidden) closeOverlay(); });
function throwable(el, handle) {
  const fine = matchMedia('(pointer: fine)').matches;
  const grip = fine ? el : handle;
  let tx = 0, ty = 0, d = null, raf = 0;
  const base = getComputedStyle(el).transform === 'none' ? '' : getComputedStyle(el).transform;
  const apply = () => { el.style.transform = `translate(${tx}px, ${ty}px) ${base}`; };
  grip.addEventListener('pointerdown', ev => {
    if (ev.button !== 0 || ev.target.closest('button, input, a')) return;
    if (fine && window.getSelection && String(window.getSelection())) return;
    cancelAnimationFrame(raf);
    d = { id: ev.pointerId, x: ev.clientX - tx, y: ev.clientY - ty, vx: 0, vy: 0, t: performance.now(), lx: ev.clientX, ly: ev.clientY };
    grip.setPointerCapture(ev.pointerId); el.classList.add('dragging');
    if (fine) ev.preventDefault();
  });
  grip.addEventListener('pointermove', ev => {
    if (!d || ev.pointerId !== d.id) return;
    tx = ev.clientX - d.x; ty = ev.clientY - d.y; apply();
    const now = performance.now(), dt = Math.max(1, now - d.t);
    d.vx = (ev.clientX - d.lx) / dt * 16; d.vy = (ev.clientY - d.ly) / dt * 16; d.lx = ev.clientX; d.ly = ev.clientY; d.t = now;
  });
  const end = ev => {
    if (!d || ev.pointerId !== d.id) return;
    let { vx, vy } = d; d = null; el.classList.remove('dragging');
    const lim = () => { const W = window.innerWidth; const r = el.getBoundingClientRect(); const mx = Math.max(0, (W - r.width) / 2 + r.width - 120); return mx; };
    const step = () => {
      vx *= 0.92; vy *= 0.92; tx += vx; ty += vy;
      const mx = lim(); if (Math.abs(tx) > mx) { tx = Math.sign(tx) * mx; vx = -vx * 0.4; }
      if (Math.abs(ty) > window.innerHeight * 0.6) { ty = Math.sign(ty) * window.innerHeight * 0.6; vy = -vy * 0.4; }
      apply();
      if (Math.hypot(vx, vy) > 0.3) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
  el.addEventListener('dblclick', () => { tx = 0; ty = 0; apply(); });
}

/* =====================================================================
   CM2041: stamped index cards. Size = marks. Toggle by area / marks / kind.
   ===================================================================== */
const AREAS = [
  { k: 'T', name: 'Thermodynamics' }, { k: 'K', name: 'Kinetics' }, { k: 'S', name: 'Surfaces' },
];
function ixCard(c) {
  const small = isSmall();
  const w = Math.round(small ? Math.min(358, 150 + c.marks * 2.3) : 128 + c.marks * 2.15);
  const p = progOf('CM2041/' + c.id);
  const item = F.cm2041.items.find(it => it.chunk === 'CM2041/' + c.id);
  const card = h('button', { class: 'ix' + (p ? '' : ' faint'), type: 'button', 'data-id': c.id, style: `--w:${w}px;--mk:${c.marks};transform:rotate(${((hash01(c.id) - 0.5) * 2.4).toFixed(2)}deg)` });
  card.append(h('span', { class: 'stamp' }, c.id));
  card.append(h('div', { class: 'mk' }, String(c.marks), h('small', null, 'marks')));
  card.append(h('span', { class: 'nm' }, c.name));
  card.append(h('span', { class: 'kd' }, c.kind));
  if (item) card.append(h('div', { class: 'eq', html: item.hint }));
  if (p) {
    const bar = h('span', { class: 'bar' }, h('i', { style: `width:${Math.round(p.m * 100)}%` }));
    card.append(h('div', { class: 'prog' }, bar, `${p.n} attempts`));
    if (p.openSlip && item) {
      const sl = item.slips.find(x => x.id === p.openSlip);
      if (sl) card.append(h('div', { class: 'open', html: 'Open slip: ' + sl.label }));
    }
  }
  if (item) card.append(h('span', { class: 'pull' }, 'Pull a question'));
  card.addEventListener('click', () => openItem(c.id, card));
  return card;
}
function render41() {
  stage.classList.add('scroll');
  const chunks = F.cm2041.chunks;
  const v = S.view41;
  let groups;
  if (v === 'area') groups = AREAS.map(a => ({ name: a.name, list: chunks.filter(c => c.id[0] === a.k) }));
  else if (v === 'marks') groups = [{ name: 'All chunks, heaviest first', list: chunks.slice().sort((a, b) => b.marks - a.marks) }];
  else {
    const kinds = [...new Set(chunks.map(c => c.kind))];
    groups = kinds.map(k => ({ name: k[0].toUpperCase() + k.slice(1), list: chunks.filter(c => c.kind === k) }));
  }
  const old = {};
  stage.__prev && stage.__prev.forEach((r, id) => { old[id] = r; });
  const wrap = h('div', { class: 'cat41' + (v === 'marks' ? ' one' : v === 'kind' ? ' kinds' : '') });
  groups.forEach(g => {
    const sum = g.list.reduce((a, c) => a + c.marks, 0);
    const dr = h('section', { class: 'dr41' }, h('header', null, h('h3', null, g.name), h('span', { class: 'sum' }, `${g.list.length} chunks · ${sum} audited marks`)));
    const cards = h('div', { class: 'cards' });
    g.list.forEach(c => cards.append(ixCard(c)));
    dr.append(cards); wrap.append(dr);
  });
  stage.append(wrap);
  // FLIP: cards glide from where they were in the last arrangement
  const now = new Map();
  wrap.querySelectorAll('.ix').forEach(el => now.set(el.dataset.id, el.getBoundingClientRect()));
  if (stage.__prevMod === 'cm2041') {
    wrap.querySelectorAll('.ix').forEach(el => {
      const a = old[el.dataset.id], b = now.get(el.dataset.id); if (!a) return;
      const dx = a.left - b.left, dy = a.top - b.top; if (!dx && !dy) return;
      const rot = el.style.transform;
      el.animate([{ transform: `translate(${dx}px, ${dy}px) ${rot}` }, { transform: rot }], { duration: 420, easing: 'cubic-bezier(.2,.7,.2,1)' });
    });
  }
  stage.__prev = now; stage.__prevMod = 'cm2041';
}

/* Practice item: the card pulled from its drawer, question largest. */
function openItem(chunkId, fromEl) {
  const c = F.cm2041.chunks.find(x => x.id === chunkId);
  const idx = F.cm2041.items.findIndex(it => it.chunk === 'CM2041/' + chunkId);
  const it = F.cm2041.items[idx];
  const sheet = h('article', { class: 'sheet practice' });
  sheet.append(h('div', { class: 'phead' }, h('span', null, h('span', { class: 'stamp' }, c.id), c.name),
    h('span', null, it ? `${it.marks} marks` : `${c.marks} audited marks`)));
  if (!it) {
    sheet.append(h('p', { class: 'chunk-only' }, c.blurb), h('p', { class: 'chunk-only', style: 'font-family:var(--grot);font-size:14px;color:var(--ink-2)' }, 'No practice item for this chunk in the prototype fixture.'));
    showOverlay(sheet); return;
  }
  sheet.append(h('div', { class: 'q', html: it.prompt }));
  const input = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': 'Your answer', id: 'ans' });
  const fb = h('div', { class: 'fb', 'aria-live': 'polite' });
  const doCheck = () => {
    const v = num(input.value); fb.replaceChildren();
    if (isNaN(v)) { fb.append(h('div', { class: 'diag' }, 'Type a number first.')); return; }
    const near = (a, b) => Math.abs(a - b) <= Math.max(1e-9, Math.abs(b) * 0.006);
    if (near(v, num(it.answer))) { fb.append(h('div', { class: 'diag' }, h('div', { class: 't', html: `Right: ${it.answer} ${it.unit}.` }))); return; }
    const sl = it.slips.find(x => near(v, num(x.number)));
    if (sl) {
      const box = h('div', { class: 'diag' },
        h('div', { class: 't', html: 'Your number fits a slip: ' + sl.label }),
        h('div', { class: 'fix', html: sl.fix }),
        h('div', { class: 'cls' }, `Error class: ${sl.err}`),
        h('button', { type: 'button', onclick: () => { box.replaceChildren(h('div', null, 'Set aside. This answer is logged as one no slip explains; check the working once more.')); } }, 'Not this one'));
      fb.append(box);
    } else fb.append(h('div', { class: 'diag' }, 'No slip I know gives this number.'));
  };
  input.addEventListener('keydown', ev => { if (ev.key === 'Enter') doCheck(); });
  sheet.append(h('div', { class: 'ans' }, h('label', { for: 'ans' }, 'Answer'), input, h('span', { class: 'unit', html: it.unit }),
    h('button', { class: 'btn-act', type: 'button', onclick: doCheck }, 'Check')), fb);
  // guided step + reveals
  const lower = h('div', { class: 'lower' });
  const stepBox = h('div');
  stepBox.append(h('h4', null, 'Guided step'));
  it.steps.forEach(stp => {
    const si = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': 'Step value' });
    const r = h('span', { class: 'r' });
    const go = () => { const v = num(si.value); r.textContent = isNaN(v) ? '' : (Math.abs(v - num(stp.value)) <= Math.abs(num(stp.value)) * 0.006 ? `✓ matches the step value.` : 'Does not match the step value yet.'); };
    si.addEventListener('keydown', ev => { if (ev.key === 'Enter') go(); });
    stepBox.append(h('div', { class: 'step' }, h('span', { html: stp.label }), '=', si, h('span', { html: stp.unit }), h('button', { class: 'reveal', type: 'button', onclick: go }, 'check step'), r));
  });
  const hint = h('div', { class: 'hint', html: it.hint, hidden: true });
  stepBox.append(h('div', { style: 'margin-top:12px' }, h('button', { class: 'reveal', type: 'button', onclick: ev => { hint.hidden = !hint.hidden; ev.target.textContent = hint.hidden ? 'Show the formula hint' : 'Hide the formula hint'; } }, 'Show the formula hint')), hint);
  const wk = h('div', { class: 'worked', html: it.worked, hidden: true });
  const wBox = h('div', null, h('h4', null, 'Worked example'),
    h('button', { class: 'reveal', type: 'button', onclick: ev => { wk.hidden = !wk.hidden; ev.target.textContent = wk.hidden ? 'Reveal the worked example' : 'Hide the worked example'; } }, 'Reveal the worked example'), wk);
  lower.append(stepBox, wBox);
  sheet.append(lower);
  showOverlay(sheet, `#cm2041/item/${idx}`);
  // pulled from the drawer: grow from the index card's place
  if (fromEl) {
    const a = fromEl.getBoundingClientRect(), b = sheet.getBoundingClientRect();
    const sx = a.width / b.width, dx = a.left - b.left, dy = a.top - b.top;
    sheet.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${sx})`, transformOrigin: '0 0', opacity: .6 },
      { transform: getComputedStyle(sheet).transform, transformOrigin: '0 0', opacity: 1 }], { duration: 360, easing: 'cubic-bezier(.2,.7,.2,1)' });
  }
  setTimeout(() => input.focus({ preventScroll: true }), 380);
}

/* ---------- routing ---------- */
function route() {
  const parts = location.hash.replace(/^#/, '').split('/');
  if (parts[0] === 'cm2041' || parts[0] === 'cm2031') S.mod = parts[0];
  if (S.mod === 'cm2031') {
    if (['ring', 'pattern', 'surface'].includes(parts[1])) S.view31 = parts[1];
    if (parts[1] === 'card') S.view31 = 'ring';
  } else if (['area', 'marks', 'kind'].includes(parts[1])) S.view41 = parts[1];
  render();
  if (parts[1] === 'card' && byId[parts[2]]) openEntry(parts[2]);
  if (S.mod === 'cm2041' && parts[1] === 'item') { const it = F.cm2041.items[+parts[2] || 0]; if (it) { S.view41 = 'area'; openItem(it.chunk.split('/')[1]); } }
}
let rt;
window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (S.mod === 'cm2031' && S.view31 === 'ring' && ringCtx) { const sc = ringCtx; stage.replaceChildren(); renderRing(); } else if (overlay.hidden) render(); }, 120); });
window.CABINET = { S, render, check, openEntry, openItem, focusCard, rxnV, truth, ENT }; // for screenshots
window.addEventListener('hashchange', () => { if (!overlay.hidden) { overlay.hidden = true; overlay.replaceChildren(); } route(); });
route();
})();
