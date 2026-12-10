// Slide 4: mosaic Reidemeister moves as local rewrites. The same trefoil is drawn three ways; each build
// replaces the tiles in one 2 x 2 window and the strand deforms continuously inside that window only.
// Mosaics and their invariants come from web/lens.js (PRESETS.slack*, checked in web/check.js).
window.DeckWidgets = window.DeckWidgets || {};
window.DeckWidgets.moves = function (slide) {
  const L = window.Lens, P = L.PRESETS;
  const stages = [
    { M: P.slack.M, name: "A trefoil, drawn with some slack", move: "" },
    { M: P.slackR2.M, name: "Reidemeister 2: slide one strand over another", move: "R2", window: [3, 4, 2, 3] },
    { M: P.slackR1.M, name: "Reidemeister 1: add a kink", move: "R1", window: [0, 1, 3, 4] },
  ];
  const n = stages[0].M.length, S = 14, K = 90;
  const canvas = slide.querySelector("canvas"), ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  const tubes = KnotTubes.surface(ctx), view = { yaw: 0.26, pitch: 0.7 };

  // The strand as a polyline, each sample tagged with its tile.
  function trace(M) {
    const pts = [], cell = [];
    for (const v of L.analyze(M).strands[0].visits) for (let j = 0; j < S; j++) {
      const t = j / S, [x, y] = L.arcPoint(v.from, v.to, t);
      const z = v.cross ? (v.over ? 1 : -1) * 0.3 * Math.sin(Math.PI * t) ** 2 : 0;
      pts.push([v.c + x - n / 2, v.r + y - n / 2, z]); cell.push([v.r, v.c]);
    }
    return { pts, cell };
  }
  // Split a trace into runs outside and inside the windows. Outside runs are identical before and after a move;
  // inside runs share their end points, so they can be resampled to K points and interpolated.
  function runs(tr, windows) {
    const inside = ([r, c]) => windows.some(([r0, r1, c0, c1]) => r >= r0 && r <= r1 && c >= c0 && c <= c1);
    const out = [];
    tr.pts.forEach((p, i) => {
      const flag = inside(tr.cell[i]);
      if (!out.length || out[out.length - 1].inside !== flag) out.push({ inside: flag, pts: [] });
      out[out.length - 1].pts.push(p);
    });
    return out;
  }
  function resample(pts, end) {
    const poly = pts.concat([end]), m = poly.length - 1, out = [];
    for (let i = 0; i < K; i++) {
      const u = (i / K) * m, j = Math.floor(u), f = u - j;
      out.push(poly[j].map((v, k) => v + (poly[j + 1][k] - v) * f));
    }
    return out;
  }
  function aligned(M, windows) {
    const R = runs(trace(M), windows), out = [];
    R.forEach((run, i) => {
      if (!run.inside) out.push(...run.pts);
      else out.push(...resample(run.pts, R[(i + 1) % R.length].pts[0]));
    });
    return out;
  }
  const pair = (a, b, windows) => [aligned(stages[a].M, windows), aligned(stages[b].M, windows)];
  const transitions = [pair(0, 1, [stages[1].window]), pair(1, 2, [stages[2].window])];

  const crossingCounts = stages.map(({ M }) => L.analyze(M).crossings.length);
  const frame = [];
  for (let i = 0; i <= n; i++) {
    const k = i - n / 2, h = n / 2;
    for (const z of [-0.5, 0.5]) frame.push([[k, -h, z], [k, h, z]], [[-h, k, z], [h, k, z]]);
    for (let j = 0; j <= n; j++) frame.push([[k, j - h, -0.5], [k, j - h, 0.5]]);
  }
  const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

  let stage = 0, from = 0, t = 1, raf = 0, start = 0, printing = false;
  const q = (sel) => slide.querySelector(sel);
  const matrix = q(".move-matrix");
  const builds = [
    { stage: 0, move: 0 },
    { stage: 0, move: 1, name: "The window for Reidemeister 2" },
    { stage: 1, move: 1 },
    { stage: 1, move: 2, name: "The window for Reidemeister 1" },
    { stage: 2, move: 2 },
  ];
  let build = 0, activeWindow;
  function syncWindow() {
    activeWindow = stages[builds[build].move].window;
    matrix.classList.toggle("has-window", Boolean(activeWindow));
    if (!activeWindow) return;
    const [r0, r1, c0, c1] = activeWindow;
    matrix.style.setProperty("--window-area", [r0 + 1, c0 + 1, r1 + 2, c1 + 2].join(" / "));
  }
  function panel() {
    const s = stages[stage];
    q(".move-name").textContent = builds[build].name || s.name;
    matrix.innerHTML = s.M.flat().map(v => `<span>${v}</span>`).join("");
    q(".move-kpis").innerHTML = `<div><span class="big">${crossingCounts[stage]}</span><br>crossings in the diagram</div>`;
    q(".move-steps").innerHTML = stages.map((x, i) => `<span class="${i === builds[build].move ? "on" : ""}">${i ? x.move : "start"}</span>`).join("→");
  }
  canvas.addEventListener("diagramzoom", draw);
  function draw() {
    diagramZoom.frame(ctx,W,H);
    const e = smooth(t), lo = Math.min(from, stage), [A, B] = transitions[Math.min(lo, transitions.length - 1)];
    const a = from <= stage ? e : 1 - e; // position between stage lo (0) and lo + 1 (1)
    const pts = from === stage ? (stage === 0 ? transitions[0][0] : transitions[stage - 1][1]) : A.map((p, i) => p.map((v, k) => v + (B[i][k] - v) * a));
    const rot = KnotTubes.camera(view.yaw, view.pitch), sc = 66;
    const proj = (p) => { const [u, v, w] = rot(p); return [W / 2 + sc * u, H / 2 + 4 + sc * v, sc * w]; };
    ctx.clearRect(0, 0, W, H);
    if (printing) { ctx.fillStyle = "#f5f1e8"; ctx.fillRect(0, 0, W, H); }
    ctx.strokeStyle = "rgba(62,54,43,.3)"; ctx.lineWidth = 1.2; ctx.beginPath();
    for (const [p0, p1] of frame) { const u = proj(p0), v = proj(p1); ctx.moveTo(u[0], u[1]); ctx.lineTo(v[0], v[1]); }
    ctx.stroke();
    // The window being rewritten: its cubes, outlined.
    if (activeWindow) {
      const [r0, r1, c0, c1] = activeWindow, h = n / 2, x0 = c0 - h, x1 = c1 + 1 - h, y0 = r0 - h, y1 = r1 + 1 - h;
      const box = (z) => [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]].map(proj);
      const top = box(0.5), bottom = box(-0.5);
      ctx.fillStyle = "rgba(240,200,75,.2)"; ctx.beginPath(); bottom.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#a5391a"; ctx.lineWidth = 2.4; ctx.beginPath();
      for (const quad of [top, bottom]) { quad.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); }
      top.forEach((p, i) => { ctx.moveTo(p[0], p[1]); ctx.lineTo(bottom[i][0], bottom[i][1]); });
      ctx.stroke();
    }
    tubes.begin(W, H);
    tubes.curve(pts.map(proj), 5);
    tubes.paint(ctx);
  }
  function tick(now) {
    t = Math.min(1, (now - start) / 1500);
    if (t === 1) from = stage;
    draw();
    if (t < 1) raf = requestAnimationFrame(tick);
  }
  function show(k, instant) {
    cancelAnimationFrame(raf);
    build = k;
    from = instant ? builds[k].stage : stage;
    stage = builds[k].stage;
    syncWindow();
    panel();
    if (from === stage) { t = 1; draw(); } else { t = 0; draw(); start = performance.now(); raf = requestAnimationFrame(tick); }
  }
  KnotTubes.orbit(canvas, () => view, () => { if (t >= 1) draw(); });
  show(0, true);
  return {
    enter() { show(0, true); },
    leave() { cancelAnimationFrame(raf); },
    next() { if (build >= builds.length - 1) return false; show(build + 1); return true; },
    previous() { if (!build) return false; show(build - 1); return true; },
    print() { printing = true; view.yaw = 0.26; view.pitch = 0.7; show(builds.length - 1, true); },
  };
};
