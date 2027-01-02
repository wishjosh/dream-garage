import test from 'node:test';
import assert from 'node:assert/strict';
import {CUPS,DRIFT_CUPS,ALL_CUPS,cupGridOrder,qualifyingField,gridSlot,normalizeCups,cupOpen,settleCupRace,canEnterCup} from '../dist/race-cups.mjs';
import {raceCourse,recordIdOf} from '../dist/race-courses.mjs';
import {createArcade} from '../dist/drift-boost.mjs';
import {DRIFT_PROFILES} from '../dist/drift-profiles.mjs';
import {ACTIVE_CARS} from '../dist/race-coupes/catalog.mjs';
import {roadRig} from '../dist/race-coupes/rig.mjs';
import {loadCourseRuntime} from '../dist/course-runtime.mjs';
import {RacePhysics} from '../dist/course-race-physics.mjs';
import {makeRacer,rankOf} from '../dist/race-core.mjs';
import {normalizeSave,tuning,itemById,DEFAULT_LOADOUT} from '../dist/garage-core.mjs';
import {readCoupeGarage,packCoupeGarage} from '../dist/race-coupes/save.mjs';
import {createTransfer,parseTransfer,validateSave} from '../dist/save-transfer.mjs';
import {createRaceSettlement} from '../dist/race-settlement.mjs';
import {endingCups} from '../dist/cup-ending-rules.mjs';

const token='grid6-cities-check',car='coupe-c',winner=['player','bot1','bot4','bot0','bot3','bot2'];
const newSave=()=>readCoupeGarage(normalizeSave(null));
test('solo times seed any starting place and the latest round overrides qualifying and points',()=>{
 for(const cup of ALL_CUPS){
  for(const token of ['old','grid6-check','grid8-check']){
   const run={token,rounds:[],car};
   const times=qualifyingField(cup,run).map(r=>r.time);
   assert.equal(cupGridOrder(cup,run).at(-1),'player');
   for(const [i,t] of times.entries()){
    run.qualifyingTime=t;
    const order=cupGridOrder(cup,run);
    assert.equal(order.indexOf('player'),i);
    const grid=order.map(id=>makeRacer(raceCourse('tour').create(),{...gridSlot(order,id),id}));
    assert.equal(rankOf(grid[i],grid),i+1);
    assert.ok(grid.every((r,j)=>r.distance===(grid.length-1-j)*7));
   }
   const reversed=cupGridOrder(cup,run).reverse();
   run.rounds.push(cupGridOrder(cup,run),reversed);
   assert.deepEqual(cupGridOrder(cup,run),reversed);
  }
 }
});

test('fourteen independent championships pay once and retain the correct open and restricted series',()=>{
 const save=newSave();
 assert.equal(ALL_CUPS.length,14);
 assert.equal(ALL_CUPS.reduce((n,c)=>n+c.courses.length,0),56);
 assert.deepEqual(DRIFT_CUPS.map(c=>c.courses),CUPS.map(c=>c.courses));
 assert.ok(cupOpen(save.cups,'drift-rookie'));
 for(const cup of [...DRIFT_CUPS,...CUPS]){
  save.car=({hatch:'hatch-r',gt:car,hyper:'coupe-p'})[cup.tournament]??car;
  assert.ok(cupOpen(save.cups,cup.id));
  if(cup.tournament)assert.equal(ACTIVE_CARS.filter(id=>canEnterCup(cup,id)).length,3);
  for(let cycle=0;cycle<2;cycle++){
   save.cups.runs[cup.id]={token,rounds:[],car:save.car};
   let result;
   for(const [index,course] of cup.courses.entries()){
    const round={id:cup.id,index,token};
    result=settleCupRace(save,round,course,winner);
    assert.ok(result);
    assert.equal(settleCupRace(save,round,course,winner),null);
   }
   assert.equal(result.bonus,cycle?0:cup.bonus);
   if(cup.reward){
    assert.equal(itemById(cup.reward).cup,cup.id);
    assert.equal(save.owned.filter(id=>id===cup.reward).length,1);
   }
  }
  if(cup.id==='drift-rookie')assert.equal(cupOpen(save.cups,'club'),false);
 }
 assert.equal(endingCups(save.cups.won,'drift-master').length,14);
});

