import {yardFor,landscape,equipment} from './practice-yard.mjs?v=songdo-garden-1';
import {roadsideShadows} from './roadside/course-shadows.mjs?v=world-tour-1';
import * as T from './vendor/three.module.js';
import {trackFrame} from './race-core.mjs?v=marina-cups-1';
import {flatCircuitTurns} from './track-turns.mjs?v=marina-cups-1';
import {sponsorBoards} from './course-scenery.mjs?v=marina-cups-1';
import {roadSheen} from './road-sheen.mjs?v=english-1';
import {kerbStrip} from './fine-motion.mjs?v=marina-cups-1';
import {PANORAMAS,addPanorama,blendGround,groundPictures} from './course-panorama.mjs?v=marina-cups-1';

// The roadside of each course: what stands beside the road all the way round.
const ROADSIDES={
 'songdo-1':()=>import('./songdo/park.mjs?v=songdo-1').then(m=>m.buildPark),
 'city-geometry-1':()=>import('./roadside/country.mjs?v=songdo-1').then(m=>m.buildCountry),
 'geometry-rhythm-1':()=>import('./roadside/alpine.mjs?v=songdo-1').then(m=>m.buildAlpine),
 'drift-park-1':()=>import('./roadside/festival.mjs?v=songdo-1').then(m=>m.buildFestival)
};
const asphaltURL=new URL('./assets/materials/asphalt-color.jpg',import.meta.url).href;
// The same surface as the other courses, at half the size: 40 KB instead of 2.1 MB.
const asphaltNormalURL=new URL('./assets/materials/asphalt-normal-512.jpg',import.meta.url).href;

export {flatCircuitTurns};

// across: stretch the texture once over the width instead of repeating it in metres.
function ribbon(scene,track,offset,width,y,material,across=false){
 const position=[],uv=[],index=[];
 for(let i=0;i<=track.frames.length;i++){
  const frame=track.frames[i%track.frames.length];
  for(const side of [-1,1]){
   const lateral=offset+side*width/2;
   position.push(frame.x+frame.rx*lateral,y,frame.z+frame.rz*lateral);
   uv.push(across?(side+1)/2:lateral/7,i/track.frames.length*track.length/7);
  }
  if(i<track.frames.length){
   const a=i*2;
   index.push(a,a+2,a+1,a+1,a+2,a+3);
  }
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(position,3));
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geometry.setIndex(index);
 geometry.computeVertexNormals();
 const mesh=new T.Mesh(geometry,material);
 scene.add(mesh);
 return mesh;
}

