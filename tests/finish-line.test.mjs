import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadCourseRuntime} from '../dist/course-runtime.mjs';
import {raceCourse} from '../dist/race-courses.mjs';
import {makeRacer,finishRacer} from '../dist/race-core.mjs';
import {RacePhysics} from '../dist/course-race-physics.mjs';
import {roadRig} from '../dist/race-coupes/rig.mjs';
import {cupRaceOrder,CUP_POINTS} from '../dist/race-cups.mjs';
import {createRaceSettlement} from '../dist/race-settlement.mjs';
import {createRunout,watchFinish} from '../dist/finish-line.mjs';
import {canSkip} from '../dist/finish-party.mjs';
import {finishSoundFor,FINISH_SOUNDS} from '../dist/finish-sound.mjs';
import {decodeCrowd,createFinishAudio} from '../dist/finish-audio.mjs';

const track=raceCourse('tour').create(),car='coupe-c';
function race(gaps,{straight,speed=29}={}){
 const racers=[0,...gaps].map((gap,i)=>{
  const r=makeRacer(track,{id:i?'bot'+(i-1):'player',car,s:track.length-gap,lane:i%2?1.5:-1.5});
  return Object.assign(r,{finished:gap<=0,finishTime:gap<=0?60+gap/40:null});
 });
 const physics=new RacePhysics(track,racers,{[car]:roadRig},{difficulty:'club',finishDriveThrough:true});
 for(const e of physics.entries){e.s.u=e.index%2?55:speed;physics.sync(e,false);}
 if(straight)physics.opponentLevel={straight};
 const player=racers[0],token='grid6-test',cups={runs:{rookie:{token,rounds:[]}},won:[]};
 const save={car,cups,races:0,coins:0};
 const settlement=createRaceSettlement('tour',{courseKey:'tour',cupRound:{id:'rookie',index:0,token}});
 const finish=()=>settlement.finish(save,player,racers,60);
 const result=finish(),rank=result.rank,order=cupRaceOrder(player,racers,rank);
 const snapshot=structuredClone(save),arrivals=[];
 const run=createRunout({physics,order,rank,elapsed:60,onArrival:id=>arrivals.push(id)});
 return {physics,player,racers,rank,result,order,arrivals,run,finish,save,snapshot};
}
test('classification, result and cup points are final before the first frame, including both skips',()=>{
 const runs=[1.05,2.1,31].map(until=>{
  const {physics,rank,result,order,arrivals,run,finish,save,snapshot}=race([95,25,-8,27,120]);
  assert.equal(rank,2);
  assert.deepEqual(order,['bot2','player','bot1','bot3','bot0','bot4']);
  assert.deepEqual(save.cups.runs.rookie.rounds,[order]);
  assert.deepEqual(result.cup.standings,order.map((id,i)=>({id,points:CUP_POINTS[i]})));
  while(run.age<until&&!run.step(1/60)){}
  assert.equal(new Set(arrivals).size,arrivals.length);
  assert.ok(arrivals.every(id=>order.slice(rank).includes(id)));
  if(until<2)assert.ok(arrivals.length<4);
  else if(until<30)assert.ok(arrivals.length>0&&arrivals.length<4);
  else assert.equal(arrivals.length,4);
  assert.equal(finish(),null);
  assert.equal(save.races,1);
  assert.deepEqual(save,snapshot);
  physics.dispose();
  return save;
 });
 assert.deepEqual(runs[0],runs[1]);assert.deepEqual(runs[1],runs[2]);
});
test('a last-place finish lasts about two seconds and a distant straggler cannot hold results beyond 30',()=>{
 const last=race([-60,-40,-30,-20,-12]);
 assert.equal(last.rank,6);for(let i=0;i<119;i++)assert.equal(last.run.step(1/60),false);assert.equal(last.run.step(1/60),true);
 last.physics.dispose();
 const stalled=race([15,32,53,60,track.length-10],{straight:6});
 for(let i=0;i<299;i++)assert.equal(stalled.run.step(.1),false);
 assert.equal(stalled.run.step(.1),true);
 assert.equal(stalled.run.allIn,null);assert.ok(stalled.arrivals.length<5);
 stalled.physics.dispose();
});
test('a held pedal or key cannot skip, only a fresh press after one second',()=>{
 const pointer={type:'pointerdown',button:0};
 assert.equal(canSkip(.999,pointer),false);
 for(const type of ['pointermove','pointerup','pointercancel','click'])assert.equal(canSkip(1.5,{...pointer,type}),false);
 assert.equal(canSkip(1,pointer),true);
 for(const code of ['Enter','Space','Escape']){
  const key={type:'keydown',code};
  assert.equal(canSkip(.7,key),false);assert.equal(canSkip(1.2,{...key,repeat:true}),false);
  assert.equal(canSkip(1.2,key),true);
 }
 assert.equal(canSkip(1.5,{type:'keydown',code:'ArrowUp'}),false);
});
test('a close finish shows the actual two lanes, steering and wheel rotation without moving the live cars',()=>{
 for(const reduced of [false,true]){
  const racers=[-1.9,1.9].map((lane,i)=>makeRacer(track,{id:i?'bot0':'player',car,lane,s:track.length-32-i*.6}));
  const p=new RacePhysics(track,racers,{[car]:roadRig},{difficulty:'club',finishDriveThrough:true});
  try{
   const history=watchFinish(p);
   for(const e of p.entries)e.s.u=43;
   while(!racers[0].finished&&p.time<1.6){
    p.step(1/120,{throttle:1,steer:.035},false);
    for(const r of racers)finishRacer(r,track,p.time);
   }
   assert.ok(racers[0].finished&&!racers[1].finished);
   const poses=structuredClone(racers),cut=p.time,arrivals=[];
   assert.ok(history.length>50&&history.length<=67);
   const run=createRunout({physics:p,order:['player','bot0'],rank:1,elapsed:cut,history,reduced,onArrival:(id,place)=>arrivals.push([id,place])});
   const start=run.picture;
   assert.ok(start);
   assert.ok(Math.hypot(start[0].x-start[1].x,start[0].z-start[1].z)<5);
   assert.ok(Math.abs(start[0].steeringAngle)>0);
   if(reduced)assert.equal(run.pace,1);
   let count=0;
   while(run.picture&&count++<150){
    assert.equal(p.time,cut);
    for(const [i,r] of run.picture.entries()){
     const match=history.some(({cars})=>Math.hypot(cars[i].x-r.x,cars[i].z-r.z)<.25&&Math.abs(cars[i].wheels[0].rotation-r.wheels[0].rotation)<.8);
     assert.ok(match);
    }
    assert.deepEqual(racers,poses);
    run.step(1/60);
   }
   assert.ok(count>=10&&count<60);
   assert.equal(p.onRaceStep,null);
   for(let i=0;i<100;i++)run.step(1/60);
   assert.ok(p.time>cut);
   assert.equal(racers[0].finishTime,poses[0].finishTime);
   assert.ok(racers[1].finished);
   assert.deepEqual(arrivals,[['bot0',2]]);
   assert.ok(Math.abs(racers[0].wheels[0].rotation-poses[0].wheels[0].rotation)>10);
  }finally{p.dispose();}
 }
});

