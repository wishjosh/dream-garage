import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from '../dist/vendor/three.module.js';
import {createCourseLight,lightView,mirrorGlass,shadowMaterial} from '../dist/race-coupes/car-light.mjs';
import {addClearcoat} from '../dist/race-coupes/clearcoat.mjs';
import {teamMaterial} from '../dist/race-coupes/livery.mjs';
import {RACE_COURSES,BOOST_COURSES} from '../dist/race-courses.mjs';

const source=name=>readFile(new URL('../dist/'+name,import.meta.url),'utf8');
const standard=()=>({uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader});

test('every course is seen from its own spot on the lap, and only the rainy night changes it',async()=>{
  const table=await source('race-coupes/car-light.mjs');
  for(const {key} of [...RACE_COURSES,...BOOST_COURSES]){
    assert.match(table,new RegExp(`[{,]${key}:\\[`),key+' would borrow the light of another course');
    const [share,strength,roadside]=lightView(key,false);
    assert.ok(share>=0&&share<1&&strength>0&&strength<2&&roadside>0&&roadside<.4);
    if(key!=='marina')assert.deepEqual(lightView(key,true),lightView(key,false));
  }
  assert.notDeepEqual(lightView('marina',true),lightView('marina',false));
  assert.equal(lightView('marina',true)[2],0);
});

test('lacquer and glass find their places in the shaders of this three.js version',()=>{
  const shader=standard(),plain=shader.fragmentShader;
  addClearcoat(shader);
  assert.notEqual(shader.fragmentShader,plain);
  assert.match(shader.fragmentShader,/vec4 mirrored\(/);
  assert.equal(shader.uniforms.roadside.value,0,'nothing stands beside the road until a course says so');
  const glass=new T.MeshStandardMaterial({name:'Glass'}),key=glass.customProgramCacheKey();
  mirrorGlass(glass);
  assert.notEqual(glass.customProgramCacheKey(),key);
  const drawn=standard();
  glass.onBeforeCompile(drawn,null);
  assert.match(drawn.fragmentShader,/vec4 pane=/);
});

test('paint takes its light from the place, with no lamp of its own',async()=>{
  const paint=await source('race-coupes/livery.mjs');
  for(const old of ['paintSky','whitePaint','emissive'])assert.ok(!paint.includes(old),old);
  for(const chunk of ['#include <opaque_fragment>','#include <tonemapping_fragment>','#include <color_fragment>'])assert.ok(T.ShaderLib.standard.fragmentShader.includes(chunk),chunk);
});

test('the garage shows the paint of the road, with light from the walls at the foot of the doors',()=>{
  const team={number:7,base:'#ff6a00',accent:'#172937',trim:'#ffffff',pattern:'solid'},places={doorY:.6,hoodZ:1.2,roofZ:-.2,roofY:1,stickerY:.8,doorZ:0};
  const marks={texture:null,centers:[],frames:[],tiles:[],legacy:null};
  const drawn=fill=>{const material=teamMaterial(team,places,null,fill,marks),shader=standard();material.onBeforeCompile(shader,null);return {code:shader.fragmentShader,key:material.customProgramCacheKey()};};
  const garage=drawn(undefined),road=drawn({value:new T.Vector3(1,1,1)});
  const walls=/const float WALLS=([.\d]+);/;
  assert.ok(Number(garage.code.match(walls)[1])>0);
  assert.equal(Number(road.code.match(walls)[1]),0);
  assert.equal(garage.code.replace(walls,''),road.code.replace(walls,''),'one paint for both places');
  assert.notEqual(garage.key,road.key);
  // Dust on the car reads its light from here.
  assert.match(garage.code,/vec3 dusted=/);
});

test('the shadow is one flat quad that never hides the car or takes the tone curve',()=>{
  const sun={value:new T.Vector3(.5,.7,.2)},shade={value:.6},material=shadowMaterial(sun,shade);
  assert.ok(material.transparent&&!material.depthWrite&&!material.toneMapped&&material.polygonOffset);
  assert.equal(material.uniforms.sunDirection,sun);
});

test('the garage opens without drawing the course: the view is taken for the first car on the road',()=>{
  let used=0;
  const renderer=new Proxy({},{get(){used++;throw Error('drawn too early');}});
  const course=RACE_COURSES[0],light=createCourseLight({renderer,scene:new T.Scene(),track:course.create(),course:course.key});
  light.shadow();light.follow([],[]);light.renew([]);
  assert.equal(used,0);
  assert.throws(()=>light.dress(new T.Group(),[]),/drawn too early/);
});

test('street lamps light only the cars they are near, and only at night',()=>{
  const course=RACE_COURSES.find(c=>c.key==='marina'),track=course.create(),lampSpots=Array.from({length:4},()=>new T.Vector4(0,0,0,1));
  const light=createCourseLight({renderer:{},scene:new T.Scene(),track,course:'marina',lamps:[{s:10,x:1,y:5,z:2},{s:-1,x:0,y:5,z:0}],night:()=>true});
  // Nothing has been drawn yet, so it still counts as day.
  light.follow([{coupe:{lampSpots}}],[{s:12}]);
  assert.deepEqual(lampSpots.map(spot=>spot.w),[0,0,0,0]);
});

test('the course gets ready while the garage is open, step by step, and starts over when the weather changes',async()=>{
  const course=RACE_COURSES[0],scene=new T.Scene(),calls=[];
  scene.add(new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial()));
  let compiled;const reached=new Promise(done=>{compiled=done;});
  // Stop at the first long wait: what follows needs a real graphics chip.
  const renderer={compile(){calls.push('compile');},compileAsync(){calls.push('wait');compiled();return new Promise(()=>{});}};
  const light=createCourseLight({renderer,scene,track:course.create(),course:course.key});
  light.warm();light.renew([]);
  assert.deepEqual(calls,[],'nothing may run before the garage has drawn itself');
  await reached;
  // One material of the course and the box that turns the views into light, once each although it began twice.
  assert.deepEqual(calls,['compile','compile','wait']);
});

test('a lamp near a car is out until the race lights it',async()=>{
  assert.match(await source('race-coupes/livery.mjs'),/lampSpots=[^;]*new T\.Vector4\(0,0,0,0\)/);
});
