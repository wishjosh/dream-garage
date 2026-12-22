import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createMarinaCourse,BLOCKS,STREETS,CORNER_RADIUS,inWater,bridgeDeck,streetDistance} from '../dist/marina-city/plan.mjs';
import {roadsideLayout,roadsideClearance,footprint,garlands} from '../dist/marina-city/roadside-plan.mjs';
import {RacePhysics} from '../dist/course-race-physics.mjs';
import {makeRacer,finishRacer,nearestTrack} from '../dist/race-core.mjs';
import {normalizeSave} from '../dist/garage-core.mjs';
import {raceCourse} from '../dist/race-courses.mjs';
const track=createMarinaCourse();
test('Marina street loop stays continuous, non-overlapping and on the city road network',()=>{
 assert.ok(track.length>2400&&track.length<2800);const ds=track.length/track.frames.length;
 for(let i=0;i<track.frames.length;i++){const a=track.frames[i],b=track.frames[(i+1)%track.frames.length];assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<ds*1.01);assert.ok(Math.abs(Math.atan2(a.tx*b.tz-a.tz*b.tx,a.tx*b.tx+a.tz*b.tz))/ds<1/34);assert.ok(STREETS.some(s=>streetDistance(a.x,a.z,s)<11),'road network disconnected');for(let j=i+24;j<track.frames.length;j+=8){if(track.frames.length-j+i<24)continue;assert.ok(Math.hypot(a.x-track.frames[j].x,a.z-track.frames[j].z)>30,'track folds into itself');}}
});
test('Marina buildings and water leave the road corridor clear, with one supported channel crossing',()=>{
 let waterSamples=0;for(const f of track.frames){if(inWater(f.x,f.z)){waterSamples++;assert.ok(bridgeDeck(f.x,f.z),'unsupported road over water');}for(const b of BLOCKS){const dx=Math.max(0,Math.abs(f.x-b.x)-b.w/2),dz=Math.max(0,Math.abs(f.z-b.z)-b.d/2);assert.ok(Math.hypot(dx,dz)>13,`${b.id} encroaches road at ${f.s}`);}}assert.ok(waterSamples>20&&waterSamples<45);
});
test('Marina roadside objects clear the driving corridor, blocks, streets and water around the lap',()=>{
 const props=roadsideLayout(track);
 for(const p of props){
  assert.ok(roadsideClearance(track,p),JSON.stringify(p));
  for(const [x,z] of footprint(p)){
   assert.ok(nearestTrack(track,x,z).distance>10.4,JSON.stringify(p));
   assert.ok(!inWater(x,z)||p.kind==='bridge',JSON.stringify(p));
   assert.ok(!BLOCKS.some(b=>Math.abs(x-b.x)<b.w/2&&Math.abs(z-b.z)<b.d/2),JSON.stringify(p));
  }
 }
 const probe={x:150,z:-190,tx:1,tz:0,w:5,d:5,h:5,kind:'front'};
 assert.equal(roadsideClearance(track,probe),false);
 assert.equal(roadsideClearance(track,{...probe,x:10,z:220}),false);
 assert.equal(roadsideClearance(track,{...probe,x:-300,z:-274}),false);
 assert.equal(roadsideClearance(track,{...probe,x:25,z:277,d:22}),false);
 for(const [i,turn] of track.turns.entries()){
  const s0=i===0?0:track.turns[i-1].s+CORNER_RADIUS*Math.PI/2;
  if(i>0)assert.ok(props.some(p=>p.s>=s0&&p.s<turn.s&&p.kind==='edge'));
  const curve=props.filter(p=>p.s>=turn.s&&p.s<turn.s+CORNER_RADIUS*Math.PI/2);
  const row=curve.filter(p=>p.side===turn.direction&&p.kind==='board');
  assert.equal(row.length,9,`turn ${i+1}`);
  assert.ok(row.every(p=>p.h>=2.5));
  assert.ok(row.some(p=>p.tile===(turn.direction>0?'right':'left')));
  assert.ok(curve.some(p=>p.side===-turn.direction&&p.kind==='planter'));
  for(let j=1;j<row.length;j++){
   const a=row[j-1],b=row[j];
   assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<(a.w+b.w)/2+.15);
  }
 }
});
test('Marina lanterns clear the road and neighbouring shops have distinct names',()=>{
 const rows=garlands(track),shops=roadsideLayout(track).filter(o=>o.kind==='front'||o.kind==='stall');
 assert.ok(rows.length>40&&rows.every(f=>f.low>=6.5));
 for(const [i,a] of shops.entries())for(const b of shops.slice(i+1)){
  if(Math.abs(a.s-b.s)<(a.w+b.w)/2+1)assert.notEqual(a.tile,b.tile,`repeated name near ${a.s}`);
 }
});

test('new Marina records preserve existing wallet, purchases, selected car and older course records',()=>{
 const old={version:1,coins:150,car:'porsche',owned:['paint-mint'],garage:{porsche:{paint:'paint-mint'}},courseBest:{'speed-ring-circuit-1':{porsche:193.13},'marina-city-1':{porsche:160}}};const save=normalizeSave(old);assert.equal(save.coins,150);assert.equal(save.garage.porsche.paint,'paint-mint');assert.equal(save.car,'porsche');assert.deepEqual(save.courseBest,old.courseBest);assert.equal(raceCourse('marina').id,track.id);
});
test('Marina original facade package is self-contained and contains actual windows',()=>{
 const base=new URL('../dist/assets/marina-city/facade/',import.meta.url),doc=JSON.parse(readFileSync(new URL('facade.gltf',base)));for(const file of [...doc.buffers,...doc.images])assert.ok(existsSync(new URL(file.uri,base)),file.uri);assert.ok(doc.nodes.some(n=>n.name==='window_centered_double_01'));assert.ok(doc.buffers[0].byteLength<400000);
});
for(const car of ['tavaculo','porsche','f2002'])test(`Marina ${car}: four vehicles complete the street course without off-road recovery`,context=>{
 const rigs=JSON.parse(readFileSync(new URL('./fixtures/vehicle-rigs.json',import.meta.url)));rigs.porsche=rigs.tavaculo;
 const racers=Array.from({length:4},(_,i)=>makeRacer(track,{car,id:i?'bot'+i:'player',s:i?7+(i-1)*7:0,lane:i%2?2.3:-2.3}));const physics=new RacePhysics(track,racers,rigs,{raceRecovery:true,finishDriveThrough:true});physics.presentationEnabled=false;let ticks=0,maxLateral=0;
 for(;ticks<240*60&&!racers.every(r=>r.finished);ticks++){physics.step(1/60,{...physics.route(physics.entries[0]),wheelCommand:true},false);for(const r of racers){finishRacer(r,track,ticks/60);if(!r.finished)maxLateral=Math.max(maxLateral,Math.abs(nearestTrack(track,r.x,r.z).lateral));}}
 context.diagnostic(JSON.stringify({car,seconds:ticks/60,maxLateral,recoveries:physics.aiRecoveryCount,finished:racers.map(r=>r.finished)}));assert.ok(racers.every(r=>r.finished));assert.ok(maxLateral<8.2);assert.equal(physics.aiRecoveryCount,0);physics.dispose();
});
