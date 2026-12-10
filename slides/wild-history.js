(() => {
  const clamp = t => Math.max(0, Math.min(1, t));
  const smooth = t => t * t * (3 - 2 * t);

  // Trace the supplied diagram in its own image coordinates. Each open
  // trefoil joins the next along the upper strand; z lifts the overpasses.
  function chain() {
    const pts=[];
    const stroke=2.15;
    function cubic(a,b,c,d,radius) {
      const length=[a,b,c].reduce((sum,p,i)=>{
        const q=[b,c,d][i];
        return sum+Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]);
      },0);
      const steps=Math.max(6,Math.ceil(length/2));
      for(let i=0;i<steps;i++){
        const t=i/steps,u=1-t;
        const p=a.map((v,k)=>u**3*v+3*u*u*t*b[k]+3*u*t*t*c[k]+t**3*d[k]);
        pts.push([p[0]-349,p[1]-161,p[2],radius(t)]);
      }
    }
    // The six passages through three crossings alternate over and under.
    const arcs=[
      [[0,0,0],[18,0,2],[33,3,6],[48,-4,6]],
      [[48,-4,6],[60,-8,5],[74,-21,-7],[89,-31,-7]],
      [[89,-31,-7],[114,-49,-2],[133,-35,6],[118,-2,8]],
      [[118,-2,8],[105,27,4],[65,31,-4],[48,4,-7]],
      [[48,4,-7],[34,-24,-5],[51,-42,3],[74,-27,8]],
      [[74,-27,8],[88,-17,9],[105,-5,-6],[118,-2,-7]],
      [[118,-2,-7],[124,0,-4],[129,2,0],[134,2,0]]
    ];
    // In the first diagram the left crossing is at (207,63), the middle
    // at (242,44), and the right at (282,64).
    const copies=[[162,65,1],[300,65,.53],[376,61.5,.34],[429,58.5,.255]];
    let [x,y,size]=copies.at(-1);
    while(size>.00035){
      x+=150*size; y-=2.2*size; size*=.55;
      copies.push([x,y,size]);
    }
    let end=null, endRadius=stroke;
    for(const [x,y,size] of copies){
      const start=[x,y,0], radius=stroke*Math.min(1,2.5*size);
      if(end){
        const dx=(x-end[0])/3;
        cubic(end,[end[0]+dx,end[1],0],[x-dx,y,0],start,
          t=>endRadius+(radius-endRadius)*smooth(t));
      }
      for(const arc of arcs){
        const [a,b,c,d]=arc.map(([u,v,w])=>[x+u*size,y+v*size,w*size]);
        cubic(a,b,c,d,()=>radius);
        end=d;
      }
      endRadius=radius;
    }
    // Follow the broad return arc back to the initial tangent. Ease the
    // strand radius out of the accumulation point to keep its tip continuous.
    const right=[568,77,0], foot=[334,295,0], left=[109,132,0];
    cubic(end,[end[0]+14,end[1],0],[548,56,0],right,t=>endRadius+(stroke-endRadius)*smooth(t));
    cubic(right,[627,128,6],[565,294,4],foot,()=>stroke);
    cubic(foot,[223,297,4],[109,234,2],left,()=>stroke);
    cubic(left,[109,92,0],[130,65,0],[162,65,0],()=>stroke);
    return pts;
  }

  window.DeckWidgets.wild = slide => {
    const canvas=slide.querySelector(".history-knot"), ctx=canvas.getContext("2d");
    const cap=slide.querySelector(".history-caption"), surface=KnotTubes.surface(ctx);
    const views=[{yaw:0,pitch:0},{yaw:0,pitch:0}];
    const foxCanvas=slide.querySelector(".history-fox");
    const fox=window.slipModel(foxCanvas,{paper:true});
    const shellCanvas=slide.querySelector(".shell-view");
    const shellText=slide.querySelector(".shell-say"), shellChain=slide.querySelector(".shell-chain");
    const shells=window.wildPointShells(slide);
    const chainPoints=chain(), recursive=window.referenceTrefoil();
    const captions=["An infinite sum of trefoils, with one wild point.","Fox’s wild slip knot",
      "Start with a trefoil.","Insert smaller trefoils along the strand.","Repeat along the new strand.",
      "Three finite stages of a knot that is wild everywhere in the limit."];
    let stage=0, figure=0, points=chainPoints, raf=0;
    canvas.addEventListener("diagramzoom",draw);
    function draw(){
      if(canvas.hidden)return;
      const w=840,h=660;
      diagramZoom.frame(ctx,w,h);
      const {yaw,pitch}=views[figure], rot=KnotTubes.camera(yaw,pitch);
      const scale=figure===0 ? 1.56 : 2.0;
      const projected=points.map(p=>{
        const [x,y,z]=rot(figure===1 ? [p[0]-124,p[1]-134,p[2]] : p);
        return [w/2+scale*x,h/2+scale*y,scale*z];
      });
      ctx.clearRect(0,0,w,h);surface.begin(w,h);
      if(figure===0){
        const mask=projected.map(([x,y,z],i)=>[x,y,z-3.2*points[i][3]]);
        mask.forEach((p,i)=>surface.segment(p,mask[(i+1)%mask.length],2.8*points[i][3],undefined,0));
      }
      if(figure===1){
        // A transparent, recessed tube opens the small gaps on underpasses
        // used in the reference. Its own centerline still draws at full width.
        const gap=stage===2 ? 8 : stage===3 ? 3.7 : 1.35;
        const radius=1.65+gap;
        const mask=projected.map(([x,y,z])=>[x,y,z-radius-1]);
        mask.forEach((p,i)=>surface.segment(p,mask[(i+1)%mask.length],radius,undefined,0));
      }
      projected.forEach((p,i)=>{
        if(figure===0)surface.segment(p,projected[(i+1)%points.length],points[i][3],[43,42,53]);
        else {
          const shade=clamp((5-points[i][2])/19);
          surface.segment(p,projected[(i+1)%points.length],1.65,[31+134*shade,30+123*shade,107+86*shade]);
        }
      });
      surface.paint(ctx);
    }
    KnotTubes.orbit(canvas,()=>views[figure],draw);
    function show(k,animate=false,forPrint=false){
      cancelAnimationFrame(raf);
      shells.stop();
      const previous=stage;
      stage=k;
      for(const row of slide.querySelectorAll(".timeline tr")) row.hidden=+row.dataset.step>k;
      const shellStage=k>=6;
      canvas.hidden=k===1 || shellStage;
      foxCanvas.hidden=k!==1;
      shellCanvas.hidden=shellText.hidden=shellChain.hidden=!shellStage;
      cap.hidden=shellStage;
      if(shellStage){
        shells.show(k-6,!animate || k===6 || matchMedia("(prefers-reduced-motion: reduce)").matches,forPrint);
        return;
      }
      cap.textContent=captions[k];
      if(k===1){fox.draw();return;}
      const nextFigure=k===0?0:1;
      if(nextFigure!==figure)diagramZoom.reset(canvas);
      figure=nextFigure;
      canvas.setAttribute("aria-label",captions[k]+" Drag to rotate.");
      const moving=animate && k>previous && (k===3 || k===4) && !matchMedia("(prefers-reduced-motion: reduce)").matches;
      const start=performance.now();
      function frame(now){
        const t=moving?clamp((now-start)/1100):1;
        points=k===0?chainPoints:recursive(Math.min(k-2,2),smooth(t));
        draw();
        if(t<1)raf=requestAnimationFrame(frame);
      }
      frame(start);
    }
    return {
      enter(){fox();shells.reset();show(0);},
      leave(){cancelAnimationFrame(raf);shells.stop();},
      next(){if(stage===9)return false;show(stage+1,true);return true;},
      previous(){if(!stage)return false;show(stage-1);return true;},
      print(){const saved=stage;show(9,false,true);addEventListener("afterprint",()=>show(saved),{once:true});}
    };
  };
})();
