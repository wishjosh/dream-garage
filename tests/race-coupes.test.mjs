import {createHash} from 'node:crypto';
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
  assert.ok(entries.every(e=>e.family===choice)); // raceGrid now supplies each entry's model.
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
  if(family==='c'){
   assert.match(g.asset.copyright,/vinish\.dev.*CC BY 4\.0/);
   // Preserve the released orange car byte for byte (94df104).
   assert.equal(createHash('sha256').update(b).digest('hex'),detail==='near'?
    '141bc9cf6a280850bee1709e44b4c263a6b2ad26d15b4234daf72a23f69fda1d':
    '4b249e68968d2452f9ec51b142823731234b2378dc2efc0e35d7b3cbb95bf7ac');
  }else{
   assert.equal(g.asset.copyright,'Dream Garage');
   assert.equal(createHash('sha256').update(b).digest('hex'),detail==='near'?
     '11c7a9ccd5dc5d27da6e73a0767b6771240997fc0b39414c92ffc83a434c2b26':
     '364ad8313ed1faea3eb80dd3bc1340d81408e66ff9aa6c5ede449a730fe0af43');
  }
  assert.equal(g.asset.extras.title,family==='c'?'Track Day Coupe':'Green Hypercar');
  const wheels=g.nodes.filter(n=>n.name.startsWith('Wheel_'));
  assert.deepEqual(wheels.map(n=>n.name),['Wheel_FL','Wheel_FR','Wheel_RL','Wheel_RR']);
  for(const wheel of wheels){
   const minY=Math.min(...g.meshes[wheel.mesh].primitives.map(p=>g.accessors[p.attributes.POSITION].min[1]));
   assert.ok(Math.abs(wheel.translation[1]+minY)<.003,'each tyre meets the model ground plane');
  }
  const frontZ=g.nodes[1].translation[2], rearZ=g.nodes[3].translation[2];
  assert.ok(frontZ>0 && rearZ<0 && frontZ-rearZ>2.4 && frontZ-rearZ<2.9);
  const fit=g.asset.extras.fit;
  assert.ok(fit.mount.tailY>(family==='c'?.7:.68) && fit.hood.height>.8);
  assert.deepEqual(fit.pipes,family==='c'?[.073,.362,-2.002]:[.673,.418,-2.085],'the mirrored flames originate at the exhaust rims');
  assert.ok(fit.ink.hoodZ>1 && Math.abs(fit.ink.roofZ)<.8 && fit.ink.stickerY>fit.pipes[1]);
  const wing=g.nodes.findIndex(n=>n.name==='StockWing');
  if(family==='c'){
   assert.ok(g.nodes[0].children.includes(wing));
   assert.equal(g.meshes[g.nodes[wing].mesh].primitives.length,1);
  }else{
   assert.ok(g.nodes[0].children.includes(wing));
   assert.deepEqual(fit.hood,{height:.99,forward:.93,lateral:.04});
   assert.deepEqual([fit.mount.supportX,fit.mount.tailY,fit.mount.tailZ],[.351,.69,-1.984]);
   assert.deepEqual([fit.ink.doorZ,fit.ink.doorY,fit.ink.hoodZ,fit.ink.roofZ],[-.019,.446,1.689,.043]);
   assert.equal(g.materials.some(m=>m.alphaMode==='BLEND'),detail==='near');
   for(const wheel of wheels)assert.equal(g.meshes[wheel.mesh].primitives.length,1);
   for(const m of g.meshes)for(const p of m.primitives){
    if(['Finish','Paint'].includes(g.materials[p.material].name))assert.ok(g.accessors[p.attributes.COLOR_1]?.normalized);
   }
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
   if(family==='d')assert.ok(['Paint','Finish'].includes(hit.object.material.name),'the new nose and diffuser include dark inserts');
  }
  const body=g.meshes[g.nodes[0].mesh];
  for(const name of ['Head','Tail']){
   const guide=body.primitives.find(p=>g.materials[p.material].name===name);
   assert.ok(guide,'retains the '+name+' light guide');
   const pos=g.accessors[guide.attributes.POSITION];
   assert.ok(pos.min[0]<-.7 && pos.max[0]>.7,'lights span both sides');
   assert.ok(name==='Head'?pos.min[2]>1.3:pos.max[2]<-1.7);
   // Stage 3 uses a single thin ribbon per side in the distant mesh.
   const minimum=family==='d'&&detail==='far'?(name==='Head'?20:12):32;
   assert.ok(g.accessors[guide.indices].count>=3*minimum);
  }
  const paint=g.materials.findIndex(m=>m.name==='Paint');
  assert.ok(paint>=0);
  for(const mesh of g.meshes)for(const part of mesh.primitives.filter(p=>p.material===paint)){
   assert.ok(g.accessors[part.attributes.COLOR_0]?.normalized,'stock paint colors available to the shader');
  }
  const triangles=g.nodes.reduce((a,n)=>a+g.meshes[n.mesh].primitives.reduce((s,p)=>s+g.accessors[p.indices].count/3,0),0);
  assert.ok(Number.isInteger(triangles));
  if(family==='d'){
   // Preserve every authored triangle of each LOD, with no second decimation.
   assert.equal(triangles,detail==='far'?3464:29670);
   const positions=g.meshes.flatMap(m=>m.primitives.map(p=>g.accessors[p.attributes.POSITION]));
   const length=Math.max(...positions.map(p=>p.max[2]))-Math.min(...positions.map(p=>p.min[2]));
   assert.ok(Math.abs(length-4.48)<1e-5);
  }else assert.ok(triangles>0 && triangles<=(detail==='far'?3000:38000));
 });
}
