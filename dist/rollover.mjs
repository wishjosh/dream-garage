// Only a violent side impact or a wheel tripping at the edge unlocks the
// other three axes of the existing Cannon body. Distances in m, speeds in m/s.
import {carSize} from './race-coupes/catalog.mjs?v=songdo-garden-1';
import * as C from './vendor/cannon-es.js';
import {nearestTrack,trackFrame,clamp,angleDelta,recordProgress} from './race-core.mjs?v=marina-cups-1';
import {wheelVisualPose} from './vehicle-physics.mjs?v=marina-cups-1';
import {createBodyMotion} from './body-motion.mjs?v=deeper-squat-1';

export const CRASH=Object.freeze({
 speed:43, closing:18, impulse:7, side:.34, rollAt:26, tripSpeed:39, slip:16, outwards:12,
 gravity:9.81, timeout:2.85, immune:1.4, bounce:.16, maxLift:7.4, maxSpin:5.6
});
const ROCK_ROLL={speed:32,closing:22,side:.58};
const up=new C.Vec3(0,1,0),ahead=new C.Vec3(0,0,1);
const flat=()=>0;
const eligible=(p,e)=>!e.flight&&!e.r.finished&&!e.pit?.active&&!e.protectedUntil;
// A close but parallel car should not keep the immunity window open.
// Test both cars' axes before re-enabling contacts after a pass.
export function separated(a,b){
 if(a===b)return true;
 const dx=b.s.x-a.s.x,dz=b.s.z-a.s.z;
 if(dx*dx+dz*dz>Math.max(27,(a.body.boundingRadius+b.body.boundingRadius+.12)**2))return true;
 if(b.flight)return false;
 const angle=a.s.heading-b.s.heading,c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
 function clear(e,o){
  const h=e.body.shapes[0].halfExtents,k=o.body.shapes[0].halfExtents;
  const x=Math.cos(e.s.heading),z=Math.sin(e.s.heading);
  return Math.abs(dx*x-dz*z)>h.x+k.x*c+k.z*s+.08||Math.abs(dx*z+dz*x)>h.z+k.x*s+k.z*c+.08;
 }
 return clear(a,b)||clear(b,a);
}
export function impactType(speed,closing,kick,side){
 if(speed<CRASH.speed||closing<CRASH.closing||kick<CRASH.impulse||Math.abs(side)<CRASH.side)return null;
 return closing>=CRASH.rollAt?'roll':'launch';
}
export function tryImpact(p,e,hit,previous,other){
 if(!eligible(p,e)||other?.flight?.age>0)return;
 const side=(hit.deltaX*Math.cos(e.s.heading)-hit.deltaZ*Math.sin(e.s.heading))/hit.impact;
 const speed=Math.hypot(previous.x,previous.z);
 const type=hit.rock
  ? (speed>=ROCK_ROLL.speed&&hit.closing>=ROCK_ROLL.closing&&hit.impact>=CRASH.impulse&&Math.abs(side)>=ROCK_ROLL.side?'roll':null)
  : impactType(Math.max(speed,other?.r.speed||0),hit.closing,hit.impact,side);
 if(type)takeOff(p,e,hit,type,side,previous);
}
export function tripWheel(p,e){
 const s=e.s;
 if(Math.abs(s.v)<CRASH.slip||Math.hypot(s.u,s.v)<CRASH.tripSpeed||!eligible(p,e)||!p.kerbs)return;
 const n=nearestTrack(p.track,s.x,s.z),v=e.body.velocity,side=Math.sign(n.lateral);
 const outward=(v.x*n.rx+v.z*n.rz)*side;
 if(outward<CRASH.outwards)return;
 const wheel=Math.abs(n.lateral)+.84,edge=p.kerbs;
 if(wheel<edge||wheel-outward*p.fixedStep>=edge)return;
 const hit={id:e.r.id,kind:'barrier',impact:outward,closing:outward,level:'heavy',deltaX:-side*n.rx*outward,deltaZ:-side*n.rz*outward};
 takeOff(p,e,hit,outward>=CRASH.rollAt?'roll':'launch',-Math.sign(s.v),v);
 p.hits.push(hit);
}
// A small support plane per tumbling car follows the local tangent. Only its
// own body sees it. Walls, other cars and other tumbling cars stay in the world.
function floorAt(f){
 const {position:a}=f.body,h=f.height,y=h(a.x,a.z)+.045;
 const normal=new C.Vec3(h(a.x-.5,a.z)-h(a.x+.5,a.z),1,h(a.x,a.z-.5)-h(a.x,a.z+.5));
 normal.normalize();
 f.floor.position.set(a.x-normal.x*.5,y-normal.y*.5,a.z-normal.z*.5);
 f.floor.quaternion.setFromVectors(up,normal);f.floor.aabbNeedsUpdate=true;
 return {normal,y};
}
function takeOff(p,e,hit,type,side,previous){
 const {body:b,s,r}=e,n=nearestTrack(p.track,s.x,s.z);
 if(n.distance>10&&!hit.rock)return;
 hit.crash=type;
 const group=4<<e.index;
 const floor=new C.Body({mass:0,shape:new C.Box(new C.Vec3(5,.5,5)),collisionFilterGroup:group,collisionFilterMask:2});
 const [width,height,length]=carSize(r.car),half=new C.Vec3(1.06*width,.745*height,2.31*length);
 const f=e.flight={body:b,floor,half,shape:b.shapes[0],height:p.terrain||flat,age:0,type,rock:hit.rock,spin:r.wheelSpin,rest:0};
 p.world.addBody(floor);
 b.removeShape(f.shape);b.addShape(new C.Box(half));
 b.linearFactor.set(1,1,1);b.angularFactor.set(1,1,1);b.collisionFilterMask=3|group;
 b.position.set(s.x,f.height(s.x,s.z)+.045+half.y,s.z);
 b.quaternion.setFromAxisAngle(up,s.heading);b.updateInertiaWorld(true);
 const roll=type==='roll',speed=Math.hypot(previous.x,previous.z);
 const direction=Math.sign(previous.x*n.tx+previous.z*n.tz)||1;
 const along=direction*Math.min(roll?21:28,speed*(roll?.40:.55));
 const across=clamp((hit.deltaX*n.rx+hit.deltaZ*n.rz)*.17,-5,5);
 const lift=f.rock?Math.min(4.55,3.15+hit.closing*.03):Math.min(CRASH.maxLift,(roll?5.8:3.8)+hit.closing*.04);
 b.velocity.set(n.tx*along+n.rx*across,lift,n.tz*along+n.rz*across);
 if(f.rock){
  // Keep the grazing motion, but send the body away from the rock instead of along the road.
  const magnitude=Math.hypot(hit.deltaX,hit.deltaZ),nx=hit.deltaX/magnitude,nz=hit.deltaZ/magnitude;
  const into=previous.x*nx+previous.z*nz;
  b.position.x+=nx*.55;b.position.z+=nz*.55;
  b.velocity.set((previous.x-into*nx)*.42+nx*4,lift,(previous.z-into*nz)*.42+nz*4);
 }
 const turn=f.rock?Math.min(4.8,3.15+hit.closing*.04):roll?Math.min(CRASH.maxSpin,3.8+hit.closing*.044):.42;
 const spin=new C.Vec3(roll?.26:-.32,clamp(b.angularVelocity.y,-.7,.7),-Math.sign(side)*turn);
 b.quaternion.vmult(spin,b.angularVelocity);
 b.angularDamping=.13;b.linearDamping=.17;
 e.driftLevel=0;e.inputSteer=0;e.motion=createBodyMotion();e.s.steer=0;
 Object.assign(r,{drifting:false,driftLevel:0,boosting:false,braking:false,driveMode:'coast',sliding:false});
 p.onCrash?.(e);
 floorAt(f);
}
export function beforeFlight(e){
 const f=e.flight;
 floorAt(f);
 f.body.force.y=-CRASH.gravity*f.body.mass;
}
function support(q,axis,half){
 const a=q.conjugate().vmult(axis);
 return Math.abs(a.x)*half.x+Math.abs(a.y)*half.y+Math.abs(a.z)*half.z;
}
// Measure the speed into the road at the lowest corner, including spin.
// Read the pose before flattening it, without adding a second impulse.
function groundContact(p,e,normal,gap){
 const {flight:f,body:b}=e;
 if(gap>.025){f.touched=null;return;}
 if(gap>.001||f.age<.08)return;
 const d=b.quaternion.conjugate().vmult(normal);
 const half=f.half,corner=new C.Vec3(-Math.sign(d.x)*half.x,-Math.sign(d.y)*half.y,-Math.sign(d.z)*half.z);
 const arm=b.quaternion.vmult(corner),velocity=b.angularVelocity.cross(arm).vadd(b.velocity);
 const closing=-velocity.dot(normal);
 if(closing<1)return;
 // Nearly upright with little rotation, the suspension takes most of the load.
 const wheels=d.y>.92&&b.angularVelocity.length()<2;
 const struck={};
 f.touched??=new Set();
 const sides=[];
 if(Math.abs(d.x)>.005)sides.push(d.x<0?'left':'right');
 if(Math.abs(d.z)>.005)sides.push(d.z<0?'front':'rear');
 for(const side of sides){
  if(f.touched.has(side))continue;
  f.touched.add(side);struck[side]=wheels?.05:1;
 }
 if(!Object.keys(struck).length)return;
 const at=b.position.vadd(arm);
 const dirt=!wheels&&p.surface?.({s:at})==='grass';
 p.hits.push({id:e.r.id,kind:'ground',struck,closing,scrape:wheels?null:{at,dirt}});
}
function flatten(p,e){
 const f=e.flight,b=e.body;
 p.world.removeBody(f.floor);
 b.removeShape(b.shapes[0]);b.addShape(f.shape);
 b.linearFactor.set(1,0,1);b.angularFactor.set(0,1,0);
 b.invInertia.set(0,1/e.config.inertia,0);b.linearDamping=b.angularDamping=0;
 b.collisionFilterMask=1;e.protectedUntil=p.time+CRASH.immune;
 e.flight=null;delete e.r.crash;e.ground=null;e.lastPose=null;e.pose=null;
 e.s.wheelAngle=-f.spin*e.rig.radius/.33;
 e.impactRecovery=0;e.s.yawRate=0;e.s.v=0;e.s.steer=0;e.s.ay=0;e.s.push=0;
 e.stallSince=null;e.offTime=0;e.recovery.offSeconds=0;
}
export function syncFlight(p,e,advance,dt){
 const {flight:f,body:b,r,s}=e,{position:a,quaternion:q,velocity:v}=b;
 const half=f.half;
 let n=nearestTrack(p.track,a.x,a.z);
 // The solid side of a continuous rail also catches a body above its mesh.
 if(p.rails){
  const side=Math.sign(n.lateral),axis=new C.Vec3(n.rx*side,0,n.rz*side);
  const excess=Math.abs(n.lateral)+support(q,axis,half)-8.45;
  if(excess>0){
   a.x-=axis.x*excess;a.z-=axis.z*excess;
   const push=Math.max(0,v.dot(axis))*(1+CRASH.bounce);
   v.x-=axis.x*push;v.z-=axis.z*push;
   n=nearestTrack(p.track,a.x,a.z);
  }
 }
 const {normal,y}=floorAt(f),base=y+support(q,normal,half)/normal.y;
 if(a.y<base)a.y=base;
 const forward=q.vmult(ahead),upright=q.vmult(up).dot(normal);
 const heading=Math.atan2(forward.x,forward.z),road=Math.atan2(n.tx,n.tz);
 const speed=Math.hypot(v.x,v.z),touch=a.y-base<.05;
 if(advance){
  groundContact(p,e,normal,a.y-base);
  // Only physical contacts, never the invisible guard above the rail.
  const wall=p.world.contacts.find(c=>(c.bi===b&&c.bj.raceKind==='barrier')||(c.bj===b&&c.bi.raceKind==='barrier'));
  if(wall&&!f.wall&&speed>4&&f.age>(f.wallAt??-.2)+.15){
   f.wallAt=f.age;
   p.hits.push({id:r.id,kind:'scrape',scrape:{at:a.vadd(wall.bi===b?wall.ri:wall.rj)}});
  }
  f.wall=!!wall;
  f.age+=dt;f.spin-=speed*dt/e.rig.radius;
  f.rest=touch&&b.angularVelocity.length()<1&&Math.abs(v.y)<1?f.rest+dt:0;
  const gapS=Math.abs(n.s-r.s);
  if(n.distance<=10&&!r.finished&&Math.min(gapS,p.track.length-gapS)<12)recordProgress(r,p.track,n.s);
  const wheels=touch&&upright>.965&&Math.abs(v.y)<2&&f.age>.45&&n.distance<7&&Math.abs(angleDelta(heading,road))<1.1;
  if(wheels||f.age>=CRASH.timeout||f.rest>.28||(!f.rock&&n.distance>11)){
   flatten(p,e);
   const dest=trackFrame(p.track,r.s);
   const gap=l=>Math.min(...p.entries.filter(o=>o!==e).map(o=>Math.hypot(o.s.x-dest.x-l*dest.rx,o.s.z-dest.z-l*dest.rz)));
   const lane=[0,-3,3,-5,5].sort((a,b)=>Math.min(6,gap(b))-Math.min(6,gap(a)))[0];
   s.x=wheels?a.x:dest.x+dest.rx*lane;s.z=wheels?a.z:dest.z+dest.rz*lane;
   s.heading=wheels?heading:Math.atan2(dest.tx,dest.tz);
   s.u=wheels?clamp(v.x*forward.x+v.z*forward.z,0,28):5;
   e.nearCourse=nearestTrack(p.track,s.x,s.z);
   p.placeBody(e);p.sync(e,false);
   return;
  }
 }
 e.nearCourse=n;
 Object.assign(s,{x:a.x,z:a.z,heading,u:speed,v:0,yawRate:0});
 const origin=a.vsub(q.vmult(new C.Vec3(0,half.y,0)));
 Object.assign(r,{x:origin.x,y:origin.y,z:origin.z,heading,quaternion:q.toArray(),wheelSpin:f.spin,
  speed,forwardSpeed:speed,lateralSpeed:0,velocity:v.toArray(),grounded:0,steeringAngle:0,steer:0,
  motion:{...e.motion,enabled:false},crash:{type:f.type,age:f.age,road,rock:f.rock,center:a.toArray(),floor:y}});
 r.wheels=e.rig.wheels.map(w=>{
  const position=origin.vadd(q.vmult(new C.Vec3(...w.position))).toArray(),pose=wheelVisualPose(q,0,f.spin);
  return {position,...pose,quaternion:pose.visualQuaternion,rotation:f.spin,suspension:0,contact:false};
 });
}
