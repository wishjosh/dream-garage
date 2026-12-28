import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeSave} from '../dist/garage-core.mjs?v=speed-ring-verge-1';
import {hasCar} from '../dist/race-coupes/customization.mjs?v=speed-ring-verge-1';
import {packCoupeGarage,readCoupeGarage} from '../dist/race-coupes/save.mjs?v=speed-ring-verge-1';
import {applyImport,applyRestore,BACKUP_KEY,createTransfer,prepareImport,prepareReset,prepareRestore,
  readSnapshot,SAVE_KEY,writeLiveSave} from '../dist/save-transfer.mjs?v=speed-ring-verge-1';

const green='coupe-d',purple='coupe-p',track='city-geometry-1',date='2026-12-27T00:00:00.000Z';
function oldSave(){
  const save=readCoupeGarage(normalizeSave({version:1,coins:270,races:7,owned:['engine-sprint','paint-mint']}));
  save.car=save.lastCars.hyper=green;
  save.garage[green].engine='engine-sprint';
  save.garage[green].paint='paint-mint';
  save.livery[green].number=23;
  save.livery[purple].number=42;
  save.courseBest[track]={[green]:65.12,[purple]:63.4};
  const disk=packCoupeGarage(save);
  disk.cups.garageCoupes.unlocked=['car:coupe-p'];
  return disk;
}
function store(raw=null){
  const data=new Map(raw===null?[]:[[SAVE_KEY,raw]]);
  return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};
}
function reopen(storage){
  const {raw,save}=readSnapshot(storage),garage=readCoupeGarage(save);
  writeLiveSave(storage,raw,packCoupeGarage(garage));
  return garage;
}
function verify(garage,coins=5070){
  assert.equal(garage.coins,coins);
  assert.equal(garage.car,green);
  assert.equal(garage.lastCars.hyper,green);
  assert.ok(hasCar(garage,green));
  assert.ok(hasCar(garage,purple));
  assert.equal(garage.garage[green].engine,'engine-sprint');
  assert.equal(garage.garage[green].paint,'paint-mint');
  assert.equal(garage.livery[green].number,23);
  assert.equal(garage.livery[purple].number,42);
  assert.deepEqual(garage.courseBest[track],{[green]:65.12,[purple]:63.4});
}
function finishNotice(storage){
  const {raw,save}=readSnapshot(storage),garage=readCoupeGarage(save);
  assert.equal(garage.hyperRefundPending,true);
  delete garage.hyperRefundPending;
  writeLiveSave(storage,raw,packCoupeGarage(garage));
}
test('fresh garage starts on the Sprint Coupe and only owns the Supercar in Hyper Racing',()=>{
  const storage=store(),first=reopen(storage);
  assert.equal(first.car,'coupe-c');
  assert.equal(first.lastCars.hyper,purple);
  assert.ok(hasCar(first,purple));
  assert.ok(!hasCar(first,'coupe-s')&&!hasCar(first,green));
  assert.deepEqual(reopen(storage),first);
});
test('startup refunds the paid Supercar once and keeps the grandfathered green car, parts, livery and times',()=>{
  const storage=store(JSON.stringify(oldSave()));
  for(let i=0;i<3;i++)verify(reopen(storage));
  finishNotice(storage);
  assert.equal(reopen(storage).hyperRefundPending,undefined);
  const free=oldSave();
  free.cups.garageCoupes.unlocked=[];
  const garage=reopen(store(JSON.stringify(free)));
  verify(garage,270);
  assert.equal(garage.hyperRefundPending,undefined);
});
test('stale-tab write is rejected and an older tab reopened on the new save can save without a second refund',()=>{
  const original=oldSave(),oldRaw=JSON.stringify(original),storage=store(oldRaw);
  verify(reopen(storage));
  finishNotice(storage);
  assert.throws(()=>writeLiveSave(storage,oldRaw,{...original,coins:430}),{code:'save_changed'});
  const oldDisk=JSON.parse(storage.getItem(SAVE_KEY));
  // The prior nine-car format preserves known keys and ignores new fields.
  delete oldDisk.cups.garageCoupes.hyperRefundPending;
  oldDisk.coins+=160;
  oldDisk.races++;
  storage.setItem(SAVE_KEY,JSON.stringify(oldDisk));
  const latest=reopen(storage);
  verify(latest,5230);
  assert.equal(latest.hyperRefundPending,undefined);
});
test('older JSON imports and re-imports replace the wallet and preserve both cars',()=>{
  const storage=store(),file=JSON.parse(createTransfer(normalizeSave(null),{exportedAt:date}));
  file.save=oldSave();
  const text=JSON.stringify(file);
  for(let i=0;i<2;i++){
    applyImport(storage,prepareImport(storage,text));
    verify(reopen(storage));
  }
  finishNotice(storage);
  assert.equal(applyImport(storage,prepareImport(storage,text)).unchanged,true);
  assert.equal(reopen(storage).hyperRefundPending,undefined);
});
test('restoring a pre-change backup commits the converted wallet and never adds a second refund',()=>{
  const storage=store(JSON.stringify(oldSave()));
  applyImport(storage,prepareReset(storage));
  assert.equal(readSnapshot(storage).save.coins,0);
  assert.equal(JSON.parse(JSON.parse(storage.getItem(BACKUP_KEY)).raw).coins,270);
  verify(readCoupeGarage(applyRestore(storage,prepareRestore(storage)).save));
  assert.equal(JSON.parse(storage.getItem(SAVE_KEY)).coins,5070);
  finishNotice(storage);
  assert.equal(applyRestore(storage,prepareRestore(storage)).unchanged,true);
  const garage=reopen(storage);
  verify(garage);
  assert.equal(garage.hyperRefundPending,undefined);
});
