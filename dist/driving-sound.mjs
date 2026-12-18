import {drivingReadout} from './race-hud.mjs?v=drive-feel-1';
import {tyreSlip} from './tyre-feel.mjs?v=drive-feel-1';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// Generic CC0 engine recording; pitch follows the same game RPM readout as the HUD.
// This is feedback for driving, not a measured simulation of the named vehicles.
export function drivingSoundState({player,active=false,throttle=false,view='chase',tyres=false}={}){
 if(!active||!player)return {active:false,rate:1,engine:0,road:0,cutoff:4000,roadHz:600,squeal:0,squealHz:900,lag:.06};
 const readout=drivingReadout(player),speed=Number.isFinite(player.speed)?Math.max(0,player.speed):0;
 // While a gear changes the engine is briefly unloaded, so it drops in volume as well as pitch.
 const shifting=!!player.gearbox?.shifting,load=throttle?(shifting?.15:1):0,slip=clamp(Number(player.driftLevel)||0,0,1),rough=player.surface==='grass'?1.7:player.surface==='runoff'?1.2:1;
 const squeal=tyres?tyreSlip(player):0;
 return {active:true,rate:clamp(.65+readout.rpm/4600,.8,2.35),engine:.13+.10*load+.035*readout.ratio,road:clamp(speed/38,0,1)*.025*rough+slip*.04,cutoff:view==='cockpit'?1800:3600,roadHz:650+slip*750,
  squeal:(view==='cockpit'?.05:.07)*squeal**1.5,squealHz:820+squeal*240,lag:shifting?.02:.06};
}
export function speedSoundState(target,{rateScale=1,wind=0,crossing=0}={}){
 return {...target,rate:clamp(1+(target.rate-1)*rateScale,.65,3.1),wind:target.active?wind:0,crossing:target.active?crossing:0};
}
export function createDrivingSound({contextFactory=()=>new (globalThis.AudioContext||globalThis.webkitAudioContext)(),fetchAudio=()=>fetch(new URL('./assets/audio/engine-loop.wav',import.meta.url))}={}){
 let context=null,enabled=true,loading=null,buffer=null,nodes=null,status='locked',disposed=false,started=0;
 let target=drivingSoundState();
 let shifts=null,downs=null;
 const quiet=()=>{shifts=downs=null;if(!nodes)return;nodes.master.gain.cancelScheduledValues(context.currentTime);nodes.master.gain.setValueAtTime(0,context.currentTime);for(const source of [nodes.engine,nodes.road,...(nodes.squealTone?[nodes.squealTone]:[])]){source.stop();source.disconnect();}for(const node of [nodes.engineGain,nodes.roadGain,nodes.engineFilter,nodes.roadFilter,nodes.master,nodes.limiter,...(nodes.squealNodes||[]),...(nodes.speedNodes||[])])node.disconnect();nodes=null;};
 function ensureNodes(){
  if(nodes||!buffer||!enabled||disposed||!target.active||context?.state!=='running')return;
  const engine=context.createBufferSource(),road=context.createBufferSource(),engineGain=context.createGain(),roadGain=context.createGain(),engineFilter=context.createBiquadFilter(),roadFilter=context.createBiquadFilter(),master=context.createGain(),limiter=context.createDynamicsCompressor();
  engine.buffer=buffer;engine.loop=true;
  const noise=context.createBuffer(1,context.sampleRate,context.sampleRate),data=noise.getChannelData(0);let seed=123456789,previous=0;
  for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;previous=.7*previous+.3*(seed/2147483648-1);data[i]=previous;}
  road.buffer=noise;road.loop=true;engineFilter.type='lowpass';roadFilter.type='bandpass';roadFilter.Q.value=.55;
  master.gain.value=0;engineGain.gain.value=0;roadGain.gain.value=0;limiter.threshold.value=-12;limiter.knee.value=12;limiter.ratio.value=4;
  engine.connect(engineFilter).connect(engineGain).connect(master);road.connect(roadFilter).connect(roadGain).connect(master);master.connect(limiter).connect(context.destination);
  nodes={engine,road,engineGain,roadGain,engineFilter,roadFilter,master,limiter,noise};
  engine.start();road.start();started++;master.gain.setTargetAtTime(.65,context.currentTime,.04);
 }
 // Tyre squeal: a wavering tone near 900 Hz with a thin band of hiss on top. It is built the
 // first time the tyres slide and then kept for the rest of the session.
 function updateSqueal(){
  if(nodes.squealTone||!(target.squeal>0))return;
  const squealTone=context.createOscillator(),wobble=context.createGain(),toneFilter=context.createBiquadFilter(),hiss=context.createBiquadFilter(),squealGain=context.createGain();
  squealTone.type='triangle';squealTone.frequency.value=900;wobble.gain.value=140;toneFilter.type='bandpass';toneFilter.Q.value=2.5;toneFilter.frequency.value=1250;
  hiss.type='bandpass';hiss.Q.value=8;hiss.frequency.value=1500;squealGain.gain.value=0;
  nodes.road.connect(wobble).connect(squealTone.detune);squealTone.connect(toneFilter).connect(squealGain);nodes.road.connect(hiss).connect(squealGain);squealGain.connect(nodes.master);
  squealTone.start();Object.assign(nodes,{squealTone,squealGain,squealNodes:[wobble,toneFilter,hiss,squealGain]});
 }
 function updateSpeedNodes(){
  const {road,master,speedNodes}=nodes;
  if(target.wind===undefined){
   if(speedNodes){
    road.disconnect(speedNodes[0]);road.disconnect(speedNodes[2]);
    for(const node of speedNodes)node.disconnect();
    delete nodes.speedNodes;
   }
  }else if(!speedNodes){
   const windFilter=context.createBiquadFilter(),windGain=context.createGain(),passFilter=context.createBiquadFilter(),passGain=context.createGain();
   windFilter.type='bandpass';windFilter.frequency.value=1120;windFilter.Q.value=.55;
   passFilter.type='bandpass';passFilter.Q.value=.72;
   windGain.gain.value=passGain.gain.value=0;
   road.connect(windFilter).connect(windGain).connect(master);
   road.connect(passFilter).connect(passGain).connect(master);
   nodes.speedNodes=[windFilter,windGain,passFilter,passGain];
  }
 }
 function apply(){
  if(!enabled||!target.active||disposed){quiet();return;}
  ensureNodes();if(!nodes)return;const at=context.currentTime;
  for(const [param,value] of [[nodes.engine.playbackRate,target.rate],[nodes.engineGain.gain,target.engine],[nodes.roadGain.gain,target.road],[nodes.engineFilter.frequency,target.cutoff],[nodes.roadFilter.frequency,target.roadHz]])param.setTargetAtTime(value,at,target.lag??.06);
  updateSqueal();
  if(nodes.squealTone){nodes.squealGain.gain.setTargetAtTime(target.squeal||0,at,.05);nodes.squealTone.frequency.setTargetAtTime(target.squealHz||900,at,.08);}
  updateSpeedNodes();
  if(nodes.speedNodes){
   const [windFilter,windGain,passFilter,passGain]=nodes.speedNodes;
   windGain.gain.setTargetAtTime(target.wind,at,.10);
   windFilter.frequency.setTargetAtTime(target.cutoff<2000?780:1120,at,.10);
   if(target.crossing){
    passGain.gain.cancelScheduledValues(at);
    passGain.gain.setValueAtTime(0,at);
    passGain.gain.linearRampToValueAtTime(target.crossing,at+.035);
    passGain.gain.setTargetAtTime(0,at+.035,.060);
    passFilter.frequency.setValueAtTime(1600,at);
    passFilter.frequency.exponentialRampToValueAtTime(560,at+.17);
   }
  }
 }
 // A short exhaust bark on each upshift under power, and a softer blip on each downshift.
 function pop(up){
  if(!nodes)return;const at=context.currentTime,burst=context.createBufferSource(),tone=context.createBiquadFilter(),gain=context.createGain(),thump=context.createOscillator(),body=context.createGain();
  burst.buffer=nodes.noise;tone.type='lowpass';tone.frequency.value=up?900:1500;
  gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(up?.30:.12,at+.006);gain.gain.setTargetAtTime(0,at+.012,up?.03:.02);
  thump.type='sine';thump.frequency.setValueAtTime(up?110:150,at);thump.frequency.exponentialRampToValueAtTime(up?55:90,at+.08);
  body.gain.setValueAtTime(0,at);body.gain.linearRampToValueAtTime(up?.22:.08,at+.005);body.gain.setTargetAtTime(0,at+.01,.035);
  burst.connect(tone).connect(gain).connect(nodes.master);thump.connect(body).connect(nodes.master);
  burst.start(at,Math.random()*.8);burst.stop(at+.2);thump.start(at);thump.stop(at+.2);
  thump.onended=()=>{for(const node of [burst,tone,gain,thump,body])node.disconnect();};
 }
 function listen(state){
  const box=state.player?.gearbox;
  if(!box||!nodes||!target.active){shifts=downs=null;return;}
  if(shifts!==null&&box.shifts===shifts+1&&state.throttle)pop(true);
  if(downs!==null&&box.downs===downs+1)pop(false);
  shifts=box.shifts;downs=box.downs;
 }
 async function unlock(){
  if(!enabled||disposed)return;
  try{
   context??=contextFactory();if(context.state!=='running')await context.resume();
   if(!loading){status='loading';loading=(async()=>{const response=await fetchAudio();if(!response.ok)throw Error('Audio unavailable');buffer=await context.decodeAudioData(await response.arrayBuffer());status='ready';})().catch(()=>{status='unavailable';});}
   await loading;apply();
  }catch{status='unavailable';quiet();}
 }
 return {unlock,update(state){target=drivingSoundState(state);if(state.speedEffects)target=speedSoundState(target,state.speedEffects);apply();listen(state);},stop(){target=drivingSoundState();quiet();},
  get enabled(){return enabled;},set enabled(value){enabled=!!value;if(!enabled)quiet();},
  stats(){return {enabled,status,playing:!!nodes,started,rate:target.rate,squeal:target.squeal||0,...(target.wind===undefined?{}:{wind:target.wind,crossing:target.crossing,speedGraph:!!nodes?.speedNodes})};},
  dispose(){disposed=true;quiet();context?.close().catch(()=>{});}
 };
}
