import test from 'node:test';
import assert from 'node:assert/strict';
import {createRace,duelResult,RIVALS,HARBOR,RUNWAY,makePlan,seeded} from '../dist/drag/drag-rules.mjs';
import {DRAG_LEVELS,STRAIGHT_PRIZES} from '../dist/drag/straight-prizes.mjs';
import {dragOptions,setDragOptions} from '../dist/drag/drag-options.mjs';

const play=(strip,a,b,reverse=false,otherPower=1)=>{
 const race=createRace({strip,plan:null,otherPower});
 const first=race.state.green+.25;
 let t=first;
 for(const g of [0,...strip.gears]){
  t+=g;
  race.advance(t+.06);
  for(const lane of reverse?[2,1]:[1,2])race.tap(t+(lane===1?a:b),lane);
 }
 race.advance(31);
 return race;
};
for(const strip of [HARBOR,RUNWAY]){
 test(strip.length+' m simultaneous taps, delayed delivery, either input order, dead heat',()=>{
  for(const reverse of [false,true]){
   const race=play(strip,0,0,reverse);
   assert.equal(race.me.done,race.rival.done);
   assert.equal(race.me.shifts,strip.gears.length);
   assert.deepEqual([...race.me.marks],[...race.rival.marks]);
   const result=duelResult(race,[1,1],2);
   assert.equal(result.winner,0);assert.deepEqual(result.points,[1,1]);assert.equal(result.complete,false);
  }
 });
 test(strip.length+' m each side can win, and vehicle power only counts when supplied',()=>{
  const first=duelResult(play(strip,.14,0),[0,0],2);
  assert.deepEqual(first.points,[0,1]);assert.equal(first.complete,false);
  const second=duelResult(play(strip,0,.14,true),first.points,2);
  assert.deepEqual(second.points,[1,1]);assert.equal(second.complete,false);
  const last=duelResult(play(strip,0,0,true,1.012),second.points,2);
  assert.deepEqual(last.points,[1,2]);assert.equal(last.complete,true);
  assert.equal(duelResult(play(strip,0,.14),[0,0],1).complete,true);
 });
 test(strip.length+' m a held finger or an early tap cannot launch or shift the other lane',()=>{
  const race=createRace({plan:null,strip}),t=race.state.green;
  race.tap(t-.45,1);race.tap(t+.02,2);race.advance(t+.1);
  assert.equal(race.me.launched,0);assert.equal(race.rival.launched,1);
  race.tap(t+.02+strip.gears[0],2);race.advance(t+1.8);
  assert.equal(race.me.shifts,0);assert.equal(race.rival.shifts,1);
  race.advance(45);assert.ok(race.me.done&&race.rival.done);
 });
 test(strip.length+' m five levels get faster across a fixed sample',()=>{
  const means=RIVALS.map(rival=>{
   let sum=0;
   for(let i=1;i<=80;i++){
    const r=createRace({strip,plan:makePlan(rival,seeded(i),strip)});
    r.advance(24);assert.ok(r.rival.done);sum+=r.rival.done-r.state.green;
   }
   return sum/80;
  });
  console.log(strip.length,means);
  assert.equal(means.length,5);
  for(let i=1;i<5;i++)assert.ok(means[i]<means[i-1]);
 });
}
test('prize identities survive display order and duel URLs only accept owned models',()=>{
 assert.deepEqual(DRAG_LEVELS.map(row=>STRAIGHT_PRIZES[row.key]),[100,200,300,500,800]);
 const save={car:'coupe-c'},params=new URLSearchParams('rival=32&players=2&wins=2&car0=coupe-d&color1=invalid&power=car');
 const o=dragOptions(save,params);
 assert.equal(o.level,0);assert.equal(o.cars[0],save.car);assert.equal(o.paint[1],'paint-mint');
 setDragOptions(params,o);assert.deepEqual(dragOptions(save,params),o);
});
