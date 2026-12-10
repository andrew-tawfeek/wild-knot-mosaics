// Figures for the second half of the deck (12/9 evening restructure):
//   shells   - nested spheres around an isolated wild point, and the mosaic each shell becomes (paper: the
//              "nested neighborhoods" figure in the proof of the representability theorem; mosaics = Fig. 18(B)).
//   untangle - one copper layer: two nets that fit, and two that must cross.
//   stack    - three mutually crossing nets as a stack of crossing-free layers (Lens.PRESETS.star, web/check.js).
// Every build is one arrow-key press. Nothing moves until a key is pressed; dragging always wins.
window.DeckWidgets = window.DeckWidgets || {};

window.wildPointShells = function (slide) {
  const L = window.Lens, D = window.Draw, P = L.PRESETS;
  const canvas = slide.querySelector(".shell-view"), ctx = canvas.getContext("2d"), W = canvas.width, H = canvas.height;
  const tubes = KnotTubes.surface(ctx), view = { yaw: -0.32, pitch: 0.3 };
  const RED = [192, 39, 31], N = 7, SC = 232, CX = W / 2, CY = H / 2 + 26, OUT = 1.14;
  const R = (n) => Math.pow(0.5, n - 1); // radius of the n-th sphere: each half the last

  // A trefoil tied in a strand ("long trefoil"), from x = +1/2 to x = -1/2 along the axis y = 0, knot above the axis.
  const unit = (() => {
    const tre = (t) => [Math.sin(t) + 2 * Math.sin(2 * t), Math.cos(t) - 2 * Math.cos(2 * t), -Math.sin(3 * t)];
    const d = 0.35, AX = -4.2, EX = 3.4, E = tre(Math.PI + d), pts = [];
    const P0 = [EX, AX, 0], P1 = [0.3, AX, 0], P2 = [E[0] - 0.6, E[1] - 0.82, E[2] * 0.5];
    const bez = (t) => P0.map((_, k) => (1 - t) ** 3 * P0[k] + 3 * (1 - t) ** 2 * t * P1[k] + 3 * (1 - t) * t * t * P2[k] + t ** 3 * E[k]);
    for (let i = 0; i < 26; i++) pts.push(bez(i / 26));
    for (let i = 0; i <= 130; i++) pts.push(tre(Math.PI + d + (2 * Math.PI - 2 * d) * i / 130));
    for (let i = 25; i >= 0; i--) { const [x, y, z] = bez(i / 26); pts.push([-x, y, -z]); }
    return pts.map(([x, y, z]) => [x / (2 * EX), (y - AX) / (2 * EX), z / (2 * EX)]);
  })();
  // The knot: an arc over the top, then down the left side through a trefoil in every shell, into the wild point
  // p = 0, and straight back out on the right. Screen y points down, so "above the axis" is negative y.
  const curve = [];
  for (let i = 0; i <= 64; i++) { const a = Math.PI * i / 64; curve.push([OUT * Math.cos(a), -OUT * Math.sin(a), 0]); }
  for (let n = 1; n <= N; n++) {
    const w = R(n) - R(n + 1), cx = -(R(n) + R(n + 1)) / 2;
    for (let i = unit.length - 1; i >= 0; i--) curve.push([cx + w * unit[i][0], -w * unit[i][1], w * unit[i][2]]);
  }
  curve.push([0, 0, 0]);
  for (let n = N; n >= 1; n--) curve.push([R(n), 0, 0]);
  curve.push([OUT, 0, 0]);
  const segs = [];
  for (let i = 0; i + 1 < curve.length; i++) {
    const a = curve[i], b = curve[i + 1], r = Math.hypot((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    const shell = r >= 1 ? 0 : Math.min(N, Math.floor(-Math.log2(r)) + 1);
    segs.push({ a, b, shell, rad: Math.max(1, 4.6 * Math.pow(0.7, shell)) });
  }

  // The mosaics: the root (outside the first sphere) and the tangle every shell carries.
  const paper = { paper: "#fffdf8", stroke: "#c23a2b" };
  const chain = slide.querySelector(".shell-chain");
  const explanation = slide.querySelector(".shell-say");
  chain.innerHTML = [["root", P.wildRoot.M, "outside"], ["one", P.wildChild.M, "shell 1"], ["more", P.wildChild.M, "shell 2"]]
    .map(([c, , cap]) => `<figure class="${c}"><svg></svg><figcaption>${cap}</figcaption></figure><span class="arrow ${c}">${c === "more" ? "→ …" : "→"}</span>`).join("");
  chain.querySelectorAll("svg").forEach((svg, i) => D.mount(svg, i ? P.wildChild.M : P.wildRoot.M, paper));
  const text = [
    "Infinitely many trefoils, each half the size of the last, closing in on one point <i>p</i>. Every neighbourhood of <i>p</i> contains infinitely many crossings.",
    "Draw smaller and smaller spheres around <i>p</i>. Each one meets the knot in just <b>two points</b>.",
    "Between two consecutive spheres the knot is <b>tame</b>: a finite tangle, so it has a finite mosaic. Everything inside the inner sphere becomes one new tile, <b>■</b>.",
    "One mosaic per shell, each plugged into the ■ of the one before. That is a <b>tree mosaic</b>: here a single infinite path, ending at <i>p</i>.",
  ];
  // Per build: opacity of the spheres, and of the highlight on the first shell.
  const targets = [[0, 0], [1, 0], [1, 1], [1, 0]];
  let stage = 0, sph = 0, hl = 0, raf = 0, last = 0, printing = false;

  canvas.addEventListener("diagramzoom", draw);
  function draw() {
    diagramZoom.frame(ctx,W,H);
    const rot = KnotTubes.camera(view.yaw, view.pitch);
    const proj = (q) => { const [u, v, w] = rot(q); return [CX + SC * u, CY + SC * v, SC * w]; };
    ctx.clearRect(0, 0, W, H);
    if (printing) { ctx.fillStyle = "#f5f1e8"; ctx.fillRect(0, 0, W, H); }
    // A sphere looks like the same circle from every direction, so the shells stay put while the knot turns.
    if (sph > 0.01) for (let n = 1; n <= 5; n++) {
      ctx.beginPath(); ctx.arc(CX, CY, R(n) * SC, 0, 2 * Math.PI); ctx.fillStyle = `rgba(61,143,209,${0.07 * sph})`; ctx.fill();
    }
    if (hl > 0.01) {
      ctx.beginPath(); ctx.arc(CX, CY, R(1) * SC, 0, 2 * Math.PI); ctx.arc(CX, CY, R(2) * SC, 0, 2 * Math.PI, true);
      ctx.fillStyle = `rgba(240,200,75,${0.38 * hl})`; ctx.fill();
    }
    tubes.begin(W, H);
    for (const s of segs) tubes.segment(proj(s.a), proj(s.b), s.rad, RED, 1 - 0.8 * hl * (s.shell !== 1));
    tubes.paint(ctx);
    if (sph > 0.01) for (let n = 1; n <= 5; n++) {
      const r = R(n);
      ctx.beginPath(); ctx.arc(CX, CY, r * SC, 0, 2 * Math.PI);
      ctx.strokeStyle = `rgba(42,111,168,${0.8 * sph})`; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i <= 72; i++) { const a = i * Math.PI / 36, q = proj([r * Math.cos(a), 0, r * Math.sin(a)]); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }
      ctx.strokeStyle = `rgba(42,111,168,${0.32 * sph})`; ctx.lineWidth = 1; ctx.stroke();
      if (n <= 4) for (const x of [-r, r]) { const q = proj([x, 0, 0]); ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(2, 4.4 - 0.7 * n), 0, 2 * Math.PI); ctx.fillStyle = `rgba(29,27,24,${sph})`; ctx.fill(); }
    }
    ctx.beginPath(); ctx.arc(CX, CY, 4.5, 0, 2 * Math.PI); ctx.fillStyle = "#1d1b18"; ctx.fill();
    ctx.font = "italic 600 24px Georgia, serif"; ctx.textAlign = "center"; ctx.fillText("p", CX, CY + 30);
  }
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000) * 2.2; last = now;
    const [a, b] = targets[stage], ease = (x, t) => (Math.abs(t - x) <= dt ? t : x + Math.sign(t - x) * dt);
    sph = ease(sph, a); hl = ease(hl, b);
    draw();
    if (sph !== a || hl !== b) raf = requestAnimationFrame(tick);
  }
  function show(k, instant, forPrint=false) {
    printing = forPrint;
    stage = k; explanation.innerHTML = text[k]; chain.dataset.stage = k;
    cancelAnimationFrame(raf);
    if (instant) { [sph, hl] = targets[k]; draw(); } else { last = performance.now(); raf = requestAnimationFrame(tick); }
  }
  KnotTubes.orbit(canvas, () => view, draw);
  return {
    show,
    stop() { cancelAnimationFrame(raf); },
    reset() { view.yaw = -0.32; view.pitch = 0.3; }
  };
};

