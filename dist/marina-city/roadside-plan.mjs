import {trackFrame} from '../race-core.mjs';
import {BLOCKS,CORNER_RADIUS,JUNCTIONS,START_ROWS,STREETS,WATER,pointInPolygon,streetDistance} from './plan.mjs?v=marina-lap-1';

const pad=.025;
const widthAt=(o,u,v)=>[o.x+o.tx*u-o.tz*v,o.z+o.tz*u+o.tx*v];
export const footprint=o=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>widthAt(o,u*o.w/2,v*o.d/2));
const rect=(x,z,w,d)=>footprint({x,z,w,d,tx:1,tz:0});
const solid=[
 ...BLOCKS.map(b=>rect(b.x,b.z,b.w+1,b.d+1)),rect(-110,-318,133,22),
 ...START_ROWS.map(({from,to,side})=>rect((from+to)/2,-280+side*19.2,to-from+.4,12.8)),
 rect(365,105,54,37),rect(300,220,25.8,90),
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
 if(!courseClearance(track,o))return false;
 // This paint is on the existing bridge rail, above the channel.
 if(o.kind==='bridge')return poly.every(([x,z])=>Math.abs(Math.abs(x-300)-12.5)<.14&&z>=176.5&&z<=263.5);
 return ![...solid,...WATER].some(p=>intersects(poly,p))&&
  (o.kind==='board'||!streets.some(p=>intersects(poly,p)));
}

const district=['harbour','tower','tower','civic','civic','bridge','bay','garden','garden','old'];
const palette={harbour:['cyan','pink'],tower:['cyan','violet'],civic:['gold','red'],bridge:['cyan','violet'],bay:['cyan','gold'],garden:['gold','red'],old:['pink','gold']};
export function roadsideLayout(track){
 const props=[],buildings=[];
 function place(f,side,offset,w,d,h,kind,tile,group,y=.1){
  const x=f.x+f.rx*side*offset,z=f.z+f.rz*side*offset;
  const o={x,z,tx:f.tx,tz:f.tz,w,d,h,y,kind,tile,group,side,s:f.s};
  if(!roadsideClearance(track,o)||buildings.some(p=>intersects(footprint(o),p)))return;
  if(kind==='front'||kind==='stall'||kind==='board'||kind==='tree')buildings.push(footprint(o));
  props.push(o);return o;
 }
 function stall(f,side,group,i,offset=16.2){
  return place(f,side,offset,6+(i%2)*2,4,4.5,'stall',`stall${i%3}`,group);
 }
 function lantern(f,side,group,i){
  return place(f,side,12.3,1.15,1.15,4.3,'lantern',i%3?'amber':'red',group);
 }
 function shop(f,side,group,i,w=18){
  const tile=group==='tower'?`tower${i%3}`:group==='civic'?`civic${i%3}`:`old${i%4}`;
  const height=group==='tower'?14+i%2*3:group==='civic'?11+i%3:8+i%3*1.65;
  return place(f,side,18.8,w,8.5,height,'front',tile,group);
 }
 function board(f,side,group,w,y=.15){
  return place(f,side,14.5,w,.5,2.65,'board','board',group,y);
 }
 for(const [leg,turn] of track.turns.entries()){
  const start=leg===0?0:track.turns[leg-1].s+CORNER_RADIUS*Math.PI/2,group=district[leg],end=turn.s,cornerEnd=end+CORNER_RADIUS*Math.PI/2;
  for(const side of [1,-1]){
   const colour=palette[group][side>0?0:1];
   if(leg)for(let s=start+2.5;s<end-2;s+=5.2){
    const f=trackFrame(track,s);
    place(f,side,10.63,4.1,.1,.16,'edge',colour,group,.58);
    if(leg===5&&f.z>179&&f.z<261)place(f,side,12.5,4.1,.12,.12,'bridge',colour,group,1.32);
   }
   for(let s=end+2.6;s<cornerEnd-2;s+=5.3)place(trackFrame(track,s),side,10.7,4,.1,.16,'edge',colour,group,.58);
   if(leg)for(let s=start+7,i=0;s<end-3;s+=8.8,i++){
    const f=trackFrame(track,s),beyond=[f.x+f.rx*side*16,f.z+f.rz*side*16];
    const nearMouth=STREETS.some(st=>streetDistance(...beyond,st)<st.width/2);
    if(nearMouth){
     if(i%2===0)board(f,side,group,8);
     continue;
    }
    const baySide=leg===6&&side<0||leg===7&&side<0;
    const parkSide=leg===3&&side<0||leg===6&&side>0||leg===7&&side>0||leg===8&&side>0;
    if(leg===5){if(i%2===0)lantern(f,side,group,i);continue;}
    if(baySide){
     if(i%5===2&&leg===6)place(f,side,14,4,2.2,2.8,'stall','stall1',group);
     else lantern(f,side,group,i);
    }else if(parkSide||leg===8&&side<0&&i%5<2){
     if(i%3!==1)stall(f,side,group,i);
     else place(f,side,16.8,4.8,4.8,7.7,'tree','leaves',group);
     lantern(f,side,group,i);
    }else{
     if(i%2===0&&!shop(f,side,group,i,leg===9?16:16.5))stall(f,side,group,i);
     if(i%3!==1)lantern(f,side,group,i);
    }
   }
  }
  // Face the braking driver with a low wall, a shop end, or a lit island.
  const outside=turn.direction,vertex=JUNCTIONS[(leg+1)%JUNCTIONS.length];
  for(const [i,t] of [.13,.34,.55,.76,.93].entries()){
   const f=trackFrame(track,end+(cornerEnd-end)*t);
   if(!shop(f,outside,group,i,10)&&!stall(f,outside,group,i,17))board(f,outside,group,9);
   lantern(f,outside,group,i);
  }
  const f=trackFrame(track,end+(cornerEnd-end)*.5);
  // Across the intersection, the cut-back corner leaves a gap to the old street grid.
  if(Math.hypot(f.x-vertex[0],f.z-vertex[1])>12)board(f,outside,group,16);
 }
 return props;
}
