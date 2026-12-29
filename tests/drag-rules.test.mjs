import test from 'node:test';
import assert from 'node:assert/strict';
import {createRace,makePlan,easier,gradeOf,dialAt,speedOf,powerOf,seeded,RIVALS,GEARS,ZONE,LIGHTS,DIAL,LENGTH,NONE,EARLY,LATE,GOOD,PERFECT} from '../dist/drag/drag-rules.mjs';

const MODES=['hold','tap'],steady={react:.4,errors:[0,0,0,0,0]};
// Presses given as [kind, time] and handed over with the picture that follows them, as a phone does.
function drive({mode,plan=steady,power=1,fps=60,events=[],until=40,late=0,look}){
 const race=createRace({mode,plan,power}),todo=[...events];
 for(let frame=1;frame/fps<=until;frame++){
  const t=frame/fps;
  while(todo.length&&todo[0][1]<=t-late)race.input(...todo.shift());
  race.advance(t);look?.(race,t);
  if(race.me.done&&race.rival.done||race.over)break;
 }
 return race;
}
const GREEN={hold:.3+2*LIGHTS.beat,tap:LIGHTS.wait+2*LIGHTS.beat};
// A whole race pressed `errors` away from the middle of every zone.
function hands(mode,{react=.2,errors=[0,0,0,0,0],again=.15}={}){
 const events=mode==='hold'?[['press',.3]]:[];let t=GREEN[mode]+react;
 const act=()=>{if(mode==='hold')events.push(['release',t],['press',t+again]);else events.push(['press',t]);};
 act();GEARS.forEach((g,i)=>{t+=g+errors[i];act();});
 return events;
}
const child=(random,{react=.45,reactSpread=.1,spread=.18}={})=>{const bell=()=>Math.sqrt(-2*Math.log(1-random()))*Math.cos(2*Math.PI*random());return {react:Math.max(.15,react+reactSpread*bell()),errors:GEARS.map(()=>Math.max(-.45,spread*bell()))};};

test('the zones are about .16 s and .5 s wide and the four grades meet at their edges',()=>{
 assert.equal(ZONE.perfect*2,.16);assert.equal(ZONE.good*2,.5);
 for(const [error,grade] of [[0,PERFECT],[.08,PERFECT],[-.08,PERFECT],[.081,GOOD],[-.081,GOOD],[.25,GOOD],[-.25,GOOD],[.251,LATE],[-.251,EARLY]])assert.equal(gradeOf(error),grade,String(error));
});