// One copper layer. Left: two nets that fit. Right (one advance): pads in the order A, B, A, B around the edge,
// so the two nets must cross, and on one layer that is a short circuit (Lens.flatten reports it as a conflict).
window.DeckWidgets.untangle = function (slide) {
  const L = window.Lens, D = window.Draw;
  const row = (r, c0, c1) => Array.from({ length: Math.abs(c1 - c0) + 1 }, (_, i) => [r, c0 + Math.sign(c1 - c0) * i]);
  const col = (c, r0, r1) => Array.from({ length: Math.abs(r1 - r0) + 1 }, (_, i) => [r0 + Math.sign(r1 - r0) * i, c]);
  function panel(paths, pads, marks) {
    const B = L.newBoard(7, 2);
    paths.forEach((p) => L.addPath(B, 1, p));
    Object.keys(pads).forEach((k) => B.pads.add(k));
    const labels = Object.entries(pads).map(([k, name]) => { const [r, c] = k.split(",").map(Number); const side = c > 0 && c < 6; return `<text x="${side ? c + 0.14 : c + 0.5}" y="${side ? r + 0.6 : r + 0.21}" text-anchor="middle" font-size=".27" font-weight="700" font-family="Arial, Helvetica, sans-serif" fill="#ece8dd">${name}</text>`; }).join("");
    return `<svg viewBox="0 0 7 7">${D.board(B, { sw: 0.13, marks })}${labels}</svg>`;
  }
  slide.querySelector(".ok .svg").innerHTML = panel(
    [[...row(3, 0, 2), ...col(2, 2, 0)], [...col(3, 6, 4), ...row(4, 4, 6)]],
    { "3,0": "A", "0,2": "A", "6,3": "B", "4,6": "B" }, []);
  slide.querySelector(".bad .svg").innerHTML = panel(
    [row(3, 0, 6), col(3, 0, 6)],
    { "3,0": "A", "3,6": "A", "0,3": "B", "6,3": "B" }, [{ r: 3, c: 3 }]);
  const bad = slide.querySelector(".bad");
  let stage = 0;
  const show = (k) => { stage = k; bad.classList.toggle("shown", k > 0); };
  show(0);
  return {
    enter() { show(0); },
    next() { if (stage) return false; show(1); return true; },
    previous() { if (!stage) return false; show(0); return true; },
    print() { show(1); },
  };
};

