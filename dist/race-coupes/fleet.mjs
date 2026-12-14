import * as T from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/GLTFLoader.js';
import {frontSplitter,rearWing} from './parts.mjs?v=coupes-1';
import {teamMaterial,doorPlate} from './livery.mjs?v=garage-coupes-1';
import {CAR_NAMES} from '../vehicle-presentation.mjs?v=cleanup-six-1';
import {STOCK,WINGS,normalizeWing} from './customization.mjs?v=economy-2';
import {itemById} from '../garage-core.mjs?v=looks-performance-1';
import {raceEntry} from './teams.mjs?v=garage-coupes-1';

// pipes: the middle of the left exhaust opening; the right one mirrors it.
const specs={
  c:{mount:{tailY:.85,tailZ:-1.83,noseY:.145,noseZ:1.96,width:.91},hood:{height:.98,forward:.88,lateral:.07},pipes:[.1,.495,-2.11],
     ink:{doorY:.52,hoodZ:1.54,roofZ:-.26,roofY:.98,tailY:.656,stickerY:.48,tailSize:[.34,.095]}},
  d:{mount:{tailY:.79,tailZ:-1.84,noseY:.16,noseZ:2.015,width:.89},hood:{height:1.05,forward:.84,lateral:.07},pipes:[.44,.31,-2.19],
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
  if(!cache.has(key)) cache.set(key,loader.loadAsync(new URL('../assets/race-coupes/'+key+'.glb?v=garage-wing-1',import.meta.url).href)
    .then(({scene})=>{
      scene.updateMatrixWorld(true);
      const body=scene.getObjectByName('Body');
      const wheels=['FL','FR','RL','RR'].map(id=>scene.getObjectByName('Wheel_'+id));
      if(!body||wheels.some(w=>!w)) throw Error('Incomplete coupe '+key);
      return {body,wheels};
    }).catch(error=>{cache.delete(key);throw error;}));
  return cache.get(key);
}

export async function loadRaceCoupes({distant=true}={}) {
  const models={};
  await Promise.all(Object.keys(specs).map(async family=>{
    const [near,far]=await Promise.all([load(family,'near'),distant?load(family,'far'):null]);
    models[family]={near,far};
    if(!parts.has(family)) {
      const spec=specs[family], mount={...spec.mount};
      const mountRay=new T.Raycaster(new T.Vector3(.47,3,mount.tailZ+.13),down);
      const deck=mountRay.intersectObject(near.body,true).find(hit=>hit.object.name!=='StockWing');
      mount.tailY=deck?.point.y??mount.tailY;
      const back=new T.Raycaster(new T.Vector3(0,spec.ink.tailY,-4),new T.Vector3(0,0,1)).intersectObject(near.body,true)[0];
      const pieces={rearZ:(back?.point.z??-2.18)-.014,roof:family==='c'?roofNumber(near.body,spec.ink.roofZ):null};
      for(const style of ['extended','short']) pieces[style]=frontSplitter(style,mount);
      for(const style of Object.keys(WINGS['coupe-'+family])){
        if(style!=='none' && style!=='stock') pieces[style]=rearWing(style,mount);
      }
      parts.set(family,pieces);
    }
  }));
  return (car,index,loadout,rig,allowSimple)=>{
    const choice=car.slice(-1), color=itemById(loadout.paint)?.color;
    const base=color??STOCK[car], rgb=new T.Color(base);
    const tone=.2126*rgb.r+.7152*rgb.g+.0722*rgb.b;
    const player={...loadout,wing:normalizeWing(loadout.wing,car),number:String(loadout.number).padStart(2,'0'),stock:!color,base,
      trim:tone>.37?'#172937':'#f7efd8',name:CAR_NAMES[car]};
    const {family,team}=raceEntry(choice,index,player), spec=specs[family],pieces=parts.get(family);
    if(index && !plates.has(team.number)) plates.set(team.number,doorPlate(team));
    const texture=index?plates.get(team.number):doorPlate(team);
    const ink=teamMaterial(team,spec.ink,texture);
    ink.side=T.FrontSide;
    const plaque=new T.MeshStandardMaterial({map:texture,roughness:.55});
    const lamp=new T.MeshStandardMaterial({color:0x9c2118,emissive:0xff2a0c,emissiveIntensity:.12});
    const wheelColor=!index && itemById(loadout.wheels)?.color;
    const rim=wheelColor ? new T.MeshStandardMaterial({vertexColors:true,metalness:.45,roughness:.37}) : null;
    if(rim) rim.onBeforeCompile=shader=>{
      shader.uniforms.rimColor={value:new T.Color(wheelColor)};
      shader.vertexShader='varying float hubDistance;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nhubDistance=length(position.yz);');
      shader.fragmentShader='varying float hubDistance;uniform vec3 rimColor;\n'+shader.fragmentShader.replace('#include <color_fragment>',
        '#include <color_fragment>\nif(hubDistance<.245) diffuseColor.rgb=rimColor*(.25+.75*smoothstep(.015,.16,vColor.r));');
    };
    function variant(master) {
      const body=master.body.clone(true);
      body.traverse(m=>{
        if(m.material?.name==='Paint') m.material=ink;
        if(m.material?.name==='Tail') m.material=lamp;
      });
      const rear=new T.Mesh(rearPlate,plaque);rear.position.set(0,spec.ink.tailY,pieces.rearZ);body.add(rear);
      if(pieces.roof) body.add(new T.Mesh(pieces.roof,plaque));
      const wing=index && family==='c'?'stock':normalizeWing(team.wing,'coupe-'+family);
      const original=body.getObjectByName('StockWing');
      if(original)original.visible=wing==='stock';
      if(pieces[wing]){
        const fitted=pieces[wing].clone(true);
        fitted.name='Wing_'+wing;
        body.add(fitted);
      }
      body.add(pieces[team.splitter].clone(true));
      const spinCorrection=master.wheels.map(w=>1-rig.radius/w.position.y);
      const offsets=master.wheels.map((w,i)=>w.position.clone().sub(new T.Vector3(...rig.wheels[i].position)));
      const wheels=master.wheels.map((w,i)=>{
        const hub=new T.Group(), wheel=w.clone(true);
        if(rim)wheel.traverse(mesh=>{if(mesh.isMesh)mesh.material=rim;});
        hub.name=rig.wheels[i].name;hub.position.copy(w.position);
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
      hood:spec.hood,pipes:spec.pipes,number:team.number,name:team.name,family,
      dispose(){ink.dispose();lamp.dispose();plaque.dispose();rim?.dispose();if(!index)texture.dispose();}};
  };
}
