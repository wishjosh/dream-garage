import test from 'node:test';
import assert from 'node:assert/strict';
import {createDriftEffects} from '../dist/drift-boost-visuals.mjs';
import {createFineMotion} from '../dist/fine-motion.mjs';
import * as T from '../dist/vendor/three.module.js';

const wheels=[[.8,.3,1.3],[-.8,.3,1.3],[.8,.3,-1.3],[-.8,.3,-1.3]];
function run({earth,speed=30,driftLevel=0,seconds=.5}){
 const scene=new T.Scene(),effects=createDriftEffects(scene,()=>.5),body=new T.Group();
 const racer={x:0,z:0,heading:0,speed,driftLevel,velocity:[0,0,speed],wheels:wheels.map(position=>({position,contact:true}))};
 for(let t=0;t<seconds;t+=1/60)effects.step(1/60,{racer,body,pipes:[.2,.3,-2.1],ground:()=>0,height:400,earth,soil:'#7d3a17'});
 const look=scene.children[0].geometry.attributes.look.array,place=scene.children[0].geometry.attributes.position.array,seen=[];
 for(let i=0;i<look.length;i+=3)if(look[i+1]>0)seen.push({kind:look[i+2],x:place[i],z:place[i+2]});
 return {effects,seen};
}
test('wheels on bare earth throw dust, and the road throws none',()=>{
 const off=run({earth:()=>true});
 assert.ok(off.seen.length>10&&off.seen.every(p=>p.kind===3));assert.equal(off.effects.stats().dust,1);
 assert.equal(run({earth:()=>false}).seen.length,0);
 assert.equal(run({earth:null}).seen.length,0,'a course without open ground is unchanged');
 assert.equal(run({earth:()=>true,speed:1}).seen.length,0,'a car standing still raises none');
});
test('only the wheel on the earth makes dust, and dust takes the place of tyre smoke',()=>{
 const one=run({earth:x=>x>0});
 assert.ok(one.seen.length>5&&one.seen.every(p=>p.kind===3&&p.x>0));
 assert.ok(run({earth:()=>true,driftLevel:1}).seen.every(p=>p.kind===3));
 assert.ok(run({earth:()=>false,driftLevel:1}).seen.every(p=>p.kind===0));
});
test('the car rattles on earth while the bonnet view stays calmer, and the road is unchanged',()=>{
 const drive=surface=>{
  const fine=createFineMotion({track:null});
  const racer={id:'a',s:0,surface,forwardSpeed:30,motion:{enabled:true,pitch:0,roll:0},wheels:wheels.map(position=>({position,contact:false}))};
  let sum=0;for(let i=0;i<600;i++){fine.step([racer],1/60);const p=fine.pose('a');sum+=p.pitch**2;assert.ok(Math.abs(p.heave)<=.1);}
  return {shake:Math.sqrt(sum/600),lens:fine.pose('a').lens};
 };
 const road=drive('road'),none=drive(undefined),earth=drive('runoff');
 assert.deepEqual(road,none);assert.equal(road.lens,1);
 assert.ok(earth.shake>road.shake*1.8,`${earth.shake} vs ${road.shake}`);assert.ok(earth.lens<.5);
});