// Three nets that all cross each other. Build 0: the top view, one ordinary mosaic. Build 1: three layers, one
// crossing-free mosaic each, no vias. Build 2: only two layers, so one net changes layer: a via.
window.DeckWidgets.stack = function (slide) {
  const L = window.Lens, D = window.Draw, M = L.PRESETS.star.M, q = (sel) => slide.querySelector(sel);
  const three = L.solveLayers(M, { k: 3, keep: false }), two = L.solveLayers(M, { k: 2, keep: false });
  const crossings = L.analyze(M).crossings.length;
  const stages = [
    { r: three, morph: 0, layers: "1", vias: "✕", say: `Three nets, seen from above: an ordinary mosaic with <b>${crossings}</b> crossing tiles. On one layer every crossing is a short circuit.` },
    { r: three, morph: 1, layers: "3", vias: three.vias, say: `Three layers: each one is a <b>crossing-free mosaic</b>. A crossing tile is just two layers passing. <b>${three.vias}</b> vias.` },
    { r: two, morph: 1, layers: "2", vias: two.vias, say: `Only two layers: one net has to change layer part-way. <b>${two.vias}</b> via${two.vias === 1 ? "" : "s"}. Fewer layers are paid for in vias.` },
  ];
  const canvas = q("canvas"), state = { M: three.mosaic || M, analysis: three.analysis, morph: 0, dark: true, yaw: 0, pitch: 0 };
  const view = D.stack3d(canvas, state);
  let stage = 0, dragged = false, tilting = false, timer = 0;
  canvas.addEventListener("pointerdown", () => { dragged = true; });
  // The first separation also tilts the camera (0 = straight down), unless the figure has been dragged.
  state.onMorph = (m) => { if (tilting && !dragged) { view.view.yaw = -0.5 * m; view.view.pitch = 0.95 * m; } };
  const set = (r) => { state.M = r.mosaic || M; state.analysis = r.analysis; };
  function show(k, instant) {
    const from = stage, s = stages[k];
    stage = k; clearTimeout(timer);
    { const old = q(".stack-say"), p = old.cloneNode(false); p.innerHTML = s.say; old.replaceWith(p); }
    q(".kpis").innerHTML = `<div><span class="big">${s.layers}</span><br>layer${s.layers === "1" ? "" : "s"}</div><div><span class="big via">${s.vias}</span><br>${k ? "vias" : "not routable"}</div>`;
    if (instant) { set(s.r); state.morph = s.morph; tilting = true; state.onMorph(s.morph); tilting = false; view.draw(); return; }
    if (from + k === 1) { tilting = true; set(s.r); view.morphTo(s.morph, 900); return; }
    // Between the 3-layer and 2-layer boards: close the stack, swap the layering, open it again.
    tilting = false; view.morphTo(0, 420);
    timer = setTimeout(() => { set(s.r); view.morphTo(1, 620); }, 440);
  }
  show(0, true);
  return {
    enter() { dragged = false; show(0, true); },
    leave() { clearTimeout(timer); },
    next() { if (stage >= 2) return false; show(stage + 1); return true; },
    previous() { if (!stage) return false; show(stage - 1); return true; },
    print() { state.bg = "#12382b"; dragged = false; show(1, true); },
  };
};

