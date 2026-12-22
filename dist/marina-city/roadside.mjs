import * as T from '../vendor/three.module.js';
import {roadsideLayout} from './roadside-plan.mjs?v=marina-lap-1';

const PAINT={
 cyan:['#177b92','#14d7ff'],pink:['#a9326d','#ff3291'],violet:['#584c8e','#9256ff'],
 gold:['#9e752b','#ffc552'],red:['#a34737','#ff563b'],amber:['#ca8339','#ffd28c'],
 roof:['#55525c','#100b13'],pole:['#33464a','#121719'],
 limestone:['#c0a583','#b87839'],leaves:['#406638','#515340'],shade:['#28462c','#243523']
};
const FRONTS=[
 ['tower0','AURORA PLAZA','#526d88','#28beff'],['tower1','GLASS ARCADE','#536a72','#cf57ff'],['tower2','EAST GALLERIA','#4d697a','#37e8df'],
 ['civic0','MARINA MUSEUM','#b39a78','#ffb961'],['civic1','REGENT THEATRE','#947664','#ffc37c'],['civic2','CROWN HOTEL','#aa8870','#ffb675'],
 ['old0','JADE TEA','#32726e','#3bfdc6'],['old1','LANTERN HOUSE','#9d5145','#ff6556'],['old2','SILK MARKET','#745383','#f952ab'],['old3','GARDEN BOOKS','#917748','#ffd477'],
 ['stall0','NIGHT MARKET','#87453d','#ffc062'],['stall1','HARBOUR CAFE','#377473','#64ede1'],['stall2','RICE & SPICE','#946331','#ff9247']
];