test('qualifying pays nothing and transfer preserves qualifying, car, both modes and cup-only records',()=>{
 const save=newSave();
 const token='grid6-check'; // A qualifying time saved on the previous Club Circuit opener.
 const run={token,car,number:'18',rounds:[],qualifying:true};
 save.cups.runs['drift-rookie']=run;
 const round={token,id:'drift-rookie',index:0};
 assert.equal(settleCupRace(save,round,'tour',winner),null);
 assert.deepEqual(normalizeCups(save.cups).runs[round.id],run);
 delete run.qualifying;run.qualifyingTime=78.55;
 save.cups.runs.rookie={token:'grid6-first',rounds:[winner]};
 for(const key of ['braking','marina','circuit']){
  const id=recordIdOf(raceCourse(key),'boost');
  const carResult={id:'player',car,finished:true};
  createRaceSettlement(id,{medals:true}).finish(save,carResult,[carResult],65);
  assert.equal(save.medals[id],3);
 }
 const packed=validateSave(packCoupeGarage(save));
 const again=readCoupeGarage(parseTransfer(createTransfer(packed)).save);
 assert.deepEqual(again.cups,save.cups);
 assert.deepEqual(again.courseBest,save.courseBest);
 assert.deepEqual(again.medals,save.medals);
 assert.equal(cupGridOrder(DRIFT_CUPS[0],again.cups.runs[round.id]).indexOf('player'),3);
});

test('all nine stock cars drift, charge and recover with individual angles and release response',t=>{
 const track=raceCourse('tour').create(),angles=new Set(),recovery={};
 for(const car of ACTIVE_CARS){
  const r=makeRacer(track,{car,s:217,lane:-2.3});
  const playerTuning=tuning({garage:{[car]:{...DEFAULT_LOADOUT}}},car);
  const p=new RacePhysics(track,[r],{[car]:roadRig},{raceRecovery:true,difficulty:'club',style:'boost',playerTuning});
  try{
   p.entries[0].s.u=33;
   const a=createArcade(p);
   for(let i=0;i<96;i++)p.step(p.fixedStep*p.lapFactor*2,i>=8&&i<14?{right:true,brake:1}:{right:true,throttle:true},true);
   assert.equal(a.state.mode,'drift');
   assert.ok(a.state.gauge>.15);
   const angle=Math.round(Math.abs(a.state.slide)*180/Math.PI);
   assert.equal(angle,Math.round(DRIFT_PROFILES[car].angle*180/Math.PI));
   angles.add(angle);
   let n=0;
   while(a.state.mode!=='grip'&&n<180){p.step(p.fixedStep*p.lapFactor,{throttle:true},true);n++;}
   assert.equal(a.state.mode,'grip');
   recovery[car]=n;
   t.diagnostic(car+' '+angle+' deg, recovery '+(n/120).toFixed(2)+' s');
  }finally{p.dispose();}
 }
 assert.equal(angles.size,9);
 assert.ok(recovery['hatch-r']<recovery['coupe-c']&&recovery['coupe-c']<recovery['coupe-r']);
});

test('Speed Ring drift cup uses sand resistance and tracks the car until it rejoins',async()=>{
 const course=raceCourse('circuit'),track=course.create(),runtime=await loadCourseRuntime(course);
 const r=makeRacer(track,{car,s:100,lane:-14});
 const p=runtime.createPhysics(track,[r],{[car]:roadRig},{difficulty:'rookie',style:'boost'});
 try{
  const e=p.entries[0],a=createArcade(p);
  e.s.u=32;
  a.tap();
  for(let i=0;i<75;i++)p.step(p.fixedStep*p.lapFactor,{right:true},false);
  assert.equal(a.state.drifts,0);
  assert.equal(r.surface,'runoff');
  assert.ok(e.s.u<30);
  assert.ok(r.runoffProgress.distance>115);
  assert.equal(e.nearCourse.s,r.runoffProgress.s);
 }finally{p.dispose();}
});
