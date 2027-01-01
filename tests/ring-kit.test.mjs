import test from 'node:test';
import assert from 'node:assert/strict';
import {itemById,normalizeSave,tuning} from '../dist/garage-core.mjs';
import {createMainGarage} from '../dist/new-garage-main-state.mjs';
import {createRaceSettlement} from '../dist/race-settlement.mjs';
import {readCoupeGarage,packCoupeGarage} from '../dist/race-coupes/save.mjs';
import {createTransfer,parseTransfer} from '../dist/save-transfer.mjs';
import {hasCosmetic,TRACKS_KEY} from '../dist/race-coupes/customization.mjs';
import {CIRCUIT_ID} from '../dist/circuit-course.mjs';
import {ACTIVE_CARS} from '../dist/race-coupes/catalog.mjs';
import {looseGrip} from '../dist/race-handling.mjs';
import {partComparison} from '../dist/studies/garage-mech/part-comparison.mjs';
import {fittedStyle} from '../dist/race-coupes/style-meshes.mjs';
import * as T from '../dist/vendor/three.module.js';

const fresh=()=>readCoupeGarage(normalizeSave({version:1,coins:2300}));
const restore=save=>readCoupeGarage(parseTransfer(createTransfer(packCoupeGarage(save))).save);
const earned=save=>hasCosmetic(save,'sticker','tracks');

test('a Speed Ring finish in last place earns the tracks once, including on older records',()=>{
  const save=fresh(),player={car:save.car,finished:false};
  const field=[player,...Array.from({length:5},()=>({finished:true}))];
  const race=createRaceSettlement(CIRCUIT_ID);
  assert.equal(race.finish(save,player,field,90),null);
  player.finished=true;
  createRaceSettlement('city-geometry-1').finish(save,player,field,90);
  assert.equal(earned(save),false);
  const result=race.finish(save,player,field,180);
  assert.equal(result.rank,6);
  assert.ok(result.tracks && earned(save));
  assert.equal(race.finish(save,player,field,180),null);
  assert.ok(!createRaceSettlement(CIRCUIT_ID).finish(save,player,field,150).tracks);
  assert.equal(save.unlocked.filter(k=>k===TRACKS_KEY).length,1);
  save.unlocked=save.unlocked.filter(k=>k!==TRACKS_KEY);
  assert.ok(earned(restore(save)));
});

test('paid kit is shared, fitted per car, and a preview cannot buy the finish reward',()=>{
  let save=fresh();
  const garage=createMainGarage({getSave:()=>save,commit:draft=>{save=draft;}});
  assert.equal(garage.buyCosmetic('sticker','tracks','hood').ok,false);
  garage.customize({marks:{hood:{kind:'tracks',size:'normal'}}});
  assert.equal(save.livery[save.car].marks.hood,undefined);
  assert.equal(garage.buyCosmetic('sticker','fennec','door').price,250);
  assert.equal(garage.buyCosmetic('diffuser','fins').price,600);
  assert.equal(garage.buyCosmetic('stopLamp','led').price,450);
  const original=tuning(save,save.car);
  assert.ok(garage.buy('tires-dirt').ok);
  assert.equal(save.coins,0);
  save=restore(save);
  assert.deepEqual(tuning(save,save.car),{...original,sandGrip:1.32});
  assert.equal(save.livery[save.car].marks.door.kind,'fennec');
  garage.selectCar('coupe-p');
  assert.equal(save.livery[save.car].stopLamp,undefined);
  assert.ok(garage.equip('tires-dirt').ok);
  garage.customize({diffuser:'fins',stopLamp:'led'});
  assert.equal(restore(save).livery['coupe-p'].stopLamp,'led');
  assert.equal(save.coins,0);
});

test('sand advantage leaves paved grip and all engine/brake comparisons intact',()=>{
  const save=fresh();
  assert.equal(looseGrip('road',1.32),1);
  assert.equal(looseGrip('pit',1.32),1);
  for(const car of ACTIVE_CARS){
    save.car=car;
    for(const id of ['tires-stock','tires-grip']){
      save.garage[car].tires=id;
      const {paths}=partComparison(save,itemById('tires-dirt'));
      assert.ok(paths[0].at(-1)[0]<paths[1].at(-1)[0]);
    }
    save.garage[car].tires='tires-dirt';
    for(const id of ['engine-gt','brakes-sport','tires-grip']){
      const data=partComparison(save,itemById(id));
      assert.ok(data.metrics.every(([,x,y])=>Number.isFinite(x+y)));
    }
  }
});

test('rear parts fit each lowered shell and leave the central decal clear',()=>{
  for(const car of ACTIVE_CARS){
    const master={body:new T.Group(),wheels:Array.from({length:4},()=>new T.Group())},body=new T.Group();
    const style=fittedStyle(car,{diffuser:'fins',stopLamp:'led',height:'dropped'},true);
    style.fitBody(master,body,new T.MeshStandardMaterial(),new Set());
    const lamp=body.getObjectByName('StyleStopLamp').geometry;
    const diffuser=body.getObjectByName('StyleDiffuser').geometry;
    assert.ok(new T.Box3().setFromBufferAttribute(diffuser.attributes.position).min.y-style.depth>.03);
    const {position,color_1}=lamp.attributes;
    assert.ok(color_1.array.includes(-3));
    for(let i=0;i<position.count;i++)assert.ok(Math.abs(position.getX(i))>.1875);
  }
});
