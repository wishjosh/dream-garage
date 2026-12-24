import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {SIDES,PIECES,LOOSE,createCondition,addDistance,addHit,struckSides,pace,isNew} from '../dist/car-condition.mjs';
import {createCarWear,readWearQuery,soilOf} from '../dist/car-wear.mjs';
import * as T from '../dist/vendor/three.module.js';
import {drawWearSheet,findPieces,createWearLook,LAMP_BREAKS} from '../dist/race-coupes/wear-look.mjs';
import {VEHICLES,ACTIVE_CARS} from '../dist/race-coupes/catalog.mjs';
import {roadRig} from '../dist/race-coupes/rig.mjs';
import {RACE_COURSES,BOOST_COURSES} from '../dist/race-courses.mjs';
import {RacePhysics} from '../dist/course-race-physics.mjs';
import {makeRacer} from '../dist/race-core.mjs';
import {GLTFLoader} from '../dist/vendor/GLTFLoader.js';

// A push on the car, given in its own directions: forward and to its left (+x).
const push=(forward,left,heading,closing,id='me')=>({id,closing,
  deltaX:left*Math.cos(heading)+forward*Math.sin(heading),deltaZ:-left*Math.sin(heading)+forward*Math.cos(heading)});

test('the condition is one plain object that survives saving, and refuses broken values',()=>{
  const c=createCondition({wear:.4,damage:{front:.5,left:2,rear:'x'},lost:['wing','engine']});
  assert.deepEqual(c,{wear:.4,damage:{front:.5,rear:0,left:1,right:0},lost:['wing']});
  assert.deepEqual(createCondition(JSON.parse(JSON.stringify(c))),c);
  for(const raw of [undefined,null,7,{damage:null,lost:'wing'}])assert.ok(isNew(createCondition(raw)));
});

test('nine races make a car look about half used, and it never passes full',()=>{
  const c=createCondition(),laps=[...RACE_COURSES,BOOST_COURSES.at(-1)].map(course=>course.create().length);
  const mean=laps.reduce((a,b)=>a+b)/laps.length;
  for(let race=0;race<9;race++)addDistance(c,mean);
  assert.ok(c.wear>.4&&c.wear<.6,c.wear);
  addDistance(c,-500);addDistance(c,NaN);
  assert.ok(c.wear>.4&&c.wear<.6);
  addDistance(c,1e9);assert.equal(c.wear,1);
});

test('a knock marks the side it came from, whatever way the car faces',()=>{
  for(const heading of [0,.8,2.5,-1.9]){
    for(const [side,forward,left] of [['front',-1,0],['rear',1,0],['left',0,-1],['right',0,1]]){
      const struck=struckSides(push(forward,left,heading,5),heading);
      for(const other of SIDES)assert.ok(Math.abs(struck[other]-(other===side?1:0))<1e-9,side+' '+other);
    }
  }
  assert.deepEqual(struckSides({deltaX:0,deltaZ:0},1),{front:0,rear:0,left:0,right:0});
});

test('rubbing only scratches, one crash shows, and pieces come off after several hard ones',()=>{
  const rub=createCondition();
  for(let i=0;i<500;i++)assert.deepEqual(addHit(rub,push(0,-1,1.2,1.4),1.2),[]);
  assert.ok(rub.damage.left>.1&&rub.damage.left<.22,rub.damage.left);
  const crash=createCondition();
  addHit(crash,push(-1,0,.3,14),.3);
  assert.ok(crash.damage.front>.25&&crash.damage.front<LOOSE.splitter[0]);
  assert.deepEqual([crash.damage.rear,crash.damage.left,crash.damage.right,crash.lost.length],[0,0,0,0]);
  let torn=[];
  for(let i=0;i<12&&!torn.length;i++)torn=addHit(crash,push(-1,0,.3,14),.3);
  assert.deepEqual(torn,['splitter']);
  assert.deepEqual(addHit(crash,push(-1,0,.3,14),.3),[]);
  assert.ok(crash.damage.front<=1);
});

