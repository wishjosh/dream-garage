import * as T from './vendor/three.module.js';
import {trackFrame} from './race-core.mjs?v=marina-cups-1';

// Repeatable chance for scenery, and the sponsor boards of the start straights.
// The ground and the photographed surroundings come from course-panorama.mjs, the roadside from roadside/.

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
