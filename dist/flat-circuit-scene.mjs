import * as T from './vendor/three.module.js';
import {angleDelta,nearestTrack,trackFrame} from './race-core.mjs';
import {plantTrees,seeded,seedOf,sponsorBoards} from './course-scenery.mjs?v=course-tour-1';
import {kerbStrip} from './fine-motion.mjs?v=car-weight-1';
import {PANORAMAS,addPanorama,blendGround,groundPictures} from './course-panorama.mjs?v=rain-night-1';
import {deepenLight} from './deep-look.mjs';
import {faceOf,addFace,pitBay} from './course-faces.mjs?v=course-tour-1';

const asphaltURL=new URL('./assets/materials/asphalt-color.jpg',import.meta.url).href;

export function flatCircuitTurns(track){
 const turns=[];
 let corner=null;
 for(let s=0;s<=track.length;s+=4){
  const a=trackFrame(track,s-6),b=trackFrame(track,s+6);
  const angle=angleDelta(Math.atan2(b.tx,b.tz),Math.atan2(a.tx,a.tz));
  const direction=Math.abs(angle)>.10?Math.sign(angle):0;
  if(corner&&corner.direction!==direction){
   if(s-corner.start>=16)turns.push(corner);
   corner=null;
  }
  if(direction)corner??={start:s,direction};
 }
 if(corner&&track.length-corner.start>=16)turns.push(corner);
 return turns;
}

