import {test} from 'node:test';
import {lookOptions} from '../dist/race-coupes/garage-controls.mjs';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {BoxGeometry,Mesh,Group} from '../dist/vendor/three.module.js';
import {ACTIVE_CARS,CATALOGUE,DEFAULT_CAR,VEHICLES} from '../dist/race-coupes/catalog.mjs';
import {normalizeSave,DEFAULT_LOADOUT} from '../dist/garage-core.mjs';
import {packCoupeGarage,readCoupeGarage} from '../dist/race-coupes/save.mjs';
import {createTransfer,parseTransfer} from '../dist/save-transfer.mjs';
import {raceGrid} from '../dist/race-coupes/teams.mjs';
import {driverPose,loadRaceCoupes} from '../dist/race-coupes/fleet.mjs';
import {vehicleLineup} from '../dist/studies/garage-mech/garage-mech.mjs';
import {createMainGarage,purchaseCar} from '../dist/new-garage-main-state.mjs';
import {placePrize} from '../dist/race-core.mjs';

const ids=CATALOGUE.map(row=>row.id);
const fresh=()=>readCoupeGarage(normalizeSave({version:1,coins:5000}));
test('active models have both LODs and small WebP cards, missing models are never offered',async()=>{
  assert.equal(new Set(ids).size,9);
  assert.equal(new Set(CATALOGUE.map(row=>row.file)).size,9);
  const save=fresh(),html=vehicleLineup(save);
  const app=createMainGarage({getSave:()=>save,commit:()=>assert.fail('unexpected mutation')});
  for(const row of CATALOGUE){
    // Only paid engines need extra straight-line force for the fixed-corner driver.
    const forceLimit={'hatch-b':1.106,'coupe-g':1.116,'coupe-s':1.135,'coupe-d':1.185};
    for(const [key,n] of Object.entries(row.traits)){
      const limit=key==='force' ? (forceLimit[row.id]??1.1) : key==='maxSpeed'&&row.id==='coupe-d'?1.115:1.1;
      assert.ok(n>=.95&&n<=limit,row.id+' '+key);
    }
    assert.equal(html.includes(row.thumbnail),row.ready);
    if(!row.ready){
      assert.equal(app.buyCar(row.id).reason,'invalid');
      app.selectCar(row.id);
      await assert.rejects(loadRaceCoupes({cars:[row.id]}));
      continue;
    }
    for(const lod of ['near','far'])await stat(new URL('../dist/assets/race-coupes/'+row.file+'-'+lod+'.glb',import.meta.url));
    const card=await readFile(new URL('../dist/studies/garage-mech/assets/'+row.thumbnail,import.meta.url));
    assert.equal(card.toString('ascii',8,12),'WEBP');
    assert.ok(card.length<=25000);
  }
  const paid=CATALOGUE.filter(row=>row.price).sort((a,b)=>a.price-b.price);
  assert.deepEqual(paid.map(row=>row.id),['hatch-b','coupe-r','hatch-w','coupe-s','coupe-g','coupe-d']);
  assert.deepEqual([paid[0].price,paid.at(-1).price].map(n=>n/placePrize(3,'rookie')),[5,24]);
});
test('a retry keeps its grid, a new event mixes opponents, and exactly three model types are used',()=>{
  for(const available of [ACTIVE_CARS,ids])for(const id of available){
    const starts=new Set();
    for(let seed=0;seed<12;seed++){
      const grid=raceGrid(id,6,'tour/'+seed,available);
      assert.deepEqual(grid,raceGrid(id,6,'tour/'+seed,available));
      assert.equal(grid[0],id);
      assert.ok(grid.every(car=>available.includes(car)));
      assert.equal(new Set(grid).size,3);
      assert.ok(new Set(grid.slice(1)).size>=2);
      starts.add(grid.join());
    }
    assert.ok(starts.size>1);
  }
});
test('old transfer and unknown selections retain balance, parts, looks, medals and lap times',()=>{
  const save=fresh(),track='city-geometry-1';
  save.car=save.lastCars.hyper='coupe-d';save.unlocked=['car:coupe-d','sticker:bolt','wing:low'];
  save.owned.push('paint-mint');save.garage[save.car].paint='paint-mint';
  save.livery[save.car].sticker='bolt';save.livery[save.car].wing='low';
  save.courseBest[track]={[save.car]:62};save.races=7;save.medals[track]=2;
  const file=JSON.parse(createTransfer(packCoupeGarage(save)));
  const ext=file.save.cups.garageCoupes;
  ext.unlocked=ext.unlocked.filter(key=>key!=='car:coupe-c'&&key!=='car:coupe-p');
  for(const row of CATALOGUE.filter(row=>row.price&&row.id!=='coupe-d')){
    delete ext.livery[row.id];delete ext.garage[row.id];
  }
  {
    file.formatVersion=2;
    const copy=readCoupeGarage(parseTransfer(JSON.stringify(file)).save);
    assert.deepEqual(copy,save);
    assert.deepEqual(copy.garage['coupe-s'],DEFAULT_LOADOUT);
    assert.equal(copy.courseBest[track]['coupe-s'],undefined);
  }
  file.save.car=ext.car='unknown-car';
  const fallback=readCoupeGarage(parseTransfer(JSON.stringify(file)).save);
  assert.equal(fallback.car,DEFAULT_CAR);assert.equal(fallback.coins,5000);
  assert.equal(fallback.garage['coupe-d'].paint,'paint-mint');
});
test('registered cars retain paid outfits and lap times across transfers',()=>{
  const save=fresh(),id='coupe-r';
  save.unlocked=['car:'+id];save.livery[id].number=45;
  save.courseBest['boost:drift-park-1']={[id]:60};
  const copy=readCoupeGarage(parseTransfer(createTransfer(packCoupeGarage(save))).save);
  assert.deepEqual(copy,save);
});
test('driver boxes hide in garage and hood, damp head movement within limits and respect reduced motion',()=>{
  const body=new Group(),driver=new Mesh(new BoxGeometry()),head=new Mesh(new BoxGeometry());
  driver.name='Driver';head.name='Driver_Head';body.add(driver);driver.add(head);
  const wheel=new Group();wheel.name='GarageWheel';body.add(wheel);
  driverPose(body,false);assert.equal(driver.visible,false);assert.equal(wheel.visible,true);
  const step=driverPose(body,VEHICLES['coupe-s'].driver),r={steer:2,braking:true};
  step(r,1/60,false,false);assert.ok(driver.visible);assert.equal(wheel.visible,false);
  const roll=head.rotation.z;assert.ok(roll>0&&roll<.1);
  for(let i=0;i<120;i++)step(r,1/60,false,false);
  assert.ok(head.rotation.z>roll&&head.rotation.z<=Math.PI/30);
  assert.ok(head.rotation.x>.08&&head.rotation.x<=Math.PI/36);
  assert.ok(head.rotation.y>.09&&head.rotation.y<=Math.PI/30);
  for(let i=0;i<120;i++)step({steer:-1},1/60,false,false);
  assert.ok(head.rotation.y<-.09&&head.rotation.z<-.09);
  step(r,1/60,true,false);assert.equal(driver.visible,false);assert.equal(wheel.visible,true);
  step(r,1/60,false,true);assert.equal(head.quaternion.w,1);
});

