import * as T from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/GLTFLoader.js';
import {frontSplitter,rearWing} from './parts.mjs?v=coupes-1';
import {teamMaterial,doorPlate} from './livery.mjs?v=green-2';
import {paintSky} from './clearcoat.mjs?v=green-2';
import {CAR_NAMES} from '../vehicle-presentation.mjs?v=green-2';
import {STOCK,WINGS,defaultWing,normalizeWing} from './customization.mjs?v=green-2';
import {itemById} from '../garage-core.mjs?v=green-2';
import {raceEntry} from './teams.mjs?v=garage-coupes-1';

const cache=new Map(), parts=new Map(), plates=new Map();
const loader=new GLTFLoader();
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
// The two original light guides share a centre line in body space. Draw their
// warm-white core and the red light on the existing recess, without a bloom pass.
const tailLine=`
  varying vec3 panel;
  float tailDistance(){
    float x=abs(panel.x);
    return length(vec2(max(abs(x-.55)-.216,0.),panel.y-(.562+.078*x)));
  }`;
function panelPosition(shader){
  shader.vertexShader='varying vec3 panel;\n'+shader.vertexShader
    .replace('#include <begin_vertex>','#include <begin_vertex>\npanel=position;');
}
export function tailLamp(brake){
  const mat=new T.MeshBasicMaterial({color:0xff0712,toneMapped:false});
  mat.onBeforeCompile=shader=>{
    panelPosition(shader);
    shader.uniforms.brake=brake;
    shader.uniforms.core={value:new T.Color(1,.9,.9)};
    shader.fragmentShader=tailLine+'uniform float brake; uniform vec3 core;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        float centre=1.-smoothstep(.002,.010,tailDistance());
        diffuseColor.rgb=mix(diffuseColor.rgb,core,centre*mix(.32,1.,brake));`);
  };
  return mat;
}
// One finish pass per rigid part, including the complete wheel.
function greenFinish(wheelColor,brake){
  const mat=new T.MeshStandardMaterial({name:'Finish',vertexColors:true});
  mat.onBeforeCompile=shader=>{
    panelPosition(shader);
    shader.uniforms.brake=brake;
    shader.uniforms.rimColor={value:new T.Color(wheelColor||0)};
    shader.vertexShader='attribute vec4 color_1; varying vec4 surface;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nsurface=color_1;');
    shader.fragmentShader=tailLine+'uniform float brake; varying vec4 surface; uniform vec3 rimColor;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        if(surface.a>.5 && dot(rimColor,rimColor)>0.) diffuseColor.rgb=rimColor;
        diffuseColor.rgb*=surface.r;`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=surface.g;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=surface.b;')
      .replace('#include <tonemapping_fragment>',`
        #include <tonemapping_fragment>
        // Lift the carbon apron and fins, but leave the black grille and tyres recessed.
        if(abs(panel.z)>1.55 && panel.y<.46 && surface.b>.12 && surface.b<.18){
          float edgeLight=1.-abs(dot(normal,normalize(vViewPosition)));
          float edge=panel.z<0. ? smoothstep(2.115,2.151,-panel.z) : smoothstep(.068,.079,panel.y);
          float level=(.012+.032*edge+.054*edgeLight*edgeLight+.056*max(0.,normal.y))*surface.r;
          gl_FragColor.rgb=gl_FragColor.rgb*.30+vec3(level);
        }
        if(panel.z< -1.72 && panel.y<.418 && surface.b<.01){
          float inset=1.-smoothstep(.42,.65,abs(panel.x));
          gl_FragColor.rgb+=vec3(.001+.008*inset*smoothstep(.08,.40,panel.y));
        }
        if(panel.z< -1.85 && panel.y>.47 && panel.y<.78){
          float d=tailDistance();
          float inner=1.-smoothstep(.006,.043,d);
          float halo=1.-smoothstep(.008,.10,d);
          gl_FragColor.rgb+=vec3(1.,.002,.006)*(inner*mix(.18,.96,brake)+halo*mix(.035,.40,brake));
        }`);
  };
  return mat;
}
// Keep even the low-poly tyre on the road between tread vertices. Cache
// the outer ring once per geometry, then project it along the road normal.
const rings=new WeakMap(),inverseSpin=new T.Quaternion();
function treadRing(wheel){
  const g=wheel.geometry;
  if(!rings.has(g)){
    const p=g.attributes.position,points=new Map();
    let radius=0;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),z=p.getZ(i),r=Math.hypot(y,z);
      if(r>radius+.00001)points.clear();
      radius=Math.max(radius,r);
      if(r>=radius-.00001)points.set(Math.round(Math.atan2(y,z)*10000),[y,z]);
    }
    rings.set(g,Float32Array.from([...points.values()].flat()));
  }
  return rings.get(g);
}
function seatTyre(hub,ring,radius,normal){
  normal.applyQuaternion(inverseSpin.copy(hub.quaternion).invert());
  let reach=0;
  for(let i=0;i<ring.length;i+=2)reach=Math.max(reach,-normal.y*ring[i]-normal.z*ring[i+1]);
  hub.position.y+=reach-radius;
}

