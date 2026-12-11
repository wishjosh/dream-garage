import test from 'node:test';
import assert from 'node:assert/strict';
import {vehicleConfig} from '../dist/race-handling.mjs';
import {normalizeSave,CARS,tuning} from '../dist/garage-core.mjs';
import {COUPES} from '../dist/race-coupes/customization.mjs';
import {packCoupeGarage,readCoupeGarage} from '../dist/race-coupes/save.mjs';
import {createTransfer,parseTransfer,readSnapshot} from '../dist/save-transfer.mjs';
const track='city-geometry-1';
for(const car of CARS)test('inherit parts from '+car+' and keep legacy records',()=>{
 const old=normalizeSave({version:1,car,coins:4555,races:17,view:'hood',assist:false,auto:true,
 owned:['engine-gt','paint-blue','tires-grip','wheels-gold','brakes-sport'],garage:{[car]:{engine:'engine-gt',paint:'paint-blue',tires:'tires-grip',wheels:'wheels-gold',brakes:'brakes-sport'}},
 courseBest:{[track]:{f2002:44,tavaculo:82,porsche:71,'rally-hatch':75}},cups:{won:['rookie']}});
 const current=readCoupeGarage(old);
 for(const id of COUPES){assert.deepEqual(current.garage[id],old.garage[car]);assert.equal(current.courseBest[track][id],71);}
 current.car='coupe-d';current.livery[current.car].number=0;current.garage[current.car].wheels='wheels-stock';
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
 for(const id of COUPES){
  assert.deepEqual(vehicleConfig(id),vehicleConfig('tavaculo'));
  assert.deepEqual(vehicleConfig(id,tuning(garage,id)),vehicleConfig('tavaculo',tuning(old,'tavaculo')));
 }
});

test('per-car wing choices preserve the published silhouette and round-trip with the outfit',()=>{
 const previous=packCoupeGarage(readCoupeGarage(normalizeSave(null)));
 const looks=previous.cups.garageCoupes.livery;
 delete looks['coupe-c'].wing;
 delete looks['coupe-d'].wing;
 assert.equal(readCoupeGarage(previous).livery['coupe-c'].wing,'stock');
 assert.equal(readCoupeGarage(previous).livery['coupe-d'].wing,'high');
 for(const [car,allowed,fallback] of [
  ['coupe-c',['none','stock','low','lip'],'stock'],
  ['coupe-d',['none','low','high','lip'],'high'],
 ]){
  for(const wing of [...allowed,'invalid',car==='coupe-c'?'high':'stock',null,12,'constructor']){
   looks[car].wing=wing;
   const imported=readCoupeGarage(parseTransfer(createTransfer(previous)).save);
   assert.equal(imported.livery[car].wing,allowed.includes(wing)?wing:fallback);
  }
 }
});
