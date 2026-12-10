// A normalized crop of the original camera view. Only the visible rectangle
// is rasterized, so zooming never requires a six-times-larger pixel buffer.
window.diagramZoom = (() => {
  const views = new Map();
  let printing = false;
  addEventListener("beforeprint", () => { printing = true; });
  addEventListener("afterprint", () => {
    printing = false;
    for (const [canvas,state] of views) {
      if (state.scale>1) canvas.dispatchEvent(new Event("diagramzoom"));
    }
  });
  for (const canvas of document.querySelectorAll("#stage canvas")) {
    const frame = canvas.closest(".morph-scene, .sum-scene, .knot-playback") || canvas;
    const state = { scale: 1, left: 0, top: 0, pixelWidth: 0 };
    views.set(canvas,state);
    function update() {
      const {scale,left,top}=state;
      frame.style.setProperty("--diagram-transform", `scale(${scale}) translate(${-100*left}%, ${-100*top}%)`);
      canvas.dispatchEvent(new Event("diagramzoom"));
    }
    state.reset = () => {
      if(state.scale===1)return;
      Object.assign(state,{scale:1,left:0,top:0});
      update();
    };
    frame.addEventListener("wheel", e => {
      if (e.ctrlKey || e.metaKey || !e.deltaY) return;
      e.preventDefault();
      const rect=canvas.getBoundingClientRect();
      const unit=e.deltaMode===WheelEvent.DOM_DELTA_LINE ? 16 :
        e.deltaMode===WheelEvent.DOM_DELTA_PAGE ? rect.height : 1;
      const next=Math.min(6,Math.max(1,state.scale*Math.exp(-e.deltaY*unit*.002)));
      if(next===state.scale)return;
      const step=1/state.scale-1/next, edge=1-1/next;
      state.left=Math.max(0,Math.min(edge,state.left+(e.clientX-rect.left)/rect.width*step));
      state.top=Math.max(0,Math.min(edge,state.top+(e.clientY-rect.top)/rect.height*step));
      state.pixelWidth=rect.width*devicePixelRatio;
      state.scale=next;
      update();
    },{passive:false});
  }
  return {
    reset(root) { for(const [canvas,state] of views)if(root.contains(canvas))state.reset(); },
    // Input picking uses the same logical coordinates as the model.
    sourceRect(canvas) {
      const r=canvas.getBoundingClientRect(), {scale,left,top}=views.get(canvas);
      return new DOMRect(r.left-left*r.width*scale,r.top-top*r.height*scale,r.width*scale,r.height*scale);
    },
    frame(ctx,w,h,baseRatio=1) {
      const c=ctx.canvas, state=views.get(c), print=printing;
      const zoom=print ? 1 : state.scale;
      const ratio=zoom===1 ? baseRatio : Math.max(baseRatio,state.pixelWidth/w);
      const width=Math.round(w*ratio),height=Math.round(h*ratio);
      if(c.width!==width)c.width=width;
      if(c.height!==height)c.height=height;
      const scale=ratio*zoom;
      ctx.setTransform(scale,0,0,scale,print?0:-state.left*w*scale,print?0:-state.top*h*scale);
    }
  };
})();
