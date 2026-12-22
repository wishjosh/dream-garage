import {trackFrame} from '../race-core.mjs';
import {BLOCKS,CORNER_RADIUS,START_ROWS,STREETS,WATER,pointInPolygon} from './plan.mjs?v=marina-lap-1';

const pad=.025;
const widthAt=(o,u,v)=>[o.x+o.tx*u-o.tz*v,o.z+o.tz*u+o.tx*v];
export const footprint=o=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>widthAt(o,u*o.w/2,v*o.d/2));
const rect=(x,z,w,d)=>footprint({x,z,w,d,tx:1,tz:0});
const solid=[
 ...BLOCKS.map(b=>rect(b.x,b.z,b.w+1,b.d+1)),rect(-110,-318,133,22),
 ...START_ROWS.map(({from,to,side})=>rect((from+to)/2,-280+side*19.2,to-from+.4,12.8)),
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
 if(!courseClearance(track,o))return false;
 // This paint is on the existing bridge rail, above the channel.
 if(o.kind==='bridge')return poly.every(([x,z])=>Math.abs(Math.abs(x-300)-12.5)<.14&&z>=176.5&&z<=263.5);
 return ![...solid,...WATER].some(p=>intersects(poly,p))&&
  (o.kind==='board'||!streets.some(p=>intersects(poly,p)));
}

const district=['harbour','tower','tower','civic','civic','bridge','bay','garden','garden','old'];
const palette={harbour:['cyan','pink'],tower:['cyan','violet'],civic:['gold','red'],bridge:['cyan','violet'],bay:['cyan','gold'],garden:['gold','red'],old:['pink','gold']};
const arc=CORNER_RADIUS*Math.PI/2;
const startOf=(track,i)=>i?track.turns[i-1].s+arc:0;

// The lowest part of a hanging lantern is 6.7 m above the road.
export function garlands(track){
 const rows=[];
 for(const [leg,turn] of track.turns.entries()){
  if(!leg||leg===5)continue;
  const start=startOf(track,leg),n=Math.round((turn.s-start)/(leg>=6?24:34));
  for(let i=0;i<n;i++){
   const f=trackFrame(track,start+(i+.5)*(turn.s-start)/n);
   rows.push({...f,low:6.7,group:district[leg]});
  }
 }
 return rows;
}

export function roadsideLayout(track){
 const props=[],occupied=[];
 function place(f,side,offset,w,d,h,kind,tile,group,y=.1){
  const x=f.x+f.rx*side*offset,z=f.z+f.rz*side*offset;
  const o={x,z,tx:f.tx,tz:f.tz,w,d,h,y,kind,tile,group,side,s:f.s};
  if(kind==='stall'){
   const nearby=props.filter(p=>p.kind==='stall'&&Math.abs(p.s-f.s)<12);
   for(let j=0;j<4&&nearby.some(p=>p.tile===o.tile);j++)o.tile='stall'+(Number(o.tile.at(-1))+1)%4;
  }
  const radius=Math.hypot(w,d)/2,poly=footprint(o);
  if(!roadsideClearance(track,o)||occupied.some(p=>Math.abs(p.x-x)<radius+p.radius&&Math.abs(p.z-z)<radius+p.radius&&intersects(poly,p.poly)))return;
  occupied.push({x,z,poly,radius});
  props.push(o);return o;
 }
 function board(f,side,group,w,tile=Math.floor(f.s/w)%2?'board':'wave',offset=12.5){
  return place(f,side,offset,w,.24,2.95,'board',tile,group);
 }
 function stall(f,side,group,i,w=7.5,offset=15.25){
  return place(f,side,offset,w,4,4.9,'stall','stall'+(i%4),group);
 }
 function shop(f,side,group,i,w){
  const style=['tower','civic'].includes(group)?group:'old',n=style==='old'?6:5;
  const height=style==='tower'?15+i%3*1.8:style==='civic'?12+i%2*1.8:8.6+i%3*1.7;
  return place(f,side,17.55,w,9,height,'front',style+(i%n),group);
 }
 function planter(f,side,group){
  return place(f,side,11.8,2.45,1,1.25,'planter','leaves',group);
 }
 for(const [leg,turn] of track.turns.entries()){
  const start=startOf(track,leg),group=district[leg],end=turn.s,outside=turn.direction;
  // Tangent panels follow the outer kerb. The arrow faces the approaching cars.
  for(let i=0;i<9;i++){
   const f=trackFrame(track,end+arc*(i+.5)/9);
   board(f,outside,group,7.99,i===4||i===6?(outside>0?'right':'left'):i%2?'wave':'board',11.25);
   if(i%2===0)planter(f,-outside,group);
  }
  for(let i=0;i<9;i++){
   const f=trackFrame(track,end+arc*(i+.5)/9);
   if(!stall(f,outside,group,i,8.3,15.6))stall(f,outside,group,i,7.8,23);
  }
  for(const side of [1,-1]){
   const colour=palette[group][side>0?0:1];
   for(let s=leg?start+2.5:end+2.5;s<end+arc;s+=5.2){
    const f=trackFrame(track,s);
    if(leg===5&&f.z>175&&f.z<265){
     if(f.z>178.6&&f.z<261.4)place(f,side,12.5,4.1,.12,.12,'bridge',colour,group,1.32);
    }else place(f,side,10.64,s>end&&side!==outside?2.8:4,.1,.14,'edge',colour,group,.62);
   }
   if(!leg)continue;
   const bay=(leg===6||leg===7)&&side<0,park=leg===3&&side<0||leg>=6&&leg<=8&&side>0;
   const count=Math.round((end-start)/(park||bay||leg===5?8:leg===9?15:18)),step=(end-start)/count;
   for(let k=0;k<count;k++){
    const s=start+(k+.5)*step,f=trackFrame(track,s),i=k+(side<0?2:0)+leg;
    if(leg===5&&f.z>=170&&f.z<265)continue;
    if(bay||leg===5){
     if(k%5===1)place(f,side,13.65,5,2.5,3.8,'stall','stall'+i%4,group);
     else if(k%3===0)planter(f,side,group);
    }else if(park){
     if(!stall(f,side,group,i,step-.17))board(f,side,group,step-.15);
     if(k%2===0)place(f,side,21,6,6,9,'tree','leaves',group);
    }else if(!shop(f,side,group,i,step-.2)){
     for(const j of [-1,1]){
      const slot=trackFrame(track,s+j*step/4);
      if(!stall(slot,side,group,i*2+(j+1)/2+(side<0?2:0),step/2-.25))board(slot,side,group,step/2-.2);
     }
    }
    if(!bay&&k%3===1)planter(f,side,group);
   }
   for(let s=start+3;s<end;s+=7.5)place(trackFrame(track,s),side,11.05,.24,.24,1,'post','amber',group);
  }
 }
 return props;
}