for(const mode of MODES){
 test(mode+': a press earns the grade of its own moment in every gear',()=>{
  for(const [error,grade] of [[0,PERFECT],[.079,PERFECT],[-.079,PERFECT],[.082,GOOD],[-.082,GOOD],[.248,GOOD],[-.248,GOOD],[.255,LATE],[-.255,EARLY]]){
   const {me}=drive({mode,events:hands(mode,{errors:GEARS.map(()=>error)})});
   assert.deepEqual([...me.marks],GEARS.map(()=>grade),mode+' '+error);
   for(const e of me.errors)assert.ok(Math.abs(e-error)<1e-6,'error '+e);
  }
 });
 test(mode+': four or five changes, further and further apart, in 10 to 14 seconds',()=>{
  assert.ok(GEARS[0]>1&&GEARS[0]<1.5);for(let i=1;i<GEARS.length;i++)assert.ok(GEARS[i]>GEARS[i-1]);
  const best=drive({mode,events:hands(mode)}).me,poor=drive({mode,events:hands(mode,{react:.9,errors:[.4,-.4,.4,-.4,.4]})}).me;
  assert.ok(best.done-GREEN[mode]>10&&best.done-GREEN[mode]<11.5,'best '+(best.done-GREEN[mode]));
  assert.ok(poor.done-GREEN[mode]>11&&poor.done-GREEN[mode]<14,'poor '+(poor.done-GREEN[mode]));
 });
 test(mode+': 30, 60 and 120 pictures a second give the very same race, even when a press is heard late',()=>{
  const events=hands(mode,{react:.31,errors:[.07,-.12,.3,-.27,.02]}),plan=makePlan(RIVALS[1],seeded(5));
  const runs=[30,60,120].flatMap(fps=>[0,.03].map(late=>drive({mode,plan,fps,events,late})));
  for(const race of runs){
   assert.deepEqual([...race.me.marks],[...runs[0].me.marks]);
   assert.ok(Math.abs(race.me.done-runs[0].me.done)<1e-9);assert.ok(Math.abs(race.rival.done-runs[0].rival.done)<1e-9);
  }
  assert.deepEqual([...runs[0].me.marks],[PERFECT,GOOD,LATE,EARLY,PERFECT]);
 });
 test(mode+': a press while the needle is still low changes nothing',()=>{
  const at=GREEN[mode]+.2,low=at+GEARS[0]*(.55-DIAL.from)/(DIAL.mid-DIAL.from);
  const race=drive({mode,until:low+.1,events:mode==='hold'?[['press',.3],['release',at],['press',at+.1],['release',low],['press',low+.05]]:[['press',at],['press',low]]});
  assert.equal(race.me.gear,1);assert.equal(race.me.marks[0],NONE);
 });
 test(mode+': perfect changes push harder in a row, and a miss never stops the car',()=>{
  const push=errors=>{const list=[];let seen=0;drive({mode,events:hands(mode,{react:.7,errors}),look:({me})=>{if(me.shifts!==seen){seen=me.shifts;list.push(me.push1+me.push2);}}});return list;};
  const clean=push([0,0,0,0,0]);for(let i=1;i<clean.length;i++)assert.ok(clean[i]>clean[i-1],'push '+clean);
  let slowest=99,moving=false;
  drive({mode,events:hands(mode,{errors:[-.4,.4,-.4,.4,-.4]}),look:({me})=>{if(me.d>15)moving=true;if(moving&&!me.done)slowest=Math.min(slowest,speedOf(me));}});
  assert.ok(slowest>10,'slowest '+slowest);
 });
 test(mode+': a gear held too long stops gaining speed and changes by itself',()=>{
  const at=GREEN[mode]+.2;let stuck=null,after=null;
  const race=drive({mode,events:mode==='hold'?[['press',.3],['release',at],['press',at+.1]]:[['press',at]],look:({me})=>{if(me.gear===1&&me.stuck>.1){stuck??=me.v;after=me.v;}}});
  assert.ok(stuck>0&&after-stuck<.3,'speed at the end of the dial '+stuck+' '+after);
  assert.deepEqual([...race.me.marks],GEARS.map((_,i)=>race.me.shifts>i?LATE:NONE));assert.ok(race.me.shifts>=3);assert.ok(race.me.done>0);
 });
 // The odds asked for: about 80, 50 and 25 of a hundred for a child on the first day, most of them close.
 test(mode+': a beginner beats the three rivals about 80, 50 and 25 times in a hundred',()=>{
  const rows=RIVALS.map(rival=>{
   let wins=0,close=0;const n=1000;
   for(let i=0;i<n;i++){
    const random=seeded(i*7+1),plan=makePlan(rival,random),race=drive({mode,plan,fps:20,events:hands(mode,child(random))});
    if(race.rank()===1)wins++;if(Math.abs(race.me.done-race.rival.done)*60<13.5)close++;
   }
   return {wins:wins/n,close:close/n};
  });
  [.8,.5,.25].forEach((want,i)=>assert.ok(Math.abs(rows[i].wins-want)<.07,mode+' rival '+(i+1)+': '+rows[i].wins));
  for(const {close} of rows)assert.ok(close>.7,'close '+close);
 });
 test(mode+': all perfect beats even the best race of the third rival most of the time',()=>{
  let wins=0;for(let i=0;i<200;i++)if(drive({mode,fps:20,plan:makePlan(RIVALS[2],seeded(i+1)),events:hands(mode)}).rank()===1)wins++;
  assert.ok(wins>=190,'wins '+wins);
 });
}

