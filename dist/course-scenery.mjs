import * as T from './vendor/three.module.js';
import {nearestTrack,trackFrame} from './race-core.mjs';

// Scenery shared by the open-air circuits: grass, trees and sponsor boards, all generated here.
// The photographed surroundings behind them come from course-panorama.mjs.

export function seeded(seed){
 let t=seed>>>0;
 return ()=>{
  t=t+0x6D2B79F5|0;
  let r=Math.imul(t^t>>>15,1|t);
  r=r+Math.imul(r^r>>>7,61|r)^r;
  return ((r^r>>>14)>>>0)/4294967296;
 };
}
export function seedOf(text){
 let h=2166136261;
 for(const c of String(text))h=Math.imul(h^c.charCodeAt(0),16777619);
 return h>>>0;
}

// Mown grass: fine speckle plus two wide bands, one tile per 32 m.
export function grassTexture(renderer){
 const size=512,canvas=document.createElement('canvas');
 canvas.width=canvas.height=size;
 const ink=canvas.getContext('2d'),random=seeded(11);
 for(let band=0;band<2;band++){
  ink.fillStyle=band?'#62883f':'#6c9346';
  ink.fillRect(0,band*size/2,size,size/2);
 }
 for(let i=0;i<9000;i++){
  const shade=random();
  ink.fillStyle=shade<.5?'rgba(40,70,24,.20)':shade<.9?'rgba(150,186,92,.20)':'rgba(196,186,120,.16)';
  ink.fillRect(random()*size,random()*size,1+random()*2,2+random()*5);
 }
 const map=new T.CanvasTexture(canvas);
 map.colorSpace=T.SRGBColorSpace;
 map.wrapS=map.wrapT=T.RepeatWrapping;
 map.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),4);
 return map;
}

function merged(parts){
 const position=[],normal=[],color=[];
 for(const {geometry,colour,matrix} of parts){
  const flat=geometry.index?geometry.toNonIndexed():geometry;
  if(matrix)flat.applyMatrix4(matrix);
  flat.computeVertexNormals();
  const c=new T.Color(colour);
  for(let i=0;i<flat.attributes.position.count;i++){
   position.push(flat.attributes.position.getX(i),flat.attributes.position.getY(i),flat.attributes.position.getZ(i));
   normal.push(flat.attributes.normal.getX(i),flat.attributes.normal.getY(i),flat.attributes.normal.getZ(i));
   color.push(c.r,c.g,c.b);
  }
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(position,3));
 geometry.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(color,3));
 return geometry;
}
const lift=y=>new T.Matrix4().makeTranslation(0,y,0);
function treeShapes(){
 const trunk='#6b5238';
 return [
  merged([
   {geometry:new T.CylinderGeometry(.16,.22,1.6,6),colour:trunk,matrix:lift(.8)},
   {geometry:new T.ConeGeometry(1.9,2.8,7),colour:'#3f7a45',matrix:lift(2.6)},
   {geometry:new T.ConeGeometry(1.45,2.4,7),colour:'#4a8a4d',matrix:lift(4.1)},
   {geometry:new T.ConeGeometry(.95,2.0,7),colour:'#57975a',matrix:lift(5.5)},
  ]),
  merged([
   {geometry:new T.CylinderGeometry(.2,.28,2.4,6),colour:trunk,matrix:lift(1.2)},
   {geometry:new T.IcosahedronGeometry(2.1,1),colour:'#5f9a48',matrix:lift(3.9)},
   {geometry:new T.IcosahedronGeometry(1.4,1),colour:'#74ad55',matrix:new T.Matrix4().makeTranslation(.9,5.1,.3)},
  ]),
 ];
}