function boardMaterial(label){
 const canvas=document.createElement('canvas');
 canvas.width=256;
 canvas.height=112;
 const ink=canvas.getContext('2d');
 ink.fillStyle='#13212b';
 ink.fillRect(0,0,256,112);
 ink.strokeStyle='#f9d777';
 ink.lineWidth=8;
 ink.strokeRect(4,4,248,104);
 ink.fillStyle='#fff8e3';
 ink.textAlign='center';
 ink.textBaseline='middle';
 ink.font='bold 74px Arial, sans-serif';
 ink.fillText(label,128,58);
 const map=new T.CanvasTexture(canvas);
 map.colorSpace=T.SRGBColorSpace;
 return new T.MeshBasicMaterial({map,toneMapped:false});
}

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
 scene.environmentIntensity=.6;
 const hemisphere=new T.HemisphereLight('#e6f1ff','#7b8a55',1.7),sun=new T.DirectionalLight('#fff0d6',2.7);
 scene.add(hemisphere,sun);
 // The photographed surroundings decide the haze colour and the side the sunlight comes from.
 const view=await addPanorama(scene,track,renderer,{sun,hemisphere,spec:PANORAMAS[track.id]??PANORAMAS['city-geometry-1']});
 scene.fog=new T.Fog(view.spec.haze,150,690);
 sun.position.copy(view.sunDirection).multiplyScalar(160);

 const mat=(color,options={})=>new T.MeshStandardMaterial({color,roughness:.88,...options});
 const asphalt=await new T.TextureLoader().loadAsync(asphaltURL);
 asphalt.colorSpace=T.SRGBColorSpace;
 asphalt.wrapS=asphalt.wrapT=T.RepeatWrapping;
 asphalt.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),4);
 const {field:fieldMap,trees:treeMap}=await groundPictures(renderer);
 const ground=blendGround(mat('#ffffff',{roughness:1}),view,{texture:fieldMap}),shoulder=mat('#969183'),road=mat('#b7b9bb',{map:asphalt});
 const white=mat('#f2eee1'),concrete=mat('#bdbcb3'),steel=mat('#46545b'),glass=mat('#536e75'),rail=mat('#c9cfd1',{roughness:.5,metalness:.25});
 const face=faceOf(track.id),faceRandom=seeded(seedOf(track.id)+3);
 const mats={white,steel,glass,concrete,plaster:mat('#ece5d6'),wood:mat('#7a5638'),darkWood:mat('#4b3526'),brick:mat('#9c4a36'),ribbed:mat('#ffffff',{roughness:.6,metalness:.2})};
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
 deepenLight(track.id,{sun,hemisphere,scene,ground});
 const field=new T.Mesh(new T.PlaneGeometry(span,span),ground);
 field.rotation.x=-Math.PI/2;
 field.position.set((xmin+xmax)/2,0,(zmin+zmax)/2);
 scene.add(field);
 ribbon(scene,track,0,17.6,.024,shoulder);
 ribbon(scene,track,0,16.4,.045,road);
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
   trackside(s,side*7.63,.064,.47,.038,spacing-.13,white,i%2===0?'#d7443b':'#ffffff');
  }
 }
 for(let row=0;row<2;row++)for(let col=0;col<16;col++){
  trackside(row*.56,col-7.5,.058,.99,.018,.56,white,(row+col)%2?'#24282d':'#ffffff');
 }
 for(let row=0;row<4;row++)for(const side of [-1,1]){
  trackside(5+row*7,side*2.3,.057,1.8,.011,.10,white);
 }

 const turns=flatCircuitTurns(track);
 const crowd=seeded(seedOf(track.id)+5);
 const shirts=['#e8483f','#f3c537','#3d8fe0','#f4f1e8','#46b98a','#e77fb1','#30343c','#f08a3c'];
 const boards={'50':[],'‹‹':[],'››':[]};
 for(const {start,direction} of turns){
  const outside=-direction*10.6;
  for(const [s,label] of [[start-50,'50'],[start,direction>0?'‹‹':'››']]){
   trackside(s,outside,1.35,.12,2.7,.13,steel);
   const f=trackFrame(track,s);
   boards[label].push({x:f.x+f.rx*outside,z:f.z+f.rz*outside,yaw:Math.atan2(-f.tx,-f.tz)});
  }
 }

 // Low pit garages and a stepped stand face the starting straight.
 for(let i=0;i<5;i++){
  const s=16+i*8;
  const f=trackFrame(track,s);
  for(const side of [-1,1]){
   const x=f.x+f.rx*side*18,z=f.z+f.rz*side*18;
   if(nearestTrack(track,x,z).distance<14)continue;
   trackside(s,side*17,.025,15,.05,7.96,shoulder);
   if(side===1)pitBay(face,s,trackside,mats,faceRandom);
   else if(face.stand==='containers'){
    // Containers in a row with people sitting on the roof.
    trackside(s,side*17.2,1.3,2.44,2.6,7.6,mats.ribbed,['#2f6f8f','#b8432f','#d99a2b','#3f7f4f'][i%4]);
    trackside(s,side*17.2,2.66,2.6,.12,7.7,steel);
    for(let seat=0;seat<10;seat++){
     if(crowd()<.35)continue;
     trackside(s-3.2+seat*.68+crowd()*.2,side*(16.6+crowd()*1.2),2.98,.40,.64,.34,white,shirts[Math.floor(crowd()*shirts.length)]);
    }
   }else{
    const terrace=face.stand==='terrace',tread=terrace?mats.wood:concrete,edge=terrace?mats.darkWood:steel,rows=terrace?3:5,empty=terrace?.55:.22;
    for(let step=0;step<rows;step++){
     const rise=.48+step*.49;
     trackside(s,side*(15.1+step*1.02),rise/2,1.1,rise,7.98,tread);
     trackside(s,side*(15.1+step*1.02),rise+.10,.66,.20,7.48,edge);
     // Spectators: small seated figures in mixed colours, a few seats left empty.
     for(let seat=0;seat<12;seat++){
      if(crowd()<empty)continue;
      const along=s-3.5+seat*.62+crowd()*.2;
      trackside(along,side*(15.1+step*1.02),rise+.52,.40,.64,.34,white,shirts[Math.floor(crowd()*shirts.length)]);
     }
    }
    if(terrace){
     // A wooden roof over the terrace.
     trackside(s,side*17.4,3.4,4.6,.24,8.1,mats.darkWood,null,side*.18);
     for(const along of [-3.6,3.6])trackside(s+along,side*19.3,1.75,.2,3.4,.2,mats.wood);
    }else{
     trackside(s,side*19.8,2.4,.2,4.8,.2,steel);
     trackside(s,side*17.6,4.83,6.4,.18,7.98,steel);
    }
   }
  }
 }
 trackside(1,-9.6,3.1,.35,6.2,.4,steel);
 trackside(1,9.6,3.1,.35,6.2,.4,steel);
 trackside(1,0,6.05,19.6,.55,.54,steel);
 for(let x=-1.6;x<=1.61;x+=.8)trackside(.65,x,5.63,.35,.28,.26,steel);

 const o=new T.Object3D();
 const boardFace=new T.PlaneGeometry(2.8,1.23);
 for(const [label,positions] of Object.entries(boards)){
  if(!positions.length)continue;
  const signs=new T.InstancedMesh(boardFace,boardMaterial(label),positions.length);
  positions.forEach(({x,z,yaw},i)=>{
   o.position.set(x,2.65,z);
   o.rotation.set(0,yaw,0);
   o.updateMatrix();
   signs.setMatrixAt(i,o.matrix);
  });
  signs.computeBoundingSphere();
  scene.add(signs);
 }
 // The place's own buildings and props join the same batches as the rest of the course.
 const faceScene=addFace(scene,track,face,{box,trackside,guardRail,mats,turns});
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
  scene.add(mesh);
 }
 // The pit buildings and the stand line the first 60 m; boards and trees stay clear of them.
 const sponsors=sponsorBoards(scene,track,{renderer,bottom:.45,skip:s=>s<64||s>track.length-10,brands:face.brands,every:face.every});
 const trees=plantTrees(scene,track,{picture:treeMap,leaves:view.spec.leaves});
 return {groundHeight:()=>0,kerbAt:(s,lateral)=>kerbStrip(lateral,7.395,7.865,.038),tick:dt=>faceScene.tick(dt),update(){},stats:()=>({kind:'flat-circuit',turnBoards:turns.length*2,sponsors,trees,...faceScene.stats,...view.stats})};
}
