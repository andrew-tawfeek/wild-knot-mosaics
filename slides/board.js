// Routing-half figures: "what is a via" (a plated hole joining copper on two layers) and the layered tile set.
// Via counts and layerings come from web/lens.js (solveLayers, zoom) and are re-derived in web/check.js.
window.DeckWidgets = window.DeckWidgets || {};

// A two-layer board in 3-D. Build 0: a trace on top copper ends above a trace on bottom copper; a second top trace
// crosses the bottom one without touching it. Build 1: a plated barrel joins the two: a via.
window.DeckWidgets.via = function (slide, deck) {
  const canvas = slide.querySelector("canvas"), ctx = canvas.getContext("2d"), W = canvas.width, H = canvas.height;
  const tubes = KnotTubes.surface(ctx), view = { yaw: -0.42, pitch: 0.86 };
  const TOP = [226, 88, 45], BOT = [61, 143, 209], VIA = [240, 200, 75], HOLE = [40, 52, 46];
  const X = 3.1, Y = 1.7, Z = 0.5, sc = 84;
  let grow = 0, stage = 0, raf = 0, spin = false, start = 0, from = 0, printing = false;
  const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const ring = (z, r) => Array.from({ length: 28 }, (_, i) => [r * Math.cos(i * Math.PI / 14), r * Math.sin(i * Math.PI / 14), z]);
  canvas.addEventListener("diagramzoom", draw);
  function draw() {
    diagramZoom.frame(ctx,W,H);
    const rot = KnotTubes.camera(view.yaw, view.pitch);
    const proj = (p) => { const [u, v, w] = rot(p); return [W / 2 + sc * u, H / 2 - 4 + sc * v, sc * w]; };
    ctx.clearRect(0, 0, W, H);
    if (printing) { ctx.fillStyle = "#f5f1e8"; ctx.fillRect(0, 0, W, H); }
    // The board: two faces of the dielectric, drawn back to front, then its vertical edges.
    const face = (z) => [[-X, -Y, z], [X, -Y, z], [X, Y, z], [-X, Y, z]].map(proj);
    const faces = [[face(-Z), 0.3], [face(Z), 0.1]].sort((a, b) => a[0][0][2] + a[0][2][2] - b[0][0][2] - b[0][2][2]);
    ctx.lineWidth = 1.2;
    for (const [f, alpha] of faces) {
      ctx.beginPath(); f.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
      ctx.fillStyle = `rgba(18,56,43,${alpha})`; ctx.fill(); ctx.strokeStyle = "rgba(18,56,43,.6)"; ctx.stroke();
    }
    ctx.beginPath(); face(-Z).forEach((p, i) => { const q = face(Z)[i]; ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }); ctx.stroke();
    tubes.begin(W, H);
    const seg = (a, b, r, col) => tubes.segment(proj(a), proj(b), r, col);
    seg([-X, 0, Z], [0, 0, Z], 9, TOP);                 // top copper, arriving from the left
    seg([0, 0, -Z], [X, 0, -Z], 9, BOT);                // bottom copper, leaving to the right
    seg([1.7, -Y, Z], [1.7, Y, Z], 8, TOP);             // another net on top copper: crosses the bottom trace, no contact
    const g = smooth(grow);
    if (g > 0) {
      seg([0, 0, -Z], [0, 0, -Z + 2 * Z * g], 13, VIA); // the plated barrel
      for (const z of g >= 1 ? [-Z, Z] : [-Z]) { const pts = ring(z, 0.3).map(proj); pts.forEach((p, i) => tubes.segment(p, pts[(i + 1) % pts.length], 4.5, VIA)); }
    } else {
      for (const z of [-Z, Z]) { const pts = ring(z, 0.16).map(proj); pts.forEach((p, i) => tubes.segment(p, pts[(i + 1) % pts.length], 3, HOLE)); }
    }
    tubes.paint(ctx);
    ctx.font = "600 17px -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif"; ctx.textAlign = "center";
    const label = (p, text, color, dy) => { const q = proj(p); ctx.fillStyle = color; ctx.fillText(text, q[0], q[1] + dy); };
    label([-X + 1.1, 0, Z], "top copper", "#a5391a", -18);
    label([X - 0.9, 0, -Z], "bottom copper", "#2a6fa8", 30);
    label([1.7, -Y + 0.5, Z], "another net", "#a5391a", -18);
    label([0, 0, Z], g >= 1 ? "via: a plated hole" : g > 0 ? "" : "no connection yet", g >= 1 ? "#7a5d0a" : "#5d574c", -26);
  }
  function tick(now) {
    if (start) { grow = from + (stage - from) * Math.min(1, (now - start) / 1100); if (Math.abs(grow - stage) < 1e-3) { grow = stage; start = 0; } }
    if (spin) view.yaw += 0.0025;
    draw();
    if (deck.isCurrent() && (spin || start)) raf = requestAnimationFrame(tick);
  }
  const run = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); };
  function show(k) { from = grow; stage = k; start = performance.now(); slide.querySelector(".via-say").innerHTML = text[k]; run(); }
  const text = [
    "Two layers of copper with insulator between them. Traces on different layers can cross freely: they never touch.",
    "Drill through both layers and plate the hole with copper. Now one net continues on the other layer. <b>That is a via.</b>",
  ];
  KnotTubes.orbit(canvas, () => { spin = false; return view; }, () => { if (!raf || (!spin && !start)) draw(); });
  return {
    enter() { stage = 0; grow = 0; start = 0; slide.querySelector(".via-say").innerHTML = text[0]; run(); },
    leave() { cancelAnimationFrame(raf); },
    next() { if (stage) return false; show(1); return true; },
    previous() { if (!stage) return false; show(0); return true; },
    print() { printing = true; cancelAnimationFrame(raf); spin = false; stage = 1; grow = 1; start = 0; view.yaw = -0.42; view.pitch = 0.86; slide.querySelector(".via-say").innerHTML = text[1]; draw(); },
  };
};

