import {RacePhysics as RoadPhysics,FIXED_DT} from '../course-race-physics.mjs?v=songdo-garden-1';
import * as C from '../vendor/cannon-es.js';
import {wheelVisualPose} from '../vehicle-physics.mjs?v=marina-cups-1';
export {FIXED_DT};

const ROAD=.045, G=9.81;

// Measure the local tangent in the driver's axes. A car across the track
// leans sideways even though the road itself has no banking.
function support(track,{x,z,heading}){
 const sn=Math.sin(heading),cs=Math.cos(heading);
 const forward=(track.height(x+sn*1.35,z+cs*1.35)-track.height(x-sn*1.35,z-cs*1.35))/2.7;
 const right=(track.height(x+cs*.85,z-sn*.85)-track.height(x-cs*.85,z+sn*.85))/1.7;
 const pitch=-Math.atan(forward),roll=Math.atan(right*Math.cos(pitch));
 return {forward,right,pitch,roll};
}

export class RacePhysics extends RoadPhysics{
 constructor(track,racers,rigs,options={}){
  super(track,racers,rigs,options);
  // Rollover creates a local floor from the same height function.
  this.terrain=(x,z)=>track.height(x,z);
  this.world.broadphase.useBoundingBoxes=true;
 }
 addBarriers(){
  // Join actual edge points: outer arcs are longer than the centreline.
  const frames=this.track.frames;
  for(const side of [-8.8,8.8]){
   const edge=f=>({x:f.x+side*f.rx,z:f.z+side*f.rz,y:f.y});
   let a=edge(frames[0]);
   for(let i=0;i<frames.length;i+=2){
    const b=edge(frames[i+2]??frames[0]),dx=b.x-a.x,dz=b.z-a.z,dy=b.y-a.y;
    const half=Math.hypot(dx,dy,dz)*.5+.10;
    const wall=new C.Body({mass:0,shape:new C.Box(new C.Vec3(.23,.60,half))});
    wall.position.set((a.x+b.x)*.5,(a.y+b.y)*.5+.64,(a.z+b.z)*.5);
    wall.quaternion.setFromEuler(-Math.atan2(dy,Math.hypot(dx,dz)),Math.atan2(dx,dz),0,'YXZ');
    wall.raceKind='barrier';wall.updateAABB();this.world.addBody(wall);
    a=b;
   }
  }
 }
 placeBody(e,rewind=0){
  super.placeBody(e,rewind);
  const b=e.body;
  b.position.y=this.track.height(b.position.x,b.position.z)+.60;
  // Incline only the collision box. Keep the tyre solver's planar yaw.
  if(e.ground&&rewind)b.shapeOrientations[0].setFromEuler(e.ground.pitch,0,e.ground.roll,'XYZ');
  else b.shapeOrientations[0].set(0,0,0,1);
  b.aabbNeedsUpdate=true;
 }
 drive(e,input,assist){
  const {forward,right}=e.ground,s=e.s;
  // Gravity projected into the horizontal tyre coordinates of a sloped
  // surface. Progressive hill hold keeps starts and manual recovery still.
  const moving=Math.min(1,Math.hypot(s.u,s.v)/.5);
  const impulse=G*FIXED_DT*moving/(1+forward*forward+right*right);
  s.u-=forward*impulse;
  s.v-=right*impulse;
  super.drive(e,input,assist);
 }
 sync(e,progress=true){
  if(e.flight)return super.sync(e,progress);
  super.sync(e,progress);
  const {r,s,rig}=e;
  const {forward,right,pitch,roll}=e.ground=support(this.track,s);
  const q=new C.Quaternion();q.setFromEuler(pitch,s.heading,roll,'YXZ');
  const body=q.clone();
  if(this.presentationEnabled){
   const tilt=new C.Quaternion();
   tilt.setFromEuler(e.motion.pitch,0,e.motion.roll,'XYZ');q.mult(tilt,body);
  }
  r.y=this.track.height(s.x,s.z)+ROAD;
  r.quaternion=body.toArray();r.grade=100*forward;
  r.terrainPitch=pitch;r.terrainRoll=roll;
  r.verticalSpeed=s.u*forward+s.v*right;r.velocity[1]=r.verticalSpeed;
  // Match each contact patch separately over a crest or a dip. The shell
  // still pitches and rolls under braking and turning independently.
  rig.wheels.forEach((wheel,i)=>{
   const [lx,radius,lz]=wheel.position;
   const point=q.vmult(new C.Vec3(lx,0,lz)),x=s.x+point.x,z=s.z+point.z;
   const patch=this.track.height(x,z)+ROAD;
   const normal=q.vmult(new C.Vec3(0,radius,0));
   const pose=wheelVisualPose(q,wheel.front?s.steer:0,r.wheelSpin);
   Object.assign(r.wheels[i],pose,{quaternion:pose.visualQuaternion,
    position:[x+normal.x,patch+normal.y,z+normal.z],suspension:patch-r.y-point.y});
  });
 }
}
