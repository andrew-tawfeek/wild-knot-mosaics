// Rasterize the supplied OBJ surface in the same offline canvas as the history
// figures. The depth buffer handles the overlapping strands in every orientation.
window.foxModel = function (canvas) {
  const arrays = window.foxMeshData.map(s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer);
  const xyz = new Int16Array(arrays[0]), normals = new Int8Array(arrays[1]), faces = new Uint16Array(arrays[2]);
  const screen = new Float32Array(xyz.length), light = new Float32Array(xyz.length/3);
  const ctx = canvas.getContext("2d");
  let pixels, depth;
  return function draw(rotate, scale, logicalWidth, logicalHeight) {
    const w=canvas.width, h=canvas.height, m=ctx.getTransform();
    if (!pixels || pixels.width!==w || pixels.height!==h) {
      pixels=ctx.createImageData(w,h);
      depth=new Float32Array(w*h);
    }
    pixels.data.fill(0); depth.fill(-Infinity);
    for(let j=0;j<xyz.length;j+=3){
      const [x,y,z]=rotate(xyz[j],xyz[j+1],xyz[j+2]);
      screen[j]=m.a*(logicalWidth/2+x*scale/32760)+m.e;
      screen[j+1]=m.d*(logicalHeight/2-y*scale/32760)+m.f;
      screen[j+2]=z/32760;
      const [nx,ny,nz]=rotate(normals[j]/127,normals[j+1]/127,normals[j+2]/127);
      light[j/3]=.48+.64*Math.max(0,-.38*nx+.48*ny+.79*nz)
        +.42*Math.pow(Math.max(0,-.2*nx+.23*ny+.95*nz),17);
    }
    for(let j=0;j<faces.length;j+=3){
      const a=faces[j]*3,b=faces[j+1]*3,c=faces[j+2]*3;
      const x=screen[a],y=screen[a+1],dx=screen[b]-x,dy=screen[b+1]-y;
      const ex=screen[c]-x,ey=screen[c+1]-y,det=dx*ey-dy*ex;
      if(Math.abs(det)<1e-6)continue;
      const left=Math.max(0,Math.floor(Math.min(x,x+dx,x+ex)));
      const right=Math.min(w-1,Math.ceil(Math.max(x,x+dx,x+ex)));
      const top=Math.max(0,Math.floor(Math.min(y,y+dy,y+ey)));
      const bottom=Math.min(h-1,Math.ceil(Math.max(y,y+dy,y+ey)));
      for(let row=top;row<=bottom;row++)for(let col=left;col<=right;col++){
        const px=col+.5-x,py=row+.5-y;
        const u=(px*ey-py*ex)/det,v=(dx*py-dy*px)/det;
        if(u<0 || v<0 || u+v>1)continue;
        const t=1-u-v, z=t*screen[a+2]+u*screen[b+2]+v*screen[c+2], i=row*w+col;
        if(z<=depth[i])continue;
        depth[i]=z;
        const l=t*light[a/3]+u*light[b/3]+v*light[c/3];
        const glint=Math.max(0,l-1)*110;
        pixels.data[4*i]=192*l+glint;pixels.data[4*i+1]=39*l+glint;
        pixels.data[4*i+2]=31*l+glint;pixels.data[4*i+3]=255;
      }
    }
    ctx.putImageData(pixels,0,0);
  };
};
