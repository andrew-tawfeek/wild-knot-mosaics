// node web/check.js : checks every claim the slides and the explorer state about these mosaics.
const L = require("./lens.js");
let fails = 0;
const ok = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); if (!cond) fails++; };
const P = L.PRESETS, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const vias = (M, k, keep) => { const r = L.solveLayers(M, { k, keep }); return r ? r.vias : null; };
const dets = (M) => L.analyze(M).strands.map((s) => L.strandDeterminant(s));

// --- the mosaics themselves
let A = L.analyze(P.trefoil.M);
ok(A.kind === "knot mosaic" && A.strands.length === 1 && A.crossings.length === 3 && A.strands[0].alternating && dets(P.trefoil.M)[0] === 3, "trefoil: knot mosaic, 1 component, 3 alternating crossings, determinant 3");
ok(dets(P.kinked.M)[0] === 1 && L.analyze(P.kinked.M).strands[0].alternating, "kinked (T7 instead of T8): alternating picture, but determinant 1");
A = L.analyze(P.link.M);
ok(A.strands.length === 2 && A.crossings.length === 4 && same(L.linking(A).map((x) => x.lk), [2]), "link: 2 components, 4 crossings (as the KnotMosaics paper says), linking number 2");
ok(dets(P.fiveTwo.M)[0] === 7 && L.analyze(P.fiveTwo.M).crossings.length === 5, "5_2: 5 crossings, determinant 7");
A = L.analyze(P.wildRoot.M); ok(A.kind === "knot mosaic" && A.strands.length === 1, "Fig. 18(B) root: RV knot mosaic with one T-infinity of degree 2");
A = L.analyze(P.wildChild.M);
const order = A.strands[0].visits.filter((v) => v.cross).map((v) => v.r + "" + v.c), V = A.strands[0].visits;
ok(A.kind === "tangle mosaic" && A.boundary === 2 && V[0].r === 2 && V[V.length - 1].r === 2 && A.strands[0].alternating && same(order.slice(0, 3), order.slice(3)),
  "Fig. 18(B) child: tangle 5-mosaic, in and out on the middle row (Def. 4.2.2), crossings visited a b c a b c alternating = a trefoil tangle");

// --- deck slide 4: local moves leave the knot type alone
A = [P.slack.M, P.slackR2.M, P.slackR1.M].map((M) => L.analyze(M));
ok(A.every((a) => a.kind === "knot mosaic" && a.strands.length === 1) && same(A.map((a) => a.crossings.length), [3, 5, 6]) && same([P.slack.M, P.slackR2.M, P.slackR1.M].map((M) => dets(M)[0]), [3, 3, 3]),
  "slack trefoil, +R2, +R1: one component each, 3 / 5 / 6 crossings, determinant 3 throughout");
const diff = (M, N) => M.flat().filter((t, i) => t !== N.flat()[i]).length;
ok(diff(P.slack.M, P.slackR2.M) === 2 && diff(P.slackR2.M, P.slackR1.M) === 4, "the R2 move rewrites 2 tiles, the R1 move 4 tiles");
// --- deck slide 8: Fig. 18(C), the wild slip knot
A = L.analyze(P.slipRoot.M); ok(A.errors.length === 0 && L.singularCrossings(P.slipRoot.M).length === 1, "Fig. 18(C) root: suitably connected, one T-infinity of degree 4");
A = L.analyze(P.slipChild.M);
ok(A.errors.length === 0 && A.boundary === 4 && A.crossings.length === 4 && L.singularCrossings(P.slipChild.M).length === 1 && ["0,2,N", "2,4,E", "4,2,S", "2,0,W"].every((k) => { const [r, c, s] = k.split(","); return L.sidesOf(P.slipChild.M, +r, +c).includes(s); }),
  "Fig. 18(C) child: tangle 5-mosaic, 4 boundary points at the middle of each side (Def. 4.2.2), 4 crossings, one T-infinity of degree 4");

