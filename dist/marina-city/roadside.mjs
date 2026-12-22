import * as T from '../vendor/three.module.js';
import {drawFront,INK} from './night-street.mjs?v=marina-lap-1';
import {garlands,roadsideLayout} from './roadside-plan.mjs?v=marina-lap-1';

const fronts=[
 ['tower0','AURORA PLAZA','cyan','#5984a2'],['tower1','GLASS ARCADE','violet','#7984a2'],
 ['tower2','EAST GALLERIA','green','#497576'],['tower3','LUNAR HALL','pink','#6c6c84'],['tower4','BLUE PORT','cyan','#49728a'],
 ['civic0','MARINA MUSEUM','gold','#d2b694'],['civic1','REGENT THEATRE','red','#ae8477'],
 ['civic2','CROWN HOTEL','gold','#c89c73'],['civic3','OPERA HOUSE','pink','#dda883'],['civic4','GRAND GALLERY','gold','#dabc9f'],
 ['old0','JADE TEA','green','#3a817b'],['old1','LANTERN HOUSE','red','#b25443'],['old2','SILK MARKET','pink','#965776'],
 ['old3','GARDEN BOOKS','gold','#b18152'],['old4','BLUE FIN','cyan','#537893'],['old5','VELVET ROOM','violet','#915077']
];
const stalls=[['RICE & SPICE','red'],['BAY CAFE','cyan'],['PEACH TEA','pink'],['DUMPLINGS','gold']];
const paint={
 cyan:['#2a7084',INK.cyan],pink:['#a34266',INK.pink],violet:['#564678',INK.violet],gold:['#a36126',INK.gold],
 red:['#ae452b',INK.red],amber:['#e2c08a','#fff1bd'],leaves:['#437542','#153326'],roof:['#3a454e','#0c0c18'],
 stone:['#beae98','#493636'],paper:['#c63623','#ff371c'],wire:['#474655','#14101c'],blue:['#46719a','#84ddff']
};
const colours=Object.fromEntries([...fronts.map(([id,,ink])=>[id,INK[ink]]),...stalls.map(([,ink],i)=>['stall'+i,INK[ink]])]);

