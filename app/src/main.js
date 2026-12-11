// Wires the pages together: one click dispatcher over every page's actions, the global keys, and the router.

import { rank } from './model.js';
import { store } from './store.js';
import { PAGES, app, closeMenu, currentModule, go, hooks, loadContent, menuOpen, nav, pageModule, pagesFor, read, setCourse, stage, stopTimer, ui } from './core.js';
import { renderSession, sessionKey, sessionActions } from './session.js';
import { homeKey, renderHome, homeActions } from './home.js';
import { renderStats, statsActions } from './stats.js';
import { renderFiles, logActions } from './log.js';
import { renderLexicon, lexiconActions } from './lexicon.js';
import { renderChunk, chunkActions } from './chunk.js';
import { renderResolve, resolveActions } from './resolve.js';
import { EMBEDS, showEmbed } from './embed.js';
import { inWalk, learnActions, learnKey, renderLearn } from './learn.js';
import { leaveLecture, lectureActions, lectureKey, renderLecture } from './lecture.js';
import { leaveReel, reelActions, reelKey, renderReel } from './reel.js';
import { outlineActions } from './outline.js';
import { renderMore } from './more.js';

// The app bar's ‹ goes up one level (session and chunk → practice, a lecture or reel → its list, a page under More → More), not back in history.
function up() {
  const p = location.hash.replace(/^#\/?/, '').split('/');
  if (ui.page === 'lectures' && p[2]) return `lectures/${p[1]}`;
  if (ui.page === 'lectures' && p[1]) return 'lectures';
  if (ui.page === 'learn' && p[1]) return 'learn';   // the lexicon, filtered to mechanisms (route)
  return pagesFor(currentModule()?.code).more.includes(ui.page) ? 'more' : 'practice';
}
// The course switch: pages both courses have stay put (now showing the other course); a course's own page goes to practice.
const BOTH = ['practice', 'stats', 'resolve', 'files', 'more'];
const switchCourse = code => { setCourse(code); if (BOTH.includes(ui.page)) route(); else go('practice'); };
hooks.switchCourse = switchCourse;
const pageKey = k => pagesFor(currentModule()?.code).main[k - 1];
const A = { back: () => go(up()), course: el => switchCourse(el.dataset.code), ...homeActions, ...sessionActions, ...statsActions, ...logActions, ...lexiconActions, ...chunkActions, ...resolveActions, ...learnActions, ...lectureActions, ...reelActions, ...outlineActions };

document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (!el || el.closest('.menu') || el.disabled) return;
  const fn = A[el.dataset.a];
  if (fn) { e.preventDefault(); fn(el, e); }
});

document.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || menuOpen()) return;
  if (e.altKey) { if (/^Digit[1-9]$/.test(e.code) && pageKey(+e.code.slice(5))) { e.preventDefault(); go(pageKey(+e.code.slice(5))); } return; }
  const typing = !!e.target.matches?.('input:not([type=checkbox]):not([type=radio]), textarea, select');
  if (ui.page === 'session') { sessionKey(e, typing); return; }
  if (inWalk() && learnKey(e, typing)) return;
  if (reelKey(e, typing)) return;
  if (lectureKey(e, typing)) return;
  if (typing) return;
  if (/^[1-9]$/.test(e.key) && pageKey(+e.key)) { go(pageKey(+e.key)); return; }
  if (ui.page === 'practice') homeKey(e);
});

const ALIAS = { '': 'practice', lattice: 'practice', chunks: 'practice', practise: 'practice' };  // #/practise: the page's name until 8 Dec
function route() {
  closeMenu(); stopTimer(); leaveLecture(); leaveReel();
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  // Pages folded into others on 11 Dec keep their links: #/log is the last section of Stats, #/learn (the index)
  // is the lexicon filtered to entries with a mechanism. The address becomes the page's own.
  const toLog = parts[0] === 'log';
  if (toLog) { history.replaceState(null, '', '#/stats'); parts.splice(0, parts.length, 'stats'); }
  if (parts[0] === 'learn' && !parts[1]) { ui.lex = { topic: '', q: '', differs: false, mech: true, chunk: '' }; ui.lexOpen = null; history.replaceState(null, '', '#/lexicon'); parts.splice(0, parts.length, 'lexicon'); }
  const r = ALIAS[parts[0]] ?? parts[0];
  const known = [...PAGES, 'session', 'chunk', 'lexicon', 'files', 'resolve', 'learn', 'lectures', 'more'];
  ui.page = known.includes(r) ? r : 'practice';
  // a course's own page (from a link or the address bar) switches to that course
  // (a lecture's own link: that lecture's course, now that both courses have lectures)
  const lm = ui.page === 'lectures' && parts[1] ? (globalThis.__Y2S2_LECTURES__?.lectures || []).find(L => L.id === parts[1])?.module
    : ui.page === 'chunk' && parts[1] ? decodeURIComponent(parts[1]) : null;  // a chunk link: that chunk's course
  const pm = lm || pageModule(ui.page);
  if (pm && pm !== currentModule()?.code) setCourse(pm);
  ui.hover = null;
  document.body.dataset.page = ui.page;
  document.body.dataset.read = '';
  nav();
  showEmbed(EMBEDS[ui.page] ? ui.page : null);
  if (EMBEDS[ui.page]) return;
  const render = () => {
    stage.scrollTop = 0; read.scrollTop = 0;
    if (ui.page === 'chunk') { renderChunk(parts.slice(1).map(decodeURIComponent).join('/')); return; }
    // The reel became the outline (8 Dec): its links open the lecture page, a why id opened in place.
    if (ui.page === 'lectures' && parts[2] === 'reel') {
      const id = decodeURIComponent(parts[1]), w = parts[3] ? decodeURIComponent(parts[3]) : '';
      if (hooks.outline?.outlineFor({ id })) { history.replaceState(null, '', `#/lectures/${parts[1]}`); route(); if (w) hooks.outline.pending = `why.${w}`; return; }
      leaveLecture(); renderReel(id, w); return;
    }
    // a link to one claim (chunk pages, answers): open the outline down to it
    if (ui.page === 'lectures' && parts[2] === 'at' && parts[3] && hooks.outline) { hooks.outline.pending = decodeURIComponent(parts[3]); history.replaceState(null, '', `#/lectures/${parts[1]}`); route(); return; }
    if (ui.page === 'lectures') { renderLecture(parts[1] ? decodeURIComponent(parts[1]) : ''); return; }
    if (ui.page === 'learn') { renderLearn(parts[1] ? decodeURIComponent(parts[1]) : ''); return; }
    if (ui.page === 'stats' && !Object.keys(ui.rows).length && currentModule()) rank(app.content, store.progress.attempts, Date.now()).list.forEach(r2 => { ui.rows[r2.chunk.id] ??= r2; });  // the log's rows weigh names by mastery
    ({ practice: renderHome, session: renderSession, stats: renderStats, lexicon: renderLexicon, files: renderFiles, resolve: renderResolve, more: renderMore }[ui.page])();
    if (toLog) document.getElementById('log')?.scrollIntoView({ block: 'start' });
  };
  // Swap the page. Behind the View Transitions API this cross-fades + slides; a missing API or reduced-motion
  // falls straight through to the plain render so navigation is never blocked or queued behind an animation.
  if (reduceMotion() || typeof document.startViewTransition !== 'function') render();
  else { const vt = document.startViewTransition(render); [vt.ready, vt.finished].forEach(x => x.catch(() => {})); }  // a newer route skips this one: fine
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
