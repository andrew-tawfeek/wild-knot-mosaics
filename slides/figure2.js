// Slide 5. The recorded moves act on one 2×2 or 3×3 tangle at a time.
// Between moves a strip of straight-through tiles can stretch or contract.
window.DeckWidgets.sage = function (slide) {
  const L = window.Lens, data = window.Figure2Moves;
  const svg = slide.querySelector(".mosaic"), caption = slide.querySelector(".facts");
  const controls = slide.querySelector(".move-controls"), toggle = controls.querySelector(".toggle");
  const speed = controls.querySelector("select");
  const red = "#c63428", paper = "#fffdf8", gold = "#f6de93";
  const number = x => +x.toFixed(5);
  const decode = key => key.split("_").map(row => Array.from(row, c => parseInt(c,16)));
  const tilePath = (tile, a, b) => {
    const point = t => L.arcPoint(a,b,t).map(number).join(" ");
    if (L.isCross(tile) && !L.ARCS[tile][0].includes(a)) {
      return `M${point(0)}L${point(.35)}M${point(.65)}L${point(1)}`;
    }
    if (L.OPP[a] === b) return `M${point(0)}L${point(1)}`;
    const mid = L.arcPoint(a,b,.5), start = L.MID[a], end = L.MID[b];
    const cross = (mid[0]-start[0])*(end[1]-start[1])-(mid[1]-start[1])*(end[0]-start[0]);
    return `M${point(0)}A.5 .5 0 0 ${cross>0 ? 1 : 0} ${point(1)}`;
  };
  svg.innerHTML = '<defs>' + Array.from({length:11},(_,t) =>
    `<path id="f2-t${t}" d="${L.ARCS[t].map(([a,b])=>tilePath(t,a,b)).join("")}"/>`).join("") +
    '</defs><g class="stage-art"></g>';
  const art = svg.querySelector(".stage-art");
  const tile = (t,x,y) => t ? `<use href="#f2-t${t}" x="${x}" y="${y}"/>` : "";
  const lineStyle = `fill="none" stroke="${red}" stroke-width=".093" stroke-linecap="round" stroke-linejoin="round"`;
  const gridStyle = 'fill="none" stroke="#c8c3b9" stroke-width=".017"';
  const port = (t,d) => L.ARCS[t].some(arc=>arc.includes(d));
  function layout(M) {
    const h=M.length, w=M[0].length, unit=.976/Math.max(h,w);
    return {h,w,unit,x:(1-w*unit)/2,y:(1-h*unit)/2};
  }
  function gridlines(w,h) {
    let path="";
    for(let r=0;r<=h;r++) path+=`M0 ${r}h${w}`;
    for(let c=0;c<=w;c++) path+=`M${c} 0v${h}`;
    return path;
  }
  function picture(M, box) {
    const b=layout(M);
    let pieces="", marks="";
    M.forEach((row,r)=>row.forEach((t,c)=>{
      if(!box || r<box.r || c<box.c || r>=box.r+box.w || c>=box.c+box.w) pieces+=tile(t,c,r);
    }));
    let overlay="";
    if(box) {
      marks+=`<rect x="${box.c}" y="${box.r}" width="${box.w}" height="${box.w}" fill="${gold}" fill-opacity=".66"/>`;
      overlay=`<g transform="translate(${box.c} ${box.r})"><rect width="${box.w}" height="${box.w}" fill="none" stroke="#a5391a" stroke-width=".04"/><path class="moving-strands" ${lineStyle}/></g>`;
    }
    return `<g transform="translate(${b.x} ${b.y}) scale(${b.unit})"><rect width="${b.w}" height="${b.h}" fill="${paper}"/>${marks}<path ${gridStyle} d="${gridlines(b.w,b.h)}"/><g ${lineStyle}>${pieces}</g>${overlay}</g>`;
  }

  // Trace each open arc from the same boundary port in both versions of the
  // window. A crossing height determines which strand gets the visible gap.
  function tangles(M) {
    const n=M.length, seen=new Set(), arcs=[];
    for(let side=0;side<4;side++) for(let j=0;j<n;j++) {
      let r=[0,j,n-1,j][side], c=[j,n-1,j,0][side], d=L.SIDES[side];
      if(!port(M[r][c],d) || seen.has([r,c,d].join())) continue;
      const points=[];
      while(r>=0 && c>=0 && r<n && c<n) {
        const t=M[r][c], pair=L.ARCS[t].find(a=>a.includes(d));
        const end=pair[0]===d ? pair[1] : pair[0];
        seen.add([r,c,d].join());seen.add([r,c,end].join());
        const z=L.isCross(t) ? (pair===L.ARCS[t][0]?1:-1) : 0;
        for(let k=points.length?1:0;k<=12;k++) {
          const f=k/12, [x,y]=L.arcPoint(d,end,f);
          points.push([x+c,y+r,z*Math.sin(Math.PI*f)**2]);
        }
        if(end==="N")r--; if(end==="S")r++; if(end==="W")c--; if(end==="E")c++;
        d=L.OPP[end];
      }
      arcs.push(points);
    }
    return arcs;
  }
  function resample(path,count) {
    const lengths=[0];
    for(let i=1;i<path.length;i++) lengths.push(lengths[i-1]+Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]));
    let j=0;
    return Array.from({length:count},(_,i)=>{
      const s=lengths.at(-1)*i/(count-1);
      while(j+2<path.length && lengths[j+1]<s)j++;
      const f=(s-lengths[j])/(lengths[j+1]-lengths[j]);
      return path[j].map((v,k)=>v+(path[j+1][k]-v)*f);
    });
  }
  function morphPaths(arcs,t) {
    const segments=[];
    for(const [a,b] of arcs) {
      const points=a.map((p,i)=>p.map((v,j)=>v+t*(b[i][j]-v)));
      segments.push({points,holes:[],lengths:[0]});
    }
    for(const s of segments) for(let i=1;i<s.points.length;i++) {
      const p=s.points[i-1],q=s.points[i];
      s.lengths.push(s.lengths[i-1]+Math.hypot(q[0]-p[0],q[1]-p[1]));
    }
    for(let a=0;a<segments.length;a++) for(let b=a;b<segments.length;b++) {
      const A=segments[a],B=segments[b];
      for(let i=1;i<A.points.length;i++) for(let j=a===b?i+2:1;j<B.points.length;j++) {
        const p=A.points[i-1],q=B.points[j-1],u=A.points[i],v=B.points[j];
        const ux=u[0]-p[0],uy=u[1]-p[1],vx=v[0]-q[0],vy=v[1]-q[1];
        const det=ux*vy-uy*vx;if(Math.abs(det)<1e-9)continue;
        const dx=q[0]-p[0],dy=q[1]-p[1],f=(dx*vy-dy*vx)/det,g=(dx*uy-dy*ux)/det;
        if(f<0||f>1||g<0||g>1)continue;
        const under=p[2]+f*(u[2]-p[2]) < q[2]+g*(v[2]-q[2]);
        const s=under?A:B,k=under?i:j,h=under?f:g;
        s.holes.push(s.lengths[k-1]+h*(s.lengths[k]-s.lengths[k-1]));
      }
    }
    let d="";
    for(const {points,holes,lengths} of segments) {
      let pen=false;
      for(let i=0;i<points.length;i++) {
        if(holes.some(h=>Math.abs(lengths[i]-h)<.145)){pen=false;continue;}
        d+=(pen?"L":"M")+number(points[i][0])+" "+number(points[i][1]);pen=true;
      }
    }
    return d;
  }

  const mix=(a,b,t)=>a+(b-a)*t;
  function anchors(M) {
    const rows=M.flatMap((row,i)=>row.some(t=>t!==0&&t!==6)?[i]:[]);
    const cols=M[0].flatMap((_,j)=>M.some(row=>row[j]!==0&&row[j]!==5)?[j]:[]);
    return {rows,cols};
  }
  // Strip insertion is a change in the spacing of parallel grid lines. Match
  // the remaining rows and columns so every crossing travels continuously.
  function regrid(A,B) {
    const a=layout(A),b=layout(B),from=anchors(A),to=anchors(B);
    function axis(ids,offset,unit){return ids.map(i=>offset+(i+.5)*unit);}
    const ax=axis(from.cols,a.x,a.unit),ay=axis(from.rows,a.y,a.unit);
    const bx=axis(to.cols,b.x,b.unit),by=axis(to.rows,b.y,b.unit);
    const grid=(m,alpha)=>`<g opacity="${alpha}" transform="translate(${m.x} ${m.y}) scale(${m.unit})"><path ${gridStyle} d="${gridlines(m.w,m.h)}"/></g>`;
    return t=>{
      const unit=mix(a.unit,b.unit,t);
      const xs=ax.map((v,i)=>mix(v,bx[i],t)),ys=ay.map((v,i)=>mix(v,by[i],t));
      let curves="",links="";
      for(let i=0;i<ys.length;i++)for(let j=0;j<xs.length;j++){
        const v=A[from.rows[i]][from.cols[j]],x=xs[j],y=ys[i];
        if(!v)continue;
        curves+=`<use href="#f2-t${v}" transform="translate(${x/unit-.5} ${y/unit-.5})"/>`;
        if(port(v,"E") && xs[j+1]-x>unit*1.001)links+=`M${x/unit+.5} ${y/unit}H${xs[j+1]/unit-.5}`;
        if(port(v,"S") && ys[i+1]-y>unit*1.001)links+=`M${x/unit} ${y/unit+.5}V${ys[i+1]/unit-.5}`;
      }
      art.innerHTML=`<rect x="${mix(a.x,b.x,t)}" y="${mix(a.y,b.y,t)}" width="${mix(a.w*a.unit,b.w*b.unit,t)}" height="${mix(a.h*a.unit,b.h*b.unit,t)}" fill="${paper}"/>${grid(a,1-t)}${grid(b,t)}<g transform="scale(${unit})" ${lineStyle}>${curves}<path d="${links}"/></g>`;
    };
  }
  function key(M){return M.map(row=>row.map(v=>v.toString(16)).join("")).join("_");}
  function timeline() {
    let prior=data.boards[0];const events=[];
    for(const [idx,[pre,r,c,tiles,type]] of data.moves.entries()){
      const M=decode(pre),w=Math.sqrt(tiles.length);
      if(prior!==pre)events.push({kind:"grid",from:prior,to:pre,idx,weight:.35});
      for(let i=0;i<tiles.length;i++)M[r+Math.floor(i/w)][c+i%w]=parseInt(tiles[i],16);
      prior=key(M);events.push({kind:"move",pre,post:prior,r,c,w,idx,type,weight:type==="P"?1:3});
    }
    if(prior!==data.boards[1])events.push({kind:"grid",from:prior,to:data.boards[1],idx:data.moves.length-1,weight:.35});
    let time=0;
    for(const e of events){e.start=time;time+=e.weight;e.end=time;}
    return {events,total:time};
  }
  const plan=timeline();
  const names={P:"Planar isotopy",I:"Reidemeister I",II:"Reidemeister II",III:"Reidemeister III"};
  let stage=0,playing=false,paused=false,raf=0,elapsed=0,last=0,active=-1,painter=null;
  function show(i) {
    cancelAnimationFrame(raf);playing=false;paused=false;stage=i;controls.hidden=true;
    const M=decode(data.boards[i]);
    art.innerHTML=picture(M,null);
    const n=M.length,crossings=M.flat().filter(L.isCross).length;
    caption.textContent=i===1?"Minimum mosaic size of 5₂ knot":`5₂ · ${n} × ${n} mosaic · ${crossings} crossings`;
    svg.setAttribute("aria-label",caption.textContent);
  }
  function paint() {
    let index=active<0?0:active;
    while(index+1<plan.events.length && plan.events[index].end<=elapsed)index++;
    const e=plan.events[index];
    if(active!==index){
      active=index;
      if(e.kind==="grid")painter=regrid(decode(e.from),decode(e.to));
      else{
        const M=decode(e.pre),N=decode(e.post);
        const local=m=>m.slice(e.r,e.r+e.w).map(row=>row.slice(e.c,e.c+e.w));
        const from=tangles(local(M)),to=tangles(local(N));
        const arcs=from.map((a,i)=>{const n=Math.max(a.length,to[i].length,32)+1;return [resample(a,n),resample(to[i],n)];});
        art.innerHTML=picture(M,e);
        const path=art.querySelector(".moving-strands");
        painter=t=>path.setAttribute("d",morphPaths(arcs,Math.max(0,Math.min(1,(t-.12)/.76))));
      }
      const name=e.kind==="grid"?"Adjust grid spacing":names[e.type];
      caption.textContent=`${name} · ${e.idx+1} / ${data.moves.length}`;
    }
    const t=Math.max(0,Math.min(1,(elapsed-e.start)/e.weight));
    painter(t*t*(3-2*t));
  }
  function frame(now) {
    if(!playing||paused)return;
    // Keep the first move readable, then play the longer certificate at talk speed.
    const event=plan.events[Math.max(active,0)];
    const duration=speed.value==="1" ? (event.idx===0 ? 320 : Math.max(28,17000/plan.total)) : 420;
    // Even on a slow projector, present the intermediate strand position for
    // every rewrite before advancing to the next window.
    const midpoint=(event.start+event.end)/2;
    const limit=event.kind==="move" && elapsed<midpoint ? midpoint : event.end;
    elapsed=Math.min(limit,elapsed+Math.min(80,now-last)/duration);
    last=now;
    if(elapsed>=plan.total){show(stage+1);return;}
    paint();raf=requestAnimationFrame(frame);
  }
  function start() {
    if(matchMedia("(prefers-reduced-motion: reduce)").matches){show(stage+1);return;}
    playing=true;paused=false;active=-1;elapsed=0;last=performance.now();
    controls.hidden=false;toggle.textContent="Pause";svg.setAttribute("aria-label","Animated mosaic moves for the 5₂ knot");
    paint();raf=requestAnimationFrame(frame);
  }
  toggle.onclick=()=>{
    paused=!paused;toggle.textContent=paused?"Play":"Pause";
    cancelAnimationFrame(raf);if(!paused){last=performance.now();raf=requestAnimationFrame(frame);}
  };
  controls.querySelector(".one-move").onclick=()=>{
    paused=true;toggle.textContent="Play";cancelAnimationFrame(raf);
    const now=plan.events[active],end=plan.events.find(e=>e.idx===now.idx&&e.kind!=="grid");
    if(end && elapsed<end.end-.0002)elapsed=end.end-.0001;
    else{
      const following=plan.events.find(e=>e.idx>now.idx&&e.kind!=="grid");
      if(!following){show(stage+1);return;}elapsed=following.end-.0001;
    }
    paint();
  };
  return {
    enter(){show(0);}, leave(){show(0);},
    next(){if(playing){show(stage+1);return true;}if(stage===0){start();return true;}return false;},
    previous(){if(playing){show(stage);return true;}if(stage){show(stage-1);return true;}return false;},
    print(){
      const saved=stage,wasPlaying=playing,wasPaused=paused,savedTime=elapsed;
      show(1);
      addEventListener("afterprint",()=>{
        show(saved);
        if(wasPlaying){start();if(playing){elapsed=savedTime;paused=wasPaused;active=-1;toggle.textContent=paused?"Play":"Pause";paint();}}
      },{once:true});
    }
  };
};
