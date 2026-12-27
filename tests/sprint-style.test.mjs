import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {ACTIVE_CARS} from '../dist/race-coupes/catalog.mjs';
import {normalizeSave,tuning} from '../dist/garage-core.mjs';
import {readCoupeGarage,packCoupeGarage} from '../dist/race-coupes/save.mjs';
import {createTransfer,parseTransfer} from '../dist/save-transfer.mjs';
import {createMainGarage} from '../dist/new-garage-main-state.mjs';
import {hasStyle,STYLE_OPTIONS} from '../dist/race-coupes/style-options.mjs';
import {fittedStyle} from '../dist/race-coupes/style-meshes.mjs';
import {createDriftEffects} from '../dist/drift-boost-visuals.mjs';

const car='coupe-c';
const style={wheelShape:'disc',splitter:'track',exhaust:'quad',height:'dropped',glass:'gold'};

test('legacy cars start stock and each fitted car keeps its own style after a transfer',()=>{
  let save=readCoupeGarage(normalizeSave({version:1,coins:50000}));
  save.unlocked=ACTIVE_CARS.filter(id=>id!=='hatch-r').map(id=>'car:'+id);
  const garage=createMainGarage({getSave:()=>save,commit:next=>{save=next;}});
  for(const id of ACTIVE_CARS){
    assert.equal(fittedStyle(id,save.livery[id],true),null);
    if(!hasStyle(id))continue;
    garage.selectCar(id);
    assert.equal(save.car,id);
    for(const [group,value] of Object.entries(style)){
      if(!save.unlocked.includes(group+':'+value))assert.ok(garage.buyCosmetic(group,value).ok);
      else garage.customize({[group]:value});
    }
    for(const [exhaust,count] of [['center',1],['dual',2],['quad',4]]){
      const part=fittedStyle(id,{exhaust},true);
      assert.equal(part.exits.length,count);
      for(const xyz of part.exits)assert.ok(xyz.length===3&&xyz.every(Number.isFinite));
    }
  }
  const copy=readCoupeGarage(parseTransfer(createTransfer(packCoupeGarage(save))).save);
  for(const id of ACTIVE_CARS)if(hasStyle(id)){
    for(const [group,value] of Object.entries(style))assert.equal(copy.livery[id][group],value);
  }
});

test('styling buys, fits and transfers without changing driving tuning',()=>{
  let save=readCoupeGarage(normalizeSave({version:1,coins:5000}));
  const garage=createMainGarage({getSave:()=>save,commit:next=>{save=next;}});
  const before=tuning(save,car);
  assert.equal(save.livery[car].splitter,undefined);
  garage.customize({splitter:'track'});
  assert.equal(save.livery[car].splitter,undefined);
  save.conditions[car].lost=['splitter'];
  for(const [group,id] of Object.entries(style)){
    const beforeCoins=save.coins, price=STYLE_OPTIONS[group][id][1];
    assert.deepEqual(garage.buyCosmetic(group,id),{ok:true,price});
    assert.equal(save.coins,beforeCoins-price);
    assert.equal(save.livery[car][group],id);
  }
  assert.deepEqual(save.conditions[car].lost,[]);
  assert.deepEqual(tuning(save,car),before);
  assert.equal(garage.buyCosmetic('glass','gold').reason,'owned');
  const packed=packCoupeGarage(save);
  for(const id of ACTIVE_CARS)Object.assign(packed.cups.garageCoupes.livery[id],style);
  const imported=readCoupeGarage(parseTransfer(createTransfer(packed)).save);
  for(const id of ACTIVE_CARS)for(const [group,option] of Object.entries(style))assert.equal(imported.livery[id][group],option);
  for(const id of ACTIVE_CARS){
    assert.equal(Boolean(fittedStyle(id,style,true)),hasStyle(id));
    assert.equal(fittedStyle(id,style,false),null);
  }
  garage.selectCar('coupe-d');
  const purchase=garage.buyCosmetic('glass','blue');
  if(hasStyle('coupe-d'))assert.equal(purchase.ok,true);
  else assert.equal(purchase.reason,'invalid');
  assert.equal(fittedStyle(car,style,false),null);
});

test('the only paid front blade is the race blade and a retired selection resets even when owned',()=>{
  assert.deepEqual(STYLE_OPTIONS.splitter,{stock:['기본',0],track:['경주 앞판',650]});
  const packed=packCoupeGarage(readCoupeGarage(normalizeSave({version:1})));
  const data=packed.cups.garageCoupes;
  data.unlocked.push('splitter:blade');
  data.livery[car].splitter='blade';
  assert.equal(readCoupeGarage(packed).livery[car].splitter,'stock');
  assert.equal(fittedStyle(car,{splitter:'blade'},true),null);
});

test('the painted edge follows both upturned ends and detaches with the carbon deck',()=>{
  const master={body:new T.Group(),wheels:Array.from({length:4},()=>new T.Group())};
  const body=new T.Group();
  fittedStyle(car,{splitter:'track'},true).fitBody(master,body,new T.MeshStandardMaterial(),new Set());
  const {position:p,carPart,color_1:surface}=body.getObjectByName('StyleSplitter').geometry.attributes;
  const painted=new Set();
  for(let i=0;i<p.count;i++){
    assert.equal(carPart.getX(i),3);
    if(surface.getW(i)!==-1)continue;
    if(p.getY(i)>.20)painted.add(Math.sign(p.getX(i)));
    if(Math.abs(p.getX(i))<.01&&p.getZ(i)>2.2)painted.add(0);
  }
  assert.deepEqual(painted,new Set([-1,0,1]));
});

test('invalid and unbought styling use the factory appearance',()=>{
  const packed=packCoupeGarage(readCoupeGarage(normalizeSave({version:1})));
  Object.assign(packed.cups.garageCoupes.livery[car],{...style,wheelShape:'missing',splitter:null,glass:['gold']});
  const {livery}=readCoupeGarage(parseTransfer(createTransfer(packed)).save);
  for(const group of Object.keys(style))assert.equal(livery[car][group],'stock');
  assert.equal(fittedStyle(car,livery[car],true),null);
});

test('every replacement exhaust puts the boost flame and shift pops on its visible outlets',()=>{
  const scene=new T.Scene(), body=new T.Group(), effects=createDriftEffects(scene,()=>0);
  const pipes=[.067,.3989,-2.0381];
  for(const [exhaust,count] of [['stock',2],['center',1],['dual',2],['quad',4]]){
    const exits=fittedStyle(car,{exhaust},true)?.exits;
    const frame={body,pipes,exits,ground:()=>0,height:390};
    effects.step(.1,{...frame,racer:{boosting:true}});
    const heat=body.getObjectByName('BoostFire').material.uniforms;
    assert.equal(effects.stats().flames,true);
    assert.equal(heat.outletCount.value,count);
    assert.deepEqual(heat.outlets.value.slice(0,count).map(v=>v.toArray()),exits??[[-pipes[0],pipes[1],pipes[2]],pipes]);
    effects.reset();
    const flashes=effects.stats().flashes;
    effects.step(.025,{...frame,racer:{gearbox:{shifts:0}},throttle:true});
    effects.step(.025,{...frame,racer:{gearbox:{shifts:1}},throttle:true});
    assert.equal(effects.stats().flashes,flashes+1);
    assert.equal(heat.outletCount.value,count);
  }
  effects.reset();
  assert.equal(body.getObjectByName('BoostFire'),undefined);
});