// The layered tile set on the trefoil: where the via tiles go, why the 3-zoom is needed, and what more layers buy.
window.DeckWidgets.layers = function (slide) {
  const L = window.Lens, D = window.Draw, P = L.PRESETS, q = (sel) => slide.querySelector(sel);
  const base = P.trefoil.M, zoomed = L.zoom(base, 3);
  const two = L.analyze(base); two.k = 2;
  const solve = (M, k, keep) => L.solveLayers(M, { k, keep });
  const stages = [
    { M: base, A: two, vias: L.totalVias(two), tight: L.tightVias(two), title: "2 layers, as drawn",
      say: (s) => `<b>${s.vias}</b> vias, but <b>${s.tight}</b> of them have no tile of their own (dashed): two crossings are adjacent.` },
    (() => { const r = solve(zoomed, 2, true); return { M: zoomed, A: r.analysis, vias: r.vias, tight: L.tightVias(r.analysis), title: "3-zoom, 2 layers",
      say: (s) => `Zoom by 3: the same knot on a 12-mosaic. All <b>${s.vias}</b> vias now sit on a via tile.` }; })(),
    (() => { const r = solve(zoomed, 3, true); return { M: zoomed, A: r.analysis, vias: r.vias, tight: L.tightVias(r.analysis), title: "3 layers",
      say: (s) => `A third layer: <b>${s.vias}</b> vias. A fourth does not help this knot.` }; })(),
    (() => { const r = solve(zoomed, 2, false); return { M: r.mosaic, A: r.analysis, vias: r.vias, tight: L.tightVias(r.analysis), title: "2 layers, router's choice of over / under",
      say: (s) => `If only connectivity matters, re-choose the crossings: <b>${s.vias}</b> vias. (It is no longer a trefoil.)` }; })(),
  ];
  // The new tiles, drawn by the same board renderer.
  const tile = (build) => { const B = L.newBoard(3, 2); build(B); return `<svg viewBox="1 1 1 1">${D.board(B, { sw: 0.13 })}</svg>`; };
  const mid = [[1, 0], [1, 1], [1, 2]], col = [[0, 1], [1, 1], [2, 1]];
  q(".layer-tiles").innerHTML = [
    [tile((B) => L.addPath(B, 1, mid)), "T<sub>5</sub> on top"],
    [tile((B) => L.addPath(B, 0, mid)), "T<sub>5</sub> on bottom"],
    [tile((B) => { L.addPath(B, 1, mid); L.addPath(B, 0, col); }), "T<sub>9</sub> = two layers"],
    [tile((B) => { L.addPath(B, 1, [[1, 0], [1, 1]]); L.addPath(B, 0, [[1, 1], [1, 2]]); B.vias.add("1,1"); }), "via tile"],
    [tile((B) => { L.addPath(B, 1, [[1, 0], [1, 1]]); L.addPath(B, 0, [[1, 1], [2, 1]]); B.vias.add("1,1"); }), "via tile, corner"],
  ].map(([svg, cap]) => `<div>${svg}${cap}</div>`).join("");
  // The table: fewest vias by layer count (branch and bound in Lens.solveLayers; the same numbers as web/check.js).
  const cells = (M, keep) => [2, 3, 4].map((k) => `<td class="num">${solve(M, k, keep).vias}</td>`).join("");
  q(".layer-table").innerHTML = `<tr><th>Fewest vias</th><th class="num">2 layers</th><th class="num">3</th><th class="num">4</th></tr>
    <tr><td>Trefoil, knot kept</td>${cells(base, true)}</tr><tr><td>5<sub>2</sub>, knot kept</td>${cells(P.fiveTwo.M, true)}</tr>
    <tr><td>Trefoil, router's choice</td>${cells(base, false)}</tr>`;
  const state = { M: base, analysis: two, morph: 1, dark: true, yaw: -0.5, pitch: 0.95 };
  const view = D.stack3d(q("canvas"), state);
  let stage = 0;
  function show(k) {
    stage = k; const s = stages[k];
    state.M = s.M; state.analysis = s.A;
    D.mount(q("svg.flat"), s.M, { mode: "board", analysis: s.A });
    q(".layer-title").textContent = s.title;
    const say = document.createElement("p"); say.className = "layer-say"; say.innerHTML = s.say(s);
    q(".layer-say").replaceWith(say); // a fresh node: Chromium otherwise leaves traces of a longer previous caption
    q(".layer-steps").innerHTML = stages.map((_, i) => `<span class="${i === k ? "on" : ""}"></span>`).join("");
    view.draw();
  }
  show(0);
  return {
    enter() { show(0); },
    next() { if (stage >= stages.length - 1) return false; show(stage + 1); return true; },
    previous() { if (!stage) return false; show(stage - 1); return true; },
    print() { state.bg = "#12382b"; show(1); },
  };
};

