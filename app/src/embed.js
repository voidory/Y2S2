import { refState } from './model.js';
import { store, validAttempt } from './store.js';
import { $, app, currentModule, go, nav, pagesFor, ui } from './core.js';

/* =========================== Embedded views: Atlas (CM2031) and Forms (CM2041) =========================== */
// Each is a built single-file page in an iframe, kept alive between visits. The app writes window.__Y2__ into it
// before its scripts run; the view sends attempts back by postMessage (app/prototypes/bridge.js). The view fills the
// frame under the app's top line and gets the keyboard; Alt+1-5 (forwarded by the bridge) still switches pages.
const VIEWS = globalThis.__Y2S2_VIEWS__ || {};
export const EMBEDS = { atlas: { title: 'Atlas: CM2031 reactions', module: 'CM2031' }, forms: { title: 'Forms: CM2041 conditions and equations', module: 'CM2041' } };
const embedHost = $('embed');
const frames = {};
function viewState(name) {
  if (name !== 'atlas') return {};
  const items = new Map(app.content.items.map(i => [i.id, i]));
  const refOf = a => (a.chunk.startsWith('CM2031/') ? a.ref || items.get(a.item)?.entry || null : null);
  // Lexicon entries whose drills are held out by an open issue (Resolve page): Atlas asks nothing about them.
  const live = new Set(app.content.items.map(i => i.id));
  const parked = [...new Set(app.allItems.filter(i => i.entry && !live.has(i.id)).map(i => i.entry))];
  return { atlas: refState(store.progress.attempts, refOf), parked };
}
// The build strips from each view the @font-face rules the app already has (build_app.py); hand them in here.
let faces = null;
const fontFaces = () => (faces ??= [...document.styleSheets].flatMap(s => [...s.cssRules]).filter(r => r instanceof CSSFontFaceRule).map(r => r.cssText).join('\n'));
function buildFrame(name) {
  frames[name]?.el.remove();
  const html = VIEWS[name];
  const el = document.createElement('iframe');
  el.title = EMBEDS[name].title;
  if (!html) el.srcdoc = `<p style="font:16px sans-serif;padding:24px">This build has no ${name} view. Run python3 tools/build_app.py after building the prototype.</p>`;
  else el.srcdoc = html.replace('<head>', `<head><style>${fontFaces()}</style><script>window.__Y2__ = ${JSON.stringify(viewState(name)).replace(/</g, '\\u003c')};<\/script>`);
  el.addEventListener('load', () => { if (ui.page === name) focusFrame(name); });
  embedHost.append(el);
  frames[name] = { el, n: store.progress.attempts.length, live: app.content.items.length };
}
function focusFrame(name) { const f = frames[name]?.el; if (f) { f.focus(); try { f.contentWindow.focus(); } catch { /* cross-origin: never here */ } } }
export function showEmbed(name) {
  embedHost.hidden = !name;
  if (name) document.body.dataset.embed = name; else delete document.body.dataset.embed;
  for (const [k, f] of Object.entries(frames)) f.el.hidden = k !== name;
  if (!name) return;
  if (!frames[name] || (name === 'atlas' && (frames[name].n !== store.progress.attempts.length || frames[name].live !== app.content.items.length))) buildFrame(name);
  if (app.content.modules.some(m => m.code === EMBEDS[name].module)) store.setPref('module', EMBEDS[name].module);
  focusFrame(name);
}
window.addEventListener('message', e => {
  const d = e.data;
  const from = Object.entries(frames).find(([, f]) => f.el.contentWindow === e.source);
  if (!d || !from) return;
  if (d.y2s2 === 'key' && /^Digit[1-9]$/.test(d.code)) { const p = pagesFor(currentModule()?.code).main[+d.code.slice(5) - 1]; if (p) go(p); return; }
  if (d.y2s2 !== 'attempt' || !validAttempt(d.at)) return;
  if (store.addAttempt(d.at)) { from[1].n = store.progress.attempts.length; nav(); }
});
