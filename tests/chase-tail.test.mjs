import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {GLTFLoader} from '../dist/vendor/GLTFLoader.js';
import {VEHICLES} from '../dist/race-coupes/catalog.mjs';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {chaseView,createCameraRig,guardChase} from '../dist/studies/coastal-motion/motion.mjs';
import {presetLevels,speedPresentation} from '../dist/speed-feel-effects.mjs';
import {tailLamp} from '../dist/race-coupes/fleet.mjs';

test('the chase view clears the roof and adaptive distance stays below the default',()=>{
  const normal=chaseView(844/390);
  assert.deepEqual(normal,{height:2.6,back:6.6,aim:.9});
  const preset=speedPresentation(presetLevels(1),{speed:0,view:'chase',time:0,reducedMotion:false});
  assert.ok(Math.abs(normal.height+preset.vertical-2.38)<1e-9);
  assert.ok(chaseView(390/844).back>normal.back);
  for(const aspect of [844/390,390/844]){
    const view=chaseView(aspect),rig=createCameraRig();
    for(const speed of [0,15,31,55]){
      const racer={x:0,y:0,z:0,s:0,heading:0,forwardSpeed:speed};
      const distances=[];
      for(const pull of [0,.5,1]){
        const camera=new T.PerspectiveCamera(62,aspect,.12,700);
        rig({camera,racer,view:'chase',dt:1/60,snap:true,reduce:false,near:true,pull});
        assert.ok(camera.position.y<=view.height+1e-6);
        assert.ok(camera.position.y+preset.vertical>2.2);
        distances.push(-camera.position.z);
      }
      assert.ok(distances[0]<distances[1]&&distances[1]<distances[2]);
      assert.ok(distances[2]<view.back+speed*.018);
    }
  }
  const track={length:100,frames:[{x:0,z:0,tx:0,tz:1},{x:0,z:50,tx:0,tz:1}]};
  const camera=new T.PerspectiveCamera(),racer={x:6,y:0,z:20,s:20};
  camera.position.set(11.84,1.53,20);
  camera.lookAt(6,.7,20);
  guardChase(camera,racer,track,()=>0);
  assert.ok(camera.position.x<=6.6&&camera.position.z<15);
  assert.ok(Math.hypot(camera.position.x-6,camera.position.z-20)>5);
});

test('red tail light avoids filmic yellow shift, with a neutral core only on the centre line',()=>{
  const brake={value:0},lamp=tailLamp(brake);
  const shader={...T.ShaderLib.basic,uniforms:{}};
  lamp.onBeforeCompile(shader);
  assert.equal(lamp.toneMapped,false);
  const edge=lamp.color.getRGB({},T.SRGBColorSpace);
  assert.equal(lamp.color.getHex(),0xff0712);
  assert.ok(edge.g<.05&&edge.b<.10);
  const {core}=shader.uniforms;
  assert.ok(core.value.r>=core.value.g&&core.value.g>.8);
  assert.equal(core.value.g,core.value.b);
  assert.match(shader.fragmentShader,/centre\s*\*\s*mix\(\.32,1\.,brake\)/);
  brake.value=1;
  assert.equal(shader.uniforms.brake.value,1);
  lamp.dispose();
});

// Close up a clear cover stands in front of the lamp. What it covers is the first thing behind it.
const behindCover=(ray,shell)=>ray.intersectObject(shell,true).find(hit=>hit.object.material.name!=='Lens')?.object.material.name;
test('the Touring Hatch light cores stay inside both tapered lenses at either distance',async()=>{
  const {file,tailStep:[x0,x1,y0,y1],tailRecess}=VEHICLES['hatch-r'];
  for(const detail of ['near','far']){
    const b=await readFile(new URL('../dist/assets/race-coupes/'+file+'-'+detail+'.glb',import.meta.url));
    const {scene}=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
    scene.updateMatrixWorld();
    const shell=scene.getObjectByName('Body');
    for(const side of [-1,1])for(const x of [.47,.51,.56,.61,.68]){
      const y=T.MathUtils.lerp(y0,y1,T.MathUtils.clamp((x-x0)/(x1-x0),0,1));
      const ray=new T.Raycaster(new T.Vector3(x*side,y,-4),new T.Vector3(0,0,1));
      assert.equal(behindCover(ray,shell),'Tail',detail+' x='+x*side);
    }
    // At the wide end the red spill must stop before the recess meets the bumper.
    assert.ok(tailRecess>0 && y1-tailRecess>.744);
  }
});

test('Grand Tourer brake cores follow both vertical lenses from tip to shoulder',async()=>{
  const {file,verticalTail,tailStep:[y0,y1,x0,x1]}=VEHICLES['coupe-g'];
  assert.equal(verticalTail,true);
  assert.ok(y0<.29 && y1>=.76);
  for(const detail of ['near','far']){
    const b=await readFile(new URL('../dist/assets/race-coupes/'+file+'-'+detail+'.glb',import.meta.url));
    const {scene}=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
    scene.updateMatrixWorld();
    const shell=scene.getObjectByName('Body');
    for(const side of [-1,1])for(const y of [.29,.32,.42,.52,.62,.72,.76]){
      const x=T.MathUtils.lerp(x0,x1,(y-y0)/(y1-y0))*side;
      const ray=new T.Raycaster(new T.Vector3(x,y,-4),new T.Vector3(0,0,1));
      assert.equal(behindCover(ray,shell),'Tail',detail+' y='+y+' side='+side);
    }
  }
});

test('Sports Coupe brake cores stay inside each fork of both rear lamps',async()=>{
  const {file,tailFork,tailStep}=VEHICLES['coupe-r'];
  for(const detail of ['near','far']){
    const b=await readFile(new URL('../dist/assets/race-coupes/'+file+'-'+detail+'.glb',import.meta.url));
    const {scene}=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
    scene.updateMatrixWorld();
    const shell=scene.getObjectByName('Body');
    for(const [x0,x1,y0,y1] of [tailFork,tailStep])for(const side of [-1,1])for(let i=0;i<=10;i++){
      const x=T.MathUtils.lerp(x0,x1,i/10)*side,y=T.MathUtils.lerp(y0,y1,i/10);
      const ray=new T.Raycaster(new T.Vector3(x,y,-4),new T.Vector3(0,0,1));
      assert.equal(behindCover(ray,shell),'Tail',detail+' x='+x+' y='+y);
    }
  }
});
