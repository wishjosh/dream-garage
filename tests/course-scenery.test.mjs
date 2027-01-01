import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import * as T from '../dist/vendor/three.module.js';
import {seeded,seedOf} from '../dist/course-scenery.mjs';
import {PANORAMAS,blendGround,panoramaMaterial,panoramaView} from '../dist/course-panorama.mjs';
import {raceCourse} from '../dist/race-courses.mjs';
import {trackFrame} from '../dist/race-core.mjs';

const notice=readFileSync(new URL('../dist/assets/panoramas/NOTICE.txt',import.meta.url),'utf8');

test('scenery is deterministic for a course and differs between courses',()=>{
 const a=seeded(seedOf('city-geometry-1')),b=seeded(seedOf('city-geometry-1')),c=seeded(seedOf('geometry-rhythm-1'));
 const first=[a(),a(),a()];
 assert.deepEqual(first,[b(),b(),b()]);
 assert.notDeepEqual(first,[c(),c(),c()]);
 for(const value of first)assert.ok(value>=0&&value<1);
});

test('every open course looks out on its own photographed panorama, lit from the photographed sun',()=>{
 const files=new Set();
 for(const key of ['tour','rhythm','circuit','marina','park']){
  const track=raceCourse(key).create(),spec=PANORAMAS[track.id];
  assert.ok(spec,key);
  files.add(spec.file);
  for(const name of [spec.file+'.webp',spec.file+'-horizon-4k.webp',spec.file+'-horizon-8k.webp'])assert.ok(existsSync(new URL('../dist/assets/panoramas/'+name,import.meta.url)),name);
  assert.match(spec.page,/^https:\/\/polyhaven\.com\/a\//);
  if(spec.night){
   for(const end of ['.webp','-horizon-4k.webp','-horizon-8k.webp'])assert.ok(existsSync(new URL('../dist/assets/panoramas/'+spec.night.file+end,import.meta.url)),spec.night.file+end);
   assert.ok(notice.includes(spec.night.title)&&notice.includes(spec.night.author)&&notice.includes(spec.night.page),key+' at night');
  }
  assert.ok(notice.includes(spec.title)&&notice.includes(spec.author)&&notice.includes(spec.page),key);
  const {gridLongitude,sunDirection}=panoramaView(spec,track);
  assert.ok(Math.abs(sunDirection.length()-1)<1e-9);
  assert.ok(sunDirection.y>=Math.sin(35*Math.PI/180)-1e-9,key);
  // Looking down the start straight shows the chosen part of the photograph.
  const start=trackFrame(track,0);
  const ahead=gridLongitude-Math.atan2(start.tx,start.tz)/(2*Math.PI);
  assert.ok(Math.abs(ahead-spec.ahead)<1e-9);
  // The sunlight arrives from where the photographed sun stands.
  const sunLongitude=gridLongitude-Math.atan2(sunDirection.x,sunDirection.z)/(2*Math.PI);
  const turn=sunLongitude-spec.sun.longitude;
  assert.ok(Math.abs(turn-Math.round(turn))<1e-9,key);
 }
 assert.equal(files.size,5);
});

test('the panorama stays behind everything, never moves with the camera and sets the haze colour',()=>{
 const map=new T.Texture(),material=panoramaMaterial({overview:map,horizon:map,gridLongitude:.3,lift:.004});
 assert.equal(material.fog,false);
 assert.equal(material.depthWrite,false);
 assert.equal(material.depthTest,false);
 assert.match(material.vertexShader,/mat3\(viewMatrix\)\*position/);
 assert.match(material.fragmentShader,/#include <colorspace_fragment>/);
 assert.ok(Math.abs(material.uniforms.low.value+material.uniforms.span.value-2745/4096)<1e-9);
 const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
 // Marina City's towers stand taller than the usual band, so its detailed band reaches higher.
 assert.equal(PANORAMAS['marina-city-1'].haze,'#c6deea');
 const tall=panoramaMaterial({overview:map,horizon:map,gridLongitude:.3,lift:.004,band:PANORAMAS['marina-city-1'].band});
 assert.equal(tall.uniforms.low.value,material.uniforms.low.value);
 assert.ok(tall.uniforms.span.value>material.uniforms.span.value);
 assert.doesNotMatch(read('../dist/marina-city/scene.mjs'),/distant cluster/);
 assert.match(read('../dist/flat-circuit-scene.mjs'),/new T\.Fog\(view\.spec\.haze,150,690\)/);
 assert.match(read('../dist/studies/circuit-elevation/scene.mjs'),/new T\.Fog\(view\.spec\.haze,300,1300\)/);
 assert.match(read('../dist/marina-city/scene.mjs'),/new T\.FogExp2\(view\.spec\.haze,\.0031\)/);
});

test('drawn ground takes the photographed colours and runs into the photograph at the horizon',()=>{
 const overview=new T.Texture(),texture=new T.Texture();
 const pictures={overview:{value:overview},longitude:{value:.3},plain:{value:0}},view={pictures,spec:{lift:.004}};
 const material=blendGround(new T.MeshStandardMaterial(),view,{texture,tile:5,near:60,far:330});
 const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
 material.onBeforeCompile(shader);
 assert.equal(shader.uniforms.photograph.value,overview);
 assert.equal(shader.uniforms.groundMap.value,texture);
 assert.equal(shader.uniforms.photographLongitude.value,.3);assert.equal(shader.uniforms.photographLift.value,.004);
 // The sky and the ground share these, so changing to the night photograph changes both.
 const night=new T.Texture();pictures.overview.value=night;pictures.plain.value=1;
 assert.equal(shader.uniforms.photograph.value,night);assert.equal(shader.uniforms.photographPlain.value,1);
 // Every hook must still exist in the bundled three.js, or the ground silently falls back to a flat colour.
 assert.match(shader.vertexShader,/groundPoint=\(modelMatrix\*groundAt\)\.xyz/);
 assert.match(shader.fragmentShader,/texture2D\(groundMap,groundUv\)/);
 assert.match(shader.fragmentShader,/textureLod\(photograph,pictured,1\.\)/);
 assert.doesNotMatch(shader.fragmentShader,/#include <fog_fragment>/);
 for(const id of ['city-geometry-1','geometry-rhythm-1','speed-ring-circuit-1'])assert.equal(PANORAMAS[id].ground.length,3);
 assert.ok(existsSync(new URL('../dist/assets/panoramas/field.webp',import.meta.url)));
 assert.match(notice,/polyhaven\.com\/a\/grass_ground/);
});

test('sponsor boards carry only invented names',()=>{
 const source=readFileSync(new URL('../dist/course-scenery.mjs',import.meta.url),'utf8');
 const names=[...source.matchAll(/\['([^']+)','#[0-9a-f]{6}','#[0-9a-f]{6}'\]/g)].map(match=>match[1]);
 assert.deepEqual(names,['DREAM GARAGE','MINT GRIP','SUNSET FUEL','별빛 정비소','PISTON CAFE','꿈의 차고','TURBO SNACK','GO! GO! GO!']);
});

test('roadside guards are knee-high to look at while the collision boxes stay as they were',()=>{
 const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
 const flat=read('../dist/flat-circuit-scene.mjs'),marina=read('../dist/marina-city/scene.mjs');
 assert.match(flat,/guardRail\(s,side\*8\.68,\.46,\.05,\.32\)/);
 assert.match(flat,/bottom:\.45/);
 assert.match(marina,/box\(\.44,\.6,span,x,\.3,z,mats\.concrete,a\)/);
 assert.doesNotMatch(marina,/chainlink/);
 for(const file of ['../dist/vehicle-physics.mjs','../dist/race-handling.mjs']){
  assert.match(read(file),/new C\.Vec3\(\.23,\.6,segment\/2\+\.12\)/);
  assert.match(read(file),/side\*8\.8,\.64,/);
 }
});
