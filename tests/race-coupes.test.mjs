import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GLTFLoader} from '../dist/vendor/GLTFLoader.js';
import {Raycaster,Vector3} from '../dist/vendor/three.module.js';
import {teams,raceEntry} from '../dist/race-coupes/teams.mjs';
test('eight distinct teams use a stable grid, independent of the physical cars',()=>{
 for(const field of ['number','base','pattern','name'])assert.equal(new Set(teams.map(t=>t[field])).size,8);
 for(const choice of ['c','d'])for(const count of [4,6,8]){
  const entries=Array.from({length:count},(_,i)=>raceEntry(choice,i));
  assert.equal(entries[0].family,choice);assert.equal(entries[0].team.number,'07');
  assert.deepEqual(entries.slice(1).map(e=>e.family),Array.from({length:count-1},(_,i)=>i%2?'d':'c'));
  assert.deepEqual(entries.map(e=>e.team.number),teams.slice(0,count).map(t=>t.number));
 }
});

test('each available number leaves all eight grid numbers unique',()=>{
 for(let n=0;n<100;n++){
  const number=String(n).padStart(2,'0');
  const grid=Array.from({length:8},(_,index)=>raceEntry('d',index,{number}));
  assert.equal(grid[0].team.number,number);
  assert.equal(new Set(grid.map(entry=>entry.team.number)).size,8);
 }
});

for(const family of ['c','d'])for(const detail of ['near','far']){
 test(family+' '+detail+' retains four wheels, paint and credits within its triangle budget',async()=>{
  const b=await readFile(new URL('../dist/assets/race-coupes/'+family+'-'+detail+'.glb',import.meta.url));
  const g=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
  assert.match(g.asset.copyright,/vinish\.dev.*CC BY 4\.0/);
  assert.equal(g.asset.extras.title,family==='c'?'Track Day Coupe':'V12 Grand Coupe');
  const wheels=g.nodes.filter(n=>n.name.startsWith('Wheel_'));
  assert.deepEqual(wheels.map(n=>n.name),['Wheel_FL','Wheel_FR','Wheel_RL','Wheel_RR']);
  for(const wheel of wheels){
   const minY=Math.min(...g.meshes[wheel.mesh].primitives.map(p=>g.accessors[p.attributes.POSITION].min[1]));
   assert.ok(Math.abs(wheel.translation[1]+minY)<.003,'each tyre meets the model ground plane');
  }
  const frontZ=g.nodes[1].translation[2], rearZ=g.nodes[3].translation[2];
  assert.ok(frontZ>0 && rearZ<0 && frontZ-rearZ>2.4 && frontZ-rearZ<2.9);
  const fit=g.asset.extras.fit;
  assert.ok(fit.mount.tailY>.7 && fit.hood.height>.8);
  assert.deepEqual(fit.pipes,family==='c'?[.073,.362,-2.002]:[.431,.304,-2.228],'the mirrored flames originate at the exhaust rims');
  assert.ok(fit.ink.hoodZ>1 && Math.abs(fit.ink.roofZ)<.8 && fit.ink.stickerY>fit.pipes[1]);
  const wing=g.nodes.findIndex(n=>n.name==='StockWing');
  if(family==='c'){
   assert.ok(g.nodes[0].children.includes(wing));
   assert.equal(g.meshes[g.nodes[wing].mesh].primitives.length,1);
  }else{
   assert.equal(wing,-1,'the V12 uses the selectable procedural high wing');
  }
  assert.ok(!('tailSize' in fit.ink) && !('tailY' in fit.ink),'no rear number projection');
  assert.ok(!g.materials.some(m=>/^Plate/.test(m.name)));
  // The backing pads share Plastic with other parts. A name check alone
  // would miss them, as well as holes introduced by distant simplification.
  const {scene}=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
  scene.updateMatrixWorld();
  const shell=scene.getObjectByName('Body');
  for(const x of [-.19,0,.19])for(const side of [-1,1]){
   const ray=new Raycaster(new Vector3(x,side>0 ? .24 : .56,4*side),new Vector3(0,0,-side));
   const hit=ray.intersectObject(shell,true)[0];
   assert.ok(hit && hit.point.z*side>1.8,'bumper or grille covers the plate area');
   if(family==='d')assert.equal(hit.object.material.name,'Paint','no V12 plastic plate mounts');
  }
  const body=g.meshes[g.nodes[0].mesh];
  for(const name of ['Head','Tail']){
   const guide=body.primitives.find(p=>g.materials[p.material].name===name);
   assert.ok(guide,'retains the '+name+' light guide');
   const pos=g.accessors[guide.attributes.POSITION];
   assert.ok(pos.min[0]<-.7 && pos.max[0]>.7,'lights span both sides');
   assert.ok(name==='Head'?pos.min[2]>1.3:pos.max[2]<-1.7);
   assert.ok(g.accessors[guide.indices].count>=3*32);
  }
  const paint=g.materials.findIndex(m=>m.name==='Paint');
  assert.ok(paint>=0);
  for(const mesh of g.meshes)for(const part of mesh.primitives.filter(p=>p.material===paint)){
   assert.ok(g.accessors[part.attributes.COLOR_0]?.normalized,'stock paint colors available to the shader');
  }
  const triangles=g.nodes.reduce((a,n)=>a+g.meshes[n.mesh].primitives.reduce((s,p)=>s+g.accessors[p.indices].count/3,0),0);
  assert.ok(Number.isInteger(triangles));
  assert.ok(triangles>0 && triangles<=(detail==='far'?3000:38000));
 });
}
