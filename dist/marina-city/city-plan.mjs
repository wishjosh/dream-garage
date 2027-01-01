import {trackFrame} from '../race-core.mjs?v=marina-cups-1';
import {BLOCKS,CORNER_RADIUS,STREETS,WATER,pointInPolygon} from './plan.mjs?v=overhaul-2';
import {seeded} from '../course-scenery.mjs?v=marina-cups-1';

const pad=.025;
const widthAt=(o,u,v)=>[o.x+o.tx*u-o.tz*v,o.z+o.tz*u+o.tx*v];
export const footprint=o=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>widthAt(o,u*o.w/2,v*o.d/2));
const rect=(x,z,w,d)=>footprint({x,z,w,d,tx:1,tz:0});
const solid=[
 ...BLOCKS.map(b=>rect(b.x,b.z,b.w+1,b.d+1)),rect(-110,-308,136,42),
 rect(365,105,54,37),rect(85,277,306,9),
 ...Array.from({length:10},(_,i)=>rect(-60+i*28,283,5,5)),rect(300,220,25.8,90),
 ...Array.from({length:8},(_,i)=>rect(350+(i%2)*48,60+Math.floor(i/2)*28,8,8))
];
const streets=STREETS.map(({a,b,width})=>{
 const dx=b[0]-a[0],dz=b[1]-a[1],w=Math.hypot(dx,dz);
 return footprint({x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,w,d:width,tx:dx/w,tz:dz/w});
});
const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
function crosses(a,b,c,d){
 if(Math.max(a[0],b[0])<Math.min(c[0],d[0])||Math.max(c[0],d[0])<Math.min(a[0],b[0])||
    Math.max(a[1],b[1])<Math.min(c[1],d[1])||Math.max(c[1],d[1])<Math.min(a[1],b[1]))return false;
 return cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0;
}
const edges=p=>p.map((a,i)=>[a,p[(i+1)%p.length]]);
function intersects(a,b){
 return a.some(p=>pointInPolygon(...p,b))||b.some(p=>pointInPolygon(...p,a))||
  edges(a).some(([p,q])=>edges(b).some(([r,s])=>crosses(p,q,r,s)));
}
function pointSegment([x,z],[ax,az],[bx,bz]){
 const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
 return Math.hypot(x-ax-t*dx,z-az-t*dz);
}
export function courseClearance(track,o,limit=10.4){
 const poly=footprint(o),sides=edges(poly),reach=Math.hypot(o.w,o.d)/2+limit+3;
 for(let i=0;i<track.frames.length;i++){
  const a=track.frames[i],b=track.frames[(i+1)%track.frames.length];
  if(Math.abs(a.x-o.x)>reach||Math.abs(a.z-o.z)>reach)continue;
  const p=[a.x,a.z],q=[b.x,b.z];
  if(pointInPolygon(...p,poly)||sides.some(([r,s])=>crosses(p,q,r,s)||
     Math.min(pointSegment(p,r,s),pointSegment(q,r,s),pointSegment(r,p,q),pointSegment(s,p,q))<limit+pad))return false;
 }
 return true;
}
export function roadsideClearance(track,o){
 const poly=footprint(o);
 return courseClearance(track,o)&&![...solid,...WATER,...streets].some(p=>intersects(poly,p));
}

const arc=CORNER_RADIUS*Math.PI/2;
// Which sides of a leg stay open: the bay, the river and the parks give the towers room to be seen.
const OPEN={3:[-1],5:[1,-1],6:[1,-1],7:[1,-1],8:[1]};
export const legStart=(track,leg)=>leg?track.turns[leg-1].s+arc:track.turns.at(-1).s+arc-track.length;

// The street wall of dark towers: every building stands clear of the course, the water, the other streets and
// the blocks behind it. `d` shrinks where there is less room.
export function cityLayout(track){
 const random=seeded(41),out=[],taken=[];
 function place(s,side,w,h,depths,gap,kind,group){
  const f=trackFrame(track,s);
  for(const d of depths){
   const off=gap+d/2,o={x:f.x+f.rx*side*off,z:f.z+f.rz*side*off,tx:f.tx,tz:f.tz,w,d,h,off,kind,group,side,s:f.s},poly=footprint(o);
   if(roadsideClearance(track,o)&&!taken.some(p=>Math.hypot(p.x-o.x,p.z-o.z)<(p.r+Math.hypot(w,d)/2)&&intersects(poly,p.poly))){
    taken.push({x:o.x,z:o.z,poly,r:Math.hypot(w,d)/2});out.push(o);return o;
   }
  }
  return null;
 }
 for(const [leg,turn] of track.turns.entries()){
  const from=legStart(track,leg),to=turn.s;
  for(const side of [1,-1]){
   const open=OPEN[leg]?.includes(side);
   for(let s=from+2;s<to-2;){
    if(open){s+=20;continue;}
    const w=Math.min(17+random()*13,to-s),r=random(),h=r<.2?15+random()*6:r<.72?26+random()*18:46+random()*24;
    // Where a side street opens, try a narrower house beside it.
    if(w>8&&!place(s+w/2,side,w-.4,h,[17,12,8],13.6,'tower',leg)&&w>13)for(const k of [.25,.75])place(s+w*k,side,w/2-.6,h*.6,[12,8,5],13.6,'tower',leg);
    s+=w;
   }
  }
  // Towers stand round the outside of every bend and close the view until it opens.
  const outside=turn.direction;
  for(let i=0;i<4;i++)place(to+arc*(i+.5)/4,outside,18,24+random()*34,[14,9,6],17.5+(i%2)*3,'tower',leg);
  for(let i=0;i<3;i++)place(to+arc*(i+.5)/3,outside,13,12+random()*8,[9,6],15.5,'tower',leg);
 }
 return out;
}
