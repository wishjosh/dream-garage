import {createHash} from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GLTFLoader} from '../dist/vendor/GLTFLoader.js';
import {Raycaster,Triangle,Vector3} from '../dist/vendor/three.module.js';
import {driverPose} from '../dist/race-coupes/fleet.mjs';
import {VEHICLES} from '../dist/race-coupes/catalog.mjs';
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

for(const detail of ['near','far']){
 test('Hot Hatch '+detail+' keeps the revised nose, headlamps and bonnet camera',async()=>{
  const row=VEHICLES['hatch-w'];
  const source=await readFile(new URL('../scripts/coupe-sources/hatch-w/'+detail+'.glb',import.meta.url));
  const b=await readFile(new URL('../dist/assets/race-coupes/'+row.file+'-'+detail+'.glb',import.meta.url));
  assert.equal(createHash('sha256').update(source).digest('hex'),detail==='near'?
   '62f112c49b39b9a6185a49f72a95de56b558d23f8922442bdfc1e766e45b80f9':
   'ef4e2a9e722b9f00273438023fd360a63820be571b442de5d3baa2ec8b6f90c9');
  assert.equal(createHash('sha256').update(b).digest('hex'),detail==='near'?
   'ec419f0b82d5c5077ab1437da17a150990d80816ab9998964a3d4806cb34262a':
   '67154639790cecca04b0216b162ad14fbd85c25853a6f7a6527fa775800f5b83');
  const g=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
  const {fit,title}=g.asset.extras;
  assert.equal(title,row.name);
  assert.equal(g.asset.copyright,'Dream Garage');
  assert.deepEqual(row.hood??fit.hood,{height:1.233,forward:.83,lateral:.04});
  assert.equal(fit.ink.hoodZ,1.4285);
  const head=g.meshes[0].primitives.find(p=>g.materials[p.material].name==='Head');
  const {min,max}=g.accessors[head.attributes.POSITION];
  assert.ok(min[0]<-.85 && max[0]>.85 && min[1]>.50 && max[1]<.65 && min[2]>1.78);
 });
}

