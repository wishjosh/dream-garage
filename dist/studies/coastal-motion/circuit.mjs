import {roadsideShadows} from '../../roadside/course-shadows.mjs?v=world-tour-1';
import * as T from '../../vendor/three.module.js';
import {trackFrame,angleDelta} from '../../race-core.mjs?v=marina-cups-1';
import {kerbStrip} from '../../fine-motion.mjs?v=marina-cups-1';
import {flatCircuitTurns} from '../../track-turns.mjs?v=marina-cups-1';
import {buildCoast,coastLand} from '../../roadside/coast.mjs?v=world-tour-1';
import {addCoastalSky,sunDirection} from './sky.mjs';
import {roadSheen} from '../../road-sheen.mjs?v=english-1';

const materialRoot=new URL('../../studies/circuit-elevation/assets/',import.meta.url);
const assets=new URL('../../assets/',import.meta.url);
const here=new URL('./',import.meta.url);
const textureLoader=new T.TextureLoader();
const white=new T.Color(1,1,1);
function url(base,file){return new URL(file,base).href;}
async function texture(base,file,{color=true,repeat=false}={}){
  const tex=await textureLoader.loadAsync(url(base,file));
  if(color)tex.colorSpace=T.SRGBColorSpace;
  if(repeat)tex.wrapS=tex.wrapT=T.RepeatWrapping;
  return tex;
}
const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.82,...extra});
function surface(scene,track,offsets,surfaceHeight,material,tile,shade=()=>1){
  const pos=[],uv=[],colors=[],idx=[];const n=track.frames.length;
  for(let i=0;i<=n;i++){
    const f=track.frames[i%n],s=i*track.length/n;
    for(let j=0;j<offsets.length;j++){
      const offset=offsets[j],x=f.x+f.rx*offset,z=f.z+f.rz*offset;
      pos.push(x,surfaceHeight(s,offset,x,z),z);uv.push(offset/tile,s/tile);
      const light=shade(s,offset);colors.push(light,light,light);
      if(i<n&&j<offsets.length-1){
        const a=i*offsets.length+j,b=a+offsets.length;
        idx.push(a,b,a+1,a+1,b,b+1);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(idx);geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,material);mesh.receiveShadow=true;scene.add(mesh);
}
function batchBuilder(scene){
  const batches=new Map(),cube=new T.BoxGeometry(1,1,1),obj=new T.Object3D(),tint=new T.Color();
  function add(material,geometry,x,y,z,w,h,d,yaw=0,color=null,lean=0){
    if(!batches.has(material))batches.set(material,new Map());
    const byGeometry=batches.get(material);
    if(!byGeometry.has(geometry))byGeometry.set(geometry,[]);
    obj.position.set(x,y,z);obj.rotation.set(0,yaw,lean,'YXZ');obj.scale.set(w,h,d);obj.updateMatrix();
    byGeometry.get(geometry).push([obj.matrix.clone(),color]);
  }
  function box(material,x,y,z,w,h,d,yaw=0,color=null){add(material,cube,x,y,z,w,h,d,yaw,color);}
  function flush(){
    for(const [material,groups] of batches)for(const [geometry,poses] of groups){
      const mesh=new T.InstancedMesh(geometry,material,poses.length);
      const colored=poses.some(([,color])=>color!==null);
      poses.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);if(colored)mesh.setColorAt(i,color?tint.set(color):white);});
      mesh.computeBoundingSphere();scene.add(mesh);
    }
  }
  return {add,box,flush};
}
// Metres along Brake Loop, shared by fixed scenery and the in-car approach cue.
const firstTurn={turnIn:85,apex:125,kerbEnd:177,exit:192};
export function firstTurnCue(track,racer){
  if(racer.s<firstTurn.turnIn-50 || racer.s>firstTurn.kerbEnd || racer.forwardSpeed<=1 || racer.finished)return '';
  const f=trackFrame(track,racer.s);
  if(Math.sin(racer.heading)*f.tx+Math.cos(racer.heading)*f.tz<=0)return '';
  return racer.s<firstTurn.turnIn-7?'brake':'kerb';
}
function curve(track,s){
  const a=trackFrame(track,s-5),b=trackFrame(track,s+5);
  return angleDelta(Math.atan2(b.tx,b.tz),Math.atan2(a.tx,a.tz))/10;
}
export async function buildCircuit(scene,track,renderer){
  const horizonFile=renderer.capabilities.maxTextureSize>=8192?'coast-horizon-8k.webp':'coast-horizon-4k.webp';
  const [coast,asphalt,normal,rough,grassMap,concreteMap,horizon]=await Promise.all([
    texture(here,'coast.webp'),texture(assets,'materials/asphalt-color.jpg',{repeat:true}),
    texture(assets,'materials/asphalt-normal-512.jpg',{color:false,repeat:true}),texture(assets,'materials/asphalt-roughness-512.jpg',{color:false,repeat:true}),
    texture(materialRoot,'grass_ground/Diffuse.jpg',{repeat:true}),texture(materialRoot,'concrete_wall_001/Diffuse.jpg',{repeat:true}),
    texture(here,horizonFile),
  ]);
  for(const tx of [asphalt,normal,rough,grassMap,concreteMap])tx.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  scene.background=new T.Color('#6f6a70');scene.fog=new T.Fog('#7d6a62',165,640);scene.environmentIntensity=.78;renderer.toneMappingExposure=1.01;
  addCoastalSky(scene,coast,horizon);
  scene.add(new T.HemisphereLight('#c3bfe6','#9a7e66',1.58));
  const sun=new T.DirectionalLight('#ffb871',3.2);sun.position.copy(sunDirection).multiplyScalar(70);scene.add(sun);
  const pavement=roadSheen(mat('#afa99f',{map:asphalt,normalMap:normal,normalScale:new T.Vector2(.21,.21),roughnessMap:rough,vertexColors:true}),{sunDirection,sunColor:'#ffbe6a',skyColor:'#c3bfe6',whiten:0,metres:5.5,edge:.74,lane:.58,glow:.3,grit:7.5});
  const gravel=mat('#c6b89a',{map:concreteMap,vertexColors:true}),concrete=mat('#c6beb1',{map:concreteMap});
  const enamel=mat('#fcf6dd'),steel=mat('#a0a5a2',{metalness:.61,roughness:.42}),dark=mat('#343e3e',{metalness:.48,roughness:.5});
  const oxide=mat('#ac5032',{metalness:.33,roughness:.45});
  const zero=()=>.044;
  surface(scene,track,[-8.18,-7.65,-6,-4,-2,0,2,4,6,7.65,8.18],zero,pavement,5.5,(s,l)=>{
    const path=Math.sin(2*Math.PI*s/track.length*3)*2.4;
    return .97-.15*Math.exp(-Math.pow((l-path)/2.5,2))+.026*Math.sin(s*.055+l);
  });
  for(const side of [-1,1]){
    const offsets=[8.13,9.55,11.3].map(n=>n*side).sort((a,b)=>a-b);
    surface(scene,track,offsets,()=>.016,gravel,3.5);
  }
  coastLand(scene,track,grassMap);
  const batch=batchBuilder(scene);
  const at=(s,off,h,w,height,d,material,color=null)=>{
    const f=trackFrame(track,s);batch.box(material,f.x+f.rx*off,h,f.z+f.rz*off,w,height,d,Math.atan2(f.tx,f.tz),color);
  };
  const {turnIn,apex,kerbEnd,exit}=firstTurn;
  const inside=Math.sign(curve(track,apex)),outside=-inside;
  const steps=Math.ceil(track.length/3.65),step=track.length/steps;
  for(let i=0;i<steps;i++){
    const s=(i+.5)*step,k=curve(track,s);
    for(const sign of [-1,1]){
      at(s,sign*7.70,.051,.105,.011,step+.018,enamel);
      if(k*sign>.0058 && !(sign===inside && s>=turnIn && s<kerbEnd))at(s,sign*7.98,.075,.40,.057,step-.025,enamel,i%2?'#b04a37':'#f1e7ce');
      const pit=s<74&&sign===1;
      if(pit){at(s,sign*8.85,.53,.43,1.04,step+.025,concrete);at(s,sign*8.85,1.066,.47,.050,step+.04,oxide);}
      else{
        at(s,sign*8.83,.56,.16,.28,step+.035,steel);
        at(s,sign*8.82,.711,.21,.052,step+.035,steel);
        at(s,sign*8.735,.568,.035,.042,step+.03,dark);
        at(s,sign*8.98,.45,.105,.90,.13,dark);
      }
    }
  }
  for(let col=0;col<20;col++)for(let row=0;row<3;row++){
    at((row-1)*.72,col*.78-7.41,.058,.778,.012,.71,(col+row)%2?dark:enamel);
  }
  for(let i=0;i<10;i++){
    const s=-8-7*i,lane=i%2?2.35:-2.35;
    at(s,lane,.06,2.54,.011,.14,enamel);
    for(const side of [-1,1])at(s-.6,lane+side*1.22,.06,.1,.011,1.24,enamel);
  }
  for(const s of [6.8,13.6,20.4])for(const sign of [-1,1]){
    at(s,2.32*sign,.054,1.89,.011,.105,enamel);
    at(s+.35,3.22*sign,.054,.085,.011,.72,enamel);
  }
  // Distances refer to the measured point of maximum curvature in each corner cluster.
  const corners=[];
  let block=null;
  for(let s=0;s<=track.length;s+=3){
    const k=Math.abs(curve(track,s));
    if(k>.010){if(!block)block={start:s,end:s};else block.end=s;}
    else if(block){if(block.end-block.start>9)corners.push((block.start+block.end)/2);block=null;}
  }
  const raceInk=mat('#ffffff',{roughness:.82});
  // Keep the road and far rail quiet on approach. The outside boards pass out of
  // view before the wider ivory kerb leads the eye around the inside of the turn.
  for(let s=0;s<exit+12;s+=8){
    for(const side of [-1,1]){
      const off=side*9.22;
      at(s,off,.83,.13,1.66,.16,raceInk,'#b4bec0');
      at(s,off,1.39,.145,.30,.18,raceInk,'#3d4b52');
    }
  }
  const segments=30,pitch=(kerbEnd-turnIn)/segments;
  for(let i=0;i<segments;i++){
    const s=turnIn+(i+.5)*pitch;
    const emphasis=Math.max(0,Math.min(1,(s-turnIn)/22,(kerbEnd-s)/28));
    const width=.50+.78*emphasis;
    // Grow inwards from the same edge, clear of the guardrail.
    at(s,inside*(8.16-width/2),.084,width,.052,pitch-.035,raceInk,
      i%2===0?'#f4eada':'#9d4e3c');
  }
  batch.flush();
  const roadside=await buildCoast({scene,track,renderer,turns:flatCircuitTurns(track),sun:sunDirection});
  // The same strips as above: the wide one inside the first turn, then one inside every bend.
  const kerbAt=(s,lateral)=>{
    const side=Math.sign(lateral);
    if(side===inside&&s>=turnIn&&s<kerbEnd)return kerbStrip(lateral,7.66-.78*Math.max(0,Math.min(1,(s-turnIn)/22,(kerbEnd-s)/28)),8.16,.055);
    return curve(track,s)*side>.0058?kerbStrip(lateral,7.78,8.18,.055):0;
  };
  return {panorama:coast,groundHeight:()=>0,kerbAt,update:roadsideShadows({scene,renderer,roadside,sun,track}),roadside,tick:dt=>roadside.tick(dt),stats:()=>({...roadside.stats,kind:'coastal-brake-loop',corners:corners.length,length:track.length,horizonWidth:horizon.image.width})};
}
