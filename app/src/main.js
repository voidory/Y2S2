// Wires the pages together: one click dispatcher over every page's actions, the global keys, and the router.

import { rank } from './model.js';
import { store } from './store.js';
import { PAGES, app, closeMenu, currentModule, go, hooks, loadContent, menuOpen, nav, read, stage, stopTimer, ui } from './core.js';
import { renderSession, sessionKey, sessionActions } from './session.js';
import { homeKey, renderHome, homeActions } from './home.js';
import { renderStats, statsActions } from './stats.js';
import { renderFiles, renderLog, logActions } from './log.js';
import { renderLexicon, lexiconActions } from './lexicon.js';
import { renderChunk, chunkActions } from './chunk.js';
import { renderResolve, resolveActions } from './resolve.js';
import { EMBEDS, showEmbed } from './embed.js';
import { inWalk, learnActions, learnKey, renderLearn } from './learn.js';
import { leaveLecture, lectureActions, lectureKey, renderLecture } from './lecture.js';
import { leaveReel, reelActions, reelKey, renderReel } from './reel.js';
import { renderMore } from './more.js';

// The app bar's ‹ goes up one level (session and chunk → practice, a lecture or reel → its list), not back in history.
function up() {
  const p = location.hash.replace(/^#\/?/, '').split('/');
  return ui.page === 'lectures' && p[2] ? `lectures/${p[1]}` : ['lectures', 'learn'].includes(ui.page) ? ui.page : 'practise';
}
const A = { back: () => go(up()), ...homeActions, ...sessionActions, ...statsActions, ...logActions, ...lexiconActions, ...chunkActions, ...resolveActions, ...learnActions, ...lectureActions, ...reelActions };

document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (!el || el.closest('.menu') || el.disabled) return;
  const fn = A[el.dataset.a];
  if (fn) { e.preventDefault(); fn(el, e); }
});

document.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || menuOpen()) return;
  if (e.altKey) { if (/^Digit[1-5]$/.test(e.code)) { e.preventDefault(); go(PAGES[+e.code.slice(5) - 1]); } return; }
  const typing = !!e.target.matches?.('input:not([type=checkbox]):not([type=radio]), textarea, select');
  if (ui.page === 'session') { sessionKey(e, typing); return; }
  if (inWalk() && learnKey(e, typing)) return;
  if (reelKey(e, typing)) return;
  if (lectureKey(e, typing)) return;
  if (typing) return;
  if (/^[1-5]$/.test(e.key)) { go(PAGES[+e.key - 1]); return; }
  if (ui.page === 'practise') homeKey(e);
});

const ALIAS = { '': 'practise', lattice: 'practise', chunks: 'practise', practice: 'session' };
function route() {
  closeMenu(); stopTimer(); leaveLecture(); leaveReel();
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  const r = ALIAS[parts[0]] ?? parts[0];
  const known = [...PAGES, 'session', 'chunk', 'lexicon', 'files', 'resolve', 'learn', 'lectures', 'more'];
  ui.page = known.includes(r) ? r : 'practise';
  ui.hover = null;
  document.body.dataset.page = ui.page;
  document.body.dataset.read = '';
  nav();
  showEmbed(EMBEDS[ui.page] ? ui.page : null);
  if (EMBEDS[ui.page]) return;
  const render = () => {
    stage.scrollTop = 0; read.scrollTop = 0;
    if (ui.page === 'chunk') { renderChunk(parts.slice(1).map(decodeURIComponent).join('/')); return; }
    if (ui.page === 'lectures' && parts[2] === 'reel') { leaveLecture(); renderReel(decodeURIComponent(parts[1]), parts[3] ? decodeURIComponent(parts[3]) : ''); return; }
    if (ui.page === 'lectures') { renderLecture(parts[1] ? decodeURIComponent(parts[1]) : ''); return; }
    if (ui.page === 'learn') { renderLearn(parts[1] ? decodeURIComponent(parts[1]) : ''); return; }
    if (ui.page === 'log' && !Object.keys(ui.rows).length && currentModule()) rank(app.content, store.progress.attempts, Date.now()).list.forEach(r2 => { ui.rows[r2.chunk.id] ??= r2; });
    ({ practise: renderHome, session: renderSession, stats: renderStats, log: renderLog, lexicon: renderLexicon, files: renderFiles, resolve: renderResolve, more: renderMore }[ui.page])();
  };
  // Swap the page. Behind the View Transitions API this cross-fades + slides; a missing API or reduced-motion
  // falls straight through to the plain render so navigation is never blocked or queued behind an animation.
  if (reduceMotion() || typeof document.startViewTransition !== 'function') render();
  else document.startViewTransition(render);
}
const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
hooks.route = route;

window.addEventListener('hashchange', route);
// Phones: the dock slides away while you scroll down and comes back when you scroll up (CSS: body.dock-away).
let lastY = 0;
window.addEventListener('scroll', () => { const y = window.scrollY; document.body.classList.toggle('dock-away', y > lastY && y > 60); lastY = y; }, { passive: true });
// Ask the browser to keep this site's storage (it may evict it under pressure, or after a week unused in Safari).
try { navigator.storage?.persist?.(); } catch { /* not offered */ }
window.addEventListener('beforeunload', e => { if (!store.persistent && store.unsaved() > 0) { e.preventDefault(); e.returnValue = ''; } });

(async () => { await loadContent(); route(); })();
