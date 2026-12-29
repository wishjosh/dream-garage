// Evens out the light on the paint of a car body, so reflections flow over a panel without steps or islands.
// Points of the model never move. Normals are fitted anew as one calm surface per panel, sides are turned
// to run along a bend instead of across it, and points are added where a panel bends too fast for its triangles.
// Folds stay: nothing is evened out across a crease or a tight roll, only along it.
// Wide panels then get a longer flow, which fades out towards rims, folds and narrow strips.
const DEG=180/Math.PI,clamp=(t,a,b)=>Math.min(b,Math.max(a,t));

export const EVEN={
  length:.08,   // how far the light of one point reaches along a calm panel, metres
  fold:3,       // a bend of this many degrees per centimetre counts as a fold and is never evened out
  hard:8,       // how suddenly a bend turns into a fold around that limit
  slant:.12,    // a side that crosses a fold at less than this slope runs along it
  sample:.006,  // the bend is measured over a disc of this radius
  hold:2.5,     // how firmly points inside a fold keep their light
  line:.4,      // a soft line shows where a panel turns this much faster than the wide panel around it
  across:.001,  // how much of the evening out is left straight across a soft line
  sharp:7,      // sides bent this much may close a gap in a crease
  gap:.35,      // the widest gap in a crease that is closed
  cut:.02,      // the widest gap around a door or lid that the light is carried over
  points:0,     // points that may be added on each side of the car
  sag:.12,      // degrees that a side may miss the calm surface by at its middle
  least:.02,    // sides shorter than this are never halved
  bulge:.0015,  // turning a side may change the shape by this much
  rounds:4,     // points are added in this many goes
  flow:1,       // how much of the long flow a wide panel takes, 0 for none
  crest:4,      // for the long flow a bend of this many degrees per centimetre is a fold
  edge:.01,     // closer than this to a rim or a fold the long flow is left out
  open:.06,     // further away than this it counts in full
  reach:.37,    // how far one point looks around for the long flow, metres
  lid:.22,      // how much further it looks on panels that face up
  roll:.043,    // how much more the light may turn on such a panel before a point there no longer counts
  arc:.0006,    // how far the light may lean along a rounded panel before a point there no longer counts
  door:5,       // how much shorter the look across a door is than along it
  hood:0,       // how much further the look across the middle of the bonnet is
  firm:2,       // how firmly the flow is held in the open while the band next to it is fitted in
  rim:.2,       // the same for points at a plain rim
  crisp:4,      // and for points on a fold
  loose:.05,    // and for the band between them
  keep:null,    // part of a car whose folds are gentler: from and to in metres, and how many times as sharp they count
};
// The bonnet lines of the Grand Tourer are gentler than those of the other cars. The green car already flows well.
const WIDE={lid:.31,roll:.067,arc:.00078};
const OWN={'coupe-c':WIDE,'coupe-p':WIDE,'coupe-s':WIDE,'coupe-d':{flow:0},'coupe-g':{fold:2,crest:3.5,door:11,hood:.83},'coupe-r':{door:11,keep:{from:[.30,.66,.84],to:[.80,1.,1.74],times:2.5}}};

// Conjugate gradients for a sparse symmetric system made of 4x4 blocks, one per pair of neighbours.
function relax(n,rows,cols,vals,diag,b,x,free,most,tolerance=1e-4){
  const size=n*4,r=new Float64Array(size),z=new Float64Array(size),p=new Float64Array(size),q=new Float64Array(size),inv=new Float64Array(n*16);
  // Inverse of each diagonal block, with fixed unknowns taken out.
  for(let i=0;i<n;i++){
    const m=[];
    for(let a=0;a<4;a++){const row=new Array(8).fill(0);for(let c=0;c<4;c++)row[c]=free[i*4+a]&&free[i*4+c]?diag[i*16+a*4+c]:a===c?1:0;row[4+a]=1;m.push(row);}
    for(let a=0;a<4;a++){
      let s=a;for(let c=a+1;c<4;c++)if(Math.abs(m[c][a])>Math.abs(m[s][a]))s=c;[m[a],m[s]]=[m[s],m[a]];
      const d=m[a][a];for(let c=0;c<8;c++)m[a][c]/=d;
      for(let o=0;o<4;o++)if(o!==a){const f=m[o][a];if(f)for(let c=0;c<8;c++)m[o][c]-=f*m[a][c];}
    }
    for(let a=0;a<4;a++)for(let c=0;c<4;c++)inv[i*16+a*4+c]=free[i*4+a]&&free[i*4+c]?m[a][4+c]:0;
  }
  const times=(v,out)=>{for(let i=0;i<n;i++){
    const at=i*4,D=i*16;let v0=v[at],v1=v[at+1],v2=v[at+2],v3=v[at+3];
    let s0=diag[D]*v0+diag[D+1]*v1+diag[D+2]*v2+diag[D+3]*v3,s1=diag[D+4]*v0+diag[D+5]*v1+diag[D+6]*v2+diag[D+7]*v3,s2=diag[D+8]*v0+diag[D+9]*v1+diag[D+10]*v2+diag[D+11]*v3,s3=diag[D+12]*v0+diag[D+13]*v1+diag[D+14]*v2+diag[D+15]*v3;
    for(let k=rows[i],m=k*16;k<rows[i+1];k++,m+=16){
      const j=cols[k]*4;v0=v[j];v1=v[j+1];v2=v[j+2];v3=v[j+3];
      s0+=vals[m]*v0+vals[m+1]*v1+vals[m+2]*v2+vals[m+3]*v3;s1+=vals[m+4]*v0+vals[m+5]*v1+vals[m+6]*v2+vals[m+7]*v3;
      s2+=vals[m+8]*v0+vals[m+9]*v1+vals[m+10]*v2+vals[m+11]*v3;s3+=vals[m+12]*v0+vals[m+13]*v1+vals[m+14]*v2+vals[m+15]*v3;
    }
    out[at]=free[at]?s0:0;out[at+1]=free[at+1]?s1:0;out[at+2]=free[at+2]?s2:0;out[at+3]=free[at+3]?s3:0;}};
  const soften=()=>{let s=0;for(let i=0;i<n;i++)for(let a=0,at=i*4;a<4;a++){let t=0;for(let c=0;c<4;c++)t+=inv[i*16+a*4+c]*r[at+c];z[at+a]=t;s+=t*r[at+a];}return s;};
  for(let i=0;i<size;i++)if(!free[i])x[i]=0;
  times(x,q);for(let i=0;i<size;i++)r[i]=free[i]?b[i]-q[i]:0;
  let rz=soften();p.set(z);let step=0;const goal=rz*tolerance*tolerance;
  for(;step<most&&rz>goal&&rz>1e-30;step++){
    times(p,q);let pq=0;for(let i=0;i<size;i++)pq+=p[i]*q[i];
    const f=rz/pq;for(let i=0;i<size;i++){x[i]+=f*p[i];r[i]-=f*q[i];}
    const next=soften(),g=next/rz;rz=next;for(let i=0;i<size;i++)p[i]=z[i]+g*p[i];
  }
  return step;
}

