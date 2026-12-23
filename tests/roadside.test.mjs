import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {raceCourse} from '../dist/race-courses.mjs';
import {nearestTrack} from '../dist/race-core.mjs';
import {flatCircuitTurns} from '../dist/track-turns.mjs';
import {GATES,ROAD_CLEAR,canyonRocks} from '../dist/studies/circuit-elevation/canyon-plan.mjs';
import {facilityColliders} from '../dist/studies/circuit-elevation/facilities.mjs';
import {pitLayout} from '../dist/studies/circuit-elevation/layout.mjs';
import {nearestPit} from '../dist/studies/circuit-elevation/pit.mjs';
import {START_X} from '../dist/studies/circuit-elevation/terrain.mjs';
import {coastHeight} from '../dist/roadside/coast.mjs';

const read=path=>readFileSync(new URL('../dist/'+path,import.meta.url),'utf8');
const PLACES={country:'tour',alpine:'rhythm',canyon:'circuit',coast:'braking',city:'marina',festival:'park'};

test('all six courses share one start gate and one kind of corner guide, each in its own colour',()=>{
 const colours=new Set();
 for(const file of Object.keys(PLACES)){
  const source=read('roadside/'+file+'.mjs');
  colours.add(source.match(/export const ACCENT='(#[0-9a-f]{6})'/)[1]);
  assert.equal(source.match(/startGate\(kit,\{colour:ACCENT/g)?.length,1,file);
  assert.equal(source.match(/addGuides\(kit,turns,\{colour:ACCENT/g)?.length,1,file);
 }
 assert.equal(colours.size,6);
 // Numbers and arrows on separate boards are gone.
 for(const file of ['flat-circuit-scene.mjs','studies/coastal-motion/circuit.mjs','marina-city/scene.mjs'])assert.doesNotMatch(read(file),/'50'|brakingBoard|marker\(/,file);
});

test('every course has bends for the guides, with a start and an end inside the lap',()=>{
 for(const key of Object.values(PLACES)){
  const track=raceCourse(key).create(),turns=flatCircuitTurns(track);
  assert.ok(turns.length>=6,key);
  for(const {start,end,direction} of turns){assert.ok(end-start>=16&&start>=0&&end<=track.length,key);assert.ok(direction===1||direction===-1);}
 }
});

test('Speed Ring rocks leave the road, the pit lane and the buildings free, and near ones are solid',()=>{
 const track=raceCourse('circuit').create(),rocks=canyonRocks(track),lifted=rocks.filter(r=>r.lift);
 assert.ok(rocks.length>250);assert.equal(lifted.length,GATES.length);
 for(const r of lifted)assert.ok(r.lift>=7);
 const houses=facilityColliders(pitLayout('compact'),'split','scaled').map(({box:[a,b,c,d]})=>({x0:-d,x1:-b,z0:a-START_X,z1:c-START_X}));
 for(const r of rocks.filter(r=>!r.lift)){
  // The corners of the solid body, not only its middle.
  const c=Math.cos(r.yaw),n=Math.sin(r.yaw);
  for(const i of [-1,0,1])for(const j of [-1,0,1]){
   const u=i*r.w*.44,v=j*r.d*.42,x=r.x+n*u+c*v,z=r.z+c*u-n*v;
   assert.ok(nearestTrack(track,x,z).distance>ROAD_CLEAR-1.2,r.name+' at '+r.s);
   assert.ok(nearestPit(x,z).distance>7,r.name+' in the pit lane at '+r.s);
   assert.ok(!houses.some(h=>x>h.x0&&x<h.x1&&z>h.z0&&z<h.z1),r.name+' in a building at '+r.s);
  }
  if(r.distance<34)assert.ok(r.solid);
 }
});

test('the Brake Loop shore is level by the road and falls to the sea outside the lap',()=>{
 const track=raceCourse('braking').create();
 let wet=0;
 for(let i=0;i<track.frames.length;i+=6){
  const f=track.frames[i],at=v=>coastHeight(track,f.x+f.rx*v,f.z+f.rz*v);
  for(const v of [-9,0,9,16])assert.ok(Math.abs(at(v))<.2,`level at ${f.s}, ${v}`);
  if(at(60)<-4)wet++;
 }
 assert.ok(wet>track.frames.length/6*.45);
});

test('the borrowed trees and rocks are present and credited',()=>{
 const notice=read('assets/roadside/NOTICE.txt');
 for(const file of ['trees-country.webp','trees-alpine.webp','trees-dry.webp','rocks-alpine.glb','rocks-canyon.glb','rocks-coast.glb'])assert.ok(existsSync(new URL('../dist/assets/roadside/'+file,import.meta.url)),file);
 assert.equal([...notice.matchAll(/https:\/\/polyhaven\.com\/a\/\w+/g)].length,14);
 assert.match(read('credits.html'),/assets\/roadside\/NOTICE\.txt/);
});

test('every rock has a simple far model, so a canyon full of rocks stays light',()=>{
 for(const file of ['rocks-alpine.glb','rocks-canyon.glb','rocks-coast.glb']){
  const data=readFileSync(new URL('../dist/assets/roadside/'+file,import.meta.url)),json=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)).toString()),size={};
  for(const n of json.nodes)if(n.mesh!==undefined)size[n.name]=json.accessors[json.meshes[n.mesh].primitives[0].indices].count/3;
  for(const name of Object.keys(size).filter(n=>!n.endsWith('-far')))assert.ok(size[name+'-far']<=size[name]*.26,`${file} ${name}`);
 }
});