test('a battered car loses under three per cent of a lap and steers and brakes as before',()=>{
  const course=RACE_COURSES.find(c=>c.key==='tour');
  const lap=harm=>{
    const track=course.create(),racer=makeRacer(track,{car:'hatch-w'});
    const physics=new RacePhysics(track,[racer],{'hatch-w':roadRig},{playerTuning:VEHICLES['hatch-w'].traits}),[entry]=physics.entries;
    const before={...entry.config};
    createCarWear({start:{damage:{front:harm,rear:harm,left:harm,right:harm}}}).begin('hatch-w',entry,null);
    const changed=Object.keys(before).filter(key=>before[key]!==entry.config[key]);
    let time=0;
    while(racer.distance<track.length&&time<140){
      const guide=physics.route(entry);
      physics.step(1/60,{steer:guide.steer,throttle:guide.throttle,brake:guide.brake,wheelCommand:true},true);time+=1/60;
    }
    return {time,changed};
  };
  const fresh=lap(0),wreck=lap(1);
  assert.deepEqual(fresh.changed,[]);
  assert.deepEqual(wreck.changed.sort(),['engine','maxSpeed']);
  assert.ok(fresh.time<140&&wreck.time<fresh.time*1.03,`${fresh.time} ${wreck.time}`);
  assert.deepEqual(pace(createCondition()),{force:1,maxSpeed:1});
});

test('only the check address overrides the starting condition, and a race feeds the owned car alone',()=>{
  const read=text=>readWearQuery(new URLSearchParams(text));
  assert.equal(read(''),null);
  assert.equal(read('wear=full'),null);
  assert.equal(read('qa=1'),null);
  assert.equal(read('qa=1&wear=new').rate,1);
  const {start,rate}=read('qa=1&wear=.3,.1,.2,.3,.4&wear-rate=9');
  assert.equal(rate,9);
  const wear=createCarWear({start,rate}),torn=[];
  assert.deepEqual(wear.of('coupe-c').damage,{front:.1,rear:.2,left:.3,right:.4});
  wear.step(1,{id:'me',speed:40,heading:0},[]);
  assert.equal(wear.of('coupe-c').wear,.3);
  const entry={config:{engine:100,maxSpeed:50}},look={tear:id=>torn.push(id),update(){}};
  wear.begin('coupe-c',entry,look);
  wear.step(1,{id:'me',speed:40,heading:0},[push(-1,0,0,20,'bot0')]);
  assert.equal(wear.of('coupe-c').damage.front,.1);
  assert.ok(wear.of('coupe-c').wear>.3);
  const engine=entry.config.engine;
  for(let i=0;i<9;i++)wear.step(0,{id:'me',speed:40,heading:0},[push(1,0,0,20)]);
  assert.deepEqual(torn,['wing']);
  assert.ok(entry.config.engine<engine);
  // The damage never piles up on the slowed values.
  wear.begin('coupe-c',{config:{engine:100,maxSpeed:50}},look);
  assert.equal(wear.snapshot().pace.force*100,entry.config.engine);
  assert.equal(wear.of('hatch-w').damage.rear,.2);
});

