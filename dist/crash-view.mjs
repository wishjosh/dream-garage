import * as T from './vendor/three.module.js';
import {clamp} from './race-core.mjs?v=marina-cups-1';

const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
// The chassis origin is at the tyre contact plane. The camera instead
// follows the centre of mass projected onto the road, never the rolling axes.
export function crashView(){
 const offset=new T.Vector3(),direction=new T.Vector3(),eye=new T.Vector3(),aim=new T.Vector3();
 const from=new T.Vector3(),toward=new T.Vector3(),last=new T.Vector3();
 let active=false,returnAt=null,fov=65,rock=false;
 function reset(){active=false;returnAt=null;rock=false;offset.set(0,0,0);}
 return {reset,get outside(){return active;},
  follow(camera,r,hood,reduce){
   const {center:[x,,z],floor,road,age}=r.crash;
   if(!active){
    active=true;returnAt=null;rock=Boolean(r.crash.rock);
    if(offset.lengthSq()<.01)offset.set(-Math.sin(road)*7,2,-Math.cos(road)*7);
    from.copy(offset);camera.getWorldDirection(toward);fov=camera.fov;
   }
   if(rock){
    // Keep the driver's existing horizon through a rock rollover.
    camera.position.set(x,floor,z).add(from);
    direction.copy(toward);
    camera.up.set(0,1,0);camera.lookAt(aim.copy(camera.position).add(direction));
    last.set(x,floor,z);
    return;
   }
   const back=camera.aspect<1?10:8.3,fx=Math.sin(road),fz=Math.cos(road);
   const move=ease(age/(hood?(reduce?.53:.39):reduce?.92:.72));
   const rise=hood?ease(age/.15):move;
   eye.set(-fx*back,3.15,-fz*back).lerp(from,1-move);
   eye.y=from.y+(3.15-from.y)*rise;
   eye.x+=x;eye.y+=floor;eye.z+=z;
   camera.position.copy(eye);
   direction.set(fx,-.19,fz).normalize().lerp(toward,1-move).normalize();
   camera.up.set(0,1,0);camera.lookAt(aim.copy(eye).add(direction));
   camera.fov=fov+(67-fov)*move;camera.updateProjectionMatrix();
   last.set(x,floor,z);
   offset.set(eye.x-x,eye.y-floor,eye.z-z);
  },
  blend(camera,r,time,hood){
   if(active){
    if(returnAt===null){
     returnAt=time;from.copy(offset);toward.copy(direction);if(!rock)fov=67;
     // On a road reset let the lens catch up instead of jumping across lanes.
     last.sub(aim.set(r.x,r.y,r.z));
     if(rock&&last.length()>1.5){
      reset();
      offset.set(camera.position.x-r.x,camera.position.y-r.y,camera.position.z-r.z);
      return;
     }
     if(last.length()>1.5)from.add(last);
    }
    const move=ease((time-returnAt)/(hood?.65:.57));
    eye.set(r.x,r.y,r.z).add(from);
    const y=camera.position.y;
    camera.position.lerp(eye,1-move);
    if(hood)camera.position.y=eye.y+(y-eye.y)*ease((move-.6)/.4);
    camera.getWorldDirection(direction).lerp(toward,1-move).normalize();
    camera.up.set(0,1,0);camera.lookAt(aim.copy(camera.position).add(direction));
    camera.fov=fov+(camera.fov-fov)*move;camera.updateProjectionMatrix();
    if(move>=1)reset();
   }
   if(!active)offset.set(camera.position.x-r.x,camera.position.y-r.y,camera.position.z-r.z);
  }
 };
}

// Use each model's original hub positions. Ground seating and suspension
// corrections are inappropriate while the chassis is on its side.
export function airbornePose(v,r){
 const {body,wheels}=v;
 body.position.set(r.x,r.y,r.z);body.quaternion.fromArray(r.quaternion);
 wheels.forEach((wheel,i)=>{
  wheel.position.copy(v.hubs[i]).applyQuaternion(body.quaternion).add(body.position);
  wheel.quaternion.copy(body.quaternion);
  wheel.rotateX(-r.wheelSpin*v.radius/v.hubs[i].y);
 });
}