// Clumps of trees beyond the walls. clear: metres kept free on each side of the centre line.
export function plantTrees(scene,track,{clear=27,reach=150,clumps=34,seed=seedOf(track.id)}={}){
 const random=seeded(seed),{xmin,xmax,zmin,zmax}=track.bounds;
 const spots=[[],[]];
 for(let clump=0;clump<clumps;clump++){
  const cx=xmin-reach+random()*(xmax-xmin+reach*2),cz=zmin-reach+random()*(zmax-zmin+reach*2);
  const kind=random()<.55?0:1,count=5+Math.floor(random()*9);
  for(let i=0;i<count;i++){
   const angle=random()*Math.PI*2,radius=Math.sqrt(random())*18;
   const x=cx+Math.cos(angle)*radius,z=cz+Math.sin(angle)*radius;
   if(nearestTrack(track,x,z).distance<clear)continue;
   spots[kind].push({x,z,scale:.8+random()*.9,yaw:random()*Math.PI*2,tint:.82+random()*.3});
  }
 }
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.95,flatShading:true});
 const o=new T.Object3D(),tint=new T.Color();
 let trees=0;
 treeShapes().forEach((geometry,kind)=>{
  if(!spots[kind].length)return;
  const mesh=new T.InstancedMesh(geometry,material,spots[kind].length);
  spots[kind].forEach(({x,z,scale,yaw,tint:t},i)=>{
   o.position.set(x,0,z);o.rotation.set(0,yaw,0);o.scale.setScalar(scale);o.updateMatrix();
   mesh.setMatrixAt(i,o.matrix);
   mesh.setColorAt(i,tint.setScalar(t));
  });
  mesh.name='trees';
  mesh.computeBoundingSphere();
  scene.add(mesh);
  trees+=spots[kind].length;
 });
 return trees;
}

// Invented sponsors only: no real company, product or person.
const SPONSORS=[
 ['DREAM GARAGE','#13212b','#8ff2d3'],['MINT GRIP','#8ff2d3','#10302a'],['SUNSET FUEL','#ff8b3d','#2b1206'],
 ['별빛 정비소','#27348b','#ffe27a'],['PISTON CAFE','#f4efe2','#b3261e'],['꿈의 차고','#b3261e','#fff4d6'],
 ['TURBO SNACK','#ffd633','#1d2026'],['GO! GO! GO!','#1d2026','#ffffff'],
];
function sponsorAtlas(renderer){
 const canvas=document.createElement('canvas');
 canvas.width=1024;canvas.height=1024;
 const ink=canvas.getContext('2d');
 ink.textAlign='center';ink.textBaseline='middle';
 SPONSORS.forEach(([name,back,front],i)=>{
  const y=i*128;
  ink.fillStyle=back;ink.fillRect(0,y,1024,128);
  ink.fillStyle=front;ink.fillRect(0,y,1024,7);ink.fillRect(0,y+121,1024,7);
  ink.font='900 '+(/[가-힣]/.test(name)?76:80)+'px "Arial Black", Arial, "Malgun Gothic", sans-serif';
  ink.fillText(name,512,y+68,960);
 });
 const map=new T.CanvasTexture(canvas);
 map.colorSpace=T.SRGBColorSpace;
 map.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),4);
 return map;
}

// One mesh of boards standing just behind the wall on straight parts of the lap.
// skip(s) keeps places such as the pit lane and the grandstand clear.
export function sponsorBoards(scene,track,{renderer,lateral=9.42,bottom=1.3,height=1.15,length=6.2,gap=.9,skip=()=>false}={}){
 const position=[],uv=[],index=[];
 const pitch=length+gap,count=Math.floor(track.length/pitch);
 let boards=0;
 for(let i=0;i<count;i++){
  const s=i*track.length/count;
  if(skip(s))continue;
  const before=trackFrame(track,s-length),after=trackFrame(track,s+length);
  if(Math.abs(before.tx*after.tz-before.tz*after.tx)>.035)continue;
  const a=trackFrame(track,s-length/2),b=trackFrame(track,s+length/2);
  const sponsor=Math.floor(i/3)%SPONSORS.length,v0=1-(sponsor+1)/SPONSORS.length,v1=1-sponsor/SPONSORS.length;
  for(const side of [-1,1]){
   // Read left to right from the track: positive lateral is the driver's left, where text runs with the lap.
   const [from,to]=side>0?[a,b]:[b,a];
   const base=position.length/3;
   for(const [frame,u] of [[from,0],[to,1]])for(const [y,v] of [[bottom,v0],[bottom+height,v1]]){
    position.push(frame.x+frame.rx*side*lateral,y,frame.z+frame.rz*side*lateral);
    uv.push(u,v);
   }
   index.push(base,base+2,base+1,base+1,base+2,base+3);
   boards++;
  }
 }
 if(!boards)return 0;
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(position,3));
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geometry.setIndex(index);
 geometry.computeVertexNormals();
 const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({map:sponsorAtlas(renderer),roughness:.7,side:T.DoubleSide}));
 mesh.name='sponsor-boards';
 scene.add(mesh);
 return boards;
}
