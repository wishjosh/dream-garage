import {RacePhysics} from '../dist/course-race-physics.mjs';
import {RacePhysics as Hills} from '../dist/studies/circuit-elevation/physics.mjs';
import {CIRCUIT_LAYOUT} from '../dist/circuit-course.mjs';
import {raceCourse} from '../dist/race-courses.mjs';
import {roadRig} from '../dist/race-coupes/rig.mjs';
import {makeRacer,nearestTrack,finishRacer} from '../dist/race-core.mjs';
import {prepareCrash} from '../dist/crash-review.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Vec3} from '../dist/vendor/cannon-es.js';
import {CRASH,impactType} from '../dist/rollover.mjs';
import {normalizeSave} from '../dist/garage-core.mjs';
import {readCoupeGarage} from '../dist/race-coupes/save.mjs';
import {createRaceSettlement} from '../dist/race-settlement.mjs';
import {createDriftEffects} from '../dist/drift-boost-visuals.mjs';
import {addHit,createCondition} from '../dist/car-condition.mjs';
import {settleCondition} from '../dist/car-service.mjs';
import {createCarWear,soilOf} from '../dist/car-wear.mjs';
import {createArcade} from '../dist/drift-boost.mjs';
import {terrainHeight} from '../dist/studies/circuit-elevation/terrain.mjs';
import {crashView} from '../dist/crash-view.mjs';
import * as T from '../dist/vendor/three.module.js';

const dt=1/120;
function race(key='tour',cars=2,car='coupe-c'){
 const t=raceCourse(key).create();
 const grid=Array.from({length:cars},(_,i)=>makeRacer(t,{id:i?'bot'+(i-1):'player',car,s:7*i}));
 const Type=key==='circuit'?Hills:RacePhysics;
 const p=new Type(t,grid,{[car]:roadRig},{autoRecovery:true,raceRecovery:true,...CIRCUIT_LAYOUT});
 if(key==='park')createArcade(p);
 return p;
}
test('a glance, a slow spin, a head-on collision or steering alone cannot launch a car',()=>{
 assert.equal(impactType(80,6,8,.8),null);
 assert.equal(impactType(32,30,30,.8),null);
 assert.equal(impactType(58,52,47,.2),null);
 assert.equal(impactType(58,30,2,.8),null);
 assert.equal(impactType(58,22,11,.8),'launch');
 assert.equal(impactType(58,36,19,.8),'roll');
 const p=race('tour',1);
 const e=p.entries[0];
 Object.assign(e.s,{u:48,v:17});
 for(let i=0;i<15;i++)p.step(dt,{left:true,drift:true});
 assert.equal(e.r.crash,undefined);
});

