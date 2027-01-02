import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cityCourses} from '../dist/cities/plan.mjs';
import {songdoGardens} from '../dist/cities/songdo-gardens.mjs';

test('Songdo promenades, landmark steps and garden edges stay outside the driving surface',async()=>{
 const track=cityCourses.find(c=>c.city==='songdo').create();
 await track.landscape();
 let X,Y,Z,U,V;
 const points=[];
 const g=songdoGardens(track,{
  align(x,y,z,u,v){X=x;Y=y;Z=z;U=u;V=v},tint:x=>x,
  box(x,y,z,w,h,d,c){for(const l of [-w/2,w/2])for(const a of [-d/2,d/2])put([x+l,y+h,z+a])},
  quad(a,b,c,d){for(const p of [a,b,c,d])put(p)}
 });
 function put([x,y,z]){
  const px=X+V*x+U*z,pz=Z-U*x+V*z;
  const dist=Math.sqrt(track.frames.reduce((q,f)=>Math.min(q,(f.x-px)**2+(f.z-pz)**2),Infinity));
  points.push({d:dist,x:px,y:y+Y,z:pz});
 }
 for(const side of [-1,1]){
  const f=track.frames[0],off=side*28;
  g.terrace(0,side,f,off,f.x+off*f.rx,f.y,f.z+off*f.rz,17,14);
 }
 g.edges();
 assert.ok(points.length>0);
 assert.ok(points.every(p=>Number.isFinite(p.y)&&p.d>9));
 for(const [s,x,y,z,tx,tz,w,kind] of g.beds){
  assert.ok([s,x,y,z,tx,tz,w].every(Number.isFinite));
  assert.ok(s>=0&&s<track.length&&w>0);
  assert.ok(Math.abs(Math.hypot(tx,tz)-1)<.001);
 }
 const zones=new Set(g.beds.map(b=>b.at(-1)));
 for(const kind of ['pine','avenue','garden','plaza','edge'])assert.ok(zones.has(kind));
});