for(const family of ['c','d'])for(const detail of ['near','far']){
 test(family+' '+detail+' retains four wheels, paint and credits within its triangle budget',async()=>{
  const b=await readFile(new URL('../dist/assets/race-coupes/'+family+'-'+detail+'.glb',import.meta.url));
  const g=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
  if(family==='c'){
   assert.equal(g.asset.copyright,'Dream Garage');
   assert.equal(g.asset.extras.source,'Original procedural model, 2026-12-24');
   const source=await readFile(new URL('../scripts/coupe-sources/coupe-c/'+detail+'.glb',import.meta.url));
   assert.equal(createHash('sha256').update(source).digest('hex'),detail==='near'?
    '68f54763665db4866970b31e260c64f4e54e717a8889f395e78b1ebf19806ff9':
    '00905032085f595f9f04aa55d31b2dbee50070dc44f52b14b59760e16ec94f5f');
   assert.equal(createHash('sha256').update(b).digest('hex'),detail==='near'?
    '63b22d8ae64fc0d9f561ef6ab138c69d6d8f787e24cb99cba20b2dfca4b15cfd':
    '004937539eb4cfdf780f145a675a322ff8bd0f5309f5f964082f1cbf9f786e40');
  }else{
   assert.equal(g.asset.copyright,'Dream Garage');
   assert.equal(createHash('sha256').update(b).digest('hex'),detail==='near'?
     '5fe3abbfbb344ccfab46dfbee58d39230e756a2e7c701545c9ad5a9cbb5ca459':
     'f04a223ecbf401e3f27279b64104690d0725e4fc231a7bc6b0850e4e0692984f');
  }
  assert.equal(g.asset.extras.title,family==='c'?'스프린트 쿠페':'Green Hypercar');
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
  assert.deepEqual(fit.pipes,family==='c'?[.067,.3989,-2.0381]:[.673,.418,-2.085],'the mirrored flames originate at the exhaust rims');
  assert.ok(fit.ink.hoodZ>1 && Math.abs(fit.ink.roofZ)<.8 && fit.ink.stickerY>fit.pipes[1]);
  const wing=g.nodes.findIndex(n=>n.name==='StockWing');
  if(family==='c'){
   assert.ok(g.nodes[0].children.includes(wing));
   const parts=g.meshes[g.nodes[wing].mesh].primitives;
   assert.deepEqual(parts.map(p=>g.materials[p.material].name),['Finish','Paint']);
   assert.deepEqual(parts.map(p=>g.accessors[p.indices].count/3),detail==='near'?[144,320]:[52,76]);
   assert.deepEqual(fit.mount,{supportX:.4562,tailY:.8618,tailZ:-1.7555,width:.9286});
   assert.deepEqual(fit.tail,[0,.7473,.7454,0]);
   assert.deepEqual(fit.arch.contact,[0,0,0,0]);
   assert.ok(fit.arch.gaps.every(gap=>gap>=.005));
   assert.deepEqual(VEHICLES['coupe-c'].hood,{height:1.16,forward:.9,lateral:.04});
   const glass=g.materials.find(m=>m.name==='Glass');
   if(detail==='near'){
    assert.equal(glass.alphaMode,'BLEND');
    assert.equal(glass.pbrMetallicRoughness.baseColorFactor[3],.60);
   }else assert.equal(glass,undefined);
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
   assert.ok(['Paint','Finish'].includes(hit.object.material.name),'the new nose and diffuser include dark inserts');
  }
  const body=g.meshes[g.nodes[0].mesh];
  for(const name of ['Head','Tail']){
   const guide=body.primitives.find(p=>g.materials[p.material].name===name);
   assert.ok(guide,'retains the '+name+' light guide');
   const pos=g.accessors[guide.attributes.POSITION];
   assert.ok(pos.min[0]<-.7 && pos.max[0]>.7,'lights span both sides');
   assert.ok(name==='Head'?pos.min[2]>1.3:pos.max[2]<-1.7);
   if(family==='c'){
    const faces=detail==='near'?{Head:448,Tail:232}:{Head:18,Tail:12};
    assert.equal(g.accessors[guide.indices].count,3*faces[name]);
   }else{
    const minimum=detail==='far'?(name==='Head'?20:12):32;
    assert.ok(g.accessors[guide.indices].count>=3*minimum);
   }
  }
  const paint=g.materials.findIndex(m=>m.name==='Paint');
  assert.ok(paint>=0);
  for(const mesh of g.meshes)for(const part of mesh.primitives.filter(p=>p.material===paint)){
   assert.ok(g.accessors[part.attributes.COLOR_0]?.normalized,'stock paint colors available to the shader');
  }
  const triangles=g.nodes.reduce((a,n)=>a+g.meshes[n.mesh].primitives.reduce((s,p)=>s+g.accessors[p.indices].count/3,0),0);
  assert.ok(Number.isInteger(triangles));
  if(family==='d'){
   // Every authored triangle of each LOD (3464 and 32214), and the ones that even out the paint close up.
   assert.equal(triangles,detail==='far'?3464:35910);
   const positions=g.meshes.flatMap(m=>m.primitives.map(p=>g.accessors[p.attributes.POSITION]));
   const length=Math.max(...positions.map(p=>p.max[2]))-Math.min(...positions.map(p=>p.min[2]));
   assert.ok(Math.abs(length-4.48)<1e-5);
  }else{
   // The near model carries the body line's own edges, the lamp interiors, clear covers and turned wheels, within 40,000 triangles and 1.2 MB.
   assert.equal(triangles,detail==='far'?3614:38668);
   assert.ok(b.length<=1.2*1024*1024);
   assert.equal(g.materials.some(m=>m.name==='Lens'),detail==='near');
   const mask=shell.children.find(mesh=>mesh.material?.name==='Finish').geometry.attributes.color_1;
   assert.ok(mask.normalized);
   const tags=new Set(Array.from({length:mask.count},(_,i)=>Math.round(255*mask.getW(i))));
   assert.deepEqual(tags,new Set(detail==='near'?[0,44,64,112]:[0,64,112]),'trim, lamp interiors and orange accents have separate finish masks');
  }
 });
}

