import * as T from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/GLTFLoader.js';
import {frontSplitter,rearWing} from './parts.mjs?v=coupes-1';
import {teamMaterial,doorPlate} from './livery.mjs?v=coupes-1';
import {raceEntry} from './teams.mjs?v=coupes-1';

const specs={
  c:{mount:{noseY:.145,noseZ:1.96,width:.91},hood:{height:.98,forward:.88,lateral:.07},
     ink:{doorY:.52,hoodZ:1.54,roofZ:-.26,roofY:.98,tailY:.656,tailSize:[.34,.095]}},
  d:{mount:{tailY:.79,tailZ:-1.84,noseY:.16,noseZ:2.015,width:.89},hood:{height:1.05,forward:.84,lateral:.07},
     ink:{doorY:.595,hoodZ:1.31,roofZ:-.33,roofY:1.10,tailY:.57,tailSize:[.36,.13]}},
};
const cache=new Map(), parts=new Map(), plates=new Map();
const loader=new GLTFLoader();
const rearPlate=new T.PlaneGeometry(.52,.225).rotateY(Math.PI);
const down=new T.Vector3(0,-1,0);
function heightAt(body,x,z) {
  return new T.Raycaster(new T.Vector3(x,3,z),down).intersectObject(body,true)[0]?.point.y;
}
function roofNumber(body,z) {
  const g=new T.PlaneGeometry(.78,.42,8,4);
  g.rotateX(-Math.PI/2).rotateY(Math.PI).translate(0,0,z);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++) p.setY(i,(heightAt(body,p.getX(i),p.getZ(i))??1.06)+.006);
  g.computeVertexNormals();
  return g;
}
function load(family,detail) {
  const key=family+'-'+detail;
  if(!cache.has(key)) cache.set(key,loader.loadAsync(new URL('../assets/race-coupes/'+key+'.glb',import.meta.url).href)
    .then(({scene})=>{
      scene.updateMatrixWorld(true);
      const body=scene.getObjectByName('Body');
      const wheels=['FL','FR','RL','RR'].map(id=>scene.getObjectByName('Wheel_'+id));
      if(!body||wheels.some(w=>!w)) throw Error('Incomplete coupe '+key);
      return {body,wheels};
    }).catch(error=>{cache.delete(key);throw error;}));
  return cache.get(key);
}

export async function loadRaceCoupes() {
  const models={};
  await Promise.all(Object.keys(specs).map(async family=>{
    const [near,far]=await Promise.all([load(family,'near'),load(family,'far')]);
    models[family]={near,far};
    if(!parts.has(family)) {
      const spec=specs[family], mount={...spec.mount};
      if(family==='d') mount.tailY=heightAt(near.body,.47,mount.tailZ+.13)??mount.tailY;
      const back=new T.Raycaster(new T.Vector3(0,spec.ink.tailY,-4),new T.Vector3(0,0,1)).intersectObject(near.body,true)[0];
      const pieces={rearZ:(back?.point.z??-2.18)-.014,roof:family==='c'?roofNumber(near.body,spec.ink.roofZ):null};
      for(const style of ['extended','short']) pieces[style]=frontSplitter(style,mount);
      if(family==='d') for(const style of ['low','high','lip']) pieces[style]=rearWing(style,mount);
      parts.set(family,pieces);
    }
  }));
  return (choice,index,color,rig,allowSimple)=>{
    const {family,team}=raceEntry(choice,index), spec=specs[family],pieces=parts.get(family);
    if(!plates.has(team.number)) plates.set(team.number,doorPlate(team));
    const texture=plates.get(team.number);
    const ink=teamMaterial(color ? {...team,base:color}:team,spec.ink,texture);
    ink.side=T.FrontSide;
    const plaque=new T.MeshStandardMaterial({map:texture,roughness:.55});
    const lamp=new T.MeshStandardMaterial({color:0x9c2118,emissive:0xff2a0c,emissiveIntensity:.12});
    function variant(master) {
      const body=master.body.clone(true);
      body.traverse(m=>{
        if(m.material?.name==='Paint') m.material=ink;
        if(m.material?.name==='Tail') m.material=lamp;
      });
      const rear=new T.Mesh(rearPlate,plaque);rear.position.set(0,spec.ink.tailY,pieces.rearZ);body.add(rear);
      if(pieces.roof) body.add(new T.Mesh(pieces.roof,plaque));
      if(pieces[team.wing]) body.add(pieces[team.wing].clone(true));
      body.add(pieces[team.splitter].clone(true));
      const spinCorrection=master.wheels.map(w=>1-rig.radius/w.position.y);
      const offsets=master.wheels.map((w,i)=>w.position.clone().sub(new T.Vector3(...rig.wheels[i].position)));
      const wheels=master.wheels.map(w=>{
        const hub=new T.Group(), wheel=w.clone(true);
        wheel.position.set(0,0,0);hub.add(wheel);
        return hub;
      });
      const root=new T.Group().add(body,...wheels);
      function syncWheels(r) {
        const cs=Math.cos(r.heading),sn=Math.sin(r.heading);
        wheels.forEach((wheel,i)=>{
          const d=offsets[i],pose=r.wheels[i];
          wheel.position.fromArray(pose.position);
          wheel.position.x+=cs*d.x+sn*d.z;
          wheel.position.y+=d.y;
          wheel.position.z+=cs*d.z-sn*d.x;
          wheel.quaternion.fromArray(pose.visualQuaternion??pose.quaternion);
          if(pose.rotation)wheel.rotateX(pose.rotation*spinCorrection[i]);
        });
        lamp.emissiveIntensity=r.braking?2.65:.12;
      }
      function sync(r) {
        body.position.set(r.x,r.y??.045,r.z);
        body.quaternion.fromArray(r.quaternion);
        syncWheels(r);
      }
      return {root,body,wheels,syncWheels,sync};
    }
    const near=variant(models[family].near);
    const simple=allowSimple?variant(models[family].far):null;
    return {body:near.body,wheels:near.wheels,calipers:[],full:near.root,simple,lamps:[lamp],syncWheels:near.syncWheels,
      hood:spec.hood,number:team.number,name:team.name,family,
      dispose(){ink.dispose();lamp.dispose();plaque.dispose();}};
  };
}
