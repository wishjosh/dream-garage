import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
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
  assert.match(g.asset.copyright,family==='c'?/G2.*자체 제작/:/vinish\.dev.*CC BY 4\.0/);
  assert.deepEqual(g.nodes.filter(n=>n.name.startsWith('Wheel_')).map(n=>n.name),['Wheel_FL','Wheel_FR','Wheel_RL','Wheel_RR']);
  assert.ok(g.nodes[1].translation[2]>1&&g.nodes[3].translation[2]<-1);
  if(family==='c'){
   const fit=g.asset.extras.fit;
   assert.ok(fit.mount.tailY>.7 && fit.hood.height>.8 && fit.pipes[2]<-2);
   assert.ok(fit.ink.hoodZ>1 && fit.ink.roofZ<0 && fit.ink.tailY>fit.pipes[1]);
   const wing=g.nodes.findIndex(n=>n.name==='StockWing');
   assert.ok(g.nodes[0].children.includes(wing));
   const materials=g.meshes[g.nodes[wing].mesh].primitives.map(p=>g.materials[p.material].name);
   assert.deepEqual(materials.sort(),['Finish','Paint']);
  }
  const paint=g.materials.findIndex(m=>m.name==='Paint');
  assert.ok(paint>=0);
  for(const mesh of g.meshes)for(const part of mesh.primitives.filter(p=>p.material===paint)){
   assert.ok(g.accessors[part.attributes.COLOR_0]?.normalized,'original paint colors available to the shader');
  }
  const triangles=g.nodes.reduce((a,n)=>a+g.meshes[n.mesh].primitives.reduce((s,p)=>s+g.accessors[p.indices].count/3,0),0);
  assert.ok(Number.isInteger(triangles));
  if(family==='c' && detail==='far')assert.ok(triangles>=3000 && triangles<=5000);
  else assert.ok(triangles>0 && triangles<=(detail==='near'?40000:3000));
 });
}