function atlas(renderer){
 const canvas=()=>Object.assign(document.createElement('canvas'),{width:2048,height:1024});
 const paint=canvas(),light=canvas(),p=paint.getContext('2d'),l=light.getContext('2d'),tiles={};
 l.fillStyle='#000';l.fillRect(0,0,2048,1024);
 let i=0;
 function tile(id,draw){
  const col=i%8,row=Math.floor(i++/8),x=col*256,y=row*256;
  tiles[id]=[(x+2)/2048,1-(y+254)/1024,(x+254)/2048,1-(y+2)/1024];
  p.save();l.save();p.translate(x,y);l.translate(x,y);draw();p.restore();l.restore();
 }
 function fill(ctx,colour,x,y,w,h){ctx.fillStyle=colour;ctx.fillRect(x,y,w,h);}
 function glass(x,y,w,h,busy,blue){
  const day=p.createLinearGradient(0,y,0,y+h);
  day.addColorStop(0,blue?'#79a6bf':'#8cabb8');day.addColorStop(.42,'#56838c');day.addColorStop(1,'#365260');
  fill(p,'#2b3439',x-2,y-2,w+4,h+4);fill(p,day,x,y,w,h);
  const shine=l.createLinearGradient(0,y,0,y+h);
  shine.addColorStop(0,blue?'#a0dbff':'#ffebc6');shine.addColorStop(.63,blue?'#438ecc':'#f7aa57');shine.addColorStop(1,blue?'#22466e':'#713419');
  fill(l,busy?shine:'#071017',x,y,w,h);
  for(let k=1;k<3;k++){fill(p,'#383a3c',x+k*w/3,y,2,h);fill(l,'#0b1014',x+k*w/3,y,2,h);}
 }
 function lettering(title,x,y,w,h,colour){
  for(const ctx of [p,l]){
   fill(ctx,ctx===p?'#27333b':'#180b16',x,y,w,h);
   ctx.strokeStyle=colour;ctx.lineWidth=2;ctx.strokeRect(x+2,y+2,w-4,h-4);
   ctx.fillStyle='#fff3dd';ctx.font=`bold ${Math.floor(h*.57)}px Arial`;ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.fillText(title,x+w/2,y+h*.52,w-14);
  }
 }
 for(const [id,colours] of Object.entries(PAINT))tile(id,()=>{
  fill(p,colours[0],0,0,256,256);fill(l,colours[1],0,0,256,256);
 });
 for(const [id,title,colour,ink] of FRONTS)tile(id,()=>{
  const tall=id.startsWith('tower'),stone=id.startsWith('civic'),stall=id.startsWith('stall');
  fill(p,colour,0,0,256,256);
  const wash=l.createLinearGradient(0,256,0,15);wash.addColorStop(0,stone?'#9a4d20':ink+'5a');wash.addColorStop(1,'#000');
  fill(l,wash,0,0,256,256);
  for(let y=8;y<246;y+=8)fill(p,y%32?'#241e2110':'#231d2550',0,y,256,y%32?1:3);
  if(stall){
   for(let k=0;k<8;k++)fill(p,k%2?'#efd8a7':colour,k*32,10,32,95);
   lettering(title,12,80,232,32,ink);
   glass(20,121,216,105,true,false);
   fill(p,colour,0,217,256,38);fill(l,'#703614',0,217,256,3);
   for(let k=0;k<11;k++)fill(l,k%3?'#743e21':'#9a3c2a',24+k*19,207-k%4*7,11,14+k%4*7);
   return;
  }
  for(let k=0;k<4;k++){
   const x=11+k*62,rows=tall?5:stone?2:3;
   for(let y=0;y<rows;y++)glass(x,12+y*129/rows,48,95/rows,tall?(k*3+y*5+i)%7>1:(k+y*2+i)%5>1,tall&&(k+y)%3!==0);
  }
  if(stone){
   for(let k=0;k<5;k++){
    const x=2+k*62;
    fill(p,'#c9af8c',x,29,8,181);fill(p,'#77604c80',x+6,29,3,181);
    const beam=l.createLinearGradient(0,223,0,32);beam.addColorStop(0,'#ffd285');beam.addColorStop(.4,'#cb7430');beam.addColorStop(1,'#21150e');
    fill(l,beam,x,29,9,194);
   }
   for(const y of [17,25,215,225])fill(p,'#dec3a5',0,y,256,4);
  }
  if(tall){
   const gradient=l.createLinearGradient(10,65,120,155);gradient.addColorStop(0,'#101d69');gradient.addColorStop(.54,ink);gradient.addColorStop(1,'#101543');
   fill(l,gradient,8,71,114,73);fill(p,colour,8,71,114,73);
   lettering(title,13,100,104,21,ink);
   for(let k=0;k<8;k++)fill(l,'#acd3f7',13+k*13,129-k%4*3,7,12+k%4*3);
  }
  for(let k=0;k<4;k++)glass(9+k*62,184,53,51,(i+k)%6!==0,tall&&k%2===0);
  if(tall||stone){
   for(let k=0;k<14;k++){
    const x=9+k*17+(k%3)*2,y=231-k%4*7,colour=tall&&k%4===0?'#28495e':'#623d26';
    fill(p,'#405257',x,y,8,240-y);fill(l,colour,x,y,8,240-y);
   }
  }
  if(!tall)lettering(title,5,147,246,30,ink);
  else lettering(title,130,149,121,28,ink);
  fill(l,ink,0,4,256,3);fill(p,colour,0,237,256,19);
 });
 tile('board',()=>{
  for(const ctx of [p,l]){
   const g=ctx.createLinearGradient(0,0,256,256);g.addColorStop(0,'#6a1b4b');g.addColorStop(1,'#0a405e');
   fill(ctx,g,0,0,256,256);fill(ctx,'#f4b64a',0,12,256,8);
  }
  lettering('MARINA CITY',0,70,256,94,'#8cc8de');lettering('CIRCUIT',39,172,178,47,'#edb645');
 });
 const textures=[paint,light].map(canvas=>{
  const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;
  t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return t;
 });
 return {tiles,textures};
}

