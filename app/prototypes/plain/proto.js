/* Plain: hand-written HTML with one loud field of colour.
   Hash routes: #cm2041, #cm2031, #cm2041@T, #cm2031@cat/fN, #cm2031/shuffle, #practice/<id>, #entry/<id> */
(function () {
  "use strict";
  const F = window.FIXTURE;
  const P = F.sampleProgress || {};
  const $page = document.getElementById("page");

  // ---- storage (per-viewer conveniences only) ----
  function load(k, d) { try { const v = localStorage.getItem("plain." + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem("plain." + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  let fold = load("fold", {});      // details key -> false when folded
  let sorted = load("sorted", {});  // entry id -> [1,0,...] from the shuffle game

  // ---- structure ----
  const AREAS = [
    { id: "T", name: "thermodynamics" },
    { id: "K", name: "kinetics" },
    { id: "S", name: "surfaces" },
  ];
  // Flynn & Ogilvie 2015 categories, as listed in the brief. Families are FIXTURE.cm2031.families.
  // `loose`: chunks with no lexicon entry yet, placed under a family by Claude (marked with a dagger).
  const CATS = [
    { id: "acid-base", name: "acid–base", fams: [], loose: ["Q1"] },
    { id: "pi-nu", name: "π nucleophiles", sub: "with E⁺ → π, E⁺ → arene, enolates", fams: ["E⁺ → π", "E⁺ → arene (SEAr)", "Enolates"] },
    { id: "pi-el", name: "π electrophiles", sub: "Nu → C=O, Nu → C=C–C=O", fams: ["Nu → C=O", "Nu → C=C–C=O"] },
    { id: "sigma-el", name: "σ electrophiles", sub: "Nu → sp³ C–LG, elimination", fams: ["Nu → sp3 C–LG", "Elimination"] },
    { id: "across", name: "outside or across", sub: "redox, radicals, organometallics", fams: ["Reduction", "Oxidation", "Radical", "Organometallics", "Nu → arene"], loose: ["I9", "I15", "Q10"] },
  ];
  const LOOSE = { "E⁺ → π": ["I11"], "Enolates": ["Q5", "Q7"], "Nu → C=O": ["Q3"], "Nu → sp3 C–LG": ["I2", "I3", "I12"], "Nu → arene": ["I7", "I8"] };
  const famId = (name) => "f" + F.cm2031.families.indexOf(name);
  const famHtml = (name) => name.replace("sp3", "sp<sup>3</sup>");
  const catOf = (fam) => CATS.find((c) => c.fams.includes(fam));
  const ch31 = (id) => F.cm2031.chunks.find((c) => c.id === id.replace("CM2031/", ""));
  const ch41 = (id) => F.cm2041.chunks.find((c) => c.id === id.replace("CM2041/", ""));
  const entry = (id) => F.cm2031.entries.find((e) => e.id === id);
  const item = (id) => F.cm2041.items.find((i) => i.id === id);

  // ---- small renderers ----
  function ticks(n, m) {
    if (!n) return "";
    const tall = Math.round((m || 0) * n);
    let s = "";
    for (let i = 0; i < n; i++) s += i < tall ? '<i class="t"></i>' : "<i></i>";
    return `<span class="ticks" title="${n} attempts (sample data)">${s}</span>`;
  }
  function sortTicks(arr) {
    if (!arr || !arr.length) return "";
    return `<span class="ticks" title="sorted in shuffle">${arr.map((r) => (r ? '<i class="t"></i>' : "<i></i>")).join("")}</span>`;
  }
  function mol(svg, k) {
    if (k === 1) return svg;
    return svg.replace(/width="([\d.]+)" height="([\d.]+)"/, (_, w, h) => `width="${(w * k).toFixed(0)}" height="${(h * k).toFixed(0)}"`);
  }
  function reaction(e, k, showAbove) {
    const side = (arr) => arr.map((s) => mol(s, k)).join('<span class="plus">+</span>');
    return `<div class="rx">${side(e.r)}<span class="arrow"><span class="above">${showAbove ? e.above : "&nbsp;"}</span><span class="shaft"></span><span class="below"></span></span>${side(e.p)}</div>`;
  }
  function trail(levels, inner) {
    let html = `<div class="here">${inner}</div>`;
    for (let i = levels.length - 1; i >= 0; i--) {
      const L = levels[i];
      html = `<a class="lvl" href="${L.href}">${L.label}</a><div class="nest"><a class="rule" href="${L.href}" title="up to ${L.plain || L.label}" aria-label="up to ${L.plain || L.label}"></a>${html}</div>`;
    }
    return `<nav class="trail">${html}</nav>`;
  }
  function det(key, cls, summary, body, depth) {
    const open = fold[key] !== false;
    return `<details class="${cls}" data-k="${key}"${open ? " open" : ""}><summary>${summary}</summary><div class="kids" style="--depth:${depth}"><button class="rule" data-fold="${key}" title="fold" aria-label="fold"></button>${body}</div></details>`;
  }
  function controls(mod) {
    const b = (m) => `<button data-go="#${m}"${m === mod ? ' style="font-weight:bold"' : ""}>${m.toUpperCase()}</button>`;
    return `<div class="controls">${b("cm2041")}${b("cm2031")}<span class="sep"></span><button data-foldall="1">fold to ${mod === "cm2031" ? "families" : "areas"}</button><button data-foldall="0">unfold all</button>${mod === "cm2031" ? '<span class="sep"></span><a class="ne" href="#cm2031/shuffle">shuffle</a>' : ""}</div>`;
  }

  // ---- CM2041 index ----
  let tri = { said: {} };                 // triage strip: item id -> chunk id said
  let triaged = load("triaged", {});      // chunk id -> [1,0,...] from triage
  function chunkSelect(itemId) {
    let s = `<select data-tri="${itemId}" aria-label="which chunk"><option value="">which chunk?</option>`;
    for (const A of AREAS) {
      s += `<optgroup label="${A.name}">` + F.cm2041.chunks.filter((c) => c.id[0] === A.id).map((c) => `<option value="${c.id}">${c.id} ${c.name}</option>`).join("") + "</optgroup>";
    }
    return s + "</select>";
  }
  function triVerdict(it, said) {
    const c = ch41(it.chunk), s = ch41(said);
    const A = AREAS.find((a) => a.id === c.id[0]);
    const link = `<a class="ne" href="#practice/${it.id}">practise it</a>`;
    if (c.id === s.id) return `Yes: <b>${c.id} ${c.name}</b>. ${link}`;
    if (c.id[0] === s.id[0]) return `Right area (${A.name}), other chunk: it is <b>${c.id} ${c.name}</b>, not ${s.name}. ${link}`;
    return `Other area: it is <b>${c.id} ${c.name}</b> (${A.name}); you said ${s.name}. ${link}`;
  }
  function strip41() {
    const rows = F.cm2041.items.map((it, i) => {
      const said = tri.said[it.id];
      return `<div class="srow"><div class="sq">${it.prompt}</div>${said ? `<div class="verdict">${triVerdict(it, said)}</div>` : chunkSelect(it.id)}</div>`;
    }).join("");
    const done = Object.keys(tri.said).length;
    return `<section class="strip" id="strip"><h2>name the chunk, don't solve it</h2>${rows}<p class="tally">${done ? `Named ${done} of ${F.cm2041.items.length}.` : `${F.cm2041.items.length} questions with their chunk hidden.`}${done === F.cm2041.items.length ? ' <button data-tri-again>again</button>' : ""}</p></section>`;
  }
  function index41(focus) {
    document.body.className = "field-41";
    const total = F.cm2041.chunks.reduce((a, c) => a + c.marks, 0);
    let html = `<header class="mast"><div class="code">CM2041</div><h1>${F.cm2041.name.replace(": ", ":<br>").replace(", kinetics", ",<br>kinetics")}</h1>
      <p class="meta">${F.cm2041.chunks.length} chunks, ${total} marks in the audited papers. The number in the left margin is a chunk's marks; the strokes after a line are attempts.</p></header>
      ${strip41()}${controls("cm2041")}<div class="index">`;
    for (const A of AREAS) {
      const chunks = F.cm2041.chunks.filter((c) => c.id[0] === A.id);
      const marks = chunks.reduce((a, c) => a + c.marks, 0);
      let body = "";
      for (const c of chunks) {
        const pr = P["CM2041/" + c.id];
        const tr = triaged[c.id];
        const it = F.cm2041.items.find((i) => i.chunk === "CM2041/" + c.id);
        let open = "";
        if (pr && pr.openSlip && it) {
          const sl = it.slips.find((s) => s.id === pr.openSlip);
          if (sl) open = `<span class="open">open slip: ${sl.label}</span>`;
        }
        const touched = pr || (tr && tr.length);
        body += `<details class="line chunk${touched ? " touched" : ""}" id="c-${c.id}" data-c="${c.id}" style="--depth:1"><summary><span class="m"><small>${c.id}</small>${c.marks}</span><span class="nmx">${c.name}</span>${pr ? ticks(pr.n, pr.m) : ""}${sortTicks(tr)}${open}</summary>
          <p class="blurb">${c.blurb} <i>${c.kind}.</i> ${it ? `<a class="ne" href="#practice/${it.id}">practise</a>` : "<i>No practice item in this prototype.</i>"}</p></details>`;
      }
      html += det("41-" + A.id, "cat", `${A.name}<span class="sub">${marks} marks</span>`, body, 1).replace('<details class="cat"', `<details class="cat" id="a-${A.id}"`);
    }
    html += `</div><p class="legend">${ticks(5, 0.6)} one stroke per attempt; tall strokes are the share the skill estimate counts as right. Chunk progress is <b>sample data, made up</b>; strokes from naming chunks above are yours, kept in this browser. Lines you have not touched are plain and pale; touched lines are links.</p>`;
    $page.innerHTML = html + preview();
    if (focus) {
      const [a, cid] = focus.split("/");
      const area = document.getElementById("a-" + a);
      if (area) area.open = true;
      reveal(cid ? document.getElementById("c-" + cid) : area);
    }
  }

  // ---- CM2031 index ----
  function index31(focus) {
    document.body.className = "field-31";
    if (!game) newGame();
    const total = F.cm2031.chunks.reduce((a, c) => a + c.marks, 0);
    let html = `<header class="mast"><div class="code">CM2031</div><h1>${F.cm2031.name.replace(": ", ":<br>").replace(" and synthesis", "<br>and synthesis")}</h1>
      <p class="meta">${F.cm2031.entries.length} reactions in ${F.cm2031.families.length} families, under the four patterns of electron flow (Flynn &amp; Ogilvie 2015) and one shelf for what sits outside them. ${F.cm2031.chunks.length} chunks, ${total} marks in the audited papers, given in the left margin by each family.</p></header>
      ${strip31()}${controls("cm2031")}<div class="index">`;
    for (const C of CATS) {
      let body = "";
      for (const fam of C.fams) {
        const es = F.cm2031.entries.filter((e) => e.family === fam);
        const order = [];
        es.forEach((e) => { if (!order.includes(e.chunk)) order.push(e.chunk); });
        // the family heading carries each of its chunks' marks, once, in the margin
        const margin = order.map((ck) => { const c = ch31(ck); return `<span title="${c.id} ${c.name}: ${c.marks} marks"><small>${c.id}</small>${c.marks}</span>`; }).join("");
        const famTicks = order.map((ck) => (P[ck] ? ticks(P[ck].n, P[ck].m) : "")).join("");
        let fb = "";
        for (const ck of order) {
          es.filter((e) => e.chunk === ck).forEach((e) => {
            const touched = P[ck] || (sorted[e.id] && sorted[e.id].length);
            fb += `<div class="line${touched ? " touched" : ""}" id="e-${e.id}" data-e="${e.id}" style="--depth:2"><a class="ne" href="#entry/${e.id}">${e.name}</a>${e.differs ? ' <span class="neq sm" title="course and textbook differ">≠</span>' : ""}${sortTicks(sorted[e.id])}</div>`;
          });
        }
        for (const id of LOOSE[fam] || []) fb += looseLine(id, 2);
        body += det("31-" + famId(fam), "fam", `<span class="m">${margin}</span>${famHtml(fam)}<span class="n">${es.length}</span>${famTicks}`, fb, 2).replace('<details class="fam"', `<details class="fam" id="${C.id}-${famId(fam)}"`);
      }
      for (const id of C.loose || []) body += looseLine(id, 1);
      html += det("31-" + C.id, "cat", `${C.name}${C.sub ? `<span class="sub">${C.sub}</span>` : ""}`, body, 1).replace('<details class="cat"', `<details class="cat" id="${C.id}"`);
    }
    html += `</div><p class="legend">${ticks(5, 0.6)} one stroke per attempt (tall = counted right). Chunk progress is <b>sample data, made up</b>; strokes from filing reactions are yours, kept in this browser. Lines you have not touched are plain and pale; touched lines are links. ≠ marks an entry where the course and the textbook differ. † a chunk with no lexicon entry yet, placed in the tree by Claude (unchecked). The placement of Nu → arene outside the four patterns is also Claude's.</p>`;
    $page.innerHTML = html + preview();
    if (focus) {
      const [cat, fam] = focus.split("/");
      const el = document.getElementById(fam ? cat + "-" + fam : cat);
      if (el) { el.closest(".cat").open = true; reveal(el); }
    }
  }
  function looseLine(id, depth) {
    const c = ch31(id);
    const pr = P["CM2031/" + id];
    return `<div class="line loose${pr ? " touched" : ""}" data-c31="${c.id}" style="--depth:${depth}"><span class="m" title="${c.id} ${c.name}: ${c.marks} marks"><small>${c.id}</small>${c.marks}</span><span class="nm">${c.name}</span><span class="aside">† no entries yet</span>${pr ? ticks(pr.n, pr.m) : ""}</div>`;
  }
  function reveal(el) {
    if (!el) return;
    el.open = true;
    requestAnimationFrame(() => {
      el.scrollIntoView({ block: "start" });
      window.scrollBy(0, -12);
      const s = el.querySelector("summary") || el;
      s.classList.add("flash");
      setTimeout(() => s.classList.remove("flash"), 1400);
    });
  }

  // ---- hover preview (desktop only): Eilidh's image-on-hover, in the empty right half ----
  function preview() { return `<aside class="pv" id="pv" aria-hidden="true"><p class="pv-hint">Point at a line to see it here.</p></aside>`; }
  function fitScale(e, W) {
    const w = [...e.r, ...e.p].reduce((a, s) => a + +(s.match(/width="([\d.]+)"/) || [0, 90])[1], 0);
    return Math.max(1, Math.min(2.6, (W - 110 - 30 * (e.r.length + e.p.length)) / w));
  }
  function showPreview(el) {
    const pv = document.getElementById("pv");
    if (!pv || !el) return;
    if (el.dataset.e) {
      const e = entry(el.dataset.e);
      pv.innerHTML = `${reaction(e, fitScale(e, pv.clientWidth), true)}<p class="pv-cap">${e.name}<br><span>${e.rule}</span></p>`;
    } else if (el.dataset.c) {
      const c = ch41(el.dataset.c);
      pv.innerHTML = `<p class="pv-big">${c.blurb}</p><p class="pv-cap">${c.id} ${c.name}, ${c.marks} marks</p>`;
    } else if (el.dataset.c31) {
      const c = ch31(el.dataset.c31);
      pv.innerHTML = `<p class="pv-big">${c.blurb}</p><p class="pv-cap">${c.id} ${c.name}</p>`;
    }
  }

  // ---- shuffle game (full page and the strip on the index share one state) ----
  let game = null;
  function newGame() {
    const ids = F.cm2031.entries.map((e) => e.id);
    for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    game = { order: ids, said: {}, reagents: game ? game.reagents : false, strip: [] };
    nextStrip();
  }
  function nextStrip() { game.strip = game.order.filter((id) => !game.said[id]).slice(0, 3); }
  function famSelect(id) {
    let s = `<select data-sort="${id}" aria-label="which family"><option value="">which family?</option>`;
    for (const C of CATS) {
      if (!C.fams.length) continue;
      s += `<optgroup label="${C.name}">` + C.fams.map((f) => `<option value="${f}">${f.replace("sp3", "sp³")}</option>`).join("") + "</optgroup>";
    }
    return s + "</select>";
  }
  function verdict(e, said) {
    const C = catOf(e.family), S = catOf(said);
    const link = `<a class="ne" href="#entry/${e.id}">${e.name}</a>`;
    if (said === e.family) return `Yes: <b>${famHtml(e.family)}</b>, under ${C.name}. ${link}`;
    if (S === C) return `Right pattern (${C.name}), other family: it is filed under <b>${famHtml(e.family)}</b>, not ${famHtml(said)}. ${link}`;
    return `Not this shelf: filed under <b>${famHtml(e.family)}</b> (${C.name}); you said ${famHtml(said)} (${S.name}). ${link}`;
  }
  function row(id, i) {
    const e = entry(id);
    const said = game.said[id];
    return `<div class="row" id="g-${id}"><span class="m">${i + 1}</span>${reaction(e, window.innerWidth < 600 ? 0.72 : 1, game.reagents)}${said ? `<div class="verdict">${verdict(e, said)}</div>` : famSelect(id)}</div>`;
  }
  function strip31() {
    const rows = game.strip.map((id) => {
      const e = entry(id), said = game.said[id];
      return `<div class="srow">${reaction(e, window.innerWidth < 600 ? 0.72 : 1, false)}${said ? `<div class="verdict">${verdict(e, said)}</div>` : famSelect(id)}</div>`;
    }).join("");
    const allDone = game.strip.every((id) => game.said[id]);
    return `<section class="strip" id="strip"><h2>file these</h2>${rows}<p class="tally">${tally()}${allDone ? ' <button data-strip-more>three more</button>' : ""} <a class="ne" href="#cm2031/shuffle">the whole index, shuffled</a></p></section>`;
  }
  function tally() {
    const done = Object.keys(game.said);
    const right = done.filter((id) => game.said[id] === entry(id).family).length;
    const pat = done.filter((id) => catOf(game.said[id]) === catOf(entry(id).family)).length;
    return `Filed ${done.length} of ${game.order.length}: ${right} to the right family, ${pat} to the right pattern.`;
  }
  function shuffle() {
    document.body.className = "field-31";
    if (!game) newGame();
    const inner = `<header class="mast"><h1>shuffle:<br>file each reaction<br>by its pattern</h1>
      <p class="meta">The index, shuffled, with the names hidden. Read the drawing, then pick the family it is filed under. The families are grouped by Flynn &amp; Ogilvie's patterns, so a near miss still tells you whether you read the electron flow right.</p>
      <div class="controls"><button data-reshuffle>reshuffle</button><label><input type="checkbox" data-reagents${game.reagents ? " checked" : ""}> show reagents over the arrow</label><span class="sep"></span><a href="#cm2031">put back into the index</a></div></header>
      <p class="tally" id="tally">${tally()}</p><div class="index game">${game.order.map(row).join("")}</div>`;
    $page.innerHTML = trail([{ label: "cm2031", href: "#cm2031" }], inner);
  }

  // ---- practice (CM2041 item) ----
  function num(s) { return parseFloat(String(s).replace(/[−–]/g, "-").replace(/\s|,/g, "")); }
  function near(a, b) { return isFinite(a) && isFinite(b) && Math.abs(a - b) <= Math.max(1e-9, Math.abs(b) * 0.006); }
  function practice(id) {
    document.body.className = "";
    const it = item(id);
    if (!it) return notFound();
    const c = ch41(it.chunk);
    const A = AREAS.find((a) => a.id === c.id[0]);
    const pr = P[it.chunk];
    const st = it.steps[0];
    const openSl = pr && pr.openSlip && it.slips.find((s) => s.id === pr.openSlip);
    const other = F.cm2041.items.find((x) => x.id !== id);
    const inner = `<p class="meta-line">${it.marks} marks · answer to ${it.sf} significant figures · ${c.id}</p>
      <div class="q">${it.prompt}</div>
      ${st ? `<form class="step" data-step><span>First, ${st.label} =</span> <input name="v" inputmode="decimal" autocomplete="off" aria-label="step value"> ${st.unit} <button>check step</button> <span id="stepfb"></span></form>` : ""}
      <form class="ans" data-ans><label for="ans">Answer</label> <input id="ans" name="v" inputmode="decimal" autocomplete="off"> <span class="unit">${it.unit}</span><button>Check</button></form>
      <div id="fb" class="feedback"></div>
      <details class="reveal"><summary>hint</summary><div>${it.hint}</div></details>
      <details class="reveal"><summary>worked example</summary><div>${it.worked}</div></details>
      ${openSl ? `<p class="note">Open slip on this chunk from earlier attempts (sample data): ${openSl.label}.</p>` : ""}
      <p class="note">For trying the prototype: ${it.answer} is right; ${it.slips.map((s) => s.number).join(", ")} each fit a slip. ${other ? `Next item: <a class="ne" href="#practice/${other.id}">${ch41(other.chunk).name}</a>` : ""}</p>`;
    $page.innerHTML = trail([
      { label: "cm2041", href: "#cm2041" },
      { label: A.name, href: "#cm2041@" + A.id },
      { label: c.name, href: "#cm2041@" + A.id + "/" + c.id },
    ], inner);
    const fb = document.getElementById("fb");
    $page.querySelector("[data-ans]").addEventListener("submit", (ev) => {
      ev.preventDefault();
      const raw = ev.target.v.value.trim();
      const v = num(raw);
      if (!raw) { fb.innerHTML = ""; return; }
      if (near(v, num(it.answer))) { fb.innerHTML = `<p>Right: <b>${it.answer} ${it.unit}</b>.</p>`; return; }
      const sl = it.slips.find((s) => near(v, num(s.number)));
      if (sl) {
        fb.innerHTML = `<div class="ink"><p>Your number fits a slip: <b>${sl.label}</b>.</p><p>${sl.fix}</p><p class="k">Kind of error: ${sl.err}.</p><button data-notthis>Not this one</button></div>`;
        fb.querySelector("[data-notthis]").addEventListener("click", () => {
          fb.innerHTML = `<div class="ink"><p>Set aside: this attempt is logged without a slip. No other slip I know gives ${raw}.</p><p class="k">Check the step above, or open the worked example.</p></div>`;
        });
      } else {
        fb.innerHTML = `<div class="ink"><p>No slip I know gives this number.</p><p class="k">Check the step above, or open the worked example.</p></div>`;
      }
    });
    const sf = $page.querySelector("[data-step]");
    if (sf) sf.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const out = document.getElementById("stepfb");
      const raw = ev.target.v.value.trim();
      if (!raw) { out.textContent = ""; return; }
      out.innerHTML = near(num(raw), num(st.value)) ? `right (${st.value} ${st.unit})` : "not what the worked example has";
    });
  }

  // ---- lexicon entry ----
  const BASIS = { notes: "lecture notes", key: "answer key", script: "handwritten script" };
  function entryPage(id) {
    document.body.className = "";
    const e = entry(id);
    if (!e) return notFound();
    const C = catOf(e.family);
    const c = ch31(e.chunk);
    const sibs = F.cm2031.entries.filter((x) => x.family === e.family);
    const k = sibs.indexOf(e);
    const prev = sibs[k - 1], next = sibs[k + 1];
    const big = window.innerWidth < 600 ? 1.25 : 1.7;
    let diff = "";
    if (e.differs) {
      diff = `<div class="ink"><p><span class="neq">≠</span>The course and the textbook differ here (${e.differs.length}).</p>` +
        e.differs.map((d) => `<div class="differ"><p class="src">${BASIS[d.basis] || d.basis}, ${d.source}</p><p><b>Course:</b> ${d.course}</p><p><b>Textbook:</b> ${d.textbook}</p><p><b>Write:</b> ${d.use}</p></div>`).join("") + "</div>";
    }
    const inner = `<article class="entry"><h1>${e.name}</h1>${reaction(e, big, true)}
      <p class="rule-text">${e.rule}</p>${diff}
      <dl><dt>reagent</dt><dd>${e.reagent}</dd><dt>change</dt><dd>${e.change}</dd><dt>seen</dt><dd>${e.seen.join("; ")}</dd><dt>chunk</dt><dd>${c.id} ${c.name}, ${c.marks} marks in the audited papers</dd></dl>
      <p class="sib">${prev ? `before it in ${famHtml(e.family)}: <a class="ne" href="#entry/${prev.id}">${prev.name}</a><br>` : ""}${next ? `next in ${famHtml(e.family)}: <a class="ne" href="#entry/${next.id}">${next.name}</a>` : ""}</p></article>`;
    $page.innerHTML = trail([
      { label: "cm2031", href: "#cm2031" },
      { label: C.name, href: "#cm2031@" + C.id },
      { label: famHtml(e.family), plain: e.family, href: "#cm2031@" + C.id + "/" + famId(e.family) },
    ], inner);
  }
  function notFound() { $page.innerHTML = `<p>Nothing here. <a href="#cm2041">Back to the index</a>.</p>`; }

  // ---- router ----
  function route() {
    const h = decodeURIComponent(location.hash.slice(1)) || "cm2041";
    window.scrollTo(0, 0);
    if (h === "cm2031/shuffle") return shuffle();
    if (h.startsWith("practice/")) return practice(h.slice(9));
    if (h.startsWith("entry/")) return entryPage(h.slice(6));
    const [mod, focus] = h.split("@");
    if (mod === "cm2031") return index31(focus);
    return index41(focus);
  }
  window.addEventListener("hashchange", route);

  // ---- events ----
  document.addEventListener("toggle", (ev) => {
    const d = ev.target;
    if (d.dataset && d.dataset.k) { fold[d.dataset.k] = d.open; save("fold", fold); }
  }, true);
  document.addEventListener("click", (ev) => {
    const t = ev.target.closest("[data-fold],[data-go],[data-foldall],[data-reshuffle],[data-strip-more],[data-tri-again]");
    if (!t) return;
    if (t.dataset.stripMore !== undefined) { nextStrip(); if (!game.strip.length) newGame(); const y = window.scrollY; index31(); window.scrollTo(0, y); return; }
    if (t.dataset.triAgain !== undefined) { tri = { said: {} }; const y = window.scrollY; index41(); window.scrollTo(0, y); return; }
    if (t.dataset.fold) { const d = t.closest("details"); d.open = false; d.querySelector("summary").focus(); return; }
    if (t.dataset.go) { location.hash = t.dataset.go; return; }
    if (t.dataset.foldall !== undefined) {
      const shut = t.dataset.foldall === "1";
      $page.querySelectorAll(".index details[data-k]").forEach((d) => {
        // fold to families (CM2031) or to areas (CM2041): keep categories open, fold the level below
        const isCat = d.classList.contains("cat");
        const isCM2041 = d.dataset.k.startsWith("41-");
        d.open = shut ? (isCat && !isCM2041) : true;
      });
      return;
    }
    if (t.dataset.reshuffle !== undefined) { newGame(); shuffle(); }
  });
  document.addEventListener("change", (ev) => {
    const t = ev.target;
    if (t.dataset.sort && t.value) {
      const id = t.dataset.sort;
      game.said[id] = t.value;
      const ok = t.value === entry(id).family ? 1 : 0;
      (sorted[id] = sorted[id] || []).push(ok);
      save("sorted", sorted);
      const g = document.getElementById("g-" + id);
      if (g) {   // full shuffle page
        g.outerHTML = row(id, game.order.indexOf(id));
        document.getElementById("tally").textContent = tally();
      } else {   // strip on the index: redraw in place, the line below gains a stroke
        const y = window.scrollY; index31(); window.scrollTo(0, y);
      }
    }
    if (t.dataset.tri && t.value) {
      const it = item(t.dataset.tri);
      tri.said[it.id] = t.value;
      const cid = it.chunk.replace("CM2041/", "");
      (triaged[cid] = triaged[cid] || []).push(t.value === cid ? 1 : 0);
      save("triaged", triaged);
      const y = window.scrollY; index41(); window.scrollTo(0, y);
    }
    if (t.dataset.reagents !== undefined) {
      game.reagents = t.checked;
      const y = window.scrollY;
      shuffle();
      window.scrollTo(0, y);
    }
  });

  const wide = window.matchMedia("(min-width: 1200px) and (hover: hover)");
  function onPoint(ev) {
    if (!wide.matches) return;
    const el = ev.target.closest && ev.target.closest(".index [data-e], .index [data-c], .index [data-c31]");
    if (el) showPreview(el);
  }
  document.addEventListener("mouseover", onPoint);
  document.addEventListener("focusin", onPoint);

  route();
})();