// One pair of atlases. Painted colours stay readable even on the shaded side.
function atlas(renderer){
 const canvas=()=>Object.assign(document.createElement('canvas'),{width:2048,height:2048});
 const day=canvas(),night=canvas(),p=day.getContext('2d'),l=night.getContext('2d'),tiles={};
 l.fillStyle='#060710';l.fillRect(0,0,2048,2048);
 function tile(id,x,y,w,h,draw){
  tiles[id]=[(x+2)/2048,1-(y+h-2)/2048,(x+w-2)/2048,1-(y+2)/2048];
  for(const c of [p,l]){c.save();c.translate(x,y);c.beginPath();c.rect(0,0,w,h);c.clip();}
  draw();p.restore();l.restore();
 }
 function fill(c,colour,x,y,w,h){c.fillStyle=colour;c.fillRect(x,y,w,h);}
 function gradient(c,height,...colours){
  const g=c.createLinearGradient(0,0,0,height);
  colours.forEach((colour,i)=>g.addColorStop(i/(colours.length-1),colour));return g;
 }
 function label(c,text,x,y,size,w,colour){
  c.font='800 '+size+'px Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle=colour;c.fillText(text,x,y,w);
 }
 for(const [i,[id,name,ink,colour]] of fronts.entries()){
  const tower=id.startsWith('tower'),stone=id.startsWith('civic');
  tile(id,i%4*512,Math.floor(i/4)*384,512,384,()=>{
   p.scale(1,.75);l.scale(1,.75);
   const wall=tower?'#263349':stone?'#62371c':i%2?'#582a23':'#283643';
   drawFront(p,l,{name,ink,paint:colour,wall,floors:tower?4:3},i);
   for(const c of [p,l]){
    if(stone){
     const beam=gradient(c,370,'#171018','#653719','#ffc770');
     for(let j=0;j<=6;j++){
      const x=j*80+8;
      fill(c,c===p?'#f3dfbb':beam,x,28,14,316);fill(c,'#38212a55',x+10,28,4,316);
      for(const y of [22,337])fill(c,c===p?'#fbe8c7':'#ffe0a6',x-4,y,22,7);
     }
     for(const y of [14,348])fill(c,c===p?'#ead1ac':'#d68e43',0,y,512,4);
    }
    if(tower){
     const x=i%2?32:196;
     c.save();c.translate(x,124);
     fill(c,'#0c1521',-7,-7,301,205);
     fill(c,gradient(c,190,'#101539',c===p?colour:INK[ink],'#173c70'),0,0,287,190);
     for(let j=0;j<9;j++){
      c.strokeStyle='#ffffff66';c.lineWidth=3;c.beginPath();
      c.arc(62,215,92+j*14,Math.PI*1.43,Math.PI*2);c.stroke();
     }
     label(c,['NOVA','GLASS','EAST','LUNA','WAVE'][i],144,86,59,265,'#fff');
     label(c,'M A R I N A',144,134,19,220,'#fff');
     for(let j=0;j<190;j+=6)fill(c,'#07073336',0,j,287,2);
     c.restore();
    }
   }
  });
  tile(id+'Sign',i*64,1792,64,256,()=>{
   for(const c of [p,l]){
    const hue=c===p?colour:INK[ink];
    fill(c,i%2?hue:'#191422',0,0,64,256);
    c.strokeStyle=i%2?'#fff':hue;c.lineWidth=4;c.strokeRect(5,5,54,246);
    c.translate(32,128);c.rotate(Math.PI/2);
    label(c,name.split(' ')[0],0,1,36,221,c===p||i%2?'#fff':hue);
   }
  });
 }
 for(const [i,[name,ink]] of stalls.entries()){
  tile('stall'+i,i*512,1536,512,256,()=>{
   for(const c of [p,l]){
    const hue=c===p?paint[ink][0]:INK[ink];
    fill(c,c===p?'#61382a':'#180e16',0,0,512,256);
    fill(c,c===p?'#aec7cc':gradient(c,215,'#bf5334','#fff2c2','#ff9d35'),18,65,476,140);
    c.strokeStyle=hue;c.lineWidth=5;c.strokeRect(8,6,496,56);
    label(c,name,256,36,42,467,'#fff8e4');
    for(let j=0;j<4;j++){
     const x=41+j*121;
     fill(c,'#442426',x,75,67,45);fill(c,'#ffffcf',x+6,81,55,6);
     for(let k=0;k<3;k++)fill(c,'#fbd2aa',x+9,94+7*k,37+k*6,3);
     fill(c,'#401d17',x+86,68,5,133);
     c.fillStyle='#50281e';c.beginPath();c.arc(x+12,144,10,0,Math.PI*2);c.fill();
     fill(c,'#773b23',x-1,155,28,30);
     fill(c,'#fbe2b4',x,133,25,6);
    }
    for(let j=0;j<20;j++){
     const h=12+j*17%42;
     fill(c,['#a53025','#43271c','#985729'][j%3],26+j*23,193-h,14,h);
     fill(c,'#f2c269',26+j*23,193-h,14,5);
    }
    fill(c,c===p?'#e1c798':'#ffe89f',0,193,512,7);
    for(let j=0;j<24;j++)fill(c,j%2?'#583222':'#6a3821',j*22,201,22,55);
    fill(c,hue,0,243,512,5);
   }
  });
  tile('stripe'+i,1024+i*128,1984,128,64,()=>{
   for(const c of [p,l])for(let j=0;j<8;j++)fill(c,j%2?paint[ink][0]:c===p?'#fff2d4':'#ffc884',j*16,0,16,64);
  });
 }
 tile('wave',1536,1888,512,64,()=>{
  for(const c of [p,l]){
   fill(c,'#09132b',0,0,512,64);
   for(const y of [3,57])fill(c,c===p?'#dca343':'#ffbf45',0,y,512,4);
   for(let k=-1;k<22;k++){
    c.fillStyle=c===p?['#b05070','#756899','#477793'][k%3]:k%3===0?'#ff3795':k%3===1?'#7d5bed':'#29c4ff';
    c.beginPath();c.moveTo(k*24,53);c.lineTo(k*24+26,11);c.lineTo(k*24+40,11);c.lineTo(k*24+14,53);c.fill();
   }
  }
 });
 for(const [i,id] of ['left','right','board'].entries()){
  tile(id,1024,1792+i*64,512,64,()=>{
   for(const c of [p,l]){
    const g=c.createLinearGradient(0,0,512,0);g.addColorStop(0,'#62133e');g.addColorStop(.5,'#181332');g.addColorStop(1,'#064464');
    fill(c,g,0,0,512,64);
    for(let x=-10;x<512;x+=34){c.strokeStyle='#ffffff14';c.lineWidth=11;c.beginPath();c.moveTo(x,64);c.lineTo(x+44,0);c.stroke();}
    for(const y of [3,57])fill(c,c===p?'#dca343':'#ffbf45',0,y,512,4);
    if(id==='board')label(c,'MARINA  CITY',256,33,44,456,'#fff');
    else for(let j=0;j<4;j++){
     const x=57+j*130;c.strokeStyle=c===p?'#ffb321':'#ffec81';c.lineWidth=15;c.beginPath();c.moveTo(x,13);c.lineTo(x+(id==='right'?53:-53),32);c.lineTo(x,51);c.stroke();
    }
   }
  });
 }
 Object.entries(paint).forEach(([id,[a,b]],i)=>tile(id,1536+i%6*80,1792+Math.floor(i/6)*48,80,48,()=>{
  fill(p,a,0,0,80,48);fill(l,b,0,0,80,48);
 }));
 tile('crown',1536,1952,512,96,()=>{
  for(const c of [p,l]){
   fill(c,c===p?'#355834':'#0c1917',0,0,512,160);
   for(let k=0;k<480;k++){
    c.fillStyle=c===p?['#487b39','#629042','#2d5938'][k%3]:['#152e28','#193124','#102118'][k%3];
    c.beginPath();c.arc(k*79%512,k*k*31%97,6+k%12,0,Math.PI*2);c.fill();
   }
   for(let k=0;k<27;k++){
    c.shadowBlur=c===p?0:10;c.shadowColor='#ff9228';c.fillStyle=c===p?'#ddc9ac':k%4?'#ffe597':'#ff782f';
    c.beginPath();c.arc(k*67%505,6+k*47%85,4,0,Math.PI*2);c.fill();
   }
  }
 });
 // Windows on the end wall without a second copy of the shop name.
 for(const id of Object.keys(colours)){
  const [u,v,r,t]=tiles[id];
  tiles['side'+id]=id.startsWith('stall')?[u,v,r,v+(t-v)*.72]:[u,v+(t-v)*.33,r,t];
 }
 const textures=[day,night].map(canvas=>{
  const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return t;
 });
 return {tiles,textures};
}