function batch(tiles){
 const positions=[],normals=[],uvs=[],indices=[];
 function face(points,normal,tile){
  const [u,v,a,b]=tiles[tile],at=positions.length/3;
  points.forEach(p=>{positions.push(...p);normals.push(...normal);});
  uvs.push(u,v,a,v,a,b,u,b);indices.push(at,at+1,at+2,at,at+2,at+3);
 }
 function box(o,front,sideTile,top,y=o.y,h=o.h,w=o.w,d=o.d){
  const {x,z,tx,tz,side}=o,nx=-tz,nz=tx;
  const point=(u,v,up)=>[x+tx*w*u/2+nx*d*v/2,y+up*h,z+tz*w*u/2+nz*d*v/2];
  for(const s of [-1,1]){
   face([point(-s,s,0),point(s,s,0),point(s,s,1),point(-s,s,1)],[nx*s,0,nz*s],s===side?front:sideTile);
   if(o.kind!=='edge')face([point(s,s,0),point(s,-s,0),point(s,-s,1),point(s,s,1)],[tx*s,0,tz*s],sideTile);
  }
  face([point(-1,-1,1),point(-1,1,1),point(1,1,1),point(1,-1,1)],[0,1,0],top);
 }
 function crown(o){
  box(o,'pole','pole','pole',o.y,5.7,.29,.29);
  const pts=(y,r)=>Array.from({length:7},(_,i)=>{
   const a=i/7*Math.PI*2,s=r*(1-(i%3)*.07);
   return [o.x+Math.cos(a)*s,y+Math.sin(a*2)*.27,o.z+Math.sin(a)*s];
  });
  const low=pts(4.15,1.0),mid=pts(5.35,2.38),high=pts(7.15,1.43);
  for(let i=0;i<7;i++){
   const j=(i+1)%7,a=(i+.5)/7*Math.PI*2,n=[Math.cos(a),.25,Math.sin(a)];
   face([low[j],low[i],mid[i],mid[j]],n,i%3?'shade':'leaves');
   face([mid[j],mid[i],high[i],high[j]],n,'leaves');
   face([high[j],high[i],[o.x,7.7,o.z],[o.x,7.7,o.z]],[0,1,0],'leaves');
  }
 }
 return {box,crown,mesh(mat,name){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.setIndex(indices);g.computeBoundingSphere();
  const mesh=new T.Mesh(g,mat);mesh.name=name;return mesh;
 }};
}

export function addRoadside({scene,track,renderer}){
 const layout=roadsideLayout(track),{tiles,textures:[map,emissiveMap]}=atlas(renderer);
 const mat=new T.MeshLambertMaterial({map,emissiveMap,emissive:'#fff',emissiveIntensity:0});
 const batches=new Map(),glows=[];
 for(const [i,o] of layout.entries()){
  if(!batches.has(o.group))batches.set(o.group,batch(tiles));
  const {box,crown}=batches.get(o.group);
  if(o.kind==='lantern'){
   box(o,'pole','pole','pole',o.y,o.h-.45,.13,.13);
   box(o,o.tile,o.tile,'roof',o.y+o.h-.72,.64,.62,.62);
   box(o,'roof','roof','roof',o.y+o.h-.09,.09,.75,.75);
  }else if(o.kind==='tree')crown(o);
  else if(o.kind==='front'||o.kind==='stall'){
   box(o,o.tile,o.tile,'roof',o.y,o.h,o.w,o.d-.92);
   box(o,'roof','roof','roof',o.y+o.h-.27,.27,o.w,o.d);
   const ledge=o.kind==='stall'?2.36:o.h*.277;
   for(const offset of [-.32,0,.32])if(o.tile.startsWith('civic')){
    const pier={...o,x:o.x+o.tx*o.w*offset-o.tz*o.side*(o.d/2-.31),z:o.z+o.tz*o.w*offset+o.tx*o.side*(o.d/2-.31)};
    box(pier,'limestone','limestone','limestone',o.y,ledge+.05,.34,.62);
   }
   const eave={...o,x:o.x-o.tz*o.side*(o.d/2-.44),z:o.z+o.tx*o.side*(o.d/2-.44)};
   const trim=o.tile.startsWith('civic')?'limestone':'roof';
   box(eave,trim,trim,trim,o.y+ledge,.22,o.w,.88);
  }else box(o,o.tile,o.tile,o.tile);
  if(o.kind==='front'&&i%3!==0||o.kind==='stall'&&i%3===0||o.kind==='lantern'&&i%5===0){
   const isTower=o.group==='tower',y=o.kind==='lantern'?o.h-.4:o.kind==='front'&&isTower?5.3:2.7;
   glows.push({x:o.x-o.tz*o.side*o.d/2,y,z:o.z+o.tx*o.side*o.d/2,
    color:isTower?(i%2?'#8377ff':'#42c3ff'):'#ffc384',size:isTower?5.8:4.5,width:o.kind==='front'?2.8:1.6,
    s:o.s,pool:false});
  }
 }
 for(const [name,b] of batches)scene.add(b.mesh(mat,`Marina roadside: ${name}`));
 return {glows,set(night){mat.emissiveIntensity=night?1.35:0;}};
}
