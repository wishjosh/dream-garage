import {RacePhysics,FIXED_DT} from '../dist/course-race-physics.mjs';
import {makeRacer} from '../dist/race-core.mjs';
import {raceCourse} from '../dist/race-courses.mjs';
import {roadRig} from '../dist/race-coupes/rig.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {ACTIVE_CARS,TOURNAMENTS,VEHICLES,tournamentOf} from '../dist/race-coupes/catalog.mjs';
import {raceGrid,raceEntry} from '../dist/race-coupes/teams.mjs';
import {normalizeSave} from '../dist/garage-core.mjs';
import {packCoupeGarage,readCoupeGarage} from '../dist/race-coupes/save.mjs';
import {createMainGarage} from '../dist/new-garage-main-state.mjs';
import {CUPS,cupById,canEnterCup,nextCupRound,settleCupRace} from '../dist/race-cups.mjs';
import {MEDAL_TARGETS,medalTargets,medalsFor,medalLevel,settleMedal} from '../dist/course-medals.mjs';
import {SAVE_KEY,BACKUP_KEY,writeLiveSave,readSnapshot,prepareImport,applyImport,prepareRestore,applyRestore,prepareReset,createTransfer,parseTransfer} from '../dist/save-transfer.mjs';

const track='city-geometry-1',order=['player','bot0','bot1','bot2'];
const fresh=()=>readCoupeGarage(normalizeSave({version:1,coins:5000}));
const roundtrip=save=>readCoupeGarage(parseTransfer(createTransfer(packCoupeGarage(save))).save);
function store(){
  const data=new Map();
  return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};
}
function previous(){
  const save=fresh();
  save.cups={won:['rookie'],runs:{club:{token:'old',rounds:[order]}}};
  save.owned.push('paint-rookie-cup');
  save.medals[track]=2;
  save.courseBest[track]={'hatch-r':64,'coupe-c':69,'coupe-p':62};
  save.car='hatch-r';
  save.unlocked=['car:hatch-r','car:coupe-p'];
  const packed=packCoupeGarage(save);
  packed.cups.garageCoupes.unlocked=save.unlocked;
  delete packed.cups.garageCoupes.lastCars;
  delete packed.cups.garageCoupes.tourMedals;
  return packed;
}
function reopen(storage){
  const {save,raw}=readSnapshot(storage);
  writeLiveSave(storage,raw,save);
  return readCoupeGarage(save);
}
test('every model belongs to exactly one tournament with one free starter, cards in price order',()=>{
  assert.deepEqual(TOURNAMENTS.map(g=>g.cars),[
    ['hatch-r','hatch-b','hatch-w'],['coupe-c','coupe-r','coupe-g'],['coupe-p','coupe-s','coupe-d']]);
  assert.deepEqual(TOURNAMENTS.flatMap(g=>g.cars).sort(),[...ACTIVE_CARS].sort());
  assert.deepEqual(TOURNAMENTS.map(g=>g.cars.map(k=>VEHICLES[k].price)),[[0,1000,2000],[0,1800,3200],[0,3000,4800]]);
  for(const group of TOURNAMENTS)for(const car of group.cars){
    assert.equal(tournamentOf(car),group);
    for(const n of [4,6,8]){
      const grid=raceGrid(car,n,15);
      assert.deepEqual(new Set(grid),new Set(group.cars));
      const teams=grid.map((model,i)=>raceEntry(model,i,{number:'18',base:VEHICLES[car].paint}).team);
      for(const key of ['base','number'])assert.equal(new Set(teams.map(t=>t[key])).size,n);
    }
  }
});

