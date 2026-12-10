// Orthographic tube renderer. Each segment is a swept sphere; its front surface
// supplies both the depth test and lighting normal, including at crossings.
(function () {
  const red = [192, 39, 31];
  function surface(target) {
    const buffer = document.createElement("canvas");
    const ctx = buffer.getContext("2d");
    let pixels, depth, width, height, scale=1, left=0, top=0;
    function begin(w,h) {
      if(target){
        const m=target.getTransform();
        scale=m.a; left=m.e; top=m.f;
        w=target.canvas.width; h=target.canvas.height;
      }
      w=Math.ceil(w); h=Math.ceil(h);
      if (w!==width || h!==height) {
        buffer.width=width=w; buffer.height=height=h;
        pixels=ctx.createImageData(w,h); depth=new Float32Array(w*h);
      }
      pixels.data.fill(0); depth.fill(-Infinity);
    }
    function segment(a,b,r,color=red,alpha=1) {
      const ax=a[0]*scale+left, ay=a[1]*scale+top, az=a[2]*scale;
      const bx=b[0]*scale+left, by=b[1]*scale+top;
      const dx=bx-ax, dy=by-ay, dz=(b[2]-a[2])*scale;
      r*=scale;
      const planar=dx*dx+dy*dy, length=planar+dz*dz;
      const inv=planar>1e-9?1/planar:0;
      const slope=inv ? dz*Math.sqrt(inv/length) : 0;
      const firstX=Math.max(0,Math.floor(Math.min(ax,bx)-r-1));
      const right=Math.min(width-1,Math.ceil(Math.max(ax,bx)+r+1));
      const firstY=Math.max(0,Math.floor(Math.min(ay,by)-r-1));
      const bottom=Math.min(height-1,Math.ceil(Math.max(ay,by)+r+1));
      const rr=r*r, outer=(r+.45)**2;
      const data=pixels.data;
      for (let y=firstY;y<=bottom;y++) for (let x=firstX;x<=right;x++) {
        const px=x+.5-ax, py=y+.5-ay;
        const t0=inv ? (px*dx+py*dy)*inv : Number(dz>0);
        const near=Math.max(0,Math.min(1,t0));
        const distance=(px-near*dx)**2+(py-near*dy)**2;
        if (distance>=outer) continue;
        const perpendicular=(px-t0*dx)**2+(py-t0*dy)**2;
        const t=Math.max(0,Math.min(1,t0+slope*Math.sqrt(Math.max(0,rr-perpendicular))));
        const nx=(px-t*dx)/r, ny=(py-t*dy)/r;
        const nz=Math.sqrt(Math.max(0,1-nx*nx-ny*ny));
        const z=az+t*dz+r*nz;
        const i=y*width+x;
        if (z<=depth[i]) continue;
        depth[i]=z;
        const diffuse=Math.max(0,-.42*nx-.54*ny+.73*nz);
        const light=.53+.54*diffuse;
        const gloss=58*Math.pow(Math.max(0,-.23*nx-.29*ny+.93*nz),15);
        const j=4*i;
        for (let k=0;k<3;k++) data[j+k]=color[k]*light+gloss;
        data[j+3]=255*alpha*Math.min(1,r+.5-Math.sqrt(distance));
      }
    }
    function curve(points,r,alpha=1) {
      for(let i=0;i<points.length;i++) segment(points[i],points[(i+1)%points.length],r,red,alpha);
    }
    function paint(target) {
      ctx.putImageData(pixels,0,0);
      target.save(); target.resetTransform();
      target.drawImage(buffer,0,0,width,height); target.restore();
    }
    return {begin,segment,curve,paint};
  }
  // Smooth the traced centerline without moving its sample indices. Crossing
  // anchors used by the mosaic morph continue to refer to the same visits.
  function smoothLoop(curve) {
    const weights=[1,4,6,4,1];
    return curve.map((_,i)=>[0,1,2].map(k=>
      weights.reduce((sum,w,j)=>sum+w*curve[(i+j-2+curve.length)%curve.length][k],0)/16));
  }
  // Orbit about two screen axes so horizontal dragging can reveal depth even
  // from the face-on diagram. Camera coordinates remain in the model's units.
  function camera(yaw,pitch) {
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    return ([x,y,z])=>{
      const u=x*cy+z*sy, v=z*cy-x*sy;
      return [u,y*cp-v*sp,y*sp+v*cp];
    };
  }
  function orbit(canvas,pick,change) {
    let view, last, pointer;
    canvas.style.touchAction="none"; canvas.style.cursor="grab";
    canvas.addEventListener("pointerdown",e=>{
      if (pointer!=null || e.button!==0) return;
      view=pick(e); if (!view) return;
      last=[e.clientX,e.clientY]; pointer=e.pointerId;
      canvas.setPointerCapture(pointer); canvas.style.cursor="grabbing";
    });
    canvas.addEventListener("pointermove",e=>{
      if(e.pointerId!==pointer) return;
      view.yaw+=(e.clientX-last[0])*.012; view.pitch-=(e.clientY-last[1])*.012;
      last=[e.clientX,e.clientY]; change();
    });
    canvas.addEventListener("lostpointercapture",()=>{pointer=null;view=null;canvas.style.cursor="grab";});
  }
  window.KnotTubes={surface,smoothLoop,camera,orbit};
})();
