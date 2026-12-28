import * as T from '../vendor/three.module.js';
import {mod} from '../race-core.mjs';
import {courseClearance} from './city-plan.mjs';

const INK={
 aqua:['#123d39','#4ee4c0','#d3fff0'],
 rose:['#502237','#ff73a5','#ffe6ef'],
 gold:['#4a301a','#ffc852','#ffedc8'],
 blue:['#1c3157','#659dfb','#e1ebff'],
 cream:['#40352c','#f5d0a7','#fff2dd']
};
const PAIRS=[
 ['rose','gold'],['blue','gold'],['aqua','rose'],['gold','rose'],['aqua','blue'],
 ['blue','gold'],['rose','blue'],['gold','rose'],['aqua','gold'],['aqua','blue']
];

// Each pictogram is drawn inside the same 40-unit square.
const SHOPS=[
 ['보글라면',ink=>{
  ink.beginPath();ink.arc(20,21,14,0,Math.PI);ink.closePath();ink.stroke();
  lines(ink,[[14,37],[26,37]]);
  lines(ink,[[8,17],[32,7]]);lines(ink,[[8,13],[32,3]]);
 }],
 ['빗방울우산',ink=>{
  ink.beginPath();ink.arc(20,20,15,Math.PI,0);ink.lineTo(5,20);ink.stroke();
  ink.beginPath();ink.moveTo(20,20);ink.lineTo(20,33);ink.arc(24,33,4,Math.PI,0,true);ink.stroke();
 }],
 ['꼬리별문구',ink=>{
  const star=Array.from({length:10},(_,i)=>{
   const angle=(i/5-.5)*Math.PI,r=i%2?7.5:17;
   return [20+r*Math.cos(angle),20+r*Math.sin(angle)];
  });
  lines(ink,[...star,star[0]]);
 }],
 ['뻐끔수족관',ink=>{
  ink.beginPath();ink.ellipse(16,20,11,8,0,0,2*Math.PI);ink.stroke();
  lines(ink,[[26,20],[35,12],[35,28],[26,20]]);
  ink.beginPath();ink.arc(12,19,1.5,0,2*Math.PI);ink.fill();
 }],
 ['동글타이어',ink=>{
  ink.beginPath();ink.arc(20,20,15,0,2*Math.PI);ink.arc(20,20,8,0,2*Math.PI,true);ink.stroke();
  for(let i=0;i<6;i++){
   const a=i*Math.PI/3;
   lines(ink,[[20+10*Math.cos(a),20+10*Math.sin(a)],[20+14*Math.cos(a+.23),20+14*Math.sin(a+.23)]]);
  }
 }],
 ['통통음악',ink=>{
  lines(ink,[[12,29],[12,10],[31,5],[31,24]]);
  lines(ink,[[12,15],[31,10]]);
  for(const [x,y] of [[8,30],[27,25]]){
   ink.beginPath();ink.ellipse(x,y,5.5,3.8,-.35,0,2*Math.PI);ink.fill();
  }
 }]
];

function lines(ink,points){
 ink.beginPath();
 points.forEach(([x,y],i)=>i?ink.lineTo(x,y):ink.moveTo(x,y));
 ink.stroke();
}

function icon(ink,draw,x,y,size,colour){
 ink.save();ink.translate(x,y);ink.scale(size/40,size/40);
 ink.strokeStyle=ink.fillStyle=colour;ink.lineWidth=2.7;ink.lineCap='round';ink.lineJoin='round';
 draw(ink);ink.restore();
}

function title(ink,text,x,y,size,colour,width){
 ink.font=`bold ${size}px "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif`;
 ink.fillStyle=colour;ink.textAlign='center';ink.textBaseline='middle';
 ink.fillText(text,x,y,width);
}

