import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeSave} from '../dist/garage-core.mjs';
import {readCondition,damageLevel,damagedPlaces,serviceCar,settleCondition} from '../dist/car-service.mjs';
import {createCarWear} from '../dist/car-wear.mjs';
import {createRaceSettlement} from '../dist/race-settlement.mjs';
import {readCoupeGarage,packCoupeGarage} from '../dist/race-coupes/save.mjs';
import {WINGS,cosmeticPrice} from '../dist/race-coupes/customization.mjs';
import {createMainGarage} from '../dist/new-garage-main-state.mjs';
import {repairRoom,serviceControls} from '../dist/studies/garage-mech/garage-mech.mjs';
import {SAVE_KEY,writeLiveSave,readSnapshot,applyImport,prepareImport,prepareReset,applyRestore,prepareRestore,createTransfer,parseTransfer} from '../dist/save-transfer.mjs';

const fresh=(coins=0)=>readCoupeGarage(normalizeSave({version:1,coins}));
const player={id:'player',car:'coupe-c',finished:true,finishTime:59,distance:100};
const order=['player','bot0','bot1','bot2'];
const grid=[player,...order.slice(1).map(id=>({id,finished:false,distance:20}))];
const wreck=()=>readCondition({wear:.7,damage:{front:1,rear:1,left:1,right:1},lost:['wing','mirrorR','mirrorL','splitter']});
function store(){
 const map=new Map();
 return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
}
function olderBuild(storage,change=()=>{}){
 const old=JSON.parse(storage.getItem(SAVE_KEY));
 delete old.cups.garageCoupes.conditions;
 change(old);
 storage.setItem(SAVE_KEY,JSON.stringify(old));
}
function reopen(storage){
 const {raw,save}=readSnapshot(storage);
 writeLiveSave(storage,raw,save);
 return readCoupeGarage(save);
}

test('condition and bill are separate for each car, bounded on import and blank on legacy saves',()=>{
 const save=fresh(),packed=packCoupeGarage(save);
 delete packed.cups.garageCoupes.conditions;
 assert.deepEqual(readCoupeGarage(packed).conditions,fresh().conditions);
 assert.equal(Object.keys(save.conditions).length,9);
 const c=save.conditions['coupe-c'];
 Object.assign(c,wreck(),{due:83});
 assert.equal(damageLevel(save.conditions['coupe-d']),0);
 const copy=readCoupeGarage(parseTransfer(createTransfer(packCoupeGarage(save))).save);
 assert.deepEqual(copy.conditions,save.conditions);
 for(const due of [Infinity,NaN,-5,'23',.1])assert.equal(readCondition({...c,due}).due,0);
 assert.equal(readCondition({due:40}).due,0);
});

test('settlement caps new work at 30% of placement alone, neither medal nor cup inflates it',()=>{
 const save=fresh();
 save.cups.runs.rookie={token:'first',rounds:[order,order]};
 const race=createRaceSettlement('geometry-braking-1',{medals:true,courseKey:'braking',difficulty:'rookie',cupRound:{id:'rookie',index:2,token:'first'}});
 assert.equal(race.finish(save,{...player,finished:false},grid,59,wreck()),null);
 assert.deepEqual(save.conditions,fresh().conditions);
 const result=race.finish(save,player,grid,59,wreck());
 assert.equal(result.basePrize,400);
 assert.equal(result.medal.bonus,700);
 assert.equal(result.cup.bonus,500);
 assert.equal(save.coins,1600);
 assert.equal(result.service.fee,120);
 assert.equal(race.finish(save,player,grid,59,wreck()),null);
 assert.equal(save.conditions[save.car].due,120);
 assert.equal(settleCondition(save,save.car,wreck(),400).fee,0);
 assert.equal(save.conditions[save.car].due,120);
 assert.equal(settleCondition(fresh(),save.car,wreck(),41).fee,12);
});

test('the next cup round starts in the last saved condition and may be repaired between rounds',()=>{
 let save=fresh();
 save.cups.runs.gt={token:'new',rounds:[]};
 const car=save.car,drive=createCarWear({read:id=>save.conditions[id]});
 for(const [index,courseKey] of ['tour','rhythm','circuit'].entries()){
  const entry={config:{engine:100,maxSpeed:100}};
  drive.begin(car,entry,null,false);
  assert.equal(entry.config.engine<100,index===1);
  if(index<2)drive.step(1,{id:'player',speed:33,heading:0},[{id:'player',closing:14,deltaX:0,deltaZ:-1}]);
  const race=createRaceSettlement(courseKey,{courseKey,cupRound:{id:'gt',index,token:'new'}});
  const out=race.finish(save,player,grid,59,drive.of(car));
  drive.end();
  assert.ok(out.cup);
  save=readCoupeGarage(parseTransfer(createTransfer(packCoupeGarage(save))).save);
  if(index===0)assert.equal(save.conditions[car].due,33);
  if(index===1){
   assert.equal(save.conditions[car].due,56);
   assert.ok(serviceCar(save,'repair',n=>{save=n;}).ok);
  }
 }
 assert.equal(save.cups.runs.gt.rounds.length,3);
 assert.equal(save.conditions[car].due,0);
});

