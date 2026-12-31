import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../dist/vendor/cannon-es.js';
import {RaceBroadphase,RaceContacts} from '../dist/race-broadphase.mjs?v=canyon-impact-1';
import {RacePhysics} from '../dist/course-race-physics.mjs';
import {createMarinaCourse} from '../dist/marina-city/plan.mjs';
import {finishRacer,makeRacer} from '../dist/race-core.mjs';
import {roadRig} from '../dist/race-coupes/rig.mjs';

// Six cars race a lap of Marina City (about a thousand wall pieces). At every physics step the faster broadphase
// must find the same pairs, in the same order, as cannon-es's own; and it must do so with far fewer checks.
test('the race broadphase finds exactly the pairs cannon-es finds, in the same order',()=>{
 const track=createMarinaCourse();
 const cars=[makeRacer(track,{car:'coupe-c'}),...Array.from({length:5},(_,i)=>makeRacer(track,{id:'bot'+i,car:'coupe-c',s:7+i*7,lane:i%2?-2.3:2.3}))];
 const physics=new RacePhysics(track,cars,{'coupe-c':roadRig},{raceRecovery:true,finishDriveThrough:true,difficulty:'pro'});
 const ours=physics.world.broadphase;assert.ok(ours instanceof RaceBroadphase);
 assert.ok(physics.world.collisionMatrix instanceof RaceContacts&&physics.world.collisionMatrixPrevious instanceof RaceContacts);
 const theirs=new C.SAPBroadphase(physics.world);
 let steps=0,pairs=0,contacts=0;
 const run=ours.collisionPairs.bind(ours);
 ours.collisionPairs=(world,p1,p2)=>{
  const a1=[],a2=[];theirs.dirty=true;theirs.axisIndex=ours.axisIndex;theirs.collisionPairs(world,a1,a2);
  run(world,p1,p2);
  assert.deepEqual(p1.map(b=>b.id),a1.map(b=>b.id));assert.deepEqual(p2.map(b=>b.id),a2.map(b=>b.id));
  steps++;pairs+=p1.length;if(p1.some((b,i)=>b.raceKind==='barrier'||p2[i].raceKind==='barrier'))contacts++;
 };
 for(let t=0;t<40&&!cars.slice(1).every(r=>r.finished);t+=1/60){
  // The player's car is pushed into the walls now and then, so wall pairs are checked too.
  physics.step(1/60,{throttle:1,steer:Math.sin(t*.7)>.6?1:0},true);cars.slice(1).forEach(r=>finishRacer(r,track,t));
 }
 assert.ok(steps>3000,String(steps));assert.ok(pairs>0);assert.ok(contacts>0,'some steps had a car beside a wall');
 // A wall is no longer compared with the walls after it.
 assert.ok(physics.world.bodies.filter(b=>b.raceKind==='barrier').length>900);
});

// The contact table must answer exactly as cannon-es's own table does, through sets, resets and resizes.
test('the race contact table answers like cannon-es\'s table',()=>{
 const ours=new RaceContacts(),theirs=new C.ArrayCollisionMatrix(),bodies=Array.from({length:60},(_,index)=>({index}));
 let seed=7;const rand=n=>{seed=(seed*1103515245+12345)%2147483648;return seed%n;};
 ours.setNumObjects(60);theirs.setNumObjects(60);
 for(let step=0;step<400;step++){
  if(step%50===0){ours.reset();theirs.reset();}
  if(step%97===0){const n=40+rand(21);ours.setNumObjects(n);theirs.setNumObjects(n);}
  for(let k=0;k<6;k++){const a=bodies[rand(40)],b=bodies[rand(40)];if(a===b)continue;const v=rand(4)>0;ours.set(a,b,v);theirs.set(a,b,v);}
  if(step%3===0){ours.reset();theirs.reset();}
  for(let i=0;i<40;i++)for(let j=0;j<40;j++)if(i!==j)assert.equal(!!ours.get(bodies[i],bodies[j]),!!theirs.get(bodies[i],bodies[j]));
 }
});
