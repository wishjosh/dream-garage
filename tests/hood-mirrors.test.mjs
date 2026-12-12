import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {MIRRORS,createHoodMirrors,createMirrorClock,mirrorPose} from '../dist/hood-mirrors.mjs';
import {nearbyCar} from '../dist/race-hud.mjs';

// Where a car `back` metres behind and `left` metres to the driver's left shows up in a
// mirror as seen on screen: -1 is the picture's left edge, 1 its right edge.
function seen(side,heading,back,left){
 const player={x:40,y:2,z:-7,heading},sin=Math.sin(heading),cos=Math.cos(heading),pose=mirrorPose(player,side,{height:1});
 const camera=new T.PerspectiveCamera(MIRRORS.fov,132/56,MIRRORS.near,MIRRORS.reach);
 camera.position.fromArray(pose.position);camera.lookAt(...pose.position.map((v,i)=>v+pose.direction[i]));camera.updateMatrixWorld(true);
 const car=new T.Vector3(player.x-sin*back+cos*left,player.y+.6,player.z-cos*back-sin*left);
 const p=car.project(camera);
 return {x:-p.x,visible:Math.abs(p.x)<1&&Math.abs(p.y)<1&&p.z<1};
}
test('each mirror shows its own side, with the car behind towards the inside edge',()=>{
 for(const heading of [0,1.1,Math.PI,-2]){
  for(const [side,sign] of [['left',1],['right',-1]]){
   const beside=seen(side,heading,9,3.4*sign),behind=seen(side,heading,12,0);
   assert.ok(beside.visible&&behind.visible,side);
   assert.ok(beside.x*sign<0&&behind.x*sign>0,'outside lane outside, car behind inside');
   assert.equal(seen(side,heading,7,-4*sign).visible,false,'the far lane belongs to the other mirror');
  }
 }
 assert.equal(nearbyCar({id:'p',x:0,z:0,heading:0},[{id:'a',x:3,z:0}]).side,'left','mirrors share the side convention of the nearby-car marks');
});
test('mirrors take turns at a capped rate, stop when hidden or paused and slow down on a struggling phone',()=>{
 const clock=createMirrorClock();let left=0,right=0;
 assert.deepEqual(clock.due({show:false,now:0}),[]);
 assert.deepEqual(clock.due({show:true,now:0}),['left','right']);
 for(let i=1;i<=60;i++){const due=clock.due({show:true,now:i*1000/60});assert.ok(due.length<=1);left+=due.includes('left');right+=due.includes('right');}
 for(const n of [left,right])assert.ok(n>=9&&n<=MIRRORS.hz,String(n));
 assert.deepEqual(clock.due({show:true,paused:true,now:5000}),[]);
 for(let i=0;i<MIRRORS.slowFrames;i++)clock.due({show:true,now:5000+i*40,frameMs:40});
 assert.equal(clock.hz,MIRRORS.slowHz);
 clock.due({show:false,now:9000});assert.equal(clock.due({show:true,now:9001}).length,2,'both are fresh when the view comes back');
});
test('drawing a mirror restores the renderer and the hidden car, even after a failed pass',()=>{
 Object.assign(globalThis,{innerWidth:852,innerHeight:393});
 const parent={hidden:true};let y=122;const frame=x=>({parentElement:parent,getBoundingClientRect:()=>({x,y,width:132,height:56})});
 const car={visible:true};let target=null,fail=false;const seenCar=[];
 const renderer={autoClear:true,shadowMap:{autoUpdate:true},info:{render:{calls:1,triangles:2}},getPixelRatio:()=>2,setRenderTarget:v=>{target=v;},render(){if(target){seenCar.push(car.visible);if(fail)throw Error('lost');}}};
 const mirrors=createHoodMirrors({renderer,scene:new T.Scene(),frames:{left:frame(20),right:frame(648)}});
 const args={show:true,racer:{x:0,z:0,heading:0},mount:{height:1},hide:[car],frameMs:16};
 mirrors.refresh({...args,now:0});mirrors.paint(true);
 assert.deepEqual(seenCar,[false,false]);assert.equal(parent.hidden,false);
 y=130;for(let i=0;i<30;i++)mirrors.refresh({...args,paused:true,now:1});
 assert.equal(seenCar.length,4,'moved boxes are redrawn even while paused');assert.equal(mirrors.stats().boxes.length,2);
 fail=true;assert.throws(()=>mirrors.refresh({...args,now:1000}));
 assert.equal(car.visible,true);assert.equal(target,null);assert.equal(renderer.autoClear,true);assert.equal(renderer.shadowMap.autoUpdate,true);
 mirrors.refresh({...args,show:false,now:1100});assert.equal(parent.hidden,true);
});
