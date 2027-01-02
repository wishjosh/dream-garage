import {carSize} from './race-coupes/catalog.mjs?v=songdo-garden-1';
import {RECOVERY,createRecovery,sampleRecovery,isCityWater,markRecovered} from './course-recovery.mjs?v=race-safety-1';
import {contactClosing,impactLevel,recoverImpact,kickBody} from './collision-feel.mjs?v=phone-sound-1';
import {ADVICE} from './race-advice.mjs?v=pedal-lamp-1';
import {assistedSteer,stabilize} from './driver-feel.mjs?v=shift-steer-1';
import {poseOf,poseBetween} from './frame-smoothing.mjs?v=marina-cups-1';
import {createBodyMotion,stepBodyMotion} from './body-motion.mjs?v=deeper-squat-1';
// Flat city adapter. Tyres/integration are shared with the measured study.
// Cannon solves wall/car impulses only; it does not add a second tyre model.
import * as C from './vendor/cannon-es.js';
import {RaceBroadphase,RaceContacts} from './race-broadphase.mjs?v=canyon-impact-1';
import {CAR,DT,createCar,stepCar} from './handling-physics.mjs?v=english-1';
import {GEARBOX} from './gearbox.mjs?v=shift-spark-1';
import {clamp,angleDelta,trackFrame,nearestTrack,recordProgress} from './race-core.mjs?v=marina-cups-1';
import {wheelVisualPose} from './vehicle-physics.mjs?v=marina-cups-1';
import {beforeFlight,syncFlight,tryImpact,tripWheel,separated} from './rollover.mjs?v=songdo-garden-1';
export const FIXED_DT=DT;
// A GT race car: about 550 hp, 1.3 t, slick tyres and a wing.
export const RACE_CAR=Object.freeze({...CAR,engine:11800,brake:21000,maxSpeed:80,speedCap:90,
  frontMu:1.40,rearMu:1.60,frontStiffness:108000,rearStiffness:186000,downforce:1.3,brakeTransfer:14,gearbox:GEARBOX});
export const VEHICLES=Object.freeze({
 tavaculo:RACE_CAR,
 // Legacy open-wheel game configuration.
 f2002:Object.freeze({...CAR,mass:650,a:1.95,b:1.60,height:.28,inertia:1550,frontMu:1.16,rearMu:1.32,frontStiffness:47000,rearStiffness:80000,engine:6000,brake:7400,maxSpeed:53})
});
// Tyre grip on loose ground. Engine power, drag and brake force stay separate.
export const looseGrip=(surface,sandGrip=1)=>
  surface==='grass'?.58*sandGrip:surface==='runoff'?.88*sandGrip:1;