// The painted arches are 33 mm outside the tread. Reserve most of that for
// steering and the tyre shoulder. Constrain only the visible sprung shell,
// after road, kerb and suspension motion. Never feed the correction to physics.
function archClearance(body,wheels,rest){
  const road=new T.Quaternion(),inv=new T.Quaternion(),local=new T.Vector3();
  const angles=new T.Euler(),tilt=new T.Quaternion();
  return r=>{
    road.setFromEuler(angles.set(r.terrainPitch||0,r.heading,0,'YXZ'));
    road.multiply(tilt.setFromEuler(angles.set(0,0,r.terrainRoll||0)));
    const angle=road.angleTo(body.quaternion);
    if(angle>.009)body.quaternion.slerp(road,1-.009/angle);
    inv.copy(body.quaternion).invert();
    let lift=0;
    for(let i=0;i<wheels.length;i++){
      local.copy(wheels[i].position).sub(body.position).applyQuaternion(inv).sub(rest[i].position);
      lift=Math.max(lift,local.y-(i<2?.004:.018));
    }
    if(lift>0)body.translateY(lift);
  };
}
function load(family,detail) {
  const key=family+'-'+detail;
  const version=family==='d'?'green-2':'coupes-r2';
  if(!cache.has(key)) cache.set(key,loader.loadAsync(new URL('../assets/race-coupes/'+key+'.glb?v='+version,import.meta.url).href)
    .then(({scene,asset})=>{
      scene.updateMatrixWorld(true);
      const body=scene.getObjectByName('Body');
      const wheels=['FL','FR','RL','RR'].map(id=>scene.getObjectByName('Wheel_'+id));
      if(!body||wheels.some(w=>!w)) throw Error('Incomplete coupe '+key);
      const spec=asset.extras?.fit;
      if(!spec)throw Error('Missing coupe fitting data in '+key);
      return {body,wheels,spec};
    }).catch(error=>{cache.delete(key);throw error;}));
  return cache.get(key);
}