export function evenSurface({pos,normal,color,surface,idx},options={}){
  const o={...EVEN,...OWN[options.car],...options},count=pos.length/3;
  // One side of the car is worked out and the other takes the same answer mirrored.
  const P=Float64Array.from(pos),spot=(x,y,z)=>[x,y,z].map(v=>Math.round(v*5000)).join(),known=new Map();
  for(let i=0;i<count;i++){const k=spot(P[i*3],P[i*3+1],P[i*3+2]);if(!known.has(k))known.set(k,[]);known.get(k).push(i);}
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>Math.hypot(a[0],a[1],a[2]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=len(a)||1;return [a[0]/l,a[1]/l,a[2]/l];};
  const turn=(a,b)=>Math.acos(clamp(dot(a,b),-1,1))*DEG;
  const report={creases:0,turned:0,points:0,ties:0,steps:0};
  const {nodes,faces}=panels();

  // Reads one side of the car and gives every point one normal per panel. A crease that is split at some of its points
  // and smeared at others makes teeth along the line, so gaps in it are closed first.
  function panels(){
    const at=i=>[P[i*3],P[i*3+1],P[i*3+2]],light=i=>[normal[i*3],normal[i*3+1],normal[i*3+2]];
    const ids=new Map(),spots=[],name=i=>{const k=spot(...at(i));if(!ids.has(k)){ids.set(k,spots.length);spots.push(at(i));}return ids.get(k);};
    const own=[],raw=[];
    for(let t=0;t<idx.length;t+=3){const v=[idx[t],idx[t+1],idx[t+2]];if(P[v[0]*3]+P[v[1]*3]+P[v[2]*3]>0){const f=v.map(name);if(f[0]!==f[1]&&f[1]!==f[2]&&f[2]!==f[0]){raw.push(v);own.push(f);}}}
    const face=own.map(f=>cross(sub(spots[f[1]],spots[f[0]]),sub(spots[f[2]],spots[f[0]]))),up=face.map(unit);
    const wide=spots.length,key=(a,b)=>a<b?a*wide+b:b*wide+a,sides=new Map(),round=spots.map(()=>[]);
    own.forEach((f,t)=>f.forEach((a,j)=>{const b=f[(j+1)%3],k=key(a,b);if(!sides.has(k))sides.set(k,[]);sides.get(k).push([t,j]);round[a].push(t);}));
    const crease=new Set(),bend=new Map(),next=spots.map(()=>[]);
    for(const [k,l] of sides){
      if(l.length!==2)continue;
      const [[t,j],[u]]=l,[a,b]=[own[t][j],own[t][(j+1)%3]],off=Math.max(...[a,b].map(v=>turn(light(raw[t][own[t].indexOf(v)]),light(raw[u][own[u].indexOf(v)]))));
      bend.set(k,turn(up[t],up[u]));if(off>3)crease.add(k);
      next[a].push(b);next[b].push(a);
    }
    // Close the gaps: from each loose end walk along bent sides to another loose end.
    const lines=()=>{const n=new Map();for(const k of crease)for(const a of [Math.floor(k/wide),k%wide]){if(!n.has(a))n.set(a,[]);n.get(a).push(k);}return n;};
    for(let again=true;again;){
      again=false;const ends=lines(),loose=[...ends].filter(([a,l])=>l.length===1&&next[a].length===round[a].length).map(([a])=>a),goal=new Set(loose);let best=null;
      for(const a of loose){
        const k=ends.get(a)[0],from=Math.floor(k/wide)===a?k%wide:Math.floor(k/wide),ahead=unit(sub(spots[a],spots[from])),cost=new Map([[a,0]]),back=new Map(),open=[a],shut=new Set();
        while(open.length){
          open.sort((x,y)=>cost.get(y)-cost.get(x));const v=open.pop();if(shut.has(v))continue;shut.add(v);
          if(v!==a&&goal.has(v)){
            const path=[];let bent=0,long=0;for(let q=v;q!==a;q=back.get(q)){const s=key(q,back.get(q)),l=len(sub(spots[q],spots[back.get(q)]));path.push(s);bent+=bend.get(s)*l;long+=l;}
            const straight=len(sub(spots[v],spots[a]));
            if(bent/long>o.sharp&&long<straight*1.3+.012&&(!best||cost.get(v)<best.cost))best={cost:cost.get(v),path};
            break;
          }
          for(const w of next[v]){
            const s=key(v,w);if(crease.has(s)||!bend.has(s))continue;
            const d=sub(spots[w],spots[v]),l=len(d);if(dot(d,ahead)<-.2*l)continue;
            const c=cost.get(v)+l*(1+3*Math.max(0,1-bend.get(s)/(o.sharp*1.5)));
            if(c<o.gap&&c<(cost.get(w)??9)){cost.set(w,c);back.set(w,v);open.push(w);}
          }
        }
      }
      if(best){for(const s of best.path)crease.add(s);report.creases+=best.path.length;again=true;}
    }
    // Corners that share a point and are not parted by a crease share a normal.
    const up1=Int32Array.from({length:own.length*3},(_,i)=>i),find=i=>{while(up1[i]!==i)i=up1[i]=up1[up1[i]];return i;};
    for(const [k,l] of sides)if(l.length===2&&!crease.has(k)){const [[t,j],[u]]=l;for(const v of [own[t][j],own[t][(j+1)%3]])up1[find(t*3+own[t].indexOf(v))]=find(u*3+own[u].indexOf(v));}
    const nodes=[],made=new Map(),shared=new Map();
    for(let t=0;t<own.length;t++)for(let j=0;j<3;j++){const c=find(t*3+j),i=raw[t][j];if(!made.has(c))made.set(c,{list:new Set(),faces:[]});made.get(c).list.add(i);made.get(c).faces.push(t);if(!shared.has(i))shared.set(i,new Set());shared.get(i).add(c);}
    const faces=own.map(()=>[0,0,0]),number=new Map();
    for(const [c,{list,faces:fan}] of made){
      const all=[...list],i=all[0],p=at(i);
      // A point that used to serve both sides of the line takes the light of the faces on its own side.
      let n=[0,0,0];
      if(all.some(v=>shared.get(v).size===1))for(const v of all){if(shared.get(v).size===1)n=n.map((x,q)=>x+normal[v*3+q]);}
      else for(const t of fan)n=n.map((x,q)=>x+face[t][q]);
      n=unit(n);
      let twin=i,best=-2;for(const v of known.get(spot(-p[0],p[1],p[2]))??[]){const d=-normal[i*3]*normal[v*3]+normal[i*3+1]*normal[v*3+1]+normal[i*3+2]*normal[v*3+2];if(d>best){best=d;twin=v;}}
      if(best<.999)throw Error('No twin for a point of the paint');
      const mid=Math.abs(p[0])<1e-4&&Math.abs(n[0])<.03;if(mid)n=unit([0,n[1],n[2]]);
      number.set(c,nodes.length);nodes.push({p,n0:n,n:[...n],at:i,twin,mid});
    }
    for(let t=0;t<own.length;t++)for(let j=0;j<3;j++)faces[t][j]=number.get(find(t*3+j));
    return {nodes,faces};
  }

  // ---- What the triangles say: sides, areas and how fast the light turns over each face.
  const key=(a,b)=>a<b?a*65536+b:b*65536+a;
  const place=i=>nodes[i].p;
  const facing=([a,b,c])=>cross(sub(place(b),place(a)),sub(place(c),place(a)));
  // Change of the light per metre over a face, as a 3x3 matrix by rows (one row per part of the normal).
  function slope(f,which='n'){
    const N=facing(f),two=len(N);if(two<1e-12)return new Array(9).fill(0);
    const u=N.map(v=>v/two),g=new Array(9).fill(0);
    for(let j=0;j<3;j++){
      const e=sub(place(f[(j+2)%3]),place(f[(j+1)%3])),h=cross(u,e),n=nodes[f[j]][which];
      for(let a=0;a<3;a++)for(let c=0;c<3;c++)g[a*3+c]+=n[a]*h[c]/two;
    }
    return g;
  }
  const along=(g,d)=>[g[0]*d[0]+g[1]*d[1]+g[2]*d[2],g[3]*d[0]+g[4]*d[1]+g[5]*d[2],g[6]*d[0]+g[7]*d[1]+g[8]*d[2]];
  const sidesOf=()=>{const sides=new Map();faces.forEach((f,t)=>{for(let j=0;j<3;j++){const a=f[j],b=f[(j+1)%3],k=key(a,b);if(!sides.has(k))sides.set(k,{a:Math.min(a,b),b:Math.max(a,b),f:[]});sides.get(k).f.push(t);}});return sides;};

  // Finds the soft lines drawn into the panels: over a disc of a few centimetres the light turns clearly faster than
  // over a wide one. Stray points cancel out in such discs, a line does not.
  function findLines(){
    const near=.022,far=.15,step=.014,boxes=new Map(),box=v=>Math.floor(v/far);
    for(const f of faces){
      const N=facing(f),two=len(N);if(two<1e-12)continue;
      const g=slope(f,'n0'),u=N.map(v=>v/two),[a,b,c]=f.map(place),big=Math.max(len(sub(a,b)),len(sub(b,c)),len(sub(c,a))),n=Math.min(12,Math.ceil(big/step));
      const w=two/2/(n*n)/(1+(Math.hypot(...g)*DEG/100/o.fold)**o.hard);
      const put=(i,j,s)=>{const x=(i+s)/n,y=(j+s)/n,p=a.map((v,q)=>v*(1-x-y)+b[q]*x+c[q]*y),k=p.map(box).join();if(!boxes.has(k))boxes.set(k,[]);boxes.get(k).push({p,g,u,w});};
      for(let i=0;i<n;i++)for(let j=0;i+j<n;j++){put(i,j,1/3);if(i+j<n-1)put(i,j,2/3);}
    }
    for(const q of nodes){
      const small=new Array(9).fill(0),wide=new Array(9).fill(0),[x,y,z]=q.p.map(box);let a=1e-12,b=1e-12;
      for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(let k=-1;k<2;k++)for(const t of boxes.get([x+i,y+j,z+k].join())??[]){
        const l=Math.hypot(t.p[0]-q.p[0],t.p[1]-q.p[1],t.p[2]-q.p[2]);if(l>far||dot(t.u,q.n0)<.5)continue;
        const v=t.w*(1-l/far);b+=v;for(let c=0;c<9;c++)wide[c]+=v*t.g[c];
        if(l<near){const w=t.w*(1-l/near);a+=w;for(let c=0;c<9;c++)small[c]+=w*t.g[c];}
      }
      q.line=small.map((v,c)=>(v/a-wide[c]/b)*DEG/100);
    }
  }

  // The bonnet of the pink car is folded so gently that its lines would pass for a panel that is not quite even.
  const counts=p=>o.keep&&p.every((v,c)=>v>o.keep.from[c]&&v<o.keep.to[c])?o.keep.times:1;

  // How much two ends of a side have to do with each other: 1 on a panel, near 0 straight across a fold.
  // A fold bends fast over the side itself and over the whole disc around it. A stray point does only the first.
  function bonds(sides,which){
    const around=nodes.map(()=>[]),area=[],mid=[],g=[];
    faces.forEach((f,t)=>{for(const i of f)around[i].push(t);area.push(len(facing(f))/2);mid.push([0,1,2].map(c=>(place(f[0])[c]+place(f[1])[c]+place(f[2])[c])/3));g.push(slope(f,which));});
    const seen=new Int32Array(faces.length).fill(-1);let mark=0;
    // A point inside a fold, with hardly any calm face around it, keeps its light. One on the edge of a fold belongs to its panel.
    const calm=faces.map((f,t)=>{let sum=0,all=0;const m=mid[t],queue=[t];mark++;seen[t]=mark;const add=new Array(9).fill(0);
      for(let q=0;q<queue.length;q++){const u=queue[q],far=len(sub(mid[u],m)),w=Math.min(area[u],o.sample*o.sample)*Math.max(q?0:.1,1-far/(1.2*o.sample));if(w>0){for(let c=0;c<9;c++)add[c]+=w*g[u][c];all+=w;}
        if(far<1.2*o.sample)for(const i of faces[u])for(const v of around[i])if(seen[v]!==mark&&len(sub(mid[v],m))<1.2*o.sample){seen[v]=mark;queue.push(v);}}
      sum=Math.hypot(...add)/(all||1);return Math.min(sum,Math.hypot(...g[t])*1.5)*DEG/100*counts(m);});
    nodes.forEach(q=>{q.quiet=0;q.wide=0;q.bend=0;});
    faces.forEach((f,t)=>f.forEach((i,j)=>{const a=sub(place(f[(j+1)%3]),place(i)),b=sub(place(f[(j+2)%3]),place(i)),w=Math.acos(clamp(dot(a,b)/(len(a)*len(b)),-1,1)),q=nodes[i];q.wide+=w;q.bend+=w*calm[t];if(calm[t]<o.fold)q.quiet+=w;}));
    nodes.forEach(q=>{const k=clamp((.35-q.quiet/q.wide)/.2,0,1);q.firm=1+k*Math.max(0,q.bend/q.wide/o.fold)**o.hold;q.inside=k;});
    for(const s of sides.values()){
      const a=nodes[s.a],b=nodes[s.b],d=sub(b.p,a.p),l=len(d);s.l=l;s.d=d;s.area=s.f.reduce((q,t)=>q+area[t],0)/3;
      const own=len(sub(b[which],a[which]))/Math.max(l,1e-5),m=[0,1,2].map(c=>(a.p[c]+b.p[c])/2),sum=new Array(9).fill(0);let all=0;mark++;
      const queue=[...s.f];for(const t of queue)seen[t]=mark;
      for(let q=0;q<queue.length;q++){
        const t=queue[q],far=len(sub(mid[t],m)),w=Math.min(area[t],o.sample*o.sample)*Math.max(q<s.f.length?.1:0,1-far/(1.6*o.sample));
        if(w>0){for(let c=0;c<9;c++)sum[c]+=w*g[t][c];all+=w;}
        if(far<1.6*o.sample||q<s.f.length)for(const i of faces[t])for(const u of around[i])if(seen[u]!==mark&&len(sub(mid[u],m))<1.6*o.sample){seen[u]=mark;queue.push(u);}
      }
      // A long side may cross a fold at a slant, so what counts is how sharp the fold is, once the side runs across it at all.
      const wide=Math.hypot(...sum)/(all||1),slant=len(along(sum,d))/(Math.hypot(...sum)*Math.max(l,1e-5)||1),near=Math.max(...s.f.map(t=>Math.hypot(...g[t])));
      const bend=Math.min(wide,near*1.5)*DEG/100*counts(m)*clamp(Math.min(slant/o.slant,own*l*DEG/.7),0,1);
      const drawn=len(along(a.line.map((v,c)=>(v+b.line[c])/2),d))/Math.max(l,1e-5);s.k=o.across**clamp((drawn-o.line)/o.line,0,1);
      s.bend=bend;s.g=Math.max(1e-7,1/(1+(bend/o.fold)**o.hard))*(1-.99*Math.abs(a.inside-b.inside));
    }
  }

  // Doors and lids are cut out with a thin gap around them. The panel should still read as one, so points on
  // the rim are tied to the nearest rim point over the gap, as if a strip of paint lay between them.
  function overGaps(sides){
    const next=new Map(),rim=new Map(),cell=.025,boxes=new Map(),box=p=>p.map(v=>Math.floor(v/cell)),ties=new Map();
    const tie=(a,b)=>{if(!next.has(a))next.set(a,[]);next.get(a).push(b);};
    for(const s of sides.values()){tie(s.a,s.b);tie(s.b,s.a);if(s.f.length===1&&place(s.a)[0]+place(s.b)[0]>1e-3)for(const i of [s.a,s.b])rim.set(i,(rim.get(i)??0)+s.l/2);}
    for(const i of rim.keys()){const k=box(place(i)).join();if(!boxes.has(k))boxes.set(k,[]);boxes.get(k).push(i);}
    for(const [i,room] of rim){
      const p=place(i),[x,y,z]=box(p),own=new Set([i]);let best=o.cut,to=-1;
      for(const v of own)for(const w of next.get(v))if(len(sub(place(w),p))<o.cut*2)own.add(w);
      for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(let c=-1;c<2;c++)for(const v of boxes.get([x+a,y+b,z+c].join())??[]){
        const d=sub(place(v),p),l=len(d);if(l>=best||l<1e-4||own.has(v)||Math.abs(dot(d,nodes[i].n0))>.4*l||turn(nodes[v].n0,nodes[i].n0)>12)continue;
        best=l;to=v;
      }
      if(to<0)continue;
      const k=key(i,to),a=Math.min(i,to),b=Math.max(i,to),g=(1-nodes[a].inside)*(1-nodes[b].inside);
      if(!ties.has(k))ties.set(k,{a,b,d:sub(place(b),place(a)),l:best,area:0,g});
      const t=ties.get(k);t.area=Math.max(t.area,room*best/2);
    }
    report.ties=ties.size;
    return [...ties.values()];
  }

  // First guess of the turning at each point: the mean over its faces, folds left out.
  function guess(which){
    const all=new Float64Array(nodes.length);for(const q of nodes)q.g=new Array(9).fill(0);
    for(const f of faces){const g=slope(f,which),w=len(facing(f))/(1+(Math.hypot(...g)*DEG/100/o.fold)**2);for(const i of f){all[i]+=w;for(let c=0;c<9;c++)nodes[i].g[c]+=w*g[c];}}
    nodes.forEach((q,i)=>q.g=q.g.map(v=>v/(all[i]||1)));
  }

  // The calm surface: each point has a normal and a steady rate at which it turns, and neighbours should agree on both.
  // This keeps every even bend as it is and takes out only what changes from one triangle to the next.
  function settle(sides,most=500){
    const n=nodes.length,L=o.length,L2=L*L,stiff=(L/.02)**2,near=nodes.map(()=>[]),areaOf=new Float64Array(n);
    for(const s of overGaps(sides)){near[s.a].push([s.b,s]);near[s.b].push([s.a,s]);}
    for(const s of sides.values()){near[s.a].push([s.b,s]);near[s.b].push([s.a,s]);areaOf[s.a]+=s.area/2;areaOf[s.b]+=s.area/2;}
    const rows=new Int32Array(n+1);near.forEach((l,i)=>rows[i+1]=rows[i]+l.length);
    const cols=new Int32Array(rows[n]),vals=new Float64Array(rows[n]*16),base=new Float64Array(n*16);
    near.forEach((list,i)=>list.forEach(([j,s],q)=>{
      const k=rows[i]+q,way=i===s.a?1:-1,D=s.d.map(v=>v*way/L),w=s.g*s.area/Math.max(s.l,1e-3)**2,A=w*stiff,W=w*(s.k??1);cols[k]=j;
      const u=[-1,-D[0]/2,-D[1]/2,-D[2]/2],v=[1,-D[0]/2,-D[1]/2,-D[2]/2];
      for(let a=0;a<4;a++)for(let c=0;c<4;c++){base[i*16+a*4+c]+=A*u[a]*u[c]+(a&&a===c?W:0);vals[k*16+a*4+c]=A*u[a]*v[c]-(a&&a===c?W:0);}
    }));
    const xs=[0,1,2].map(c=>{const x=new Float64Array(n*4);nodes.forEach((q,i)=>{x[i*4]=q.n[c];if(q.g)for(let a=0;a<3;a++)x[i*4+1+a]=q.g[c*3+a]*L;});return x;});
    let steps=0;
    const b=[0,1,2].map(()=>new Float64Array(n*4));
    nodes.forEach((q,i)=>{
      const say=(q.fresh?.03:1)*Math.max(areaOf[i],1e-8)/L2*q.firm,flat=.1*Math.max(areaOf[i],1e-8)/L2;
      base[i*16]+=say;for(let a=0;a<3;a++)for(let c=0;c<3;c++)base[i*16+(a+1)*4+c+1]+=flat*q.n0[a]*q.n0[c]+(a===c?flat*1e-3:0);
      for(let c=0;c<3;c++)b[c][i*4]=say*q.n0[c];
    });
    for(let c=0;c<3;c++){
      const free=new Uint8Array(n*4).fill(1);nodes.forEach((q,i)=>{if(q.mid){if(c===0)free[i*4]=free[i*4+2]=free[i*4+3]=0;else free[i*4+1]=0;}});
      steps+=relax(n,rows,cols,vals,base,b[c],xs[c],free,most);
    }
    nodes.forEach((q,i)=>{const v=[xs[0][i*4],xs[1][i*4],xs[2][i*4]],l=len(v);q.n=v.map(t=>t/l);q.g=[0,1,2].flatMap(c=>[1,2,3].map(a=>xs[c][i*4+a]/L/l));});
    return steps;
  }

  // Turns the shared side of two faces when that makes the light bend less sharply over the five sides around it.
  function turnSides(){
    let turned=0;
    const g=faces.map(f=>slope(f)),up=faces.map(f=>unit(facing(f)));
    // The step in the turning of the light from one face to the next, times the length of their side.
    const step=(a,b,g1,u1,g2,u2)=>{const d=sub(place(b),place(a)),l=len(d),e=d.map(v=>v/l),v=cross(e,u1),w=cross(u2,e),p=along(g1,v),q=along(g2,w);return Math.hypot(p[0]+q[0],p[1]+q[1],p[2]+q[2])*l;};
    const sides=sidesOf();
    let queue=[...sides.keys()];
    for(let pass=0;pass<12&&queue.length;pass++){
      const again=new Set();
      for(const k of queue){
        const s=sides.get(k);if(!s||s.f.length!==2)continue;
        const [t1,t2]=s.f,f1=faces[t1],j=f1.findIndex((v,q)=>key(v,f1[(q+1)%3])===k),a=f1[j],b=f1[(j+1)%3],c=f1[(j+2)%3],d=faces[t2].find(v=>v!==a&&v!==b);
        // a-b becomes c-d: faces (a,d,c) and (d,b,c).
        if(sides.has(key(c,d))||nodes[c].mid&&nodes[d].mid)continue;
        const A=[a,d,c],B=[d,b,c],NA=facing(A),NB=facing(B),la=len(NA),lb=len(NB);if(la<1e-9||lb<1e-9)continue;
        const uA=NA.map(v=>v/la),uB=NB.map(v=>v/lb),pc=place(c),pd=place(d),pa=place(a),pb=place(b);
        // The four points must form a convex patch, nearly flat, and both new faces must look the way their light does.
        const mean=unit([0,1,2].map(q=>nodes[a].n[q]+nodes[b].n[q]+nodes[c].n[q]+nodes[d].n[q]));
        if(dot(uA,mean)<.3||dot(uB,mean)<.3||A.concat(B).some((v,q)=>dot(nodes[v].n,q<3?uA:uB)<.25))continue;
        const ab=sub(pb,pa),cd=sub(pd,pc),h=cross(ab,cd),lh=len(h);if(lh<1e-10||Math.abs(dot(h,sub(pc,pa)))/lh>o.bulge)continue;
        // Never bridge a fold with a long side.
        if(turn(nodes[c].n,nodes[d].n)>1.5*turn(nodes[a].n,nodes[b].n)+2)continue;
        const thin=(l,x,y,z)=>l/Math.max(len(sub(place(x),place(y))),len(sub(place(y),place(z))),len(sub(place(z),place(x))));
        const N1=len(facing(f1)),N2=len(facing(faces[t2])),was=Math.min(thin(N1,...f1),thin(N2,...faces[t2])),now=Math.min(thin(la,...A),thin(lb,...B));
        if(now<Math.min(was*.5,.004))continue;
        // The baked shade must not change where the two diagonals cross.
        const x=cross(sub(pc,pa),cd),sa=clamp(dot(x,h)/(lh*lh),0,1),y=cross(sub(pc,pa),ab),sc=clamp(dot(y,h)/(lh*lh),0,1),dark=i=>nodes[i].shade;
        if(Math.abs(dark(a)*(1-sa)+dark(b)*sa-dark(c)*(1-sc)-dark(d)*sc)>9)continue;
        const gA=slope(A),gB=slope(B);let before=step(a,b,g[t1],up[t1],g[t2],up[t2]),after=step(d,c,gA,uA,gB,uB);
        for(const [m,q,face,gn,un] of [[a,d,t2,gA,uA],[c,a,t1,gA,uA],[d,b,t2,gB,uB],[b,c,t1,gB,uB]]){
          const e=sides.get(key(m,q));if(e.f.length!==2)continue;
          const other=e.f[0]===face?e.f[1]:e.f[0];if(other===t1||other===t2)continue;
          // Seen from the new face the side runs m -> q.
          const go=(gx,ux)=>{const D=sub(place(q),place(m)),l=len(D),E=D.map(v=>v/l),v=cross(E,ux),w=cross(up[other],E),r=along(gx,v),z=along(g[other],w);return Math.hypot(r[0]+z[0],r[1]+z[1],r[2]+z[2])*l;};
          before+=go(g[face],up[face]);after+=go(gn,un);
        }
        if(after>before*.97-1e-5)continue;
        turned++;sides.delete(k);sides.set(key(c,d),{a:Math.min(c,d),b:Math.max(c,d),f:[t1,t2]});
        faces[t1]=A;faces[t2]=B;g[t1]=gA;g[t2]=gB;up[t1]=uA;up[t2]=uB;
        const e1=sides.get(key(a,d));e1.f[e1.f.indexOf(t2)]=t1;const e2=sides.get(key(b,c));e2.f[e2.f.indexOf(t1)]=t2;
        for(const [m,q] of [[a,d],[d,b],[b,c],[c,a]]){again.add(key(m,q));for(const t of sides.get(key(m,q)).f)for(let z=0;z<3;z++)again.add(key(faces[t][z],faces[t][(z+1)%3]));}
      }
      queue=[...again];
    }
    return turned;
  }

  // Halves the sides whose middle lies furthest from the calm surface.
  function addPoints(sides,room){
    const miss=s=>{
      const a=nodes[s.a],b=nodes[s.b],d=sub(b.p,a.p),l=len(d);
      if(l<o.least||s.g<.5||a.inside+b.inside>.5||s.f.length!==2&&!(a.mid&&b.mid))return 0;
      const e=len(along(a.g.map((v,i)=>v-b.g[i]),d))/8*DEG;if(e<o.sag)return 0;
      let big=0,longest=l;for(const t of s.f){const f=faces[t];big+=len(facing(f))/2;for(let j=0;j<3;j++)longest=Math.max(longest,len(sub(place(f[j]),place(f[(j+1)%3]))));}
      return e*Math.min(1,Math.sqrt(big)/.03)*(l/longest);
    };
    let made=0;
    const list=[...sides.values()].map(s=>({s,w:miss(s)})).filter(q=>q.w>0).sort((x,y)=>y.w-x.w),done=new Set();
    for(const {s} of list){
      if(made>=room)break;
      if(s.f.some(t=>done.has(t)))continue;
      for(const t of s.f)done.add(t);
      const a=nodes[s.a],b=nodes[s.b],d=sub(b.p,a.p),more=along(a.g.map((v,i)=>v-b.g[i]),d),n=unit([0,1,2].map(c=>(a.n[c]+b.n[c])/2+(a.inside+b.inside>.05?0:more[c]/8))),mid=a.mid&&b.mid;
      if(mid)n[0]=0;
      const m=nodes.length;nodes.push({p:[0,1,2].map(c=>(a.p[c]+b.p[c])/2),n0:n,n:[...n],g:a.g.map((v,i)=>(v+b.g[i])/2),line:a.line.map((v,i)=>(v+b.line[i])/2),from:[s.a,s.b],mid,fresh:true,inside:(a.inside+b.inside)/2,shade:(a.shade+b.shade)/2});
      for(const t of s.f){const f=faces[t],j=f.findIndex((v,q)=>key(v,f[(q+1)%3])===key(s.a,s.b)),x=f[j],y=f[(j+1)%3],z=f[(j+2)%3];faces[t]=[x,m,z];faces.push([m,y,z]);}
      made++;
    }
    return made;
  }

  // How far every point is from the nearest rim or fold, as a share: 0 close to one and on narrow strips, 1 in the open.
  function openness(sides,ties){
    const tied=new Set(ties.flatMap(t=>[t.a,t.b])),cell=o.open,boxes=new Map(),box=v=>Math.floor(v/cell);
    for(const s of sides.values()){
      const a=place(s.a),b=place(s.b),rim=s.f.length===1&&a[0]+b[0]>1e-3&&!(tied.has(s.a)&&tied.has(s.b));
      if(!rim&&s.bend<o.crest)continue;
      const lo=[0,1,2].map(c=>box(Math.min(a[c],b[c])-o.open)),hi=[0,1,2].map(c=>box(Math.max(a[c],b[c])+o.open)),e={a,d:sub(b,a),n:nodes[s.a].n};
      for(let x=lo[0];x<=hi[0];x++)for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++){const k=[x,y,z].join();if(!boxes.has(k))boxes.set(k,[]);boxes.get(k).push(e);}
    }
    return nodes.map(q=>{
      let far=o.open;
      for(const {a,d,n} of boxes.get(q.p.map(box).join())??[]){if(dot(n,q.n)<0)continue;const v=sub(q.p,a),t=clamp(dot(v,d)/(dot(d,d)||1),0,1);far=Math.min(far,Math.hypot(v[0]-t*d[0],v[1]-t*d[1],v[2]-t*d[2]));}
      const t=clamp((far-o.edge)/(o.open-o.edge),0,1);return t*t*(3-2*t);
    });
  }

  // The long flow: on wide panels each point takes the light of a straight fit through everything within a few
  // hand widths, so a highlight runs from one end of the panel to the other. It fades out towards rims and folds.
  function flowOver(sides){
    const n=nodes.length,ties=overGaps(sides),share=openness(sides,ties).map(v=>v*o.flow);
    // The other side of the car is there too, as the mirror image, for panels that run across the middle.
    const p=[],light=[],near=[],area=new Float64Array(n*2),other=i=>nodes[i%n].mid?i%n:(i+n)%(2*n),flip=([x,y,z])=>[-x,y,z];
    for(const q of nodes){p.push(q.p);light.push(q.n);near.push([]);}
    for(const q of nodes){p.push(flip(q.p));light.push(flip(q.n));near.push([]);}
    const link=(a,b)=>{for(const [i,j] of [[a,b],[other(a),other(b)]]){near[i].push(j);near[j].push(i);}};
    for(const s of sides.values())if(s.bend<o.crest)link(s.a,s.b);
    for(const t of ties)link(t.a,t.b);
    for(const f of faces){const w=len(facing(f));for(const i of f){area[i]+=w;if(other(i)!==i)area[other(i)]+=w;else area[i]+=w;}}
    const first=light.map(v=>[...v]),seen=new Int32Array(2*n).fill(-1),fits=new Array(n);
    for(let i=0;i<n;i++){
      if(!share[i])continue;
      const a=p[i],m=first[i],up=clamp((m[1]-.4)*2,0,1),door=clamp((Math.abs(m[0])-.6)*3,0,1)*clamp((1.2-Math.abs(a[2]))*2,0,1)*o.door,hood=up*clamp((a[2]-.9)*3,0,1)*clamp((.57-Math.abs(a[0]))*6,0,1)*o.hood;
      const reach=(o.reach*(1+o.lid*up))**2,roll=.039+o.roll*up,u=unit(cross(m,Math.abs(m[1])<.8?[0,1,0]:[1,0,0])),v=cross(m,u),queue=[i],list=[];seen[i]=i;
      let mass=0,x=0,y=0,xx=0,xy=0,yy=0;
      for(let k=0;k<queue.length;k++){
        const j=queue[k],d=sub(p[j],a),q=first[j],r=(dot(d,d)+door*d[1]*d[1]-hood*d[0]*d[0])/reach;
        // On an even arc the two ends lean the opposite way, so this stays near 0.
        const lean=dot(m,d)+dot(q,d),bend=2-2*dot(m,q);
        if(r>=1||bend>.56||Math.abs(lean)>.08)continue;
        const w=(1-r)**4*Math.exp(-bend/roll-lean*lean/o.arc)*Math.min(.03,area[j]+1e-7),s=dot(d,u),t=dot(d,v);
        list.push(j,w,s,t);mass+=w;x+=w*s;y+=w*t;xx+=w*s*s;xy+=w*s*t;yy+=w*t*t;
        for(const h of near[j])if(seen[h]!==i){seen[h]=i;queue.push(h);}
      }
      // The value of the straight fit at the point itself is a weighted sum, so one weight per neighbour is enough.
      x/=mass;y/=mass;xx+=mass*(1.5e-5-x*x);xy-=mass*x*y;yy+=mass*(1.5e-5-y*y);
      const all=xx*yy-xy*xy,cx=(yy*x-xy*y)/all,cy=(xx*y-xy*x)/all,js=new Int32Array(list.length/4),ws=new Float64Array(js.length);
      for(let k=0;k<js.length;k++){js[k]=list[k*4];ws[k]=list[k*4+1]*(1/mass-cx*(list[k*4+2]-x)-cy*(list[k*4+3]-y));}
      fits[i]={js,ws};
    }
    for(let pass=0;pass<3;pass++){
      const next=fits.map(({js,ws},i)=>{
        const sum=[0,0,0];for(let k=0;k<js.length;k++){const l=light[js[k]],w=ws[k];sum[0]+=w*l[0];sum[1]+=w*l[1];sum[2]+=w*l[2];}
        const move=sub(unit(sum),first[i]),most=.125+.035*clamp(first[i][1],0,1),part=share[i]/(1+(len(move)/most)**4)**.25;
        const v=unit(first[i].map((t,c)=>t+part*move[c]));return nodes[i].mid?unit([0,v[1],v[2]]):v;
      });
      next.forEach((v,i)=>{light[i]=v;if(!nodes[i].mid)light[i+n]=flip(v);});
    }
    nodes.forEach((q,i)=>{q.share=share[i];q.n=light[i];});
    report.flow=share.reduce((a,b)=>a+b,0)/n;
  }

  // Fits the band between the flow and the calm surface in once more, so that no seam shows where the two meet.
  // The flow and the folds stand firm, the band is nearly free.
  function fitIn(){
    const sides=sidesOf(),was=nodes.map(q=>q.n0),name=q=>q.p.map(v=>Math.round(v*5000)).join(),spots=new Map();
    bonds(sides,'n');guess('n');
    for(const q of nodes)spots.set(name(q),(spots.get(name(q))??0)+1);
    const fold=new Set();nodes.forEach((q,i)=>{if(spots.get(name(q))>1)fold.add(i);});
    for(const s of sides.values())if(s.bend>=o.crest){fold.add(s.a);fold.add(s.b);}
    nodes.forEach((q,i)=>{
      const flow=Math.max(0,2*q.share-1)**2,calm=Math.max(0,1-2*q.share)**2;
      q.n0=q.n;q.fresh=false;q.firm*=o.loose+o.firm*flow+(fold.has(i)?o.crisp:o.rim)*calm;
    });
    report.steps+=settle(sides,200);
    nodes.forEach((q,i)=>q.n0=was[i]);
  }

  for(const q of nodes)q.shade=surface[q.at*4];
  findLines();
  let sides=sidesOf();bonds(sides,'n0');guess('n0');report.steps+=settle(sides);
  // Folds are easier to tell from noise once the panels are calm.
  bonds(sides,'n');report.steps+=settle(sides);
  report.turned+=turnSides();
  for(let round=0;round<o.rounds&&report.points<o.points;round++){
    sides=sidesOf();bonds(sides,'n');
    const made=addPoints(sides,Math.ceil((o.points-report.points)/(o.rounds-round)));
    if(!made)break;
    report.points+=made;report.turned+=turnSides();
    sides=sidesOf();bonds(sides,'n');report.steps+=settle(sides,150);report.turned+=turnSides();
  }
  if(o.flow){sides=sidesOf();bonds(sides,'n');flowOver(sides);fitIn();report.turned+=turnSides();}

  // ---- Writes both sides of the car.
  const out={pos:[],normal:[],color:[],surface:[],idx:[]},own=[],twin=[];
  const copy=(q,side,way)=>{
    const at=out.pos.length/3;out.pos.push(q.p[0]*way,q.p[1],q.p[2]);out.normal.push(q.n[0]*way,q.n[1],q.n[2]);
    if(q.from){const [a,b]=q.from.map(i=>side[i]);for(const [list,size] of [[out.color,3],[out.surface,4]])for(let c=0;c<size;c++)list.push(Math.round((list[a*size+c]+list[b*size+c])/2));}
    else{const i=way>0?q.at:q.twin;for(let c=0;c<3;c++)out.color.push(color[i*3+c]);for(let c=0;c<4;c++)out.surface.push(surface[i*4+c]);}
    return at;
  };
  nodes.forEach((q,i)=>{own[i]=copy(q,own,1);twin[i]=q.mid?own[i]:copy(q,twin,-1);});
  for(const [a,b,c] of faces)out.idx.push(own[a],own[b],own[c],twin[a],twin[c],twin[b]);
  // Mean and largest change of the light at the points that were there before, in degrees.
  const change=nodes.filter(q=>!q.from).map(q=>turn(q.n,q.n0));
  Object.assign(report,{mean:change.reduce((a,b)=>a+b,0)/change.length,most:Math.max(...change)});
  return {...out,report};
}
