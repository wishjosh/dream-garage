import * as T from '../vendor/three.module.js';

// The large rocks were photographed from the front, so each model is only a leaning shell: hollow from the
// side and from behind. This hangs a wall of rounded stone from the open edge of the shell down to the ground
// all the way round. The front keeps every triangle and its picture, and nothing more has to be downloaded.
const hash=(a,b,c=0)=>{const x=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return x-Math.floor(x);};

// The longest open edge of a mesh, as a closed list of vertex numbers.
export function openEdge(geometry){
 const p=geometry.attributes.position,index=geometry.index,count=index?index.count:p.count,at=i=>index?index.getX(i):i,same=new Map(),id=[];
 for(let i=0;i<p.count;i++){const k=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*500)).join();if(!same.has(k))same.set(k,i);id.push(same.get(k));}
 const edges=new Map();
 for(let i=0;i<count;i+=3){const t=[0,1,2].map(j=>id[at(i+j)]);for(let j=0;j<3;j++){const a=t[j],b=t[(j+1)%3];if(a===b)continue;const back=b+'>'+a;if(edges.has(back))edges.delete(back);else edges.set(a+'>'+b,[a,b]);}}
 const next=new Map();for(const [a,b] of edges.values()){if(!next.has(a))next.set(a,[]);next.get(a).push(b);}
 let best=[],length=0;
 for(const start of [...next.keys()]){
  const loop=[start];let v=start,l=0;
  while(next.get(v)?.length){const w=next.get(v).pop();l+=Math.hypot(p.getX(w)-p.getX(v),p.getY(w)-p.getY(v),p.getZ(w)-p.getZ(v));v=w;if(v===start)break;loop.push(v);}
  if(v===start&&l>length){best=loop;length=l;}
 }
 return best;
}