test('hold: letting go before green costs nothing, the lights only start again',()=>{
 const race=drive({mode:'hold',until:2.4,events:[['press',.3],['release',1.4]]});
 assert.equal(race.lamp(2.4),0);assert.equal(race.me.launched,0);assert.equal(race.me.d,0);
 const at=3+2*LIGHTS.beat+.2,again=drive({mode:'hold',events:[['press',.3],['release',1.4],['press',3],['release',at],['press',at+.1]],until:at+.5});
 assert.equal(again.me.launch,PERFECT);assert.ok(Math.abs(again.state.green-(3+2*LIGHTS.beat))<1e-9);
});
test('hold: a hair before green counts, holding on spins the wheels and creeps',()=>{
 const race=drive({mode:'hold',until:GREEN.hold+.5,events:[['press',.3],['release',GREEN.hold-.06],['press',GREEN.hold+.1]]});
 assert.equal(race.me.launch,PERFECT);assert.ok(Math.abs(race.me.changed-GREEN.hold)<1e-9);
 const held=drive({mode:'hold',until:GREEN.hold+1.5,events:[['press',.3]]});
 assert.equal(held.me.launched,0);assert.ok(held.me.d>1&&held.me.d<6,'crept '+held.me.d);
});
test('hold: a gap of .35 s between letting go and pressing again loses nothing, a longer one does',()=>{
 const at=(again,t=GREEN.hold+4)=>drive({mode:'hold',until:t,events:hands('hold',{again}).slice(0,5)}).me.d;
 assert.ok(Math.abs(at(.05)-at(.34))<.01);assert.ok(at(.34)-at(.8)>.8,'lost '+(at(.34)-at(.8)));
});
test('hold: a finger the phone takes away is not judged',()=>{
 const t=GREEN.hold+.2,race=drive({mode:'hold',until:t+GEARS[0]+.1,events:[['press',.3],['release',t],['press',t+.1],['cancel',t+GEARS[0]]]});
 assert.equal(race.me.shifts,0);assert.equal(race.me.gas,0);
});
test('tap: a press before green starts the car a little late, once',()=>{
 const race=drive({mode:'tap',until:GREEN.tap+1,events:[['press',GREEN.tap-.8],['press',GREEN.tap-.5]]});
 assert.ok(Math.abs(race.me.changed-GREEN.tap-LIGHTS.hasty)<1e-9);assert.notEqual(race.me.launch,PERFECT);assert.equal(race.me.shifts,0);
});
test('with no press at all the tap race still ends, and the hold race waits at dark lights',()=>{
 const tap=drive({mode:'tap',until:60});assert.ok(tap.me.done>0);assert.equal(tap.rank(),2);assert.ok(tap.me.done-tap.state.green<25,'took '+(tap.me.done-tap.state.green));
 const hold=drive({mode:'hold',until:20});assert.equal(hold.lamp(20),0);assert.equal(hold.rival.d,0);
 const left=drive({mode:'hold',until:60,events:[['press',.3],['release',GREEN.hold+.2]]});assert.ok(left.over||left.me.done>0);assert.equal(left.rank(),2);
});
test('rivals keep to the same rules, and tuned parts help only a little',()=>{
 const mine=drive({mode:'tap',plan:{react:.3,errors:[.1,-.1,.2,-.2,.05]},events:hands('tap',{react:.3,errors:[.1,-.1,.2,-.2,.05]})});
 assert.ok(Math.abs(mine.me.done-mine.rival.done)<1e-6);assert.deepEqual([...mine.me.marks],[...mine.rival.marks]);
 assert.equal(powerOf(),1);
 const best=powerOf({force:1.35,maxSpeed:1.35});assert.ok(best>1&&best<1.02,'power '+best);
 for(let gear=1;gear<=GEARS.length;gear++)assert.ok(Math.abs(dialAt(gear,GEARS[gear-1])-DIAL.mid)<1e-9);
 assert.equal(LENGTH,400);
});
test('two losses in a row make the same rival a little slower, never more than .6 s',()=>{
 for(const rival of RIVALS){
  assert.equal(easier(rival,0),rival);assert.equal(easier(rival,1),rival);
  assert.ok(Math.abs(easier(rival,2).react-rival.react-.15)<1e-9);assert.ok(Math.abs(easier(rival,9).react-rival.react-.6)<1e-9);
 }
});
test('tap: drumming on the glass never catches the green light and loses to watching the dial',()=>{
 const drum=hz=>Array.from({length:Math.round(20*hz)},(_,i)=>['press',.13+i/hz]);let won=0,drummed=0;
 for(let s=1;s<=60;s++){
  const plan=makePlan(RIVALS[0],seeded(s)),wild=drive({mode:'tap',plan,events:drum(s%2?5:8)});
  assert.notEqual(wild.me.launch,PERFECT);assert.ok([...wild.me.marks].every(mark=>mark===EARLY));
  drummed+=wild.rank()===1;won+=drive({mode:'tap',plan,events:hands('tap',child(seeded(s*13)))}).rank()===1;
 }
 assert.ok(drummed<25&&won>drummed*1.5,'drumming '+drummed+', watching '+won);
});