test('a purchase and later selections remember one owned car per tournament',()=>{
  let save=fresh();
  const app=createMainGarage({getSave:()=>save,commit:next=>{save=next;}});
  assert.ok(app.buyCar('hatch-b').ok);
  assert.ok(app.buyCar('coupe-r').ok);
  app.selectCar('coupe-p');app.selectCar('coupe-s');
  assert.deepEqual(roundtrip(save).lastCars,{gt:'coupe-r',hyper:'coupe-p',hatch:'hatch-b'});
  save.lastCars={hatch:'coupe-r',gt:'coupe-g'};
  assert.deepEqual(roundtrip(save).lastCars,{gt:'coupe-c',hyper:'coupe-p',hatch:'hatch-r'});
});

test('migrating, reloading, importing original or updated transfer and resetting never stack refunds',()=>{
  const storage=store(),old=previous();
  const file=JSON.parse(createTransfer(old));file.save=old;
  storage.setItem(SAVE_KEY,JSON.stringify(old));
  const save=reopen(storage);
  assert.equal(save.coins,10600);
  assert.equal(save.car,'hatch-r');
  assert.deepEqual(save.unlocked,['car:coupe-d']);
  assert.deepEqual(save.courseBest,old.cups.garageCoupes.courseBest);
  assert.equal(save.medals[track],2);
  assert.deepEqual(medalsFor(save),{});
  assert.equal(nextCupRound(save.cups,'club').index,1);
  assert.deepEqual(save.cups.won,['rookie']);
  for(const text of [JSON.stringify(file),createTransfer(packCoupeGarage(save))]){
    applyImport(storage,prepareImport(storage,text));
    assert.deepEqual(reopen(storage),save);
  }
  applyImport(storage,prepareReset(storage));
  assert.equal(reopen(storage).coins,0);
  applyRestore(storage,prepareRestore(storage));
  assert.deepEqual(reopen(storage),save);
  assert.equal(roundtrip(fresh()).coins,5000);
});

test('a matched old purchase receipt restores a lost paid hatch, then expires after refund',()=>{
  const storage=store(),old=previous();
  writeLiveSave(storage,null,old);
  const ext=old.cups.garageCoupes;
  ext.garage={'coupe-c':ext.garage['coupe-c'],'coupe-d':ext.garage['coupe-d']};
  ext.car='coupe-c';ext.unlocked=[];ext.courseBest[track]={};
  storage.setItem(SAVE_KEY,JSON.stringify(old));
  const save=reopen(storage);
  assert.equal(save.car,'hatch-r');assert.equal(save.coins,10600);
  assert.equal(save.courseBest[track]['hatch-r'],64);
  assert.deepEqual(reopen(storage),save);
  old.coins=5800;storage.setItem(SAVE_KEY,JSON.stringify(old));
  assert.equal(reopen(storage).coins,5800);
});

test('a public startup rewrite can lose new fields without losing local awards or paying twice',()=>{
  const storage=store(),save=readCoupeGarage(previous());
  save.lastCars.hyper='coupe-p';
  save.tourMedals.hatch[track]=3;
  save.cups.won.push('hyper');save.cups.runs.hatch={token:'h',rounds:[order]};
  const packed=packCoupeGarage(save);
  writeLiveSave(storage,null,packed);
  const old=structuredClone(packed);
  delete old.cups.garageCoupes.lastCars;
  delete old.cups.garageCoupes.tourMedals;
  old.cups.garageCoupes.car='coupe-c';
  delete old.cups.runs.hatch;old.cups.won.pop();
  storage.setItem(SAVE_KEY,JSON.stringify(old));
  assert.deepEqual(reopen(storage),save);
  applyImport(storage,prepareReset(storage));
  storage.setItem(SAVE_KEY,JSON.stringify(old));
  assert.deepEqual(reopen(storage).tourMedals.hatch,{});
});

