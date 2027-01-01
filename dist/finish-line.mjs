import {clamp,finishRacer,nearestTrack,trackFrame} from './race-core.mjs?v=marina-cups-1';
import {poseBetween} from './frame-smoothing.mjs?v=marina-cups-1';

// Only the last half-second by the flag is needed. The physics engine replaces
// the wheel, orientation and body pose objects at each fixed step.
export function watchFinish(physics){
 const {entries,track}=physics,history=[];
 physics.onRaceStep=()=>{
  if(entries[0].r.distance<track.length-55){
   history.length=0;
   return;
  }
  const time=physics.time;
  history.push({time,cars:entries.map(e=>({...e.r}))});
  while(time-history[0].time>.55)history.shift();
 };
 return history;
}

function recordedCars(history,time){
 const i=history.findIndex(frame=>frame.time>=time);
 if(i<=0)return history[i===0?0:history.length-1].cars;
 const a=history[i-1],b=history[i],t=(time-a.time)/(b.time-a.time);
 return b.cars.map((car,j)=>{
  const old=a.cars[j];
  if(old.crash||car.crash)return t<.5?old:car;
  return {...car,...poseBetween(old,car,t)};
 });
}

// The replay never writes to the race. At the flag the same physics world
// resumes, with the game's normal driving guide taking over from the player.
export function createRunout({physics,order,rank,elapsed,onArrival,history=[],reduced=false,chase=false,onLive}){
 const {track,entries,lapFactor=1}=physics,mine=entries[0],player=mine.r;
 physics.onRaceStep=null;
 const lane=nearestTrack(track,player.x,player.z).lateral;
 const rate=chase||reduced?1:clamp(14/Math.max(1,player.speed),.18,.65);
 const lead=chase?0:Math.min(reduced?.24:.8*rate,(physics.time-(history[0]?.time??physics.time))*lapFactor);
 const cut=physics.time;
 let age=0,clock=-lead,tempo=rate,allIn=rank===order.length?0:null;
 let picture=lead>0?recordedCars(history,cut+clock/lapFactor):null;
 const waiting=new Set(order.slice(rank));
 function advance(dt){
  const input=mine.flight?{}:{...physics.route(mine),wheelCommand:true};
  const result=physics.step(dt,input,false);
  elapsed+=result.raceSeconds;
  onLive?.(result);
  for(const e of entries.slice(1)){
   const r=e.r;
   if(!waiting.has(r.id)||!finishRacer(r,track,elapsed))continue;
   waiting.delete(r.id);
   // Classification and cup points were saved at the player's finish.
   onArrival?.(r.id,order.indexOf(r.id)+1);
   if(!waiting.size)allIn=age;
  }
 }
 function step(dt){
  // Bound work after a slow frame. Keep real time for reduced motion.
  for(let left=Math.min(dt,.25);left>1e-8;){
   const slice=Math.min(left,1/30);
   left-=slice;
   const wake=clamp((clock-.12)/.24,0,1);
   tempo=rate+(1-rate)*wake*wake*(3-2*wake);
   const previous=clock;
   age+=slice;clock+=slice*tempo;
   if(clock<0){
    picture=recordedCars(history,cut+clock/lapFactor);
   }else{
    picture=null;
    advance(clock-Math.max(0,previous));
   }
  }
  // The waterfront finish stays at race speed and leaves the road visible behind the result.
  if(chase)return age+1e-8>=3.4;
  const end=allIn===null?30:Math.min(30,Math.max(rank===1?4:2,allIn+1.2));
  return age+1e-8>=end;
 }
 return {step,lane,chase,get picture(){return picture;},get age(){return age;},get pace(){return tempo;},get allIn(){return allIn;}};
}

// Look up the home straight from just inside the rail. Reframe only on a resize.
export function placeFinishCamera(camera,track,groundHeight,lane){
 const f=trackFrame(track,0),portrait=camera.aspect<1;
 const side=lane>2?-1:1,offset=side*(portrait?3.8:7.9);
 const along=portrait?13.2:8,height=portrait?3.25:2.45;
 const aim=portrait?-.8:-1.25,across=lane*(portrait?.86:.68);
 const y=groundHeight(f.x,f.z);
 camera.up.set(0,1,0);
 camera.position.set(f.x+f.rx*offset+f.tx*along,y+height,f.z+f.rz*offset+f.tz*along);
 camera.lookAt(f.x+f.tx*aim+f.rx*across,y+.72,f.z+f.tz*aim+f.rz*across);
 camera.fov=portrait?62:34;camera.near=.12;
 camera.updateProjectionMatrix();
}
