import * as T from '../../vendor/three.module.js';
import {nearestTrack,trackFrame} from '../../race-core.mjs?v=marina-cups-1';

const ROAD_EDGE=7.4;
const GUIDE_DISTANCE=13;
const GUIDE_DELAY=.45;
const ROAD_SAMPLES=[0,8,-8,16,-16];
const ROCK_RANGE=50;
const CAMERA_CLEARANCE=.42;
const RETURN_SPEED=24;

// Complete instance poses include nearby rocks even when the renderer culls them.
function rockOcclusion(group){
  const stones=group.children.filter(mesh=>mesh.userData.poses?.length).flatMap(mesh=>{
    const body=new T.Mesh(mesh.geometry,mesh.material);
    mesh.geometry.computeBoundingBox();
    return mesh.userData.poses.map(matrix=>({
      body,matrix,bounds:mesh.geometry.boundingBox.clone().applyMatrix4(matrix),
    }));
  });
  const caster=new T.Raycaster(),hits=[],direction=new T.Vector3(),entry=new T.Vector3(),lastOrigin=new T.Vector3(Infinity,0,0);
  let nearby=[];
  return {
    update(origin){
      if(lastOrigin.distanceToSquared(origin)<9)return;
      lastOrigin.copy(origin);
      nearby=stones.filter(({bounds})=>bounds.distanceToPoint(origin)<ROCK_RANGE);
    },
    hit(from,to){
      direction.subVectors(to,from);
      const distance=direction.length();
      if(distance<.001)return Infinity;
      caster.set(from,direction.multiplyScalar(1/distance));
      caster.far=distance;
      let first=Infinity;
      for(const {body,matrix,bounds} of nearby){
        if(!bounds.containsPoint(from)&&
           (!caster.ray.intersectBox(bounds,entry)||entry.distanceToSquared(from)>distance*distance))continue;
        body.matrixWorld.copy(matrix);
        hits.length=0;
        body.raycast(caster,hits);
        for(const hit of hits)first=Math.min(first,hit.distance);
      }
      return first;
    },
  };
}

export function createCanyonChase({track,groundHeight,rockGroup}){
  const rocks=rockOcclusion(rockGroup);
  const car=new T.Vector3(),desired=new T.Vector3(),offset=new T.Vector3(),direction=new T.Vector3();
  const from=new T.Vector3(),to=new T.Vector3(),right=new T.Vector3(),projected=new T.Vector3();
  const roadEdge=new T.Vector3(),roadLane=new T.Vector3();
  let clipped=null, offSeconds=0, roadVisible=null, guide=null, road=null, sampleIn=0;

  function reset(){
    clipped=null;offSeconds=0;roadVisible=null;guide=null;road=null;sampleIn=0;
  }

  function clipCamera(camera,dt,snap){
    desired.copy(camera.position);
    offset.subVectors(desired,car);
    const distance=offset.length();
    // Shoulder rays cover the lens near the sides of a jagged rock. Move only
    // along the normal chase ray, so clipping never turns the view or crosses a rock.
    right.set(offset.z,0,-offset.x).normalize();
    let limit=rocks.hit(car,desired);
    for(const side of [-.22,.22]){
      from.copy(car).addScaledVector(right,side);
      to.copy(desired).addScaledVector(right,side);
      limit=Math.min(limit,rocks.hit(from,to));
    }
    if(Number.isFinite(limit)){
      const clear=Math.max(.16,limit-CAMERA_CLEARANCE);
      clipped=snap||clipped===null?clear:Math.min(clear,clipped+RETURN_SPEED*dt);
    }else if(clipped!==null){
      clipped=snap?null:clipped+RETURN_SPEED*dt;
      if(clipped>=distance)clipped=null;
    }
    if(clipped!==null&&clipped<distance)camera.position.copy(car).addScaledVector(offset,clipped/distance);
  }

  function setRoadPoint(point,frame,lateral){
    const x=frame.x+frame.rx*lateral,z=frame.z+frame.rz*lateral;
    point.set(x,groundHeight(x,z)+.16,z);
  }

  function visible(camera,point){
    projected.copy(point).project(camera);
    return projected.z>-1&&projected.z<1&&Math.abs(projected.x)<.9&&Math.abs(projected.y)<.75
      &&!Number.isFinite(rocks.hit(camera.position,point));
  }

  function updateGuide(camera,racer,dt){
    const frame=trackFrame(track,racer.s);
    if(Math.hypot(racer.x-frame.x,racer.z-frame.z)<GUIDE_DISTANCE-1.5){
      offSeconds=0;road=null;sampleIn=0;roadVisible=null;guide=null;return;
    }
    sampleIn-=dt;
    if(!road||sampleIn<=0){
      road=nearestTrack(track,racer.x,racer.z);
      sampleIn=.13;
    }
    if(road.distance<GUIDE_DISTANCE){
      offSeconds=0;roadVisible=null;guide=null;return;
    }
    offSeconds+=dt;
    if(offSeconds<GUIDE_DELAY)return;
    camera.updateMatrixWorld();
    const side=Math.sign(road.lateral);
    roadVisible=ROAD_SAMPLES.some(a=>{
      setRoadPoint(roadEdge,trackFrame(track,road.s+a),side*(ROAD_EDGE-.8));
      setRoadPoint(roadLane,trackFrame(track,road.s+a+3),side*2);
      return visible(camera,roadEdge)&&visible(camera,roadLane);
    });
    guide=null;
    if(!roadVisible){
      offset.set(road.x-racer.x,0,road.z-racer.z).normalize();
      camera.getWorldDirection(direction).setY(0).normalize();
      guide=Math.atan2(offset.z*direction.x-offset.x*direction.z,offset.dot(direction));
    }
  }

  function follow(camera,racer,{dt,snap,showGuide=true}){
    if(racer.crash)car.fromArray(racer.crash.center);
    else car.set(racer.x,(racer.y||0)+1.08,racer.z);
    rocks.update(car);
    clipCamera(camera,dt,snap);
    if(showGuide)updateGuide(camera,racer,dt);
    else {offSeconds=0;roadVisible=null;guide=null;road=null;sampleIn=0;}
  }

  return {follow,reset,get guide(){return guide;},get routeVisible(){return roadVisible;}};
}