export async function loadRaceCoupes({distant=true,course='garage',night=false}={}) {
  const models={};
  await Promise.all(['c','d'].map(async family=>{
    const [near,far]=await Promise.all([load(family,'near'),distant?load(family,'far'):null]);
    models[family]={near,far};
    if(!parts.has(family)) {
      const {mount}=near.spec, car='coupe-'+family;
      const pieces={};
      if(family==='c')pieces.roof=roofNumber(near.body,near.spec.ink.roofZ);
      for(const style of ['extended','short']) pieces[style]=frontSplitter(style,mount);
      for(const style of Object.keys(WINGS[car])){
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
      trim:color ? (tone>.37?'#172937':'#edf1f4') : (choice==='c'?'#edf1f4':'#222c32'),
      darkInk:choice==='c'?'#172937':'#222c32',name:CAR_NAMES[car]};
    const {family,team}=raceEntry(choice,index,player), spec=models[family].near.spec,pieces=parts.get(family);
    if(index && !plates.has(team.number)) plates.set(team.number,doorPlate(team));
    const texture=index?plates.get(team.number):doorPlate(team);
    const sky=family==='d'?paintSky(course,night):null;
    const ink=teamMaterial(team,spec.ink,texture,sky);
    ink.side=T.FrontSide;
    const roofInk=pieces.roof ? new T.MeshStandardMaterial({map:texture,alphaTest:.45,roughness:.55}) : null;
    const brakeLight={value:0};
    const lamp=sky?tailLamp(brakeLight):new T.MeshStandardMaterial({color:0x9c2118,emissive:0xff2a0c,emissiveIntensity:.42});
    const wheelColor=!index && itemById(loadout.wheels)?.color;
    const finish=sky?greenFinish(wheelColor,brakeLight):null;
    const rim=wheelColor && !finish ? new T.MeshStandardMaterial({vertexColors:true,metalness:.45,roughness:.37}) : null;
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
        if(finish && m.material?.name==='Finish')m.material=finish;
        if(m.material?.name==='Paint') m.material=ink;
        if(m.material?.name==='Tail') m.material=lamp;
      });
      if(pieces.roof)body.add(new T.Mesh(pieces.roof,roofInk));
      const familyCar='coupe-'+family;
      const wing=index && family==='c'?defaultWing(familyCar):normalizeWing(team.wing,familyCar);
      const original=body.getObjectByName('StockWing');
      if(original)original.visible=wing===defaultWing(familyCar);
      if(pieces[wing]){
        const fitted=pieces[wing].clone(true);
        fitted.name='Wing_'+wing;
        body.add(fitted);
      }
      if(!finish)body.add(pieces[team.splitter].clone(true)); // Green nose includes its own splitter.
      const spinCorrection=master.wheels.map(w=>1-rig.radius/w.position.y);
      const offsets=master.wheels.map((w,i)=>w.position.clone().sub(new T.Vector3(...rig.wheels[i].position)));
      const wheels=master.wheels.map((w,i)=>{
        const hub=new T.Group(), wheel=w.clone(true);
        if(finish||rim)wheel.traverse(mesh=>{if(mesh.isMesh)mesh.material=finish??rim;});
        hub.name=rig.wheels[i].name;hub.position.copy(w.position);
        wheel.position.set(0,0,0);hub.add(wheel);
        return hub;
      });
      const root=new T.Group().add(body,...wheels);
      const ringsByWheel=finish?master.wheels.map(treadRing):null;
      const normal=new T.Vector3(),groundRotation=new T.Euler();
      const fitShell=finish?archClearance(body,wheels,master.wheels):null;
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
          if(ringsByWheel){
            normal.set(0,1,0).applyEuler(groundRotation.set(r.terrainPitch||0,r.heading,r.terrainRoll||0,'YXZ'));
            seatTyre(wheel,ringsByWheel[i],master.wheels[i].position.y,normal);
          }
        });
        const brake=r.braking||r.driveMode==='reverse';
        if(finish)brakeLight.value=brake?1:0;
        else lamp.emissiveIntensity=brake?2.65:.42;
      }
      function sync(r) {
        body.position.set(r.x,r.y??.045,r.z);
        body.quaternion.fromArray(r.quaternion);
        syncWheels(r);
        fitShell?.(r);
      }
      return {root,body,wheels,syncWheels,sync,fitShell};
    }
    const near=variant(models[family].near);
    const simple=allowSimple?variant(models[family].far):null;
    return {body:near.body,wheels:near.wheels,calipers:[],full:near.root,simple,lamps:[lamp],syncWheels:near.syncWheels,fitShell:near.fitShell,
      hood:spec.hood,pipes:spec.pipes,number:team.number,name:team.name,color:team.base,family,setNight:sky?.setNight,
      dispose(){ink.dispose();lamp.dispose();roofInk?.dispose();rim?.dispose();finish?.dispose();if(!index)texture.dispose();}};
  };
}
