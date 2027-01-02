import test from 'node:test';
import assert from 'node:assert/strict';
import {raceCourse,offersStyle,recordIdOf} from '../dist/race-courses.mjs';
import {trackFrame,angleDelta,makeRacer,finishRacer} from '../dist/race-core.mjs';
import {loadCourseRuntime} from '../dist/course-runtime.mjs';
import {roadRig} from '../dist/race-coupes/rig.mjs';
import {normalizeSave} from '../dist/garage-core.mjs';
import {flatCircuitTurns} from '../dist/track-turns.mjs';
const course=raceCourse('queenstown'),track=course.create();
test('Queenstown retains its plan and a smoothly joined hill',()=>{
 assert.equal(track.frames.length,1639);
 assert.ok(Math.abs(track.length-3278.63)<.1);
 const ys=track.frames.map(f=>f.y);
 assert.ok(Math.abs(Math.max(...ys)-Math.min(...ys)-38.68)<.1);
 assert.equal(flatCircuitTurns(track).length,12);
 for(const [i,f] of track.frames.entries()){
  const next=track.frames[(i+1)%track.frames.length];
  assert.ok(Math.abs(next.y-f.y)<.22);
  for(const side of [-8,0,8])assert.ok(Math.abs(track.height(f.x+side*f.rx,f.z+side*f.rz)-f.y)<.015);
 }
});
test('coasting loses more speed uphill, and rescue preserves the road height',async()=>{
 const runtime=await loadCourseRuntime(course),car='coupe-c';
 function coast(s){
  const r=makeRacer(track,{car,s}),p=runtime.createPhysics(track,[r],{[car]:roadRig},{difficulty:'rookie',raceRecovery:true});
  try{
   const e=p.entries[0];e.s.u=15;
   for(let i=0;i<30;i++)p.step(1/60,{},false);
   const speed=e.s.u;
   p.recover(r);
   assert.ok(Math.abs(r.y-track.height(r.x,r.z)-.045)<.01);
   return speed;
  }finally{p.dispose()}
 }
 assert.ok(coast(980)+.5<coast(1290));
});
test('Queenstown times round-trip without affecting tour records',()=>{
 const key=recordIdOf(course,'normal'),id=normalizeSave({}).car;
 const courseBest={[key]:{[id]:98},'city-geometry-1':{[id]:71}};
 assert.deepEqual(normalizeSave({version:1,courseBest}).courseBest,courseBest);
});
test('Queenstown reaches the finish through every gate without recovery',async()=>{
 const car='coupe-c',r=makeRacer(track,{car,lane:-2.3}),runtime=await loadCourseRuntime(course);
 const p=runtime.createPhysics(track,[r],{[car]:roadRig},{difficulty:'rookie',autoRecovery:true});
 let time=0;
 try{
  while(time<195&&!r.finished){
   time+=p.step(1/60,{...p.route(p.entries[0]),wheelCommand:true},true).raceSeconds;
   finishRacer(r,track,time);
  }
  assert.equal(r.finished,true);
  assert.equal(p.recoveryStats().count,0);
 }finally{p.dispose()}
});
