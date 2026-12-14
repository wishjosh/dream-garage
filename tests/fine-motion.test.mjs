import test from 'node:test';
import assert from 'node:assert/strict';
import {createFineMotion,FINE_LIMIT,kerbStrip,roadHeight} from '../dist/fine-motion.mjs';
import {RacePhysics} from '../dist/course-race-physics.mjs';
import {raceCourse} from '../dist/race-courses.mjs';
import {makeRacer,trackFrame} from '../dist/race-core.mjs';
import {roadRig} from '../dist/race-coupes/rig.mjs';

const track=raceCourse('tour').create();
const kerbAt=(s,lateral)=>kerbStrip(lateral,7.395,7.865,.038);
const at=(s,lateral,speed,motion={})=>{
 const f=trackFrame(track,s),r=makeRacer(track,{s,lane:lateral});
 r.forwardSpeed=speed;r.motion={roll:0,pitch:0,enabled:true,...motion};
 r.wheels=roadRig.wheels.map(({position:[x,,z]})=>({position:[r.x+x*f.tz+z*f.tx,.4,r.z-x*f.tx+z*f.tz],contact:true}));
 return r;
};
function drive(fine,{seconds,lateral=0,speed=30,motion}){
 const poses=[];
 for(let t=0;t<seconds;t+=1/60){const r=at(40+t*speed,lateral,speed,motion?.(t));fine.step([r],1/60);poses.push(fine.pose('player'));}
 return poses;
}
const spread=(poses,key)=>Math.max(...poses.map(p=>p[key]))-Math.min(...poses.map(p=>p[key]));
const only=name=>{const fine=createFineMotion({track,kerbAt});for(const key of ['road','kerb','sway'])fine.set(key,key===name?'strong':'off');return fine;};

test('the road shakes a moving car a little and leaves a parked one still',()=>{
 const fine=createFineMotion({track,kerbAt});
 const moving=drive(fine,{seconds:6});
 assert.ok(spread(moving,'heave')>.008&&spread(moving,'heave')<.045,String(spread(moving,'heave')));
 assert.ok(moving.every(p=>p.lift.every(v=>v===0)));
 fine.reset();
 assert.ok(drive(fine,{seconds:3,speed:0}).every(p=>Math.abs(p.heave)+Math.abs(p.roll)+Math.abs(p.pitch)<1e-9));
 assert.notEqual(roadHeight(12,0,30),roadHeight(12,1,30));
});

test('a kerb lifts the wheels that are on it and tips the car away from it',()=>{
 for(const side of [-1,1]){
  // makeRacer places the car by its middle; the outer wheels then sit on the strip.
  const last=drive(only('kerb'),{seconds:2,lateral:side*6.8}).at(-1);
  const outer=side>0?[0,2]:[1,3],inner=side>0?[1,3]:[0,2];
  assert.ok(outer.every(i=>last.lift[i]>.035),JSON.stringify(last));
  assert.ok(inner.every(i=>last.lift[i]===0));
  assert.equal(Math.sign(last.roll),side);
 }
 assert.ok(drive(only('road'),{seconds:2,lateral:6.8}).every(p=>p.lift.every(v=>v===0)));
});

test('the body keeps swinging briefly after the lean settles',()=>{
 const lean=t=>({roll:t<.5?.05:0});
 const poses=drive(only('sway'),{seconds:5,motion:lean}).map(p=>p.roll);
 const after=poses.slice(32);
 assert.ok(Math.max(...after)>.002&&Math.min(...after)<-.002);
 assert.ok(Math.abs(poses.at(-1))<.001);
});

test('every movement is bounded, can be turned off and starts again from rest',()=>{
 const fine=createFineMotion({track,kerbAt});
 for(const key of ['road','kerb','sway'])fine.set(key,'strong');
 const rough=drive(fine,{seconds:6,lateral:6.8,speed:40,motion:t=>({roll:Math.sin(t*12)*.08,pitch:Math.cos(t*13)*.05})});
 for(const key of ['heave','pitch','roll'])assert.ok(rough.every(p=>Math.abs(p[key])<=FINE_LIMIT[key]));
 fine.set('road','enormous');
 assert.equal(fine.levels.road,'strong');
 fine.enabled=false;
 assert.deepEqual(fine.pose('player'),{heave:0,pitch:0,roll:0,lift:[0,0,0,0]});
 fine.enabled=true;
 assert.equal(fine.pose('player').heave,0);
});

test('the race itself is identical with and without the small movements',()=>{
 const run=fine=>{
  const racers=[makeRacer(track,{s:0,lane:2}),makeRacer(track,{id:'rival-0',s:9,lane:-2})];
  const physics=new RacePhysics(track,racers,{tavaculo:roadRig},{difficulty:'normal'});
  for(let i=0;i<60*20;i++){
   const guide=physics.route(physics.entries[0]);
   const {steps}=physics.step(1/60,{...guide,wheelCommand:true});
   fine?.step(racers,steps/120);
  }
  const result=JSON.stringify(racers);
  physics.dispose();
  return result;
 };
 assert.equal(run(createFineMotion({track,kerbAt})),run(null));
});
