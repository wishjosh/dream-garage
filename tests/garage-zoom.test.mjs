import test from 'node:test';import assert from 'node:assert/strict';
import {REST,WHOLE_LIMIT,CLOSE_LIMIT,heldZoom,pinchedZoom,bindPinch} from '../dist/studies/garage-mech/garage-zoom.mjs';
import {fitGarageViewport} from '../dist/studies/garage-mech/garage-viewport.mjs';
const frame={frameWidth:400,frameHeight:200};
test('the magnification stays between the whole car and a close look',()=>{
 assert.equal(heldZoom({s:9,x:0,y:0},frame,0).s,WHOLE_LIMIT);assert.equal(heldZoom({s:9,x:0,y:0},frame,1).s,CLOSE_LIMIT);
 assert.ok(heldZoom({s:.1,x:0,y:0},frame,0).s>.9);
 assert.deepEqual(heldZoom({s:2,x:999,y:-999},frame,0),{s:2,x:200,y:-100});
 assert.deepEqual(heldZoom({s:1,x:50,y:50},frame,0),{s:1,x:0,y:0});
});
test('the spot between two fingers stays there while they spread',()=>{
 const spot={x:60,y:-20},z=pinchedZoom(REST,2,spot,spot,frame,0);
 assert.equal(z.s,2);assert.equal(spot.x*z.s+z.x,spot.x);assert.equal(spot.y*z.s+z.y,spot.y);
 const again=pinchedZoom(z,1.25,spot,{x:70,y:-20},frame,0);assert.ok(Math.abs(again.x-(z.x-60)*1.25-70)<1e-9);
});
test('the whole view draws exactly as before, and a magnified one keeps the middle in the middle',()=>{
 const seen=[],camera={setViewOffset:(...a)=>seen.push(a)},area={width:844,height:390,x:16,y:80,...frame};
 fitGarageViewport(camera,area);fitGarageViewport(camera,area,{s:2,x:0,y:0});
 assert.deepEqual(seen[0],[400,200,-16,-80,844,390]);
 const [w,h,x,y]=seen[1];assert.deepEqual([w/2-x,h/2-y],[16+200,80+100]);
});
test('two fingers zoom, one finger never does, and lifting either one ends it',()=>{
 const view=new EventTarget(),surface=new EventTarget(),calls=[];
 Object.assign(surface,{ownerDocument:{defaultView:view},getBoundingClientRect:()=>({left:0,top:0,width:400,height:200}),setPointerCapture(){}});
 bindPinch(surface,{begin:()=>calls.push('begin'),change:ratio=>calls.push(ratio),end:()=>calls.push('end'),wheel(){}});
 const fire=(on,type,pointerId,clientX)=>{const e=new Event(type,{cancelable:true});Object.defineProperty(e,'target',{value:{closest:()=>null}});on.dispatchEvent(Object.assign(e,{pointerId,clientX,clientY:100,pointerType:'touch'}));};
 fire(surface,'pointerdown',1,100);fire(surface,'pointermove',1,140);assert.deepEqual(calls,[]);
 fire(surface,'pointerdown',2,240);fire(surface,'pointermove',2,340);assert.deepEqual(calls,['begin',2]);
 fire(view,'pointerup',1,140);fire(surface,'pointermove',2,390);assert.deepEqual(calls,['begin',2,'end']);
});
