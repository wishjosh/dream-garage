import {VEHICLES,DEFAULT_CAR} from './catalog.mjs?v=canyon-impact-1';
import * as T from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/GLTFLoader.js';
import {rearWing} from './parts.mjs?v=nine-cars-1';
import {teamMaterial,doorPlate} from './livery.mjs?v=canyon-impact-1';
import {markSheet} from './mark-art.mjs?v=canyon-impact-1';
import {markFit,markSpots} from './mark-spots.mjs?v=english-1';
import {CAR_NAMES} from '../vehicle-presentation.mjs?v=canyon-impact-1';
import {STOCK,WINGS,normalizeWing} from './customization.mjs?v=canyon-impact-1';
import {itemById} from '../garage-core.mjs?v=canyon-impact-1';
import {raceEntry} from './teams.mjs?v=canyon-impact-1';
import {createWearLook} from './wear-look.mjs?v=canyon-impact-1';
import {fittedStyle,releaseStyleMeshes} from './style-meshes.mjs?v=canyon-impact-1';
import {DETAILS,DETAIL_TONE,DETAIL_TAIL,HeadGuide,LampCover,detailFinish,detailUniforms,spinUniform} from './detail-look.mjs?v=english-1';

const cache=new Map(), parts=new Map(), plates=new Map();
const loader=new GLTFLoader();
// The light guides share a centre line in body space. Draw their
// warm-white core and the red light on the existing recess, without a bloom pass.
const tailLine=`
  uniform vec4 tailGuide,tailStep;
  #ifdef CAR_DETAIL
    uniform vec4 tailShape;
  #endif
  varying vec3 panel;
  #ifdef FORKED_TAIL
  float prong(vec4 ends,float x){
    float h=clamp(x,ends.x,ends.y);
    float y=mix(ends.z,ends.w,(h-ends.x)/(ends.y-ends.x));
    return length(vec2(x-h,panel.y-y));
  }
  #endif
  float tailDistance(){
    float x=abs(panel.x);
    #ifdef VERTICAL_TAIL
      float h=clamp(panel.y,tailStep.x,tailStep.y);
      float u=(h-tailStep.x)/(tailStep.y-tailStep.x);
      return length(vec2(x-mix(tailStep.z,tailStep.w,u),panel.y-h));
    #elif defined(FORKED_TAIL)
      return min(prong(tailGuide,x),prong(tailStep,x));
    #else
    float y=tailGuide.z+tailGuide.w*x;
    if(tailStep.y>tailStep.x){
      y=mix(tailStep.z,tailStep.w,clamp((x-tailStep.x)/(tailStep.y-tailStep.x),0.,1.));
    }
    return length(vec2(max(abs(x-tailGuide.x)-tailGuide.y,0.),panel.y-y));
    #endif
  }`;