// Dark rubber laid down along the middle of the road, fading out toward both edges.
function rubberMaterial(){
 const canvas=document.createElement('canvas');
 canvas.width=64;canvas.height=4;
 const ink=canvas.getContext('2d'),fade=ink.createLinearGradient(0,0,64,0);
 fade.addColorStop(0,'rgba(0,0,0,0)');fade.addColorStop(.3,'rgba(0,0,0,.75)');fade.addColorStop(.5,'rgba(0,0,0,1)');
 fade.addColorStop(.7,'rgba(0,0,0,.75)');fade.addColorStop(1,'rgba(0,0,0,0)');
 ink.fillStyle=fade;ink.fillRect(0,0,64,4);
 return new T.MeshBasicMaterial({color:'#14161a',alphaMap:new T.CanvasTexture(canvas),transparent:true,opacity:.34,depthWrite:false,
  polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
}

export async function buildFlatCircuit(scene,track,{renderer}){
 scene.environmentIntensity=.68;
 renderer.toneMappingExposure=track.id==='drift-park-1'?.97:1.03;
 const hemisphere=new T.HemisphereLight('#e6f1ff','#7b8a55',1.7),sun=new T.DirectionalLight('#fff0d6',2.7);
 scene.add(hemisphere,sun);
 // The photographed surroundings decide the haze colour and the side the sunlight comes from.
 const city=track.id==='songdo-1';
 const yard=yardFor(track);
 const view=yard?landscape(scene,track):await addPanorama(scene,track,renderer,{sun,hemisphere,spec:city?{...PANORAMAS['city-geometry-1'],haze:'#c4d9e7',ground:[.42,.82,.45],ahead:.46}:PANORAMAS[track.id]??PANORAMAS['city-geometry-1']});
 scene.fog=new T.Fog(view.spec.haze,150,690);
 if(city)scene.fog.far=1350;
 sun.position.copy(view.sunDirection).multiplyScalar(160);

 const mat=(color,options={})=>new T.MeshStandardMaterial({color,roughness:.88,...options});
 const [asphalt,asphaltNormal]=await Promise.all([asphaltURL,asphaltNormalURL].map(url=>new T.TextureLoader().loadAsync(url)));
 asphalt.colorSpace=T.SRGBColorSpace;
 for(const map of [asphalt,asphaltNormal]){
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),4);
 }
 const {field:fieldMap}=await groundPictures(renderer);
 if(yard){fieldMap.wrapS=T.RepeatWrapping;fieldMap.repeat.set(114,114)}
 const ground=yard?mat('#fff',{map:fieldMap}):blendGround(mat('#ffffff',{roughness:1}),view,{texture:fieldMap}),shoulder=mat('#969183'),road=roadSheen(mat('#d5d5d1',{map:asphalt,normalMap:asphaltNormal,normalScale:new T.Vector2(.18,.18)}),{sunDirection:view.sunDirection,sunColor:view.spec.sunlight,skyColor:view.spec.skylight,whiten:view.spec.sun.height<20?.12:.55});
 const white=mat('#f2eee1'),steel=mat('#46545b'),rail=mat('#c9cfd1',{roughness:.5,metalness:.25});
 const unit=new T.BoxGeometry();
 const batches=new Map();
 // roll tips a box sideways (about the direction of the course), for roofs.
 function box(material,x,y,z,w,h,d,yaw=0,color=null,roll=0){
  if(!batches.has(material))batches.set(material,[]);
  batches.get(material).push({x,y,z,w,h,d,yaw,color,roll});
 }
 function trackside(s,lateral,y,w,h,d,material,color,roll=0){
  const f=trackFrame(track,s);
  box(material,f.x+f.rx*lateral,y,f.z+f.rz*lateral,w,h,d,Math.atan2(f.tx,f.tz),color,roll);
 }

 const {xmin,xmax,zmin,zmax}=track.bounds;
 // Wide enough that its edge is always beyond the haze.
 const span=Math.max(xmax-xmin,zmax-zmin)+1500;
 ground.color.setRGB(...view.spec.ground);
 const field=new T.Mesh(new T.PlaneGeometry(span,span),ground);
 field.receiveShadow=true;field.rotation.x=-Math.PI/2;
 field.position.set((xmin+xmax)/2,0,(zmin+zmax)/2);
 scene.add(field);
 ribbon(scene,track,0,17.6,.024,shoulder);
 ribbon(scene,track,0,16.4,.045,road).receiveShadow=true;
 ribbon(scene,track,0,6.4,.047,rubberMaterial(),true).renderOrder=1;
 for(const side of [-1,1])ribbon(scene,track,side*7.95,.13,.052,white);

 // A knee-high steel guard keeps the view open. Its face sits on the inner face of the collision boxes.
 const count=Math.floor(track.length/5);
 const spacing=track.length/count;
 // Each rail runs from joint to joint, so it stays unbroken around the outside of a bend.
 function guardRail(s,lateral,y,w,h,step=spacing,material=rail){
  const a=trackFrame(track,s-step/2),b=trackFrame(track,s+step/2);
  const ax=a.x+a.rx*lateral,az=a.z+a.rz*lateral,bx=b.x+b.rx*lateral,bz=b.z+b.rz*lateral;
  box(material,(ax+bx)/2,y,(az+bz)/2,w,h,Math.hypot(bx-ax,bz-az)+.04,Math.atan2(bx-ax,bz-az));
 }
 for(let i=0;i<count;i++){
  const s=i*spacing;
  for(const side of [-1,1]){
   guardRail(s,side*8.68,.46,.05,.32);
   for(const y of [.37,.56])guardRail(s,side*8.63,y,.12,.1);
   trackside(s,side*8.78,.3,.12,.6,.12,steel);
   trackside(s,side*7.63,.064,.47,.038,spacing-.13,white,i%2===0?(yard?.ink??'#d7443b'):'#ffffff');
  }
 }
 for(let row=0;row<3;row++)for(let col=0;col<16;col++){
  trackside((row-1)*.73,col-7.5,.058,.99,.018,.72,white,(row+col)%2?'#24282d':'#ffffff');
 }
 for(let i=0;i<10;i++){
  const at=-8-i*7,lane=i%2?2.35:-2.35;
  trackside(at,lane,.062,2.55,.012,.14,white);
  for(const side of [-1,1])trackside(at-.6,lane+side*1.23,.062,.1,.012,1.25,white);
 }
 for(let row=0;row<4;row++)for(const side of [-1,1]){
  trackside(5+row*7,side*2.3,.057,1.8,.011,.10,white);
 }

 if(city){
  for(let s=3;s<track.length-2;s+=10)for(const side of [-1,1])trackside(s,side*3.05,.056,.12,.009,3,white,'#e4ebee');
 }
 const turns=flatCircuitTurns(track);
 const practice=yard?equipment(scene,track,turns,trackside,white):null;
 const o=new T.Object3D();
 for(const [material,items] of batches){
  const mesh=new T.InstancedMesh(unit,material,items.length);
  items.forEach(({x,y,z,w,h,d,yaw,color,roll},i)=>{
   o.position.set(x,y,z);
   o.scale.set(w,h,d);
   o.rotation.set(0,yaw,roll,'YZX');
   o.updateMatrix();
   mesh.setMatrixAt(i,o.matrix);
   if(color)mesh.setColorAt(i,new T.Color(color));
  });
  if(yard&&material===white)mesh.castShadow=true;
  scene.add(mesh);
 }
 // Three boards along the start straight are the only advertising on the lap.
 const sponsors=yard?0:sponsorBoards(scene,track,{renderer,bottom:.45,skip:s=>s<64||s>120});
 const build=yard?null:await (ROADSIDES[track.id]??ROADSIDES['city-geometry-1'])();
 const roadside=practice??await build({scene,track,renderer,turns,view});
 return {groundHeight:()=>0,kerbAt:(s,lateral)=>kerbStrip(lateral,7.395,7.865,.038),tick:dt=>roadside.tick?.(dt),update:roadsideShadows({scene,renderer,roadside,sun,track}),roadside,stats:()=>({kind:'flat-circuit',sponsors,...roadside.stats,...view.stats})};
}