test('restarting rolls back the current lap only, and a car without a wing cannot lose one',()=>{
 const save=fresh(),id=save.car,c=save.conditions[id]=readCondition({wear:.2,damage:{left:.2},due:20});
 const drive=createCarWear({read:key=>save.conditions[key]});
 const start=()=>drive.begin(id,{config:{engine:100,maxSpeed:100}},null,false);
 start();
 for(let i=0;i<10;i++)drive.step(1,{id:'player',speed:50,heading:0},[{id:'player',closing:16,deltaX:0,deltaZ:1}]);
 assert.ok(drive.of(id).damage.rear>.9);
 assert.deepEqual(drive.of(id).lost,[]);
 drive.end();start();
 assert.equal(drive.of(id).wear,.2);
 assert.equal(drive.of(id).damage.rear,0);
 assert.equal(c.due,20);
});

test('the garage washes dirt only and spends the displayed amount once or reports the gap',()=>{
 let save=fresh(33);
 const car=save.car;save.conditions[car]={...wreck(),due:50};
 const app=createMainGarage({getSave:()=>save,commit:next=>{save=next;}});
 assert.match(serviceControls(save),/data-value="repair"/);
 assert.match(repairRoom(save),/<button class="primary" data-action="repair" disabled>모두 고치기 50 C · 17 C 부족/);
 assert.deepEqual(app.service('repair'),{ok:false,reason:'funds',missing:17});
 assert.equal(app.service('wash').price,0);
 assert.equal(app.service('wash').ok,false);
 assert.deepEqual(save.conditions[car],{...wreck(),due:50,wear:0});
 assert.equal(save.coins,33);
 assert.doesNotMatch(serviceControls(save),/data-action="wash"/);
 save.coins=52;save.conditions[car].wear=.4;
 assert.equal(serviceCar(save,'repair',()=>false).reason,'storage');
 assert.equal(save.coins,52);
 assert.equal(app.service('repair').price,50);
 assert.equal(app.service('repair').ok,false);
 assert.equal(save.coins,2);
 assert.deepEqual(save.conditions[car],readCondition({wear:.4}));
 assert.doesNotMatch(serviceControls(save),/data-value="repair"/);
 assert.doesNotMatch(repairRoom(save),/data-action="repair"/);
});

test('mending side by side costs exactly the whole bill, in any order, and leaves the other sides as they were',()=>{
 const sides=['front','rear','left','right'];
 let seed=7;const random=()=>(seed=seed*16807%2147483647)/2147483647;
 for(let round=0;round<400;round++){
  let save=fresh(1000);const car=save.car;
  const damage=Object.fromEntries(sides.map(side=>[side,random()<.3?0:random()]));
  const lost=['mirrorL','mirrorR','splitter','wing'].filter(()=>random()<.4);
  const whole=save.conditions[car]=readCondition({wear:.3,damage,lost,due:Math.floor(random()*240)});
  const places=damagedPlaces(whole);
  assert.equal(places.reduce((sum,place)=>sum+place.price,0),whole.due);
  assert.ok(places.every(place=>place.price>=0&&place.label));
  for(const {side} of places.sort(()=>random()-.5)){
   const before=save.conditions[car],coins=save.coins,price=damagedPlaces(before).find(place=>place.side===side).price;
   assert.ok(serviceCar(save,'repair',next=>{save=next;},side).ok);
   const after=save.conditions[car];
   assert.equal(coins-save.coins,price);
   assert.equal(after.due,before.due-price);
   assert.equal(after.wear,.3);
   for(const other of sides)assert.equal(after.damage[other],other===side?0:before.damage[other]);
   assert.ok(!damagedPlaces(after).some(place=>place.side===side));
   assert.equal(serviceCar(save,'repair',()=>{},side).reason,'clean');
  }
  assert.equal(save.coins,1000-whole.due);
  assert.equal(damageLevel(save.conditions[car]),0);
 }
});

test('one side can be mended when the whole bill is out of reach',()=>{
 let save=fresh(20);const car=save.car;
 save.conditions[car]=readCondition({damage:{front:1,left:.1},due:44});
 const commit=next=>{save=next;};
 assert.equal(serviceCar(save,'repair',commit).reason,'funds');
 assert.equal(serviceCar(save,'repair',commit,'front').reason,'funds');
 assert.equal(serviceCar(save,'repair',commit,'roof').ok,false);
 assert.equal(serviceCar(save,'repair',commit,'left').price,4);
 assert.deepEqual([save.coins,save.conditions[car].due],[16,40]);
});