test('open cups accept all cars, restricted cups reject wrong rounds and pay once without a part',()=>{
  for(const group of TOURNAMENTS){
    const save=fresh(),owned=[...save.owned],cup=cupById(group.id);
    for(const car of ACTIVE_CARS){
      assert.ok(CUPS.slice(0,4).every(c=>canEnterCup(c,car)));
      assert.equal(canEnterCup(cup,car),group.cars.includes(car));
    }
    for(let run=0;run<2;run++){
      save.cups.runs[cup.id]={token:'cities-grid',rounds:[]};
      for(const [index,course] of cup.courses.entries()){
        const round={id:cup.id,index,token:'cities-grid'};
        save.car=ACTIVE_CARS.find(car=>!group.cars.includes(car));
        assert.equal(settleCupRace(save,round,course,order),null);
        save.car=group.cars[0];
        assert.equal(settleCupRace(save,round,course,order).bonus,!run&&index===cup.courses.length-1?cup.bonus:0);
      }
    }
    assert.deepEqual(roundtrip(save).owned,owned);
    assert.deepEqual(roundtrip(save).cups.won,[cup.id]);
  }
});

test('medal thresholds follow the race clock and each tournament pays its own medals once',()=>{
  let save=fresh();
  for(const [id,base] of Object.entries(MEDAL_TARGETS)){
    for(const group of TOURNAMENTS){
      const car=save.car=group.cars[0],targets=medalTargets(id,car);
      assert.deepEqual(targets,base.map(time=>Math.round((time*group.lapFactor+1e-9)*100)/100));
      for(const [index,time] of targets.entries()){
        assert.equal(medalLevel(id,time,car),index+1);
        assert.equal(medalLevel(id,time+.01,car),index);
      }
      assert.equal(settleMedal(save,id,targets[2]).bonus,700);
      save=roundtrip(save);
      assert.equal(medalsFor(save)[id],3);
      assert.equal(settleMedal(save,id,targets[2]).bonus,0);
    }
  }
});

test('the field shares a fixed collision step and tournament pace, while the stopwatch counts real time',()=>{
  const track=raceCourse('tour').create();
  for(const group of TOURNAMENTS){
    const [car,other]=group.cars;
    const racers=[makeRacer(track,{car}),makeRacer(track,{id:'bot0',car:other,s:10})];
    const physics=new RacePhysics(track,racers,{[car]:roadRig,[other]:roadRig},{difficulty:'club'});
    let elapsed=0;
    for(let i=0;i<120;i++)elapsed+=physics.step(1/60,{throttle:true}).raceSeconds;
    assert.ok(Math.abs(elapsed-2)<FIXED_DT*group.lapFactor);
    assert.ok(Math.abs(physics.time-2/group.lapFactor)<FIXED_DT);
    assert.ok(racers.every(r=>r.speed>0));
    physics.dispose?.();
  }
});

// Simulate the public writer, which knows the nine garages but no tournament fields.
function publicRewrite(storage,change){
  const raw=JSON.parse(storage.getItem(SAVE_KEY)),ext=raw.cups.garageCoupes;
  delete ext.lastCars;
  delete ext.lookVersion;
  delete ext.tourMedals;
  for(const {id} of TOURNAMENTS){
    raw.cups.won=raw.cups.won.filter(key=>key!==id);
    delete raw.cups.runs[id];
  }
  change(raw,ext);
  storage.setItem(SAVE_KEY,JSON.stringify(raw));
}

