import test from 'node:test';
import assert from 'node:assert/strict';
import {installTapAssist,WAIT} from '../dist/tap-assist.mjs';

// Two buttons side by side on a plain page: 0–60 and 80–140 across, 0–50 down.
function page({near=0}={}){
 const view=new EventTarget();let now=0,timers=[];
 view.performance={now:()=>now};
 view.setTimeout=(fn,ms)=>{const t={fn,at:now+ms};timers.push(t);return t;};
 view.clearTimeout=t=>{timers=timers.filter(row=>row!==t);};
 const later=ms=>{now+=ms;for(const t of timers.filter(t=>t.at<=now)){timers=timers.filter(row=>row!==t);t.fn();}};
 const root={querySelectorAll:()=>buttons,elementFromPoint:()=>null};
 const make=(left,held=false)=>{const el={localName:'button',isConnected:true,disabled:false,dataset:{},clicks:0,getRootNode:()=>root,
  matches:q=>q.includes('data-control')&&held,getClientRects:()=>[1],getBoundingClientRect:()=>({left,right:left+60,top:0,bottom:50,width:60,height:50}),
  click(){el.clicks++;}};return el;};
 const buttons=[make(0),make(80)],ground={localName:'div',matches:()=>false,getRootNode:()=>root};
 const assist=installTapAssist({view,near:()=>near});
 const send=(type,id,on,x,y=25,more={})=>{const e=new Event(type,{cancelable:true});Object.assign(e,{pointerType:'touch',pointerId:id,clientX:x,clientY:y,composedPath:()=>[on??ground],...more});view.dispatchEvent(e);return e;};
 return{buttons,make,send,later,assist};
}

test('a tap with another finger resting on the screen still presses the button, once',()=>{
 const {buttons:[a],send,later}=page();
 send('pointerdown',1,null,300);send('pointerdown',2,a,30);send('pointerup',2,a,31);
 assert.equal(a.clicks,1);later(WAIT*2);assert.equal(a.clicks,1);
 send('pointerup',1,null,300);assert.equal(a.clicks,1);
});
test('a second finger that arrives during the press does not lose it',()=>{
 const {buttons:[a],send}=page();
 send('pointerdown',1,a,30);send('pointerdown',2,null,300);send('pointerup',1,a,30);assert.equal(a.clicks,1);
});
test('a finger that slips off the edge counts, a real drag or a cancelled touch does not',()=>{
 const {buttons:[a],send,later}=page();
 send('pointerdown',1,a,50);send('pointerup',1,a,72);assert.equal(a.clicks,1);
 send('pointerdown',1,a,10);send('pointerup',1,a,58);assert.equal(a.clicks,1,'moved too far');
 send('pointerdown',1,a,30);send('pointercancel',1,a,30);later(WAIT*2);assert.equal(a.clicks,1,'the list scrolled');
});
test('an ordinary tap is left to the phone and only answered when no click comes',()=>{
 const {buttons:[a],send,later}=page();
 send('pointerdown',1,a,30);send('pointerup',1,a,30);assert.equal(a.clicks,0);
 later(WAIT+1);assert.equal(a.clicks,1);
});
test('a near miss counts only where the page allows it, and driving buttons are never touched',()=>{
 const off=page();off.send('pointerdown',1,null,66);off.send('pointerup',1,null,66);off.later(WAIT*2);assert.equal(off.buttons[0].clicks,0);
 const on=page({near:10});on.send('pointerdown',1,null,66);on.send('pointerup',1,null,66);assert.deepEqual(on.buttons.map(b=>b.clicks),[1,0]);
 const pedal=on.make(0,true);on.send('pointerdown',2,null,300);on.send('pointerdown',1,pedal,30);on.send('pointerup',1,pedal,30);on.later(WAIT*2);assert.equal(pedal.clicks,0);
});
test('mouse presses are left alone',()=>{
 const {buttons:[a],send,later}=page();
 send('pointerdown',1,a,30,25,{pointerType:'mouse'});send('pointerup',1,a,30,25,{pointerType:'mouse'});later(WAIT*2);assert.equal(a.clicks,0);
});
test('a finger that only holds the phone beside or on a button presses nothing when it lifts',()=>{
 const {buttons:[a,b],send,later}=page({near:10});
 send('pointerdown',1,null,66);send('pointerdown',2,b,110);send('pointerup',2,b,110);send('pointerup',1,null,66);assert.deepEqual([a.clicks,b.clicks],[0,1]);
 send('pointerdown',1,a,30);send('pointerdown',2,b,110);send('pointerup',2,b,110);send('pointerup',1,a,30);assert.deepEqual([a.clicks,b.clicks],[0,2]);
 send('pointerdown',1,null,66);later(900);send('pointerup',1,null,66);later(WAIT*2);assert.equal(a.clicks,0);
});