for(const key of ['tour','rhythm','circuit','braking','marina','park']){
 test(key+': wall or kerb, shallow launch and pair resolve with all eight corners clear',()=>{
  for(const kind of ['roll','launch','pair']){
   const p=race(key),count=p.world.bodies.length;
   prepareCrash(p,kind);
   const hits=[],upsideDown=new Set();
   let ended=false,maxHeight=0;
   for(let i=0;i<440;i++){
    const result=p.step(dt,{});
    hits.push(...result.hits.filter(h=>h.crash));
    for(const e of p.entries){
     if(!e.r.crash)continue;
     const b=e.body,h=b.shapes[0].halfExtents;
     if(1-2*(b.quaternion.x**2+b.quaternion.z**2)<0)upsideDown.add(e.index);
     assert.ok(e.r.crash.age*p.lapFactor<3.5);
     maxHeight=Math.max(maxHeight,b.position.y-e.r.crash.floor);
     for(let k=0;k<8;k++){
      const c=b.pointToWorldFrame(new Vec3(k&1?h.x:-h.x,k&2?h.y:-h.y,k&4?h.z:-h.z));
      assert.ok(c.y>=(key==='circuit'?terrainHeight(c.x,c.z):0)-.001,key+' below road');
      if(p.rails)assert.ok(nearestTrack(p.track,c.x,c.z).distance<8.59,key+' beyond barrier');
     }
    }
    if(hits.length&&!p.entries.some(e=>e.flight)){ended=true;break;}
   }
   assert.ok(ended,key+' '+kind);
   assert.ok(maxHeight>1.4);
   assert.equal(hits.length,kind==='pair'?2:1);
   assert.equal(hits[0].crash,kind==='launch'?'launch':'roll');
   if(kind!=='launch')assert.ok(upsideDown.has(0));
   assert.equal(p.world.bodies.length,count);
   for(const e of p.entries){
    assert.ok(nearestTrack(p.track,e.s.x,e.s.z).distance<8.5);
    assert.equal(e.body.linearFactor.y,0);
    assert.equal(e.body.angularFactor.x,0);
   }
   p.dispose();
  }
 });
}
test('flying across the finish credits one cup round and caps the repair, finished cars stay down',()=>{
 const p=race('tour',4),me=p.entries[0],track=p.track,car=me.r.car;
 const save=readCoupeGarage(normalizeSave(null)),wear=createCarWear();
 save.cups.runs.rookie={token:'first',rounds:[]};
 const settle=createRaceSettlement('city-geometry-1',{courseKey:'tour',cupRound:{id:'rookie',index:0,token:'first'}});
 wear.begin(car,me,null);
 prepareCrash(p,'roll',track.length-25);
 for(let i=0;i<200;i++){
  const result=p.step(dt,{});
  wear.step(dt,me.r,result.hits);
  if(finishRacer(me.r,track,p.time))break;
 }
 assert.ok(me.r.finished&&me.r.crash);
 const c=wear.of(car);
 assert.ok(Math.max(...Object.values(c.damage))>=.65);
 const finish=()=>settle.finish(save,me.r,p.racers,p.time,c);
 const result=finish();
 assert.ok(result.service.fee>0&&result.service.fee<=.3*result.basePrize);
 assert.equal(finish(),null);assert.equal(save.cups.runs.rookie.rounds.length,1);
 const next=race('tour',1);
 prepareCrash(next,'roll');next.entries[0].r.finished=true;
 for(let i=0;i<100;i++)assert.equal(next.step(dt,{}).hits.some(h=>h.crash),false);
});
test('returning on wheels gives control and temporary immunity against following cars',()=>{
 const p=race(),[e,bot]=p.entries;
 prepareCrash(p,'launch');
 for(let i=0;i<400&&!e.protectedUntil;i++)p.step(dt,{});
 assert.ok(e.protectedUntil>p.time&&e.r.speed>12);
 Object.assign(bot.s,{x:e.s.x,z:e.s.z-3,heading:e.s.heading,u:55});
 for(let i=0;i<10;i++)assert.ok(!p.step(dt,{throttle:true}).hits.some(h=>h.kind==='car'));
 assert.equal(e.body.collisionFilterMask,1);
 assert.equal(e.flight,null);
 for(let i=0;i<200;i++)p.step(dt,{});
 assert.equal(e.body.collisionFilterMask,3);
 assert.ok(CRASH.timeout*1.045<3.5);
});
test('hood view stays level during a speedster roll and the same paused pose is stable',()=>{
 const p=race('tour',1,'coupe-s'),me=p.entries[0],view=crashView();
 prepareCrash(p,'roll');
 const cam=new T.PerspectiveCamera(65,2);
 cam.position.set(me.r.x,me.r.y+1,me.r.z+1);
 view.blend(cam,me.r,0,true);
 for(let i=0;i<130;i++){
  p.step(dt,{});
  if(!me.r.crash)continue;
  view.follow(cam,me.r,true,true);
  const pos=cam.position.toArray(),q=me.r.quaternion;
  assert.ok(Math.abs(new T.Vector3(1,0,0).applyQuaternion(cam.quaternion).y)<1e-8);
  p.sync(me,false);view.follow(cam,me.r,true,true);
  assert.deepEqual(cam.position.toArray(),pos);assert.deepEqual(me.r.quaternion,q);
  assert.equal(p.recover(me.r),false);
 }
 assert.ok(view.outside);
 view.reset();assert.equal(view.outside,false);
 p.dispose();assert.equal(p.world.bodies.length,0);
 const restart=race('tour',1,'coupe-s');
 assert.equal(restart.entries[0].r.crash,undefined);assert.equal(restart.time,0);
});

