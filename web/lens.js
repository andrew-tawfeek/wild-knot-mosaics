// lens.js: knot mosaics read as circuit boards. Pure logic, no DOM (also runs under Node: `node web/check.js`).
//
// Tile numbering follows Fig. 6 of "Taming Wild Knots with Mosaics" (Deng, Henrich, Kawano, Tawfeek):
//   T0 blank | T1 W-S | T2 S-E | T3 N-E | T4 N-W | T5 W-E | T6 N-S
//   T7 W-S + N-E | T8 N-W + S-E | T9 crossing, horizontal over | T10 crossing, vertical over
// Two extra codes:  "X" = T-infinity (the black tile of Def. 3.2.1),  "P" = pad (a strand endpoint; not in the paper).
(function (root) {
  "use strict";

  const X = "X", P = "P";
  const SIDES = ["N", "E", "S", "W"];
  const OPP = { N: "S", S: "N", E: "W", W: "E" };
  const DELTA = { N: [-1, 0], S: [1, 0], E: [0, 1], W: [0, -1] };
  // For T9 and T10 the first arc is the over strand.
  const ARCS = {
    0: [], 1: [["W", "S"]], 2: [["S", "E"]], 3: [["N", "E"]], 4: [["N", "W"]], 5: [["W", "E"]], 6: [["N", "S"]],
    7: [["W", "S"], ["N", "E"]], 8: [["N", "W"], ["S", "E"]], 9: [["W", "E"], ["N", "S"]], 10: [["N", "S"], ["W", "E"]],
  };
  const isCross = (t) => t === 9 || t === 10;

  const tileAt = (M, r, c) => (r >= 0 && r < M.length && c >= 0 && c < M[r].length ? M[r][c] : null);
  const staticSides = (t) => (ARCS[t] ? ARCS[t].flat() : []);

  // Sides of tile (r, c) that carry a connection point. T-infinity and pads take theirs from the neighbours.
  function sidesOf(M, r, c) {
    const t = M[r][c];
    if (t !== X && t !== P) return staticSides(t);
    return SIDES.filter((s) => {
      const nb = tileAt(M, r + DELTA[s][0], c + DELTA[s][1]);
      return nb !== null && nb !== X && nb !== P && staticSides(nb).includes(OPP[s]);
    });
  }

  // Arcs of tile (r, c) as [sideA, sideB]; a pad contributes [side, "pad"] stubs.
  function arcsAt(M, r, c) {
    const t = M[r][c];
    if (t === P) return sidesOf(M, r, c).map((s) => [s, "pad"]);
    if (t !== X) return ARCS[t];
    const s = sidesOf(M, r, c), out = [];
    if (s.includes("W") && s.includes("E")) out.push(["W", "E"]);
    if (s.includes("N") && s.includes("S")) out.push(["N", "S"]);
    return out;
  }

  // Follow every strand through the mosaic.
  // Returns { strands, errors, crossings, boundary, kind }, where a strand is
  //   { closed, visits: [{r, c, k, from, to, cross, over, inf, pad}], ends: ["boundary"|"pad"|"dangling"|"closed", ...] }.
  function analyze(M) {
    const n = M.length;
    const arcs = M.map((row, r) => row.map((_, c) => arcsAt(M, r, c)));
    const seen = M.map((row, r) => row.map((_, c) => arcs[r][c].map(() => false)));
    const errors = [];

    for (let r = 0; r < n; r++) for (let c = 0; c < M[r].length; c++) {
      const t = M[r][c];
      if (t === X) {
        const s = sidesOf(M, r, c);
        const ok = s.length === 4 || (s.length === 2 && OPP[s[0]] === s[1]);
        if (!ok) errors.push({ r, c, msg: "T∞ needs 2 transverse or 4 connection points (Def. 3.2.1)" });
        if (r === 0 || c === 0 || r === n - 1 || c === M[r].length - 1) errors.push({ r, c, msg: "T∞ on the boundary" });
        for (const d of ["E", "S"]) if (tileAt(M, r + DELTA[d][0], c + DELTA[d][1]) === X) errors.push({ r, c, msg: "adjacent T∞ tiles" });
      }
      if (t === X || t === P) continue;
      for (const s of staticSides(t)) {
        const nr = r + DELTA[s][0], nc = c + DELTA[s][1], nb = tileAt(M, nr, nc);
        if (nb === null) continue; // a boundary connection point: fine for a tangle mosaic
        if (!sidesOf(M, nr, nc).includes(OPP[s])) errors.push({ r, c, side: s, msg: "dangling connection point" });
      }
    }

    const visit = (r, c, k, from) => {
      const a = arcs[r][c][k], t = M[r][c];
      const to = a[0] === from ? a[1] : a[0];
      return { r, c, k, from, to, tile: t, cross: isCross(t), over: isCross(t) && k === 0, inf: t === X, pad: t === P };
    };
    // One step out of visit v through v.to. Returns {end} or {next}.
    const step = (v) => {
      if (v.to === "pad") return { end: "pad" };
      const nr = v.r + DELTA[v.to][0], nc = v.c + DELTA[v.to][1];
      if (tileAt(M, nr, nc) === null) return { end: "boundary" };
      const enter = OPP[v.to];
      const k = arcs[nr][nc].findIndex((a) => a[0] === enter || a[1] === enter);
      if (k < 0) return { end: "dangling" };
      return { next: visit(nr, nc, k, enter) };
    };
    const walk = (start) => {
      const out = [start];
      seen[start.r][start.c][start.k] = true;
      for (let v = start; ;) {
        const s = step(v);
        if (s.end) return { visits: out, end: s.end };
        v = s.next;
        if (seen[v.r][v.c][v.k]) return { visits: out, end: v.r === start.r && v.c === start.c && v.k === start.k ? "closed" : "dangling" };
        seen[v.r][v.c][v.k] = true;
        out.push(v);
      }
    };

    const strands = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < M[r].length; c++) for (let k = 0; k < arcs[r][c].length; k++) {
      if (seen[r][c][k]) continue;
      const a = arcs[r][c][k];
      const fwd = walk(visit(r, c, k, a[0]));
      if (fwd.end === "closed") { strands.push({ closed: true, visits: fwd.visits, ends: ["closed", "closed"] }); continue; }
      // Open strand: also walk backwards out of the first arc, then stitch the two halves together.
      const back = a[0] === "pad" ? { visits: [], end: "pad" } : (() => {
        const first = fwd.visits[0];
        const s = step({ r: first.r, c: first.c, to: first.from });
        if (s.end) return { visits: [], end: s.end };
        if (seen[s.next.r][s.next.c][s.next.k]) return { visits: [], end: "dangling" };
        return walk(s.next);
      })();
      const flipped = back.visits.reverse().map((v) => ({ ...v, from: v.to, to: v.from }));
      strands.push({ closed: false, visits: flipped.concat(fwd.visits), ends: [back.end, fwd.end] });
    }

    const crossings = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < M[r].length; c++) if (isCross(M[r][c])) crossings.push({ r, c });
    const boundary = strands.reduce((s, st) => s + st.ends.filter((e) => e === "boundary").length, 0);
    const pads = strands.reduce((s, st) => s + st.ends.filter((e) => e === "pad").length, 0);
    const kind = errors.length ? "not suitably connected" : (boundary || pads) ? "tangle mosaic" : "knot mosaic";
    strands.forEach((s, i) => { s.id = i; Object.assign(s, weave(s)); });
    return { n, strands, errors, crossings, boundary, pads, kind };
  }

  // Place a strand on layers. `lay[q]` is the layer of its q-th crossing visit (0 = bottom). Between two crossing
  // visits on different layers the strand needs a via; a via jumps any number of layers (through-hole).
  //   seg  : per visit {a, b, via}: layer on entry, layer on exit, and where in the tile the via sits
  //   vias : [{i, t, tight}]. A via wants a tile of its own: a one-arc tile (T1..T6) strictly between the two
  //          crossings. If there is none it is "tight": squeezed onto a tile edge (t = 1), which a real via tile
  //          cannot do. The p-zoom of Def. 4.1.1 always makes room (see zoom()).
  function lift(strand, lay, base = 0) {
    const V = strand.visits, n = V.length, idx = [];
    V.forEach((v, i) => { if (v.cross) idx.push(i); });
    const first0 = lay.length ? lay[0] : base;
    const seg = V.map(() => ({ a: first0, b: first0, via: null }));
    const vias = [];
    const free = (v) => typeof v.tile === "number" && v.tile >= 1 && v.tile <= 6;
    idx.forEach((i, q) => { seg[i] = { a: lay[q], b: lay[q], via: null }; });
    const run = (i, j, a, b) => { // from crossing visit i forward to crossing visit j (may wrap): layer a, then b
      const len = (((j - i) % n) + n) % n || n;
      let pick = -1;
      if (a !== b) {
        const cand = [];
        for (let s = 1; s < len; s++) if (free(V[(i + s) % n])) cand.push(s);
        if (cand.length) pick = cand[cand.length >> 1];
      }
      for (let s = 1; s < len; s++) {
        const k = (i + s) % n;
        seg[k] = pick < 0 || s < pick ? { a, b: a, via: null } : s === pick ? { a, b, via: 0.5 } : { a: b, b, via: null };
      }
      if (a === b) return;
      if (pick >= 0) { vias.push({ i: (i + pick) % n, t: 0.5, tight: false }); return; }
      const k = (i + len - 1) % n;
      seg[k] = { a: seg[k].a, b, via: 1 };
      vias.push({ i: k, t: 1, tight: true });
    };
    for (let q = 0; q + 1 < idx.length; q++) run(idx[q], idx[q + 1], lay[q], lay[q + 1]);
    if (idx.length) {
      const first = idx[0], last = idx[idx.length - 1], end = lay[lay.length - 1];
      if (strand.closed) run(last, first, end, lay[0]);
      else {
        for (let i = 0; i < first; i++) seg[i] = { a: lay[0], b: lay[0], via: null };
        for (let i = last + 1; i < n; i++) seg[i] = { a: end, b: end, via: null };
      }
    }
    return { seg, vias };
  }
  // Over/under pattern of one strand and its 2-layer lift (over = layer 1, under = layer 0).
  //   seq      : over/under at each crossing visit;  switches: over/under changes along the strand
  //   bridges  : maximal over-arcs of a closed strand (= switches / 2)
  function weave(strand) {
    const seq = strand.visits.filter((v) => v.cross).map((v) => v.over);
    let switches = 0;
    for (let q = 0; q + 1 < seq.length; q++) if (seq[q] !== seq[q + 1]) switches++;
    if (strand.closed && seq.length > 1 && seq[0] !== seq[seq.length - 1]) switches++;
    const alternating = seq.length > 1 && switches === (strand.closed ? seq.length : seq.length - 1);
    return { seq, switches, alternating, bridges: strand.closed ? switches / 2 : null, ...lift(strand, seq.map(Number), 1) };
  }

  const totalVias = (A) => A.strands.reduce((s, st) => s + st.switches, 0);
  const tightVias = (A) => A.strands.reduce((s, st) => s + st.vias.filter((v) => v.tight).length, 0);

  // The p-zoom of Def. 4.1.1 (p odd): every tile becomes a p x p block with the tile at its centre and straight
  // T5/T6 runs out to the sides that carry connection points. Same diagram, p times the resolution.
  function zoom(M, p = 3) {
    const q = (p - 1) / 2, n = M.length;
    const out = Array.from({ length: n * p }, () => new Array(n * p).fill(0));
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const D = sidesOf(M, r, c);
      out[r * p + q][c * p + q] = M[r][c];
      for (let s = 0; s < q; s++) {
        if (D.includes("W")) out[r * p + q][c * p + s] = 5;
        if (D.includes("E")) out[r * p + q][c * p + q + 1 + s] = 5;
        if (D.includes("N")) out[r * p + s][c * p + q] = 6;
        if (D.includes("S")) out[r * p + q + 1 + s][c * p + q] = 6;
      }
    }
    return out;
  }
  // A degree-4 T-infinity is a singular crossing (Def. 4.2.6): two strands that want the same spot and have not yet
  // been told who goes over. On a board that is an unresolved same-layer conflict.
  const singularCrossings = (M) => { const out = []; M.forEach((row, r) => row.forEach((t, c) => { if (t === X && sidesOf(M, r, c).length === 4) out.push({ r, c }); })); return out; };

  // Fewest vias for this mosaic on k layers. Every crossing visit gets a layer; at a crossing the two strands
  // must be on different layers. keep = true: the over strand must be the higher one (the knot is preserved).
  // keep = false: any two different layers will do (a router's freedom), and the crossings are re-drawn to match.
  // Degree-4 T-infinity tiles (unresolved crossings) are resolved along the way when keep = false.
  // Returns { vias, steps, exact, k, keep, mosaic, analysis } or null if impossible (e.g. k = 1 with a crossing).
  // analysis.strands carry the lift (seg, vias) for the layers found. Branch and bound; `exact` is false if cut off.
  function solveLayers(M, o = {}) {
    const k = o.k || 2, keep = o.keep !== false, cap = o.cap || 1500000;
    const sing = singularCrossings(M);
    let M0 = M;
    if (sing.length && !keep) { M0 = M.map((row) => row.slice()); sing.forEach((x) => { M0[x.r][x.c] = 9; }); }
    const A = analyze(M0), id = new Map(A.crossings.map((x, i) => [x.r + "," + x.c, i]));
    // Items in strand order: each crossing visit, with its strand, crossing, and whether it is the over strand as drawn.
    const items = [], firstOf = [];
    A.strands.forEach((st, s) => { let q = 0; const start = items.length; st.visits.forEach((v) => { if (v.cross) items.push({ s, q: q++, c: id.get(v.r + "," + v.c), over: v.over, start }); }); firstOf.push([start, items.length, st.closed]); });
    const partner = new Map(); // crossing -> indices of its two items
    items.forEach((it, i) => { if (!partner.has(it.c)) partner.set(it.c, []); partner.get(it.c).push(i); });
    const lay = new Array(items.length).fill(-1);
    let best = null, nodes = 0, exact = true;
    const go = (i, vias, steps) => {
      if (best && (vias > best.vias || (vias === best.vias && steps >= best.steps))) return;
      if (i === items.length) { best = { vias, steps, lay: lay.slice() }; return; }
      if (++nodes > cap) { exact = false; return; }
      const it = items[i], prev = it.q > 0 ? lay[i - 1] : -1, [start, end, closed] = firstOf[it.s];
      const other = partner.get(it.c).find((j) => j !== i), ol = other < i ? lay[other] : -1;
      const order = []; if (prev >= 0) order.push(prev);
      for (let l = k - 1; l >= 0; l--) if (l !== prev) order.push(l);
      for (const l of order) {
        if (ol >= 0 && (keep ? (it.over ? l <= ol : l >= ol) : l === ol)) continue;
        let dv = 0, ds = 0;
        if (prev >= 0 && l !== prev) { dv++; ds += Math.abs(l - prev); }
        if (closed && i === end - 1 && end - start > 1 && l !== lay[start]) { dv++; ds += Math.abs(l - lay[start]); }
        lay[i] = l; go(i + 1, vias + dv, steps + ds); lay[i] = -1;
      }
    };
    go(0, 0, 0);
    if (!best) return null;
    const mosaic = M0.map((row) => row.slice());
    if (!keep) for (const [c, [i, j]] of partner) { // the higher strand is now the over strand
      const x = A.crossings[c], hi = best.lay[i] > best.lay[j] ? i : j, st = A.strands[items[hi].s];
      const v = st.visits.filter((u) => u.cross)[items[hi].q];
      mosaic[x.r][x.c] = v.from === "W" || v.from === "E" ? 9 : 10;
    }
    const B = keep ? A : analyze(mosaic);
    B.strands.forEach((st, s) => { const [start, end] = firstOf[s]; Object.assign(st, lift(st, best.lay.slice(start, end), k - 1)); });
    B.k = k;
    const changed = mosaic.reduce((t, row, r) => t + row.filter((v, c) => isCross(v) && v !== M[r][c]).length, 0);
    return { vias: best.vias, steps: best.steps, exact, k, keep, mosaic, changed, resolved: keep ? 0 : sing.length, analysis: B };
  }
  // 2 layers, router's choice: the fewest vias over every over/under choice for this shadow.
  const bestLayering = (M) => solveLayers(M, { k: 2, keep: false });

  // ---- Geometry of a tile, in tile units: x right, y down, origin at the tile's top-left corner. ----
  const MID = { N: [0.5, 0], E: [1, 0.5], S: [0.5, 1], W: [0, 0.5], pad: [0.5, 0.5] };
  const CORNER = { NE: [1, 0], EN: [1, 0], NW: [0, 0], WN: [0, 0], SE: [1, 1], ES: [1, 1], SW: [0, 1], WS: [0, 1] };
  // Point at parameter t in [0, 1] along the arc from side a to side b.
  function arcPoint(a, b, t) {
    const p = MID[a], q = MID[b];
    if (a === "pad" || b === "pad" || OPP[a] === b) return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    const o = CORNER[a + b];
    const a0 = Math.atan2(p[1] - o[1], p[0] - o[0]);
    let d = Math.atan2(q[1] - o[1], q[0] - o[0]) - a0;
    if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
    return [o[0] + 0.5 * Math.cos(a0 + d * t), o[1] + 0.5 * Math.sin(a0 + d * t)];
  }

  // A strand as a 3-D polyline [x, y, zKnot, zBoard] in mosaic units.
  //   zKnot  : the cube realization of Def. 4.2.6 (arcs at height 1/2, bumped up or down at a crossing)
  //   zBoard : the k-layer lift, scaled to [0, 1] (1 = top copper), with a vertical jump at each via
  function strandPath(strand, samples = 10, k = 2) {
    const pts = [], h = (l) => (k > 1 ? l / (k - 1) : 0);
    strand.visits.forEach((v, i) => {
      const g = strand.seg[i];
      for (let s = i === 0 ? 0 : 1; s <= samples; s++) {
        const t = s / samples, [x, y] = arcPoint(v.from, v.to, t);
        const bump = v.cross ? (v.over ? 0.3 : -0.3) * Math.sin(Math.PI * t) ** 2 : 0;
        const z = 0.5 + bump;
        if (g.via === 0.5 && s * 2 === samples) { pts.push([v.c + x, v.r + y, z, h(g.a)], [v.c + x, v.r + y, z, h(g.b)]); continue; }
        pts.push([v.c + x, v.r + y, z, h(g.via === 0.5 && t > 0.5 ? g.b : g.a)]);
        if (g.via === 1 && s === samples) pts.push([v.c + x, v.r + y, z, h(g.b)]);
      }
    });
    return pts;
  }
  // Where the vias of a strand sit, in mosaic units: [{x, y, tight, r, c}].
  function viaPoints(strand) {
    return strand.vias.map((w) => { const v = strand.visits[w.i], [x, y] = arcPoint(v.from, v.to, w.t); return { x: v.c + x, y: v.r + y, tight: w.tight, r: v.r, c: v.c }; });
  }

  // ---- Buses as permutations. Net i enters at slot i on the left and leaves at slot sigma[i] on the right. ----
  // Two nets must cross on one layer exactly when they are inverted (their endpoints interleave on the channel boundary).
  function inversions(sig) {
    let k = 0;
    for (let i = 0; i < sig.length; i++) for (let j = i + 1; j < sig.length; j++) if (sig[i] > sig[j]) k++;
    return k;
  }
  // Longest decreasing subsequence: the largest set of nets that pairwise must cross.
  function longestDecreasing(sig) {
    const best = sig.map(() => 1);
    for (let i = 0; i < sig.length; i++) for (let j = 0; j < i; j++) if (sig[j] > sig[i]) best[i] = Math.max(best[i], best[j] + 1);
    return Math.max(0, ...best);
  }
  // First-fit: give each net the first layer whose nets it does not cross. Uses exactly longestDecreasing(sig) layers.
  function layerAssignment(sig) {
    const tops = [], layer = [];
    sig.forEach((v, i) => {
      let L = tops.findIndex((t) => t < v);
      if (L < 0) { L = tops.length; tops.push(v); } else tops[L] = v;
      layer[i] = L;
    });
    return layer;
  }
  // A shortest sequence of adjacent swaps (bubble sort) realising sigma: its length is inversions(sig).
  function swapWord(sig) {
    const a = sig.slice(), word = [];
    for (let pass = 0; pass < a.length; pass++) for (let i = 0; i + 1 < a.length; i++) if (a[i] > a[i + 1]) { [a[i], a[i + 1]] = [a[i + 1], a[i]]; word.push(i + 1); }
    return word;
  }

  // ---- Stick knots: a closed polygon in space, looked at from a direction (the "board plane" is what you see). ----
  // Rotate by yaw (about z) then pitch (about x); the viewer looks down the new z axis.
  function rotate(P, yaw, pitch) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    return P.map(([x, y, z]) => { const x1 = x * cy - y * sy, y1 = x * sy + y * cy; return [x1, y1 * cp - z * sp, y1 * sp + z * cp]; });
  }
  // Crossings of the projection to the xy-plane: [{over: [edge, t], under: [edge, t], x, y}].
  function stickCrossings(P) {
    const n = P.length, out = [];
    for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue; // adjacent edges share a vertex
      const a = P[i], b = P[(i + 1) % n], c = P[j], d = P[(j + 1) % n];
      const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], den = rx * sy - ry * sx;
      if (Math.abs(den) < 1e-12) continue;
      const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den;
      if (t <= 0 || t >= 1 || u <= 0 || u >= 1) continue;
      const z1 = a[2] + (b[2] - a[2]) * t, z2 = c[2] + (d[2] - c[2]) * u;
      const e1 = [i, t], e2 = [j, u];
      out.push({ over: z1 > z2 ? e1 : e2, under: z1 > z2 ? e2 : e1, x: a[0] + rx * t, y: a[1] + ry * t });
    }
    return out;
  }
  // Knot determinant |Alexander polynomial at -1| from the Fox colouring matrix of the projection.
  // It is an invariant: the same from every direction. 1 for the unknot, 3 for the trefoil, 5 for the figure-eight.
  // (det != 1 proves the polygon is knotted; det = 1 does not prove it is not.)
  function determinant(P) {
    const X = stickCrossings(P), c = X.length;
    if (c < 2) return 1;
    const pos = (e) => e[0] + e[1];
    const cuts = X.map((x) => pos(x.under)).sort((a, b) => a - b);
    const arcOf = (p) => { let k = 0; while (k < c && cuts[k] < p) k++; return k % c; }; // arcs run between undercrossings
    const A = Array.from({ length: c }, () => new Array(c).fill(0));
    X.forEach((x, row) => { const k = cuts.indexOf(pos(x.under)); A[row][arcOf(pos(x.over))] += 2; A[row][k] -= 1; A[row][(k + 1) % c] -= 1; });
    const m = c - 1; let det = 1;
    for (let i = 0; i < m; i++) {
      let p = i; for (let r = i + 1; r < m; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
      if (Math.abs(A[p][i]) < 1e-9) return 0;
      if (p !== i) { [A[p], A[i]] = [A[i], A[p]]; det = -det; }
      det *= A[i][i];
      for (let r = i + 1; r < m; r++) { const q = A[r][i] / A[i][i]; for (let k = i; k < m; k++) A[r][k] -= q * A[i][k]; }
    }
    return Math.round(Math.abs(det));
  }
  // ---- What kind of knot or link does a mosaic hold? ----
  // Knot determinant of one closed strand (other strands ignored): 1 for the unknot, 3 trefoil, 5 figure-eight, 7 for 5_2.
  // det != 1 proves the strand is knotted; det = 1 does not prove it is not.
  function strandDeterminant(strand) {
    if (!strand.closed) return null;
    const P = strandPath(strand, 7).map((p) => [p[0], p[1], p[2]]); // 7 samples: no vertex lands on a tile centre
    const Q = P.filter((p, i) => i === 0 || Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) > 1e-9);
    Q.pop();
    return determinant(Q);
  }
  // Linking numbers between closed strands: half the signed crossings between them. Returns [{i, j, lk}] (lk >= 0).
  function linking(A) {
    const at = new Map();
    A.strands.forEach((st, s) => st.visits.forEach((v) => { if (v.cross) { const key = v.r + "," + v.c; if (!at.has(key)) at.set(key, []); at.get(key).push({ s, v }); } }));
    const dir = (v) => [MID[v.to][0] - MID[v.from][0], MID[v.to][1] - MID[v.from][1]], sum = new Map();
    for (const pair of at.values()) {
      if (pair.length !== 2 || pair[0].s === pair[1].s) continue;
      const o = pair[0].v.over ? pair[0] : pair[1], u = pair[0].v.over ? pair[1] : pair[0], a = dir(o.v), b = dir(u.v);
      const sign = Math.sign(a[0] * b[1] - a[1] * b[0]);
      const key = Math.min(o.s, u.s) + "," + Math.max(o.s, u.s);
      sum.set(key, (sum.get(key) || 0) + sign);
    }
    return [...sum].filter(([key]) => key.split(",").every((s) => A.strands[+s].closed)).map(([key, v]) => { const [i, j] = key.split(",").map(Number); return { i, j, lk: Math.abs(v) / 2 }; });
  }

  // ---- A board: k layers of copper on one grid, with vias and pads. The starting point when you begin from a PCB. ----
  // links[l] is a set of "r,c,E" / "r,c,S" keys: on layer l, cell (r, c) is joined to its east / south neighbour.
  const newBoard = (n, k = 2) => ({ n, k, links: Array.from({ length: k }, () => new Set()), vias: new Set(), pads: new Set() });
  const linkKey = (r, c, side) => (side === "E" ? `${r},${c},E` : side === "S" ? `${r},${c},S` : side === "W" ? `${r},${c - 1},E` : `${r - 1},${c},S`);
  // Sides of cell (r, c) carrying copper on layer l. A trace that stops in an edge cell is taken to run off the
  // board through the opposite side (a boundary connection point), unless a pad or via ends it there.
  function boardSides(B, l, r, c) {
    const s = SIDES.filter((x) => B.links[l].has(linkKey(r, c, x)));
    if (s.length !== 1 || B.pads.has(r + "," + c) || B.vias.has(r + "," + c)) return s;
    const o = OPP[s[0]], out = (o === "N" && r === 0) || (o === "S" && r === B.n - 1) || (o === "W" && c === 0) || (o === "E" && c === B.n - 1);
    return out ? [s[0], o] : s;
  }
  // Lay a path of cells [[r, c], ...] on layer l (consecutive cells must be neighbours).
  function addPath(B, l, cells) {
    for (let i = 0; i + 1 < cells.length; i++) {
      const [r, c] = cells[i], [r2, c2] = cells[i + 1];
      const side = r2 === r ? (c2 === c + 1 ? "E" : c2 === c - 1 ? "W" : null) : c2 === c ? (r2 === r + 1 ? "S" : r2 === r - 1 ? "N" : null) : null;
      if (side) B.links[l].add(linkKey(r, c, side));
    }
    return B;
  }
  // The board a lift produces: copper on the layer of each visit, a via where the strand changes layer.
  // Tight vias have no tile, so they cannot be placed: the board is then left with loose ends there.
  function boardFromLift(A, k = A.k || 2) {
    const B = newBoard(A.n, k);
    A.strands.forEach((st) => st.visits.forEach((v, i) => {
      const g = st.seg[i];
      if (v.pad) { B.pads.add(v.r + "," + v.c); const side = v.from === "pad" ? v.to : v.from; B.links[g.a].add(linkKey(v.r, v.c, side)); return; }
      if (v.from !== "pad") B.links[g.a].add(linkKey(v.r, v.c, v.from));
      if (v.to !== "pad") B.links[g.via === 0.5 ? g.b : g.a].add(linkKey(v.r, v.c, v.to));
      if (g.via === 0.5) B.vias.add(v.r + "," + v.c);
    }));
    return B;
  }
  // Read a board as a mosaic: look straight down and name each cell's tile.
  // Returns { M, notes: [{r, c, kind, msg}], viaCells, stacked }. Cells that are not one of the eleven tiles are reported:
  //   "stacked"  two layers leave through the same side (traces on top of each other): needs a bus tile
  //   "conflict" two traces cross on one layer: a singular crossing, written as T-infinity
  //   "branch"   three copper ends meet: nets branch, strands do not
  //   "loose"    copper ends with no pad or via
  const PAIR = { "S,W": 1, "E,S": 2, "E,N": 3, "N,W": 4, "E,W": 5, "N,S": 6 };
  const pairTile = (a, b) => PAIR[[a, b].sort().join(",")];
  function flatten(B) {
    const M = Array.from({ length: B.n }, () => new Array(B.n).fill(0)), notes = [], viaCells = [];
    const note = (r, c, kind, msg) => notes.push({ r, c, kind, msg });
    for (let r = 0; r < B.n; r++) for (let c = 0; c < B.n; c++) {
      const key = r + "," + c, per = B.links.map((_, l) => boardSides(B, l, r, c)), all = per.flat(), used = per.map((s, l) => (s.length ? l : -1)).filter((l) => l >= 0);
      if (B.pads.has(key)) { M[r][c] = P; continue; }
      if (!all.length) { if (B.vias.has(key)) note(r, c, "loose", "a via with no copper"); continue; }
      if (new Set(all).size < all.length) { M[r][c] = X; note(r, c, "stacked", "two layers leave through the same side: not one of the eleven tiles"); continue; }
      if (B.vias.has(key)) {
        if (all.length === 2) { M[r][c] = pairTile(all[0], all[1]); viaCells.push({ r, c, layers: used }); }
        else { M[r][c] = P; note(r, c, "branch", `a via joining ${all.length} copper ends: a branch point`); }
        continue;
      }
      const bad = per.findIndex((s) => s.length === 1 || s.length === 3);
      if (bad >= 0) { M[r][c] = P; note(r, c, per[bad].length === 1 ? "loose" : "branch", per[bad].length === 1 ? "copper ends here with no pad or via" : "three copper ends meet on one layer"); continue; }
      if (per.some((s) => s.length === 4)) { M[r][c] = X; note(r, c, "conflict", "two traces cross on the same layer: a singular crossing"); continue; }
      if (used.length === 1) { M[r][c] = pairTile(per[used[0]][0], per[used[0]][1]); continue; }
      const [lo, hi] = used, straight = (s) => OPP[s[0]] === s[1];
      if (straight(per[lo]) && straight(per[hi])) M[r][c] = per[hi].includes("E") ? 9 : 10;
      else M[r][c] = all.length === 4 && pairTile(per[lo][0], per[lo][1]) % 2 === 1 ? 7 : 8;
    }
    return { M, notes, viaCells, stacked: notes.filter((x) => x.kind === "stacked").length };
  }

  // ---- Mosaics used by the slides and the explorer. ----
  const PRESETS = {
    // Checked in web/check.js: one component, 3 alternating crossings, knot determinant 3.
    // (With T7 in place of T8 the picture looks similar but is an unknot with kinks: determinant 1. See "kinked".)
    trefoil: { name: "Trefoil (4-mosaic)", M: [[0, 2, 1, 0], [2, 9, 10, 1], [3, 10, 8, 4], [0, 3, 4, 0]] },
    kinked: { name: "Looks like a trefoil, is an unknot", M: [[0, 2, 1, 0], [2, 9, 10, 1], [3, 10, 7, 4], [0, 3, 4, 0]] },
    // KnotMosaics paper (arXiv 2605.14189), "Multi-component mosaics": a 2-component link with 4 crossings.
    link: { name: "2-component link (KnotMosaics paper)", M: [[0, 2, 1, 0], [2, 9, 10, 1], [3, 10, 9, 4], [0, 3, 4, 0]] },
    // KnotMosaics paper, "Instantiation and visualization": the twist knot 5_2.
    fiveTwo: { name: "5₂ twist knot (KnotMosaics paper)", M: [[0, 2, 1, 0, 0], [2, 9, 10, 1, 0], [3, 10, 9, 10, 1], [0, 3, 7, 8, 4], [0, 0, 3, 4, 0]] },
    weave: { name: "Plain weave: 3 × 3 strands, alternating", M: [[0, 6, 6, 6, 0], [5, 9, 10, 9, 5], [5, 10, 9, 10, 5], [5, 9, 10, 9, 5], [0, 6, 6, 6, 0]] },
    layered: { name: "Same shadow, layered: horizontals on top", M: [[0, 6, 6, 6, 0], [5, 9, 9, 9, 5], [5, 9, 9, 9, 5], [5, 9, 9, 9, 5], [0, 6, 6, 6, 0]] },
    conflict: { name: "Unresolved: a bus of 3 meets a bus of 3 (T\u221e = conflict)", M: [[0, 6, 0, 6, 0, 6, 0], [5, X, 5, X, 5, X, 5], [0, 6, 0, 6, 0, 6, 0], [5, X, 5, X, 5, X, 5], [0, 6, 0, 6, 0, 6, 0], [5, X, 5, X, 5, X, 5], [0, 6, 0, 6, 0, 6, 0]] },
    pads: { name: "Two nets between pads", M: [[0, 0, P, 0, 0], [0, 0, 6, 0, 0], [P, 5, 9, 5, P], [0, 0, 6, 0, 0], [0, 0, P, 0, 0]] },
    star: { name: "Three nets that all cross (needs 3 layers)", M: [[0, 0, 6, 0, 6, 0, 0], [0, 0, 6, 0, 6, 0, 0], [5, 5, 9, 5, 9, 5, 5], [0, 0, 6, 0, 6, 0, 0], [0, 0, 3, 5, 10, 1, 0], [0, 0, 0, 0, 6, 6, 0], [0, 0, 0, 0, 6, 6, 0]] },
    // Transcribed from Fig. 18(B) of the wild-knots paper (drawn here with the strand running W to E): the root, and
    // the tangle 5-mosaic that every later vertex of the ray carries. An infinite connect sum of trefoils.
    wildRoot: { name: "Fig. 18(B) root", M: [[2, 5, 1], [3, X, 4], [0, 0, 0]] },
    wildChild: { name: "Fig. 18(B) child: trefoil tangle with a T∞", M: [[0, 0, 2, 1, 0], [0, 2, 9, 10, 1], [5, 9, 4, 6, 3], [0, 3, X, 4, 0], [0, 0, 0, 0, 0]] },
    // Slide 4 of the deck: the trefoil drawn with slack on a 6-mosaic, then one mosaic Reidemeister 2 move
    // (column 2, rows 3-4: T7 over T8 becomes T9 over T9) and one Reidemeister 1 move (a kink at rows 0-1, columns 3-4).
    // Checked in web/check.js: one component and determinant 3 at every stage; 3, 5, 6 crossings.
    slack: { name: "Trefoil with slack (6-mosaic)", M: [[0, 2, 1, 0, 0, 0], [2, 9, 10, 1, 0, 0], [3, 10, 8, 4, 0, 0], [0, 3, 7, 1, 0, 0], [0, 2, 8, 4, 0, 0], [0, 3, 4, 0, 0, 0]] },
    slackR2: { name: "… after a Reidemeister 2 move", M: [[0, 2, 1, 0, 0, 0], [2, 9, 10, 1, 0, 0], [3, 10, 8, 4, 0, 0], [0, 3, 9, 1, 0, 0], [0, 2, 9, 4, 0, 0], [0, 3, 4, 0, 0, 0]] },
    slackR1: { name: "… and a Reidemeister 1 move", M: [[0, 2, 1, 2, 1, 0], [2, 9, 10, 9, 4, 0], [3, 10, 8, 4, 0, 0], [0, 3, 9, 1, 0, 0], [0, 2, 9, 4, 0, 0], [0, 3, 4, 0, 0, 0]] },
    // Transcribed from Fig. 18(C) of the wild-knots paper: Fox's wild slip knot as a ray-repeating tree mosaic.
    // The root has one T-infinity of degree 4; every later vertex carries the same tangle 5-mosaic.
    slipRoot: { name: "Fig. 18(C) root (wild slip knot)", M: [[0, 2, 1], [2, X, 4], [3, 4, 0]] },
    slipChild: { name: "Fig. 18(C) child: slip-knot tangle with a T∞", M: [[0, 2, 9, 5, 1], [2, X, 10, 1, 6], [4, 3, 8, 8, 10], [0, 0, 3, 10, 4], [0, 0, 2, 4, 0]] },
  };

  const api = {
    X, P, SIDES, OPP, ARCS, MID, PRESETS, isCross, sidesOf, arcsAt, analyze, lift, weave, totalVias, tightVias, zoom, singularCrossings,
    solveLayers, bestLayering, arcPoint, strandPath, viaPoints,
    inversions, longestDecreasing, layerAssignment, swapWord,
    stickCrossings, determinant, strandDeterminant, linking,
    newBoard, linkKey, boardSides, addPath, boardFromLift, flatten,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Lens = api;
})(typeof window !== "undefined" ? window : globalThis);
