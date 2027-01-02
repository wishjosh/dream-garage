import survey from './survey.mjs?v=queenstown-1';
const {length,points,land,mx,mz,cx,cy}=survey;

const mix=(x,y,t)=>x+(y-x)*t;
function valley(x,z){
 const c=Math.min(land[0].length-1.001,Math.max(0,cx+x/mx)),r=Math.min(land.length-1.001,Math.max(0,cy+z/mz));
 const a=Math.floor(c),b=Math.floor(r);
 const row=k=>mix(land[k][a],land[k][a+1],c-a);
 const h=mix(row(b),row(b+1),r-b);
 return h<1?-1.2:h*.73;
}
export function createQueenstown(){
 return createHillTrack(points,length,valley,'queenstown-1','퀸스타운');
}
export function createHillTrack(points,length,valley,id,name){
 const step=length/points.length;
 const n=points.length,grid=new Map(),cell=32;
 const frames=points.map(([x,z,y],i)=>{
  const a=points[(i+n-1)%n],b=points[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const tx=(b[0]-a[0])/l,tz=(b[1]-a[1])/l;
  for(let u=Math.floor((x-68)/cell);u<=Math.floor((x+68)/cell);u++){
   for(let v=Math.floor((z-68)/cell);v<=Math.floor((z+68)/cell);v++){
    const id=u*1024+v;if(!grid.has(id))grid.set(id,[]);grid.get(id).push(i);
   }
  }
  return {x,z,y,tx,tz,rx:tz,rz:-tx,s:i*step};
 });
 // Solve for the road cross-section: normal lines converge on the inside of a bend.
 function height(x,z){
  const local=grid.get(Math.floor(x/cell)*1024+Math.floor(z/cell));
  if(!local)return valley(x,z);
  let best=65*65,j=-1;
  for(let k=0;k<local.length;k++){
   const i=local[k],a=frames[i],dx=x-a.x,dz=z-a.z,d=dx*dx+dz*dz;
   if(d<best){best=d;j=i}
  }
  if(j<0)return valley(x,z);
  const a=frames[j],u=(x-a.x)*a.tx+(z-a.z)*a.tz;
  const b=frames[(j+(u>=0?1:n-1))%n],v=(x-b.x)*b.tx+(z-b.z)*b.tz;
  const t=Math.abs(u-v)<1e-6?0:Math.min(1,Math.max(0,u/(u-v)));
  const y=mix(a.y,b.y,t),d=Math.sqrt(best);
  if(d<=12)return y;
  const w=Math.min(1,(d-12)/53);
  return mix(y,valley(x,z),w*w*(3-2*w));
 }
 const xs=frames.map(f=>f.x),zs=frames.map(f=>f.z);
 return {id,name,length,frames,height,waterAt:(x,z)=>height(x,z)<0,
  bounds:{xmin:Math.min(...xs),xmax:Math.max(...xs),zmin:Math.min(...zs),zmax:Math.max(...zs)}};
}
export const QUEENSTOWN={
 key:'queenstown',id:'queenstown-1',name:'퀸스타운',shortName:'퀸스타운',type:'호숫가 · 고저차',
 description:'산등성이를 넘어 와카티푸 호숫가를 달려요.',focus:'언덕을 넘기 전 감속하기',
 sectors:[[0,'퀸스타운 시내','QUEENSTOWN'],[.13,'운동장','RECREATION'],[.235,'오르막','ASCENT'],[.34,'고갯마루','SUMMIT'],[.41,'호수 내리막','LAKE VIEW'],[.56,'호숫가','WAKATIPU'],[.72,'정원 길','GARDENS'],[.87,'선착장','WHARF']].map(([at,name,sign])=>({at,name,sign})),
 create:createQueenstown
};
