// app.js: wiring for web/index.html. All mathematics lives in lens.js; all drawing in draw.js.
(function () {
  "use strict";
  const L = window.Lens, D = window.Draw, C = D.COLORS, P = L.PRESETS;
  const $ = (id) => document.getElementById(id);
  const clone = (M) => M.map((r) => r.slice());
  const stat = (v, label, cls = "") => `<div class="stat ${cls}"><b>${v}</b><span>${label}</span></div>`;
  const layerName = (l, k) => (l === k - 1 ? "top" : l === 0 ? "bottom" : "inner " + l);
  const seqHTML = (s) => (s.seq.length ? s.seq.map((o) => `<span class="${o ? "o" : "u"}">${o ? "O" : "U"}</span>`).join("") : "—");

  // ---------- the mosaic shared by tabs 1, 3 and 4 ----------
  const S = { M: clone(P.trefoil.M), base: clone(P.trefoil.M), key: "trefoil" };
  const ORDER = ["trefoil", "kinked", "link", "fiveTwo", "weave", "layered", "star", "conflict", "pads", "wildChild"];
  document.querySelectorAll("select.preset").forEach((sel) => {
    sel.innerHTML = ORDER.map((k) => `<option value="${k}">${P[k].name}</option>`).join("") + `<option value="" hidden>custom</option>`;
    sel.addEventListener("change", (e) => loadPreset(e.target.value));
  });
  function setMosaic(M, asBase = true, key = "") {
    S.M = clone(M); if (asBase) { S.base = clone(M); S.key = key; }
    document.querySelectorAll("select.preset").forEach((sel) => { sel.value = S.key; });
    render();
  }
  const loadPreset = (k) => setMosaic(P[k].M, true, k);

  // ---------- tabs ----------
  let tab = "lift";
  const renderers = {};
  function show(name) {
    if (!renderers[name]) name = "lift";
    tab = name;
    document.querySelectorAll("section.tab").forEach((s) => { s.style.display = s.id === name ? "block" : "none"; });
    document.querySelectorAll("#tabs a[data-tab]").forEach((a) => a.classList.toggle("on", a.dataset.tab === name));
    if (location.hash !== "#" + name) history.replaceState(null, "", "#" + name);
    render();
  }
  const render = () => renderers[tab] && renderers[tab]();
  $("tabs").addEventListener("click", (e) => { const a = e.target.closest("a[data-tab]"); if (a) { e.preventDefault(); show(a.dataset.tab); scrollTo(0, 0); } });
  addEventListener("resize", render);

  // ===================== 1. Mosaic -> board =====================
  const ed = { brush: 9, k: 2, keep: true, view: "all", morph: 1 };
  const TILE_IDS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, L.X, L.P];
  const tileName = (t) => (t === L.X ? "T∞" : t === L.P ? "pad" : "T" + t);
  $("size").innerHTML = [3, 4, 5, 6, 7, 8, 9, 12, 15].map((n) => `<option>${n}</option>`).join("");
  $("palette").innerHTML = TILE_IDS.map((t, i) => `<button data-i="${i}" title="${tileName(t)}">${D.tile(t)}<span>${tileName(t)}</span></button>`).join("");
  const writeBack = document.createElement("button");
  writeBack.textContent = "← write back to the mosaic"; writeBack.style.display = "none";
  $("keep").after(writeBack);
  const stack = { M: S.M, morph: 1, dark: true };
  const view3d = D.stack3d($("stack"), stack);
  let layout = null;

  renderers.lift = function () {
    const A0 = L.analyze(S.M), n = S.M.length, k = ed.k;
    D.mount($("editor"), S.M, { mode: "knot", analysis: A0, paper: "#fffdf8" });
    $("size").value = n;
    [...$("palette").children].forEach((b) => b.classList.toggle("on", TILE_IDS[+b.dataset.i] === ed.brush));
    layout = L.solveLayers(S.M, { k, keep: ed.keep });
    const other = L.solveLayers(S.M, { k, keep: !ed.keep });
    const sing = L.singularCrossings(S.M).length;

    $("views").innerHTML = `<button data-v="all">all layers</button>` + Array.from({ length: k }, (_, i) => k - 1 - i).map((l) => `<button data-v="${l}">${layerName(l, k)}</button>`).join("") + `<button data-v="3d">3-D stack</button>`;
    if (ed.view !== "all" && ed.view !== "3d" && +ed.view >= k) ed.view = "all";
    [...$("views").children].forEach((b) => b.classList.toggle("on", b.dataset.v === String(ed.view)));
    const is3d = ed.view === "3d";
    $("board").style.display = is3d ? "none" : "block"; $("stack").style.display = is3d ? "block" : "none"; $("morphbar").style.display = is3d ? "flex" : "none";
    $("legend").innerHTML = Array.from({ length: k }, (_, i) => k - 1 - i).map((l) => `<span><i style="background:${D.layerColor(l, k)}"></i>${layerName(l, k)}</span>`).join("") +
      `<span><i style="background:${C.VIA}"></i>via tile</span><span><i style="background:${C.VIA};outline:2px dashed ${C.BAD}"></i>via with no tile to sit on</span>`;
    writeBack.style.display = !ed.keep && layout && layout.changed + layout.resolved > 0 ? "inline-block" : "none";

    if (!layout) {
      $("board").innerHTML = ""; $("board").setAttribute("viewBox", "0 0 1 1");
      $("stats").innerHTML = stat(A0.kind, `${A0.strands.length} strand(s)`) + stat(A0.crossings.length, "crossing tiles") + stat("—", `no ${k}-layer board exists`, "warn") + stat("", "");
      $("strands").innerHTML = "";
      $("finding").innerHTML = sing && ed.keep ? `<b>There is nothing to keep yet.</b> ${sing} crossing(s) are unresolved (T<sub>∞</sub> with four connection points). Switch to <i>router's choice</i> to resolve them.` : `<b>Impossible.</b> Not enough layers for these crossings.`;
      return;
    }
    const A = layout.analysis, tight = L.tightVias(A);
    if (is3d) { stack.M = layout.mosaic; stack.analysis = A; stack.morph = ed.morph; view3d.draw(); }
    else D.mount($("board"), layout.mosaic, ed.view === "all" ? { mode: "board", analysis: A } : { mode: "layer", layer: +ed.view, analysis: A });

    const closed = A0.strands.filter((s) => s.closed).length;
    $("stats").innerHTML =
      stat(A0.kind, A0.errors.length ? `${A0.errors.length} problem(s): ${A0.errors[0].msg}` : `${A0.strands.length} strand(s), ${closed} closed`, A0.errors.length ? "warn" : "") +
      stat(A0.crossings.length + (sing ? ` + ${sing}?` : ""), sing ? "crossings + unresolved T∞" : "crossing tiles") +
      stat(layout.vias + (tight ? ` (${tight} tight)` : ""), `vias on ${k} layers, ${ed.keep ? "keeping the knot" : "router's choice"}${layout.exact ? "" : " (search cut off)"}`, tight ? "warn" : "") +
      stat(other ? other.vias : "—", ed.keep ? "… if the router may choose" : "… if the knot must be kept", other && other.vias < layout.vias ? "good" : "");

    const ends = (s) => (s.closed ? "closed loop" : s.ends.join(" → "));
    const path = (s) => { const out = []; s.seg.forEach((g) => { for (const l of [g.a, g.b]) if (out[out.length - 1] !== l) out.push(l); }); if (s.closed && out.length > 1 && out[0] === out[out.length - 1]) out.pop(); return out.map((l) => `<b style="color:${D.layerColor(l, k)}">${layerName(l, k)}</b>`).join(" → "); };
    $("strands").innerHTML = `<tr><th>#</th><th>ends</th><th>over / under</th><th>layers visited</th><th>vias</th></tr>` +
      A.strands.map((s, i) => `<tr><td>${i + 1}</td><td>${ends(s)}</td><td class="seq">${seqHTML(L.weave(s))}</td><td>${path(s)}</td><td>${s.vias.length}</td></tr>`).join("");

    let msg;
    if (A0.errors.length) msg = `<b>Not suitably connected yet.</b> Dashed pink cells have a connection point facing a tile that does not answer it, or a T<sub>∞</sub> that breaks Def. 3.2.1.`;
    else if (!A0.crossings.length && !sing) msg = `<b>Planar.</b> No crossings, so this mosaic is already a one-layer board.`;
    else if (tight) msg = `<b>${tight} of the ${layout.vias} vias have nowhere to go.</b> Two crossings on different layers sit in neighbouring tiles, so there is no tile for the via between them (dashed ring). Press <b>3-zoom</b>: the map of Def. 4.1.1 puts straight tiles around every crossing, and every via gets a tile of its own.`;
    else if (!layout.vias) msg = `<b>Via-free.</b> Every strand stays on one layer. ${ed.keep ? "As a link this is layered: the higher strands lift straight off the lower ones." : `The router changed ${layout.changed} crossing(s) and resolved ${layout.resolved} to get here.`}`;
    else if (ed.keep) msg = `<b>${layout.vias} vias keep the knot on ${k} layers.</b> ${other && other.vias < layout.vias ? `A router that does not care about the knot needs only ${other.vias}.` : "A router cannot do better on this shadow."}${k === 2 ? " On two layers a via sits at every over/under switch." : ""}`;
    else msg = `<b>${layout.vias} via(s) is the least any choice of crossings allows on ${k} layers.</b> ${layout.changed} crossing(s) differ from the mosaic as drawn${layout.resolved ? `, and ${layout.resolved} unresolved one(s) were decided` : ""}.`;
    $("finding").innerHTML = msg;
  };

  function resize(n) { const old = S.M; setMosaic(Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => (old[r] && old[r][c] !== undefined ? old[r][c] : 0)))); }
  function cellAt(svg, e, n, pad) {
    const box = svg.getBoundingClientRect(), span = n + 2 * pad;
    const c = Math.floor(((e.clientX - box.left) / box.width) * span - pad), r = Math.floor(((e.clientY - box.top) / box.height) * span - pad);
    return r < 0 || c < 0 || r >= n || c >= n ? null : [r, c];
  }
  function paint(e) {
    const rc = cellAt($("editor"), e, S.M.length, 0.04);
    if (!rc || S.M[rc[0]][rc[1]] === ed.brush) return;
    S.M[rc[0]][rc[1]] = ed.brush; setMosaic(S.M);
  }
  let painting = false;
  $("editor").addEventListener("pointerdown", (e) => { painting = true; $("editor").setPointerCapture(e.pointerId); paint(e); });
  $("editor").addEventListener("pointermove", (e) => { if (painting) paint(e); });
  $("editor").addEventListener("pointerup", () => { painting = false; });
  $("palette").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { ed.brush = TILE_IDS[+b.dataset.i]; render(); } });
  $("size").addEventListener("change", (e) => resize(+e.target.value));
  $("clear").addEventListener("click", () => setMosaic(S.M.map((r) => r.map(() => 0))));
  $("zoom").addEventListener("click", () => { if (S.M.length * 3 <= 27) setMosaic(L.zoom(S.M, 3)); });
  $("flip").addEventListener("click", () => setMosaic(S.M.map((r) => r.map((t) => (t === 9 ? 10 : t === 10 ? 9 : t)))));
  $("k").addEventListener("change", (e) => { ed.k = +e.target.value; render(); });
  $("keep").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; ed.keep = b.dataset.keep === "1"; [...$("keep").children].forEach((x) => x.classList.toggle("on", x === b)); render(); });
  writeBack.addEventListener("click", () => { if (layout) setMosaic(layout.mosaic, false); });
  $("views").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { ed.view = b.dataset.v; render(); } });
  $("morph").addEventListener("input", (e) => { ed.morph = +e.target.value; render(); });
  $("toRead").addEventListener("click", () => { if (!layout) return; rb.B = L.boardFromLift(layout.analysis, ed.k); rb.layer = ed.k - 1; $("boardPreset").value = ""; show("read"); });

  // ===================== 2. Board -> mosaic =====================
  const line = (r0, c0, r1, c1) => { const out = []; if (r0 === r1) for (let c = c0; c !== c1 + Math.sign(c1 - c0); c += Math.sign(c1 - c0)) out.push([r0, c]); else for (let r = r0; r !== r1 + Math.sign(r1 - r0); r += Math.sign(r1 - r0)) out.push([r, c0]); return out; };
  const BOARDS = {
    crossover: { name: "Two traces, two layers", make() { const B = L.newBoard(5, 2); L.addPath(B, 1, line(2, 0, 2, 4)); L.addPath(B, 0, line(0, 2, 4, 2)); return B; } },
    jumper: { name: "A jumper: down, under, and back up", make() { const B = L.newBoard(7, 2); L.addPath(B, 1, line(0, 3, 6, 3)); L.addPath(B, 1, line(3, 0, 3, 2)); L.addPath(B, 0, line(3, 2, 3, 4)); L.addPath(B, 1, line(3, 4, 3, 6)); B.vias.add("3,2"); B.vias.add("3,4"); return B; } },
    pads: { name: "Two nets between pads", make() { const B = L.newBoard(5, 2); L.addPath(B, 1, line(2, 0, 2, 4)); L.addPath(B, 0, line(0, 2, 4, 2)); ["2,0", "2,4", "0,2", "4,2"].forEach((x) => B.pads.add(x)); return B; } },
    conflict: { name: "Two traces crossing on one layer", make() { const B = L.newBoard(5, 2); L.addPath(B, 1, line(2, 0, 2, 4)); L.addPath(B, 1, line(0, 2, 4, 2)); return B; } },
    stacked: { name: "Traces stacked on top of each other", make() { const B = L.newBoard(7, 2); L.addPath(B, 1, line(3, 0, 3, 6)); L.addPath(B, 0, [...line(5, 0, 5, 2), ...line(4, 2, 3, 2), ...line(3, 3, 3, 4), ...line(4, 4, 5, 4), ...line(5, 5, 5, 6)]); return B; } },
    branch: { name: "A three-pin net", make() { const B = L.newBoard(5, 2); L.addPath(B, 1, line(2, 0, 2, 4)); L.addPath(B, 1, line(2, 2, 4, 2)); ["2,0", "2,4", "4,2"].forEach((x) => B.pads.add(x)); return B; } },
    trefoil2: { name: "The trefoil as a 2-layer board (6 vias)", make() { return L.boardFromLift(L.solveLayers(L.zoom(P.trefoil.M, 3), { k: 2 }).analysis, 2); } },
    trefoil3: { name: "The trefoil as a 3-layer board (4 vias)", make() { return L.boardFromLift(L.solveLayers(L.zoom(P.trefoil.M, 3), { k: 3 }).analysis, 3); } },
  };
  const rb = { B: BOARDS.jumper.make(), layer: 1, tool: "trace", last: null };
  $("boardPreset").innerHTML = Object.keys(BOARDS).map((k) => `<option value="${k}">${BOARDS[k].name}</option>`).join("") + `<option value="" hidden>custom</option>`;
  $("boardPreset").value = "jumper";
  const NOTE_COLOR = { stacked: C.BAD, conflict: C.BAD, branch: "#e6a100", loose: "#e6a100" };

  renderers.read = function () {
    const B = rb.B, F = L.flatten(B), A = L.analyze(F.M);
    $("bsize").value = B.n; $("bk").value = B.k;
    if (rb.layer >= B.k) rb.layer = B.k - 1;
    $("blayer").innerHTML = Array.from({ length: B.k }, (_, i) => B.k - 1 - i).map((l) => `<button data-l="${l}" class="${l === rb.layer ? "on" : ""}" style="border-bottom:4px solid ${D.layerColor(l, B.k)}">${layerName(l, B.k)}</button>`).join("");
    const marks = F.notes.map((x) => ({ r: x.r, c: x.c, color: NOTE_COLOR[x.kind] }));
    $("pcb").setAttribute("viewBox", `-0.04 -0.04 ${B.n + 0.08} ${B.n + 0.08}`);
    $("pcb").innerHTML = D.board(B, { active: rb.layer, marks });
    D.mount($("flat"), F.M, { mode: "knot", analysis: A, paper: "#fffdf8", marks: marks.concat(F.viaCells.map((v) => ({ r: v.r, c: v.c, color: C.VIA }))) });
    $("blegend").innerHTML = Array.from({ length: B.k }, (_, i) => B.k - 1 - i).map((l) => `<span><i style="background:${D.layerColor(l, B.k)}"></i>${layerName(l, B.k)}</span>`).join("") + `<span><i style="background:${C.VIA}"></i>via</span><span>▢ pad</span>`;

    const dets = A.strands.filter((s) => s.closed).map((s) => L.strandDeterminant(s)), knotted = dets.filter((d) => d !== 1).length;
    const clean = !F.notes.length && !A.errors.length;
    $("readStats").innerHTML =
      stat(clean ? A.kind : "not yet a mosaic", clean ? `${A.strands.length} strand(s), ${A.crossings.length} crossing tile(s)` : `${F.notes.length} cell(s) are not one of the eleven tiles`, clean ? "good" : "warn") +
      stat(F.viaCells.length, "via tiles (yellow outline)") +
      stat(dets.length ? (knotted ? "knotted" : "det 1") : "—", dets.length ? `closed strands, determinant${dets.length > 1 ? "s" : ""} ${dets.join(", ")}` : "no closed strand: nets are tangles, not knots", knotted ? "warn" : "");
    const group = {};
    F.notes.forEach((x) => { (group[x.kind] = group[x.kind] || { n: 0, msg: x.msg }).n++; });
    const tagOf = { stacked: "no", conflict: "no", branch: "hyp", loose: "hyp" };
    $("readNotes").innerHTML = Object.keys(group).length
      ? `<tr><th></th><th>cells</th><th>what the mosaic cannot say</th></tr>` + Object.entries(group).map(([kind, g]) => `<tr><td><span class="tag ${tagOf[kind]}">${kind}</span></td><td>${g.n}</td><td>${g.msg}</td></tr>`).join("")
      : `<tr><td>Every cell is one of the eleven tiles${F.viaCells.length ? ", with " + F.viaCells.length + " of them carrying a via" : ""}. ${A.errors.length ? "Some connection points are still unanswered (dashed)." : "This board <i>is</i> a " + A.kind + "."}</td></tr>`;
  };
  function boardEdit(e, down) {
    const B = rb.B, rc = cellAt($("pcb"), e, B.n, 0.04); if (!rc) return;
    const key = rc[0] + "," + rc[1];
    if (rb.tool === "trace") { if (rb.last && Math.abs(rb.last[0] - rc[0]) + Math.abs(rb.last[1] - rc[1]) === 1) L.addPath(B, rb.layer, [rb.last, rc]); rb.last = rc; }
    else if (rb.tool === "erase") { for (const s of L.SIDES) B.links[rb.layer].delete(L.linkKey(rc[0], rc[1], s)); B.vias.delete(key); B.pads.delete(key); }
    else if (down) { const set = rb.tool === "via" ? B.vias : B.pads; if (set.has(key)) set.delete(key); else set.add(key); }
    $("boardPreset").value = ""; render();
  }
  let drawing = false;
  $("pcb").addEventListener("pointerdown", (e) => { drawing = true; rb.last = null; $("pcb").setPointerCapture(e.pointerId); boardEdit(e, true); });
  $("pcb").addEventListener("pointermove", (e) => { if (drawing) boardEdit(e, false); });
  $("pcb").addEventListener("pointerup", () => { drawing = false; rb.last = null; });
  $("boardPreset").addEventListener("change", (e) => { rb.B = BOARDS[e.target.value].make(); rb.layer = rb.B.k - 1; render(); });
  $("bsize").addEventListener("change", (e) => { rb.B = L.newBoard(+e.target.value, rb.B.k); $("boardPreset").value = ""; render(); });
  $("bk").addEventListener("change", (e) => { const k = +e.target.value, old = rb.B; rb.B = { ...old, k, links: Array.from({ length: k }, (_, l) => old.links[l] || new Set()) }; $("boardPreset").value = ""; render(); });
  $("blayer").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { rb.layer = +b.dataset.l; render(); } });
  $("btool").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; rb.tool = b.dataset.tool; [...$("btool").children].forEach((x) => x.classList.toggle("on", x === b)); });
  $("bclear").addEventListener("click", () => { rb.B = L.newBoard(rb.B.n, rb.B.k); $("boardPreset").value = ""; render(); });
  $("toLift").addEventListener("click", () => { setMosaic(L.flatten(rb.B).M); show("lift"); });

  // ===================== 3. More layers =====================
  const lt = { k: 3, keep: true };
  const layerStack = { M: S.M, morph: 1, dark: true }, layer3d = D.stack3d($("layerStack"), layerStack);
  renderers.layers = function () {
    const A0 = L.analyze(S.M), res = {};
    for (const k of [1, 2, 3, 4]) for (const keep of [true, false]) res[k + (keep ? "k" : "f")] = L.solveLayers(S.M, { k, keep });
    if (!res[lt.k + (lt.keep ? "k" : "f")]) { lt.k = 2; lt.keep = !L.singularCrossings(S.M).length; }
    const cell = (k, keep) => { const r = res[k + (keep ? "k" : "f")], on = lt.k === k && lt.keep === keep; return `<td class="${r ? "can" : ""} ${on ? "on" : ""}" data-k="${k}" data-keep="${keep ? 1 : 0}">${r ? `<b>${r.vias}</b>${r.exact ? "" : "?"}` : "—"}</td>`; };
    $("layerTable").innerHTML = `<tr><th>layers</th><th>vias, keeping the knot</th><th>vias, router's choice</th></tr>` + [1, 2, 3, 4].map((k) => `<tr><td>${k}</td>${cell(k, true)}${cell(k, false)}</tr>`).join("");
    const sel = res[lt.k + (lt.keep ? "k" : "f")];
    if (sel) { layerStack.M = sel.mosaic; layerStack.analysis = sel.analysis; layer3d.draw(); }
    $("layerCap").innerHTML = sel ? `${lt.k} layers, ${lt.keep ? "keeping the knot" : "router's choice"}: <b>${sel.vias}</b> via(s) · drag to rotate` : "";
    const bridges = A0.strands.filter((s) => s.closed && s.seq.length).map((s) => s.bridges), k2 = res["2k"], k4 = res["4k"], f2 = res["2f"], f4 = res["4f"];
    let note = "";
    if (!A0.crossings.length && !L.singularCrossings(S.M).length) note = "<b>No crossings:</b> one layer is enough and nothing else changes.";
    else {
      if (k2) note += `<b>Keeping the knot:</b> ${k2.vias} vias on 2 layers${bridges.length ? ` = 2 × ${bridges.reduce((a, b) => a + b, 0)} bridge(s) of this diagram` : ""}, ${res["3k"].vias} on 3, ${k4.vias} on 4. `;
      else note += `<b>Keeping the knot</b> is undefined while a crossing is unresolved. `;
      if (f2) note += `<b>Router's choice:</b> ${f2.vias} on 2 layers, ${res["3f"].vias} on 3, ${f4.vias} on 4.${f2.vias > 0 && f4.vias === f2.vias ? " More layers do not help here: a closed strand that crosses itself has to change layer and come back, at least 2 vias." : f4.vias < f2.vias ? " Here the extra layers are what removes the vias: more than two traces cross each other pairwise." : ""}`;
    }
    $("layerNote").innerHTML = note;
    renderBus();
  };
  $("layerTable").addEventListener("click", (e) => { const td = e.target.closest("td.can"); if (td) { lt.k = +td.dataset.k; lt.keep = td.dataset.keep === "1"; render(); } });

  // bus
  const LAYER_COLORS = [C.TOP, C.BOT, "#58b368", "#b07cd8", "#e6b422", "#4fc4cf", "#e377a2", "#aab0b6"];
  const bus = { sig: [3, 1, 5, 0, 4, 2], layered: true, pick: null };
  const ease = (t) => 3 * t * t - 2 * t * t * t;
  function longestDecreasingRun(sig) {
    const len = sig.map(() => 1), prev = sig.map(() => -1);
    let end = 0;
    for (let i = 0; i < sig.length; i++) { for (let j = 0; j < i; j++) if (sig[j] > sig[i] && len[j] + 1 > len[i]) { len[i] = len[j] + 1; prev[i] = j; } if (len[i] > len[end]) end = i; }
    const out = []; for (let i = end; i >= 0; i = prev[i]) out.unshift(i);
    return out;
  }
  function renderBus() {
    const sig = bus.sig, n = sig.length, x0 = 40, bx0 = 170, bx1 = 470, x1 = 600, xm = (bx0 + bx1) / 2;
    const y = (k) => 60 + (240 * (k + 0.5)) / n;
    const layer = L.layerAssignment(sig), layers = Math.max(...layer) + 1, run = longestDecreasingRun(sig);
    let s = `<rect width="640" height="360" fill="${C.MASK}"/><rect x="${bx0}" y="38" width="${bx1 - bx0}" height="284" rx="6" fill="#0a1f18" stroke="rgba(255,255,255,.45)" stroke-width="1.5"/><text x="${xm}" y="28" fill="#b9c7bf" font-size="13" text-anchor="middle" font-family="ui-monospace,monospace">a box with ${n} ports per side</text>`;
    const order = sig.map((_, i) => i).sort((a, b) => layer[b] - layer[a]);
    for (const i of order) {
      const col = bus.layered ? LAYER_COLORS[layer[i] % 8] : C.TOP;
      const d = `M${x0} ${y(i)}H${bx0}C${xm} ${y(i)} ${xm} ${y(sig[i])} ${bx1} ${y(sig[i])}H${x1}`;
      if (bus.layered) s += `<path d="${d}" fill="none" stroke="#0a1f18" stroke-width="9"/>`;
      s += `<path d="${d}" fill="none" stroke="${col}" stroke-width="4.5" stroke-linecap="round"/>`;
    }
    if (!bus.layered) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (sig[i] > sig[j]) {
      const e = (y(j) - y(i)) / ((y(sig[i]) - y(i)) - (y(sig[j]) - y(j)));
      let lo = 0, hi = 1; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (ease(m) < e) lo = m; else hi = m; }
      const t = lo, X = bx0 * (1 - t) ** 3 + 3 * xm * (1 - t) ** 2 * t + 3 * xm * (1 - t) * t * t + bx1 * t ** 3;
      s += `<circle cx="${X}" cy="${y(i) + (y(sig[i]) - y(i)) * e}" r="6" fill="none" stroke="${C.BAD}" stroke-width="2.5"/>`;
    }
    for (let i = 0; i < n; i++) {
      s += `<circle cx="${x0}" cy="${y(i)}" r="9" fill="#d8d3c4"/><text x="${x0}" y="${y(i) + 4}" font-size="11" text-anchor="middle" font-family="ui-monospace,monospace" fill="#12382b">${i + 1}</text>`;
      s += `<g data-net="${i}" style="cursor:pointer"><circle cx="${x1}" cy="${y(sig[i])}" r="${bus.pick === i ? 12 : 9}" fill="${bus.pick === i ? C.VIA : "#d8d3c4"}"/><text x="${x1}" y="${y(sig[i]) + 4}" font-size="11" text-anchor="middle" font-family="ui-monospace,monospace" fill="#12382b">${i + 1}</text></g>`;
    }
    $("bus").innerHTML = s;
    $("busStats").innerHTML = stat(L.inversions(sig), "crossings if drawn on one layer") + stat(layers, "via-free layers needed") + stat(run.length, "nets that all cross each other");
    $("busWhy").innerHTML = layers === 1 ? "No two nets are inverted: one layer is enough." :
      `<b>Why not ${layers - 1}?</b> Nets ${run.map((i) => i + 1).join(", ")} leave in reversed order, so every two of them must cross: ${run.length} nets, ${run.length} different layers.` + (layers > 2 ? ` On a 2-layer board this region cannot be via-free.` : "");
    $("busMode").textContent = bus.layered ? "layered" : "single layer";
  }
  $("bus").addEventListener("click", (e) => {
    const g = e.target.closest("g[data-net]"); if (!g) return;
    const i = +g.dataset.net;
    if (bus.pick === null) bus.pick = i; else { [bus.sig[bus.pick], bus.sig[i]] = [bus.sig[i], bus.sig[bus.pick]]; bus.pick = null; }
    renderBus();
  });
  const setBus = (sig) => { bus.sig = sig; bus.pick = null; $("busN").value = sig.length; renderBus(); };
  $("busN").addEventListener("input", (e) => setBus(Array.from({ length: +e.target.value }, (_, i) => i)));
  $("busId").addEventListener("click", () => setBus(bus.sig.map((_, i) => i)));
  $("busRev").addEventListener("click", () => setBus(bus.sig.map((_, i) => bus.sig.length - 1 - i)));
  $("busRot").addEventListener("click", () => setBus(bus.sig.map((v) => (v + 1) % bus.sig.length)));
  $("busRand").addEventListener("click", () => { const a = bus.sig.map((_, i) => i); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } setBus(a); });
  $("busMode").addEventListener("click", () => { bus.layered = !bus.layered; $("busMode").classList.toggle("on", bus.layered); renderBus(); });

  // ===================== 4. Knotting =====================
  const knotStack = { M: S.M, morph: 1, dark: true }, knot3d = D.stack3d($("knotStack"), knotStack);
  renderers.knot = function () {
    const A = L.analyze(S.M), best = L.bestLayering(S.M), sing = L.singularCrossings(S.M).length;
    D.mount($("knotView"), S.M, { mode: "knot", analysis: A, paper: "#fffdf8", marks: A.crossings.map((x) => ({ r: x.r, c: x.c, color: "rgba(226,88,45,.35)" })) });
    knotStack.M = S.M; knotStack.analysis = A; knot3d.draw();
    const closed = A.strands.filter((s) => s.closed), dets = closed.map((s) => L.strandDeterminant(s)), lk = L.linking(A);
    const knotted = dets.some((d) => d !== 1), linked = lk.some((x) => x.lk > 0), vias = L.totalVias(A);
    const flips = S.M.reduce((t, row, r) => t + row.filter((v, c) => L.isCross(v) && S.base[r] && L.isCross(S.base[r][c]) && v !== S.base[r][c]).length, 0);
    $("knotStats").innerHTML =
      stat(vias, `vias on 2 layers as drawn${closed.length ? " = 2 × " + closed.reduce((t, s) => t + s.bridges, 0) + " bridges" : ""}`, vias ? "" : "good") +
      stat(best ? best.vias : "—", "fewest vias over all flips of this shadow") +
      stat(dets.length ? dets.join(", ") : "—", closed.length ? `knot determinant${dets.length > 1 ? "s, one per closed strand" : ""} (1 = no knot detected)` : "no closed strand", knotted ? "warn" : "") +
      stat(lk.length ? lk.map((x) => x.lk).join(", ") : "—", lk.length ? "linking number between closed strands" : "fewer than two closed strands", linked ? "warn" : "");
    let msg;
    if (sing) msg = `<b>${sing} crossing(s) are unresolved</b>, so there is no knot to speak of yet. Use tab 1 with router's choice.`;
    else if (!closed.length) msg = `<b>No closed strand.</b> Open strands run between pads or the boundary; they are tangles. Whether a tangle is "knotted" depends on what its ends are attached to, which is exactly what a T<sub>∞</sub> port contract fixes.`;
    else if (knotted || linked) msg = `<b>${knotted ? "Knotted" : "Linked"}, for certain.</b> ${knotted ? "A determinant other than 1 cannot come from an unknot. " : ""}${linked ? "A non-zero linking number means the components cannot be pulled apart. " : ""}So no redrawing of this board gets to zero vias while keeping it: it costs ${vias} here.`;
    else if (!vias) msg = `<b>Zero vias.</b> Every closed strand lies flat in one layer: unknotted and unlinked, as it must be.`;
    else msg = `<b>Nothing detected.</b> Determinant 1 and linking number 0 are what an unlink gives (they cannot prove it). Yet this picture still costs ${vias} vias: the cost belongs to the drawing.`;
    if (flips) msg += ` <span class="tag chk">${flips} crossing(s) flipped from the original</span>`;
    $("knotVerdict").innerHTML = msg;
  };
  $("knotView").addEventListener("click", (e) => { const rc = cellAt($("knotView"), e, S.M.length, 0.04); if (rc && L.isCross(S.M[rc[0]][rc[1]])) { S.M[rc[0]][rc[1]] = S.M[rc[0]][rc[1]] === 9 ? 10 : 9; setMosaic(S.M, false); } });
  $("cheapest").addEventListener("click", () => { const b = L.bestLayering(S.M); if (b) setMosaic(b.mosaic, false); });
  $("restore").addEventListener("click", () => setMosaic(S.base, false));

  // ===================== 5. Black boxes & vias =====================
  const viaSol = L.solveLayers(P.star.M, { k: 2, keep: false });
  const viaStack = { M: viaSol.mosaic, analysis: viaSol.analysis, morph: 1, dark: true, yaw: -0.4, pitch: 0.95 }, via3d = D.stack3d($("viaStack"), viaStack);
  const nest = { depth: 2, keep: true };
  renderers.box = function () {
    via3d.draw();
    const child = L.solveLayers(P.wildChild.M, { k: 2, keep: nest.keep }), rootA = L.analyze(P.wildRoot.M);
    $("nest").setAttribute("viewBox", "0.45 0.3 2.1 2.1");
    $("nest").innerHTML = D.nested(P.wildRoot.M, child.mosaic, nest.depth, { mode: "board", analysis: rootA }, { mode: "board", analysis: child.analysis });
    const st = child.analysis.strands[0], enter = st.seg[0].a, leave = st.seg[st.seg.length - 1].b, box = st.seg[st.visits.findIndex((v) => v.inf)].a;
    // The root's box is on the top layer; every deeper box is on whatever layer the child strand has at its T-infinity.
    const mismatch = (port) => (enter !== port ? 1 : 0) + (leave !== port ? 1 : 0);
    let total = 0; for (let d = 1; d <= nest.depth; d++) total += child.vias + mismatch(d === 1 ? 1 : box);
    $("nestStats").innerHTML = stat(child.vias, "vias inside each level") + stat(mismatch(box), "port-layer mismatches per level", mismatch(box) ? "warn" : "good") + stat(total, `vias in all, at depth ${nest.depth}`);
    $("nestNote").innerHTML = `<b>The child enters on the ${layerName(enter, 2)} layer and leaves on the ${layerName(leave, 2)} layer</b>, while the box it sits in is on the ${layerName(box, 2)} layer. ${mismatch(box) ? "The sides and directions match, as Def. 4.2.2 asks, but the layers do not, so each level needs " + mismatch(box) + " more via at its ports than the count inside it." : "Sides, directions and layers all match."} The total grows linearly with depth: every finite truncation of this wild knot is a buildable board, and the wild knot itself would need infinitely many vias.`;
  };
  $("depth").addEventListener("input", (e) => { nest.depth = +e.target.value; render(); });
  $("nestKeep").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; nest.keep = b.dataset.keep === "1"; [...$("nestKeep").children].forEach((x) => x.classList.toggle("on", x === b)); render(); });
  const loadFree = (key) => { ed.keep = false; [...$("keep").children].forEach((x) => x.classList.toggle("on", x.dataset.keep === "0")); loadPreset(key); show("lift"); };
  $("loadConflict").addEventListener("click", () => loadFree("conflict"));
  $("loadStar").addEventListener("click", () => loadFree("star"));

  document.querySelectorAll("select.preset").forEach((sel) => { sel.value = S.key; });
  show(location.hash.slice(1) || "lift");
})();
