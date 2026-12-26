import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import * as T from '../dist/vendor/three.module.js';
import {roadSheen,SHEEN} from '../dist/road-sheen.mjs';
import {sprayAmount,createTyreSpray,SPRAY} from '../dist/marina-city/tyre-spray.mjs';
import {surfaceTriangles} from '../dist/studies/circuit-elevation/surface-mesh.mjs';

const read=path=>readFileSync(new URL('../dist/'+path,import.meta.url),'utf8');
const compile=(options,parameters={})=>{
 const material=roadSheen(new T.MeshStandardMaterial(parameters),{sunDirection:new T.Vector3(0,1,2),...options});
 const shader={uniforms:{},vertexShader:'#include <uv_vertex>',fragmentShader:'#include <roughnessmap_fragment>\n#include <opaque_fragment>'};
 material.onBeforeCompile(shader);
 return {material,shader};
};

test('every circuit lays the sunlit road, with small surface pictures',()=>{
 for(const file of ['flat-circuit-scene.mjs','marina-city/scene.mjs','studies/coastal-motion/circuit.mjs','studies/circuit-elevation/scene.mjs'])assert.match(read(file),/roadSheen\(/,file);
 for(const file of ['flat-circuit-scene.mjs','marina-city/scene.mjs','studies/coastal-motion/circuit.mjs','studies/circuit-elevation/art.mjs'])assert.doesNotMatch(read(file),/asphalt-(normal|roughness)\.jpg/,file);
 for(const name of ['normal','roughness'])assert.ok(statSync(new URL(`../dist/assets/materials/asphalt-${name}-512.jpg`,import.meta.url)).size<100_000);
});

test('the sheen finds its hooks in the drawing code of the bundled three.js',()=>{
 const {fragmentShader,vertexShader}=T.ShaderLib.standard;
 for(const hook of ['#include <roughnessmap_fragment>','#include <opaque_fragment>'])assert.ok(fragmentShader.includes(hook),hook);
 assert.ok(vertexShader.includes('#include <uv_vertex>'));
 assert.match(T.ShaderChunk.normal_fragment_begin,/nonPerturbedNormal/);
 assert.match(T.ShaderChunk.lights_fragment_begin,/IncidentLight directLight;/);
});

test('a road finds its middle from the texture or from its own attribute, and the two never share a program',()=>{
 const plain=compile({metres:3,centre:8.2}),own=compile({attribute:true});
 assert.deepEqual(plain.shader.uniforms.sheenLane.value.toArray(),[3,8.2,SHEEN.from,SHEEN.to]);
 assert.match(own.shader.vertexShader,/attribute float lane/);
 assert.doesNotMatch(plain.shader.vertexShader,/attribute float lane/);
 assert.notEqual(plain.material.customProgramCacheKey(),own.material.customProgramCacheKey());
 assert.equal(plain.shader.uniforms.sheenSun.value.y,0);
 // The night turns the sunlight off by changing this very value.
 assert.equal(plain.material.userData.sheenLook,plain.shader.uniforms.sheenLook.value);
 assert.match(read('marina-city/night-rain.mjs'),/look\.z=night\?0:was\.glow/);
});

test('cutting the Speed Ring road into strips keeps each corner\'s distance from the middle',()=>{
 const road=[{x:0,z:0,lane:-8},{x:10,z:0,lane:8},{x:0,z:9,lane:-8}];
 const cut=surfaceTriangles(road,[0,1,2]);
 assert.ok(cut.length>3);
 for(const p of cut)assert.ok(Math.abs(p.lane-(p.x*1.6-8))<1e-9);
 for(const p of surfaceTriangles(road.map(({x,z})=>({x,z})),[0,1,2]))assert.ok(!('lane' in p));
});

test('tyres throw more water the faster a car goes, and none when it crawls, rolls over or waits',()=>{
 const car=(speed,extra={})=>({id:'a',x:0,z:0,heading:0,speed,velocity:[0,0,speed],wheels:[-1,1,-1,1].map((x,i)=>({position:[x,.3,i<2?1.4:-1.4]})),...extra});
 const amounts=[0,7,15,25,42,60].map(v=>sprayAmount(car(v)));
 assert.deepEqual(amounts.slice(0,2),[0,0]);
 for(let i=2;i<5;i++)assert.ok(amounts[i]>amounts[i-1]);
 assert.equal(amounts[5],1);
 assert.equal(sprayAmount(car(40,{crash:{}})),0);
 const run=(racers,{driving=true,seconds=1}={})=>{
  const spray=createTyreSpray({random:()=>.5}),camera={position:new T.Vector3(0,2,-7)};
  for(let i=0;i<seconds*60;i++)spray.step({dt:1/60,driving,racers,player:racers[0],camera});
  return spray.stats();
 };
 assert.equal(run([car(0)]).thrown,0);
 assert.equal(run([car(40)],{driving:false}).thrown,0);
 const own=run([car(40)]).thrown,withRival=run([car(40),car(40,{id:'b',z:20})]).thrown,far=run([car(40),car(40,{id:'c',z:SPRAY.reach+20})]).thrown;
 assert.ok(own>300&&own<SPRAY.mist+SPRAY.drops+1);
 assert.ok(Math.abs((withRival-own)/own-SPRAY.rival)<.03);
 assert.equal(far,own);
});
