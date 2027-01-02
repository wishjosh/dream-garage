import test from 'node:test';
import assert from 'node:assert/strict';
import {createRace,makePlan,easier,gradeOf,dialAt,speedOf,powerOf,seeded,RIVALS,GEARS,ZONE,LIGHTS,DIAL,LENGTH,FINISH_VIEW,NONE,EARLY,LATE,GOOD,PERFECT} from '../dist/drag/drag-rules.mjs';

const steady={react:.4,errors:[0,0,0,0,0]};
// Taps are handed over with the picture that follows them, as a phone does.
function drive({plan=steady,power=1,fps=60,taps=[],until=40,late=0,look}){
 const race=createRace({plan,power}),todo=[...taps];
 for(let frame=1;frame/fps<=until;frame++){
  const t=frame/fps;
  while(todo.length&&todo[0]<=t-late)race.tap(todo.shift());
  race.advance(t);look?.(race,t);
  if(race.me.done&&race.rival.done||race.over)break;
 }
 return race;
}
const GREEN=LIGHTS.wait+2*LIGHTS.beat;
// A whole race tapped `errors` away from the middle of every zone.
function hands({react=.2,errors=[0,0,0,0,0]}={}){
 let t=GREEN+react;const taps=[t];
 GEARS.forEach((g,i)=>{t+=g+errors[i];taps.push(t);});
 return taps;
}
const child=(random,{react=.45,reactSpread=.1,spread=.18}={})=>{const bell=()=>Math.sqrt(-2*Math.log(1-random()))*Math.cos(2*Math.PI*random());return {react:Math.max(.15,react+reactSpread*bell()),errors:GEARS.map(()=>Math.max(-.45,spread*bell()))};};