// Keep the projection and over/under constraints fixed while changing the available layers.
window.DeckWidgets.trefoilLayers = function (slide) {
  const mosaic = Lens.zoom(Lens.PRESETS.trefoil.M, 3);
  const solutions = [2, 3].map(k => Lens.solveLayers(mosaic, {k, keep: true}));
  const canvas = slide.querySelector("canvas");
  const state = {M: mosaic, analysis: solutions[0].analysis, morph: 0, dark: true, bg: Draw.COLORS.MASK, planeRGB: "61,103,84", gridStep: 3, yaw: -.33, pitch: .93};
  const view = Draw.stack3d(canvas, state);
  const stages = [
    ["Follow the strand", "Follow the loop through its three crossing tiles. You visit each twice, once over and once under. How few layer changes can preserve that order?"],
    ["Two layers force six changes", "Every overpass uses the top layer and every underpass uses the bottom. Each switch takes one via, including the switch that closes the loop."],
    ["A middle layer saves two vias", "The green trace passes under the top trace, over the bottom trace, then under the top again. Staying on the middle layer saves two changes."],
  ];
  const rows = solutions.map(({analysis, vias}) => {
    const strand = analysis.strands[0], k = analysis.k;
    const names = k === 2 ? ["Bottom", "Top"] : ["Bottom", "Middle", "Top"];
    const visits = strand.visits.flatMap((v, i) => v.cross ? [strand.seg[i].a] : []);
    const row = document.createElement("div");
    row.className = "trefoil-assignment";
    row.innerHTML = '<header><strong>' + k + ' layers</strong><span>' + vias + ' vias minimum</span></header><div class="trefoil-visits">' +
      visits.map(l => '<span style="--copper:' + Draw.layerColor(l,k) + '">' + names[l] + '</span>').join('') + '</div>';
    slide.querySelector(".trefoil-assignments").append(row);
    return row;
  });
  let stage = 0, frame = 0;
  function show(index, instant = false) {
    cancelAnimationFrame(frame);
    stage = index;
    state.analysis = solutions[index === 2 ? 1 : 0].analysis;
    const [heading, text] = stages[index];
    slide.querySelector("h3").textContent = heading;
    slide.querySelector(".trefoil-explanation").textContent = text;
    slide.querySelector(".trefoil-comparison").hidden = !index;
    slide.querySelector(".via-key").hidden = !index;
    rows.forEach((row,i) => row.hidden = i >= index);
    canvas.setAttribute("aria-label", heading + ". " + text);
    const target = index ? 1 : 0, from = state.morph;
    if (instant || target === from || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      state.morph = target;
      view.draw();
      return;
    }
    const start = performance.now();
    function draw(now) {
      const t = Math.min(1, (now - start) / 650);
      state.morph = from + (target - from) * t * t * (3 - 2*t);
      view.draw();
      if (t < 1) frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
  }
  return {
    enter() { show(0, true); },
    leave() { cancelAnimationFrame(frame); },
    next() { if (stage === 2) return false; show(stage + 1); return true; },
    previous() { if (!stage) return false; show(stage - 1); return true; },
    print() { show(2, true); },
  };
};