// patch: one clean face in the rock's own picture, [u0, v0, u1, v1]. It runs back and
// forth along the wall without a jump; metres is how much rock its full width covers.
export function closeBack(geometry,{patch:[u0,v0,u1,v1],metres=9,stone=3.4,bulge=1.15,grain=1.15,seed=1}){
 const p=geometry.attributes.position,rim=openEdge(geometry).map(i=>new T.Vector3().fromBufferAttribute(p,i)),n=rim.length;
 if(n<8)return geometry;
 // Evenly spaced columns along a smoothed copy of the edge, seen from above.
 const flat=rim.map((_,i)=>{let x=0,z=0,y=Infinity,w=0;for(let k=-4;k<=4;k++){const q=rim[(i+k+n)%n],g=5-Math.abs(k);x+=q.x*g;z+=q.z*g;w+=g;if(Math.abs(k)<2)y=Math.min(y,q.y);}return {x:x/w,z:z/w,y};});
 const run=[0];for(let i=0;i<n;i++){const a=flat[i],b=flat[(i+1)%n];run.push(run[i]+Math.hypot(b.x-a.x,b.z-a.z)+Math.abs(b.y-a.y)*.35);}
 const total=run[n],columns=Math.max(12,Math.round(total/grain)),tall=Math.max(...rim.map(q=>q.y)),rows=Math.max(2,Math.round(tall/grain));
 let area=0;for(let i=0;i<n;i++){const a=flat[i],b=flat[(i+1)%n];area+=a.x*b.z-b.x*a.z;}
 const sign=area>0?1:-1,along=t=>{t=((t%total)+total)%total;let i=0;while(i<n-1&&run[i+1]<t)i++;const f=(t-run[i])/Math.max(1e-6,run[i+1]-run[i]),a=flat[i],b=flat[(i+1)%n];return {x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,y:a.y+(b.y-a.y)*f};};
 // Rounded stones: how far the wall stands out here, and how deep in a joint it is.
 const cells=Math.round(total/stone),wide=total/cells;
 function stones(t,y){
  const c=t/wide,r=y/(stone*.8);let one=9,two=9,size=1;
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   const a=Math.floor(c)+i,b=Math.floor(r)+j,w=((a%cells)+cells)%cells,d=Math.hypot(a+.5+(hash(w,b,seed)-.5)*.75+(b%2?.25:-.25)-c,(b+.5+(hash(w,b,seed+3)-.5)*.6-r)*.9);
   if(d<one){two=one;one=d;size=.6+.7*hash(w,b,seed+7);}else if(d<two)two=d;
  }
  return {out:Math.sqrt(Math.max(0,1-(one/.95)**2))*size,joint:Math.min(1,(two-one)/.32)};
 }
 const position=[],uv=[],colour=[],index=[];
 const swing=m=>{const k=(m%2+2)%2;return k>1?2-k:k;},high=metres*(v1-v0)/(u1-u0);
 const picture=(t,y)=>[u0+(u1-u0)*swing((t+1.1*Math.sin(y*.9+t*.31))/metres),v1-(v1-v0)*swing((y+1.2+.7*Math.sin(t*.63))/high)];
 const put=(x,y,z,t,h,shade)=>{position.push(x,y,z);uv.push(...picture(t,h));colour.push(shade,shade,shade);return position.length/3-1;};
 const top=rim.map((q,i)=>put(q.x,q.y,q.z,run[i],q.y,.9)),grid=[];
 for(let r=1;r<=rows;r++){
  const line=[];
  for(let c=0;c<columns;c++){
   const t=c/columns*total,q=along(t),a=along(t-1.2),b=along(t+1.2),l=Math.hypot(b.x-a.x,b.z-a.z)||1,nx=sign*(b.z-a.z)/l,nz=-sign*(b.x-a.x)/l;
   const k=r/rows,y=q.y*(1-k)-1.1*k,{out,joint}=stones(t,y),grown=Math.min(1,q.y/3)*Math.min(1,k*rows/1.4),off=grown*(bulge*out+.35*k);
   line.push(put(q.x+nx*off,y+grown*(hash(c,r,seed+9)-.5)*.35,q.z+nz*off,t,y,(.36+.64*joint)*(.82+.18*Math.min(1,Math.max(0,y)/2.5))));
  }
  grid.push(line);
 }
 // Join the uneven edge of the shell to the first even row.
 {
  let i=0,c=0;const line=grid[0];
  while(i<n||c<columns){
   const nextTop=i<n?run[i+1]:Infinity,nextLow=c<columns?(c+1)/columns*total:Infinity;
   if(nextTop<=nextLow){index.push(top[i%n],line[c%columns],top[(i+1)%n]);i++;}
   else{index.push(top[i%n],line[c%columns],line[(c+1)%columns]);c++;}
  }
 }
 for(let r=0;r<rows-1;r++)for(let c=0;c<columns;c++){const d=(c+1)%columns;index.push(grid[r][c],grid[r+1][c],grid[r+1][d],grid[r][c],grid[r+1][d],grid[r][d]);}
 const wall=new T.BufferGeometry();wall.setAttribute('position',new T.Float32BufferAttribute(position,3));wall.setIndex(index);
 // Outward faces, whichever way round the edge ran.
 wall.computeVertexNormals();
 {const m=grid[0].length>>1,g=wall.attributes.normal;let s=0;for(const line of grid)for(let c=0;c<columns;c++){const t=c/columns*total,a=along(t-1.2),b=along(t+1.2);s+=g.getX(line[c])*sign*(b.z-a.z)-g.getZ(line[c])*sign*(b.x-a.x);}if(s<0){for(let i=0;i<index.length;i+=3)[index[i],index[i+1]]=[index[i+1],index[i]];wall.setIndex(index);wall.computeVertexNormals();}}
 const start=p.count,front=geometry.attributes,out=new T.BufferGeometry(),read=(a,size)=>{const list=[];for(let i=0;i<a.count;i++)for(let k=0;k<size;k++)list.push(a.getComponent(i,k));return list;};
 out.setAttribute('position',new T.Float32BufferAttribute([...read(front.position,3),...position],3));
 out.setAttribute('normal',new T.Float32BufferAttribute([...read(front.normal,3),...wall.attributes.normal.array],3));
 out.setAttribute('uv',new T.Float32BufferAttribute([...read(front.uv,2),...uv],2));
 out.setAttribute('color',new T.Float32BufferAttribute([...new Array(start*3).fill(1),...colour],3));
 const list=[];for(let i=0;i<(geometry.index?.count??start);i++)list.push(geometry.index?geometry.index.getX(i):i);
 out.setIndex([...list,...index.map(i=>i+start)]);
 out.userData.wall=index.length/3;
 return out;
}
