import test from 'node:test';
import assert from 'node:assert/strict';
import {RACE_CAR} from '../dist/race-handling.mjs';
import {createCar,stepCar,DT} from '../dist/handling-physics.mjs';
import {GEARBOX,watchUpshifts} from '../dist/gearbox.mjs';
import {drivingReadout} from '../dist/race-hud.mjs';
import {tyreSlip} from '../dist/tyre-feel.mjs';
import {createDrivingSound,drivingSoundState} from '../dist/driving-sound.mjs';

const launch=(vehicle,seconds)=>{
 const s=createCar(0),trace=[];
 for(let t=0;t<seconds;t+=DT){const before=s.u;stepCar(s,{throttle:1},DT,{walls:false,vehicle});trace.push({t,gear:s.gearbox?.gear,shifting:s.gearbox?.shiftLeft>0,accel:(s.u-before)/DT,rpm:s.gearbox?.rpm});}
 return {s,trace};
};

test('upshift: it is over in about .15 s with part of the push kept, then the push returns stronger and settles',()=>{
 const box=GEARBOX;assert.ok(box.shift+box.rise<=.15);
 const {s,trace}=launch({...RACE_CAR,gearbox:box},40);
 assert.equal(s.gearbox.gear,6);assert.equal(s.gearbox.shifts,5);
 for(const gear of [2,3,4]){
  const first=trace.findIndex(p=>p.gear===gear),at=seconds=>trace[first+Math.round(seconds/DT)];
  const before=trace[first-3].accel,span=trace.slice(first,first+Math.round((box.shift+box.rise)/DT)).map(p=>p.accel);
  const low=Math.min(...span)/before;
  assert.ok(low>.2&&low<.45,`part of the push stays in gear ${gear}: ${low}`);
  assert.ok(at(box.fall/2).accel>before*.2&&at(box.fall/2).accel<before*.85,'the push fades instead of stopping dead');
  const peak=Math.max(...trace.slice(first+Math.round(box.shift/DT),first+Math.round((box.shift+.3)/DT)).map(p=>p.accel));
  assert.ok(peak>before*1.15,`the push returns stronger in gear ${gear}: ${peak} vs ${before}`);
  assert.ok(at(box.shift+1.1).accel<before,'the extra push settles');
  assert.ok(at(box.shift).rpm<trace[first-3].rpm,'the engine drops in revs');
 }
 assert.ok(trace.every(p=>p.rpm<=box.redline*1.03));
});

test('gears keep straight-line pace close to the smooth engine',()=>{
 const time=(vehicle,kmh)=>{const s=createCar(0);let t=0;while(s.u<kmh/3.6&&t<30){stepCar(s,{throttle:1},DT,{walls:false,vehicle});t+=DT;}return t;};
 const smooth={...RACE_CAR,gearbox:null};
 for(const kmh of [100,200])assert.ok(Math.abs(time(RACE_CAR,kmh)-time(smooth,kmh))<.2,kmh+' km/h');
});

test('the exhaust flash hears of every upshift once, even one between two frames',()=>{
 const done=watchUpshifts(),at=(shifts,shifting=false)=>done({shifts,shifting});
 assert.equal(at(3),false,'joining a car that already shifted is not a shift');
 assert.equal(at(4,true),false);assert.equal(at(4,true),false);
 assert.equal(at(4),true,'as the push returns');assert.equal(at(4),false);
 assert.equal(at(5),true,'a whole shift between two frames');
 assert.equal(done(null),false);assert.equal(at(0),false,'a new race starts clean');assert.equal(at(1),true);
});

test('slowing down drops gears without a cut, and the readout shows the real gear',()=>{
 const s=createCar(0);
 for(let t=0;t<12;t+=DT)stepCar(s,{throttle:1},DT,{walls:false,vehicle:RACE_CAR});
 const top=s.gearbox.gear;
 for(let t=0;t<6;t+=DT)stepCar(s,{brake:1},DT,{walls:false,vehicle:RACE_CAR});
 assert.ok(s.gearbox.downs>=top-1&&s.gearbox.gear<=2);
 const box={gear:3,rpm:6100,shifting:false};
 assert.equal(drivingReadout({speed:30,forwardSpeed:30,gearbox:box}).gear,'3');
 assert.equal(drivingReadout({speed:30,forwardSpeed:30,gearbox:box}).rpm,6100);
 assert.equal(drivingReadout({speed:4,forwardSpeed:-4,gearbox:box}).gear,'R');
});

