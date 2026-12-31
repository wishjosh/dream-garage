import * as T from '../../vendor/three.module.js';
import {nearestTrack,trackFrame} from '../../race-core.mjs';

const ROAD_EDGE=7.4;
const SAMPLE_GAP=.16;
const ROCK_RANGE=45;
const ALONG=[0,8,-8,16,-16,25,-25];
const UP=new T.Vector3(0,1,0);
const margin=(value,limit)=>Math.abs(value)<limit;

// The instanced renderer culls by the current view. Use its complete rock poses for
// visibility checks, including rocks that would enter the view only after a turn.
function rockOcclusion(group){
  const stones=group.children.filter(mesh=>mesh.userData.poses?.length).flatMap(mesh=>{
    mesh.geometry.computeBoundingBox();
    const body=new T.Mesh(mesh.geometry,mesh.material);
    return mesh.userData.poses.map(matrix=>({
      body,matrix,inverse:matrix.clone().invert(),local:mesh.geometry.boundingBox,
      bounds:mesh.geometry.boundingBox.clone().applyMatrix4(matrix),
    }));
  });
  const caster=new T.Raycaster(),rayHits=[],direction=new T.Vector3(),entry=new T.Vector3();
  let near=[];
  return {
    around(car){near=stones.filter(({bounds})=>bounds.distanceToPoint(car)<ROCK_RANGE);},
    contains(point){
      return near.some(({bounds,local,inverse})=>bounds.containsPoint(point)&&local.containsPoint(entry.copy(point).applyMatrix4(inverse)));
    },
    blocks(from,to){
      direction.subVectors(to,from);
      const length=direction.length();
      caster.set(from,direction.multiplyScalar(1/Math.max(.001,length)));
      caster.far=Math.max(.01,length-.08);
      for(const {body,matrix,bounds} of near){
        if(!bounds.containsPoint(from)&&
           (!caster.ray.intersectBox(bounds,entry)||entry.distanceToSquared(from)>length*length))continue;
        body.matrixWorld.copy(matrix);
        rayHits.length=0;
        body.raycast(caster,rayHits);
        if(rayHits.length)return true;
      }
      return false;
    },
  };
}

