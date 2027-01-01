import test from 'node:test';
import assert from 'node:assert/strict';
import {raceCourse,offersStyle,recordIdOf} from '../dist/race-courses.mjs';
import {trackFrame,angleDelta,makeRacer,finishRacer} from '../dist/race-core.mjs';
import {loadCourseRuntime} from '../dist/course-runtime.mjs';
import {roadRig} from '../dist/race-coupes/rig.mjs';
import {normalizeSave} from '../dist/garage-core.mjs';
import {flatCircuitTurns} from '../dist/track-turns.mjs';
const course=raceCourse('songdo'),track=course.create();
test('Songdo is one continuous lap, with a long approach to the first bend',()=>{
 assert.equal(course.id,'songdo-1');
 assert.ok(offersStyle('songdo','normal'));
 assert.ok(Math.abs(track.length-2930)<1);
 assert.ok(flatCircuitTurns(track)[0].start>730);
 for(let s=0;s<=track.length;s+=2){
  const a=trackFrame(track,s),b=trackFrame(track,s+2);
  assert.ok(Math.abs(Math.hypot(b.x-a.x,b.z-a.z)-2)<.06);
  assert.ok(Math.abs(angleDelta(Math.atan2(a.tx,a.tz),Math.atan2(b.tx,b.tz)))<.22);
 }
});
test('Songdo times round-trip without affecting tour records',()=>{
 const key=recordIdOf(course,'normal'),id=normalizeSave({}).car;
 const courseBest={[key]:{[id]:98},'city-geometry-1':{[id]:71}};
 assert.deepEqual(normalizeSave({version:1,courseBest}).courseBest,courseBest);
});
test('Songdo reaches the finish through every gate without recovery',async()=>{
 const car='coupe-c',r=makeRacer(track,{car,lane:-2.3}),runtime=await loadCourseRuntime(course);
 const p=runtime.createPhysics(track,[r],{[car]:roadRig},{difficulty:'rookie',autoRecovery:true});
 let time=0;
 try{
  while(time<140&&!r.finished){
   time+=p.step(1/60,{...p.route(p.entries[0]),wheelCommand:true},true).raceSeconds;
   finishRacer(r,track,time);
  }
  assert.equal(r.finished,true);
  assert.equal(p.recoveryStats().count,0);
 }finally{p.dispose()}
});
