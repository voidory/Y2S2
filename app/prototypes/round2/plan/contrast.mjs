// WCAG contrast of the colour roles in proto.css. Usage: node contrast.mjs
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('proto.css', import.meta.url), 'utf8');
const v = n => css.match(new RegExp(`--${n}:\\s*(#[0-9a-f]{6})`, 'i'))[1];
const lin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const L = h => { const n = parseInt(h.slice(1), 16); return 0.2126 * lin(n >> 16) + 0.7152 * lin(n >> 8 & 255) + 0.0722 * lin(n & 255); };
const cr = (a, b) => { const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const mult = (a, b) => '#' + [0, 8, 16].map(s => Math.round(((parseInt(a.slice(1), 16) >> (16 - s)) & 255) * ((parseInt(b.slice(1), 16) >> (16 - s)) & 255) / 255).toString(16).padStart(2, '0')).join('');
const paper = v('paper'), hlp = v('hl-paper');
console.log('highlighter multiplied on paper:', mult(paper, v('hl')), '(token --hl-paper', hlp + ')');
const rows = [
  ['graphite text on paper', v('ink'), paper, 4.5],
  ['blueprint text on paper', v('blue'), paper, 4.5],
  ['red-pen text on paper (route numbers, links on hover)', v('red'), paper, 4.5],
  ['white on red (stamps)', v('on-red'), v('red'), 4.5],
  ['blueprint text on highlighter (marked rooms, rows)', v('blue'), hlp, 4.5],
  ['graphite text on highlighter (right answer row)', v('ink'), hlp, 4.5],
  ['red on highlighter (stops in a marked room)', v('red'), hlp, 3],
  ['paper on graphite (✗ stamps)', paper, v('ink'), 4.5],
  ['pencil lines on paper (graphics only)', v('pencil'), paper, 3],
];
let bad = 0;
for (const [n, a, b, min] of rows) { const r = cr(a, b); if (r < min) bad++; console.log(`${r.toFixed(2).padStart(6)}:1  ${r >= min ? 'pass' : 'FAIL'} (≥${min})  ${n}  ${a} on ${b}`); }
process.exit(bad ? 1 : 0);
