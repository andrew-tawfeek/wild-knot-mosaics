// Constructed three-net breakout, dimensions in mm. The same polylines drive the
// presentation, the layer-assignment clearance check, and the track search.
(function(root) {
  const L = typeof module === "object" ? require("../web/lens.js") : root.Lens;
  const width=14, height=10, traceRadius=.10, viaRadius=.30, padRadius=.32, clearance=.15, pitch=.5;
  const keepouts=[[0,2.5,4.5,7.5],[8.5,2.5,14,7.5]];
  const pads={A:[[2,5],[12,5]], B:[[2,6],[12,6]], C:[[7,1],[7,9]]};
  const vias=[[5,6],[8,6]];
  const matrices=[[[2,1],[9,9]], [[2,1],[8,7]]];
  const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  function resample(points) {
    const ds=[0];
    for(let i=1;i<points.length;i++)ds.push(ds[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
    let j=1;
    return Array.from({length:81},(_,k)=>{
      const d=k*ds.at(-1)/80;
      while(j<ds.length-1 && ds[j]<d)j++;
      return lerp(points[j-1],points[j],(d-ds[j-1])/(ds[j]-ds[j-1]||1));
    });
  }
  function local(matrix){
    const result={};
    for(const {visits} of L.analyze(matrix).strands){
      let points=visits.flatMap(v=>Array.from({length:25},(_,k)=>{
        const [x,y]=L.arcPoint(v.from,v.to,k/24);
        return [5.5+v.c+x,3.5+v.r+y];
      }));
      if(points[0][0]>points.at(-1)[0])points.reverse();
      result[visits[0].from==="W"||visits.at(-1).to==="W"?"A":"B"]=resample(points);
    }
    return result;
  }
  const [before,after]=matrices.map(local);
  const cad={A:resample([[5.5,5],[7.5,5]]),B:resample([[6,5.5],[6,4.35],[6.35,4],[6.65,4],[7,4.35],[7,5.5]])};
  function corner(c,r,from,to){
    return Array.from({length:21},(_,k)=>{const [x,y]=L.arcPoint(from,to,k/20);return [c-.5+x,r-.5+y];});
  }
  const left=[vias[0],...corner(6,6,"W","N")],right=[...corner(7,6,"N","E"),vias[1]];
  function traces(position){
    const grid=Math.min(1,position), move=Math.max(0,Math.min(1,position-1));
    const layer=Math.max(0,Math.min(1,position-2)); // 0 bottom, 1 top
    const curves={};
    for(const net of ["A","B"])curves[net]=before[net].map((p,i)=>lerp(lerp(cad[net][i],p,grid),after[net][i],move));
    return {A:[pads.A[0],...curves.A,pads.A[1]], B:[...left,...curves.B,...right],layer};
  }
  function pointDistance(p,a,b){
    const dx=b[0]-a[0],dy=b[1]-a[1];
    const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));
    return Math.hypot(a[0]+t*dx-p[0],a[1]+t*dy-p[1]);
  }
  function distance(a,b,c,d){
    const turn=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
    if(turn(a,b,c)*turn(a,b,d)<0 && turn(c,d,a)*turn(c,d,b)<0)return 0;
    return Math.min(pointDistance(a,c,d),pointDistance(b,c,d),pointDistance(c,a,b),pointDistance(d,a,b));
  }
  function segments(line){return line.slice(1).map((p,i)=>[line[i],p]);}
  function liftGap(t){
    const a=segments(t.A),b=segments([pads.B[0],...t.B,pads.B[1]]);
    let gap=Infinity;
    for(const [u,v] of a)for(const [x,y] of b)gap=Math.min(gap,distance(u,v,x,y)-2*traceRadius);
    for(const [line,ends] of [[a,pads.B],[b,pads.A]])for(const [u,v] of line)for(const p of ends)
      gap=Math.min(gap,pointDistance(p,u,v)-padRadius-traceRadius);
    return gap;
  }
  // Search all four-neighbor tracks on the specified grid. Inflate keepouts and
  // copper by the new trace's radius + clearance, checking complete edges.
  function routeC(t){
    const margin=traceRadius+clearance, occupied=t.layer<1?segments(t.B):[];
    function legal(a,b){
      if(b[0]<margin||b[0]>width-margin||b[1]<margin||b[1]>height-margin)return false;
      for(const [x,y,X,Y] of keepouts){
        // Distance from an axis-aligned track edge to a closed rectangle.
        const dx=Math.max(0,x-Math.max(a[0],b[0]),Math.min(a[0],b[0])-X);
        const dy=Math.max(0,y-Math.max(a[1],b[1]),Math.min(a[1],b[1])-Y);
        if(Math.hypot(dx,dy)<margin)return false;
      }
      if(occupied.length&&vias.some(p=>pointDistance(p,a,b)<margin+viaRadius))return false;
      return occupied.every(([c,d])=>distance(a,b,c,d)>=margin+traceRadius);
    }
    const [start,goal]=pads.C,queue=[start],parent=new Map([[String(start),null]]);
    for(let i=0;i<queue.length;i++){
      const a=queue[i];
      if(a[0]===goal[0] && a[1]===goal[1]){
        const path=[];for(let p=a;p;p=parent.get(String(p)))path.push(p);
        return path.reverse();
      }
      for(const [dx,dy] of [[0,1],[1,0],[-1,0],[0,-1]]){
        const b=[a[0]+dx*pitch,a[1]+dy*pitch],key=String(b);
        if(!parent.has(key)&&legal(a,b)){parent.set(key,a);queue.push(b);}
      }
    }
    return [];
  }
  const api={width,height,traceRadius,viaRadius,padRadius,clearance,pitch,keepouts,pads,vias,matrices,traces,liftGap,routeC};
  if(typeof module==="object")module.exports=api;else root.ChannelModel=api;
})(globalThis);
