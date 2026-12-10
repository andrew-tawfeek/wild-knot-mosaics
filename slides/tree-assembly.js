// Figure 19. Each edge label x_ij specifies a child tile in its parent's grid.
window.DeckWidgets.treeAssembly = function (slide) {
  const figure = slide.querySelector(".tree-assembly");
  const svg = figure.querySelector("svg");
  const tree = svg.querySelector(".vertex-tree");
  const assembled = svg.querySelector(".assembled");
  const caption = figure.querySelector(".cap");
  const treeCaption = caption.textContent;
  const layers = [[], [], []];
  const full = "slides/fig/fullwildmosaic.svg";
  const {width, height} = svg.viewBox.baseVal;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  let zoom = 1, drag = null;

  function frame(scale = 1, x = 0, y = 0) {
    zoom = scale;
    const w = width / scale, h = height / scale;
    svg.setAttribute("viewBox", [clamp(x, 0, width-w), clamp(y, 0, height-h), w, h].join(" "));
    svg.classList.toggle("magnified", scale > 1);
  }
  function diagramPoint(event) {
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
  }
  svg.addEventListener("wheel", event => {
    if (event.metaKey || !event.deltaY) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? svg.clientHeight : 1;
    const next = clamp(zoom * Math.exp(-event.deltaY * unit * 0.002), 1, 96);
    const point = diagramPoint(event), box = svg.viewBox.baseVal;
    const ratio = zoom / next;
    frame(next, point.x - (point.x-box.x)*ratio, point.y - (point.y-box.y)*ratio);
  }, {passive:false});
  svg.addEventListener("pointerdown", event => {
    if (zoom === 1 || event.button !== 0 || drag) return;
    drag = {id:event.pointerId, point:diagramPoint(event)};
    svg.setPointerCapture(event.pointerId);
  });
  svg.addEventListener("pointermove", event => {
    if (!drag || event.pointerId !== drag.id) return;
    const p = diagramPoint(event), box = svg.viewBox.baseVal;
    frame(zoom, box.x + drag.point.x - p.x, box.y + drag.point.y - p.y);
    drag.point = diagramPoint(event);
  });
  svg.addEventListener("lostpointercapture", () => { drag = null; });
  svg.addEventListener("dblclick", () => frame());

  function element(tag, parent, attrs) {
    const node = document.createElementNS(svg.namespaceURI, tag);
    for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
    parent.append(node);
    return node;
  }
  // Work in the unit square. Crop each child from the paper's finished
  // mosaic so even the last generation meets its parent's strands exactly.
  const defs = element("defs", svg, {});
  let panelCount = 0;
  function panel(parent, x, y, size) {
    const id = "tree-panel-" + panelCount++;
    const clip = element("clipPath", defs, {id, clipPathUnits:"userSpaceOnUse"});
    element("rect", clip, {x,y,width:size,height:size});
    const crop = element("g", parent, {"clip-path":`url(#${id})`});
    element("rect",crop,{x,y,width:size,height:size,fill:"var(--paper)"});
    element("image",crop,{href:full,x:0,y:0,width:1,height:1,preserveAspectRatio:"none"});
    return crop;
  }
  const root = panel(assembled,0,0,1);
  function child(parent, row, col, depth) {
    const size = parent.size / parent.dim;
    const x = parent.x + (col-1)*size, y = parent.y + (row-1)*size;
    element("rect",parent.panel,{x,y,width:size,height:size,fill:"#191816"});
    const group = element("g",parent.panel,{});
    const crop = panel(group,x,y,size);
    layers[depth-1].push({group,cx:x+size/2,cy:y+size/2});
    return {panel:crop,x,y,size,dim:depth===1 ? 5 : 3};
  }
  const substitutions = element("g",root,{});
  const base = {panel:substitutions,x:0,y:0,size:1,dim:4};
  const left=child(base,3,2,1), right=child(base,2,3,1);
  child(child(left,2,2,2),2,2,3);
  child(child(left,3,3,2),1,2,3);
  child(left,4,4,2);
  child(child(right,3,1,2),3,2,3);

  const ease = v => {v=Math.max(0,Math.min(1,v));return v*v*(3-2*v);};
  const mix = (a,b,t) => a+(b-a)*t;
  let open=false, raf=0;
  function render(seconds) {
    const grow=ease(seconds/1.35);
    substitutions.style.display = seconds >= 4.49 ? "none" : "";
    tree.setAttribute("opacity",1-ease(seconds/.85));
    assembled.setAttribute("visibility",seconds===0 ? "hidden" : "visible");
    assembled.setAttribute("transform",
      `translate(${mix(743,109,grow)} ${mix(2,18,grow)}) scale(${mix(94,1085,grow)} ${mix(90,1117,grow)})`);
    layers.forEach((layer,i)=>{
      const fraction=ease((seconds-1.65-i*1.03)/.78);
      for(const {group,cx,cy} of layer){
        group.setAttribute("visibility",fraction===0 ? "hidden" : "visible");
        group.setAttribute("transform",`translate(${cx} ${cy}) scale(${fraction}) translate(${-cx} ${-cy})`);
      }
    });
  }
  function set(expanded, animate=false) {
    cancelAnimationFrame(raf);
    frame();
    open=expanded;
    caption.textContent=expanded ? "The full mosaic, with each child embedded in its parent" : treeCaption;
    svg.setAttribute("aria-label",expanded ? caption.textContent : "A finite tree with a mosaic at every vertex");
    if(!animate || matchMedia("(prefers-reduced-motion: reduce)").matches){
      render(expanded?5:0);return;
    }
    const start=performance.now();
    function tick(now) {
      const elapsed=(now-start)/1000;
      render(elapsed);
      if(elapsed<4.6)raf=requestAnimationFrame(tick);
    }
    tick(start);
  }
  return {
    enter(){set(false);}, leave(){cancelAnimationFrame(raf);},
    next(){if(open)return false;set(true,true);return true;},
    previous(){if(!open)return false;set(false);return true;},
    print(){
      const saved = open, scale = zoom, {x,y} = svg.viewBox.baseVal;
      set(true);
      addEventListener("afterprint", () => { set(saved); frame(scale,x,y); }, {once:true});
    }
  };
};