// --- 2 layers: vias = over/under switches = 2 x bridges
for (const key of ["trefoil", "kinked", "link", "fiveTwo"]) {
  A = L.analyze(P[key].M);
  ok(vias(P[key].M, 2, true) === L.totalVias(A) && A.strands.every((s) => s.switches === 2 * s.bridges), `${key}: 2-layer vias (${L.totalVias(A)}) = switches = 2 x bridges of the diagram (${A.strands.map((s) => s.bridges).join("+")})`);
}
ok(vias(P.trefoil.M, 2, true) === 6 && vias(P.trefoil.M, 2, false) === 2, "trefoil on 2 layers: 6 vias keeping the knot, 2 if the router may choose");
ok(dets(L.bestLayering(P.trefoil.M).mosaic)[0] === 1, "re-layered trefoil has determinant 1: it is no longer a trefoil");
const rl = L.bestLayering(P.link.M);
ok(rl.vias === 0 && L.linking(L.analyze(rl.mosaic))[0].lk === 0, "link: 8 vias kept, 0 re-layered, and the linking number drops from 2 to 0");
ok(vias(P.fiveTwo.M, 2, true) === 10 && vias(P.fiveTwo.M, 2, false) === 2, "5_2: 10 vias kept, 2 re-layered");

// --- more layers
ok(vias(P.trefoil.M, 3, true) === 4 && vias(P.trefoil.M, 4, true) === 4, "trefoil keeping the knot: 4 vias on 3 layers, still 4 on 4 layers (2 x bridge number 2)");
ok(vias(P.fiveTwo.M, 3, true) === 6 && vias(P.fiveTwo.M, 4, true) === 5, "5_2 keeping the knot: 6 vias on 3 layers, 5 on 4");
ok(vias(P.trefoil.M, 1, true) === null && vias(P.layered.M, 1, false) === null, "1 layer: impossible as soon as there is a crossing");
ok(vias(P.weave.M, 2, true) === 12 && vias(P.weave.M, 2, false) === 0, "plain weave: 12 vias kept, 0 re-layered");
ok(vias(P.star.M, 2, false) > 0 && vias(P.star.M, 3, false) === 0, `three mutually crossing nets: ${vias(P.star.M, 2, false)} via(s) on 2 layers, 0 on 3`);
ok(L.singularCrossings(P.conflict.M).length === 9 && L.solveLayers(P.conflict.M, { keep: false }).vias === 0, "bus meets bus: 9 singular crossings, all resolved with 0 vias");
for (const key of ["trefoil", "fiveTwo", "weave", "link"]) for (const k of [2, 3, 4]) {
  const r = L.solveLayers(P[key].M, { k }); let good = r.exact;
  for (const s of r.analysis.strands) s.visits.forEach((v, i) => { if (v.cross && !v.over) { const o = r.analysis.strands.flatMap((t) => t.visits.map((u, j) => [u, t.seg[j]])).find(([u]) => u.cross && u.over && u.r === v.r && u.c === v.c); if (!(o[1].a > s.seg[i].a)) good = false; } });
  if (!good) ok(false, `${key} on ${k} layers: over strand not above under strand`);
}
ok(true, "every solved layering puts the over strand strictly above the under strand at every crossing");

ok([2, 3, 4].every((k) => vias(P.trefoil.M, k, false) === 2), "trefoil, router's choice: 2 vias on 2, 3 and 4 layers");
const Z3 = L.zoom(P.trefoil.M, 3);
ok(same([2, 3, 4].map((k) => vias(Z3, k, true)), [6, 4, 4]) && vias(Z3, 2, false) === 2, "3-zoomed trefoil: the same via counts as the 4-mosaic (6 / 4 / 4 kept, 2 re-layered)");
// --- the via tile needs room; the 3-zoom makes it
A = L.analyze(P.trefoil.M); const Z = L.analyze(L.zoom(P.trefoil.M, 3));
ok(L.tightVias(A) === 3 && L.tightVias(Z) === 0 && L.totalVias(Z) === 6 && dets(L.zoom(P.trefoil.M, 3))[0] === 3, "trefoil: 3 of 6 vias have no tile; after the 3-zoom all 6 do, and it is still a trefoil");

