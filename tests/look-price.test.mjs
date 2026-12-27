import test from 'node:test';
import assert from 'node:assert/strict';
import {ACTIVE_CARS,TOURNAMENTS,VEHICLES} from '../dist/race-coupes/catalog.mjs';
import {normalizeSave,tuning} from '../dist/garage-core.mjs';
import {createMainGarage} from '../dist/new-garage-main-state.mjs';
import {HYPER_ORDER_KEY,SUPERCAR_KEY,packCoupeGarage,readCoupeGarage} from '../dist/race-coupes/save.mjs';
import {SAVE_KEY,createTransfer,parseTransfer,readSnapshot,writeLiveSave} from '../dist/save-transfer.mjs';
import {vehicleLineup,vehiclePicker,targetLine,recordsPage} from '../dist/studies/garage-mech/garage-mech.mjs';
import {lookOptions} from '../dist/race-coupes/garage-controls.mjs';
import {RacePhysics} from '../dist/course-race-physics.mjs';
import {RacePhysics as Hills} from '../dist/studies/circuit-elevation/physics.mjs';
import {CIRCUIT_LAYOUT} from '../dist/circuit-course.mjs';
import {RACE_COURSES,BOOST_COURSES} from '../dist/race-courses.mjs';
import {makeRacer,trackFrame,nearestTrack,angleDelta,clamp} from '../dist/race-core.mjs';
import {roadRig} from '../dist/race-coupes/rig.mjs';

const fresh=()=>readCoupeGarage(normalizeSave({version:1,coins:1520}));
const transfer=packed=>readCoupeGarage(parseTransfer(createTransfer(packed)).save);
function previous(){
  const packed=packCoupeGarage(fresh()),ext=packed.cups.garageCoupes;
  delete ext.lookVersion;
  for(const id of ACTIVE_CARS){
    const striped=['coupe-c','coupe-d'].includes(id);
    ext.livery[id]={wing:id==='coupe-p'?'none':'stock',pattern:striped?'twins':'solid',
      accent:['coupe-c','hatch-w'].includes(id)?'#172937':'#edf1f4',number:striped?7:null,sticker:'none'};
    if(VEHICLES[id].price)ext.unlocked.push('car:'+id);
  }
  return packed;
}

test('convert only the untouched old liveries and leave the six paid cars and balance alone',()=>{
  const old=previous(),ext=old.cups.garageCoupes;
  old.owned.push('engine-gt');
  ext.garage['coupe-c'].engine='engine-gt';
  const next=transfer(old);
  assert.deepEqual(next.livery,fresh().livery);
  assert.equal(next.garage['coupe-c'].engine,'engine-gt');
  assert.equal(next.coins,old.coins);
  assert.deepEqual(next.unlocked,ext.unlocked.filter(key=>key!==HYPER_ORDER_KEY && key!==SUPERCAR_KEY));
  assert.deepEqual(transfer(packCoupeGarage(next)),next);
});

test('a single change to any exterior field protects the rest of that car, including 07 and the original wing',()=>{
  for(const change of [{paint:'paint-blue'},{wheels:'wheels-gold'},{accent:'#479fe8'},{number:0},
    {pattern:'solid'},{sticker:'star'},{wing:'none'}]){
    const old=previous(),ext=old.cups.garageCoupes,id='coupe-c';
    if(change.paint||change.wheels){
      old.owned.push(...Object.values(change));
      Object.assign(ext.garage[id],change);
    }else Object.assign(ext.livery[id],change);
    ext.livery['hatch-b'].number=14;
    const next=transfer(old);
    assert.deepEqual(next.livery[id],ext.livery[id]);
    assert.deepEqual(next.garage[id],ext.garage[id]);
    assert.deepEqual(next.livery['hatch-b'],ext.livery['hatch-b']);
    assert.deepEqual(next.livery['coupe-d'],fresh().livery['coupe-d']);
  }
});

test('a colour choice predating the livery slot keeps the rest of its original outfit',()=>{
  const old=previous(),ext=old.cups.garageCoupes;
  old.owned.push('paint-blue');
  ext.garage['coupe-c'].paint='paint-blue';
  delete ext.livery['coupe-c'];
  assert.deepEqual(transfer(old).livery['coupe-c'],previous().cups.garageCoupes.livery['coupe-c']);
});

test('free parts can recreate the previous look without triggering another migration',()=>{
  const old=previous();
  let save=transfer(old);
  const app=createMainGarage({getSave:()=>save,commit:next=>{save=next;}});
  for(const car of ACTIVE_CARS){
    app.selectCar(car);
    const original=old.cups.garageCoupes.livery[car];
    for(const group of ['pattern','wing'])assert.ok(lookOptions(save,group).find(o=>o.id===original[group])?.owned);
    app.customize(original);
    save=transfer(packCoupeGarage(save));
    assert.deepEqual(save.livery[car],original);
    assert.equal(save.coins,old.coins);
  }
});

