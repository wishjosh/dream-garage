import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {DETAILS,HeadGuide,LampCover,detailUniforms} from '../dist/race-coupes/detail-look.mjs';
import {VEHICLES,ACTIVE_CARS} from '../dist/race-coupes/catalog.mjs';

// Triangles and bytes of each close-up model before it had lamp interiors, covers and turned wheels. The detail may
// add about 5,000 triangles and 150 KB, and evening out the paint at most 12% and 120 KB more.
const PLAIN={
 'coupe-c':[30074,951528],
 'coupe-d':[29868,876004],
 'hatch-r':[29808,968352],
 'hatch-b':[40784,1202708],
 'hatch-w':[29842,922248],
 'coupe-r':[37602,1108644],
 'coupe-g':[29480,940592],
 'coupe-s':[36066,1082180],
 'coupe-p':[37948,1143820],
};
const parse=b=>JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
const load=async(car,detail)=>{const b=await readFile(new URL('../dist/assets/race-coupes/'+VEHICLES[car].file+'-'+detail+'.glb',import.meta.url));return {b,g:parse(b)};};
const count=g=>g.nodes.reduce((a,n)=>a+g.meshes[n.mesh].primitives.reduce((s,p)=>s+g.accessors[p.indices].count/3,0),0);
// The finish tags of one node: 44 lamp interior, 84 brake disc.
function tags({b,g},name){
 const bin=28+b.readUInt32LE(12),found=new Set();
 for(const p of g.meshes[g.nodes.find(n=>n.name===name).mesh].primitives){
  if(g.materials[p.material].name!=='Finish')continue;
  const a=g.accessors[p.attributes.COLOR_1],v=g.bufferViews[a.bufferView],at=bin+(v.byteOffset??0)+(a.byteOffset??0);
  for(let i=0;i<a.count;i++)found.add(b[at+i*(v.byteStride??4)+3]);
 }
 return found;
}

test('every detailed car is on sale and has a complete, finite row',()=>{
 for(const [car,row] of Object.entries(DETAILS)){
  assert.ok(ACTIVE_CARS.includes(car)&&Object.isFrozen(row),car);
  for(const [name,{value}] of Object.entries(detailUniforms(row,[.5,.2,.7,0])))assert.ok([value.x??value,value.y??0,value.z??0,value.w??0].every(Number.isFinite),car+' '+name);
 }
});

for(const car of Object.keys(DETAILS))test(car+' carries lamp interiors, clear covers and brake discs close up only',async()=>{
 const near=await load(car,'near'),far=await load(car,'far');
 const cover=near.g.meshes[0].primitives.find(p=>near.g.materials[p.material].name==='Lens');
 assert.ok(cover&&'TEXCOORD_0' in cover.attributes,'the cover knows its edge');
 assert.equal(near.g.materials.find(m=>m.name==='Lens').alphaMode,'BLEND');
 const guide=near.g.meshes[0].primitives.find(p=>near.g.materials[p.material].name==='Head');
 assert.ok('TEXCOORD_0' in guide.attributes,'the light guide knows its middle');
 assert.ok(tags(near,'Body').has(44));
 for(const wheel of ['Wheel_FL','Wheel_FR','Wheel_RL','Wheel_RR'])assert.ok(tags(near,wheel).has(84),wheel);
 assert.ok(!far.g.materials.some(m=>m.name==='Lens')&&!tags(far,'Body').has(44),'the distant model stays as it was');
 const [triangles,bytes]=PLAIN[car];
 assert.ok(count(near.g)<=(triangles+5300)*1.12&&near.b.length<=bytes+270*1024,`${count(near.g)} triangles, ${near.b.length} bytes`);
});

test('a worn car copies its lamps with everything that sets them apart',()=>{
 for(const lamp of [new HeadGuide({ribs:70,fade:.9}),new LampCover({bowl:true})]){
  const copy=lamp.clone();
  assert.deepEqual(copy.userData,lamp.userData);
  assert.equal(copy.customProgramCacheKey(),lamp.customProgramCacheKey());
 }
 assert.notEqual(new LampCover({bowl:true}).customProgramCacheKey(),new LampCover().customProgramCacheKey());
});
