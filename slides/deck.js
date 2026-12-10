// deck.js: a small slide engine plus the interactive figures. No dependencies beyond web/lens.js and web/draw.js.
// Keys: arrows / space / PageUp / PageDown move, Home / End jump, N toggles speaker notes, F fullscreen.
(function () {
  "use strict";
  const L = window.Lens, D = window.Draw;
  const stage = document.getElementById("stage"), slides = [...document.querySelectorAll(".slide")];
  const notes = document.getElementById("notes"), bar = document.getElementById("bar"), count = document.getElementById("count");
  let cur = 0;
  const started = new Set(), onEnter = {}, onLeave = {}, steppers = {}, printers = {};

  let morph;
  const clarification = document.getElementById("prime-clarification");
  const decomposition = window.primeSum(clarification);
  function closeClarification() {
    if (clarification.hidden) return;
    decomposition.stop();
    clarification.hidden = true;
    slides[cur].removeAttribute("aria-hidden");
    notes.innerHTML = slides[cur].querySelector(".notes").innerHTML;
    morph.resume();
  }
  function clarify() {
    if (!clarification.hidden) { decomposition.play(); return; }
    if (slides[cur].dataset.widget !== "knotMorph") return;
    morph.pause();
    slides[cur].setAttribute("aria-hidden", "true");
    window.diagramZoom.reset(clarification);
    clarification.hidden = false;
    notes.innerHTML = clarification.querySelector(".notes").innerHTML;
    decomposition.reset();
  }
  function step(direction) {
    closeClarification();
    if (slides[cur].dataset.widget === "knotMorph" &&
        (direction > 0 ? morph.next() : morph.previous())) return;
    // Slides with builds: the widget consumes the key until it runs out of steps.
    const stepper = steppers[slides[cur].dataset.widget];
    if (stepper && (direction > 0 ? stepper.next() : stepper.previous())) return;
    go(cur + direction);
  }

  function fit() {
    const s = Math.min(innerWidth / 1280, innerHeight / 720);
    stage.style.transform = `scale(${s}) translate(-50%, -50%)`;
  }
  function go(i) {
    closeClarification();
    const next = Math.max(0, Math.min(slides.length - 1, i));
    const leaving = slides[cur].dataset.widget;
    if (next !== cur && onLeave[leaving]) onLeave[leaving]();
    if (next !== cur) window.diagramZoom.reset(slides[next]);
    cur = next;
    slides.forEach((s, k) => s.classList.toggle("current", k === cur));
    bar.style.width = (100 * cur) / (slides.length - 1) + "%";
    count.textContent = `${cur + 1} / ${slides.length}`;
    const n = slides[cur].querySelector(".notes");
    notes.innerHTML = n ? n.innerHTML : "";
    history.replaceState(null, "", "#" + (cur + 1));
    const w = slides[cur].dataset.widget;
    if (w && widgets[w] && !started.has(w)) { started.add(w); widgets[w](slides[cur]); }
    if (onEnter[w]) onEnter[w]();
  }
  addEventListener("resize", fit);
  addEventListener("keydown", (e) => {
    if (e.target.matches("input, select, textarea")) return;
    const k = e.key;
    if (k === "ArrowDown" || k === "ArrowUp") {
      if (!e.repeat) { if (k === "ArrowDown") clarify(); else closeClarification(); }
      e.preventDefault();
    }
    else if (k === "ArrowRight" || k === "PageDown" || k === " ") { step(1); e.preventDefault(); }
    else if (k === "ArrowLeft" || k === "PageUp") { step(-1); e.preventDefault(); }
    else if (k === "Home") go(0); else if (k === "End") go(slides.length - 1);
    else if (k === "n" || k === "N") notes.classList.toggle("open");
    else if (k === "f" || k === "F") { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); }
  });
  document.getElementById("prev").onclick = () => step(-1);
  document.getElementById("next").onclick = () => step(1);
  document.getElementById("toggleNotes").onclick = () => notes.classList.toggle("open");

  const P = L.PRESETS, q = (root, sel) => root.querySelector(sel);
  const paper = { paper: "#fffdf8", stroke: "#c23a2b" };

  const widgets = {
    knotMorph(s) {
      morph = window.knotMorph(s);
      onEnter.knotMorph = morph.enter;
      onLeave.knotMorph = morph.leave;
    },
    title(s) {
      const player = q(s, ".knot-playback");
      const resetModel = window.slipModel(q(player,"canvas"));
      const intro = q(player, ".knot-intro"), loop = q(player, ".knot-loop");
      const play = video => video.play().catch(() => {});
      intro.addEventListener("ended", () => {
        if (s.classList.contains("current")) play(loop);
      });
      loop.addEventListener("playing", () => player.classList.add("repeating"));
      onEnter.title = () => {
        if (s.classList.contains("current")) play(intro.ended ? loop : intro);
      };
      onLeave.title = () => {
        resetModel();
        player.classList.remove("repeating");
        for (const video of [intro, loop]) {
          video.pause();
          video.currentTime = 0;
        }
      };
    },
    tiles(s) {
      q(s, ".tiles").innerHTML = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((t) => `<div>${D.tile(t, { paper: "#fffdf8" })}T<sub>${t}</sub></div>`).join("");
      const M = P.trefoil.M;
      D.mount(q(s, "svg.mosaic"), M, { paper: "#fffdf8" });
      q(s, ".matrix").innerHTML = M.flat().map((t) => `<span>${t}</span>`).join("");
    },
    cubes(s) {
      const state = { M: P.trefoil.M, morph: 0, yaw: -0.5, pitch: 0.95 };
      const v = D.stack3d(q(s, "canvas"), state);
      let spin = true;
      q(s, "canvas").addEventListener("pointerdown", () => { spin = false; });
      const tick = () => { if (spin && slides[cur] === s) { v.view.yaw += 0.003; v.draw(); } requestAnimationFrame(tick); };
      onEnter.cubes = () => v.draw(); tick();
      printers.cubes = () => { state.bg = "#f5f1e8"; v.draw(); };
    },
    tinf(s) {
      D.mount(q(s, "svg.a"), P.wildChild.M, paper);
      D.mount(q(s, "svg.b"), [[0, 6, 0], [5, L.X, 5], [0, 6, 0]], paper);
    },
    tree(s) {
      const out = q(s, ".depth");
      const z = D.zoomer(q(s, "svg"), P.wildRoot.M, P.wildChild.M, { ...paper, speed: 0.3, margin: 0.04, onDepth(d) {
        const k = Math.floor(d + 0.5);
        out.innerHTML = `depth ${k} of the tree \u2003 tile scale \u03c3 = ${k === 0 ? "1" : k === 1 ? "1/5" : "(1/5)<sup>" + k + "</sup>"}`;
      } });
      const btn = q(s, ".play");
      btn.onclick = () => { if (z.playing) { z.pause(); btn.textContent = "▶ zoom in"; } else { z.play(); btn.textContent = "❚❚ pause"; } };
      q(s, ".reset").onclick = () => { z.pause(); z.set(0); btn.textContent = "▶ zoom in"; };
      onLeave.tree = () => { z.pause(); btn.textContent = "▶ zoom in"; };
    },
    lift(s) {
      const drawn = P.trefoil.M, best = L.bestLayering(drawn);
      const state = { M: drawn, morph: 0, dark: true, yaw: -0.55, pitch: 0.9 };
      const v = D.stack3d(q(s, "canvas"), state);
      const kp = q(s, ".kpis"), btn = (c) => q(s, "." + c);
      const refresh = () => {
        const A = L.analyze(state.M); state.analysis = A;
        kp.innerHTML = `<div><span class="big">${A.crossings.length}</span><br>crossings</div><div><span class="big via">${L.totalVias(A)}</span><br>vias needed</div><div><span class="seq">${A.strands[0].seq.map((o) => (o ? "O" : "U")).join("")}</span><br>over / under along the strand</div>`;
        btn("relayer").classList.toggle("on", state.M !== drawn);
        v.draw();
      };
      // Builds: 0 = the knot, 1 = pressed onto two layers, 2 = re-layered for the fewest vias.
      let stage = 0;
      const show = (k, instant) => {
        stage = k;
        state.M = k === 2 ? best.mosaic : drawn;
        btn("knot").classList.toggle("on", k === 0); btn("board").classList.toggle("on", k > 0);
        if (instant) state.morph = k ? 1 : 0; else v.morphTo(k ? 1 : 0);
        refresh();
      };
      btn("knot").onclick = () => show(0);
      btn("board").onclick = () => show(stage === 2 ? 2 : 1);
      btn("relayer").onclick = () => show(stage === 2 ? 1 : 2);
      steppers.lift = { next() { if (stage > 1) return false; show(stage + 1); return true; }, previous() { if (!stage) return false; show(stage - 1); return true; } };
      printers.lift = () => { state.bg = "#12382b"; show(1, true); };
      q(s, ".claim").innerHTML = `As drawn, the trefoil needs <b>${L.totalVias(L.analyze(drawn))}</b> vias. If the router may choose over/under, <b>${best.vias}</b>.`;
      onEnter.lift = refresh; refresh();
    },
  };

  // Widgets defined in their own files (slides/moves.js, tree3d.js, board.js) register on window.DeckWidgets.
  // Each is make(slide, deck) -> { enter, leave, next, previous, print }; next/previous return false when out of builds.
  for (const [name, make] of Object.entries(window.DeckWidgets || {})) widgets[name] = (s) => {
    const api = make(s, { isCurrent: () => slides[cur] === s }) || {};
    if (api.enter) onEnter[name] = api.enter;
    if (api.leave) onLeave[name] = api.leave;
    if (api.next) steppers[name] = api;
    if (api.print) printers[name] = api.print;
  };

  // Print / PDF: render every interactive figure before the browser lays out the pages.
  addEventListener("beforeprint", () => {
    slides.forEach((s) => { const w = s.dataset.widget; if (w && widgets[w] && !started.has(w)) { started.add(w); widgets[w](s); } if (printers[w]) printers[w](); else if (w !== "knotMorph" && onEnter[w]) onEnter[w](); });
  });

  fit();
  go(Math.max(0, (parseInt(location.hash.slice(1), 10) || 1) - 1));
})();
