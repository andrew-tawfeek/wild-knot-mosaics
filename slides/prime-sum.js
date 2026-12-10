// Remove a crossing-free outer arc of each diagram. Pair the remaining four
// endpoints across the gap to form one component, then cap each side separately.
window.primeSum = function (slide) {
  const factor = (crossings, side) => {
    const curve = KnotTubes.smoothLoop(window.knotAtlas.find(entry => entry[2] === crossings)[4]);
    const outward = curve.map(([x]) => side*x);
    const edge = Math.max(...outward);
    let first = outward.indexOf(edge), last = first;
    const next = i => (i+1)%curve.length;
    while (outward[first] > edge-5) first = (first+curve.length-1)%curve.length;
    while (outward[last] > edge-5) last = next(last);
    const ends = [curve[first],curve[last]].sort((a,b) => a[1]-b[1]);
    const centerY = (ends[0][1]+ends[1][1])/2;
    const point = ([x,y,z]) => [1.48*x,1.48*(y-centerY),1.48*z];
    const strand=[];
    for (let i=last;i!==first;i=next(i)) strand.push(point(curve[i]));
    strand.push(point(curve[first]));
    const tangents=ends.map(end=>{
      const i=end===curve[first]?first:last;
      const neighbor=curve[(i+(i===first?-1:1)+curve.length)%curve.length];
      const length=Math.hypot(...end.map((v,k)=>v-neighbor[k]));
      return end.map((v,k)=>(v-neighbor[k])/length);
    });
    return {strand,ends:ends.map(point),tangents};
  };
  const factors = [factor(3,1),factor(4,-1)];
  const canvas=slide.querySelector("canvas"), ctx=canvas.getContext("2d");
  const tubes=KnotTubes.surface(ctx);
  const views=[{yaw:0,pitch:0},{yaw:0,pitch:0}];
  const joinedView={yaw:0,pitch:0};
  const revealTime=3.4;
  let currentTime=0;
  KnotTubes.orbit(canvas,e=>{
    if (currentTime<revealTime) return joinedView;
    const rect=diagramZoom.sourceRect(canvas);
    return views[Number(e.clientX>rect.left+rect.width/2)];
  },()=>draw(currentTime));
  const cut=slide.querySelector(".cut-mark");
  const labels = slide.querySelector(".factor-labels"), theorem = slide.querySelector(".factor-theorem");
  const smooth = x => {
    x=Math.min(1,Math.max(0,x)); return x*x*(3-2*x);
  };
  const mix = (a,b,t) => a+(b-a)*t;
  let raf=0, played=false;
  canvas.addEventListener("diagramzoom",()=>draw(currentTime));
  function draw(seconds) {
    diagramZoom.frame(ctx,1140,340);
    const reveal=smooth(seconds/revealTime);
    const splitTime=Math.max(0,seconds-revealTime);
    const apart=smooth(splitTime/3), close=smooth((splitTime-4.5)/2.3);
    const fold=1-reveal;
    const camera=KnotTubes.camera(fold*(.80+joinedView.yaw),fold*(-.18+joinedView.pitch));
    // Apply the same reversible spatial shears to the strand and both bridges.
    // Height separates the extra projected crossings as the diagram unfolds.
    function pose(p) {
      if (!fold) return p;
      const y=p[1]-152, x=p[0]-570+fold*50*Math.sin(y/70);
      const z=p[2]+fold*(-83*Math.sin(x/91+.22)*Math.cos(y/175)+.26*y);
      const [u,v,w]=camera([x,y,z]);
      const twist=fold*(.65*Math.exp(-(u*u+v*v)/11000)-.30);
      const cs=Math.cos(twist), sn=Math.sin(twist);
      return [570+(u*cs-v*sn)*(1+.20*fold),152+20*fold+(u*sn+v*cs)*(1-.22*fold),w];
    }
    const centers=[mix(465,320,apart),mix(675,820,apart)];
    currentTime=seconds;
    tubes.begin(1140,340);
    ctx.clearRect(0,0,1140,340);
    factors.forEach(({strand,ends,tangents},i)=>{
      const rotate=KnotTubes.camera(views[i].yaw,views[i].pitch);
      const project=p=>{
        const [x,y,z]=rotate(p);
        return [centers[i]+x,152+y,z];
      };
      const pts=strand.map(p=>pose(project(p)));
      for(let j=1;j<pts.length;j++) tubes.segment(pts[j-1],pts[j],5.5);
      const sign=i===0?1:-1;
      const capX=(ends[0][0]+ends[1][0])/2+sign*23;
      ends.forEach((end,j)=>{
        const a=project(end), tangent=tangents[j];
        const b=project(end.map((v,k)=>v+tangent[k]*19));
        const bridgeY=j===0?113:191;
        const tip=project([capX,0,0]), capHandle=project([capX,end[1]*.65,0]);
        const d=tip.map((v,k)=>mix([570,bridgeY,0][k],v,close));
        const c=capHandle.map((v,k)=>mix([mix(570,a[0],.32),bridgeY,0][k],v,close));
        let last=pose(a);
        for(let step=1;step<=30;step++) {
          const t=step/30,u=1-t;
          const p=a.map((v,k)=>u**3*v+3*u*u*t*b[k]+3*u*t*t*c[k]+t**3*d[k]);
          const next=pose(p);
          tubes.segment(last,next,5.5); last=next;
        }
      });
    });
    tubes.paint(ctx);
    cut.style.opacity=smooth((splitTime-3)/.45)*(1-smooth((splitTime-4.55)/.55));
    labels.style.opacity=smooth((splitTime-6.8)/.6);
    theorem.style.opacity=smooth((splitTime-7.5)/.8);
  }
  return {
    reset() { cancelAnimationFrame(raf); played=false; [joinedView,...views].forEach(v=>{v.yaw=0;v.pitch=0;}); draw(0); },
    stop() { cancelAnimationFrame(raf); },
    play() {
      if (played) return;
      played=true;
      const start=performance.now();
      function frame(now) {
        const seconds=(now-start)/1000;
        draw(seconds);
        if (seconds<revealTime+8.4) raf=requestAnimationFrame(frame);
      }
      raf=requestAnimationFrame(frame);
    }
  };
};
