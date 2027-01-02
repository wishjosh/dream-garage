import test from 'node:test';
import assert from 'node:assert/strict';
import {CUPS, CUP_POINTS, cupOpen, cupRaceOrder, cupStandings, nextCupRound, settleCupRace} from '../dist/race-cups.mjs';
import {normalizeSave, itemById, transact, tuning} from '../dist/garage-core.mjs';
import {createRaceSettlement} from '../dist/race-settlement.mjs';
import {raceCourse} from '../dist/race-courses.mjs';
import {SAVE_KEY, BACKUP_KEY, createTransfer, parseTransfer, prepareImport, applyImport, prepareRestore, applyRestore, readSnapshot, writeLiveSave} from '../dist/save-transfer.mjs';

const winner = ['player','bot0','bot1','bot2'];
const runnerUp = ['bot0','player','bot1','bot2'];
const start = (save,id) => { save.cups.runs[id] = {token:'test-run',rounds:[]}; };
function next(save,id) {
  const round=nextCupRound(save.cups,id);
  return {id, index:round.index, token:round.token, course:round.course};
}
function lap(save,id,order=winner) {
  const round=next(save,id);
  return settleCupRace(save,round,round.course,order);
}
function memory(raw=null) {
  const data=new Map([[SAVE_KEY,raw]]);
  return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};
}

test('all seven cups use the requested courses, difficulties and first-win bonuses', () => {
  assert.deepEqual(CUPS.map(cup=>cup.courses.length),[3,4,5,5,3,4,4]);
  assert.deepEqual(CUPS.map(cup=>cup.difficulty),['rookie','club','pro','master','rookie','club','club']);
  assert.deepEqual(CUPS.map(cup=>cup.bonus),[500,800,1200,2000,500,800,800]);
  assert.deepEqual(CUPS[0].courses,['songdoBay','singapore','sydney']);
  assert.deepEqual(CUPS[1].courses,['utrecht','innsbruck','marrakech','capeTown']);
  assert.deepEqual(CUPS[2].courses,['vegas','vancouver','rio','valparaiso','queenstown']);
  assert.deepEqual(CUPS[3].courses,['vancouver','capeTown','singapore','valparaiso','queenstown']);
  assert.deepEqual(CUP_POINTS,[10,6,4,2,1,0,0,0]);
  assert.deepEqual(CUPS.map(cup=>cupOpen(normalizeSave(null).cups,cup.id)),[true,false,false,false,true,true,true]);
});

test('a v1 grand prix champion can resume a master cup after transfer and equip its reward',()=>{
  const save=normalizeSave({version:1,coins:49,cups:{won:['grand-prix']}});
  start(save,'master');lap(save,'master');
  const resumed=parseTransfer(createTransfer(save)).save;
  assert.equal(next(resumed,'master').index,1);
  for(let i=1;i<4;i++)assert.equal(lap(resumed,'master').bonus,0);
  assert.equal(lap(resumed,'master').bonus,2000);
  assert.equal(transact(resumed,'porsche','paint-master-cup').ok,true);
  const restored=parseTransfer(createTransfer(resumed)).save;
  assert.equal(restored.coins,49);
  assert.equal(restored.garage.porsche.paint,'paint-master-cup');
});

test('race order uses the player result, finished rivals, then distance; a point tie uses the last race', () => {
  const player={id:'player',finished:true,finishTime:70,distance:100};
  const bot0={id:'bot0',finished:true,finishTime:68,distance:101};
  const bot1={id:'bot1',finished:false,distance:97};
  const bot2={id:'bot2',finished:false,distance:98};
  assert.deepEqual(cupRaceOrder(player,[bot2,bot1,player,bot0],2),['bot0','player','bot2','bot1']);
  assert.deepEqual(cupStandings([winner,runnerUp]),[
    {id:'bot0',points:16},{id:'player',points:16},{id:'bot1',points:8},{id:'bot2',points:4},
  ]);
});

test('a cup grants only the first win and unlocks the next cup; podium without a win stays locked', () => {
  const save=normalizeSave(null);
  start(save,'rookie');
  for(let index=0;index<2;index++) assert.equal(lap(save,'rookie',runnerUp).complete,false);
  const podium=lap(save,'rookie',runnerUp);
  assert.equal(podium.complete,true);assert.equal(podium.place,2);assert.equal(podium.firstWin,false);
  assert.equal(cupOpen(save.cups,'club'),false);
  assert.equal(save.cups.runs.rookie,undefined);
  for(const cup of CUPS.filter(c=>!c.tournament)){
    assert.equal(cupOpen(save.cups,cup.id),true);
    start(save,cup.id);
    for(let index=0;index<cup.courses.length-1;index++) assert.equal(lap(save,cup.id).bonus,0);
    const result=lap(save,cup.id);
    assert.equal(result.place,1);assert.equal(result.bonus,cup.bonus);assert.equal(result.firstWin,true);
    assert.equal(result.unlocked?.id,CUPS.filter(c=>!c.tournament)[CUPS.indexOf(cup)+1]?.id);
    assert.equal(save.owned.includes(cup.reward),true);
    start(save,cup.id);
    for(const course of cup.courses) assert.equal(lap(save,cup.id).bonus,0,course);
    assert.equal(save.owned.filter(id=>id===cup.reward).length,1);
  }
});