function storefront(ink,w,h,style,[dark,bright,pale],shop){
 ink.fillStyle=dark;ink.fillRect(0,0,w,h);
 if(style==='window'){
  const light=ink.createLinearGradient(0,4,0,h);
  light.addColorStop(0,pale);light.addColorStop(.35,bright);light.addColorStop(1,dark);
  ink.fillStyle=light;ink.fillRect(1,3,w-2,h-5);
  ink.fillStyle=pale;ink.fillRect(4,5,w-8,2);
  for(let bay=0;bay<4;bay++){
   const left=bay*w/4;
   ink.fillStyle='#25202c';
   ink.fillRect(left,0,1.4,h);ink.fillRect(left,26,w/4,1.6);ink.fillRect(left,34,w/4,3);
   for(let k=0;k<5;k++){
    const stock=2+(bay*7+k*3)%8;
    ink.fillRect(left+3+k*4,34-stock,2+(k%2),stock);
   }
  }
  ink.fillRect(w-1.4,0,1.4,h);
  return;
 }
 const [name,draw]=SHOPS[shop];
 ink.fillStyle=bright;ink.fillRect(1,1,w-2,h-2);ink.fillStyle=dark;ink.fillRect(3,3,w-6,h-6);
 if(style==='horizontal'){
  ink.fillStyle=bright;ink.fillRect(4,4,30,h-8);
  icon(ink,draw,5,6,28,dark);
  title(ink,name,76,h/2+1,16,pale,w-43);
 }else if(style==='blade'){
  icon(ink,draw,6,6,32,bright);
  const spacing=(h-47)/name.length;
  Array.from(name).forEach((char,i)=>title(ink,char,w/2,41+(i+.5)*spacing,16,pale,w-10));
 }else{
  ink.fillStyle=pale;ink.fillRect(4,4,w-8,h-8);
  icon(ink,draw,6,15,32,dark);
  title(ink,name,w/2,56,10,dark,w-11);
 }
}

// One original CanvasTexture for all the faces, including the shop windows.
function makeAtlas(){
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;
 const ink=canvas.getContext('2d'),tiles=new Map(),colours=Object.keys(INK);
 ink.fillStyle='#14151d';ink.fillRect(0,0,canvas.width,canvas.height);
 function tile(style,colour,shop,x,y,w,h){
  ink.save();ink.translate(x,y);storefront(ink,w,h,style,INK[colour],shop);ink.restore();
  tiles.set(key(style,colour,shop),[(x+.5)/canvas.width,1-(y+h-.5)/canvas.height,(w-1)/canvas.width,(h-1)/canvas.height]);
 }
 colours.forEach((colour,c)=>{
  SHOPS.forEach((_,shop)=>{
   const i=c*SHOPS.length+shop;
   tile('horizontal',colour,shop,4+(i%8)*128,4+Math.floor(i/8)*46,120,38);
   tile('blade',colour,shop,4+(i%19)*52,190+Math.floor(i/19)*117,44,109);
  });
  tile('window',colour,0,4+c*104,424,96,42);
 });
 SHOPS.forEach((_,shop)=>tile('box','cream',shop,540+shop*52,424,44,72));
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;
 return {map,tiles};
}

const key=(style,colour,shop)=>`${style}:${colour}:${shop}`;
const depth={horizontal:.15,blade:.22,window:.02,box:.29};

