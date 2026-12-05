// Runs every translate and disconnect question the page can make (4 seeds) and checks the drills' rule:
// exactly one key, no distractor true in the asked dimension, no two options that read the same, and no
// disconnect distractor that makes the key's motif. Run: node app/prototypes/round4/atlas/drills.test.mjs
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ctx = { window: {}, globalThis: {} }; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['data/atlas.js', 'layout.js', 'drills.js']) vm.runInContext(fs.readFileSync(path.join(here, f), 'utf8'), ctx);
const A = ctx.window.ATLAS, LAY = ctx.window.LAYOUT, D = ctx.window.AtlasDrills || ctx.AtlasDrills;
const V = Object.fromEntries(LAY.views.map((v) => [v.id, v]));
const dr = D.make({ A, V });
const { questions, bad } = dr.check([0, 1, 2, 3]);
// the reported bug: aldol, Knoevenagel and Henry share a motif, so none may be a wrong answer for another
const shared = A.reactions.filter((r) => r.motif && dr.sameMotif(r.id).length > 1);
let sharedChecked = 0;
for (const r of shared) for (const s of [0, 1, 2, 3, 4, 5, 6, 7]) {
  sharedChecked++;
  dr.rxnOpts({ r: r.id }, s).filter((o) => !o.right).forEach((o) => { if (dr.sameMotif(r.id).includes(o.id)) bad.push(`reaction ${r.id}: ${o.id} offered as wrong`); });
}
console.log(`${questions} questions, plus ${sharedChecked} part-2 sets for ${shared.length} reactions that share a motif: ${bad.length ? bad.length + ' breaches' : 'rule holds'}`);
if (bad.length) { console.log(bad.slice(0, 30).join('\n')); process.exit(1); }
