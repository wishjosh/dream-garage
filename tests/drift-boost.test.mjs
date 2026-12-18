import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BOOST,DRIFT,createArcade} from '../dist/drift-boost.mjs';
import {GEARBOX,createGearbox} from '../dist/gearbox.mjs';
import {RacePhysics} from '../dist/course-race-physics.mjs';
import {raceCourse} from '../dist/race-courses.mjs';
import {makeRacer,nearestTrack} from '../dist/race-core.mjs';
import {roadRig} from '../dist/race-coupes/rig.mjs';

const dt=1/60,track=raceCourse('tour').create();
// The first bend of the club circuit turns right, from about 220 m to 340 m.
function set({s=217,speed=33,lane=-2.3,rivals=[]}={}){
 const r=makeRacer(track,{car:'tavaculo',s,lane});
 const cars=[r,...rivals.map((q,i)=>makeRacer(track,{id:'bot'+i,car:'tavaculo',...q}))];
 const physics=new RacePhysics(track,cars,{tavaculo:roadRig},{raceRecovery:true,finishDriveThrough:true,difficulty:'club'});
 physics.entries[0].s.u=speed;
 const arcade=createArcade(physics);
 const run=(seconds,input,each)=>{const hits=[];for(let t=0;t<seconds-1e-9;t+=dt){const o=physics.step(dt,typeof input==='function'?input(t):input,true);hits.push(...o.hits.filter(h=>h.id==='player'));each?.(t);}return hits;};
 return {r,physics,arcade,run,lateral:()=>nearestTrack(track,r.x,r.z).lateral};
}
const gas={throttle:true},right={throttle:true,right:true};
const tapThen=input=>t=>t<.1?{...input,throttle:false,brake:1}:input;

test('a brake tap while turning starts a drift; a tap alone or a long press does not',()=>{
 const a=set();a.run(.13,right);a.run(.3,tapThen(right));
 assert.equal(a.arcade.state.mode,'drift');assert.equal(a.arcade.state.dir,-1);
 const b=set();b.run(.5,tapThen(gas));assert.equal(b.arcade.state.drifts,0);
 const c=set();c.run(DRIFT.tap+.1,{right:true,brake:1});c.run(.2,right);assert.equal(c.arcade.state.drifts,0);
 const d=set({speed:8});d.run(.3,tapThen(right));assert.equal(d.arcade.state.drifts,0);
});

test('the slide holds its angle, keeps the car on the road and fills a boost',()=>{
 const a=set();let most=0,widest=0;a.run(.13,right);
 const hits=a.run(3.6,tapThen(right),()=>{most=Math.max(most,Math.abs(a.arcade.state.slide));widest=Math.max(widest,Math.abs(a.lateral()));});
 assert.equal(hits.length,0);assert.ok(widest<7,String(widest));
 assert.ok(most>DRIFT.angle*.9&&most<DRIFT.angle*1.1,String(most));
 assert.ok(a.r.speed>25,String(a.r.speed));assert.equal(a.arcade.state.stock,1);
});

test('letting go, turning the other way or braking ends the drift and the car straightens',()=>{
 for(const input of [gas,{throttle:true,left:true},{right:true,brake:1}]){
  const a=set();a.run(.13,right);a.run(1,tapThen(right));assert.equal(a.arcade.state.mode,'drift');
  a.run(1.1,input);assert.equal(a.arcade.state.mode,'grip',JSON.stringify(input));
 }
});

test('holding the direction after the bend does not steer into the inside rail',()=>{
 const a=set();a.run(.13,right);
 const hits=a.run(5.5,tapThen(right));
 assert.ok(a.r.s>350,String(a.r.s));assert.equal(hits.filter(h=>h.kind==='barrier').length,0);
});

test('a knock during a drift does not send the car into the inside rail',()=>{
 // A slower rival on the same line is caught in the bend, as in a first lap.
 const a=set({rivals:[{s:232,lane:1.6},{s:243,lane:-1.6}]});a.run(.13,right);
 for(const e of a.physics.entries.slice(1))e.s.u=20;
 a.physics.entries[0].impactRecovery=.85;
 const before=a.lateral();a.run(.6,tapThen(right));
 a.physics.entries[0].impactRecovery=.85;
 let slowest=99;const hits=a.run(2.4,right,()=>slowest=Math.min(slowest,a.r.speed));
 assert.ok(slowest>18,before+' '+slowest+' '+JSON.stringify(hits));
});

test('one boost is used at a time, adds speed and runs out',()=>{
 const a=set({s:360,speed:30}),b=set({s:360,speed:30});
 assert.equal(a.arcade.boost(),false);
 a.arcade.state.stock=2;assert.equal(a.arcade.boost(),true);a.run(1,gas);b.run(1,gas);
 assert.equal(a.arcade.state.stock,1);assert.equal(a.r.boosting,true);assert.ok(a.r.speed>b.r.speed+4,a.r.speed+' '+b.r.speed);
 a.arcade.boost();a.run(dt,gas);assert.equal(a.arcade.state.stock,1);
 a.run(BOOST.seconds,gas);assert.equal(a.arcade.state.boost,0);assert.equal(a.r.boosting,false);
});

test('rivals drive exactly as before when the boost race wraps the player',()=>{
 const run=wrap=>{
  const cars=[makeRacer(track,{car:'tavaculo',s:600}),makeRacer(track,{id:'bot0',car:'tavaculo',s:7,lane:2})];
  const p=new RacePhysics(track,cars,{tavaculo:roadRig},{raceRecovery:true,finishDriveThrough:true,difficulty:'club'});
  if(wrap)createArcade(p);for(let i=0;i<600;i++)p.step(dt,{brake:1},true);const {x,z,speed}=cars[1];return {x,z,speed};
 };
 assert.deepEqual(run(true),run(false));
});

test('a long bend keeps its speed in a drift, but entering it fast still costs speed',()=>{
 const park=raceCourse('park').create(),turn={throttle:true,left:true};
 const speeds=[];
 for(const speed of [24,40]){
  // The hairpin of Drift Park turns right for about 220 m.
  const r=makeRacer(park,{car:'tavaculo',s:835,lane:-1}),p=new RacePhysics(park,[r],{tavaculo:roadRig},{raceRecovery:true,finishDriveThrough:true});
  // Arrive in the gear that fits the speed, not in first.
  p.entries[0].s.u=speed;p.entries[0].s.gearbox={...createGearbox(),gear:GEARBOX.tops.findIndex(top=>speed<top)+1};const arcade=createArcade(p),input={...turn,left:false,right:true};
  for(let t=0;t<4;t+=dt)p.step(dt,t>.13&&t<.23?{...input,throttle:false,brake:1}:input,true);
  assert.equal(arcade.state.mode,'drift');assert.ok(Math.abs(nearestTrack(park,r.x,r.z).lateral)<7.5);
  speeds.push(r.speed);
 }
 assert.ok(speeds[0]>23.5,speeds.join(' '));assert.ok(speeds[1]<36,speeds.join(' '));
});

test('a boost race changes the controls without replacing the saved choices',()=>{
 const game=readFileSync(new URL('../dist/game.mjs',import.meta.url),'utf8');
 assert.match(game,/if\(!boostRace\)rememberPreference\('steering'/);
 assert.match(game,/if\(!boostRace\)rememberPreference\(name/);
 assert.match(game,/recordIdOf\(COURSE_META,boostRace\?'boost':'normal'\)/);
 assert.doesNotMatch(game,/[Tt]rial/);
});
