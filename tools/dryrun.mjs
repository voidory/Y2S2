// Dry run of the scheduler: a toy student (skill per chunk that rises with practice and fades between days; success = skill + help by stage) does one N-question session per module per day with the home page's default spec, using app/src/model.js and plan.js. It exercises the scheduler; it is not a model of a real learner. Usage: node tools/dryrun.mjs [days=21] [seed=1] [N=10]
import { readFileSync } from 'node:fs';
const R = new URL('../app/', import.meta.url).href;
const { mergePacks, unparked } = await import(R + 'src/store.js');
const { sessionPick, isPast } = await import(R + 'src/plan.js');
const { replay, view } = await import(R + 'src/model.js');
const packs = ['cm2041', 'cm2041-pastpapers', 'cm2041-notes', 'cm2031', 'cm2031-pastpapers'].map(n => JSON.parse(readFileSync(new URL(`content/${n}.json`, R))));
const content = mergePacks(packs);
const all = content.items; content.items = unparked(all, content.issues, {});
const DAYS = +(process.argv[2] || 21), SEED = +(process.argv[3] || 1), N = +(process.argv[4] || 10);
let s = SEED; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const DAY = 864e5, t0 = Date.UTC(2026, 11, 7);
const ASSIST = [0.45, 0.25, 0, -0.05];
const sk = {}; // chunk -> {k, last, H}
const skill = (ch, t) => { const x = (sk[ch] ??= { k: ch.startsWith('CM2031') ? 0.2 : 0.3, last: null, H: 2 }); const d = x.last == null ? 0 : (t - x.last) / DAY; return { x, eff: x.k * Math.pow(2, -d / x.H) }; };
const attempts = [], log = [];
for (let day = 0; day < DAYS; day++) for (const [mi, code] of ['CM2041', 'CM2031'].entries()) {
  const spec = { mode: 'solve', code, scope: 'all', chunks: null, order: 'sched', n: N };
  const ss = { picks: [], skipped: new Set() };
  for (let q = 0; q < N; q++) {
    const t = t0 + day * DAY + (17 + mi) * 36e5 + q * 3 * 6e4;
    const p = sessionPick(content, attempts, spec, ss, t);
    if (!p) break;
    const it = p.item, past = isPast(it);
    const { x, eff } = skill(it.chunk, t);
    const pr = Math.min(0.97, Math.max(0.03, eff + ASSIST[p.stage] - (past ? 0.1 : 0)));
    const ok = rnd() < pr;
    const score = ok ? 1 : it.type === 'numeric' ? 0 : Math.round(rnd() * 5) / 10;
    const err = score >= 1 ? null : rnd() < 0.5 ? 'recall' : 'execution';
    attempts.push({ id: `a${attempts.length}`, t, chunk: it.chunk, item: it.id, score, stage: p.stage, marks: it.marks, secs: 120, err });
    log.push({ day, code, chunk: it.chunk, item: it.id, past, stage: p.stage, score });
    ss.picks.push({ key: p.key, item: it.id });
    // learning: more from a real attempt; spaced practice lengthens memory
    if (x.last != null && (t - x.last) / DAY >= 0.5) x.H = Math.min(30, x.H * 1.6);
    x.k = Math.min(0.95, eff + (0.07 + (p.stage === 0 ? 0.02 : 0)) * (1 - eff)); x.last = t;
  }
}
// ---- report
const pastTotal = c => content.items.filter(i => isPast(i) && i.chunk.startsWith(c)).length;
const ST = ['worked', 'guided', 'indep', 'timed'];
for (const code of ['CM2041', 'CM2031']) {
  const L = log.filter(r => r.code === code);
  console.log(`\n== ${code}: ${L.length} attempts over ${DAYS} days`);
  for (let w = 0; w * 7 < DAYS; w++) {
    const W = L.filter(r => r.day >= w * 7 && r.day < w * 7 + 7);
    const by = ST.map((n, i) => `${n} ${W.filter(r => r.stage === i).length}`).join(', ');
    console.log(`  week ${w + 1}: ${by} | past ${W.filter(r => r.past).length}/${W.length} | chunks ${new Set(W.map(r => r.chunk)).size}`);
  }
  const fp = L.find(r => r.past); console.log(`  first past-paper item: day ${fp ? fp.day + 1 : '-'} (${fp ? fp.chunk + ' at ' + ST[fp.stage] : ''})`);
  console.log(`  past items at worked: ${L.filter(r => r.past && r.stage === 0).length}`);
  console.log(`  distinct past items used: ${new Set(L.filter(r => r.past).map(r => r.item)).size} of ${pastTotal(code)}`);
  const rep = L.length - new Set(L.map(r => r.item)).size; console.log(`  repeated items (same item again): ${rep}`);
  const st = replay(attempts.filter(a => a.chunk.startsWith(code)));
  const now = t0 + DAYS * DAY;
  const chunks = content.modules.find(m => m.code === code).chunks.map(c => `${code}/${c.id}`);
  const rows = chunks.map(k => { const v = view(st[k], now); return [k.split('/')[1], v.seen ? ST[v.stage] : 'new', v.seen ? (v.free ? Math.round(v.m * 100) + '%' : 'learning') : '-', L.filter(r => r.chunk === k).length]; });
  console.log('  end state (chunk stage shown n): ' + rows.map(r => r.join(' ')).join(' | '));
  const firstInd = chunks.map(k => L.find(r => r.chunk === k && r.stage >= 2)?.day).filter(d => d != null);
  console.log(`  chunks reaching independent: ${firstInd.length}/${chunks.length}; first on day ${firstInd.length ? Math.min(...firstInd) + 1 : '-'}`);
  console.log(`  never served: ${chunks.filter(k => !L.some(r => r.chunk === k)).map(k => k.split('/')[1]).join(' ') || 'none'}`);
}