export function createCanyonChase({track,groundHeight,rockGroup}){
  const rocks=rockOcclusion(rockGroup);
  const test=new T.PerspectiveCamera(), car=new T.Vector3(), baseOffset=new T.Vector3();
  const outside=new T.Vector3(), direction=new T.Vector3(), projected=new T.Vector3(), relative=new T.Vector3();
  const eye=new T.Vector3(), aim=new T.Vector3(), currentEye=new T.Vector3(), currentAim=new T.Vector3();
  const forward=new T.Vector3(), right=new T.Vector3(), outline=Array.from({length:4},()=>new T.Vector3());
  let active=false,target=null,elapsed=0,guide=null,nearby=null,routeVisible=null,returning=false;

  function point(frame,lateral){
    const x=frame.x+frame.rx*lateral,z=frame.z+frame.rz*lateral;
    return new T.Vector3(x,groundHeight(x,z)+.18,z);
  }

  function framed(point,x,y){
    return onScreen(point,x,y)&&!rocks.blocks(test.position,point);
  }

  function choose(camera){
    rocks.around(car);
    const side=Math.sign(nearby.lateral);
    outside.set(nearby.rx*side,0,nearby.rz*side);
    baseOffset.copy(camera.position).sub(car);
    const normalBack=new T.Vector3(baseOffset.x,0,baseOffset.z).normalize();
    const road=ALONG.map(offset=>{
      const frame=trackFrame(track,nearby.s+offset);
      return {offset,edge:point(frame,side*(ROAD_EDGE-1)),lane:point(trackFrame(track,nearby.s+offset+4),side*2)};
    });
    const candidates=[
      [normalBack,0,Math.max(7,Math.hypot(baseOffset.x,baseOffset.z)),3.8],
      [normalBack,0,11,6.2],[normalBack,.6,12,6.8],[normalBack,-.6,12,6.8],
      [outside,0,12,6.2],[outside,.56,13,6.7],[outside,-.56,13,6.7],
      [outside,.91,15,8.6],[outside,-.91,15,8.6],[outside,0,15,10.5],
      [outside,1.23,16,10.5],[outside,-1.23,16,10.5],
      [outside,.55,17,12.7],[outside,-.55,17,12.7],
      [outside,0,3,12],
    ];
    test.aspect=camera.aspect;
    test.fov=Math.max(camera.fov,camera.aspect<1?66:62);
    test.updateProjectionMatrix();
    let best=null;
    for(const [back,turn,distance,height] of candidates){
      direction.copy(back).applyAxisAngle(UP,turn);
      eye.copy(car).addScaledVector(direction,distance);
      eye.y=Math.max(car.y,groundHeight(eye.x,eye.z)+.82)+height;
      const turnCost=(1-normalBack.dot(direction))*3;
      const priorCost=target?direction.angleTo(target.direction)*2:0;
      const cost=height*.35+distance*.10+turnCost+priorCost+(distance<5?20:0);
      if((best&&cost>=best.cost)||rocks.contains(eye)||rocks.blocks(eye,car))continue;
      const corners=outline.filter(point=>!rocks.blocks(eye,point)).length;
      const fallback={eye:eye.clone().sub(car),aim:new T.Vector3(),direction:direction.clone(),cost:cost+30+(4-corners)*14,road:null,fov:test.fov};
      if(!best||fallback.cost<best.cost)best=fallback;
      if(corners<4)continue;
      for(const {offset,edge,lane} of road){
        aim.copy(car).lerp(edge,camera.aspect<1?.37:.32);
        test.position.copy(eye);
        test.lookAt(aim);
        test.updateMatrixWorld();
        if(!outline.every(point=>onScreen(point,.77,.71))||!framed(edge,.87,.72)||!framed(lane,.91,.78))continue;
        const score=cost+Math.abs(offset)*.13;
        if(score<best.cost)best={eye:eye.clone().sub(car),aim:aim.clone().sub(car),direction:direction.clone(),cost:score,road:edge,fov:test.fov};
        break;
      }
    }
    return best;
  }

  function onScreen(point,x,y){
    projected.copy(point).project(test);
    return projected.z>-1&&projected.z<1&&margin(projected.x,x)&&margin(projected.y,y);
  }

  function reset(){
    active=false;target=null;guide=null;nearby=null;routeVisible=null;elapsed=0;returning=false;
  }

  function resumeChase(camera,blend,snap){
    guide=null;
    routeVisible=null;
    baseOffset.copy(camera.position).sub(car);
    if(!active||snap||currentEye.distanceToSquared(baseOffset)<.025){
      reset();
      return false;
    }
    camera.getWorldDirection(direction);
    currentEye.lerp(baseOffset,blend);
    currentAim.lerp(aim.copy(baseOffset).addScaledVector(direction,14),blend);
    camera.position.copy(car).add(currentEye);
    camera.lookAt(aim.copy(car).add(currentAim));
    return true;
  }

  function follow(camera,racer,{dt,snap,reduce}){
    // During normal driving the cheap local estimate avoids scanning the track.
    const frame=trackFrame(track,racer.s);
    if(!active&&Math.hypot(racer.x-frame.x,racer.z-frame.z)<ROAD_EDGE+.65)return false;
    car.set(racer.x,(racer.y||0)+.88,racer.z);
    forward.set(Math.sin(racer.heading),0,Math.cos(racer.heading));
    right.set(forward.z,0,-forward.x);
    outline.forEach((point,index)=>point.copy(car).addScaledVector(forward,index<2?-1.75:1.75)
      .addScaledVector(right,index%2?-.79:.79).addScaledVector(UP,-.28));
    const blend=snap?1:1-Math.exp(-dt*(reduce?8:6));
    elapsed+=dt;
    if((!target&&!returning)||snap||elapsed>=SAMPLE_GAP){
      nearby=nearestTrack(track,racer.x,racer.z);
      returning=nearby.distance<(active?ROAD_EDGE-.25:ROAD_EDGE+.65);
      target=returning?null:choose(camera);
      elapsed=0;
    }
    if(returning)return resumeChase(camera,blend,snap);
    if(!target){
      reset();
      return false;
    }
    if(!active){
      currentEye.copy(camera.position).sub(car);
      currentAim.set(0,0,0);
    }
    active=true;
    currentEye.lerp(target.eye,blend);
    currentAim.lerp(target.aim,blend);
    eye.copy(car).add(currentEye);
    if(rocks.contains(eye)||rocks.blocks(eye,car))eye.copy(car).add(currentEye.copy(target.eye));
    camera.position.copy(eye);
    aim.copy(car).add(currentAim);
    camera.up.copy(UP);
    camera.lookAt(aim);
    camera.fov+=(target.fov-camera.fov)*blend;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    routeVisible=Boolean(target.road&&!rocks.blocks(eye,target.road)
      &&margin(projected.copy(target.road).project(camera).x,.91)&&margin(projected.y,.79));
    guide=null;
    if(!routeVisible){
      relative.set(nearby.x-racer.x,0,nearby.z-racer.z).normalize();
      camera.getWorldDirection(direction).setY(0).normalize();
      guide=Math.atan2(relative.x*-direction.z+relative.z*direction.x,relative.dot(direction));
    }
    return true;
  }

  return {follow,reset,get guide(){return guide;},get routeVisible(){return routeVisible;}};
}
