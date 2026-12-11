import test from 'node:test';
import assert from 'node:assert/strict';
import {singleRaceCars,readRaceSetting,rememberRaceSetting,raceGridPace,nearbyTraffic,createChaseDistance} from '../dist/race-lab.mjs';
import {LEVELS} from '../dist/opponent-difficulty.mjs';
import {opponentCars} from '../dist/main-vehicles.mjs';
import {CARS,normalizeSave} from '../dist/garage-core.mjs';
import {cupStandings,cupToken,cupGridSize,nextCupRound,settleCupRace,CUP_POINTS} from '../dist/race-cups.mjs';
import {PRIZES} from '../dist/race-core.mjs';

test('grid endpoints and the production trio survive every supported field size',()=>{
 for(const {gridPace} of Object.values(LEVELS)){
  assert.deepEqual(raceGridPace(gridPace,4),gridPace);
  for(const n of [6,8]){
   const pace=raceGridPace(gridPace,n);
   assert.equal(pace.length,n-1);assert.equal(pace[0],gridPace[0]);assert.equal(pace.at(-1),gridPace.at(-1));
   for(let i=2;i<pace.length;i++)assert.ok(Math.abs(pace[i]-2*pace[i-1]+pace[i-2])<1e-12);
  }
 }
 for(const car of CARS)for(const n of [4,6,8]){
  const field=opponentCars(car,n),trio=opponentCars(car);
  assert.equal(field.length,n-1);
  field.forEach((c,i)=>assert.equal(c,trio[i%3]));
 }
});

test('v1 cup rounds retain the starting roster through a save and reject size changes',()=>{
 assert.deepEqual(PRIZES,[1000,650,400,150,100,50,0,0]);
 assert.deepEqual(CUP_POINTS,[10,6,4,2,1,0,0,0]);
 for(const n of [4,6,8]){
  const token=cupToken('f0'.repeat(16),n);
  assert.equal(cupGridSize(token),n);
  assert.deepEqual(cupStandings([],token),Array.from({length:n},(_,i)=>({id:i?'bot'+(i-1):'player',points:0})));
  let save=normalizeSave({});
  save.cups.runs.rookie={token,rounds:[]};
  const ids=Array.from({length:n},(_,i)=>i?'bot'+(i-1):'player');
  for(let i=0;i<3;i++){
   save=normalizeSave(JSON.parse(JSON.stringify(save)));
   const round={id:'rookie',...nextCupRound(save.cups,'rookie')};
   assert.equal(round.index,i);
   assert.equal(settleCupRace(save,round,round.course,ids.slice(1)),null);
   const result=settleCupRace(save,round,round.course,ids);
   assert.deepEqual(result.standings.map(x=>x.points),CUP_POINTS.slice(0,n).map(x=>x*(i+1)));
   assert.equal(result.complete,i===2);
  }
 }
});

test('preferences are independent of the save and URL overrides are read only',t=>{
 const map=new Map();
 const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 t.after(()=>{if(previous)Object.defineProperty(globalThis,'localStorage',previous);else delete globalThis.localStorage;});
 const storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
 Object.defineProperty(globalThis,'localStorage',{value:storage,configurable:true});
 const read=(name,query='')=>readRaceSetting(name,new URLSearchParams(query));
 assert.equal(read('chase'),'current');
 map.set('dream-garage:race-lab:cars:v1','8');rememberRaceSetting('chase','near');
 for(const q of ['', 'cars=4','cars=8','qa=1&cars=99'])assert.equal(singleRaceCars(new URLSearchParams(q)),6);
 for(const n of [4,6,8])assert.equal(singleRaceCars(new URLSearchParams('qa=1&cars='+n)),n);
 assert.equal(read('chase','chase=adaptive'),'adaptive');assert.equal(read('chase'),'near');
 assert.equal(read('chase','chase=invalid'),'current');
 assert.ok(!map.has('hojin-city-gp:save:v1'));
 storage.getItem=()=>{throw Error('denied');};
 assert.equal(read('chase'),'current');
});

test('chase follows nearby cars across the finish line and holds before easing back',()=>{
 const self={s:990},field=[self,{s:11},{s:977}];
 assert.equal(nearbyTraffic(self,field,1000),0);
 field[1].s=10;assert.equal(nearbyTraffic(self,field,1000),.5);
 field[2].s=978;assert.equal(nearbyTraffic(self,field,1000),1);
 const chase=createChaseDistance();chase.reset(1);
 assert.equal(chase.update(0,.99,false),1);
 const after=chase.update(0,.02,false);assert.ok(after<1&&after>.95);
 chase.reset(0);
 const reduced=createChaseDistance();
 const step=chase.update(1,.1,false);
 assert.ok(reduced.update(1,.1,true)<step&&step<.2);
 for(let i=0;i<14;i++)chase.update(1,.1,false);
 assert.ok(chase.update(1,0,false)>.95);
});