test('a local previous-build rewrite preserves deliberate old outfits and blank numbers',()=>{
  const data=new Map(),store={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
  const packed=packCoupeGarage(fresh()),ext=packed.cups.garageCoupes;
  ext.livery['coupe-d']=previous().cups.garageCoupes.livery['coupe-d'];
  writeLiveSave(store,null,packed);
  const rewritten=structuredClone(packed);
  delete rewritten.cups.garageCoupes.lookVersion;
  rewritten.cups.garageCoupes.livery['coupe-c'].number=7;
  store.setItem(SAVE_KEY,JSON.stringify(rewritten));
  assert.deepEqual(readSnapshot(store).save,packed);
});

test('car rows use tournament order and each detail shows the group and four bounded bars',()=>{
  const save=fresh(),cards=vehicleLineup(save);
  assert.deepEqual([...cards.matchAll(/data-action="car" data-value="([^"]+)"/g)].map(m=>m[1]),TOURNAMENTS.flatMap(t=>t.cars));
  for(const id of ACTIVE_CARS){
    const detail=vehiclePicker(save,'',id);
    assert.match(detail,new RegExp(TOURNAMENTS.find(group=>group.cars.includes(id)).name+'에서 달려요'));
    const rank=TOURNAMENTS.find(t=>t.cars.includes(id)).cars.indexOf(id)+1;
    assert.ok(detail.includes('aria-label="3단계 중 '+rank+'">'+'●'.repeat(rank)+'○'.repeat(3-rank)+'</b>'));
    const widths=[...detail.matchAll(/<i style="width:([\d.]+)%"/g)].map(m=>Number(m[1]));
    assert.equal(widths.length,4);
    assert.ok(widths.every(w=>w>=18&&w<=94));
  }
});

// Fixed virtual driver. Use the same speed planner, reaction time and steering
// limits on all cars. Plan backwards from each bend to leave braking distance.
function lap(course,car,cautious=false) {
  const track=course.create(),racer=makeRacer(track,{car}),hills=course.key==='circuit';
  const Physics=hills?Hills:RacePhysics;
  const physics=new Physics(track,[racer],{[car]:roadRig},{
    playerTuning:tuning(fresh(),car),style:course.key==='park'?'boost':'normal',barriers:false,
    ...(hills?CIRCUIT_LAYOUT:{}),
  });
  const {s,config:c}=physics.entries[0],dt=1/60,count=Math.round(track.length/4);
  const lateral=cautious?.42*1.4:.66*Math.min(c.frontMu,c.rearMu);
  const braking=cautious?.30*21000:.43*c.brake;
  const limits=Array.from({length:count},(_,i)=>{
    const a=trackFrame(track,i*4-5),b=trackFrame(track,i*4+5);
    const bend=Math.max(.0004,Math.abs(angleDelta(Math.atan2(b.tx,b.tz),Math.atan2(a.tx,a.tz)))/10);
    let speed=10;
    for(let j=0;j<30;j++){
      const grip=lateral*(9.81+(c.downforce??0)*speed*speed/c.mass);
      speed=Math.min(95,Math.sqrt(grip/bend));
    }
    return speed;
  });
  for(let pass=0;pass<2;pass++)for(let i=count-1;i>=0;i--){
    limits[i]=Math.min(limits[i],Math.sqrt(limits[(i+1)%count]**2+8*braking/c.mass));
  }
  let time=0,thumb=0;
  while(racer.distance<track.length && time<150){
    const n=nearestTrack(track,s.x,s.z),v=Math.abs(s.u),look=8+v*.45,target=trackFrame(track,n.s+look);
    const angle=angleDelta(Math.atan2(target.x-s.x,target.z-s.z),s.heading);
    const steer=Math.atan(2*(c.a+c.b)*Math.sin(angle)/look)/c.maxSteer;
    thumb+=clamp(steer-thumb,-5*dt,5*dt);
    const limit=limits[Math.floor((n.s+v*.22)/4)%count];
    time+=physics.step(dt,{steer:clamp(thumb,-1,1),wheelCommand:true,
      throttle:clamp((limit-v)*.8,0,1),brake:v>limit+.4?clamp((v-limit)*.5,0,1):0},true).raceSeconds;
  }
  physics.dispose?.();
  assert.ok(racer.distance>=track.length,car+' '+course.key);
  return time;
}
test('stock six-course mean beats the starter by 1% and 2% in each tournament',()=>{
  const courses=[...RACE_COURSES,BOOST_COURSES.at(-1)];
  for(const {cars} of TOURNAMENTS){
    const means=cars.map(id=>courses.reduce((sum,c)=>sum+lap(c,id),0)/courses.length);
    for(const index of [1,2]){
      const percent=100*(1-means[index]/means[0]);
      assert.ok(Math.abs(percent-index)<=.2,cars[index]+' '+percent+'%');
    }
  }
});

test('fixed corner speeds and braking targets still reward the middle and top cars',()=>{
  const courses=[...RACE_COURSES,BOOST_COURSES.at(-1)];
  for(const {cars} of TOURNAMENTS){
    const means=cars.map(id=>courses.reduce((sum,c)=>sum+lap(c,id,true),0)/courses.length);
    for(const index of [1,2]){
      const percent=100*(1-means[index]/means[0]);
      assert.ok(percent>=.4*index && means[index]<means[index-1],cars[index]+' '+percent+'%');
    }
  }
});

test('a time faster than the next medal is shown as an earlier record without issuing a medal',()=>{
  const save=fresh(),id='city-geometry-1';
  save.car='coupe-d';
  save.courseBest[id]={'coupe-d':59.2};
  assert.match(targetLine(save,id),/이전 기록 0:59.20 · 다시 달려/);
  assert.match(recordsPage(save),/이전 0:59.20/);
  assert.deepEqual(save.tourMedals.hyper,{});
  save.tourMedals.hyper[id]=2;
  assert.match(targetLine(save,id),/금메달까지/);
  assert.doesNotMatch(recordsPage(save),/이전/);
});
