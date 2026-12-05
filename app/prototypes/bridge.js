/* Bridge between an embedded view (Atlas, Forms) and the app that hosts it.
   The app puts each view in an iframe and writes window.__Y2__ (the state the view needs, e.g. per-reaction mastery)
   into the page before any script runs. The view reports each attempt with Y2.log(); the app stores it in its one
   attempt log, where the scheduler, the log page and errors.csv see it. Opened on its own (no parent), the view keeps
   its sample data and Y2.log does nothing. */
(function () {
  'use strict';
  const embedded = window.parent !== window;
  const uid = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  const Y2 = {
    embedded,
    state: window.__Y2__ || null,
    // at: { chunk: 'CM2031/I1', item, score 0..1, stage 0..3, err?, kind?, ref?, secs?, marks? }
    log(at) {
      if (!embedded) return null;
      const rec = Object.assign({ id: uid(), t: Date.now(), marks: 1, stage: 2 }, at);
      try { window.parent.postMessage({ y2s2: 'attempt', at: rec }, '*'); } catch (e) { return null; }
      return rec;
    },
  };
  window.Y2 = Y2;
  if (embedded) {
    // In the app: the app's top line is the page header, so the view drops its own "sample data" / prototype labels;
    // Alt+1-5 goes to the app (the view keeps 1-5 for itself).
    document.documentElement.classList.add('y2-embedded');
    const st = document.createElement('style');
    st.textContent = '.y2-embedded .sample, .y2-embedded .top .proto { display: none !important; }';
    (document.head || document.documentElement).appendChild(st);
    document.addEventListener('keydown', (e) => {
      if (e.altKey && !e.metaKey && !e.ctrlKey && /^Digit[1-5]$/.test(e.code)) {
        e.preventDefault(); e.stopPropagation();
        try { window.parent.postMessage({ y2s2: 'key', code: e.code }, '*'); } catch (err) { /* parent gone */ }
      }
    }, true);
  }
})();
