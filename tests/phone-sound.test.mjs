import test from 'node:test';
import assert from 'node:assert/strict';
import {createDrivingSound} from '../dist/driving-sound.mjs';
import {createImpactSound} from '../dist/collision-feel.mjs';
import {playInSilentMode,soundReport} from '../dist/phone-audio.mjs';
const moving={active:true,throttle:true,player:{speed:20,forwardSpeed:20,driftLevel:0}},turns=async()=>{for(let i=0;i<30;i++)await Promise.resolve();};
// A phone that answers resume() only when `allow` says so.
function phone(){
 const made=[],state={allow:true,now:0};
 const param=()=>({value:0,setTargetAtTime(){},setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},cancelScheduledValues(){}});
 const node=()=>({connect(to){return to;},disconnect(){},start(){},stop(){},gain:param(),frequency:param(),detune:param(),playbackRate:param(),Q:param(),threshold:param(),knee:param(),ratio:param()});
 const contextFactory=()=>{const c={state:'suspended',sampleRate:100,currentTime:0,resumes:0,destination:node(),createGain:node,createBiquadFilter:node,createDynamicsCompressor:node,createBufferSource:node,createOscillator:node,
  createBuffer:(_,n)=>({getChannelData:()=>new Float32Array(n)}),resume(){c.resumes++;if(!state.allow)return new Promise(()=>{});c.state='running';return Promise.resolve();},async close(){c.state='closed';},async decodeAudioData(){return {};}};made.push(c);return c;};
 const session={type:'auto'},audio=createDrivingSound({contextFactory,session,clock:()=>state.now,fetchAudio:async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)})});
 return {audio,made,state,session};
}
test('the race is heard in silent mode, and other apps get the phone back when the sound is switched off',async()=>{
 const {audio,session}=phone();assert.equal(session.type,'auto');
 await audio.unlock();assert.equal(session.type,'playback');
 audio.enabled=false;assert.equal(session.type,'auto');
 await audio.unlock();assert.equal(session.type,'auto');
 assert.equal(playInSilentMode(true,undefined),null);
});
test('a press that the phone refuses does not keep the next lift from starting the sound',async()=>{
 const {audio,made,state}=phone();audio.update(moving);
 state.allow=false;audio.unlock({gesture:false});await turns();assert.equal(audio.stats().playing,false);
 state.now=5000;audio.unlock({gesture:false});assert.equal(made.length,1);
 state.allow=true;audio.unlock();await turns();assert.equal(audio.stats().playing,true);assert.equal(made.length,1);
});
test('sound that a call stopped comes back, with a new context when the old one no longer answers',async()=>{
 const {audio,made,state}=phone();audio.update(moving);await audio.unlock();assert.equal(audio.stats().playing,true);
 made[0].state='interrupted';audio.stop();audio.update(moving);assert.equal(audio.stats().playing,false);
 await audio.unlock();assert.equal(made.length,1);assert.equal(audio.stats().playing,true);
 made[0].state='interrupted';audio.stop();audio.update(moving);state.allow=false;
 audio.unlock();state.now+=1000;audio.unlock();assert.equal(made.length,1);
 state.now+=1000;state.allow=true;audio.unlock();await turns();
 assert.equal(made.length,2);assert.equal(made[0].state,'closed');assert.equal(audio.stats().playing,true);
 // Running by its own word, but its clock stands still.
 state.now+=2000;await audio.unlock();assert.equal(made.length,2);
 state.now+=2000;audio.unlock();await turns();assert.equal(made.length,3);assert.equal(audio.stats().playing,true);
 // A clock that moves is left alone.
 for(let i=0;i<5;i++){state.now+=2000;made[2].currentTime+=2;await audio.unlock();}assert.equal(made.length,3);
});
test('an engine worklet that never answers does not keep the sound away',async()=>{
 const {audio,made}=phone(),context=()=>made[0];
 const slow=createDrivingSound({contextFactory:()=>{const c=new Proxy({},{get:(_,k)=>k==='audioWorklet'?{addModule:()=>new Promise(()=>{})}:typeof context()[k]==='function'?context()[k].bind(context()):context()[k]});return c;},session:null,workletWait:5,fetchAudio:async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)})});
 await audio.unlock();slow.update(moving);await slow.unlock();assert.equal(slow.stats().status,'ready');assert.equal(slow.stats().playing,true);
});
test('a collision plays through the same audio as the engine, also after it was replaced',()=>{
 let context=null,played=0;const impact=createImpactSound(()=>context),hit={level:'light'},node=()=>({gain:{},frequency:{},connect(to){return to;},start(){played++;}});
 const make=at=>({state:'running',currentTime:at,sampleRate:100,destination:node(),createBuffer:(_,n)=>({getChannelData:()=>new Float32Array(n)}),createBufferSource:node,createBiquadFilter:node,createGain:node});
 impact.play(hit);assert.equal(played,0);context=make(50);impact.play(hit);impact.play(hit);assert.equal(played,1);
 context=make(.2);impact.play(hit);assert.equal(played,2);impact.enabled=false;context=make(9);impact.play(hit);assert.equal(played,2);
});
test('the sound check says in plain words what the phone did',async()=>{
 assert.match(soundReport({enabled:false}),/켜 주세요/);assert.match(soundReport({enabled:true}),/못 내요/);
 assert.match(soundReport({enabled:true,state:'interrupted',moved:false,session:'playback',engine:'loading'}),/막았어요.*I0PL/);
 assert.match(soundReport({enabled:true,state:'running',moved:false,session:null,engine:'ready'}),/멈춰 있어요.*R0-R/);
 assert.match(soundReport({enabled:true,state:'running',moved:true,session:'playback',engine:'ready'}),/소리를 냈어요.*R1PR/);
 const {audio}=phone(),r=await audio.tryOut();assert.deepEqual([r.enabled,r.state,r.moved,r.session],[true,'running',false,'playback']);
});
