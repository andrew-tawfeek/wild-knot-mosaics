// Presenter-driven illustration of the checked routes in channel-model.js.
window.DeckWidgets.channel = function (slide) {
  const m=ChannelModel, board=slide.querySelector(".adapter-board");
  const ctx=board.getContext("2d"), w=680,h=445;
  const topColor="#f3a950", bottomColor="#7cc8f1", ink="#f3f0df";
  const before=m.traces(1),rewritten=m.traces(2),lifted=m.traces(3);
  const gap=m.liftGap(rewritten);
  const route=gap>=m.clearance ? m.routeC(lifted) : [];
  const length=route.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-route[i][0],p[1]-route[i][1]),0);
  const blocked=m.routeC(before).length===0;
  const stages=[
    ["One net left to route", "C must stay on the bottom layer. The two keepouts leave one passage, and B’s underpass blocks it from side to side.", blocked?"Bottom-layer search: no path for C":"C has a route"],
    ["Find the conflicting tiles", "B uses two vias to pass under A. Moving B straight to the top would short the two nets at the marked crossings.", "2 crossings inside the four-tile window"],
    ["Make room on top", "A Reidemeister II move separates A and B inside the window. B can now share the top layer with A.", "Top-layer edge clearance: "+gap.toFixed(3)+" mm · "+m.clearance.toFixed(2)+" mm required"],
    ["Finish the third net", "Move B onto the top layer and remove its two vias. The router can now connect C straight through the passage on the bottom.", "C routed: "+length+" mm on the bottom layer"]
  ];
  const view={yaw:0,pitch:0}, reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let stage=0, position=0, raf=0, bottomOnly=false;
  function stroke(ctx,points,color,width) {
    ctx.beginPath(); points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    ctx.lineJoin="round";ctx.lineCap="round";ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  function circle(ctx,x,y,r,fill) {
    ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=fill;ctx.fill();
  }
  const clamp=x=>Math.max(0,Math.min(1,x));
  const zTop=1.05,zBottom=-1.05;
  function draw(){
    // In the last build the span goes up first, then the router draws C.
    const lift=clamp((position-2)/.52), routed=clamp((position-2.52)/.48);
    const t=m.traces(Math.min(position,2)+lift);
    const zSpan=zBottom+(zTop-zBottom)*lift;
    diagramZoom.frame(ctx,w,h,2);
    ctx.save();ctx.resetTransform();ctx.clearRect(0,0,board.width,board.height);ctx.restore();
    const rot=KnotTubes.camera(view.yaw,view.pitch);
    const ex=rot([1,0,0]),ey=rot([0,1,0]),ez=rot([0,0,1]);
    const extent=k=>7*Math.abs(ex[k])+5*Math.abs(ey[k])+zTop*Math.abs(ez[k]);
    const scale=Math.min(44,(w/2-12)/extent(0),(h/2-12)/extent(1));
    const project=(x,y,z)=>{const [u,v]=rot([x-7,y-5,z]);return [w/2+scale*u,h/2+scale*v];};
    function onPlane(z,fn){
      ctx.save();ctx.transform(scale*ex[0],scale*ex[1],scale*ey[0],scale*ey[1],...project(0,0,z));
      fn();ctx.restore();
    }
    function label(x,y,text,align="center"){
      ctx.font="bold .38px Arial";ctx.textAlign=align;ctx.fillStyle=ink;
      ctx.fillText(text,x,y);
    }
    function pad([x,y],net){
      circle(ctx,x,y,m.padRadius,"#eed49a");
      label(x+.57,y+.13,net,"left");
    }
    function substrate(back){
      ctx.beginPath();ctx.roundRect(0,0,m.width,m.height,.20);
      ctx.fillStyle=back?"rgba(35,80,70,.83)":"rgba(48,100,72,.19)";ctx.fill();
      ctx.lineWidth=.035;ctx.strokeStyle=back?"#77978b":"#a8c6b4";ctx.stroke();
    }
    function keepout([x,y,X,Y]){
      ctx.save();ctx.beginPath();ctx.rect(x,y,X-x,Y-y);ctx.clip();
      ctx.fillStyle="rgba(179,139,94,.18)";ctx.fillRect(x,y,X-x,Y-y);
      for(let i=x-(Y-y);i<X;i+=.4)stroke(ctx,[[i,Y],[i+Y-y,y]],"rgba(224,192,140,.30)",.025);
      ctx.restore();ctx.strokeStyle="#ad9976";ctx.lineWidth=.035;ctx.strokeRect(x,y,X-x,Y-y);
      label((x+X)/2,y+.66,"KEEPOUT");
    }
    function grid(){
      const alpha=clamp(position);
      ctx.strokeStyle='rgba(199,220,201,'+(alpha*.25)+')';ctx.lineWidth=.017;ctx.beginPath();
      for(let x=.5;x<m.width;x++){ctx.moveTo(x,0);ctx.lineTo(x,m.height);}
      for(let y=.5;y<m.height;y++){ctx.moveTo(0,y);ctx.lineTo(m.width,y);}
      ctx.stroke();
    }
    function drawBottom(){
      substrate(true);m.keepouts.forEach(keepout);
      const [a,b]=m.pads.C;
      ctx.save();ctx.setLineDash([.12,.19]);stroke(ctx,[a,b],"#d8d4a5",.048);ctx.restore();
      if(routed>0 && route.length){
        const cursor=(route.length-1)*routed, whole=Math.floor(cursor);
        const path=route.slice(0,whole+1);
        if(whole<route.length-1)path.push(route[whole].map((v,k)=>v+(route[whole+1][k]-v)*(cursor-whole)));
        stroke(ctx,path,bottomColor,2*m.traceRadius);
      }
      m.pads.C.forEach(p=>pad(p,"C"));
    }
    function drawSpan(){
      stroke(ctx,t.B, lift===1?topColor:bottomColor,2*m.traceRadius);
      if(lift<1)for(const [x,y] of m.vias){
        circle(ctx,x,y,m.viaRadius,"#dbc18b");circle(ctx,x,y,.12,"#17332b");
      }
    }
    function drawTop(){
      substrate(false);grid();
      stroke(ctx,t.A,"#204c39",.34);stroke(ctx,t.A,topColor,2*m.traceRadius);
      for(let i=0;i<2;i++)stroke(ctx,[m.pads.B[i],m.vias[i]],topColor,2*m.traceRadius);
      if(lift===1)drawSpan();
      if(lift<1)for(const [x,y] of m.vias){
        circle(ctx,x,y,m.viaRadius,"#dbc18b");circle(ctx,x,y,.12,"#17332b");
      }
      for(const net of ["A","B"])m.pads[net].forEach(([x,y])=>{
        circle(ctx,x,y,m.padRadius,"#eed49a");
        label(x+(x<7?-.65:.65),y+.12,net);
      });
      if(position>0 && position<3){
        ctx.save();ctx.globalAlpha=Math.min(clamp(position),clamp(3-position));
        ctx.setLineDash([.16,.09]);ctx.strokeStyle="#ffe3a3";ctx.lineWidth=.045;
        ctx.strokeRect(5.5,3.5,2,2);ctx.restore();
      }
    }
    function barrels(){
      if(lift<1)for(const [x,y] of m.vias)stroke(ctx,[project(x,y,zSpan),project(x,y,zTop)],"#d4b579",.27*scale);
    }
    if(bottomOnly){
      onPlane(zBottom,drawBottom);
      if(lift===0)onPlane(zBottom,drawSpan);
    }else if(ez[2]>=0){
      onPlane(zBottom,drawBottom);
      if(lift<1)onPlane(zSpan,drawSpan);
      barrels();onPlane(zTop,drawTop);
    }else{
      onPlane(zTop,drawTop);barrels();onPlane(zBottom,drawBottom);
      if(lift<1)onPlane(zSpan,drawSpan);
    }
    slide.querySelector(".bottom-view").setAttribute("aria-pressed",String(bottomOnly));
    slide.querySelector(".channel-score").textContent=(routed===1 && route.length?"3":"2")+" / 3 nets routed";
    slide.querySelector(".channel-vias").textContent=(lift===1?0:m.vias.length)+" vias";
  }
  function camera(yaw,pitch){bottomOnly=false;view.yaw=yaw;view.pitch=pitch;draw();}
  KnotTubes.orbit(board,()=>view,draw);
  board.addEventListener("diagramzoom",draw);
  slide.querySelector(".layer-view").onclick=()=>camera(-.32,.96);
  slide.querySelector(".plan-view").onclick=()=>camera(0,0);
  slide.querySelector(".bottom-view").onclick=()=>{bottomOnly=!bottomOnly;draw();};
  board.addEventListener("dblclick",()=>{diagramZoom.reset(slide);camera(0,0);});
  function show(k,instant=false) {
    cancelAnimationFrame(raf);stage=k;
    const [heading,text,caption]=stages[k];
    slide.querySelector(".adapter-stage").textContent=heading;
    slide.querySelector(".adapter-say").textContent=text;
    slide.querySelector(".channel-result").textContent=caption;
    const from=position,start=performance.now(),duration=1200*Math.abs(k-from);
    if(instant||reduced.matches||duration===0){position=k;draw();return;}
    function tick(now){
      const t=Math.min(1,(now-start)/duration);position=from+(k-from)*t*t*(3-2*t);draw();
      if(t<1)raf=requestAnimationFrame(tick);
    }
    raf=requestAnimationFrame(tick);
  }
  return {
    enter(){bottomOnly=false;view.yaw=0;view.pitch=0;show(0,true);},
    leave(){cancelAnimationFrame(raf);},
    next(){if(stage===3)return false;show(stage+1);return true;},
    previous(){if(!stage)return false;show(stage-1);return true;},
    print(){bottomOnly=false;view.yaw=0;view.pitch=0;show(3,true);}
  };
};
