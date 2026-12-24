import test from 'node:test';
import assert from 'node:assert/strict';
import {vehicleConfig} from '../dist/race-handling.mjs';
import {normalizeSave,CARS,CAR_TRAITS,tuning} from '../dist/garage-core.mjs';
import {COUPES,CAR_PRICES} from '../dist/race-coupes/customization.mjs';
import {packCoupeGarage,readCoupeGarage} from '../dist/race-coupes/save.mjs';
import {createTransfer,parseTransfer,readSnapshot} from '../dist/save-transfer.mjs';
const track='city-geometry-1';
for(const car of CARS)test('inherit parts from '+car+' and keep legacy records',()=>{
 const old=normalizeSave({version:1,car,coins:4555,races:17,view:'hood',assist:false,auto:true,
 owned:['engine-gt','paint-blue','tires-grip','wheels-gold','brakes-sport'],garage:{[car]:{engine:'engine-gt',paint:'paint-blue',tires:'tires-grip',wheels:'wheels-gold',brakes:'brakes-sport'}},
 courseBest:{[track]:{f2002:44,tavaculo:82,porsche:71,'rally-hatch':75}},cups:{won:['rookie']}});
 const current=readCoupeGarage(old);
 for(const id of COUPES.filter(id=>!CAR_PRICES[id])){assert.deepEqual(current.garage[id],old.garage[car]);assert.equal(current.courseBest[track][id],id==='hatch-r'?undefined:71);}
 current.unlocked=['car:coupe-d'];current.car='coupe-d';current.livery[current.car].number=0;current.garage[current.car].wheels='wheels-stock';
 const packed=packCoupeGarage(current);
 for(const k of ['car','garage','best','courseBest','coins','medals','owned','races','view','assist','auto'])assert.deepEqual(packed[k],old[k]);
 const imported=readCoupeGarage(parseTransfer(createTransfer(packed)).save);
 assert.deepEqual(imported,current);
 const oldResave=normalizeSave(packed);
 assert.deepEqual(readCoupeGarage(oldResave),readCoupeGarage(old));
});
test('two-slot transfer and invalid customization values',()=>{
 const old=normalizeSave(null);
 for(const car of CARS.slice(2)) delete old.garage[car];
 const file=JSON.parse(createTransfer(normalizeSave(null)));
 file.save=old;
 const current=readCoupeGarage(parseTransfer(JSON.stringify(file)).save);
 const disk=structuredClone(packCoupeGarage(current));
 disk.cups.garageCoupes.livery['coupe-c']={number:100,pattern:'oops',accent:'red',sticker:'logo'};
 const value=readSnapshot({getItem:()=>JSON.stringify(disk)}).save;
 assert.deepEqual(readCoupeGarage(value).livery,current.livery);
});
test('a lap on a new course belongs only to its coupe and survives file transfer',()=>{
 const old=normalizeSave(null);
 const garage=readCoupeGarage(old);
 garage.courseBest[track]={'coupe-c':89};
 const disk=packCoupeGarage(garage);
 assert.deepEqual(disk.courseBest,old.courseBest);
 assert.deepEqual(readCoupeGarage(parseTransfer(createTransfer(disk)).save).courseBest,garage.courseBest);
});

test('both coupes use the road-car chassis and inherited engine, tyre and brake factors',()=>{
 const parts={engine:'engine-gt',tires:'tires-grip',brakes:'brakes-sport'};
 const old=normalizeSave({version:1,owned:Object.values(parts),garage:{tavaculo:parts}});
 const garage=readCoupeGarage(old);
 for(const id of COUPES.filter(id=>!CAR_PRICES[id])){
  assert.deepEqual(vehicleConfig(id),vehicleConfig('tavaculo'));
  const base=tuning(old,'tavaculo'),trait=CAR_TRAITS[id],own=tuning(garage,id);
  for(const key of Object.keys(base))assert.equal(own[key],base[key]*trait[key]);
 }
 assert.deepEqual(vehicleConfig('coupe-c',tuning(garage,'coupe-c')),vehicleConfig('tavaculo',tuning(old,'tavaculo')));
 // The second car trades a little grip for speed; rivals keep the shared base car.
 assert.ok(CAR_TRAITS['coupe-d'].maxSpeed>1&&CAR_TRAITS['coupe-d'].force>1&&CAR_TRAITS['coupe-d'].grip<1);
});

test('per-car wing choices preserve the published silhouette and round-trip with the outfit',()=>{
 const previous=packCoupeGarage(readCoupeGarage(normalizeSave(null)));
 const looks=previous.cups.garageCoupes.livery;
 delete looks['coupe-c'].wing;
 delete looks['coupe-d'].wing;
 assert.equal(readCoupeGarage(previous).livery['coupe-c'].wing,'stock');
 assert.equal(readCoupeGarage(previous).livery['coupe-d'].wing,'stock');
 // Paid wings fall back to the car's own wing until they are bought.
 looks['coupe-c'].wing='low';
 assert.equal(readCoupeGarage(parseTransfer(createTransfer(previous)).save).livery['coupe-c'].wing,'stock');
 previous.cups.garageCoupes.unlocked=['wing:low','wing:lip','wing:unknown',7];
 assert.deepEqual(readCoupeGarage(parseTransfer(createTransfer(previous)).save).unlocked,['wing:low','wing:lip']);
 for(const [car,allowed,fallback] of [
  ['coupe-c',['none','stock','low','lip'],'stock'],
  ['coupe-d',['none','stock','low','lip'],'stock'],
 ]){
  for(const wing of [...allowed,'invalid','high',null,12,'constructor']){
   looks[car].wing=wing;
   const imported=readCoupeGarage(parseTransfer(createTransfer(previous)).save);
   assert.equal(imported.livery[car].wing,allowed.includes(wing)?wing:fallback);
  }
 }
});

test('a saved high wing becomes the original green wing without charging or losing purchases',()=>{
 const old=readCoupeGarage(normalizeSave(null));
 old.car='coupe-d';old.coins=1734;
 old.unlocked=['pattern:checker','wing:low','wing:lip'];
 Object.assign(old.livery[old.car],{wing:'high',number:83,pattern:'checker'});
 const imported=readCoupeGarage(parseTransfer(createTransfer(packCoupeGarage(old))).save);
 old.livery[old.car].wing='stock';
 assert.deepEqual(imported,old);
});

test('the Sprint Coupe retains a paid livery, fitted parts and tuning after model replacement',()=>{
 const car='coupe-c';
 const save=readCoupeGarage(normalizeSave({version:1,coins:3850,owned:['paint-blue','engine-gt','wheels-gold']}));
 save.car=car;
 save.unlocked=['pattern:checker','sticker:bolt','wing:low'];
 const look={number:42,pattern:'checker',accent:'#479fe8',wing:'low',sticker:'bolt'};
 save.livery[car]=look;
 Object.assign(save.garage[car],{paint:'paint-blue',engine:'engine-gt',wheels:'wheels-gold'});
 save.courseBest[track]={[car]:67.25};
 const copy=readCoupeGarage(parseTransfer(createTransfer(packCoupeGarage(save))).save);
 assert.equal(copy.car,car);
 assert.equal(copy.coins,3850);
 assert.deepEqual(copy.livery[car],look);
 assert.deepEqual(copy.garage[car],save.garage[car]);
 assert.deepEqual(copy.courseBest[track],save.courseBest[track]);
 assert.deepEqual(tuning(copy,car),tuning(save,car));
});