for(const key of ['tour','rhythm','circuit','braking','marina','park'])
test(key+' keeps the live cars at normal speed for 3.4 seconds in first and last place',async()=>{
 const course=raceCourse(key),route=course.create(),runtime=await loadCourseRuntime(course);
 for(const won of [true,false]){
  const racers=['player','bot0'].map((id,i)=>makeRacer(route,{id,car,lane:i?2:-2,s:route.length-(i&&won?280:0)}));
  const physics=runtime.createPhysics(route,racers,{[car]:roadRig},{difficulty:'club',finishDriveThrough:true});
  try{
   for(const e of physics.entries){
    e.s.u=key==='braking'?24:45;physics.sync(e,false);
    if(!e.index||!won)Object.assign(e.r,{finished:true,finishTime:e.index?59:60});
   }
   const {x,z}=racers[0];
   const order=won?['player','bot0']:['bot0','player'];
   const run=createRunout({physics,order,rank:won?1:2,elapsed:60,chase:true,
     history:[{time:-.5,cars:[]}],reduced:!won});
   for(let tick=1;tick<=204;tick++){
    assert.equal(run.picture,null);
    assert.equal(run.pace,1);
    assert.equal(run.step(1/60),tick===204);
    assert.ok(Math.abs(physics.time-tick/60)<1e-7);
   }
   assert.ok(Math.hypot(racers[0].x-x,racers[0].z-z)>(key==='braking'?50:90));
   assert.equal(racers[0].finishTime,60);
   assert.equal(run.allIn,won?null:0);
  }finally{physics.dispose();}
 }
});

test('a car in flight keeps its exact crossing pose and physical state on the camera cut',()=>{
 const r=makeRacer(track,{car,s:track.length});
 const p=new RacePhysics(track,[r],{[car]:roadRig});
 try{
  const flight={age:.15},crash={center:[3,2,1]};
  p.entries[0].flight=flight;
  Object.assign(r,{finished:true,finishTime:60,crash,boosting:true,drifting:true});
  const before=structuredClone(r);
  createRunout({physics:p,order:['player'],rank:1,elapsed:60});
  assert.deepEqual(r,before);
  assert.equal(p.entries[0].flight,flight);
 }finally{p.dispose();}
});

test('watching the rest of a race runs the same engine as the normal driver guide',()=>{
 const a=race([30,65,90,155,260]),b=race([30,65,90,155,260]);
 try{
  for(let i=0;i<180;i++){
   a.run.step(1/60);
   b.physics.step(a.run.pace/60,{...b.physics.route(b.physics.entries[0]),wheelCommand:true},false);
   for(const r of b.racers.slice(1))finishRacer(r,track,b.physics.time);
   for(const [j,e] of a.physics.entries.entries()){
    const ref=b.physics.entries[j].s;
    assert.equal(e.s.x,ref.x);assert.equal(e.s.z,ref.z);
    assert.equal(e.s.heading,ref.heading);
   }
  }
 }finally{a.physics.dispose();b.physics.dispose();}
});
test('every rank has a sound, and the small mono recordings decode without a browser codec',()=>{
 assert.deepEqual([1,2,3,4,6,8].map(finishSoundFor),['win','podium','podium','finish','finish','finish']);
 assert.deepEqual(FINISH_SOUNDS.winBright.crowd.map(s=>s.clip),['cheer','applause']);
 assert.deepEqual(FINISH_SOUNDS.finish.crowd.map(s=>s.clip),['applause']);
 const sound=createFinishAudio({enabled:false,get context(){assert.fail('muted');}});
 sound.preload();sound.play('winBright');sound.play('win');
 let bytes=0;
 for(const clip of ['cheer','applause']){
  const raw=readFileSync(new URL('../dist/assets/audio/'+clip+'.bin',import.meta.url));bytes+=raw.length;
  const samples=new Float32Array(raw.length);
  decodeCrowd({createBuffer(channels,length,rate){
   assert.deepEqual([channels,length,rate],[1,raw.length,22050]);
   return {getChannelData:()=>samples};
  }},raw);
  assert.ok(samples.some(s=>Math.abs(s)>.1));assert.ok(samples.every(s=>Math.abs(s)<=1));
 }
 assert.ok(bytes<300000);
});
