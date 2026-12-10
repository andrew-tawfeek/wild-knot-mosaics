// Finite inspection model of the repeating slip-knot diagram in Fig. 1.
// Each copy of the motif is contracted about the wild point. The movie remains
// the default title view; dragging exposes the spatial approximation.
window.slipModel = function (canvas, { paper = false } = {}) {
  const base=[128,168,0], ratio=.57;
  const outer=[
    base,[70,172,0],[23,185,0],[6,206,0],[27,242,0],[95,281,0],[230,316,0],
    [415,334,0],[558,331,0],[613,313,0],[627,289,0],[608,264,0],[558,247,0],
    [495,237,0],[465,223,3],[457,204,12],[466,182,18],[494,164,8],[530,161,-12],
    [576,165,0],[645,187,0],[700,194,0],[740,174,0],[766,133,0],[775,78,0],
    [767,40,0],[745,14,0],[711,6,0],[657,19,0],[595,54,0]
  ];
  const motif=[
    [533,106,-18],[490,140,0],[450,174,16],[428,201,4],[407,213,0],
    [377,214,0],[333,206,0],[317,192,5],[321,179,12],[338,169,8],
    [363,165,-7],[402,165,0],[450,174,-16],[467,181,-18],[495,180,-4],
    [519,170,10],[535,147,16],[539,121,20],[533,104,18],[521,80,7],
    [500,64,0],[479,60,0],[451,67,0],[426,82,0]
  ];
  const anchors=outer.map(p=>[...p,5.2]);
  for (let level=0;level<10;level++) {
    const s=ratio**level;
    for(const p of motif) anchors.push([...p.map((v,k)=>base[k]+s*(v-base[k])),5.2*s]);
  }
  anchors[0][3]=.4;
  const points=[];
  for(let i=0;i<anchors.length;i++){
    const at=d=>anchors[(i+d+anchors.length)%anchors.length];
    const [a,b,c,d]=[-1,0,1,2].map(at);
    for(let j=0;j<8;j++){
      const t=j/8;
      points.push(b.map((v,k)=>.5*(2*v+(-a[k]+c[k])*t+
        (2*a[k]-5*v+4*c[k]-d[k])*t*t+(-a[k]+3*v-3*c[k]+d[k])*t*t*t)));
    }
  }
  const ctx=canvas.getContext("2d"), tubes=KnotTubes.surface(ctx);
  const view={yaw:0,pitch:-.22};
  canvas.addEventListener("diagramzoom",()=>{canvas.classList.add("inspecting");draw();});
  function draw(){
    diagramZoom.frame(ctx,854,480);
    const rotate=KnotTubes.camera(view.yaw,view.pitch);
    const rotated=points.map(([x,y,z])=>rotate([x-390,y-167,z]));
    const xs=rotated.map(p=>p[0]), ys=rotated.map(p=>p[1]);
    const xmin=Math.min(...xs), xmax=Math.max(...xs), ymin=Math.min(...ys), ymax=Math.max(...ys);
    const scale=Math.min(1,798/(xmax-xmin),428/(ymax-ymin));
    const projected=rotated.map(([u,v,w])=>[427+scale*(u-(xmin+xmax)/2),240+scale*(v-(ymin+ymax)/2),scale*w]);
    if (paper) ctx.clearRect(0,0,854,480);
    else { ctx.fillStyle="#060606"; ctx.fillRect(0,0,854,480); }
    tubes.begin(854,480);
    projected.forEach((p,i)=>tubes.segment(p,projected[(i+1)%points.length],Math.max(.55,scale*points[i][3]*(paper ? 1.65 : 1)),paper ? undefined : [222,220,214]));
    tubes.paint(ctx);
  }
  KnotTubes.orbit(canvas,()=>view,()=>{
    canvas.classList.add("inspecting");draw();
  });
  function reset(){canvas.classList.remove("inspecting");view.yaw=0;view.pitch=-.22;}
  canvas.addEventListener("dblclick",()=>{reset(); if(paper)draw();});
  reset.draw=draw;
  return reset;
};