// All distances along a wall are in the direction of travel. Positive v faces the road.
function batch(tiles){
 const positions=[],uvs=[],indices=[];
 function quad(tile,a,b,c,d){
  const [u,v,r,t]=tiles[tile],i=positions.length/3;
  positions.push(...a,...b,...c,...d);uvs.push(u,v,r,v,r,t,u,t);indices.push(i,i+1,i+2,i,i+2,i+3);
 }
 function draw(o){
  const {x,z,tx,tz,side,w,d,h,y,kind,tile}=o;
  const at=(u,v,height)=>[x+tx*u-tz*v*side,height,z+tz*u+tx*v*side];
  function panel(tile,u,v,width,bottom,top,depth=0){
   const a=(s,height)=>at(u+s*width*side/2,v+s*depth*side/2,height);
   quad(tile,a(-1,bottom),a(1,bottom),a(1,top),a(-1,top));
  }
  function box(tile,u,v,width,depth,bottom,top,end=tile,roof='roof'){
   const a=width/2,b=depth/2;
   panel(tile,u,v+b,width,bottom,top);
   panel(end,u,v-b,-width,bottom,top);
   for(const s of [-1,1])panel(end,u+s*a,v,0,bottom,top,-s*depth);
   quad(roof,at(u-a,v-b,top),at(u-a,v+b,top),at(u+a,v+b,top),at(u+a,v-b,top));
  }
  if(kind==='edge'||kind==='bridge'){
   panel(tile,0,d/2,w,y,y+h);
   quad(tile,at(-w/2,-d/2,y+h),at(-w/2,d/2,y+h),at(w/2,d/2,y+h),at(w/2,-d/2,y+h));
  }else if(kind==='post'){
   box('roof',0,0,w,d,y,.97);
   box(tile,0,0,w,d,.97,1.1,tile,tile);
  }else if(kind==='planter'){
   box('stone',0,0,w,d,y,.65);box(tile,0,0,w-.2,d-.2,.65,y+h,tile,tile);panel('amber',0,d/2+.001,w,.54,.63);
  }else if(kind==='board'){
   panel(tile,0,0,w,y,y+h);
  }else if(kind==='tree'){
   box('wire',0,0,.36,.36,y,5.8);
   for(let j=0;j<3;j++){
    const a=j*2.094,b=j?1.2:0;
    const ring=(height,r)=>Array.from({length:6},(_,k)=>at(Math.cos(a)*b+Math.cos(k*Math.PI/3)*r,Math.sin(a)*b+Math.sin(k*Math.PI/3)*r,height-j*.6));
    const low=ring(5,1.1),mid=ring(6.7,1.79),high=ring(8.7,.84);
    for(let k=0;k<6;k++){
     const n=(k+1)%6;
     quad('crown',low[k],low[n],mid[n],mid[k]);quad('crown',mid[k],mid[n],high[n],high[k]);
    }
   }
  }else{
   const stall=kind==='stall',depth=d/2-(stall?1.2:1.9),floor=stall?h*.73:h*(tile.startsWith('tower')?128:160)/512;
   box(tile,0,(depth-d/2)/2,w,depth+d/2,y,y+h,'side'+tile);
   const awning=stall?'stripe'+tile.at(-1):'roof',a=w*(stall?.5:.41),b=stall?d/2:depth+1.14;
   const top=y+floor*(stall?1:.665),lip=top-(stall?.54:.08);
   quad(awning,at(-a,b,lip),at(a,b,lip),at(a,depth,top),at(-a,depth,top));
   panel(awning,0,b,a*2,lip-(stall?.26:.1),lip);
   if(stall){
    for(let k=-5;k<=5;k++)panel('amber',k*w*.088,b,.14,lip-.44,lip-.28);
   }else{
    const u=-w*.36,base=y+floor+.35;
    panel(tile+'Sign',u,depth+1,0,base,base+Math.min(4.9,h-floor-.65),1.6);
   }
  }
 }
 // Paper globes and bulbs on a sagging wire, facing the approaching cars.
 function string(f){
  const at=(v,height)=>[f.x-f.rx*v,height,f.z-f.rz*v],point=(v)=>at(v,f.low+.99+1.48*(v/13)**2);
  const strip=(tile,v,y,r,h)=>quad(tile,at(v-r,y),at(v+r,y),at(v+r,y+h),at(v-r,y+h));
  for(let k=-9;k<=9;k++){
   const v=k*1.45,y=point(v)[1];
   if(k!==9)quad('wire',at(v,y),point(v+1.45),at(v+1.45,point(v+1.45)[1]+.035),at(v,y+.035));
   strip('amber',v,y-.09,.09,.18);
   if(k%3)continue;
   strip('wire',v,y-.22,.043,.2);
   strip('amber',v,y-.29,.18,.09);
   const tile=f.group==='tower'?'blue':'paper';
   for(const [a,b,r,t] of [[.28,.46,.2,.42],[.46,.81,.42,.42],[.81,.99,.42,.2]])
    quad(tile,at(v-r,y-a),at(v+r,y-a),at(v+t,y-b),at(v-t,y-b));
  }
 }
 return {draw,string,mesh(mat,name){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  g.setIndex(indices);g.computeBoundingSphere();
  const mesh=new T.Mesh(g,mat);mesh.name=name;mesh.renderOrder=-9;return mesh;
 }};
}