test('no contact: enabling crash checks preserves every fixed-step road state and time',()=>{
 const old=race('tour',2),current=race('tour',2);
 old.crashes=false;
 for(let i=0;i<360;i++){
  const command={throttle:true,steer:.08*Math.sin(i/40)};
  const a=old.step(dt,command),b=current.step(dt,command);
  assert.equal(a.raceSeconds,b.raceSeconds);
  assert.deepEqual(old.entries[0].s,current.entries[0].s);
  assert.equal(current.entries[0].r.distance,old.entries[0].r.distance);
  assert.ok(!current.entries[0].flight);
 }
});

test('rolling records each new panel at contact once, a wheels-first landing remains light',()=>{
 for(const kind of ['roll','launch','pair']){
  const p=race(),me=p.entries[0],wear=createCarWear(),torn=[],contacts=[];
  prepareCrash(p,kind);
  wear.begin(me.r.car,me,{tear:id=>torn.push(id)},false);
  for(let i=0;i<320&&!me.protectedUntil;i++){
   const {hits}=p.step(dt,{});
   wear.step(dt,me.r,hits);
   contacts.push(...hits.filter(h=>h.kind==='ground'&&h.id===me.r.id));
  }
  assert.ok(contacts.length>0);
  const car=wear.of(me.r.car);
  assert.ok(!car.lost.includes('wing')&&!torn.includes('wing'));
  if(kind==='launch'){
   assert.ok(car.damage.rear<.05&&car.damage.right<.05);
   assert.ok(contacts.every(h=>!h.scrape));
  }else{
   assert.ok(car.damage.rear>.62&&car.damage.right>.8);
   assert.ok(contacts.some(h=>h.scrape&&!h.scrape.dirt));
   assert.equal(contacts.filter(h=>h.struck.rear).length,1);
  }
  if(kind==='roll'){
   const save=readCoupeGarage(normalizeSave(null));
   assert.equal(settleCondition(save,me.r.car,car,40).fee,12);
   assert.equal(contacts.filter(h=>h.struck.right).length,1);
  }
  p.dispose();
 }
});

test('ground damage follows the struck panel and closing speed, never the other car',()=>{
 const hit={id:'bot0',kind:'ground',struck:{rear:1},closing:11};
 const wear=createCarWear();
 wear.begin('coupe-c',{config:{engine:100,maxSpeed:55}},null);
 wear.step(dt,{id:'player'},[hit]);
 assert.deepEqual(wear.of('coupe-c'),createCondition());
 const a=createCondition(),b=createCondition();
 addHit(a,{...hit,closing:3},0);
 assert.deepEqual(addHit(b,hit,Math.PI),['wing']);
 assert.ok(a.damage.rear>0&&a.damage.rear<b.damage.rear);
 assert.deepEqual(b.damage,{front:0,rear:1,left:0,right:0});
});

test('scrapes reuse smoke points, shrink in reduced motion and clear on pause or reset',()=>{
 const scene=new T.Scene(),effects=createDriftEffects(scene),points=scene.children[0];
 const step=dt=>effects.step(dt,{racer:{},height:390});
 const count=()=>Array.from(points.geometry.attributes.look.array).filter((x,i)=>i%3===1&&x>0).length;
 for(const dirt of [false,true]){
  const at=new T.Vector3(1,.05,2),soil=soilOf('circuit');
  effects.scrape({at,dirt},soil,false);step(dt);
  const normal=count();
  assert.equal(normal,dirt?4:9);
  if(dirt)assert.ok(points.material.uniforms.soil.value.equals(new T.Color(soil).convertLinearToSRGB()));
  effects.clearScrapes();assert.equal(count(),0);assert.equal(points.visible,false);
  effects.scrape({at,dirt},soil,true);step(dt);assert.ok(count()>0&&count()<normal);
  step(.4);assert.equal(points.visible,false);
  effects.scrape({at,dirt},soil,false);step(dt);effects.reset();assert.equal(points.visible,false);
 }
 assert.equal(scene.children.length,1);
});
