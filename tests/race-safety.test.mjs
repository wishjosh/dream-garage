import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {RacePhysics} from '../dist/race-handling.mjs';import {createCityCourse} from './fixtures/city-course.mjs';import {makeRacer,trackFrame,nearestTrack} from '../dist/race-core.mjs';
import {createRecovery,sampleRecovery,recoveryCause,recoveryVisual,isCityWater} from '../dist/course-recovery.mjs';import {installRaceTouchGuard} from '../dist/race-touch-guard.mjs';
const track=createCityCourse(),rigs=JSON.parse(fs.readFileSync(new URL('./fixtures/vehicle-rigs.json',import.meta.url)));
function setup(car='tavaculo',s=track.length*.04,others=[]){const r=makeRacer(track,{car,s}),p=new RacePhysics(track,[r,...others],rigs,{barriers:false,autoRecovery:true});return{r,p,e:p.entries[0]};}
function advance(p,seconds,dt=1/60){for(let t=0;t<seconds-1e-9;t+=dt)p.step(dt,{brake:true},false);}
function offset(p,s,lateral){const e=p.entries[0],f=trackFrame(track,s);Object.assign(e.s,{x:f.x+f.rx*lateral,z:f.z+f.rz*lateral,heading:Math.atan2(f.tx,f.tz),u:0,v:0,yawRate:0});p.placeBody(e);p.sync(e,false);}
test('road margins override decorative water and only sustained serious departures recover',()=>{assert.equal(recoveryCause(12,true),null);assert.equal(recoveryCause(12.1,true),'water');assert.equal(recoveryCause(20,false),'off-course');assert.equal(recoveryCause(30,false),'far');assert.ok(isCityWater(30,100));const s=createRecovery(15);for(let i=0;i<30;i++)assert.equal(sampleRecovery(s,{distance:8,s:20,inWater:true,dt:1/120,time:i/120}),null);assert.equal(s.anchorS,20);});
test('short departures reset their timer and do not accidentally accumulate',()=>{const s=createRecovery();for(let i=0;i<20;i++)assert.equal(sampleRecovery(s,{distance:20,s:0,inWater:true,dt:1/120,time:i/120}),null);sampleRecovery(s,{distance:8,s:5,inWater:true,dt:1/120,time:1});for(let i=0;i<20;i++)assert.equal(sampleRecovery(s,{distance:20,s:0,inWater:true,dt:1/120,time:1+i/120}),null);assert.equal(s.anchorS,5);});
for(const car of ['tavaculo','f2002'])test(car+' water recovery preserves distance and checkpoints, clears motion and blinks briefly',()=>{const{r,p,e}=setup(car),before={distance:r.distance,gate:r.gate,s:r.s};offset(p,r.s,22);assert.ok(isCityWater(r.x,r.z));advance(p,.6);assert.equal(p.recoveryStats().count,1);assert.equal(p.recoveryStats().lastReason,'water');assert.ok(p.recoveryStats().remaining>0);assert.ok(nearestTrack(track,r.x,r.z).distance<6);assert.equal(r.distance,before.distance);assert.equal(r.gate,before.gate);assert.ok(r.speed<.01);assert.equal(r.drifting,false);assert.equal(r.reverseBlocked,false);assert.equal(e.body.collisionResponse,true);advance(p,2);assert.equal(p.recoveryStats().count,1);assert.equal(p.recoveryStats().remaining,0);p.dispose();});
test('large dry departure recovers while a small road-edge excursion does not',()=>{const s=track.length*.6,{r,p}=setup('tavaculo',s);offset(p,s,9);advance(p,2);assert.equal(p.recoveryStats().count,0);offset(p,s,32);assert.ok(nearestTrack(track,r.x,r.z).distance>24);advance(p,.6);assert.equal(p.recoveryStats().count,1);assert.equal(p.recoveryStats().lastReason,'far');p.dispose();});
test('occupied recovery lanes wait and retry without placing cars on each other',()=>{const s=track.length*.04,others=[-3.2,0,3.2].map((lane,i)=>{const r=makeRacer(track,{id:'npc'+i,car:'f2002',s,lane});r.finished=true;return r;}),{r,p}=setup('tavaculo',s,others);offset(p,s,22);advance(p,.8);assert.equal(p.recoveryStats().count,0);assert.ok(nearestTrack(track,r.x,r.z).distance>12);for(const e of p.entries.slice(1)){e.s.x+=50;p.placeBody(e);}advance(p,.8);assert.equal(p.recoveryStats().count,1);for(const e of p.entries.slice(1))assert.ok(Math.hypot(r.x-e.s.x,r.z-e.s.z)>5.8);p.dispose();});
test('automatic recovery timing is stable across 30/60/120Hz presentation',()=>{const states=[];for(const dt of [1/30,1/60,1/120]){const{r,p}=setup();offset(p,r.s,22);advance(p,.6,dt);states.push([r.x,r.z,r.distance,p.recoveryStats().count,p.recoveryStats().remaining]);p.dispose();}for(const row of states.slice(1))row.forEach((x,i)=>assert.ok(Math.abs(x-states[0][i])<1e-7));});
test('blink is temporary and reduced-motion mode keeps the car visible',()=>{assert.equal(recoveryVisual(0).active,false);assert.equal(recoveryVisual(1.6).carVisible,true);assert.equal(recoveryVisual(1.3).carVisible,false);assert.equal(recoveryVisual(1.3,true).carVisible,true);});
test('selection, drag and callout stay blocked in the race and in menus, and only typing fields keep them',()=>{
 const root=new EventTarget();let active=true,cleared=0;const selection={isCollapsed:false,removeAllRanges(){cleared++;this.isCollapsed=true;}};root.defaultView={getSelection:()=>selection};
 const field={closest:selector=>selector.startsWith('input')?field:null},words={closest:()=>null};
 const guard=installRaceTouchGuard({root,isPlaying:()=>active}),types=['selectstart','contextmenu','dragstart'];
 const fire=(type,target)=>{const e=new Event(type,{cancelable:true});if(target)e.composedPath=()=>[target,root];root.dispatchEvent(e);return e.defaultPrevented;};
 for(const type of types)assert.equal(fire(type),true);assert.equal(cleared,1);
 for(const type of types)assert.equal(fire(type,field),true);
 active=false;for(const type of types){assert.equal(fire(type,words),true);assert.equal(fire(type,field),false);}
 // A selection that slips through in a menu is dropped, but not while the player is typing the car's number.
 selection.isCollapsed=false;fire('selectionchange');assert.equal(cleared,2);
 selection.isCollapsed=false;root.activeElement={shadowRoot:{activeElement:field}};fire('selectionchange');assert.equal(cleared,2);
 guard.dispose();active=true;assert.equal(fire('selectstart'),false);
});
test('every screen turns off word selection and the long-press menu',()=>{const css=fs.readFileSync(new URL('../dist/race-safety.css',import.meta.url),'utf8');
 const body=css.match(/(?:^|\n)body\{([^}]*)\}/)[1];for(const rule of ['-webkit-user-select:none','user-select:none','-webkit-touch-callout:none'])assert.ok(body.includes(rule));
 assert.match(css,/input:not\(\[type=checkbox\]\),textarea\{-webkit-user-select:text/);
 assert.match(fs.readFileSync(new URL('../dist/index.html',import.meta.url),'utf8'),/race-safety\.css/);});
test('a touch on a driving control is cancelled so no magnifier opens, while click buttons and menus keep theirs',()=>{
 const root=new EventTarget();let active=true;const guard=installRaceTouchGuard({root,isPlaying:()=>active});
 const touch=(clicked,cancelable=true)=>{const e=new Event('touchstart',{cancelable});Object.defineProperty(e,'target',{value:{closest:()=>clicked?{}:null}});root.dispatchEvent(e);return e.defaultPrevented;};
 assert.equal(touch(false),true);assert.equal(touch(true),false);assert.equal(touch(false,false),false);
 active=false;assert.equal(touch(false),false);active=true;guard.dispose();assert.equal(touch(false),false);
});