test('tyre feel starts near the grip limit and follows a drift',()=>{
 assert.equal(tyreSlip({tyreUse:.85,speed:30}),0);
 assert.ok(tyreSlip({tyreUse:1.1,speed:30})>.3);
 assert.equal(tyreSlip({tyreUse:1.6,speed:30}),1);
 assert.equal(tyreSlip({tyreUse:1.6,speed:2}),0,'no squeal while creeping');
 assert.equal(tyreSlip({tyreUse:0,speed:30,driftLevel:.7}),.7);
});

test('sound: squeal only when switched on, and a shift unloads the engine',()=>{
 const player={speed:30,forwardSpeed:30,tyreUse:1.4,gearbox:{gear:3,rpm:5000,shifting:false,shifts:2,downs:0}};
 assert.equal(drivingSoundState({active:true,throttle:true,player}).squeal,0);
 assert.ok(drivingSoundState({active:true,throttle:true,player,tyres:true}).squeal>.03);
 const pulling=drivingSoundState({active:true,throttle:true,player}),shifting=drivingSoundState({active:true,throttle:true,player:{...player,gearbox:{...player.gearbox,shifting:true}}});
 assert.ok(shifting.engine<pulling.engine);
 // It softens with the push, never stops, and comes back fuller than before.
 const at=(pull,surge=0)=>drivingSoundState({active:true,throttle:true,player:{...player,gearbox:{...player.gearbox,shifting:pull<1,pull,surge}}});
 assert.ok(at(.5).engine<at(1).engine&&at(0).engine<at(.5).engine&&at(0).load>=.5);
 assert.ok(at(1.3,1).engine>at(1).engine&&at(1.3,1).synth>at(1).synth&&at(1).synth===pulling.synth);
});

test('the squeal is added once, a gear change adds nothing, and all of it is torn down with the session',async()=>{
 const param=()=>({value:0,setTargetAtTime(v){this.value=v;},setValueAtTime(v){this.value=v;},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},cancelScheduledValues(){}});
 const sources=[],node=()=>({connect(d){return d;},disconnect(){},gain:param(),frequency:param(),Q:param(),threshold:param(),knee:param(),ratio:param(),detune:param()});
 const source=extra=>{const s={...node(),playbackRate:param(),stopped:0,start(){},stop(){this.stopped++;},...extra};sources.push(s);return s;};
 const context={state:'running',sampleRate:100,currentTime:0,destination:node(),createGain:node,createBiquadFilter:node,createDynamicsCompressor:node,createBuffer:(_,n)=>({getChannelData:()=>new Float32Array(n)}),
  createBufferSource:()=>source(),createOscillator:()=>source({oscillator:true}),async resume(){},async close(){context.state='closed';},async decodeAudioData(){return {};}};
 const audio=createDrivingSound({contextFactory:()=>context,fetchAudio:async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)})});
 const player={speed:30,forwardSpeed:30,tyreUse:.5,gearbox:{gear:2,rpm:5000,shifting:false,shifts:1,downs:0}};
 audio.update({active:true,throttle:true,tyres:true,player});await audio.unlock();
 assert.equal(sources.length,2);
 audio.update({active:true,throttle:true,tyres:true,player:{...player,tyreUse:1.3}});
 audio.update({active:true,throttle:true,tyres:true,player:{...player,tyreUse:1.3}});
 assert.equal(sources.filter(s=>s.oscillator).length,1,'one squeal tone');
 assert.ok(audio.stats().squeal>0);
 const count=sources.length;
 audio.update({active:true,throttle:true,tyres:true,player:{...player,gearbox:{...player.gearbox,gear:3,shifts:2,shifting:true}}});
 assert.equal(sources.length,count,'no knock while the push fades');
 for(let i=0;i<2;i++)audio.update({active:true,throttle:true,tyres:true,player:{...player,gearbox:{...player.gearbox,gear:3,shifts:2,shifting:false}}});
 assert.equal(sources.length,count,'and none as it returns');
 audio.stop();
 assert.ok(sources.slice(0,count).every(s=>s.stopped===1));
 audio.dispose();
});