test('every course has its own dried earth',()=>{
  const soils=[...RACE_COURSES,...BOOST_COURSES].map(course=>soilOf(course.key));
  assert.equal(new Set(soils).size,new Set([...RACE_COURSES,...BOOST_COURSES].map(course=>course.key)).size);
  for(const soil of soils)assert.match(soil,/^#[0-9a-f]{6}$/);
});

test('the shared picture is always the same and fills all four channels',()=>{
  const sheet=drawWearSheet();
  assert.equal(sheet.length,256*256*4);
  assert.deepEqual(sheet,drawWearSheet());
  for(let channel=0;channel<4;channel++){
    let low=255,high=0;
    for(let i=channel;i<sheet.length;i+=4){low=Math.min(low,sheet[i]);high=Math.max(high,sheet[i]);}
    assert.ok(low<12&&high>240,`${channel}: ${low}-${high}`);
  }
});

test('mirrors and splitter are found in the same place near and far',async()=>{
  for(const car of ACTIVE_CARS){
    const fits=await Promise.all(['near','far'].map(async lod=>{
      const bytes=await readFile(new URL(`../dist/assets/race-coupes/${VEHICLES[car].file}-${lod}.glb`,import.meta.url));
      const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
      scene.updateMatrixWorld(true);
      const body=scene.getObjectByName('Body'),wheels=['FL','FR','RL','RR'].map(id=>scene.getObjectByName('Wheel_'+id));
      const fit=findPieces({body,wheels}),tags=new Set();
      scene.traverse(mesh=>{if(mesh.isMesh&&mesh.geometry.attributes.carPart)for(const tag of mesh.geometry.attributes.carPart.array)tags.add(tag);});
      assert.deepEqual([...tags].sort(),body.getObjectByName('StockWing')?[0,1,2,3,4,5]:[0,1,2,3,4]);
      return fit;
    }));
    for(const piece of Object.keys(PIECES).filter(id=>id!=='wing')){
      const [near,far]=fits.map(fit=>fit.pieces[piece]);
      assert.ok(near&&far,car+' '+piece);
      assert.ok(near.min.distanceTo(far.min)<.04&&near.max.distanceTo(far.max)<.04,car+' '+piece);
    }
    const {mirrorL,mirrorR}=fits[0].pieces;
    assert.ok(mirrorL.min.x>0&&mirrorR.max.x<0);
    // Upright vanes stand on the splitter of three cars, and come off with it.
    assert.equal(fits[0].pieces.splitter.max.y>.2,['coupe-d','coupe-s','hatch-b'].includes(car),car);
  }
});

test('only a wreck changes the outline, and one tail lamp always works',async()=>{
  const bytes=await readFile(new URL('../dist/assets/race-coupes/c-far.glb',import.meta.url));
  const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  scene.updateMatrixWorld(true);
  const master={body:scene.getObjectByName('Body'),wheels:['FL','FR','RL','RR'].map(id=>scene.getObjectByName('Wheel_'+id))};
  const plain=()=>new T.MeshStandardMaterial(),lamp=new T.MeshBasicMaterial();
  const look=createWearLook({master,condition:createCondition(),soil:soilOf('tour'),pipes:[0,0,0],paint:plain(),finish:plain(),lamp});
  const shape=damage=>{look.show(createCondition({damage}));return look.uniforms.carBroken.value.toArray();};
  assert.deepEqual(shape({front:.34,rear:.34,left:.34,right:.34}),[0,0,0,0]);
  assert.equal(look.lampOut,false);
  const [corner,bumper,lampOut,nose]=shape({front:.92,rear:.80,left:.90,right:.62});
  assert.ok(corner>.7&&bumper>.7&&lampOut===1&&nose>.9);
  assert.ok(look.lampOut&&LAMP_BREAKS>.5);
  // A car hit on the nose alone still looks wrecked from behind, where its driver sits.
  assert.ok(shape({front:.95})[1]>.6);
  // The dark part ends short of the middle, so the left lamp shines whatever happens.
  const shader={uniforms:{},vertexShader:T.ShaderLib.basic.vertexShader,fragmentShader:'float tailDistance(){return 0.;}'+T.ShaderLib.basic.fragmentShader};
  lamp.onBeforeCompile(shader,null);
  const [,edge,a,b]=shader.fragmentShader.match(/step\(p\.x,(-[.\d]+)\+([.\d]+)\*sin\(p\.y\*70\.\)\+([.\d]+)\*sin/).map(Number);
  assert.ok(edge+a+b<0);
  assert.match(shader.fragmentShader,/lampOut\(panel\)/);
});
