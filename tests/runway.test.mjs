import test from 'node:test';
import assert from 'node:assert/strict';
import {HARBOR,RUNWAY,STEP,PERFECT,createRace,dialAt,shiftFeel,speedOf,seeded,makePlan,RIVALS} from '../dist/drag/drag-rules.mjs';

function perfect(strip){
 const race=createRace({strip,plan:makePlan(RIVALS[0],seeded(42),strip)});
 let tap=race.state.green;
 race.tap(tap);
 for(const delay of strip.gears)race.tap(tap+=delay);
 return race;
}

for(const strip of [HARBOR,RUNWAY]){
 test(strip.length+' m: a clean shift never costs speed or cuts the throttle',()=>{
  const race=perfect(strip),c=race.me;
  let last=0,finishAt=0;
  for(let n=1;n<=30/STEP&&!c.done;n++){
   const t=n*STEP;
   race.advance(t);
   const speed=speedOf(c);
   assert.ok(speed>=last-1e-7,'speed fell at '+t);
   if(c.shifts){
    const feel=shiftFeel(c,t-c.changed);
    assert.ok(feel.pull>=.88&&feel.pull<=1);
    assert.ok(feel.rpm>4200&&feel.rpm<6500);
   }
   last=speed;finishAt=t;
  }
  assert.equal(c.gear,strip===RUNWAY?8:6);
  assert.deepEqual([...c.marks],strip.gears.map(()=>PERFECT));
  assert.ok(c.done>finishAt-STEP&&c.done<=finishAt);
  assert.ok(c.d>=strip.length&&c.d<strip.length+1);
  assert.ok(c.done-c.changed>2);
  assert.equal(race.rank(),1);
 });
 test(strip.length+' m: needle starts at previous reading and settles before the next window',()=>{
  for(let i=0;i<strip.gears.length;i++){
   const c={strip,gear:i+2,shifts:i+1,errors:strip.gears.map(()=>0),p:0};
   assert.equal(shiftFeel(c,0).dial,dialAt(i+1,strip.gears[i],strip.gears));
   c.p=.24;
   assert.equal(shiftFeel(c,.24).dial,dialAt(i+2,c.p,strip.gears));
   assert.equal(shiftFeel(c,.24).pull,1);
  }
 });
}
test('1 km uses seven shifts for both lanes, including late-delivered input',()=>{
 const plan={react:.32,errors:[.08,-.1,.15,.12,-.06,.04,.01]};
 const race=createRace({strip:RUNWAY,plan});
 let t=race.state.green+plan.react;
 race.advance(t+.04);race.tap(t);
 RUNWAY.gears.forEach((delay,i)=>{t+=delay+plan.errors[i];race.advance(t+.04);race.tap(t)});
 race.advance(24);
 assert.equal(race.me.shifts,7);
 assert.ok(race.me.done>race.state.green+19);
 assert.ok(Math.abs(race.me.done-race.rival.done)<1e-6);
 assert.deepEqual(race.me.marks,race.rival.marks);
});