test('public rewrites can advance progress without rolling back ownership or crediting money',()=>{
 let save=fresh(2000);
 const storage=store(),app=createMainGarage({getSave:()=>save,commit:n=>{save=n;}});
 assert.ok(app.buyCar('hatch-b').ok);
 save.conditions[save.car]={...wreck(),due:19};
 writeLiveSave(storage,null,packCoupeGarage(save));
 olderBuild(storage,old=>{old.races++;old.coins+=40;});
 save=reopen(storage);
 assert.equal(save.coins,1040);
 assert.deepEqual(save.unlocked,['car:hatch-b']);
 assert.deepEqual(save.conditions[save.car],{...wreck(),due:19});
 assert.ok(app.service('repair').ok);
 writeLiveSave(storage,storage.getItem(SAVE_KEY),packCoupeGarage(save));
 olderBuild(storage);save=reopen(storage);
 assert.equal(save.coins,1021);
 assert.equal(save.conditions[save.car].due,0);
 assert.equal(app.service('repair').ok,false);
});

test('reset, import and restoration each replace the condition receipt, even at equal progress',()=>{
 const storage=store(),a=fresh(30),b=fresh(30);
 a.conditions[a.car]={...wreck(),due:40};
 b.conditions[b.car].wear=.3;
 writeLiveSave(storage,null,packCoupeGarage(a));
 olderBuild(storage);
 applyImport(storage,prepareImport(storage,createTransfer(packCoupeGarage(b))));
 olderBuild(storage);assert.deepEqual(reopen(storage).conditions,b.conditions);
 applyRestore(storage,prepareRestore(storage));
 olderBuild(storage);assert.deepEqual(reopen(storage).conditions,a.conditions);
 applyImport(storage,prepareReset(storage));
 const empty=readSnapshot(storage);
 writeLiveSave(storage,empty.raw,packCoupeGarage(readCoupeGarage(empty.save)));
 olderBuild(storage);assert.deepEqual(reopen(storage).conditions,fresh().conditions);
 applyRestore(storage,prepareRestore(storage));
 assert.deepEqual(reopen(storage).conditions,a.conditions);
});

test('seeded prize, purchase and repair ledger balances across saves, nine cars, and repeated taps',()=>{
 let seed=7391,save=fresh(20000),ledger=save.coins;
 const rand=n=>{seed=(1664525*seed+1013904223)>>>0;return Math.floor(seed/2**32*n);};
 const app=createMainGarage({getSave:()=>save,commit:n=>{save=n;}});
 const ids=Object.keys(save.conditions),storage=store();
 let raw=null;
 for(let i=0;i<1000;i++){
  const id=ids[rand(ids.length)];
  const buy=app.buyCar(id);
  if(buy.ok)ledger-=buy.price;
  app.selectCar(id);
  const car=save.car,c=save.conditions[car];
  switch(rand(5)){
   case 0:case 1:{
    const before=c.due,after=structuredClone(c);
    after.wear=Math.min(1,c.wear+.05);
    const side=['left','front','right','rear'][rand(4)];
    after.damage[side]=Math.min(1,c.damage[side]+rand(80)/100);
    const mine={...player,car};
    const result=createRaceSettlement('city-geometry-1',{difficulty:'rookie'}).finish(save,mine,[mine,...grid.slice(1)],59,after);
    assert.ok(result.service.fee>=0&&result.service.fee<=120);
    assert.equal(save.conditions[car].due,before+result.service.fee);
    ledger+=400;break;
   }
   case 2:if(app.service('repair').ok){ledger-=c.due;assert.equal(app.service('repair').ok,false);}break;
   case 3:app.service('wash');break;
   case 4:raw=writeLiveSave(storage,raw,packCoupeGarage(save));olderBuild(storage);
    save=reopen(storage);raw=storage.getItem(SAVE_KEY);break;
  }
  assert.equal(save.coins,ledger,'step '+i);
  assert.ok(ledger>=0);
 }
 assert.equal(save.unlocked.filter(x=>x.startsWith('car:')).length,6);
});

test('choosing another wing replaces a torn one; the crash still has to be paid and nothing else heals',()=>{
 let save=fresh();save.coins=2000;
 const app=createMainGarage({getSave:()=>save,commit:n=>{save=n;}}),car=save.car;
 const hurt={wear:.4,damage:{front:.2,rear:.9,left:0,right:0},lost:['mirrorL','wing'],due:60};
 save.conditions[car]=readCondition(hurt);
 app.customize({number:7});
 assert.ok(save.conditions[car].lost.includes('wing'),'another look leaves the wing off');
 const id=Object.keys(WINGS[car]).find(id=>cosmeticPrice('wing',id)>0),coins=save.coins;
 const bought=app.buyCosmetic('wing',id);
 assert.ok(bought.ok);assert.equal(save.coins,coins-bought.price);
 assert.equal(save.livery[car].wing,id);
 assert.deepEqual(save.conditions[car],{...readCondition(hurt),lost:['mirrorL']});
 save.conditions[car]=readCondition(hurt);
 app.customize({wing:'none'});app.customize({wing:id});
 assert.deepEqual(save.conditions[car].lost,['mirrorL']);assert.equal(save.conditions[car].due,60);
});
