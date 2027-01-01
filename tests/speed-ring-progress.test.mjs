import test from 'node:test';
import assert from 'node:assert/strict';
import {raceCourse} from '../dist/race-courses.mjs';
import {loadCourseRuntime} from '../dist/course-runtime.mjs';
import {makeRacer,rankOf,raceDistance,nearestTrack,trackFrame,finishRacer} from '../dist/race-core.mjs';
import {roadRig} from '../dist/race-coupes/rig.mjs';

const course=raceCourse('circuit'),track=course.create(),runtime=await loadCourseRuntime(course);
function setup(t,start=100,count=1){
 const car='coupe-c';
 const cars=Array.from({length:count},(_,i)=>makeRacer(track,{car,s:start-i*7,lane:i?0:-7,id:i?'bot'+i:'player'}));
 const p=runtime.createPhysics(track,cars,{[car]:roadRig},{difficulty:'rookie'});
 t.after(()=>p.dispose());
 const e=p.entries[0],r=e.r;
 const move=(station,lane=-15)=>{
  const f=trackFrame(track,station);
  Object.assign(e.s,{x:f.x+f.rx*lane,z:f.z+f.rz*lane});
  p.sync(e);
 };
 return {p,e,r,cars,move};
}

test('Speed Ring leader drives into the sand and steers back with five rivals still behind',t=>{
 const {p,e,r,cars}=setup(t,100,6);
 for(const o of p.entries){
  o.s.u=o.index?16:32;
  if(!o.index)o.s.heading-=.24;
  p.placeBody(o);p.sync(o,false);
 }
 let widest=0;
 for(let i=0;i<480;i++){
  p.step(p.fixedStep*p.lapFactor,i<130?{throttle:1}:p.route(e),false);
  const n=nearestTrack(track,e.s.x,e.s.z);
  widest=Math.max(widest,n.distance);
  assert.ok(p.entries.slice(1).every(o=>nearestTrack(track,o.s.x,o.s.z).s<n.s));
  assert.equal(rankOf(r,cars),1);
  assert.ok(Math.abs(raceDistance(r)-n.s)<.01);
 }
 assert.ok(widest>18);
 assert.equal(r.surface,'road');
 assert.ok(r.distance>210);
 assert.equal(r.missedRoute,false);
 assert.equal(p.recoveryStats().count,0);
});

test('real passes, stops and reversing count on sand, rescue returns to the credited point',t=>{
 const {p,r,cars,move}=setup(t,100,6);
 for(let s=100;s<=140;s++)move(s);
 assert.equal(rankOf(r,cars),1);
 cars[1].distance=142;cars[2].distance=136;
 move(140);
 assert.equal(rankOf(r,cars),2);
 for(let s=139;s>=130;s--)move(s);
 assert.equal(rankOf(r,cars),3);
 assert.ok(p.recover(r));
 assert.equal(raceDistance(r),100);
 assert.equal(r.s,100);
});

test('rejoining confirms a checkpoint but jumping to another section does not',t=>{
 const s=track.length/4-20,{r,move}=setup(t,s);
 for(let i=0;i<40;i++)move(s+i);
 assert.equal(r.gate,0);
 move(s+40,0);
 assert.equal(r.gate,1);
 const anchor=r.distance;
 for(let i=41;i<60;i++)move(s+i);
 move(s+115);
 move(s+116,0);
 assert.equal(r.missedRoute,true);
 assert.equal(raceDistance(r),anchor);
});

test('driving past the finish in the sand cannot finish the race',t=>{
 const s=track.length-24,{p,r,move}=setup(t,s);
 r.gate=3;
 for(let i=0;i<36;i++)move(s+i);
 assert.equal(finishRacer(r,track,10),false);
 move(s+36,0);
 assert.equal(finishRacer(r,track,11),false);
 assert.ok(r.missedRoute);
 assert.ok(p.recover(r));
 for(let i=1;i<=23;i++)move(s+i,0);
 assert.equal(finishRacer(r,track,12),false);
 move(s+25,0);
 assert.equal(finishRacer(r,track,13),true);
});

test('inside and outside bends keep progress on both sides of the ring',t=>{
 for(const [start,lane] of [[1390,18],[1390,-18],[1160,-25],[1160,25]]){
  const {r,move}=setup(t,start);
  for(let i=0;i<=60;i++)move(start+i,lane);
  move(start+61,0);
  assert.equal(r.missedRoute,false);
  assert.ok(Math.abs(r.distance-start-61)<.1);
 }
});
