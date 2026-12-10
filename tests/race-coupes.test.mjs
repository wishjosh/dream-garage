import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {teams,raceEntry} from '../dist/race-coupes/teams.mjs';
import {readRaceSetting,rememberRaceSetting,loadTrialFleet} from '../dist/race-lab.mjs';

test('fleet selection, URL precedence, invalid values and returning to stock',()=>{
 const data=new Map();
 const before=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:key=>data.get(key),setItem:(k,v)=>data.set(k,v)}});
 try{
  const read=query=>readRaceSetting('fleet',new URLSearchParams(query));
  assert.equal(read(''),'current');
  rememberRaceSetting('fleet','c');
  assert.deepEqual([...data],[['dream-garage:race-lab:fleet:v1','c']]);
  assert.equal(read(''),'c');assert.equal(read('fleet=d'),'d');
  assert.equal(read('fleet=x'),'current');
  rememberRaceSetting('fleet','invalid');assert.equal(read(''),'c');
  rememberRaceSetting('fleet','current');assert.equal(read(''),'current');
 }finally {if(before)Object.defineProperty(globalThis,'localStorage',before);else delete globalThis.localStorage;}
});

test('eight distinct teams use a stable grid, independent of the physical cars',()=>{
 for(const field of ['number','base','pattern','name'])assert.equal(new Set(teams.map(t=>t[field])).size,8);
 for(const choice of ['c','d'])for(const count of [4,6,8]){
  const entries=Array.from({length:count},(_,i)=>raceEntry(choice,i));
  assert.equal(entries[0].family,choice);assert.equal(entries[0].team.number,'07');
  assert.deepEqual(entries.slice(1).map(e=>e.family),Array.from({length:count-1},(_,i)=>i%2?'d':'c'));
  assert.deepEqual(entries.map(e=>e.team.number),teams.slice(0,count).map(t=>t.number));
 }
});

test('optional load failure falls back for one start and can retry',async()=>{
 const notices=[];
 assert.equal(await loadTrialFleet(()=>Promise.reject(Error('network')),n=>notices.push(n)),null);
 assert.match(notices[0],/지금 차량/);
 assert.equal(await loadTrialFleet(()=>Promise.resolve('ready'),n=>notices.push(n)),'ready');
 assert.equal(notices.length,1);
});

for(const family of ['c','d'])for(const detail of ['near','far']){
 test(family+' '+detail+' retains four wheels, paint and credits within its triangle budget',async()=>{
  const b=await readFile(new URL('../dist/assets/race-coupes/'+family+'-'+detail+'.glb',import.meta.url));
  const g=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
  assert.match(g.asset.copyright,/vinish\.dev.*CC BY 4\.0/);
  assert.deepEqual(g.nodes.slice(1).map(n=>n.name),['Wheel_FL','Wheel_FR','Wheel_RL','Wheel_RR']);
  assert.ok(g.nodes[1].translation[2]>1&&g.nodes[3].translation[2]<-1);
  assert.ok(g.materials.some(m=>m.name==='Paint'));
  const triangles=g.nodes.reduce((a,n)=>a+g.meshes[n.mesh].primitives.reduce((s,p)=>s+g.accessors[p.indices].count/3,0),0);
  assert.ok(Number.isInteger(triangles));
  assert.ok(triangles>0 && triangles<=(detail==='near'?40000:3000));
 });
}