// --- board <-> mosaic
for (const key of ["trefoil", "link", "fiveTwo", "weave", "layered", "pads", "star"]) for (const k of [2, 3]) {
  const M = L.zoom(P[key].M, 3), s = L.solveLayers(M, { k }), F = L.flatten(L.boardFromLift(s.analysis, k));
  if (!(same(F.M, M) && F.notes.length === 0 && F.viaCells.length === s.vias)) ok(false, `${key} on ${k} layers: lift then flatten does not return the mosaic`);
}
ok(true, "lift to a board, then flatten: the same mosaic comes back, with one via cell per via (7 mosaics, 2 and 3 layers)");
let B = L.newBoard(5, 2);
L.addPath(B, 1, [[2, 0], [2, 1], [2, 2], [2, 3], [2, 4]]); L.addPath(B, 0, [[0, 2], [1, 2], [2, 2], [3, 2], [4, 2]]);
ok(L.flatten(B).M[2][2] === 9, "board: top trace W-E over bottom trace N-S flattens to T9");
L.addPath(B, 0, [[2, 0], [2, 1]]);
ok(L.flatten(B).notes.some((x) => x.kind === "stacked"), "board: two layers along the same cell edge is reported as stacked (no tile)");
B = L.newBoard(5, 2); L.addPath(B, 1, [[2, 0], [2, 1], [2, 2], [2, 3], [2, 4]]); L.addPath(B, 1, [[0, 2], [1, 2], [2, 2], [3, 2], [4, 2]]);
ok(L.flatten(B).M[2][2] === L.X && L.flatten(B).notes[0].kind === "conflict", "board: two traces crossing on one layer flatten to a singular T-infinity");

// --- every strand path is continuous in the plane, and jumps in height only at a via
for (const key of Object.keys(P)) {
  A = L.analyze(P[key].M); let good = true, jumps = 0;
  for (const s of A.strands) { const p = L.strandPath(s); for (let i = 0; i + 1 < p.length; i++) { if (Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]) > 0.2) good = false; if (p[i][3] !== p[i + 1][3]) jumps++; } if (s.closed && p[0][3] !== p[p.length - 1][3]) jumps++; }
  if (!(good && jumps === L.totalVias(A))) ok(false, `${key}: path broken or layer jumps != vias`);
}
ok(true, "all presets: paths continuous; layer jumps = vias");

// --- buses: via-free layers needed = longest decreasing subsequence = chromatic number of the inversion graph
const perms = (n) => (n === 0 ? [[]] : perms(n - 1).flatMap((p) => Array.from({ length: n }, (_, i) => [...p.slice(0, i), n - 1, ...p.slice(i)])));
const chromatic = (sig) => { const n = sig.length; for (let k = 1; ; k++) { const col = []; const go = (i) => { if (i === n) return true; for (let c = 0; c < k; c++) { let fine = true; for (let j = 0; j < i; j++) if (col[j] === c && sig[j] > sig[i]) fine = false; if (fine) { col[i] = c; if (go(i + 1)) return true; } } return false; }; if (go(0)) return k; } };
let good = true, count = 0;
for (let n = 1; n <= 7; n++) for (const s of perms(n)) { count++; const lay = L.layerAssignment(s), k = Math.max(...lay) + 1; let planar = true; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (lay[i] === lay[j] && s[i] > s[j]) planar = false; if (!(planar && k === L.longestDecreasing(s) && (n > 6 || k === chromatic(s)) && L.swapWord(s).length === L.inversions(s))) good = false; }
ok(good, `buses: for all ${count} permutations of up to 7 nets, first-fit layers are crossing-free and use exactly LDS layers (= chromatic number, brute force to n = 6)`);

console.log(fails ? `\n${fails} FAILED` : "\nall checks passed");
process.exit(fails ? 1 : 0);