function panelPosition(shader,guide=[.55,.216,.562,.078],step=[0,0,0,0]){
  shader.uniforms.tailStep={value:new T.Vector4(...step)};
  shader.uniforms.tailGuide={value:new T.Vector4(...guide)};
  shader.vertexShader='varying vec3 panel;\n'+shader.vertexShader
    .replace('#include <begin_vertex>','#include <begin_vertex>\npanel=position;');
}
export function tailLamp(brake,guide,step,detail=null){
  const mat=new T.MeshBasicMaterial({color:0xff0712,toneMapped:false});
  mat.onBeforeCompile=shader=>{
    panelPosition(shader,guide,step);
    if(detail)shader.uniforms.tailShape=detail.tailShape;
    shader.uniforms.brake=brake;
    shader.uniforms.core={value:new T.Color(1,.9,.9)};
    shader.fragmentShader=tailLine+'uniform float brake; uniform vec3 core;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        // Widen the lit core inside the original lens when braking.
        // A pixel-sized minimum keeps it readable on the car ahead.
        #ifdef VERTICAL_TAIL
          float pixel=min(fwidth(panel.x),.045);
        #else
          float pixel=min(fwidth(panel.y),.045);
        #endif
        float width=mix(.006,max(.012,.77*pixel),brake);
        float centre=1.-smoothstep(.45*width,1.65*width,tailDistance());
        diffuseColor.rgb+=vec3(0.,.008,.014);
        ${DETAIL_TAIL}
        diffuseColor.rgb=mix(diffuseColor.rgb,core,centre*mix(.32,1.,brake));`);
  };
  return mat;
}
// One finish pass per rigid part, including the complete wheel.
function bodyFinish(bodyColor,wheelColor,brake,stopSignal,guide,step,recess=.10,detail=null,ownInk=null){
  const mat=new T.MeshStandardMaterial({name:'Finish',vertexColors:true});
  mat.onBeforeCompile=shader=>{
    panelPosition(shader,guide,step);
    Object.assign(shader.uniforms,detail);
    shader.uniforms.brake=brake;
    shader.uniforms.stopSignal=stopSignal;
    shader.uniforms.recess={value:recess};
    const edge=new T.Color(bodyColor);
    if(.2126*edge.r+.7152*edge.g+.0722*edge.b<.025)edge.set('#bec5cd');
    shader.uniforms.bodyColor={value:edge};
    shader.uniforms.rimColor={value:new T.Color(wheelColor||0)};
    shader.uniforms.ownInk={value:new T.Color(ownInk||0)};
    shader.vertexShader='attribute vec4 color_1; varying vec4 surface;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nsurface=color_1;');
    shader.fragmentShader=tailLine+'uniform float brake,recess,stopSignal; uniform vec2 rearHub; varying vec4 surface; uniform vec3 rimColor,bodyColor,ownInk;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        // The parts that carry the car's own colour, unless the catalogue gives them another.
        vec3 deepInk=dot(ownInk,ownInk)>0. ? ownInk : vColor.rgb;
        if(surface.a>.10 && surface.a<.15)diffuseColor.rgb=deepInk;
        if(surface.a<-.5 && surface.a> -1.5)diffuseColor.rgb=bodyColor;
        if(surface.a>.5 && dot(rimColor,rimColor)>0.) diffuseColor.rgb=rimColor;
        diffuseColor.rgb*=surface.r;`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=surface.g;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=surface.b;')
      // Bare metal mirrors the surroundings, but a small pipe must not turn as blue as the sky.
      .replace('#include <lights_fragment_end>','radiance=mix(vec3(dot(radiance,vec3(.2126,.7152,.0722))),radiance,.35);\n#include <lights_fragment_end>')
      .replace('#include <opaque_fragment>',`
        if(surface.a< -2.5){
          outgoingLight=vec3(.095,.001,.002)+stopSignal*vec3(1.35,.001,.005);
        }else if(surface.a< -1.5){
          // Polished lips pick up the light guides on their upward bevel.
          float facing=max(0.,dot(normal,normalize(mat3(viewMatrix)*vec3(0.,1.,0.))));
          float spill=exp(-4.*tailDistance())*facing*mix(.36,1.,brake);
          float lightLevel=dot(outgoingLight,vec3(.2126,.7152,.0722));
          outgoingLight*=1.+.90*(1.-smoothstep(.025,.32,lightLevel))/max(.055,sqrt(lightLevel));
          outgoingLight*=1.+vec3(3.6,.06,.02)*spill;
        }
        #include <opaque_fragment>`)
      .replace('#include <tonemapping_fragment>',`
        #include <tonemapping_fragment>
        #ifdef CAR_DETAIL
          ${DETAIL_TONE}
        #endif
        #ifdef SPRINT_HOUSING
          // Only the Sprint's alloy reflector behind the two LEDs. Bound
          // specular highlights even at grazing angles. Far LOD uses dark trim.
          if(panel.z>1.60 && panel.y>.42 && surface.b>.55){
            vec3 lit=gl_FragColor.rgb;
            gl_FragColor.rgb=lit/(1.+32.*lit)+vec3(.002,.004,.007)*surface.r;
          }
        #endif
        // Deep-coloured calipers and centre rings retain their own hue.
        if(surface.a>.10 && surface.a<.15){
          float glow=1.;
          #ifdef CAR_DETAIL
            if(abs(panel.x)>.70&&panel.y>.2)glow=partShape.z;
          #endif
          gl_FragColor.rgb+=deepInk*.10*surface.r*glow;
        }
        // Orange accents (112/255) remain visible in the wheel well and
        // behind the tinted glass even with custom wheels or body paint.
        if(surface.a>.4 && surface.a<.5){
          float glow=1.;
          #ifdef CAR_DETAIL
            // Light and shade model the brake caliper. Only the thin lines keep the full glow.
            if(abs(panel.x)>.70)glow=partShape.z;
          #endif
          gl_FragColor.rgb+=vec3(.12,.025,.001)*surface.r*glow;
        }
        // Lower carbon trim has its own mask (64/255). Compress bright
        // reflections while retaining the edge of the splitter and fins.
        if(surface.a>.2 && surface.a<.3 && panel.y<(abs(panel.z)>1.55 ? .46 : .24)){
          vec3 lit=gl_FragColor.rgb;
          #ifdef CAR_DETAIL
            // The weave shows only from close by and never lifts the blade out of the dark.
            gl_FragColor.rgb=(lit/(1.+54.*lit)+vec3(.0015*surface.r))*(1.+.18*detailWire);
          #else
            gl_FragColor.rgb=lit/(1.+54.*lit)+vec3(.0015*surface.r);
          #endif
        }else if(abs(panel.z)>1.55 && panel.y<.46 && surface.b>.12 && surface.b<.18){
          // Preserve the untagged green model's hand-tuned apron.
          float edgeLight=1.-abs(dot(normal,normalize(vViewPosition)));
          float edge=panel.z<0. ? smoothstep(2.115,2.151,-panel.z) : smoothstep(.068,.079,panel.y);
          float level=(.012+.032*edge+.054*edgeLight*edgeLight+.056*max(0.,normal.y))*surface.r;
          gl_FragColor.rgb=gl_FragColor.rgb*.30+vec3(level);
          #ifdef CAR_DETAIL
            gl_FragColor.rgb*=1.+.18*detailWire;
          #endif
        }
        if(panel.z< -1.72 && panel.y<.418 && surface.b<.01){
          float inset=1.-smoothstep(.42,.65,abs(panel.x));
          gl_FragColor.rgb+=vec3(.001+.008*inset*smoothstep(.08,.40,panel.y));
        }
        #ifdef VERTICAL_TAIL
          bool nearLens=panel.y>tailStep.x-.10 && panel.y<tailStep.y+.10;
        #else
          bool nearLens=abs(panel.y-tailGuide.z)<.30;
        #endif
        #ifdef CAR_DETAIL
          // The rear wheel wells lie at the height of the lamps too, but the body keeps the light out of them.
          vec3 faces=cross(dFdx(panel),dFdy(panel));
          vec2 toHub=rearHub-panel.zy;
          float away=length(toHub);
          bool well=away<.55 && dot(toHub,faces.zy)>.4*away*length(faces) || away<.45 && faces.z>-.4*length(faces);
          nearLens=nearLens && (isLamp>.5 || !well);
        #endif
        if(panel.z< -1.45 && nearLens){
          float d=tailDistance();
          // At a distance the dark recess is subpixel. Restore the
          // red spill there, still bounded by the original 10 cm radius.
          float radius=mix(recess,.10,brake*smoothstep(6.,16.,vViewPosition.z));
          float inner=1.-smoothstep(.006,.43*radius,d);
          float halo=1.-smoothstep(.008,radius,d);
          #ifdef CAR_DETAIL
            // Inside the lamp the light falls on the slanted reflectors and fades towards the back wall.
            if(isLamp>.5){
              float held=exp(-max(d-tailShape.z-.0005,0.)/tailShape.w);
              // A wide lens lights the walls beside it. The model knows how near each point is.
              held=max(held,vColor.r*partShape.w)*(1.+.30*detailWire*step(.35,vColor.g));
              inner=mix(held,max(inner,min(1.,held*1.35)),brake);halo=held*(.6+.4*halo);
            }
          #endif
          gl_FragColor.rgb+=vec3(1.,.002,.006)*(inner*mix(.18,.96,brake)+halo*mix(.035,.40,brake));
        }`);
    if(detail)detailFinish(shader);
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
  hub.position.y+=reach*hub.scale.y-radius;
}

// The painted arches are 33 mm outside the tread. Reserve most of that for
// steering and the tyre shoulder. Constrain only the visible sprung shell,
// after road, kerb and suspension motion. Never feed the correction to physics.
function archClearance(body,wheels,rest,{tiltLimit=.009,travel=[.004,.004,.018,.018]}={},style,groundHeight){
  const road=new T.Quaternion(),inv=new T.Quaternion(),local=new T.Vector3();
  const angles=new T.Euler(),tilt=new T.Quaternion();
  const clearance=style?.depth?new T.Box3():null;
  const groundProbe=new T.Vector3();
  if(clearance){
    const blade=body.getObjectByName('StyleSplitter');
    if(blade)clearance.setFromBufferAttribute(blade.geometry.attributes.position);
    else clearance.set(new T.Vector3(-.99,.054,1.64),new T.Vector3(.99,.085,2.16));
    clearance.min.multiply(body.scale);clearance.max.multiply(body.scale);
  }
  return r=>{
    road.setFromEuler(angles.set(r.terrainPitch||0,r.heading,0,'YXZ'));
    road.multiply(tilt.setFromEuler(angles.set(0,0,r.terrainRoll||0)));
    const angle=road.angleTo(body.quaternion);
    if(angle>tiltLimit)body.quaternion.slerp(road,1-tiltLimit/angle);
    if(style?.depth)body.translateY(-style.depth);
    inv.copy(body.quaternion).invert();
    let lift=0;
    for(let i=0;i<wheels.length;i++){
      local.copy(wheels[i].position).sub(body.position).applyQuaternion(inv).sub(rest[i].position);
      lift=Math.max(lift,local.y-travel[i]-(style?.depth??0));
    }
    if(clearance&&groundHeight){
      for(const x of [clearance.min.x,0,clearance.max.x])for(const z of [clearance.min.z,clearance.max.z]){
        groundProbe.set(x,clearance.min.y,z).applyQuaternion(body.quaternion).add(body.position);
        lift=Math.max(lift,groundHeight(groundProbe.x,groundProbe.z)+.014-groundProbe.y);
      }
    }
    if(lift>0)body.translateY(lift);
  };
}
// The shared loader deduplicates requests, including stalled ones. Own the
// transfer so a retry can start fresh. Parsing the self-contained GLB is local.
export async function readCarFile(url,idleMs=12000){
  const controller=new AbortController();
  let timer;
  const progress=()=>{
    clearTimeout(timer);
    timer=setTimeout(()=>controller.abort(),idleMs);
  };
  progress();
  try{
    const response=await fetch(url,{signal:controller.signal});
    if(!response.ok)throw Error('Car download failed: '+response.status);
    if(!response.body)return await response.arrayBuffer();
    const reader=response.body.getReader(),chunks=[];
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      if(value.byteLength){chunks.push(value);progress();}
    }
    return new Blob(chunks).arrayBuffer();
  }finally{clearTimeout(timer);}
}
// Only a changed car file needs a new mark here. With the mark of the page, every update made a phone fetch all cars again,
// and the first press on each of them waited for it. A test keeps the two in step.
export const CAR_FILES='drag-2';
function load(family,detail) {
  const key=family+'-'+detail;
  if(!cache.has(key)){
    const pending=readCarFile(new URL('../assets/race-coupes/'+key+'.glb?v='+CAR_FILES,import.meta.url).href)
    .then(bytes=>loader.parseAsync(bytes,''))
    .then(({scene,asset})=>{
      scene.updateMatrixWorld(true);
      const body=scene.getObjectByName('Body');
      const wheels=['FL','FR','RL','RR'].map(id=>scene.getObjectByName('Wheel_'+id));
      if(!body||wheels.some(w=>!w)) throw Error('Incomplete coupe '+key);
      const spec=asset.extras?.fit;
      if(!spec?.mount||!spec.ink||!spec.hood||!spec.pipes)throw Error('Missing coupe fitting data in '+key);
      return {body,wheels,spec,scene};
    }).catch(error=>{if(cache.get(key)===pending)cache.delete(key);throw error;});
    cache.set(key,pending);
  }
  return cache.get(key);
}