export function addRoadside({scene,track,renderer}){
 const layout=roadsideLayout(track),{tiles,textures:[day,night]}=atlas(renderer);
 const mat=new T.MeshBasicMaterial({map:day,side:T.DoubleSide,toneMapped:false}),batches=new Map(),glows=[];
 function section(s){
  const key=Math.floor(s/215);
  if(!batches.has(key))batches.set(key,batch(tiles));
  return batches.get(key);
 }
 for(const f of garlands(track)){
  section(f.s).string(f);
  for(const v of [-4.35,0,4.35]){
   const color=f.group==='tower'?INK.cyan:v?'#ff8c48':'#ffd4a1';
   glows.push({x:f.x-f.rx*v,z:f.z-f.rz*v,y:7.1,color,size:4,width:2.6,s:f.s,pool:v===0,dx:0,dz:0});
  }
 }
 for(const o of layout){
  section(o.s).draw(o);
  const {kind,tile,side,s}=o;
  function glow(u,v,y,color,size,width){
   glows.push({x:o.x+o.tx*u-o.tz*v*side,y,z:o.z+o.tz*u+o.tx*v*side,color,size,width,s,
    pool:kind==='front'&&y>5,dx:o.tz*side,dz:-o.tx*side});
  }
  if(kind==='front'){
   glow(-o.w*.36,o.d/2-.85,6.2,colours[tile],7.5,2.55);
   glow(o.w*.19,o.d/2-1.8,2,'#ffb861',7.4,3.65);
  }else if(kind==='stall'){
   glow(0,o.d/2,3.7,colours[tile],5.8,2.4);
   glow(-o.w*.28,o.d/2-.9,1.85,'#ffbd6b',0,2.1);
  }else if(kind==='board')glow(0,0,2.6,tile==='wave'?INK.cyan:tile==='board'?INK.pink:INK.gold,5,2.4);
  else if(kind==='bridge'||kind==='post'&&['bay','garden','bridge'].includes(o.group))
   glow(0,0,kind==='bridge'?4.8:2.6,side>0?'#ff9550':'#43cfff',5.5,2.65);
 }
 const meshes=Array.from(batches,([name,b])=>b.mesh(mat,'Marina roadside '+name));
 scene.add(...meshes);
 return {glows,set(on){mat.map=on?night:day;},update(player){
  for(const mesh of meshes){
   const {center,radius}=mesh.geometry.boundingSphere;
   mesh.visible=!player||Math.hypot(player.x-center.x,player.z-center.z)<radius+(mat.map===night?450:1000);
  }
 }};
}