// How much the light on the paint jumps from one triangle to the next, in degrees per centimetre over each square
// centimetre of panel. Folds turn faster than 3 degrees per centimetre and are left out.
function roughness(geometry){
 const P=geometry.attributes.position,N=geometry.attributes.normal,I=geometry.index,at=(list,i)=>new Vector3().fromBufferAttribute(list,i);
 const faces=[],sides=new Map(),spot=i=>[P.getX(i),P.getY(i),P.getZ(i)].map(v=>Math.round(v*5000)).join();
 for(let t=0;t<I.count;t+=3){
  const ids=[0,1,2].map(j=>I.getX(t+j)),p=ids.map(i=>at(P,i)),n=ids.map(i=>at(N,i)),up=new Triangle(...p).getNormal(new Vector3()),area=new Triangle(...p).getArea();
  // The turning of the light along any direction d of the face, in degrees per centimetre.
  const turn=d=>ids.reduce((sum,_,j)=>sum.addScaledVector(n[j],up.clone().cross(p[(j+2)%3].clone().sub(p[(j+1)%3])).dot(d)/(2*area)*.573),new Vector3());
  const e=p[1].clone().sub(p[0]).normalize(),fast=Math.hypot(turn(e).length(),turn(up.clone().cross(e)).length());
  if(area>1e-10&&fast<3)faces.push({ids,p,n,up,area,turn});
 }
 for(const f of faces)f.ids.forEach((i,j)=>{const m=f.ids[(j+1)%3],k=[spot(i),spot(m)].sort().join('|');if(!sides.has(k))sides.set(k,[]);sides.get(k).push([f,j]);});
 let sum=0;
 for(const [one,two] of sides.values()){
  if(!two)continue;
  const [f,j]=one,[g,m]=two,side=f.p[(j+1)%3].clone().sub(f.p[j]),e=side.clone().normalize();
  if(f.n[j].dot(g.n[(m+1)%3])<.9986||f.n[(j+1)%3].dot(g.n[m])<.9986)continue; // a crease
  sum+=f.turn(e.clone().cross(f.up)).add(g.turn(g.up.clone().cross(e))).length()*side.length()*100;
 }
 return sum/faces.reduce((a,f)=>a+f.area*1e4,0);
}
test('the paint of every close-up car reflects evenly, with no jumps between triangles',async()=>{
 for(const row of Object.values(VEHICLES).filter(row=>row.ready)){
  const b=await readFile(new URL('../dist/assets/race-coupes/'+row.file+'-near.glb',import.meta.url));
  const {scene}=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
  const rough=roughness(scene.getObjectByName('Body').children.find(m=>m.material?.name==='Paint').geometry);
  // Before scripts/even-surface.mjs the cars stood between .20 and .45.
  assert.ok(rough<.15,row.id+' '+rough.toFixed(3));
 }
});

test('the original Sprint Coupe replaces donor attribution in the public build',async()=>{
 const text=async path=>readFile(new URL('../dist/'+path,import.meta.url),'utf8');
 const notice=await text('assets/race-coupes/NOTICE.txt'),credits=await text('credits.html');
 assert.match(notice,/Sprint Coupe \(스프린트 쿠페\) · 드림 개러지 자체 제작, 2026-12-24/);
 assert.match(credits,/스프린트 쿠페는 [^.]*직접 설계하고 만들었어요/);
 assert.match(credits,/assets\/race-coupes\/NOTICE\.txt/);
 assert.doesNotMatch(notice+credits,/vinish\.dev|Track Day Coupe/);
 const car=VEHICLES['coupe-c'];
 assert.equal(car.price,0);
 assert.equal(car.paint,'#F16203');
 assert.deepEqual(car.traits,{force:1,maxSpeed:1,grip:1,brake:1});
});

for(const detail of ['near','far']){
 test('Speedster '+detail+' has a clear windscreen, separate helmet and empty-car wheel',async()=>{
  const row=VEHICLES['coupe-s'];
  const b=await readFile(new URL('../dist/assets/race-coupes/'+row.file+'-'+detail+'.glb',import.meta.url));
  const {scene,asset}=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
  const body=scene.getObjectByName('Body'),driver=body.getObjectByName('Driver');
  const head=driver.getObjectByName('Driver_Head'),wheel=body.getObjectByName('GarageWheel');
  assert.equal(head.parent,driver);
  assert.equal(wheel.parent,body);
  // The two LODs are centred independently. The wheel-to-driver
  // offset must stay identical to the authored 263 mm in both.
  assert.ok(Math.abs(wheel.position.z-driver.position.z-.263*4.48/4.616)<1e-6);
  assert.equal(asset.extras.fit.ink.roofZ,99);
  assert.ok(head.children.some(m=>m.material?.name==='Helmet'));
  assert.ok(!head.children.some(m=>m.material?.name==='Paint'));
  for(const node of [body,head]){
   const {material}=node.children.find(m=>m.material?.name==='Glass');
   assert.ok(material.transparent);
   assert.equal(material.opacity,.30);
  }
  driverPose(body,false);
  assert.ok(wheel.visible&&!driver.visible);
  const pose=driverPose(body,row.driver);
  const input={steer:1,braking:true};
  pose(input,1,false,false);
  assert.ok(driver.visible&&!wheel.visible);
  assert.ok(head.rotation.y>.09 && head.rotation.x>.08);
  pose(input,1,true,true);
  assert.ok(wheel.visible&&!driver.visible);
  assert.equal(head.quaternion.w,1);
 });
}