// Slides 9-11 (deck v5): plain step-by-step builds. An element with data-k="n" appears on build n and, with
// data-until="m", disappears again on build m. One arrow-key press per build; nothing moves on its own.
["pads", "bring"].forEach((name) => {
  window.DeckWidgets[name] = function (slide) {
    const disks = name === "pads" ? window.padDisks(slide) : null;
    if (name === "bring") {
      const style = { paper: "#fffdf8", stroke: "#c23a2b", sw: .12 };
      const {slipRoot, slipChild, fiveTwo} = Lens.PRESETS;
      slide.querySelector(".closing-tree").innerHTML = Draw.nested(slipRoot.M, slipChild.M, 2, style);
      Draw.mount(slide.querySelector(".closing-knot"), fiveTwo.M, style);
      const mosaic = Lens.zoom(Lens.PRESETS.trefoil.M, 3);
      const {analysis} = Lens.solveLayers(mosaic, {k: 3, keep: true});
      Draw.mount(slide.querySelector(".closing-layers"), mosaic, {mode: "board", analysis, sw: .23});
    }
    const els = [...slide.querySelectorAll("[data-k]")], last = Math.max(...els.map((e) => +e.dataset.k));
    let stage = 0;
    const show = (k) => { stage = k; disks?.show(k); els.forEach((e) => e.classList.toggle("off", k < +e.dataset.k || (e.dataset.until !== undefined && k >= +e.dataset.until))); };
    show(0);
    return {
      enter() { disks?.reset(); slide.classList.add("instant"); show(0); requestAnimationFrame(() => requestAnimationFrame(() => slide.classList.remove("instant"))); },
      next() { if (stage >= last) return false; show(stage + 1); return true; },
      previous() { if (!stage) return false; show(stage - 1); return true; },
      print() { disks?.reset(); show(last); },
    };
  };
});
