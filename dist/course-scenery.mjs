import {deepSky} from './deep-look.mjs?v=deep-color-1';
import * as T from './vendor/three.module.js';
import {nearestTrack,trackFrame} from './race-core.mjs';

// Scenery shared by the open-air circuits: trees and sponsor boards.
// The ground and the photographed surroundings come from course-panorama.mjs.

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

// Trees cut out of the Club Circuit photograph, side by side in one picture.
// Every cell is square, with the foot of the trunk at the bottom edge.
export const TREE_CELLS=3;
const foliage=({picture,leaves})=>new T.ShaderMaterial({
 side:T.DoubleSide,alphaToCoverage:true,
 uniforms:{picture:{value:picture},leaves:{value:new T.Vector3(...leaves)}},
 vertexShader:`
  attribute vec2 look;
  varying vec2 at;varying float shade;
  void main(){
   // look.x picks the tree, its sign mirrors it.
   at=vec2((abs(look.x)-1.+(look.x<0.?1.-uv.x:uv.x))/${TREE_CELLS}.,uv.y);
   shade=look.y;
   // The picture always turns to face the viewer but stays upright.
   vec3 right=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));
   vec3 point=instanceMatrix[3].xyz+right*position.x*length(instanceMatrix[0].xyz)+vec3(0.,position.y*length(instanceMatrix[1].xyz),0.);
   gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
  }`,
 fragmentShader:`
  uniform sampler2D picture;uniform vec3 leaves;
  varying vec2 at;varying float shade;
  ${deepSky}
  void main(){
   vec4 leaf=texture2D(picture,at);
   float cover=clamp((leaf.a-.4)/max(fwidth(leaf.a),.0001)+.5,0.,1.);
   if(cover<.05)discard;
   gl_FragColor=vec4(deepSky(leaf.rgb*leaves*shade,0.),cover);
   #include <colorspace_fragment>
  }`
});

// Clumps of trees beyond the walls. clear: metres kept free on each side of the centre line.
export function plantTrees(scene,track,{picture=null,leaves=[1,1,1],clear=27,reach=150,clumps=44,seed=seedOf(track.id)}={}){
 const random=seeded(seed),{xmin,xmax,zmin,zmax}=track.bounds;
 const spots=[];
 for(let clump=0;clump<clumps;clump++){
  const cx=xmin-reach+random()*(xmax-xmin+reach*2),cz=zmin-reach+random()*(zmax-zmin+reach*2);
  const count=3+Math.floor(random()*7);
  for(let i=0;i<count;i++){
   const angle=random()*Math.PI*2,radius=Math.sqrt(random())*27;
   const x=cx+Math.cos(angle)*radius,z=cz+Math.sin(angle)*radius;
   const cell=1+Math.floor(random()*TREE_CELLS),height=6.5+random()*5,shade=.84+random()*.3,mirrored=random()<.5;
   if(nearestTrack(track,x,z).distance<clear||spots.some(s=>Math.hypot(s.x-x,s.z-z)<4.5))continue;
   spots.push({x,z,height,shade,cell:mirrored?-cell:cell});
  }
 }
 if(!spots.length)return 0;
 const geometry=new T.PlaneGeometry(1,1);
 geometry.translate(0,.5,0);
 geometry.setAttribute('look',new T.InstancedBufferAttribute(new Float32Array(spots.flatMap(({cell,shade})=>[cell,shade])),2));
 const mesh=new T.InstancedMesh(geometry,foliage({picture,leaves}),spots.length),o=new T.Object3D();
 spots.forEach(({x,z,height},i)=>{
  o.position.set(x,-.1,z);o.scale.setScalar(height);o.updateMatrix();
  mesh.setMatrixAt(i,o.matrix);
 });
 mesh.name='trees';
 mesh.computeBoundingSphere();
 scene.add(mesh);
 return spots.length;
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
// brands: which sponsors this course shows (indexes into SPONSORS); every: one group of three boards in this many,
// so a course has a few clusters of boards instead of a wall of them all the way round.
export function sponsorBoards(scene,track,{renderer,lateral=9.42,bottom=1.3,height=1.15,length=6.2,gap=.9,skip=()=>false,brands=SPONSORS.map((_,i)=>i),every=1}={}){
 const position=[],uv=[],index=[];
 const pitch=length+gap,count=Math.floor(track.length/pitch);
 let boards=0;
 for(let i=0;i<count;i++){
  const s=i*track.length/count;
  if(skip(s)||Math.floor(i/3)%every)continue;
  const before=trackFrame(track,s-length),after=trackFrame(track,s+length);
  if(Math.abs(before.tx*after.tz-before.tz*after.tx)>.035)continue;
  const a=trackFrame(track,s-length/2),b=trackFrame(track,s+length/2);
  const sponsor=brands[Math.floor(i/3/every)%brands.length],v0=1-(sponsor+1)/SPONSORS.length,v1=1-sponsor/SPONSORS.length;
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
