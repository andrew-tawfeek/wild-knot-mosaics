// A continuous deformation of the paper's five-crossing mosaic.
window.knotMorph = function (slide) {
  // Extra space along the outer arcs keeps the chart diagram's planar layout.
  const matrix = [
    [0,0,2,5,1,0,0], [2,5,10,5,9,5,1], [6,0,3,1,6,0,6],
    [6,0,2,9,4,0,6], [6,0,3,10,1,0,6], [3,5,5,9,4,0,6], [0,0,0,3,5,5,4]
  ];
  const atlas = window.knotAtlas;
  const selected = atlas.find(([, , crossings, index]) => crossings === 5 && index === 2);
  const label = slide.querySelector("h2 small");
  const n = matrix.length;
  const canvas = slide.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const flat = slide.querySelector("svg");
  const title = slide.querySelector("h2 span");
  const paper = "#f5f1e8", red = "#bf241c";
  Draw.mount(flat, matrix, { paper, stroke: red, sw: .108, pad: .25 });
  const points = [];
  for (const v of Lens.analyze(matrix).strands[0].visits) {
    for (let j = 0; j < 18; j++) {
      const t = j / 18;
      const [x,y] = Lens.arcPoint(v.from, v.to, t);
      const z = v.cross ? (v.over ? 1 : -1) * .31 * Math.sin(Math.PI*t)**2 : 0;
      points.push([v.c+x-n/2, v.r+y-n/2, z]);
    }
  }
  const smooth = (x) => {
    x = Math.min(1, Math.max(0, x));
    return x*x*(3-2*x);
  };
  // Match visits at each crossing, then interpolate along the intervening arcs.
  const curves=new Map(atlas.map(entry=>[entry,KnotTubes.smoothLoop(entry[4])]));
  const views=new Map(atlas.map(entry=>[entry,{yaw:0,pitch:0}]));
  const tubes=KnotTubes.surface(ctx);
  const chart = curves.get(selected);
  const chartCrossings = [178.417,187.5,201.667,11.417,60,69.667,120.083,134,148,157.75];
  const targetCrossings = [];
  Lens.analyze(matrix).strands[0].visits.forEach((visit,i) => {
    if (visit.cross) targetCrossings.push(i*18+9);
  });
  const chartPoints = points.map((_,i) => {
    let next = targetCrossings.findIndex(c => c>i);
    if (next<0) next=0;
    const prev=(next+9)%10;
    const span=(targetCrossings[next]-targetCrossings[prev]+points.length)%points.length;
    const t=((i-targetCrossings[prev]+points.length)%points.length)/span;
    const distance=(chartCrossings[next]-chartCrossings[prev]+chart.length)%chart.length;
    const pos=(chartCrossings[prev]+t*distance)%chart.length;
    const j=Math.floor(pos), f=pos-j;
    return chart[j].map((v,k) => (v+(chart[(j+1)%chart.length][k]-v)*f)/(k===2?30:39));
  });
  const mix = (a,b,t) => a+(b-a)*t;
  const cellX = col => 96+158*col;
  const cellY = row => 94+174*row;
  const tiles = {0:"#e2e2e6",3:"#e0e7d8",4:"#d8e6e2",5:"#dce8df",6:"#dce6e7",7:"#dce3eb"};
  const notation = "₀₁₂₃₄₅₆₇";
  function table(now,zoom) {
    const opacity=1-smooth(zoom/.66);
    if (!opacity) return;
    ctx.save(); ctx.globalAlpha=opacity;
    for (const entry of atlas) {
      const [row,col,crossings,index,curve]=entry;
      const x=cellX(col), y=cellY(row);
      ctx.fillStyle=tiles[crossings];
      ctx.fillRect(x-75,y-82,150,164);
      ctx.fillStyle="#373830"; ctx.font="600 20px Georgia";
      ctx.fillText(crossings+notation[index],x-65,y-55);
      if (entry===selected) continue;
      const phase=now*.00055+row+col, view=views.get(entry);
      const rotate=KnotTubes.camera(.24*Math.cos(phase)+view.yaw,.31*Math.sin(phase)+view.pitch);
      const projected=curves.get(entry).map(p=>{
        const [u,v,w]=rotate(p);
        return [x+.68*u,y+9+.68*v,.68*w];
      });
      tubes.curve(projected,3.1,opacity);
    }
    ctx.restore();
  }
  const frame = [];
  for (let i = 0; i <= n; i++) {
    const k = i-n/2, h = n/2;
    for (const z of [-.5, .5]) {
      frame.push([[k,-h,z],[k,h,z]], [[-h,k,z],[h,k,z]]);
    }
    for (let j = 0; j <= n; j++) frame.push([[k,j-h,-.5],[k,j-h,.5]]);
  }
  let mode="table", start=0, raf=0;
  const gridView={yaw:0,pitch:0};
  let fromYaw=0,fromPitch=0;
  KnotTubes.orbit(canvas,e=>{
    if (mode==="grid") return gridView;
    if (mode==="spin") return views.get(selected);
    if (mode!=="table") return null;
    const rect=diagramZoom.sourceRect(canvas);
    const x=(e.clientX-rect.left)*1140/rect.width, y=(e.clientY-rect.top)*550/rect.height;
    const entry=atlas.find(([r,c])=>Math.abs(x-cellX(c))<=75 && Math.abs(y-cellY(r))<=82);
    return views.get(entry);
  },()=>{if(mode==="grid") draw(performance.now());});
  canvas.addEventListener("diagramzoom",()=>{if(mode==="grid")draw(performance.now());});
  function draw(now) {
    diagramZoom.frame(ctx,1140,550);
    const elapsed=now-start;
    const square=mode==="morph"?smooth(elapsed/3200):Number(["grid","flatten","flat"].includes(mode));
    const overhead=mode==="flatten"?smooth(elapsed/2100):Number(mode==="flat");
    const fade=smooth((overhead-.72)/.28);
    const zoom=mode==="table"?0:mode==="zoom"?smooth(elapsed/1550):1;
    const view=views.get(selected);
    const yaw=mix(mode==="morph"?fromYaw:view.yaw+.065*Math.sin(now*.00036),.40+gridView.yaw,square)*(1-overhead);
    const pitch=mix(mode==="morph"?fromPitch:view.pitch+.18*Math.sin(now*.00045+1),.76+gridView.pitch,square)*(1-overhead);
    const rotate=KnotTubes.camera(yaw,pitch);
    const scale=mix(.68*39,113,zoom)*(1-square)+square*mix(59,550/(n+.5),overhead);
    const cx=mix(cellX(selected[1]),570,zoom), cy=mix(cellY(selected[0])+9,275,zoom);
    function project(point) {
      const [u,v,w]=rotate(point);
      return [cx+scale*u,cy+scale*v,scale*w];
    }
    ctx.clearRect(0,0,1140,550);
    tubes.begin(1140,550);
    table(now,zoom);
    const gridOpacity = smooth((square-.08)/.85);
    if (gridOpacity) {
      ctx.strokeStyle = 'rgba(62,54,43,' + .34*gridOpacity + ')';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      for (const [a,b] of frame) {
        const p = project(a), q = project(b);
        ctx.moveTo(p[0],p[1]); ctx.lineTo(q[0],q[1]);
      }
      ctx.stroke();
    }
    const line = points.map((p,i) => project(p.map((v,k) => mix(chartPoints[i][k],v,square))));
    tubes.curve(line,mix(3.1,8,zoom)*(1-.20*square));
    tubes.paint(ctx);
    slide.classList.toggle("show-mosaic-citation", overhead===1);
    flat.style.opacity = fade;
    canvas.style.opacity = 1-fade;
    if (mode==="zoom" && zoom===1) mode="spin";
    if (mode==="morph" && square===1) mode="grid";
    if (mode==="flatten" && overhead===1) {
      mode="flat"; title.textContent="Every tame knot has a mosaic representation";
    }
    if (mode!=="grid" && mode!=="flat") raf=requestAnimationFrame(draw);
  }
  function show(stage) {
    cancelAnimationFrame(raf);
    mode=stage; start=performance.now();
    label.textContent=stage==="table" ? "Through seven crossings" : "The twist knot · 5₂";
    title.textContent=stage==="table" ? "Periodic Table of Prime Knots" : "A tame knot in space";
    draw(start);
  }
  let pausedAt;
  return {
    pause() { pausedAt = performance.now(); cancelAnimationFrame(raf); },
    resume() {
      start += performance.now() - pausedAt;
      if (mode !== "flat") draw(performance.now());
    },
    enter() { show("table"); },
    leave() { cancelAnimationFrame(raf); },
    next() {
      if (mode==="table") { show("zoom"); return true; }
      if (mode==="zoom") { show("spin"); return true; }
      if (mode==="spin") {
        const now=performance.now(), view=views.get(selected);
        fromYaw=view.yaw+.065*Math.sin(now*.00036); fromPitch=view.pitch+.18*Math.sin(now*.00045+1);
        gridView.yaw=0; gridView.pitch=0;
        show("morph"); return true;
      }
      if (mode==="morph") { show("grid"); return true; }
      if (mode==="grid") { show("flatten"); return true; }
      if (mode==="flatten") { show("flat"); title.textContent="Every tame knot has a mosaic representation"; return true; }
      return false;
    },
    previous() {
      if (mode==="table") return false;
      show(["flat","flatten"].includes(mode) ? "grid" : ["grid","morph"].includes(mode) ? "spin" : "table");
      return true;
    }
  };
};
