import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {VEHICLES,carSize} from '../dist/race-coupes/catalog.mjs';
import {roadRig} from '../dist/race-coupes/rig.mjs';
import {loadRaceCoupes,retainCars} from '../dist/race-coupes/fleet.mjs';
import {RacePhysics} from '../dist/course-race-physics.mjs';
import {raceCourse} from '../dist/race-courses.mjs';
import {makeRacer,finishRacer} from '../dist/race-core.mjs';
import {separated} from '../dist/rollover.mjs';
import {prepareCrash} from '../dist/crash-review.mjs';
import {airbornePose} from '../dist/crash-view.mjs';
import {tyrePosition} from '../dist/tyre-feel.mjs';
import * as T from '../dist/vendor/three.module.js';

function grid(car,count=1,traits=VEHICLES[car].traits){
 const track=raceCourse('tour').create();
 const racers=Array.from({length:count},(_,i)=>makeRacer(track,{id:i?'bot'+i:'player',car,s:7*i,lane:i%2?2.3:-2.3}));
 return new RacePhysics(track,racers,{[car]:roadRig},{autoRecovery:true,raceRecovery:true,finishDriveThrough:true,difficulty:'rookie',playerTuning:traits});
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b);
test('all car sizes feed the road and flight boxes, parked gaps and re-entry checks',()=>{
 assert.deepEqual(carSize('unknown'),[1,1,1]);
 for(const car of Object.keys(VEHICLES)){
  const [x,y,z]=carSize(car),p=grid(car,2),[a,b]=p.entries;
  assert.deepEqual(a.body.shapes[0].halfExtents.toArray(),[.98*x,.26*y,2.14*z]);
  assert.equal(separated(a,b),true);
  Object.assign(a.s,{x:0,z:0,heading:0});
  Object.assign(b.s,{x:0,z:4.28*z+.07,heading:0});
  assert.equal(separated(a,b),false);
  b.s.z+=.02;assert.equal(separated(a,b),true);
  prepareCrash(p,'pair');
  for(let i=0;i<100&&!a.flight;i++)p.step(1/120,{});
  assert.ok(a.flight,car);
  assert.deepEqual(a.body.shapes[0].halfExtents.toArray(),[1.06*x,.745*y,2.31*z]);
  p.dispose();
 }
});

test('real near and far tyres stay round, grounded and centred when steering and rolling',async t=>{
 t.mock.method(globalThis,'fetch',async url=>new Response(await readFile(new URL(url))));
 globalThis.document={createElement:()=>({getContext:()=>({strokeText(){},fillText(){}})})};
 t.after(()=>{delete globalThis.document;retainCars([]);});
 for(const car of Object.keys(VEHICLES)){
  const size=carSize(car),build=await loadRaceCoupes({cars:[car,car],distant:true});
  const coupe=build(car,0,{},roadRig,true),p=grid(car),e=p.entries[0],r=e.r;
  r.tyreOffsets=coupe.tyreOffsets;
  Object.assign(e.s,{x:0,z:0,heading:0,wheelAngle:1.3});
  for(const v of [coupe,coupe.simple]){
   assert.deepEqual(v.body.scale.toArray(),size);
   const hubs=v.wheels.map(w=>w.position.clone());
   for(const steer of [-e.config.maxSteer,e.config.maxSteer]){
    e.s.steer=steer;p.sync(e,false);
    v.syncWheels(r);
    v.wheels.forEach((hub,i)=>{
     assert.deepEqual(hub.scale.toArray(),[size[1],size[1],size[1]]);
     close(hub.position.x,hubs[i].x);close(hub.position.z,hubs[i].z);
     close(hub.position.x,tyrePosition(r,i)[0]);close(hub.position.z,tyrePosition(r,i)[2]);
     close(new T.Box3().setFromObject(hub,true).min.y,.045);
     const expected=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),i<2?steer:0);
     expected.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-r.wheelSpin*roadRig.radius/hubs[i].y));
     close(expected.angleTo(hub.quaternion),0);
    });
   }
   airbornePose({...v,hubs,radius:roadRig.radius},{...r,quaternion:[0,0,1,0]});
   close(v.wheels[0].position.y,r.y-hubs[0].y);
  }
  coupe.dispose();p.dispose();
 }
});

test('the hypercar recreates the 2fc3181 solo lap at the old tune and improves it with its new tune',()=>{
 const oldTime=77.96208333333682;
 const lap=traits=>{
  const p=grid('coupe-d',1,traits),[e]=p.entries;
  let time=0;
  while(!e.r.finished&&time<100){
   const out=p.step(1/60,{...p.route(e),wheelCommand:true},true);
   time+=out.raceSeconds;
   assert.equal(out.hits.length,0);
   finishRacer(e.r,p.track,time);
  }
  p.dispose();
  return e.r.finishTime;
 };
 assert.equal(lap({force:1.05,maxSpeed:1.05,grip:.97,brake:1}),oldTime);
 assert.ok(lap()<oldTime);
});
