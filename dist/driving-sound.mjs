import {drivingReadout} from './race-hud.mjs?v=drive-feel-1';
import {watchUpshifts} from './gearbox.mjs?v=shift-spark-1';
import {tyreSlip} from './tyre-feel.mjs?v=shift-marks-1';
import {ENGINE_WORKLET_NAME,createCrackleState,createEngineSynth,stepCrackle} from './engine-sound.mjs?v=shift-marks-1';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// Synthesised six-cylinder engine layered over a light CC0 mechanical bed; pitch and load follow
// the car's gearbox RPM and throttle state. Feedback for driving, not a measured car recording.
export function drivingSoundState({player,active=false,throttle=false,view='chase',tyres=false}={}){
 if(!active||!player)return {active:false,rate:1,rpm:1050,load:0,throttle:false,shifting:false,synth:0,engine:0,road:0,cutoff:4000,roadHz:600,squeal:0,squealHz:900,lag:.06};
 const readout=drivingReadout(player),speed=Number.isFinite(player.speed)?Math.max(0,player.speed):0;
 const rpm=Number.isFinite(readout.rpm)?clamp(readout.rpm,800,8600):1050;
 // The sound follows the push: in an upshift it softens as the pitch drops but never stops,
 // and it comes back fuller while the extra push lasts.
 const box=player.gearbox,shifting=!!box?.shifting,onThrottle=!!throttle;
 const pull=clamp(box?.pull??(shifting?.2:1),0,1),surge=onThrottle?clamp(box?.surge||0,0,1):0,load=onThrottle?.5+.5*pull:0;
 const slip=clamp(Number(player.driftLevel)||0,0,1),rough=player.surface==='grass'?1.7:player.surface==='runoff'?1.2:1;
 const squeal=tyres?tyreSlip(player):0,cutoff=view==='cockpit'?1800:view==='hood'?2900:3600;
 return {active:true,rate:clamp(.65+rpm/4600,.8,2.35),rpm,load,throttle:onThrottle,shifting,unload:onThrottle?1-pull:0,surge,synth:.28*(1+.18*surge),
  engine:.075+.165*load+.035*readout.ratio+.03*surge,road:clamp(speed/38,0,1)*.025*rough+slip*.04,cutoff,roadHz:650+slip*750,
  squeal:(view==='cockpit'?.05:.07)*squeal**1.5,squealHz:820+squeal*240,lag:shifting?.035:.05};
}
export function speedSoundState(target,{rateScale=1,wind=0,crossing=0}={}){
 const baseRpm=Number.isFinite(target.rpm)?target.rpm:1050;
 return {...target,rate:clamp(1+(target.rate-1)*rateScale,.65,3.1),
  rpm:target.active?clamp(1050+(baseRpm-1050)*(1+(rateScale-1)*.35),800,8800):baseRpm,
  wind:target.active?wind:0,crossing:target.active?crossing:0};
}
export function createDrivingSound({
 contextFactory=()=>new (globalThis.AudioContext||globalThis.webkitAudioContext)(),
 fetchAudio=()=>fetch(new URL('./assets/audio/engine-loop.wav',import.meta.url)),
 workletUrl=new URL('./engine-sound.mjs?v=shift-marks-1',import.meta.url),
 workletNodeFactory=(ctx,name,options)=>new globalThis.AudioWorkletNode(ctx,name,options),
}={}){
 let context=null,enabled=true,loading=null,buffer=null,workletReady=false,nodes=null,status='locked',disposed=false,started=0,engineMode='none';
 let target=drivingSoundState(),lastUpdateAt=null,crackle=createCrackleState();
 const shifted=watchUpshifts();
 let downs=null;
 const isOffline=()=>typeof context?.startRendering==='function';
 const quiet=()=>{
  shifted(null);downs=null;lastUpdateAt=null;crackle=createCrackleState();
  if(!nodes)return;
  nodes.master.gain.cancelScheduledValues(context.currentTime);nodes.master.gain.setValueAtTime(0,context.currentTime);
  if(nodes.synthNode){try{nodes.synthNode.port?.postMessage('stop');}catch{}nodes.synthNode.disconnect();}
  if(nodes.scriptNode){nodes.scriptNode.onaudioprocess=null;nodes.scriptNode.disconnect();}
  for(const source of [nodes.engine,nodes.road,...(nodes.squealTone?[nodes.squealTone]:[])]){source.stop();source.disconnect();}
  for(const node of [nodes.engineGain,nodes.roadGain,nodes.engineFilter,nodes.roadFilter,nodes.master,nodes.limiter,...(nodes.squealNodes||[]),...(nodes.speedNodes||[])])node.disconnect();
  nodes=null;
 };
 function ensureNodes(){
  if(nodes||!buffer||!enabled||disposed||!target.active||(!isOffline()&&context?.state!=='running'))return;
  const engine=context.createBufferSource(),road=context.createBufferSource(),engineGain=context.createGain(),roadGain=context.createGain(),engineFilter=context.createBiquadFilter(),roadFilter=context.createBiquadFilter(),master=context.createGain(),limiter=context.createDynamicsCompressor();
  engine.buffer=buffer;engine.loop=true;
  const noise=context.createBuffer(1,context.sampleRate,context.sampleRate),data=noise.getChannelData(0);let seed=123456789,previous=0;
  for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;previous=.7*previous+.3*(seed/2147483648-1);data[i]=previous;}
  road.buffer=noise;road.loop=true;engineFilter.type='lowpass';roadFilter.type='bandpass';roadFilter.Q.value=.55;
  master.gain.value=0;engineGain.gain.value=0;roadGain.gain.value=0;limiter.threshold.value=-12;limiter.knee.value=12;limiter.ratio.value=4;
  engine.connect(engineFilter).connect(engineGain).connect(master);road.connect(roadFilter).connect(roadGain).connect(master);master.connect(limiter).connect(context.destination);
  let synthNode=null,scriptNode=null,scriptSynth=null;
  if(workletReady){
   try{synthNode=workletNodeFactory(context,ENGINE_WORKLET_NAME,{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[1]});synthNode.connect(master);engineMode='worklet';}
   catch{synthNode=null;}
  }
  if(!synthNode&&typeof context.createScriptProcessor==='function'){
   try{
    scriptNode=context.createScriptProcessor(2048,1,1);scriptSynth=createEngineSynth(context.sampleRate);
    scriptNode.onaudioprocess=event=>{scriptSynth.render(event.outputBuffer.getChannelData(0));};
    scriptNode.connect(master);engineMode='script';
   }catch{scriptNode=scriptSynth=null;}
  }
  if(!synthNode&&!scriptNode)engineMode='sample';
  nodes={engine,road,engineGain,roadGain,engineFilter,roadFilter,master,limiter,noise,synthNode,scriptNode,scriptSynth};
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
  ensureNodes();if(!nodes)return;const at=context.currentTime,lag=target.lag??.05;
  const bedGain=(nodes.synthNode||nodes.scriptSynth)?target.engine*.18:target.engine;
  for(const [param,value] of [[nodes.engine.playbackRate,target.rate],[nodes.engineGain.gain,bedGain],[nodes.roadGain.gain,target.road],[nodes.engineFilter.frequency,target.cutoff],[nodes.roadFilter.frequency,target.roadHz]])param.setTargetAtTime(value,at,lag);
  if(nodes.synthNode){
   const p=nodes.synthNode.parameters;
   p.get('rpm').setTargetAtTime(target.rpm,at,lag);
   p.get('load').setTargetAtTime(target.load,at,target.load>.5?.035:.06);
   p.get('throttle').setValueAtTime(target.throttle?1:0,at);
   p.get('shift').setTargetAtTime(target.unload||0,at,.03);
   p.get('surge').setTargetAtTime(target.surge||0,at,.04);
   p.get('cutoff').setTargetAtTime(target.cutoff,at,.06);
   p.get('level').setTargetAtTime(target.synth,at,.04);
  }else if(nodes.scriptSynth){
   nodes.scriptSynth.setTargets({rpm:target.rpm,load:target.load,throttle:target.throttle,shift:target.unload||0,surge:target.surge||0,cutoff:target.cutoff,level:target.synth});
  }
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
 // A crisp exhaust crack as the push returns after an upshift, and a softer blip on each downshift.
 // Phone speakers hardly play the thump, so the crack carries it there.
 function pop(up){
  if(!nodes)return;const at=context.currentTime,burst=context.createBufferSource(),tone=context.createBiquadFilter(),gain=context.createGain(),crack=up&&context.createBiquadFilter(),snap=up&&context.createGain(),thump=context.createOscillator(),body=context.createGain();
  burst.buffer=nodes.noise;tone.type='lowpass';tone.frequency.value=up?900:1500;
  gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(up?.22:.10,at+.010);gain.gain.setTargetAtTime(0,at+.012,up?.03:.02);
  thump.type='sine';thump.frequency.setValueAtTime(up?110:150,at);thump.frequency.exponentialRampToValueAtTime(up?55:90,at+.08);
  body.gain.setValueAtTime(0,at);body.gain.linearRampToValueAtTime(up?.2:.07,at+.008);body.gain.setTargetAtTime(0,at+.01,.035);
  burst.connect(tone).connect(gain).connect(nodes.master);thump.connect(body).connect(nodes.master);
  if(up){
   crack.type='bandpass';crack.frequency.value=2300;crack.Q.value=.8;
   snap.gain.setValueAtTime(0,at);snap.gain.linearRampToValueAtTime(1.4,at+.002);snap.gain.setTargetAtTime(0,at+.004,.018);
   burst.connect(crack).connect(snap).connect(nodes.master);
  }
  burst.start(at,Math.random()*.8);burst.stop(at+.2);thump.start(at);thump.stop(at+.2);
  thump.onended=()=>{for(const node of [burst,tone,gain,crack,snap,thump,body])if(node)node.disconnect();};
 }
 function listen(state){
  if(target.active&&enabled&&!disposed){
   const now=context?.currentTime,dt=Number.isFinite(state.dt)?state.dt:(Number.isFinite(now)&&lastUpdateAt!==null&&now>lastUpdateAt?Math.min(.1,now-lastUpdateAt):1/60);
   lastUpdateAt=Number.isFinite(now)?now:lastUpdateAt;
   stepCrackle(crackle,{rpm:target.rpm,throttle:target.throttle,shifting:target.shifting,dt});
  }
  const box=state.player?.gearbox;
  if(!box||!nodes||!target.active){shifted(null);downs=null;return;}
  if(shifted(box)&&state.throttle)pop(true);
  if(downs!==null&&box.downs===downs+1){
   pop(false);
   const at=context.currentTime;
   if(nodes.synthNode){const blip=nodes.synthNode.parameters.get('blip');blip.cancelScheduledValues(at);blip.setValueAtTime(.55,at);blip.setTargetAtTime(0,at+.018,.032);}
   else if(nodes.scriptSynth)nodes.scriptSynth.triggerBlip(.55);
  }
  downs=box.downs;
 }
 async function unlock(){
  if(!enabled||disposed)return;
  try{
   context??=contextFactory();if(!isOffline()&&context.state!=='running')await context.resume();
   if(!loading){
    status='loading';
    loading=(async()=>{
     const workletLoad=context.audioWorklet?.addModule?Promise.resolve().then(()=>context.audioWorklet.addModule(workletUrl)).then(()=>true,()=>false):Promise.resolve(false);
     const [loaded,response]=await Promise.all([workletLoad,fetchAudio()]);
     workletReady=loaded;
     if(!response.ok)throw Error('Audio unavailable');
     buffer=await context.decodeAudioData(await response.arrayBuffer());
     status='ready';
    })().catch(()=>{status='unavailable';});
   }
   await loading;apply();
  }catch{status='unavailable';quiet();}
 }
 return {unlock,update(state){target=drivingSoundState(state);if(state.speedEffects)target=speedSoundState(target,state.speedEffects);apply();listen(state);},stop(){target=drivingSoundState();quiet();},
  get enabled(){return enabled;},set enabled(value){enabled=!!value;if(!enabled)quiet();},
  stats(){return {enabled,status,playing:!!nodes,started,engineMode,rate:target.rate,rpm:target.rpm,load:target.load,crackle:crackle.windowLeft>0,crackleEvents:crackle.events,squeal:target.squeal||0,...(target.wind===undefined?{}:{wind:target.wind,crossing:target.crossing,speedGraph:!!nodes?.speedNodes})};},
  dispose(){disposed=true;quiet();context?.close().catch(()=>{});}
 };
}
