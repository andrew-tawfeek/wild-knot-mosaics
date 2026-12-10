// Orthographic copper layers. Each disk owns its camera so dragging one leaves the other in place.
window.padDisks = function (slide) {
  const orange = "#e8a04c", blue = "#6fb1d6", ink = "#ece8dd", muted = "#a9b9b0";
  let stage = 0;
  const models = Array.from(slide.querySelectorAll(".pad-disks canvas"), (canvas, index) => {
    const alternating = index === 1, view = { yaw: 0, pitch: 0 };
    const ctx = canvas.getContext("2d");
    function draw() {
      diagramZoom.frame(ctx, 280, 282, 2);
      ctx.save(); ctx.resetTransform(); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.restore();
      const rotate = KnotTubes.camera(view.yaw, view.pitch);
      const ex = rotate([1,0,0]), ey = rotate([0,1,0]), normal = rotate([0,0,1]);
      const layered = alternating && stage === 3, top = layered ? 23 : 0, bottom = -23;
      const tilt = Math.hypot(normal[0], normal[1]);
      const project = (x,y,z) => {
        const [u,v] = rotate([x,y,z]); return [140+u,140+v];
      };
      function inPlane(z, paint) {
        ctx.save();
        ctx.transform(ex[0],ex[1],ey[0],ey[1],...project(0,0,z));
        paint(); ctx.restore();
      }
      function disk(fill, outline) {
        ctx.beginPath(); ctx.arc(0,0,105,0,2*Math.PI); ctx.fillStyle=fill; ctx.fill();
        if (outline) {
          ctx.strokeStyle=muted; ctx.lineWidth=2; ctx.setLineDash([6,7]); ctx.stroke(); ctx.setLineDash([]);
        }
      }
      function point(x,y,r,color) {
        ctx.beginPath(); ctx.arc(x,y,r,0,2*Math.PI); ctx.fillStyle=color; ctx.fill();
      }
      function line(x1,y1,x2,y2,color,width) {
        ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2);
        ctx.strokeStyle=color; ctx.lineWidth=width; ctx.stroke();
      }
      function label(x,y,z,text,color,size,bold=true) {
        const [u,v]=project(x,y,z);
        ctx.fillStyle=color; ctx.font=(bold?"bold ":"")+size+"px Arial, sans-serif";
        ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(text,u,v);
      }
      ctx.lineCap="round";
      const pads = alternating ? [[-105,0,"A"],[105,0,"A"],[0,-105,"B"],[0,105,"B"]] :
        [[-74,-74,"A"],[74,-74,"A"],[-74,74,"B"],[74,74,"B"]];
      function topFace() {
        inPlane(top, () => {
          disk(layered ? "rgba(23,64,47,.35)" : "#17402f", true);
          if (!alternating && stage >= 1) {
            for (const [y,cy,color] of [[-74,-18,orange],[74,18,blue]]) {
              ctx.beginPath(); ctx.moveTo(-74,y); ctx.quadraticCurveTo(0,cy,74,y);
              ctx.lineWidth=9; ctx.strokeStyle=color; ctx.stroke();
            }
          }
          if (alternating) {
            if (layered) {
              line(0,-105,0,-42,blue,9); line(0,42,0,105,blue,9);
              if (tilt<.18) line(-38,0,38,0,"#17402f",22);
            } else line(0,-105,0,105,blue,9);
            line(-105,0,105,0,orange,9);
            if (layered) for (const y of [-42,42]) { point(0,y,11,blue); point(0,y,7,ink); }
            else {
              ctx.beginPath(); ctx.arc(0,0,21,0,2*Math.PI);
              ctx.lineWidth=4; ctx.strokeStyle="#ff6b5e"; ctx.stroke();
            }
          }
          for (const [x,y,net] of pads) point(x,y,11,net==="A"?orange:blue);
        });
      }
      function bottomFace() {
        inPlane(bottom, () => {
          disk("rgba(29,74,62,.62)", tilt>.04);
          // Dashes are the plan-view convention for copper beneath the top face.
          if (tilt<.22 && normal[2]>0) ctx.setLineDash([3,11]);
          line(0,-42,0,42,blue,tilt<.22 && normal[2]>0 ? 5 : 9);
          for (const y of [-42,42]) point(0,y,7,blue);
        });
      }
      function barrels() {
        for (const y of [-42,42]) {
          const a=project(0,y,bottom), b=project(0,y,top);
          line(...a,...b,blue,10); line(...a,...b,"#c1e2ea",3);
        }
      }
      if (!layered) topFace();
      else if (normal[2]>=0) { bottomFace(); barrels(); topFace(); }
      else { topFace(); barrels(); bottomFace(); }
      for (const [x,y,net] of pads) label(x*1.21,y*1.21,top,net,ink,22);
      if (alternating && !layered) label(54,-27,top,"short","#ff6b5e",17);
      if (layered && tilt<.35 && normal[2]>0) {
        for (const y of [-42,42]) label(28,y,top,"via",ink,16);
        label(-52,28,bottom,"layer 2",muted,15,false);
      }
    }
    KnotTubes.orbit(canvas,()=>view,draw);
    canvas.addEventListener("diagramzoom",draw);
    const reset=()=>{ view.yaw=0; view.pitch=0; draw(); };
    canvas.addEventListener("dblclick",reset);
    return {draw,reset};
  });
  return { show(k) { stage=k; models.forEach(m=>m.draw()); }, reset() { models.forEach(m=>m.reset()); } };
};