// Keep shared geometry while any car in the active grid still uses it.
export function retainCars(ids,far=[]){
  const keep=new Set(ids.map(id=>VEHICLES[id].file));
  const keys=new Set([...keep].map(file=>file+'-near'));
  for(const id of far)keys.add(VEHICLES[id].file+'-far');
  for(const [key,promise] of cache)if(!keys.has(key)){
    cache.delete(key);
    promise.then(master=>{
      releaseStyleMeshes(master);
      master.scene.traverse(m=>{m.geometry?.dispose();m.material?.dispose();});
    },()=>{});
  }
  for(const [file,pieces] of parts)if(!keep.has(file)){
    for(const piece of Object.values(pieces)){
      piece.traverse(m=>m.geometry?.dispose());
    }
    parts.delete(file);
  }
}

// A pair of bands flank the carbon strip on the crown. Project in head
// space so the colours move with the helmet, independent of the livery.
function driverHelmet(team,opponent){
  const band=new T.Color(team.base);
  const light=.2126*band.r+.7152*band.g+.0722*band.b;
  const dark=opponent && light>.42;
  const mat=new T.MeshStandardMaterial({name:'Helmet',color:dark?0x162639:0xffffff,roughness:.32,metalness:.12});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.bandColor={value:band};
    shader.vertexShader='varying float crownX;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\ncrownX=position.x;');
    shader.fragmentShader='varying float crownX; uniform vec3 bandColor;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        float x=abs(abs(crownX)-.040);
        float aa=max(.001,fwidth(crownX)*.6);
        float edge=1.-smoothstep(.020-aa,.020+aa,x);
        float stripe=1.-smoothstep(.014-aa,.014+aa,x);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.018,.026),edge);
        diffuseColor.rgb=mix(diffuseColor.rgb,bandColor,stripe);`)
      .replace('#include <opaque_fragment>','outgoingLight+=.08*diffuseColor.rgb;\n#include <opaque_fragment>');
  };
  return mat;
}

export function driverPose(body,enabled){
  const driver=body.getObjectByName('Driver'),wheel=body.getObjectByName('GarageWheel');
  if(wheel)wheel.visible=true;
  if(!driver)return;
  driver.visible=false;
  if(!enabled)return;
  const head=driver.getObjectByName('Driver_Head'),rest=head?.quaternion.clone();
  const angles=new T.Euler(),turn=new T.Quaternion();
  let pitch=0,roll=0;
  return (r,dt,hood,reduce)=>{
    driver.visible=!hood;
    if(wheel)wheel.visible=hood;
    if(!head)return;
    const k=1-Math.exp(-9*dt);
    pitch=reduce?0:pitch+((r.braking?5:0)-pitch)*k;
    roll=reduce?0:roll+(T.MathUtils.clamp(r.steer||0,-1,1)*6-roll)*k;
    // Look into the corner while the head leans outward.
    const yaw=T.MathUtils.degToRad(roll);
    head.quaternion.copy(rest).multiply(turn.setFromEuler(angles.set(T.MathUtils.degToRad(pitch),yaw,yaw)));
  };
}

export async function loadRaceCoupes({cars=[DEFAULT_CAR],keepParked,distant=false,course='garage',light=null,groundHeight=null}={}) {
  const models=new Map();
  const ids=[...new Set(cars)],farIds=distant?[...new Set(cars.slice(1))]:[];
  if(ids.some(id=>!VEHICLES[id]?.ready)||ids.length>4)throw Error('Invalid grid');
  const previous=new Set(cache.keys());
  try{
    const results=await Promise.allSettled(ids.map(async car=>{
      const {file:family}=VEHICLES[car];
      const [near,far]=await Promise.all([load(family,'near'),farIds.includes(car)?load(family,'far'):null]);
      models.set(car,{near,far});
      if(!parts.has(family)) {
        const {mount}=near.spec,pieces={};
        for(const style of Object.keys(WINGS[car])){
          if(style!=='none' && style!=='stock')pieces[style]=rearWing(style,mount);
        }
        parts.set(family,pieces);
      }
    }));
    const failure=results.find(r=>r.status==='rejected');
    if(failure)throw failure.reason;
  }catch(error){
    // Let other in-flight requests settle, then release partial downloads.
    const old=Object.values(VEHICLES).filter(row=>previous.has(row.file+'-near'));
    retainCars(old.map(row=>row.id),old.filter(row=>previous.has(row.file+'-far')).map(row=>row.id));
    throw error;
  }
  // Protect only the owned car while previewing another model.
  retainCars(keepParked&&course==='garage'?[...ids,keepParked]:ids,farIds);
  return (car,index,loadout,rig,allowSimple)=>{
    const row=VEHICLES[car],shop=itemById(loadout.paint),color=shop?.color;
    const base=color??STOCK[car], rgb=new T.Color(base);
    const tone=.2126*rgb.r+.7152*rgb.g+.0722*rgb.b;
    const player={...loadout,wing:normalizeWing(loadout.wing,car),number:loadout.number==null?'':String(loadout.number).padStart(2,'0'),stock:!color,base,
      trim:color ? (shop.trim??(tone>.25?'#172937':'#edf1f4')) : (row.keyline??'#222c32'),
      darkInk:row.numberInk??'#222c32',finish:(color?shop:row).finish,name:CAR_NAMES[car]};
    const {family,team}=raceEntry(row.file,index,player), spec=models.get(car).near.spec,pieces=parts.get(family);
    if(index && !plates.has(team.number)) plates.set(team.number,doorPlate(team));
    const sheet=!index&&loadout.marks ? markSheet(car,team,loadout.marks) : null;
    const texture=index?plates.get(team.number):sheet?sheet.texture:doorPlate(team);
    const ink=teamMaterial(team,spec.ink,texture,light?.fill,sheet);
    if(course==='garage'){
      const {doorY,doorZ,sideZ=.41}=spec.ink;
      ink.userData.garageDecals={door:new T.Vector3(0,doorY,doorZ),sticker:new T.Vector3(0,doorY,sideZ)};
      const {hoodZ,roofZ,roofY,stickerY,rearZ=-1.8}=spec.ink;
      Object.assign(ink.userData.garageDecals,{
        'mark-old-door':new T.Vector3(.83,doorY,doorZ),
        'mark-old-frontFender':new T.Vector3(.86,doorY,sideZ),
        'mark-old-rearFender':new T.Vector3(.86,doorY,sideZ),
        'mark-old-hood':new T.Vector3(0,roofY-.18,hoodZ),
        'mark-old-roof':new T.Vector3(0,roofY+.14,roofZ),
        'mark-old-rear':new T.Vector3(0,stickerY,rearZ),
      });
      for(const spot of markSpots(car)) {
        const [x,y,z]=markFit(car,spot);
        ink.userData.garageDecals['mark-'+spot]=new T.Vector3(x,y,z);
      }
    }
    ink.side=T.FrontSide;
    const helmet=row.driver?driverHelmet(team,index!==0):null;
    const brakeLight={value:0};
    const guide=row.tailFork??spec.tail??row.tail;
    const wheelColor=!index && itemById(loadout.wheels)?.color;
    const detail=DETAILS[car],spin=spinUniform(),shapes=detail&&{spinStep:spin,rearHub:{value:new T.Vector2(models.get(car).near.wheels[2].position.z,models.get(car).near.wheels[2].position.y)},...detailUniforms(detail,guide)};
    const lamp=tailLamp(brakeLight,guide,row.tailStep,shapes);
    if(detail?.flanks)ink.defines.SHAPED_FLANKS=detail.flanks.toFixed(2);
    if(detail?.sash)ink.defines.SASH_RISE=detail.sash.toFixed(3);
    const stopSignal={value:course==='garage'?1:0};
    const finish=bodyFinish(team.base,wheelColor,brakeLight,stopSignal,guide,row.tailStep,row.tailRecess,shapes,row.detailInk);
    const headGuide=detail&&new HeadGuide(detail),lampCover=detail&&new LampCover(detail);
    // The shape of the tail lamp and the close-up detail go together in one program.
    const tailKind={...detail&&{CAR_DETAIL:1},...row.tailFork&&{FORKED_TAIL:1},...row.verticalTail&&{VERTICAL_TAIL:1}};
    lamp.defines={...tailKind};Object.assign(finish.defines,tailKind);
    // The green car's carbon carries no mark of its own.
    if(detail&&row.green)finish.defines.BARE_CARBON=1;
    if(row.orangePaint)finish.defines.SPRINT_HOUSING=1;
    const style=fittedStyle(car,loadout,!index), glassMaterials=new Set();
    const worn=!index&&loadout.condition?createWearLook({master:models.get(car).near,condition:loadout.condition,soil:loadout.soil,pipes:spec.pipes,tips:style?.exits,wiper:row.series==='해치백'?row.wiperY??spec.ink.stickerY+.27:0,paint:ink,finish,lamp,wash:loadout.wash}):null;
    // The worn shader already declares the normal matrix that the detail patterns read.
    if(detail&&worn)finish.defines.WORN=1;
    const [sx,sy,sz]=row.size,scale=new T.Vector3(sx,sy,sz);
    const resized=sx!==1||sy!==1||sz!==1;
    const mount=row.hood??spec.hood;
    const hood={...mount,height:mount.height*sy,forward:mount.forward*sz,lateral:mount.lateral*sx};
    function variant(master) {
      const body=master.body.clone(true);
      body.traverse(m=>{
        if(m.material?.name==='Finish')m.material=finish;
        if(m.material?.name==='Paint') m.material=ink;
        if(helmet && m.material?.name==='Helmet')m.material=helmet;
        if(m.material?.name==='Tail') m.material=lamp;
        if(headGuide&&m.material?.name==='Head')m.material=headGuide;
        if(lampCover&&m.material?.name==='Lens')m.material=lampCover;
      });
      const wing=normalizeWing(team.wing,car);
      const original=body.getObjectByName('StockWing');
      if(original)original.visible=wing==='stock';
      if(pieces[wing]){
        const fitted=pieces[wing].clone(true);
        fitted.name='Wing_'+wing;
        body.add(fitted);
      }
      style?.fitBody(master,body,finish,glassMaterials);
      worn?.fitBody(body,master);
      // Body attachments use model coordinates. Tyres turn independently on round hubs.
      body.scale.multiply(scale);
      if(style?.depth&&course==='garage')body.position.y=-style.depth;
      const rest=master.wheels.map((w,i)=>{
        // Some far meshes round hub coordinates. Keep the near axle line across LODs.
        const hub=resized?models.get(car).near.wheels[i]:w;
        return {position:hub.position.clone().setY(w.position.y).multiply(scale)};
      });
      const spinCorrection=rest.map(w=>1-rig.radius/w.position.y);
      const offsets=rest.map((w,i)=>w.position.clone().sub(new T.Vector3(...rig.wheels[i].position)));
      const wheels=master.wheels.map((w,i)=>{
        const hub=new T.Group(), wheel=w.clone(true);
        wheel.traverse(mesh=>{if(mesh.isMesh)mesh.material=finish;});
        hub.name=rig.wheels[i].name;hub.position.copy(rest[i].position);hub.scale.setScalar(sy);
        wheel.position.set(0,0,0);hub.add(style?.fitWheel(master,wheel,i,finish)??wheel);
        return hub;
      });
      const root=new T.Group().add(body,...wheels);
      if(course==='garage'&&pieces.low){
        root.userData.garageWing=new T.Box3().setFromObject(pieces.low,true)
          .applyMatrix4(new T.Matrix4().makeScale(sx,sy,sz));
      }
      light?.dress(root,[ink,finish,helmet,headGuide,lampCover,...worn?.materials??[]]);
      const ringsByWheel=master.wheels.map(treadRing);
      const normal=new T.Vector3(),groundRotation=new T.Euler();
      const fitShell=archClearance(body,wheels,rest,master.spec.arch,style,groundHeight);
      const poseDriver=driverPose(body,row.driver && course!=='garage');
      let turned=0;
      function syncWheels(r) {
        const angle=r.wheels[0].rotation||0;
        spin.value=Math.abs(angle-turned)/(2*Math.PI);turned=angle;
        const cs=Math.cos(r.heading),sn=Math.sin(r.heading);
        wheels.forEach((wheel,i)=>{
          const d=offsets[i],pose=r.wheels[i];
          wheel.position.fromArray(pose.position);
          wheel.position.x+=cs*d.x+sn*d.z;
          wheel.position.y+=d.y;
          wheel.position.z+=cs*d.z-sn*d.x;
          if(resized&&groundHeight&&pose.contact&&(r.terrainPitch||r.terrainRoll)){
            wheel.position.y+=groundHeight(wheel.position.x,wheel.position.z)-groundHeight(pose.position[0],pose.position[2]);
          }
          wheel.quaternion.fromArray(pose.visualQuaternion??pose.quaternion);
          if(pose.rotation)wheel.rotateX(pose.rotation*spinCorrection[i]);
          normal.set(0,1,0).applyEuler(groundRotation.set(r.terrainPitch||0,r.heading,r.terrainRoll||0,'YXZ'));
          seatTyre(wheel,ringsByWheel[i],rest[i].position.y,normal);
        });
        const brake=r.braking||r.driveMode==='reverse';
        brakeLight.value=brake?1:0;
        stopSignal.value=r.braking&&!worn?.lampOut?1:0;
        tailAt[3]=worn?.lampOut?0:1;r.tailAt=tailAt;
      }
      function sync(r) {
        body.position.set(r.x,r.y??.045,r.z);
        body.quaternion.fromArray(r.quaternion);
        syncWheels(r);
        fitShell(r);
      }
      return {root,body,wheels,syncWheels,sync,fitShell,poseDriver,offsets};
    }
    // The middle of each tail lamp, for the glare around it at night. The last number is the right lamp.
    const tailAt=[0,0,0,1],lens=[9,0,9,0,0];
    models.get(car).near.body.traverse(m=>{
      if(m.material?.name!=='Tail')return;
      const {position:p}=m.geometry.attributes;
      for(let i=0;i<p.count;i++){
        const x=Math.abs(p.getX(i)),y=p.getY(i);
        lens[0]=Math.min(lens[0],x);lens[1]=Math.max(lens[1],x);lens[2]=Math.min(lens[2],y);lens[3]=Math.max(lens[3],y);lens[4]=Math.min(lens[4],p.getZ(i));
      }
    });
    tailAt[0]=(lens[0]+lens[1])/2*sx;tailAt[1]=(lens[2]+lens[3])/2*sy;tailAt[2]=(lens[4]-.02)*sz;
    const near=variant(models.get(car).near);
    const simple=allowSimple?variant(models.get(car).far):null;
    return {body:near.body,wheels:near.wheels,calipers:[],full:near.root,simple,lamps:[lamp],syncWheels:near.syncWheels,fitShell:near.fitShell,poseDriver:near.poseDriver,
      tyreOffsets:resized?near.offsets:null,hood,pipes:spec.pipes,exits:style?.exits,number:team.number,name:team.name,color:team.base,family,lampSpots:ink.userData.lampSpots,wear:worn,
      dispose(){worn?.dispose();for(const material of glassMaterials)material.dispose();ink.dispose();helmet?.dispose();headGuide?.dispose();lampCover?.dispose();lamp.dispose();finish.dispose();if(!index)texture.dispose();}};
  };
}
