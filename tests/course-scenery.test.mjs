import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../dist/vendor/three.module.js';
import {DAYLIGHT,createSky,plantTrees,seeded,seedOf} from '../dist/course-scenery.mjs';
import {raceCourse} from '../dist/race-courses.mjs';
import {nearestTrack} from '../dist/race-core.mjs';

test('scenery is deterministic for a course and differs between courses',()=>{
 const a=seeded(seedOf('city-geometry-1')),b=seeded(seedOf('city-geometry-1')),c=seeded(seedOf('geometry-rhythm-1'));
 const first=[a(),a(),a()];
 assert.deepEqual(first,[b(),b(),b()]);
 assert.notDeepEqual(first,[c(),c(),c()]);
 for(const value of first)assert.ok(value>=0&&value<1);
});

test('trees stand clear of the road, walls and stands on both flat circuits',()=>{
 for(const key of ['tour','rhythm']){
  const track=raceCourse(key).create(),scene=new T.Scene();
  const count=plantTrees(scene,track);
  assert.ok(count>=120&&count<=420,key+' '+count);
  const meshes=scene.children.filter(child=>child.name==='trees');
  assert.equal(meshes.reduce((sum,mesh)=>sum+mesh.count,0),count);
  const matrix=new T.Matrix4(),position=new T.Vector3();
  for(const mesh of meshes)for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,matrix);position.setFromMatrixPosition(matrix);
   assert.ok(nearestTrack(track,position.x,position.z).distance>=27);
  }
  const again=new T.Scene();
  assert.equal(plantTrees(again,track),count);
 }
});

test('the sky shares its horizon colour with the distance haze and never moves with the camera',()=>{
 const sky=createSky({sun:new T.Vector3(-65,100,-110)});
 assert.equal(sky.frustumCulled,false);
 assert.equal(sky.material.fog,false);
 assert.equal(sky.material.depthWrite,false);
 assert.ok(Math.abs(sky.material.uniforms.sunDirection.value.length()-1)<1e-9);
 assert.equal(sky.material.uniforms.haze.value.getHexString(),new T.Color(DAYLIGHT.haze).getHexString());
 assert.match(sky.material.vertexShader,/mat3\(viewMatrix\)\*position/);
 const scene=readFileSync(new URL('../dist/flat-circuit-scene.mjs',import.meta.url),'utf8');
 assert.match(scene,/new T\.Fog\(DAYLIGHT\.haze,/);
});

test('sponsor boards carry only invented names',()=>{
 const source=readFileSync(new URL('../dist/course-scenery.mjs',import.meta.url),'utf8');
 const names=[...source.matchAll(/\['([^']+)','#[0-9a-f]{6}','#[0-9a-f]{6}'\]/g)].map(match=>match[1]);
 assert.deepEqual(names,['DREAM GARAGE','MINT GRIP','SUNSET FUEL','별빛 정비소','PISTON CAFE','꿈의 차고','TURBO SNACK','GO! GO! GO!']);
});
