import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {raceCourse} from '../dist/race-courses.mjs';
import {makeRacer,trackFrame} from '../dist/race-core.mjs';
import {RacePhysics} from '../dist/course-race-physics.mjs';
import {roadRig} from '../dist/race-coupes/rig.mjs';
import {cupRaceOrder,CUP_POINTS} from '../dist/race-cups.mjs';
import {createRaceSettlement} from '../dist/race-settlement.mjs';
import {createRunout} from '../dist/finish-line.mjs';
import {canSkip} from '../dist/finish-party.mjs';
import {finishSoundFor,FINISH_SOUNDS} from '../dist/finish-sound.mjs';
import {decodeCrowd,createFinishAudio} from '../dist/finish-audio.mjs';

const track=raceCourse('tour').create(),car='coupe-c',NEAR_LINE=45;
function race(gaps,{straight,speed=29}={}){
 const racers=[0,...gaps].map((gap,i)=>{
  const r=makeRacer(track,{id:i?'bot'+(i-1):'player',car,s:track.length-gap,lane:i%2?1.5:-1.5});
  return Object.assign(r,{finished:gap<=0,finishTime:gap<=0?60+gap/40:null});
 });
 const physics=new RacePhysics(track,racers,{[car]:roadRig},{difficulty:'club'});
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
  assert.deepEqual(arrivals,order.slice(rank,rank+arrivals.length));
  if(until<2)assert.equal(arrivals.length,0);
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
 assert.equal(last.rank,6);assert.equal(last.run.step(1.99),false);assert.equal(last.run.step(.011),true);
 last.physics.dispose();
 const stalled=race([15,32,53,60,track.length-10],{straight:6});
 for(let i=0;i<299;i++)assert.equal(stalled.run.step(.1),false);
 assert.equal(stalled.run.step(.1),true);
 assert.equal(stalled.run.allIn,null);assert.equal(stalled.arrivals.length,4);
 stalled.physics.dispose();
});
test('an empty road is played faster, and every car still crosses the line at its own speed',()=>{
 const r=race([360,400,520,560,700]),last=r.racers.map(()=>null);
 let first=0,top=0;
 while(!r.run.step(1/60)){
  if(!first&&r.arrivals.length)first=r.run.age;
  for(const [i,car] of r.racers.entries()){
   if(i&&car.s>track.length-NEAR_LINE&&last[i]>track.length-NEAR_LINE)top=Math.max(top,(car.s-last[i])*60);
   last[i]=car.s;
  }
 }
 assert.ok(first>3&&first<7,'first '+first);
 assert.ok(top<60,'speed at the line '+top);
 assert.deepEqual(r.arrivals,r.order.slice(1));
 r.physics.dispose();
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
test('my car rolls over the line in plain view for about a second, however fast it came',()=>{
 for(const speed of [29,42,58,74]){
  const {physics,player,run}=race([40,80,120,160,200],{speed});
  const past=()=>player.s>track.length/2?player.s-track.length:player.s;
  assert.ok(past()<-5&&past()>-7,'start '+past());
  let shown=0,crossed=0;
  while(past()<8){run.step(1/60);shown+=1/60;if(!crossed&&past()>=0)crossed=shown;}
  assert.ok(shown>.95&&shown<1.5,speed+' shown '+shown);
  assert.ok(crossed>.35&&crossed<.8,speed+' crossed '+crossed);
  assert.ok(run.pace>0&&run.pace<=1);
  while(run.age<2)run.step(1/60);
  assert.ok(run.pace>=1);
  physics.dispose();
 }
});
test('the wait is only played faster after the last car has left the picture',()=>{
 const r=race([60,260,460,520,700]),second=r.racers.find(x=>x.id===r.order[1]);
 while(!r.arrivals.length)r.run.step(1/60);
 for(let i=0;i<60;i++){
  r.run.step(1/60);
  if(second.s<12)assert.ok(r.run.pace<=1.001,'pace '+r.run.pace+' at '+second.s);
 }
 assert.ok(r.run.pace>2);
 r.physics.dispose();
});
test('a tight pack never overtakes or stacks at the line',()=>{
 const regular=race([.1,.2,.3,.4,.5]);
 for(let i=0;i<180;i++){
  regular.run.step(1/60);
  const here=regular.order.map(id=>regular.racers.find(r=>r.id===id)).filter(r=>r.s<44||r.s>track.length-60);
  for(let j=1;j<here.length;j++)assert.ok(Math.hypot(here[j].x-here[j-1].x,here[j].z-here[j-1].z)>5);
 }
 assert.deepEqual(regular.arrivals,regular.order.slice(1));
 regular.physics.dispose();
});
test('rollover, boost and drift leave a grounded car with turning wheels and no new physics steps',()=>{
 const player=makeRacer(track,{car});
 const physics=new RacePhysics(track,[player],{[car]:roadRig});
 Object.assign(player,{crash:{},boosting:true,drifting:true,driftLevel:1,finished:true,finishTime:60});
 physics.entries[0].flight={};
 const run=createRunout({physics,order:['player'],elapsed:60,rank:1});
 run.step(.1);
 assert.ok(!player.crash&&!player.boosting&&!player.drifting);
 assert.equal(player.grounded,4);assert.ok(player.wheels.every(w=>w.rotation!==0));
 assert.equal(physics.time,0);assert.equal(player.finishTime,60);
 assert.ok(Math.abs(trackFrame(track,player.s).x-player.x)<.01);
 physics.dispose();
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