export function vehicleConfig(car,tuning={}){
 const c={...(VEHICLES[car]||RACE_CAR)};
 c.engine*=tuning.force||1;c.maxSpeed*=tuning.maxSpeed||1;
 if(tuning.sandGrip)c.sandGrip=tuning.sandGrip;
 if(tuning.rollingForce)c.rollingForce=tuning.rollingForce;
 c.frontMu*=tuning.grip||1;c.rearMu*=tuning.grip||1;c.brake*=tuning.brake||1;
 return c;
}
// Sideways acceleration that full steering asks for, kept a little under what the front tyres hold.
export const steerGrip=(c,speed)=>.885*c.frontMu*(9.81+(c.downforce??0)*speed*speed/c.mass);
const UP=new C.Vec3(0,1,0);
export class RacePhysics{
 constructor(track,racers,rigs,{barriers=true,playerTuning=null,autoRecovery=false,raceRecovery=false,finishDriveThrough=false}={}){
  Object.assign(this,{track,racers,rigs,accumulator:0,time:0,entries:[],hits:[],recoveries:[],autoRecovery,raceRecovery,finishDriveThrough,presentationEnabled:true});
  this.rails=barriers;this.fixedStep=DT;
  this.world=new C.World({gravity:new C.Vec3(0,0,0),allowSleep:false});
  this.world.broadphase=new RaceBroadphase(this.world);this.world.collisionMatrix=new RaceContacts();this.world.collisionMatrixPrevious=new RaceContacts();this.world.solver.iterations=12;
  this.world.defaultContactMaterial.friction=.12;this.world.defaultContactMaterial.restitution=.08;
  if(barriers)this.addBarriers();
  racers.forEach((r,index)=>{
   const config=vehicleConfig(r.car,index===0?playerTuning||{}:{}),rig=rigs[r.car];
   const body=new C.Body({mass:config.mass,linearDamping:0,angularDamping:0});
   const [width,height,length]=carSize(r.car);
   body.addShape(new C.Box(new C.Vec3(width*(rig.collision?.halfWidth??(r.car==='f2002'?.88:.98)),.26*height,length*(rig.collision?.halfLength??(r.car==='f2002'?2.37:2.14)))));
   body.linearFactor.set(1,0,1);body.angularFactor.set(0,1,0);
   body.invInertia.set(0,1/config.inertia,0);body.updateInertiaWorld(true);
   body.collisionFilterGroup=2;body.collisionFilterMask=3;body.raceKind='car';body.racerId=r.id;this.world.addBody(body);
   const s=Object.assign(createCar(0),{x:r.x,z:r.z,heading:r.heading});
   const e={r,index,config,rig,body,s,inputSteer:0,driftLevel:0,motion:createBodyMotion(),collisionAt:-10,impactRecovery:0,recovery:createRecovery(r.s),nearCourse:null};this.entries.push(e);
   this.placeBody(e);this.sync(e,false);
  });
 }
 addBarriers(){
  const count=Math.floor(this.track.length/5),segment=this.track.length/count;
  for(let i=0;i<count;i++){
   const f=trackFrame(this.track,i/count*this.track.length),yaw=Math.atan2(f.tx,f.tz);
   for(const side of [-1,1]){
    const b=new C.Body({mass:0,shape:new C.Box(new C.Vec3(.23,.6,segment/2+.12))});
    b.position.set(f.x+f.rx*side*8.8,.64,f.z+f.rz*side*8.8);b.quaternion.setFromEuler(0,yaw,0);b.updateAABB();b.raceKind='barrier';this.world.addBody(b);
   }
  }
 }
 route(e){
  const s=e.s,n=nearestTrack(this.track,s.x,s.z),speed=Math.abs(s.u),look=9+speed*.55;
  const target=trackFrame(this.track,n.s+look),lane=e.index?e.r.lane*.65:0;
  const desired=Math.atan2(target.x+target.rx*lane-s.x,target.z+target.rz*lane-s.z);
  const steer=Math.atan(2*(e.config.a+e.config.b)*Math.sin(angleDelta(desired,s.heading))/look)/e.config.maxSteer;
  let curvature=.004;
  for(const d of [0,12,24,36]){
   const a=trackFrame(this.track,n.s+d),b=trackFrame(this.track,n.s+d+12);
   curvature=Math.max(curvature,Math.abs(angleDelta(Math.atan2(b.tx,b.tz),Math.atan2(a.tx,a.tz)))/12);
  }
  const targetSpeed=Math.min(e.index?26-e.index:29,Math.sqrt(5.0/curvature));
  return{steer:clamp(steer,-1,1),throttle:clamp((targetSpeed-s.u)*.7,0,1),brake:clamp((s.u-targetSpeed)*.27,0,.8)};
 }
 drive(e,input,assist){
  const s=e.s,turn=(input.left?1:0)-(input.right?1:0);
  let steer=Number.isFinite(input.steer)?clamp(input.steer,-1,1):turn;
  if(!Number.isFinite(input.steer)){
   e.inputSteer+=clamp(steer-e.inputSteer,-(turn?(input.drift?3.1:1.55):2.4)*DT,(turn?(input.drift?3.1:1.55):2.4)*DT);steer=e.inputSteer;
  }else e.inputSteer=steer;
  let brake=Number(input.brake)||0,throttle=Number(input.throttle||input.drift||input.reverse)||0;
  const drifting=!!input.drift&&!brake&&!input.reverse&&Math.abs(s.u)>6.5&&Math.abs(steer)>.1;
  e.driftLevel+=(Number(drifting)-e.driftLevel)*(1-Math.exp(-DT*(drifting?8:7)));
  const rawSteer=steer;
  if(assist&&!input.wheelCommand)steer=assistedSteer(steer,s.u,e.config.a+e.config.b,e.config.maxSteer,drifting,steerGrip(e.config,s.u));
  const vehicle=e.driftLevel>1e-6?{...e.config,rearMu:e.config.rearMu*(1-.48*e.driftLevel)}:e.config;
  stepCar(s,{steer,throttle,brake,reverse:input.reverse},DT,{walls:false,vehicle});
  if(assist&&!input.wheelCommand)stabilize(s,{neutral:Math.abs(rawSteer)<.025,brake:brake>0,reverse:input.reverse,driftLevel:e.driftLevel},DT);
  recoverImpact(s,DT,e.impactRecovery);e.impactRecovery=Math.max(0,e.impactRecovery-DT);
  stepBodyMotion(e.motion,{ax:s.push??0,ay:s.ay,speed:Math.hypot(s.u,s.v)},e.r.car,DT);
  e.r.rawSteer=rawSteer;e.r.commandedSteer=steer;e.r.stabilityAssist=!!assist;
  e.r.drifting=drifting;e.r.driftLevel=e.driftLevel;
  e.r.reverseBlocked=s.reverseBlocked;e.r.driveMode=s.reverse?'reverse':brake||s.reverseBlocked?'brake':throttle?'forward':'coast';e.r.braking=brake>0;
 }
 placeBody(e,rewind=0){
  const{s,body:b}=e,sh=Math.sin(s.heading),ch=Math.cos(s.heading);
  const vx=s.u*sh+s.v*ch,vz=s.u*ch-s.v*sh;
  // Free travel was integrated by stepCar. Rewind the collision-only solver's
  // translation so its one time step lands on that exact predicted position.
  b.position.set(s.x-vx*rewind,.60,s.z-vz*rewind);
  b.quaternion.setFromAxisAngle(UP,s.heading-s.yawRate*rewind);
  b.velocity.set(vx,0,vz);b.angularVelocity.set(0,s.yawRate,0);
  b.force.set(0,0,0);b.torque.set(0,0,0);b.aabbNeedsUpdate=true;b.updateInertiaWorld(true);
 }
 collisions(){
  for(const e of this.entries){
   if(e.flight){beforeFlight(e);continue;}
   // Don't turn contacts back on while a passing car still overlaps us.
   if(e.protectedUntil&&this.time>=e.protectedUntil&&this.entries.every(o=>separated(e,o))){
    e.protectedUntil=0;e.body.collisionFilterMask=3;
   }
   this.placeBody(e,DT);
  }
  const before=new Map(this.entries.map(e=>[e.body.id,{x:e.body.velocity.x,z:e.body.velocity.z,yaw:e.body.angularVelocity.y}]));
  this.world.step(DT);
  for(const e of this.entries){
   if(e.flight)continue;
   const contacts=this.world.contacts.filter(c=>c.bi===e.body||c.bj===e.body);
   if(!contacts.length)continue;
   const{s,body:b}=e,oldV=Math.hypot(b.velocity.x-(s.u*Math.sin(s.heading)+s.v*Math.cos(s.heading)),b.velocity.z-(s.u*Math.cos(s.heading)-s.v*Math.sin(s.heading)));
   const previous=before.get(b.id),deltaX=b.velocity.x-previous.x,deltaZ=b.velocity.z-previous.z;
   const strongest=contacts.map(c=>({c,closing:contactClosing(c,before)})).sort((a,b)=>b.closing-a.closing)[0];
   const closing=strongest.closing;
   if(closing>.5&&oldV>.08){
    e.impactRecovery=Math.max(e.impactRecovery,Math.min(1.4,.35+closing*.07));
    kickBody(e.motion,s.heading,deltaX,deltaZ,e.r.car);
   }
   s.x=b.position.x;s.z=b.position.z;
   // Collision torque changes subsequent yaw; keep the exact tyre-integrated
   // heading this step instead of introducing a second quaternion integrator.
   s.u=b.velocity.x*Math.sin(s.heading)+b.velocity.z*Math.cos(s.heading);
   s.v=b.velocity.x*Math.cos(s.heading)-b.velocity.z*Math.sin(s.heading);s.yawRate=b.angularVelocity.y;
   // Sustained wall rubbing loses speed, without a score/coin penalty.
   if(contacts.some(c=>(c.bi===b?c.bj:c.bi).raceKind==='barrier')){const loss=Math.exp(-DT*.9);s.u*=loss;s.v*=loss;}
   if(closing>.5&&oldV>.08&&this.time-e.collisionAt>.22){
    e.collisionAt=this.time;
    const c=strongest.c,other=c.bi===b?c.bj:c.bi;
    const hit={id:e.r.id,kind:other.raceKind,impact:oldV,closing,level:impactLevel(closing),deltaX,deltaZ};
    if(other.rock)hit.rock=other.rock;
    if(this.crashes)tryImpact(this,e,hit,previous,this.entries.find(o=>o.body===other));
    this.hits.push(hit);
   }
  }
 }
 sync(e,progress=true){
  e.pose=null;
  if(e.flight)return syncFlight(this,e,progress,DT);
  const{s,r,rig}=e,sh=Math.sin(s.heading),ch=Math.cos(s.heading),q=new C.Quaternion();q.setFromAxisAngle(UP,s.heading);
  const bodyQ=q.clone(),tilt=new C.Quaternion();
  if(this.presentationEnabled){tilt.setFromEuler(e.motion.pitch,0,e.motion.roll,'XYZ');bodyQ.mult(tilt,bodyQ);}
  Object.assign(r,{x:s.x,z:s.z,y:.045,heading:s.heading,speed:Math.hypot(s.u,s.v),forwardSpeed:s.u,lateralSpeed:s.v,steer:s.steer/e.config.maxSteer,steeringAngle:s.steer,
   velocity:[s.u*sh+s.v*ch,0,s.u*ch-s.v*sh],gearbox:e.config.gearbox&&s.gearbox?{gear:s.gearbox.gear,rpm:s.gearbox.rpm,shifting:s.gearbox.shiftLeft>0,shifts:s.gearbox.shifts,downs:s.gearbox.downs,pull:s.gearbox.pull,surge:s.gearbox.surge}:null,
   brakeUse:s.braking?Math.abs(s.frontLongitudinal||0)/Math.max(1,s.frontCapacity):0,
   tyreUse:Math.max(s.frontUse||0,s.rearUse||0),quaternion:[bodyQ.x,bodyQ.y,bodyQ.z,bodyQ.w],motion:{...e.motion,enabled:this.presentationEnabled},grounded:4,sliding:s.handling!=='grip',handling:s.handling,beta:s.beta,frontSlip:s.frontSlip,rearSlip:s.rearSlip,wheelSpin:-s.wheelAngle*.33/rig.radius});
  // All four wheels touch the flat city plane. This is geometry, not suspension.
  r.wheels=rig.wheels.map(w=>{const p=w.position,rotation=r.wheelSpin,steering=w.front?s.steer:0,pose=wheelVisualPose(q,steering,rotation);
   return{position:[s.x+p[0]*ch+p[2]*sh,p[1]+.045,s.z-p[0]*sh+p[2]*ch],...pose,quaternion:pose.visualQuaternion,rotation,suspension:0,contact:true};});
  if(progress&&!r.finished){const near=nearestTrack(this.track,r.x,r.z);e.nearCourse=near;if(e.index||!this.autoRecovery||near.distance<=RECOVERY.edge){
   // In the main race, keep the last credited position when a section was skipped.
   // Recovery can then restore that point without shifting the finish line.
   const gap=((near.s-r.s+this.track.length*1.5)%this.track.length)-this.track.length/2;
   r.missedRoute=this.raceRecovery&&e.index===0&&Math.abs(gap)>=12;
   if(!r.missedRoute)recordProgress(r,this.track,near.s);
  }}
 }
 // Draws every car between its last two steps, by the time left over since the last one.
 // Only the picture moves: the next step starts again from the exact state.
 present(){
  const t=clamp(this.accumulator/DT,0,1);
  for(const e of this.entries)if(e.pose)Object.assign(e.r,poseBetween(e.lastPose,e.pose,t));
 }
 step(dt,input={},assist=true){
  for(const e of this.entries)if(e.pose)Object.assign(e.r,e.pose);
  this.accumulator+=clamp(dt,0,.1);this.hits=[];this.recoveries=[];let steps=0;
  while(this.accumulator+1e-10>=DT&&steps<12){
   for(const e of this.entries)e.lastPose=e.pose;
   for(const e of this.entries)if(!e.flight)this.drive(e,e.index?(e.r.finished&&!this.finishDriveThrough?{brake:1}:this.route(e)):this.time<e.recovery.holdUntil?{brake:1}:input,e.index?false:assist);
   this.collisions();
   if(this.crashes)for(const e of this.entries)if(!e.flight)tripWheel(this,e);
   this.time+=DT;this.entries.forEach(e=>this.sync(e));this.checkRecovery();this.accumulator-=DT;steps++;
   for(const e of this.entries){e.pose=poseOf(e.r);e.lastPose??=e.pose;}
   this.onRaceStep?.();
  }
  return{steps,hits:this.hits,recoveries:this.recoveries};
 }
 checkRecovery(){
  const e=this.entries[0];if(!this.autoRecovery||!e||e.flight||e.r.finished||!e.nearCourse)return;
  const n=e.nearCourse,reason=sampleRecovery(e.recovery,{distance:n.distance,s:n.s,inWater:(this.track.waterAt ?? isCityWater)(e.s.x,e.s.z),dt:DT,time:this.time});
  if(reason&&!this.recover(e.r,{atS:e.recovery.anchorS,reason}))e.recovery.nextCheck=this.time+RECOVERY.retry;
 }
 recoveryStats(){const e=this.entries[0];return e?{...e.recovery,remaining:Math.max(0,e.recovery.flashUntil-this.time)}:{count:0,remaining:0};}
 recover(r,{atS,reason='manual'}={}){
  const e=this.entries.find(e=>e.r===r);if(!e||e.flight)return false;
  const f=this.raceRecovery&&e.index===0?trackFrame(this.track,r.s):Number.isFinite(atS)?trackFrame(this.track,atS):nearestTrack(this.track,r.x,r.z);
  const lane=[0,-3.2,3.2,-5.4,5.4].find(l=>this.entries.every(other=>other===e||Math.hypot(other.s.x-(f.x+f.rx*l),other.s.z-(f.z+f.rz*l))>5.8));
  if(lane===undefined)return false;
  e.s=Object.assign(createCar(0),{x:f.x+f.rx*lane,z:f.z+f.rz*lane,heading:Math.atan2(f.tx,f.tz)});
  e.inputSteer=0;e.driftLevel=0;e.impactRecovery=0;e.motion=createBodyMotion();Object.assign(r,{s:f.s,missedRoute:false,drifting:false,driftLevel:0,reverseBlocked:false,driveMode:'coast',braking:false});
  this.placeBody(e);this.sync(e,false);if(e.index===0){markRecovered(e.recovery,this.time,reason);this.recoveries.push({id:r.id,reason,time:this.time});}return true;
 }
 advice(r){
  const e=this.entries.find(e=>e.r===r);if(!e||e.s.u<4)return null;
  const n=nearestTrack(this.track,r.x,r.z),speed=e.s.u;
  if(Math.abs(angleDelta(r.heading,Math.atan2(n.tx,n.tz)))>Math.PI/2)return ADVICE.wrongWay;
  for(let d=8;d<=200;d+=8){
   const a=trackFrame(this.track,n.s+d),b=trackFrame(this.track,n.s+d+12);
   const k=Math.abs(angleDelta(Math.atan2(b.tx,b.tz),Math.atan2(a.tx,a.tz)))/12;
   const target=Math.sqrt(5.4*e.config.frontMu/Math.max(.001,k));
   const decel=clamp(e.config.brake/e.config.mass*.60,4,9);
   const distance=(speed*speed-target*target)/(2*decel)+speed*.65+6;
   if(speed>target+2&&d<distance)return ADVICE.corner;
  }return null;
 }
 // Every car shifts gears the same way, or none does, so the race stays even.
 dispose(){for(const b of [...this.world.bodies])this.world.removeBody(b);}
}
