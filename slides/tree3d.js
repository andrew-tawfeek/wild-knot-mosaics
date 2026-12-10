// Slide 7: a ray-repeating tree mosaic in 3-D. The root sits in its slab of cubes; the child mosaic is realised
// inside the black tile's cube at 1/5 the scale, its own black tile holds the next copy, and so on (Def. 4.2.7).
// The camera zooms about the limit point of the nested cubes: the wild point. Drag to turn.
// Mosaics: Fig. 18(C) of the paper (Lens.PRESETS.slipRoot / slipChild, checked in web/check.js).
window.DeckWidgets = window.DeckWidgets || {};
window.DeckWidgets.tree3d = function (slide, deck) {
  const L = window.Lens, root = L.PRESETS.slipRoot.M, child = L.PRESETS.slipChild.M;
  const mosaicStyle = { paper: "#fffdf8", stroke: "#c23a2b", pad: 0.025, sw: 0.11 };
  Draw.mount(slide.querySelector(".root-mosaic"), root, mosaicStyle);
  Draw.mount(slide.querySelector(".child-mosaic"), child, mosaicStyle);
  const example = window.slipModel(slide.querySelector(".paper-slip"), { paper: true });
  example.draw();
  const canvas = slide.querySelector(".scene3d canvas"), ctx = canvas.getContext("2d"), W = canvas.width, H = canvas.height;
  const out = slide.querySelector(".depth"), btn = slide.querySelector(".play");
  const tubes = KnotTubes.surface(ctx), view = { yaw: 0, pitch: 0 };
  const find = (M) => { for (let r = 0; r < M.length; r++) for (let c = 0; c < M.length; c++) if (M[r][c] === L.X) return [r, c]; };
  const p = child.length, [rr, rc] = find(root), [cr, cc] = find(child);

  // Open polylines of a mosaic in its own tile units, broken where the strand enters a black tile.
  function lines(M) {
    const all = [];
    for (const s of L.analyze(M).strands) {
      let cur = null;
      for (const v of s.visits) {
        if (v.inf) { cur = null; continue; }
        if (!cur) all.push(cur = []);
        for (let j = cur.length ? 1 : 0; j <= 12; j++) {
          const t = j / 12, [x, y] = L.arcPoint(v.from, v.to, t);
          cur.push([v.c + x, v.r + y, v.cross ? (v.over ? 0.3 : -0.3) * Math.sin(Math.PI * t) ** 2 : 0]);
        }
      }
    }
    return all;
  }
  const rootLines = lines(root), childLines = lines(child);
  // Level i: origin and tile size. Level 0 is the root; level i >= 1 lives in the black tile of level i - 1.
  function level(i) {
    if (i === 0) return { x: 0, y: 0, s: 1, n: root.length, lines: rootLines };
    let x = rc, y = rr, s = 1 / p;
    for (let k = 1; k < i; k++) { x += cc * s; y += cr * s; s /= p; }
    return { x, y, s, n: p, lines: childLines };
  }
  // The wild point: the limit of the nested black tiles.
  const wild = [rc + (cc / p) / (1 - 1 / p), rr + (cr / p) / (1 - 1 / p), 0];
  const centre0 = [rc + 0.5, rr + 0.5, 0]; // centre of the root's black tile (the centre of the root here)
  const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

  let depth = 0, playing = false, raf = 0, last = 0, target = null, stage = 0, laps = 0, printing = false;
  canvas.addEventListener("diagramzoom", draw);
  function draw() {
    diagramZoom.frame(ctx,W,H);
    // At depth k the mosaic of level k fills the frame: the root is root.length tiles wide, every later level one tile
    // of its parent, so the first step magnifies by root.length and each later one by p. The camera stays on the centre
    // of the root's black tile until depth 1, then closes in on the wild point by the same factor p per level.
    const zoom = depth <= 1 ? Math.pow(root.length, depth) : root.length * Math.pow(p, depth - 1), S = (H / (root.length + 0.35)) * zoom;
    const c = wild.map((w, k) => w + (centre0[k] - w) / (depth <= 1 ? 1 : Math.pow(p, depth - 1)));
    const rot = KnotTubes.camera(view.yaw, view.pitch);
    const proj = (q) => { const [u, v, w] = rot([q[0] - c[0], q[1] - c[1], q[2] - c[2]]); return [W / 2 + S * u, H / 2 + S * v, S * w]; };
    ctx.clearRect(0, 0, W, H);
    if (printing) { ctx.fillStyle = "#f5f1e8"; ctx.fillRect(0, 0, W, H); }
    tubes.begin(W, H);
    const first = Math.max(0, Math.floor(depth) - 1);
    const pixelScale = ctx.getTransform().a;
    // Draw each embedded mosaic down to the pixel limit of the current view.
    for (let i = first; ; i++) {
      const lv = level(i), size = lv.s * lv.n, px = size * S;
      if (px * pixelScale < 1) break;
      const at = (x, y, z) => proj([lv.x + lv.s * x, lv.y + lv.s * y, lv.s * z]);
      const fade = Math.min(1, px / 60);
      // The slab of cubes this mosaic lives in: its grid on both faces, and the cube edges.
      ctx.strokeStyle = `rgba(62,54,43,${0.3 * fade})`; ctx.lineWidth = Math.min(1.3, 0.5 + px / 600); ctx.beginPath();
      const h = px > 220 ? 0.5 : 0;
      for (const z of h ? [-h, h] : [0]) for (let k = 0; k <= lv.n; k++) {
        let a = at(k, 0, z), b = at(k, lv.n, z); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
        a = at(0, k, z); b = at(lv.n, k, z); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
      }
      if (h) for (let k = 0; k <= lv.n; k++) for (let j = 0; j <= lv.n; j++) { const a = at(k, j, -h), b = at(k, j, h); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
      ctx.stroke();
      const r = Math.min(15, Math.max(0.45 / pixelScale, 0.075 * lv.s * S));
      for (const line of lv.lines) {
        const pts = line.map((q) => at(q[0], q[1], q[2]));
        for (let k = 0; k + 1 < pts.length; k++) {
          const a = pts[k], b = pts[k + 1];
          if (Math.max(a[0], b[0]) < -r || Math.min(a[0], b[0]) > W + r || Math.max(a[1], b[1]) < -r || Math.min(a[1], b[1]) > H + r) continue;
          tubes.segment(a, b, r);
        }
      }
    }
    tubes.paint(ctx);
    const k = Math.floor(depth + 0.5) + laps;
    out.innerHTML = `depth ${k} of the tree   tile scale σ = ${k === 0 ? "1" : k === 1 ? "1/5" : "(1/5)<sup>" + k + "</sup>"}`;
  }
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (target != null) {
      const d = target - depth, stepSize = dt * 0.75;
      if (Math.abs(d) <= stepSize) { depth = target; target = null; } else depth += Math.sign(d) * stepSize;
      const tilt = smooth(Math.min(1, depth));
      if (!dragged) { view.pitch = 0.78 * tilt; view.yaw = 0.42 * tilt; }
    } else if (playing) {
      depth += dt * 0.3;
      if (depth >= 4) { depth -= 1; laps++; } // levels 1, 2, 3, ... carry the same mosaic, so the view repeats exactly
    }
    draw();
    if (target != null || playing) raf = requestAnimationFrame(tick);
  }
  const run = () => { cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(tick); };
  let dragged = false;
  KnotTubes.orbit(canvas, () => { dragged = true; return view; }, () => { if (target == null && !playing) draw(); });
  function setPlaying(on) { playing = on; btn.textContent = on ? "❚❚ pause" : "▶ keep zooming"; if (on) run(); }
  btn.onclick = () => { target = null; setPlaying(!playing); };
  slide.querySelector(".reset").onclick = () => reset();
  function reset() { cancelAnimationFrame(raf); setPlaying(false); target = null; depth = 0; stage = 0; laps = 0; dragged = false; view.yaw = 0; view.pitch = 0; draw(); }
  // Builds: 0 = overview, 1 = zoom into the child, 2 = zoom into its child. Endless zoom: the button only.
  function show(k) {
    stage = k; setPlaying(false);
    if (k === 3) { target = null; setPlaying(true); } else { laps = 0; target = k; run(); }
  }
  reset();
  return {
    enter() { reset(); },
    leave() { cancelAnimationFrame(raf); setPlaying(false); target = null; },
    next() { if (stage >= 2) return false; show(stage + 1); return true; },
    previous() { if (!stage) return false; show(stage - 1); return true; },
    print() { printing = true; cancelAnimationFrame(raf); playing = false; target = null; laps = 0; depth = 1.3; view.pitch = 0.78; view.yaw = 0.42; draw(); },
  };
};
