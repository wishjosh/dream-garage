import * as T from './vendor/three.module.js';
import {trackFrame} from './race-core.mjs?v=marina-cups-1';
import {PRACTICE} from './race-courses.mjs?v=songdo-garden-1';
import {sky, boards, paintSign} from './queenstown/scene.mjs?v=songdo-garden-1';

const types={'city-geometry-1':'tour','geometry-rhythm-1':'rhythm','drift-park-1':'park'};
export const yardFor=track=>PRACTICE[types[track.id]];
export function landscape(scene,track){
 sky(scene,track,1750);
 const {xmin,xmax,zmin,zmax}=track.bounds;
 const cx=(xmin+xmax)/2,cz=(zmin+zmax)/2;
 // An unmarked grass perimeter, no landmarks or geographical backdrop.
 const geo=new T.PlaneGeometry(2800,2800,128,128).rotateX(-Math.PI/2);
 const pos=geo.attributes.position,cols=[];
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=pos.getZ(i),d=Math.max(Math.abs(x)-(xmax-xmin)/2,Math.abs(z)-(zmax-zmin)/2);
  const u=Math.max(0,Math.min(1,(d-40)/225)),h=36+17*Math.sin(x*.017+z*.008)+10*Math.cos(z*.025)+5*Math.sin(x*.035-z*.021);
  pos.setY(i,u*h-1);
  const c=new T.Color('#71995b').lerp(new T.Color('#526f64'),Math.min(1,u*h/68));
  cols.push(c.r,c.g,c.b);
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));geo.computeVertexNormals();
 const hills=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true}));hills.position.set(cx,0,cz);scene.add(hills);
 return {sunDirection:new T.Vector3(-.5,.8,-.32).normalize(),spec:{haze:'#c6dceb',ground:[.33,.88,.62],sun:{height:50}}};
}
export function equipment(scene,track,turns,trackside,white){
 const {ink,sign}=yardFor(track);
 const group=new T.Group();group.name=sign;scene.add(group);
 const box=(s,l,y,w,h,d,c)=>trackside(s,l,y,w,h,d,white,c);
 boards(scene,{...track,colour:ink,sign:sign+'  /  TEST TRACK',height:()=>0},box);
 const signs=new Map();
 function signAt(s,side,text){
  if(!signs.has(text))signs.set(text,paintSign(256,192,(g,w,h)=>{
   g.fillStyle='#172831';g.fillRect(0,0,w,h);g.fillStyle='#fff';g.fillRect(7,7,w-14,h-14);
   g.fillStyle='#142534';g.textAlign='center';g.font='900 120px Arial';g.fillText(text,w/2,132);
   g.fillStyle=ink;g.fillRect(7,152,w-14,33);
  }));
  const f=trackFrame(track,s),m=new T.Mesh(new T.PlaneGeometry(1.85,1.39),signs.get(text));
  m.position.set(f.x+side*10*f.rx,1.72,f.z+side*10*f.rz);m.rotation.y=Math.atan2(-f.tx,-f.tz);
  group.add(m);box(s,side*10,1,.12,2,.12,'#536573');
 }
 // Short tyre stacks sit behind the rail at the outside of the tighter turns.
 const tyres=[];
 const cones=[];
 function cone(s,l){
  const f=trackFrame(track,s);
  cones.push([f.x+f.rx*l,f.z+f.rz*l]);
  box(s,l,.045,.54,.084,.54,'#25313c');
 }
 const drift=sign==='DRIFT';
 // Brake boards count down to the turn, with a clear opening on short straights.
 for(const [i,t] of turns.entries()){
  const last=i?turns[i-1].end:turns.at(-1).end-track.length;
  for(const metres of [100,50,25]){
   if(t.start-last<metres+10)continue;
   const s=t.start-metres;
   signAt(s,-t.direction,String(metres));
   for(const a of [-1,1])box(s,a*6.65,.058,1.4,.008,.32,metres===100?'#ffffff':'#f3c44e');
  }
  for(let s=t.start;s<t.end;s+=5){
   const outer=-t.direction;
   if(s<t.start+18||drift)cone(s,t.direction*7.72);
   if(s<t.start+32){
    for(let j=0;j<5;j++){
     const f=trackFrame(track,s+j),l=outer*11.2;
     tyres.push([f.x+f.rx*l,f.z+f.rz*l,(s-t.start)%10?ink:'#eff3ed']);
    }
   }
   if(drift)for(const l of [2.15,2.7])box(s,t.direction*l,.057,.31,.006,5.2,'#33343a');
  }
 }
 if(sign==='BASIC'){
  for(let s=35;s<track.length-36;s+=12){
   if(turns.some(t=>s>t.start-28&&s<t.end+18))continue;
   for(const side of [-1,1])box(s,side*3.75,.057,.14,.008,4,'#f6f3e7');
  }
 }
 for(let s=20;s<track.length;s+=53){
  for(const side of [-1,1]){
   box(s,side*11,.95,.22,1.9,.23,'#f9fbfd');
   box(s,side*11,1.45,.24,.36,.25,ink);
  }
 }
 // Low pit garages, glass control room and flag poles on the start straight.
 for(let i=-4;i<=4;i++){
  const s=i*7.8;
  box(s,-22,2.6,12,5.2,7.74,'#bac4cc');box(s,-22,5.33,13.4,.4,7.81,'#263942');
  box(s,-15.88,2.14,.3,4.28,6.7,'#263038');box(s,-15.6,4.7,.45,.55,7.8,ink);
  for(let j=0;j<7;j++)box(s,-15.68,.56+j*.5,.18,.46,6.34,'#697884');
  if(Math.abs(i)<2){
   box(s,-21,7.3,10,3.7,7.8,'#28404d');box(s,-21,9.2,11,.36,7.8,'#f8fbff');
   for(const l of [-3,0,3])box(s+l,-15.93,7.37,.2,3.5,.18,'#b6c8d5');
  }
  box(s,13,3.8,.105,7.6,.105,'#60737d');box(s+.66,13,5.43,.05,4.4,1.32,i%2?ink:'#f4f8fa');
 }
 const stack=new T.InstancedMesh(new T.CylinderGeometry(.49,.49,.31,12),new T.MeshLambertMaterial(),tyres.length*3);
 tyres.forEach(([x,z,c],i)=>{
  for(let j=0;j<3;j++){
   stack.setMatrixAt(i*3+j,new T.Matrix4().makeTranslation(x,.17+j*.34,z));
   stack.setColorAt(i*3+j,new T.Color(j===0?'#272e37':c));
  }
 });
 stack.castShadow=true;group.add(stack);
 // Trees stay outside the track's bounding box so the braking zones remain visible.
 const {xmin,xmax,zmin,zmax}=track.bounds, trees=[];
 for(let i=0;i<300;i++){
  const r=i*.618033989%1,k=58+38*Math.sin(i*2.3);
  const x=i%2?xmin+(xmax-xmin)*r:i%4?xmin-k:xmax+k;
  const z=i%2?(i%4===1?zmin-k:zmax+k):zmin+(zmax-zmin)*r;
  trees.push([x,z,5+Math.sin(i*1.95)*2]);
 }
 const belt=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial(),trees.length);
 trees.forEach(([x,z,h],i)=>{
  belt.setMatrixAt(i,new T.Matrix4().makeScale(3.3,h,3.5).setPosition(x,h*.56,z));
  belt.setColorAt(i,new T.Color(i%2?'#466743':'#4f7954'));
 });
 group.add(belt);
 for(const [top,base,h,y,col] of [[.05,.24,.85,.505,'#fa511a'],[.118,.17,.2,.51,'#ffffff']]){
  const m=new T.InstancedMesh(new T.CylinderGeometry(top,base,h,10),new T.MeshLambertMaterial({color:col}),cones.length);
  cones.forEach(([x,z],i)=>m.setMatrixAt(i,new T.Matrix4().makeTranslation(x,y,z)));
  m.castShadow=true;group.add(m);
 }
 return {group,stats:{practice:sign,cones:cones.length}};
}