test('a car purchase charges the catalogue price once, or reports the exact shortage',()=>{
  const id='hatch-b',row=VEHICLES[id];
  assert.equal(row.ready,true);assert.equal(row.paint,'#0121D0');
  let save={...fresh(),coins:999};
  const commit=next=>{save=next;};
  assert.deepEqual(purchaseCar(save,row,commit),{ok:false,reason:'funds',missing:1});
  assert.equal(save.car,DEFAULT_CAR);assert.equal(save.coins,999);
  save.coins=1100;
  assert.deepEqual(purchaseCar(save,row,commit),{ok:true,price:1000});
  assert.equal(save.car,id);assert.equal(save.coins,100);
  assert.deepEqual(purchaseCar(save,row,commit),{ok:false,reason:'owned'});
  assert.equal(save.coins,100);assert.deepEqual(save.unlocked,['car:'+id]);
});

for(const id of ids)test(id+' starts blank, keeps explicit zero and can return to no number',()=>{
  let save=fresh();
  assert.equal(save.garage[id].paint,'paint-stock');
  const transfer=()=>readCoupeGarage(parseTransfer(createTransfer(packCoupeGarage(save))).save);
  assert.equal(save.livery[id].wing,'none');
  assert.equal(save.livery[id].sticker,'none');
  assert.equal(save.livery[id].pattern,'solid');
  assert.equal(save.livery[id].number,null);
  const app=createMainGarage({getSave:()=>save,commit:next=>{save=next;}});
  if(!VEHICLES[id].price)app.selectCar(id);
  else assert.equal(app.buyCar(id).ok,true);
  assert.equal(transfer().livery[id].number,null);
  assert.equal(transfer().car,id);
  assert.equal(transfer().garage[id].paint,'paint-stock');
  app.customize({number:0,pattern:'twins'});
  assert.equal(transfer().livery[id].number,0);
  assert.equal(transfer().livery[id].pattern,'twins');
  app.customize({number:null});
  assert.equal(transfer().livery[id].number,null);
  assert.equal(transfer().livery[id].pattern,'twins');
});

test('Supercar offers one bare deck and two fitted wings, including after transfer',()=>{
  let save={...fresh(),coins:5600};
  const app=createMainGarage({getSave:()=>save,commit:next=>{save=next;}});
  app.selectCar('coupe-p');
  assert.equal(save.car,'coupe-p');
  assert.deepEqual(lookOptions(save,'wing').map(o=>o.id),['none','low','lip']);
  const transfer=()=>readCoupeGarage(parseTransfer(createTransfer(packCoupeGarage(save))).save);
  assert.equal(transfer().livery['coupe-p'].wing,'none');
  for(const id of ['low','lip']){
    assert.equal(app.buyCosmetic('wing',id).ok,true);
    assert.equal(transfer().livery['coupe-p'].wing,id);
  }
  app.customize({wing:'none'});
  assert.equal(transfer().livery['coupe-p'].wing,'none');
  assert.equal(transfer().livery['coupe-c'].wing,'none');
});
