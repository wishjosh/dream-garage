import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../dist/vendor/three.module.js';
import {createBreakables,touches,GIVE} from '../dist/roadside/breakables.mjs';
import {closeBack,openEdge} from '../dist/roadside/rock-back.mjs';

const yard=()=>createBreakables({poles:[{x:0,y:0,z:10,yaw:Math.PI/2,height:6.4,colour:'#ffb52e'},{x:0,y:0,z:60,yaw:Math.PI/2,height:6.4,colour:'#ffffff'}],
 blocks:[{x:.5,y:0,z:20,yaw:0}],material:new T.MeshBasicMaterial(),random:()=>.4});
function drive(set,{speed=30,x=-.3,seconds=4}={}){
 const car={id:'player',x,z:0,heading:0,speed,velocity:[0,0,speed]},hits=[];
 for(let t=0;t<seconds;t+=1/60){car.z+=speed/60;hits.push(...set.step(1/60,car.z<40?[car]:[]));}
 return hits;
}
test('a car snaps a flag pole and knocks a block away once, for very little speed',()=>{
 const set=yard(),hits=drive(set,{seconds:9});
 assert.deepEqual(hits.map(h=>h.kind),['pole','block']);
 for(const h of hits){assert.equal(h.id,'player');assert.ok(h.keep>.95&&h.keep<1);}
 const {poles,blocks}=set.states();
 assert.ok(poles[0].broken&&Math.abs(poles[0].angle-Math.PI/2)<.03,'the pole lies on the ground');
 assert.ok(!poles[1].broken&&poles[1].angle===0,'the next pole still stands');
 assert.ok(blocks[0].z>22&&Math.abs(blocks[0].y)<.35,'the block landed further on');
 assert.equal(set.stats().moving,0,'everything has come to rest');
 set.reset();
 assert.equal(set.stats().broken,0);assert.equal(set.states().blocks[0].z,20);assert.equal(set.states().poles[0].angle,0);
});
test('a pole never ends up across the road',()=>{
 for(const x of [-.9,-.3,.3,.9])for(const speed of [8,30,55]){
  const set=yard();drive(set,{x,speed,seconds:9});const p=set.states().poles[0];
  // Local yaw points to +x, away from the road; the road edge would be about five metres the other way.
  assert.ok(p.broken&&Math.min(p.x,p.x+p.dx*6.1)>-4.6,`${x} ${speed}: ${p.x} ${p.x+p.dx*6.1}`);
 }
});
test('nothing breaks beside a car that passes, or under one that stands still',()=>{
 const set=yard();assert.equal(drive(set,{x:-2.2}).length,0);
 assert.equal(set.step(1/60,[{id:'a',x:0,z:10,heading:0,speed:0,velocity:[0,0,0]}]).length,0);
 assert.ok(touches({x:0,z:0,heading:Math.PI/2},2,0,.06));assert.equal(touches({x:0,z:0,heading:Math.PI/2},0,2,.06),null);
});
test('the wall closes a leaning shell all the way round and leaves its front alone',()=>{
 // A leaning sheet, like the photographed rocks: foot in front, top at the back.
 const sheet=new T.PlaneGeometry(14,8,14,8),p=sheet.attributes.position;
 for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i),p.getY(i)+4,-(p.getY(i)+4)*.9);
 sheet.computeVertexNormals();
 assert.equal(openEdge(sheet).length,2*(14+8));
 const shut=closeBack(sheet,{patch:[.1,.2,.4,.8]});
 assert.ok(shut.userData.wall>200&&shut.userData.wall<1500);
 assert.deepEqual([...shut.attributes.position.array.slice(0,p.count*3)],[...p.array]);
 // From behind and from both sides a level look into the rock meets the wall.
 const mesh=new T.Mesh(shut,new T.MeshBasicMaterial({side:T.DoubleSide})),ray=new T.Raycaster(),from=(o,d)=>{ray.set(new T.Vector3(...o),new T.Vector3(...d));return ray.intersectObject(mesh)[0];};
 for(const x of [-5,0,5])for(const y of [.6,3,6]){const hit=from([x,y,-40],[0,0,1]);assert.ok(hit&&hit.point.z<-6,`back ${x} ${y}`);assert.ok(hit.face.normal.z<0);}
 for(const side of [-1,1])for(const [y,z] of [[.6,-3],[.6,-6],[3,-5]]){const hit=from([side*40,y,z],[-side,0,0]);assert.ok(hit&&Math.abs(hit.point.x)>6,`side ${side} ${y} ${z}`);}
 for(let i=p.count;i<shut.attributes.uv.count;i++){const u=shut.attributes.uv.getX(i),v=shut.attributes.uv.getY(i);assert.ok(u>=.0999&&u<=.4001&&v>=.1999&&v<=.8001);}
});
test('only the speed ring hands its flags and blocks over to be broken',()=>{
 const read=f=>readFileSync(new URL('../dist/roadside/'+f,import.meta.url),'utf8');
 assert.match(read('canyon.mjs'),/loose:poles/);
 for(const f of ['coast.mjs','country.mjs','festival.mjs','alpine.mjs','city.mjs'])assert.doesNotMatch(read(f),/loose:/);
});
