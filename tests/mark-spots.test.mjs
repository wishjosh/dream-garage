import test from 'node:test';
import assert from 'node:assert/strict';
import {ACTIVE_CARS} from '../dist/race-coupes/catalog.mjs';
import {normalizeSave} from '../dist/garage-core.mjs';
import {createMainGarage} from '../dist/new-garage-main-state.mjs';
import {packCoupeGarage,readCoupeGarage} from '../dist/race-coupes/save.mjs';
import {createTransfer,parseTransfer} from '../dist/save-transfer.mjs';
import {normalizeLivery} from '../dist/race-coupes/customization.mjs';
import {markSpots,marksForLook,setMark} from '../dist/race-coupes/mark-spots.mjs';

const mark = (kind,size='normal')=>({kind,size});
const makeGarage = () => readCoupeGarage(normalizeSave({version:1,coins:1000}));
const moved = save => readCoupeGarage(parseTransfer(createTransfer(packCoupeGarage(save))).save);

test('a version 2 transfer keeps each of the nine old outfits and their original projections',()=>{
  const fixture=packCoupeGarage(makeGarage());
  const ext=fixture.cups.garageCoupes;
  for(const car of ACTIVE_CARS)ext.livery[car]={number:27,sticker:'star',pattern:'solid'};
  const file={app:'dream-garage-save',formatVersion:2,exportedAt:'2026-12-27T00:00:00.000Z',save:fixture};
  const imported=readCoupeGarage(parseTransfer(JSON.stringify(file)).save);
  for(const car of ACTIVE_CARS){
    const look=imported.livery[car], marks=marksForLook(look,car);
    assert.equal(look.number,27,car);
    assert.equal(marks.door.kind,'number',car);
    assert.equal(marks.hood.kind,'number',car);
    assert.equal(marks.roof?.kind,car==='coupe-s'?undefined:'number',car);
    assert.equal(marks[car==='coupe-r'?'rearFender':'frontFender'].kind,'star',car);
    assert.equal(marks.rear.kind,'star',car);
    assert.ok(Object.values(marks).every(mark=>mark.legacy),car);
    assert.equal(marks.front,undefined,car);
  }
  assert.deepEqual(moved(imported).livery,imported.livery);
});

test('malformed and unowned marks leave a blank spot without restoring the old outfit',()=>{
  const raw={number:-2,sticker:'star',marks:{
    door:mark('number'), frontFender:mark('flame'), rearFender:mark('toString'),
    roof:mark('star','huge'), hood:['star'], rear:mark('bolt','large'),
    front:mark('star','large'), extra:mark('star'),
  }};
  const look=normalizeLivery(raw,'coupe-c',['sticker:bolt']);
  assert.deepEqual(look.marks,{rear:mark('bolt','large'),front:mark('star')});
  assert.equal(look.number,null);
  assert.deepEqual(marksForLook(normalizeLivery({...raw,marks:null},'coupe-c',[]),'coupe-c'),{});
  assert.equal(marksForLook(normalizeLivery({number:0},'coupe-c',[]),'coupe-c').door.kind,'number');
});

test('each position, size and the one car number survive v3 transfer and clearing a migrated spot',()=>{
  let save=makeGarage();
  const car=save.car;
  save.unlocked=['sticker:flame'];
  save.livery[car]=normalizeLivery({number:27,sticker:'star'},car,save.unlocked);
  const garage=createMainGarage({getSave:()=>save,commit:next=>{save=next;}});
  const look=()=>save.livery[car];
  garage.customize({marks:setMark(look(),car,'hood','flame','large')});
  garage.customize({marks:setMark(look(),car,'rearFender','star')});
  garage.customize({marks:setMark(look(),car,'rear','number')});
  garage.customize({marks:setMark(look(),car,'frontFender',null)});
  garage.customize({number:7});
  const file=JSON.parse(createTransfer(packCoupeGarage(save)));
  assert.equal(file.formatVersion,3);
  assert.equal(markSpots(car).length,7);
  assert.deepEqual(moved(save).livery[car],look());
  assert.equal(look().number,7);
  assert.deepEqual(look().marks,{
    door:{...mark('number'),legacy:true},rearFender:mark('star'),hood:mark('flame','large'),
    roof:{...mark('number'),legacy:true},rear:mark('number'),
  });
  garage.customize({marks:{}});
  assert.deepEqual(marksForLook(moved(save).livery[car],car),{});
});

test('an unpaid sticker can be rendered as a preview, but only purchase persists it',()=>{
  let save=makeGarage();
  const car=save.car;
  const garage=createMainGarage({getSave:()=>save,commit:next=>{save=next;}});
  const preview=setMark(save.livery[car],car,'hood','moon');
  assert.deepEqual(preview,{hood:mark('moon')});
  assert.deepEqual(marksForLook(save.livery[car],car),{});
  garage.customize({marks:preview});
  assert.deepEqual(save.livery[car].marks,{});
  assert.deepEqual(garage.buyCosmetic('sticker','moon','hood'),{ok:true,price:200});
  garage.customize({marks:setMark(save.livery[car],car,'front','moon')});
  assert.deepEqual(save.livery[car].marks,{hood:mark('moon'),front:mark('moon')});
  assert.deepEqual(garage.buyCosmetic('sticker','moon','front'),{ok:false,reason:'owned'});
  assert.equal(save.coins,800);
});