test('a public race or purchase keeps the better medal and restricted wins, never an older balance, purchase or run',()=>{
  for(const race of [true,false]){
    const storage=store(),save=fresh();
    save.medals[track]=2;
    save.tourMedals.hyper[track]=2;
    save.tourMedals.hatch[track]=3;
    save.cups.won=['gt','hyper'];
    save.cups.runs.hatch={token:'h',rounds:[order]};
    save.unlocked=['car:coupe-p'];
    save.lastCars.hyper='coupe-p';
    writeLiveSave(storage,null,packCoupeGarage(save));
    publicRewrite(storage,(raw,ext)=>{
      raw.coins+=race?400:-1000;
      if(race)raw.races++;
      raw.medals[track]=3;
      ext.tourMedals={hyper:{[track]:3},hatch:{[track]:1}};
      ext.unlocked.push('car:hatch-b');
      raw.cups.won.push('hatch');
    });
    const next=reopen(storage);
    assert.equal(next.coins,save.coins+(race?400:-1000));
    assert.deepEqual(next.unlocked,['car:hatch-b']);
    assert.equal(next.lastCars.hyper,'coupe-p');
    assert.equal(next.medals[track],3);
    assert.deepEqual(next.tourMedals,{hyper:{[track]:3},hatch:{[track]:3}});
    assert.deepEqual(next.cups.won,['hatch','gt','hyper']);
    assert.deepEqual(next.cups.runs,{});
    assert.deepEqual(reopen(storage),next);
    next.car='coupe-d';
    assert.equal(settleMedal(next,track,50).bonus,0);
    next.cups.runs.hyper={token:'cities-again',rounds:[]};
    for(const [index,course] of cupById('hyper').courses.entries()){
      assert.equal(settleCupRace(next,{id:'hyper',index,token:'cities-again'},course,order).bonus,0);
    }
  }
});

test('reset, import and restore each replace the local award history before an old writer runs',()=>{
  const storage=store(),a=fresh(),b=fresh();
  a.tourMedals.hatch[track]=1;a.cups.won=['hatch'];
  b.tourMedals.hyper[track]=3;b.cups.won=['hyper'];
  writeLiveSave(storage,null,packCoupeGarage(a));
  function check(expected){
    publicRewrite(storage,raw=>{raw.races++;});
    const next=reopen(storage);
    assert.deepEqual(next.tourMedals,expected.tourMedals);
    assert.deepEqual(next.cups.won,expected.cups.won);
  }
  applyImport(storage,prepareImport(storage,createTransfer(packCoupeGarage(b))));
  check(b);
  applyRestore(storage,prepareRestore(storage));
  check(a);
  applyImport(storage,prepareReset(storage));
  writeLiveSave(storage,storage.getItem(SAVE_KEY),packCoupeGarage(readCoupeGarage(readSnapshot(storage).save)));
  check(fresh());
});

test('a public reset or import changes the backup stamp even if the race count is the same',()=>{
  const storage=store(),save=fresh();
  save.tourMedals.hyper[track]=3;save.cups.won=['hyper'];
  writeLiveSave(storage,null,packCoupeGarage(save));
  publicRewrite(storage,()=>{});
  storage.setItem(BACKUP_KEY,JSON.stringify({createdAt:new Date().toISOString()}));
  assert.deepEqual(reopen(storage).tourMedals.hyper,{});
  assert.deepEqual(reopen(storage).cups.won,[]);
});

test('a restore in the public release keeps the backup date but must not inherit a different tournament',()=>{
  for(const faster of [true,false]){
    const storage=store(),prior=fresh(),current=fresh();
    prior.races=4;
    prior.courseBest[track]=faster?{'coupe-d':52}:{'coupe-c':62};
    current.races=1;
    current.courseBest[track]={'coupe-d':58};
    current.tourMedals.hyper[track]=2;
    current.cups.won=['hyper'];
    writeLiveSave(storage,null,packCoupeGarage(prior));
    applyImport(storage,prepareImport(storage,createTransfer(packCoupeGarage(current))));
    // Ordinary play with an existing backup must still merge the missing fields.
    publicRewrite(storage,(raw,ext)=>{raw.races++;ext.courseBest[track]['coupe-d']=57;});
    assert.equal(reopen(storage).tourMedals.hyper[track],2);
    storage.setItem(SAVE_KEY,JSON.parse(storage.getItem(BACKUP_KEY)).raw);
    publicRewrite(storage,raw=>{if(!faster)raw.races++;});
    const restored=reopen(storage);
    assert.deepEqual(restored.tourMedals.hyper,{});
    assert.deepEqual(restored.cups.won,[]);
  }
});
