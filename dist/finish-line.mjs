import {clamp,nearestTrack,trackFrame} from './race-core.mjs?v=economy-2';

// While the next car is still far up the road the wait is played faster, and it slows to real time as the car comes near.
const GAP=5.6, EXIT=45, HURRY=3, NEAR=60, FAR=130;

// Keep the classified order. Only the poses run on, with no tyre forces or collisions.
export function createRunout({physics,order,rank,elapsed,reduced,onArrival}){
 const {track,entries,opponentLevel:level,lapFactor=1}=physics;
 let age=0,allIn=rank===order.length?0:null;
 const cars=order.map((id,index)=>{
  const entry=entries.find(e=>e.r.id===id),{r}=entry;
  const near=nearestTrack(track,r.x,r.z);
  const pace=level?.gridPace?.[entry.index-1]??1;
  const target=(level?.straight??42)*pace;
  const crossed=index<rank;
  // A finisher's credited distance no longer advances in the race simulation.
  const ahead=elapsed-r.finishTime>4?EXIT:Math.min(EXIT,near.s>track.length/2?0:near.s);
  const s=id==='player'?0:crossed?ahead:Math.min(-.01,r.distance-track.length);
  const speed=Math.max(crossed?12:0,r.speed);
  const lane=clamp(near.lateral,-6.25,6.25);
  const line=clamp((r.lane||0)*.65,-2,2);
  return {entry,id,s,speed,target,lane,line,crossed};
 });
 const mine=cars[rank-1];
 // Give cars already over the line room, even if a slow one was caught at the flag.
 for(let i=rank-2;i>=0;i--)cars[i].s=Math.min(EXIT,Math.max(cars[i].s,cars[i+1].s+GAP));
 for(let i=rank;i<cars.length;i++){
  const c=cars[i],front=cars[i-1];
  c.s=Math.min(c.s,front.s-GAP);
 }
 function pose(c,advance){
  const {s,lane,entry:e}=c,f=trackFrame(track,s);
  const state=e.s;
  state.x=f.x+f.rx*lane;state.z=f.z+f.rz*lane;
  state.heading=Math.atan2(f.tx,f.tz);
  state.u=s>=EXIT?0:c.speed;state.v=state.steer=state.yawRate=0;
  state.wheelAngle+=advance/.33;
  e.r.s=f.s;
  physics.sync(e,false);
 }
 for(const c of cars){
  const e=c.entry;
  e.flight=null;
  delete e.r.crash;
  Object.assign(e.r,{boosting:false,drifting:false,driftLevel:0,braking:false,driveMode:'coast'});
  e.motion.pitch=e.motion.roll=0;
  pose(c,0);
 }
 function step(dt){
  const slow=reduced?0:clamp(1-age,0,dt);
  age+=dt;
  const next=cars.find(c=>!c.crossed),far=next&&!slow?clamp((-next.s-NEAR)/(FAR-NEAR),0,1):0;
  const seconds=(dt-.65*slow)*(1+(HURRY-1)*far)/lapFactor;
  let front=null;
  for(const c of cars){
   if(c.s>=EXIT)continue;
   const was=c.s;
   if(c.crossed)c.speed=Math.max(10,c.speed-6*seconds);
   else c.speed+=clamp(c.target-c.speed,-5*seconds,7*seconds);
   c.s=Math.min(EXIT,was+c.speed*seconds);
   if(front&&c.s>front.s-GAP){
    c.s=Math.max(was,front.s-GAP);
    c.speed=Math.min(c.speed,front.speed);
   }
   if(!c.crossed&&c.s>=0){
    c.crossed=true;
    onArrival(c.id);
    if(c===cars.at(-1))allIn=age;
   }
   if(!c.crossed)c.lane+=(c.line-c.lane)*(1-Math.exp(-seconds*.95));
   pose(c,c.s-was);
   front=c;
  }
  const end=allIn===null?30:Math.min(30,Math.max(rank===1?4:2,allIn+1.2));
  return age+1e-8>=end;
 }
 return {step,lane:mine.lane,get age(){return age;},get allIn(){return allIn;}};
}

// Look up the home straight from just inside the rail. Reframe only on a resize.
export function placeFinishCamera(camera,track,groundHeight,lane){
 const f=trackFrame(track,0),portrait=camera.aspect<1;
 const side=lane>2?-1:1,offset=side*(portrait?5:7.9);
 const along=portrait?11.6:8,height=portrait?3:2.45;
 const aim=-1.25,across=lane*.68;
 const y=groundHeight(f.x,f.z);
 camera.up.set(0,1,0);
 camera.position.set(f.x+f.rx*offset+f.tx*along,y+height,f.z+f.rz*offset+f.tz*along);
 camera.lookAt(f.x+f.tx*aim+f.rx*across,y+.72,f.z+f.tz*aim+f.rz*across);
 camera.fov=portrait?74:34;camera.near=.12;
 camera.updateProjectionMatrix();
}