test('the zones are about .16 s and .5 s wide and the four grades meet at their edges',()=>{
 assert.equal(ZONE.perfect*2,.16);assert.equal(ZONE.good*2,.5);
 for(const [error,grade] of [[0,PERFECT],[.08,PERFECT],[-.08,PERFECT],[.081,GOOD],[-.081,GOOD],[.25,GOOD],[-.25,GOOD],[.251,LATE],[-.251,EARLY]])assert.equal(gradeOf(error),grade,String(error));
});
test('a tap earns the grade of its own moment in every gear',()=>{
 for(const [error,grade] of [[0,PERFECT],[.079,PERFECT],[-.079,PERFECT],[.082,GOOD],[-.082,GOOD],[.248,GOOD],[-.248,GOOD],[.255,LATE],[-.255,EARLY]]){
  const {me}=drive({taps:hands({errors:GEARS.map(()=>error)})});
  assert.deepEqual([...me.marks],GEARS.map(()=>grade),String(error));
  for(const e of me.errors)assert.ok(Math.abs(e-error)<1e-6,'error '+e);
 }
});
test('five changes, further and further apart, in 11 to 14 seconds',()=>{
 assert.ok(GEARS[0]>1&&GEARS[0]<1.5);for(let i=1;i<GEARS.length;i++)assert.ok(GEARS[i]>GEARS[i-1]);
 const best=drive({taps:hands()}).me,poor=drive({taps:hands({react:.9,errors:[.4,-.4,.4,-.4,.4]})}).me;
 assert.ok(best.done-GREEN>11&&best.done-GREEN<12.5,'best '+(best.done-GREEN));
 assert.ok(poor.done-GREEN>12&&poor.done-GREEN<14,'poor '+(poor.done-GREEN));
});
// The road is long enough for every change: the sixth gear comes before the view leaves the dial, and good hands enjoy it.
test('every change fits on the road, even for hands that are late in every gear',()=>{
 for(const [react,error,want] of [[.2,0,2.5],[.45,.12,2],[.6,.25,1.5],[.9,.45,.4]]){
  let sixth=0,view=0;
  const {me}=drive({taps:hands({react,errors:GEARS.map(()=>error)}),look:({me},t)=>{if(!sixth&&me.gear===6)sixth=t;if(!view&&me.d>=LENGTH-FINISH_VIEW)view=t;}});
  assert.equal(me.shifts,GEARS.length);assert.ok(sixth&&view-sixth>=want,'late by '+error+': '+(view-sixth).toFixed(2)+' s of the sixth gear');
 }
});
test('30, 60 and 120 pictures a second give the very same race, even when a tap is heard late',()=>{
 const taps=hands({react:.31,errors:[.07,-.12,.3,-.27,.02]}),plan=makePlan(RIVALS[2],seeded(5));
 const runs=[30,60,120].flatMap(fps=>[0,.03].map(late=>drive({plan,fps,taps,late})));
 for(const race of runs){
  assert.deepEqual([...race.me.marks],[...runs[0].me.marks]);
  assert.ok(Math.abs(race.me.done-runs[0].me.done)<1e-9);assert.ok(Math.abs(race.rival.done-runs[0].rival.done)<1e-9);
 }
 assert.deepEqual([...runs[0].me.marks],[PERFECT,GOOD,LATE,EARLY,PERFECT]);
});
test('a tap while the needle is still low changes nothing',()=>{
 const at=GREEN+.2,low=at+GEARS[0]*(.55-DIAL.from)/(DIAL.mid-DIAL.from),race=drive({until:low+.1,taps:[at,low]});
 assert.equal(race.me.gear,1);assert.equal(race.me.marks[0],NONE);
});
test('perfect changes push harder in a row, and a miss never stops the car',()=>{
 const push=errors=>{const list=[];let seen=0;drive({taps:hands({react:.7,errors}),look:({me})=>{if(me.shifts!==seen){seen=me.shifts;list.push(me.push1+me.push2);}}});return list;};
 const clean=push([0,0,0,0,0]);for(let i=1;i<clean.length;i++)assert.ok(clean[i]>clean[i-1],'push '+clean);
 let slowest=99,moving=false;
 drive({taps:hands({errors:[-.4,.4,-.4,.4,-.4]}),look:({me})=>{if(me.d>15)moving=true;if(moving&&!me.done)slowest=Math.min(slowest,speedOf(me));}});
 assert.ok(slowest>10,'slowest '+slowest);
});
test('a gear held too long stops gaining speed and changes by itself',()=>{
 let stuck=null,after=null;
 const race=drive({taps:[GREEN+.2],look:({me})=>{if(me.gear===1&&me.stuck>.1){stuck??=me.v;after=me.v;}}});
 assert.ok(stuck>0&&after-stuck<.3,'speed at the end of the dial '+stuck+' '+after);
 assert.deepEqual([...race.me.marks],GEARS.map((_,i)=>race.me.shifts>i?LATE:NONE));assert.ok(race.me.shifts>=3);assert.ok(race.me.done>0);
});
test('the needle of the last gear climbs all the way and never reaches the end of the dial',()=>{
 let last=dialAt(6,0);assert.ok(Math.abs(last-DIAL.from)<1e-9);
 for(let p=.1;p<6;p+=.1){const at=dialAt(6,p);assert.ok(at>last&&at<DIAL.mid);last=at;}
});
// The odds asked for: about 80, 50 and 25 of a hundred for a child on the first day, most of them close.
test('a beginner beats the three middle rivals about 80, 50 and 25 times in a hundred',()=>{
 const rows=RIVALS.slice(1,4).map(rival=>{
  let wins=0,close=0;const n=1000;
  for(let i=0;i<n;i++){
   const random=seeded(i*7+1),plan=makePlan(rival,random),race=drive({plan,fps:20,taps:hands(child(random))});
   if(race.rank()===1)wins++;if(Math.abs(race.me.done-race.rival.done)*60<13.5)close++;
  }
  return {wins:wins/n,close:close/n};
 });
 [.8,.5,.25].forEach((want,i)=>assert.ok(Math.abs(rows[i].wins-want)<.07,'rival '+(i+1)+': '+rows[i].wins));
 for(const {close} of rows)assert.ok(close>.7,'close '+close);
});
test('all perfect beats even the best race of the pro rival most of the time',()=>{
 let wins=0;for(let i=0;i<200;i++)if(drive({fps:20,plan:makePlan(RIVALS[3],seeded(i+1)),taps:hands()}).rank()===1)wins++;
 assert.ok(wins>=190,'wins '+wins);
});
test('a tap before green starts the car a little late, once; a hair before green counts as green',()=>{
 const race=drive({until:GREEN+1,taps:[GREEN-.8,GREEN-.5]});
 assert.ok(Math.abs(race.me.changed-GREEN-LIGHTS.hasty)<1e-9);assert.notEqual(race.me.launch,PERFECT);assert.equal(race.me.shifts,0);
 const hair=drive({until:GREEN+.5,taps:[GREEN-.06]});
 assert.equal(hair.me.launch,PERFECT);assert.ok(Math.abs(hair.me.changed-GREEN)<1e-9);
});
test('waiting at the green light spins the wheels and creeps, and with no tap at all the race still ends',()=>{
 const wait=drive({until:GREEN+1.5});assert.equal(wait.me.launched,0);assert.ok(wait.me.d>1&&wait.me.d<6,'crept '+wait.me.d);
 const race=drive({until:60});assert.ok(race.me.done>0);assert.equal(race.rank(),2);assert.ok(race.me.done-GREEN<25,'took '+(race.me.done-GREEN));
});
test('rivals keep to the same rules, and tuned parts help only a little',()=>{
 const mine=drive({plan:{react:.3,errors:[.1,-.1,.2,-.2,.05]},taps:hands({react:.3,errors:[.1,-.1,.2,-.2,.05]})});
 assert.ok(Math.abs(mine.me.done-mine.rival.done)<1e-6);assert.deepEqual([...mine.me.marks],[...mine.rival.marks]);
 assert.equal(powerOf(),1);
 const best=powerOf({force:1.35,maxSpeed:1.35});assert.ok(best>1&&best<1.02,'power '+best);
 for(let gear=1;gear<=GEARS.length;gear++)assert.ok(Math.abs(dialAt(gear,GEARS[gear-1])-DIAL.mid)<1e-9);
});
test('two losses in a row make the same rival a little slower, never more than .6 s',()=>{
 for(const rival of RIVALS){
  assert.equal(easier(rival,0),rival);assert.equal(easier(rival,1),rival);
  assert.ok(Math.abs(easier(rival,2).react-rival.react-.15)<1e-9);assert.ok(Math.abs(easier(rival,9).react-rival.react-.6)<1e-9);
 }
});
test('drumming on the glass never catches the green light and loses to watching the dial',()=>{
 const drum=hz=>Array.from({length:Math.round(20*hz)},(_,i)=>.13+i/hz);let won=0,drummed=0;
 for(let s=1;s<=60;s++){
  const plan=makePlan(RIVALS[1],seeded(s)),wild=drive({plan,taps:drum(s%2?5:8)});
  assert.notEqual(wild.me.launch,PERFECT);assert.ok([...wild.me.marks].every(mark=>mark===EARLY));
  drummed+=wild.rank()===1;won+=drive({plan,taps:hands(child(seeded(s*13)))}).rank()===1;
 }
 assert.ok(drummed<25&&won>drummed*1.5,'drumming '+drummed+', watching '+won);
});
