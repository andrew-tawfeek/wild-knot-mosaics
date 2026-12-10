// draw.js: SVG and canvas renderers for lens.js. Shared by slides.html and web/index.html.
(function (root) {
  "use strict";
  const L = root.Lens;
  const INK = "#1d1b18", TOP = "#e2582d", BOT = "#3d8fd1", VIA = "#f0c84b", MASK = "#12382b", BAD = "#ff3b6b";
  const COLORS = { INK, TOP, BOT, VIA, MASK, BAD };
  // Copper colour of layer l out of k (0 = bottom, k - 1 = top).
  const MIDDLE = ["#58b368", "#b07cd8"];
  const layerColor = (l, k) => (l >= k - 1 ? TOP : l === 0 ? BOT : MIDDLE[(l - 1) % 2]);
  const f = (x) => +x.toFixed(4);

  // SVG path through the arc of a visit between parameters t0 and t1, offset to the tile's position.
  function piece(r, c, from, to, t0 = 0, t1 = 1) {
    const straight = from === "pad" || to === "pad" || L.OPP[from] === to, k = straight ? 1 : 10;
    let d = "";
    for (let s = 0; s <= k; s++) { const [x, y] = L.arcPoint(from, to, t0 + (t1 - t0) * s / k); d += (s ? "L" : "M") + f(c + x) + " " + f(r + y); }
    return d;
  }
  const grid = (n, color, w) => {
    let d = "";
    for (let i = 0; i <= n; i++) d += `M0 ${i}H${n}M${i} 0V${n}`;
    return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}"/>`;
  };

  // Inner SVG markup for a mosaic, in mosaic units (one tile = 1).
  //   mode: "knot" (the paper's picture) | "board" (every copper layer + vias) | "layer" (only layer o.layer)
  //   analysis: pass the analysis from Lens.solveLayers to draw that layering; default is the 2-layer lift as drawn
  //   marks: [{r, c, color}] cells to outline
  //   child(r, c): markup to draw inside a T-infinity tile instead of the black square (already in child units), with dim
  function mosaic(M, o = {}) {
    const n = M.length, mode = o.mode || "knot", sw = o.sw || 0.085, A = o.analysis || L.analyze(M);
    const board = mode !== "knot";
    let out = "";
    if (o.background !== false) out += `<rect width="${n}" height="${n}" fill="${board ? MASK : (o.paper || "#fff")}"/>`;
    if (o.grid !== false) out += grid(n, board ? "rgba(255,255,255,.13)" : "rgba(0,0,0,.28)", board ? 0.012 : 0.014);

    const boxes = [];
    M.forEach((row, r) => row.forEach((t, c) => {
      if (t === L.X) {
        const kid = o.child && o.child(r, c);
        const singular = L.sidesOf(M, r, c).length === 4;
        if (kid) boxes.push(`<g transform="translate(${c} ${r}) scale(${f(1 / kid.dim)})">${kid.markup}</g>`);
        else if (board) boxes.push(`<rect x="${c + 0.14}" y="${r + 0.14}" width=".72" height=".72" rx=".06" fill="${singular ? BAD : "#0a1f18"}" stroke="${singular ? "#fff" : "rgba(255,255,255,.5)"}" stroke-width=".02"/>` + (singular ? `<text x="${c + 0.5}" y="${r + 0.64}" font-size=".4" text-anchor="middle" fill="#fff" font-family="ui-monospace,monospace" font-weight="700">?</text>` : ""));
        else boxes.push(`<rect x="${c}" y="${r}" width="1" height="1" fill="${INK}"/>`);
      }
    }));

    const cap = `fill="none" stroke-linecap="round" stroke-linejoin="round"`;
    if (!board) {
      let under = "", over = "";
      for (const s of A.strands) for (const v of s.visits) {
        if (v.inf && !(o.child && o.child(v.r, v.c))) continue;
        if (v.inf) continue;
        if (v.cross && !v.over) under += piece(v.r, v.c, v.from, v.to, 0, 0.3) + piece(v.r, v.c, v.from, v.to, 0.7, 1);
        else over += piece(v.r, v.c, v.from, v.to);
      }
      out += `<path d="${under}${over}" ${cap} stroke="${o.stroke || INK}" stroke-width="${sw}"/>`;
      out += boxes.join("");
      M.forEach((row, r) => row.forEach((t, c) => { if (t === L.P) out += `<circle cx="${c + 0.5}" cy="${r + 0.5}" r=".17" fill="${o.stroke || INK}"/>`; }));
    } else {
      const k = A.k || 2, want = mode === "layer" ? [o.layer] : Array.from({ length: k }, (_, l) => l);
      const d = Array.from({ length: k }, () => "");
      for (const s of A.strands) s.visits.forEach((v, i) => {
        const g = s.seg[i];
        if (v.inf) { if (!(o.child && o.child(v.r, v.c))) d[g.a] += piece(v.r, v.c, v.from, v.to, 0, 0.14) + piece(v.r, v.c, v.from, v.to, 0.86, 1); return; }
        if (g.via === 0.5) { d[g.a] += piece(v.r, v.c, v.from, v.to, 0, 0.5); d[g.b] += piece(v.r, v.c, v.from, v.to, 0.5, 1); }
        else d[g.a] += piece(v.r, v.c, v.from, v.to);
      });
      want.forEach((layer, i) => {
        if (i > 0) out += `<path d="${d[layer]}" ${cap} stroke="${MASK}" stroke-width="${sw * 2.1}" stroke-linecap="butt"/>`;
        out += `<path d="${d[layer]}" ${cap} stroke="${layerColor(layer, k)}" stroke-width="${sw * 1.15}"/>`;
      });
      out += boxes.join("");
      for (const s of A.strands) for (const p of L.viaPoints(s)) {
        out += `<circle cx="${f(p.x)}" cy="${f(p.y)}" r=".15" fill="${VIA}" stroke="${p.tight ? BAD : "#7a5d0a"}" stroke-width="${p.tight ? 0.05 : 0.02}"${p.tight ? ' stroke-dasharray=".07 .05"' : ""}/><circle cx="${f(p.x)}" cy="${f(p.y)}" r=".06" fill="${MASK}"/>`;
      }
      M.forEach((row, r) => row.forEach((t, c) => { if (t === L.P) out += `<rect x="${c + 0.3}" y="${r + 0.3}" width=".4" height=".4" rx=".05" fill="#d8d3c4"/><circle cx="${c + 0.5}" cy="${r + 0.5}" r=".07" fill="${MASK}"/>`; }));
    }
    for (const m of o.marks || []) out += `<rect x="${m.c + 0.05}" y="${m.r + 0.05}" width=".9" height=".9" rx=".06" fill="none" stroke="${m.color || BAD}" stroke-width=".06"/>`;
    for (const e of A.errors) out += `<rect x="${e.c + 0.04}" y="${e.r + 0.04}" width=".92" height=".92" fill="none" stroke="${BAD}" stroke-width=".05" stroke-dasharray=".1 .07"/>`;
    return out;
  }

  function mount(svg, M, o = {}) {
    const n = M.length, pad = o.pad == null ? 0.04 : o.pad;
    svg.setAttribute("viewBox", `${-pad} ${-pad} ${n + 2 * pad} ${n + 2 * pad}`);
    svg.innerHTML = mosaic(M, o);
  }

  // One tile on its own (for the tile strip / palette).
  function tile(t, o = {}) {
    const M = t === L.X ? [[0, 6, 0], [5, L.X, 5], [0, 6, 0]] : t === L.P ? [[0, 0, 0], [5, L.P, 0], [0, 0, 0]] : [[t]];
    const big = M.length === 3;
    return `<svg viewBox="${big ? "0.97 0.97 1.06 1.06" : "-0.03 -0.03 1.06 1.06"}">${mosaic(M, { sw: 0.07, ...o })}</svg>`;
  }

  // A ray-repeating tree mosaic (Def. 4.2.9) drawn to `depth` levels: root, then `child` nested in every T-infinity.
  function nested(rootM, childM, depth, o = {}, childO = o) {
    const level = (M, d) => mosaic(M, { ...(d ? childO : o), background: d === 0 && o.background !== false, child: d < depth ? () => ({ dim: childM.length, markup: level(childM, d + 1) }) : null });
    return level(rootM, 0);
  }
  // Endless zoom into a ray-repeating tree mosaic: the camera follows the path of T-infinity tiles towards the limit point.
  function zoomer(svg, rootM, childM, o = {}) {
    const find = (M) => { for (let r = 0; r < M.length; r++) for (let c = 0; c < M.length; c++) if (M[r][c] === L.X) return [r, c]; };
    const boxes = [{ x: 0, y: 0, s: rootM.length }];
    let [r, c] = find(rootM), box = { x: c, y: r, s: 1 };
    const [cr, cc] = find(childM), k = childM.length;
    for (let i = 0; i < 12; i++) { boxes.push(box); box = { x: box.x + (cc * box.s) / k, y: box.y + (cr * box.s) / k, s: box.s / k }; }
    svg.innerHTML = nested(rootM, childM, 9, o);
    const m = o.margin == null ? 0.08 : o.margin;
    const api = { depth: 0, playing: false, speed: o.speed || 0.28 };
    api.set = (d) => {
      while (d >= 4) d -= 1; // levels 1, 2, 3, ... all carry the same mosaic, so the view repeats exactly
      api.depth = d;
      const i = Math.floor(d), t = d - i, a = boxes[i], b = boxes[i + 1], q = b.s / a.s, e = Math.pow(q, t);
      const px = (b.x - q * a.x) / (1 - q), py = (b.y - q * a.y) / (1 - q), s = a.s * e;
      svg.setAttribute("viewBox", `${px + (a.x - px) * e - m * s} ${py + (a.y - py) * e - m * s} ${s * (1 + 2 * m)} ${s * (1 + 2 * m)}`);
      if (o.onDepth) o.onDepth(d);
    };
    let last = 0;
    const tick = (now) => { if (!api.playing) return; api.set(api.depth + ((now - last) / 1000) * api.speed); last = now; requestAnimationFrame(tick); };
    api.play = () => { if (api.playing) return; api.playing = true; last = performance.now(); requestAnimationFrame(tick); };
    api.pause = () => { api.playing = false; };
    api.set(0);
    return api;
  }

  // Draggable 3-D view of a mosaic on a canvas. state.morph: 0 = the knot (cube realization, Def. 4.2.6),
  // 1 = the same strands pressed onto two copper layers, joined by vias.
  function stack3d(canvas, state) {
    const ctx = canvas.getContext("2d");
    const tubes = root.KnotTubes.surface(ctx);
    const view = { yaw: state.yaw == null ? -0.6 : state.yaw, pitch: state.pitch == null ? 1.0 : state.pitch };
    const mix = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
    const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    function draw() {
      const dpr = root.devicePixelRatio || 1, W = canvas.clientWidth, H = canvas.clientHeight;
      if (root.diagramZoom) root.diagramZoom.frame(ctx,W,H,dpr);
      else {
        const width=Math.round(W*dpr), height=Math.round(H*dpr);
        if (canvas.width!==width) canvas.width=width;
        if (canvas.height!==height) canvas.height=height;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      ctx.clearRect(0, 0, W, H);
      if (state.bg) { ctx.fillStyle = state.bg; ctx.fillRect(0, 0, W, H); } // print: canvases otherwise get a white backing
      const M = state.M, n = M.length, A = state.analysis || L.analyze(M), mo = state.morph || 0;
      const gridStep = state.gridStep || 1; // Optional coarse mosaic overlay on a refined routing grid.
      const gap = n * (0.16 + (0.2 + 0.07 * ((A.k || 2) - 2)) * mo), sc = Math.min(W, H) / (n * 1.45);
      const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw), cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
      const P = (x, y, z) => {
        const X = x - n / 2, Y = y - n / 2, Z = (z - 0.5) * gap;
        const x1 = X * cy - Y * sy, y1 = X * sy + Y * cy;
        return [W / 2 + x1 * sc, H / 2 + (y1 * cp - Z * sp) * sc, y1 * sp + Z * cp];
      };
      const items = [];
      const dark = state.dark;
      const plane = (z, fill, line) => {
        const c = [P(0, 0, z), P(n, 0, z), P(n, n, z), P(0, n, z)];
        items.push({ depth: (c[0][2] + c[2][2]) / 2 - 1e3 + z, run() {
          ctx.beginPath(); c.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
          ctx.fillStyle = fill; ctx.fill();
          ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.beginPath();
          for (let i = 0; i <= n; i += gridStep) { let a = P(i, 0, z), b = P(i, n, z); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); a = P(0, i, z); b = P(n, i, z); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
          ctx.stroke();
        } });
      };
      const a = 0.1 + 0.5 * mo, k = A.k || 2;
      for (let l = 0; l < k; l++) plane(l / (k - 1), `rgba(${state.planeRGB || "18,56,43"},${l ? a * 0.5 : a})`, dark ? "rgba(255,255,255,.17)" : "rgba(0,0,0,.17)");
      items.sort((x,y)=>x.depth-y.depth).forEach(it=>it.run());
      if (!W || !H) return;
      tubes.begin(W,H);
      const ink = rgb(dark ? "#fa7865" : "#bd3028"), via = rgb(VIA), cols = Array.from({ length: k }, (_, l) => rgb(layerColor(l, k)));
      for (const s of A.strands) {
        const pts = L.strandPath(s, 20, k);
        for (let i = 0; i + 1 < pts.length; i++) {
          const p = pts[i], q = pts[i + 1];
          const z0 = p[2] + (p[3] - p[2]) * mo, z1 = q[2] + (q[3] - q[2]) * mo;
          const isVia = p[3] !== q[3];
          if (isVia && mo < 0.02) continue;
          const u = P(p[0], p[1], z0), v = P(q[0], q[1], z1);
          const col = isVia ? mix(ink, via, mo) : mix(ink, cols[Math.round(p[3] * (k - 1))], mo);
          u[2]*=sc; v[2]*=sc;
          tubes.segment(u,v,Math.max(2, sc * gridStep * (isVia ? .087 : .069)),col);
        }
      }
      tubes.paint(ctx);
    }
    canvas.addEventListener("diagramzoom",draw);
    root.KnotTubes.orbit(canvas,()=>view,draw);
    // Ease state.morph towards a target value.
    function morphTo(target, ms = 900) {
      const from = state.morph || 0, t0 = performance.now();
      const step = (now) => { const t = Math.min(1, (now - t0) / ms), e = t * t * (3 - 2 * t); state.morph = from + (target - from) * e; if (state.onMorph) state.onMorph(state.morph); draw(); if (t < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
    draw();
    return { draw, morphTo, view };
  }

  // A board (Lens.newBoard) seen from above. o.layer: draw only that layer; o.active: dim the other layers.
  function board(B, o = {}) {
    const n = B.n, sw = o.sw || 0.1;
    let out = `<rect width="${n}" height="${n}" fill="${MASK}"/>` + grid(n, "rgba(255,255,255,.13)", 0.012);
    for (let l = 0; l < B.k; l++) {
      if (o.layer != null && o.layer !== l) continue;
      let d = "";
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        const s = L.boardSides(B, l, r, c);
        if (s.length === 2 && !B.vias.has(r + "," + c) && !B.pads.has(r + "," + c)) d += piece(r, c, s[0], s[1]);
        else for (const x of s) d += piece(r, c, x, "pad");
      }
      const dim = o.active != null && o.active !== l ? 0.6 : 1;
      if (l > 0 && o.layer == null) out += `<path d="${d}" fill="none" stroke="${MASK}" stroke-width="${sw * 2}" stroke-linecap="butt" opacity="${dim}"/>`;
      out += `<path d="${d}" fill="none" stroke="${layerColor(l, B.k)}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" opacity="${dim}"/>`;
    }
    for (const key of B.vias) { const [r, c] = key.split(",").map(Number); out += `<circle cx="${c + 0.5}" cy="${r + 0.5}" r=".17" fill="${VIA}" stroke="#7a5d0a" stroke-width=".02"/><circle cx="${c + 0.5}" cy="${r + 0.5}" r=".065" fill="${MASK}"/>`; }
    for (const key of B.pads) { const [r, c] = key.split(",").map(Number); out += `<rect x="${c + 0.28}" y="${r + 0.28}" width=".44" height=".44" rx=".05" fill="#d8d3c4"/><circle cx="${c + 0.5}" cy="${r + 0.5}" r=".07" fill="${MASK}"/>`; }
    for (const m of o.marks || []) out += `<rect x="${m.c + 0.05}" y="${m.r + 0.05}" width=".9" height=".9" rx=".06" fill="none" stroke="${m.color || BAD}" stroke-width=".05" stroke-dasharray=".1 .07"/>`;
    return out;
  }

  root.Draw = { COLORS, layerColor, mosaic, mount, tile, nested, zoomer, stack3d, piece, board };
})(typeof window !== "undefined" ? window : globalThis);