test('cup settlement awards base, medal and first win together and rejects duplicate and wrong rounds', () => {
  const save=normalizeSave(null);
  start(save,'rookie');
  for(let index=0;index<2;index++)lap(save,'rookie');
  const round=next(save,'rookie'),course=raceCourse(round.course);
  const players=winner.map((id,index)=>({id,car:'tavaculo',finished:index===0,distance:100-index}));
  const settle=(roundToUse,courseKey=course.key)=>createRaceSettlement(course.id,{medals:true,cupRound:roundToUse,courseKey});
  const snapshot=structuredClone(save);
  assert.equal(settle({...round,index:1}).finish(save,players[0],players,60),null);
  assert.equal(settle(round,'tour').finish(save,players[0],players,60),null);
  assert.deepEqual(save,snapshot);
  const transaction=settle(round), result=transaction.finish(save,players[0],players,60);
  assert.equal(result.prize,1600);assert.equal(save.coins,1600);assert.equal(save.races,1);
  assert.equal(transaction.finish(save,players[0],players,60),null);
  assert.equal(settle(round).finish(save,players[0],players,60),null);
  assert.equal(save.races,1);assert.equal(save.coins,1600);
});

test('cup rewards have no price, are blocked until earned and only change appearance', () => {
  const blank=normalizeSave({version:1,coins:10000});
  for(const cup of CUPS.filter(c=>!c.tournament)){
    assert.equal(itemById(cup.reward).price,undefined);
    assert.deepEqual(transact(blank,'tavaculo',cup.reward),{ok:false,reason:'cup_locked'});
  }
  const save=normalizeSave({...blank,cups:{won:CUPS.map(cup=>cup.id)}});
  for(const cup of CUPS.filter(c=>!c.tournament)){
    assert.equal(transact(save,'tavaculo',cup.reward).purchased,false);
    assert.equal(save.coins,blank.coins);
    assert.deepEqual(tuning(save,'tavaculo'),tuning(blank,'tavaculo'));
  }
});

test('v1 transfer and exact backups preserve cup progress, rewards, equipped paint and medals', () => {
  const legacy=normalizeSave({version:1,coins:77});
  const oldFile=JSON.parse(createTransfer(legacy));delete oldFile.save.cups;delete oldFile.save.medals;
  assert.deepEqual(parseTransfer(JSON.stringify(oldFile)).save,legacy);
  const save=normalizeSave({...legacy,cups:{won:['rookie']}});
  assert.equal(transact(save,'tavaculo','paint-rookie-cup').ok,true);
  start(save,'club');lap(save,'club');
  save.medals['city-geometry-1']=2;
  const raw=JSON.stringify(save,null,2),storage=memory(raw);
  assert.deepEqual(readSnapshot(storage).save,save);
  const readBack=parseTransfer(createTransfer(save)).save;
  assert.equal(next(readBack,'club').course,'rhythm');
  assert.equal(next(readBack,'club').token,'test-run');
  assert.equal(lap(readBack,'club').standings[0].points,20);
  assert.equal(applyImport(storage,prepareImport(storage,createTransfer(save))).unchanged,true);
  assert.equal(lap(save,'club').complete,false);
  assert.equal(applyImport(storage,prepareImport(storage,createTransfer(save))).unchanged,false);
  assert.equal(JSON.parse(storage.getItem(BACKUP_KEY)).raw,raw);
  const restored=applyRestore(storage,prepareRestore(storage));
  assert.equal(storage.getItem(SAVE_KEY),raw);
  assert.equal(restored.save.garage.tavaculo.paint,'paint-rookie-cup');
  assert.deepEqual(restored.save.medals,{'city-geometry-1':2});
  assert.equal(next(restored.save,'club').index,1);
});

test('unknown cup data is ignored and surviving rounds stay ordered', () => {
  const save=normalizeSave({version:1,coins:55,cups:{
    won:['future','rookie','rookie'],runs:{
      future:{token:'ok',rounds:[winner]},
      'grand-prix':{token:'locked',rounds:[winner]},
      rookie:{token:'valid',rounds:[winner,['bot1'],winner]},
      club:{token:'',rounds:[winner]},
    },
  }});
  assert.deepEqual(save.cups,{won:['rookie'],runs:{rookie:{token:'valid',rounds:[winner]}}});
  assert.equal(save.coins,55);
});

test('a stale live game cannot overwrite newer cup progress', () => {
  const storage=memory();
  const save=normalizeSave(null), first=writeLiveSave(storage,null,save);
  start(save,'rookie');lap(save,'rookie');
  const newer=writeLiveSave(storage,first,save);
  assert.throws(()=>writeLiveSave(storage,first,normalizeSave(null)),e=>e.code==='save_changed');
  assert.equal(storage.getItem(SAVE_KEY),newer);
});
