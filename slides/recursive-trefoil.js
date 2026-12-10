// Lift the first panel's traced strand and the repeated open tangle from the
// supplied diagram. Coordinates are in reference-image units. Z controls
// over/under order; it never changes the tube diameter.
window.referenceTrefoil = function () {
  function spline(anchors, closed, spacing=2) {
    const result=[], n=anchors.length;
    const at=i=>anchors[closed ? (i+n)%n : Math.max(0,Math.min(n-1,i))];
    for(let i=0;i<(closed?n:n-1);i++){
      const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2);
      const steps=Math.max(2,Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/spacing));
      for(let j=0;j<steps;j++){
        const t=j/steps;
        result.push(b.map((v,k)=>.5*(2*v+(c[k]-a[k])*t+
          (2*a[k]-5*v+4*c[k]-d[k])*t*t+(3*v-a[k]-3*c[k]+d[k])*t*t*t)));
      }
    }
    if(!closed)result.push(anchors[n-1]);
    return result;
  }

  // Follow the left underpass downward, around the right lobe, across the
  // middle, around the left lobe, and finally over the top of the knot.
  const base=spline([
    [42,100,-8],[48,126,-6],[66,161,-2],[91,202,1],[123,238,9],[151,254,7],
    [180,255,4],[210,242,2],[233,217,0],[246,184,-1],[246,150,-2],[235,123,-4],
    [206,103,-9],[177,91,-4],[124,86,1],[76,90,5],[42,100,9],[18,119,6],
    [3,149,3],[3,184,0],[16,216,-2],[40,241,-3],[71,254,-4],[99,252,-6],
    [123,238,-9],[149,208,-4],[176,169,1],[198,130,5],[205,99,9],[200,65,7],
    [185,39,5],[157,20,1],[125,13,0],[95,18,-1],[69,35,-3],[51,59,-5],[44,81,-7]
  ],true);

  // Trace a single open trefoil from the middle horizontal strand in panel 2.
  const anchors=[
    [60,134,0],[92,124,-3],[117,120,-10],[150,121,-5],[185,132,3],[221,153,11],
    [250,168,5],[278,163,0],[297,141,-5],[300,110,-11],[287,80,-5],[258,56,0],
    [221,42,2],[190,43,4],[158,58,5],[133,83,7],[117,120,11],[121,149,6],
    [139,171,2],[164,180,0],[193,175,-4],[221,153,-11],[248,129,-4],[272,117,3],
    [300,110,11],[330,105,4],[360,103,0]
  ];
  const motif=spline(anchors,false,8).reverse().map(([x,y,z])=>{
    const u=(x-60)/300;
    return [1-u,(y-(134-31*u))/300,z/300];
  });

  // Centers in panel 2, following the same traversal as the base strand.
  const centers=[[52,132],[79,186],[120,234],[176,253],[225,217],[243,160],
    [213,109],[152,87],[91,87],[32,109],[2,162],[19,221],[71,252],[134,222],
    [171,173],[199,117],[191,56],[145,18],[85,25],[46,72]];

  function refine(path, sites) {
    const n=path.length, lengths=[0];
    path.forEach((p,i)=>{
      const q=path[(i+1)%n];
      lengths.push(lengths[i]+Math.hypot(q[0]-p[0],q[1]-p[1]));
    });
    const total=lengths[n];
    function sample(d){
      d=((d%total)+total)%total;
      let lo=0,hi=n;
      while(hi-lo>1){const m=(lo+hi)>>1;if(lengths[m]<=d)lo=m;else hi=m;}
      const f=(d-lengths[lo])/(lengths[lo+1]-lengths[lo]);
      return path[lo].map((v,k)=>v+(path[(lo+1)%n][k]-v)*f);
    }
    const count=Math.round(total/15.5);
    const positions=sites ? sites.map(([x,y])=>{
      let best=0;
      for(let i=1;i<n;i++)if(Math.hypot(path[i][0]-x,path[i][1]-y)<
        Math.hypot(path[best][0]-x,path[best][1]-y))best=i;
      return lengths[best];
    }).sort((a,b)=>a-b) : Array.from({length:count},(_,i)=>(i+.5)*total/count);
    const plain=[],knotted=[];
    positions.forEach((center,i)=>{
      const prev=i ? positions[i-1] : positions.at(-1)-total;
      const next=i+1<positions.length ? positions[i+1] : positions[0]+total;
      const left=(prev+center)/2, right=(next+center)/2, width=right-left;
      for(const [u,y,z] of motif.slice(0,-1)){
        const d=left+u*width,p=sample(d),a=sample(d-.2),b=sample(d+.2);
        const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1;
        plain.push(p);
        // Keep the tangles on the curved host and retain its crossing heights.
        knotted.push([p[0]+dy/len*y*width,p[1]-dx/len*y*width,p[2]+z*width]);
      }
    });
    return {plain,knotted};
  }

  const first=refine(base,centers), second=refine(first.knotted);
  return (level,t=1)=>{
    if(!level)return base;
    const {plain,knotted}=level===1 ? first : second;
    if(t===1)return knotted;
    return knotted.map((p,i)=>p.map((v,k)=>plain[i][k]+t*(v-plain[i][k])));
  };
};