// Build from the exact facade positions already used by the existing street wall.
function placements({track,layout,turns,spot,at}){
 const signs=[],frontages=[];
 const ordered=layout.map((o,i)=>({o,i})).sort((a,b)=>a.o.s-b.o.s);
 for(const {o,i} of ordered){
  const edge=o.off-o.d/2;
  if(edge>18)continue;
  const p=spot(o.s,o.side,o.off),front=-o.d/2;
  let shop=(i*5+o.group*3+Math.floor(i/7))%SHOPS.length;
  const repeats=new Set(frontages.filter(f=>o.s-f.s<(o.side===f.side?42:24)).map(f=>f.shop));
  for(let tries=0;tries<SHOPS.length&&repeats.has(shop);tries++)shop=(shop+1)%SHOPS.length;
  frontages.push({s:o.s,side:o.side,shop});
  const [first,second]=PAIRS[o.group%PAIRS.length];
  const nearGuide=turns.some(({start,end},i)=>{
   if(mod(o.s-start+47,track.length)<end-start+59)return true;
   const previous=i?turns[i-1].end:turns.at(-1).end-track.length;
   return start-previous>170&&[62,92,122].some(gap=>mod(o.s-start+gap+15,track.length)<30);
  });
  const choice=(i%3===0?second:first);
  const colour=choice==='aqua'&&nearGuide?second:choice;
  const glass=i%4===2?colour:'cream';
  const face=Math.atan2(-p.vx,-p.vz);
  const blade=Math.atan2(-p.ux-.36*p.vx,-p.uz-.36*p.vz);
  const offset=(i%5-2)*.64,shopWidth=Math.min(o.w-1.1,7.4+i%4*.85);
  function add(style,u,h,v,w,t,ink,yaw,back=false){
   const [x,y,z]=at(p,u,h,v),d=depth[style],s=mod(o.s+u,track.length);
   if(!courseClearance(track,{x,z,w,d,tx:Math.cos(yaw),tz:-Math.sin(yaw)},11.3))return;
   signs.push({x,y,z,w,h:t,d,yaw,style,back,colour:ink,shop:style==='window'?0:shop,s,dx:-p.vx,dz:-p.vz});
  }
  add('window',offset,2.13,front+1.02,shopWidth,2.55,glass,face);
  add('horizontal',offset+(i%3-1)*.44,3.89+i%4*.09,front+.63,shopWidth*.82,.98+i%3*.12,colour,face);
  if(i%5!==3)add('blade',-o.w*.31+offset,5.95+i%5*.43,front-.5,1.65+i%4*.16,3.75+i%3*.45,colour,blade,true);
  if(i%3===1){
   const u=o.w*.30+offset,s=mod(o.s+u,track.length);
   // Keep the free-standing units off the existing tree/bench seats and railway piers.
   const byBench=s>14&&Math.abs(mod(s-34+16,32)-16)<3.3;
   if(!byBench&&[416,2130].every(pier=>Math.abs(s-pier)>4))
    add('box',u,1.27,front-.83,1.27+i%5*.052,2.18,'cream',blade,true);
  }
 }
 return signs;
}

export function buildShopSigns(street){
 const signs=placements(street),{map,tiles}=makeAtlas();
 const frameCount=signs.filter(sign=>sign.style!=='window').length;
 const faceCount=signs.length+signs.filter(sign=>sign.back).length;
 const cases=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:'#1a1c23'}),frameCount);
 const faces=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map,toneMapped:false}),faceCount);
 const rects=new T.InstancedBufferAttribute(new Float32Array(faceCount*4),4);
 faces.geometry.setAttribute('atlasRect',rects);
 faces.material.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec4 atlasRect;\n'+shader.vertexShader.replace('#include <uv_vertex>',
   '#include <uv_vertex>\nvMapUv = atlasRect.xy + vMapUv * atlasRect.zw;');
 };
 const group=new T.Group(),pose=new T.Object3D(),glows=[];
 group.name='Shop signs';faces.name='Shop sign faces';cases.name='Shop sign cases';group.add(cases,faces);
 let frame=0,face=0;
 for(const sign of signs){
  const {x,y,z,w,h,d,yaw,style,back,colour,shop,s,dx,dz}=sign;
  if(style!=='window'){
   const base=style==='box'?.18:0;
   pose.position.set(x,y-base/2,z);pose.rotation.y=yaw;pose.scale.set(w+.07,h+base+.07,d);
   pose.updateMatrix();cases.setMatrixAt(frame++,pose.matrix);
  }
  const nudge=d/2+.014;
  // The other side has its own outward-facing quad, so the type reads from either end of the street.
  for(const side of back?[1,-1]:[1]){
   pose.position.set(x+Math.sin(yaw)*nudge*side,y,z+Math.cos(yaw)*nudge*side);
   pose.rotation.y=yaw+(side<0?Math.PI:0);pose.scale.set(w,h,1);pose.updateMatrix();
   faces.setMatrixAt(face,pose.matrix);rects.setXYZW(face++,...tiles.get(key(style,colour,shop)));
  }
  glows.push({x,y,z,s,dx,dz,color:INK[colour][1],size:style==='window'?6.8:style==='box'?3.6:4.1,
   width:style==='window'?3.9:style==='horizontal'?3.2:style==='blade'?1.9:1.65,pool:style==='window'||style==='box'});
 }
 cases.computeBoundingSphere();faces.computeBoundingSphere();
 return {group,glows};
}
