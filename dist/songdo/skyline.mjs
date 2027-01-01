import * as T from '../vendor/three.module.js';
import {trackFrame,nearestTrack} from '../race-core.mjs?v=marina-cups-1';

// Original facades. Each tile spans eight bays and eight storeys. Roof trim,
// setbacks and piers are geometry so their silhouettes survive mipmapping.
function cladding(random,apartments){
 const tile=document.createElement('canvas');
 tile.width=tile.height=512;
 const c=tile.getContext('2d');
 function rect(color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h);}
 const base=apartments?'#d6dad6':'#364f60';
 rect(base,0,0,512,512);
 for(let i=0;i<8;i++){
  const x=64*i,shade=random()*9;
  for(let j=0;j<8;j++){
   const y=64*j;
   const sky=c.createLinearGradient(x,y,x+16,y+60);
   sky.addColorStop(0,apartments?'#3c5666':'#88b8cd');
   sky.addColorStop(.7,apartments?'#6a8c9a':'#769bad');
   sky.addColorStop(1,apartments?'#344856':'#4d7085');
   rect(sky,x+1,y+2,61,60);
   for(let k=0;k<2;k++){
    const a=x+k*31;
    rect('rgba(9,31,49,'+(shade*.008+random()*.2)+')',a,y+1,31,61);
    if(random()<.16){
     const h=8+Math.floor(random()*28);
     rect('rgba(232,225,199,.35)',a+2,y+2,27,h);
     rect('#819296',a+2,y+2+h,27,1);
    }
    rect(base,a,y,2,64);
    rect('rgba(234,251,255,.45)',a+2,y,1,64);
   }
   rect('rgba(8,31,45,.48)',x,y,64,4);
   rect('rgba(214,232,242,.55)',x,y+4,64,1);
   if(apartments){
    rect('#cbd3d2',x,y,7,64);
    rect('#a1adb0',x,y+42,64,3);
    rect('rgba(41,65,76,.4)',x,y+45,64,10);
    rect('#d6d9d4',x,y+55,64,9);
    rect('#273849',x,y+41,64,1);
   }else{
    rect('rgba(27,55,70,.50)',x,y+50,64,11);
    rect('#b5cbd5',x,y+61,64,2);
   }
  }
 }
 const tex=new T.CanvasTexture(tile);
 tex.colorSpace=T.SRGBColorSpace;
 tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.anisotropy=4;
 return tex;
}

export function addSkyline(scene,track){
 let seed=47511;
 function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
 const group=new T.Group();group.name='Songdo • Central Park skyline';
 const glass=cladding(random,false),home=cladding(random,true);
 const frame=new T.Object3D(),up=new T.Vector3(0,1,0);
 const trims=[],curtains=[],residential=[];
 const ivory='#e7e6de',silver='#adbdc5',shadow='#3a4a54',copper='#b88255';
 function beam(a,b,width,paint){
  const axis=new T.Vector3().subVectors(b,a);
  frame.position.lerpVectors(a,b,.5);
  frame.scale.set(width,axis.length(),width);
  frame.quaternion.setFromUnitVectors(up,axis.normalize());
  frame.updateMatrix();trims.push([frame.matrix.clone(),paint]);
 }
 function base(s,offset,radius){
  const f=trackFrame(track,s),x=f.x+offset*f.rx,z=f.z+offset*f.rz;
  const near=nearestTrack(track,x,z);
  if(near.lateral<0||near.distance-radius<29)return null;
  const yaw=Math.atan2(f.tx,f.tz);
  function point(u,y,v){return new T.Vector3(x+u*f.rx+v*f.tx,y,z+u*f.rz+v*f.tz);}
  function slab(u,y,v,w,h,d,paint){
   frame.position.copy(point(u,y,v));frame.rotation.set(0,yaw,0);
   frame.scale.set(w,h,d);frame.updateMatrix();
   trims.push([frame.matrix.clone(),paint]);
  }
  // Assign texture repeats in metres and keep full windows at both edges.
  function block(u,y,v,w,h,d,tint,apt=false){
   const list=apt?residential:curtains;
   const p=(dx,dz)=>point(u+dx*w*.5,y,v+dz*d*.5);
   const ring=[p(-1,-1),p(1,-1),p(1,1),p(-1,1)];
   for(let i=0;i<4;i++){
    const a=ring[i],b=ring[(i+1)%4];
    list.push([a,b,b.clone().setY(y+h),a.clone().setY(y+h),tint,Math.round(a.distanceTo(b)/3.6)/8,Math.round(h/3.6)/8]);
   }
   slab(u,y+h,v,w+.5,.55,d+.5,silver);
  }
  return {point,slab,block};
 }
 // Profile of the corner tower. The crown, mullions and glass follow the
 // same slowly rotating octagon, with a sloping top and one recessed side.
 function landmark(){
  const {point,slab,block}=base(836,113,64);
  block(0,0,0,70,19,77,'#cbd4da');
  slab(0,17,0,72,1.5,79,ivory);
  const outline=[[-1,-.57],[-.58,-1],[.53,-1],[1,-.72],[1,.60],[.5,1],[-.70,1],[-1,.70]];
  const ring=i=>outline.map(([x,z])=>{
   const t=i/14,r=30-13*t,a=t*.49,u=x*r,v=z*r;
   return point(u*Math.cos(a)-v*Math.sin(a)-7*t,18+i*17+(i===14?13*z:0),v*Math.cos(a)+u*Math.sin(a)+8*t);
  });
  for(let j=0;j<14;j++){
   const a=ring(j),b=ring(j+1);
   for(let i=0;i<8;i++){
    const n=(i+1)%8;
    curtains.push([a[i],a[n],b[n],b[i],i%2?'#b0d2da':'#e4f3ff',1,.625]);
    beam(a[i],b[i],i%2?1.35:1.95,ivory);
    if(j===13||j===7||j===12)beam(b[i],b[n],j===13?2.4:.88,silver);
    if(i===6||i===7){
     beam(a[i].clone().lerp(a[n],.33),b[i].clone().lerp(b[n],.33),.68,silver);
     beam(a[i].clone().lerp(a[n],.67),b[i].clone().lerp(b[n],.67),.68,silver);
    }
   }
  }
  slab(-7,247,8,20,25,17,shadow);
  slab(-8,265,13,1.15,29,1.15,ivory);
 }
 landmark();
 function parcel(s,i,remote=false){
  const apartment=i%4===1||i%4===2;
  const b=base(s,remote?127:63,remote?31:33);
  if(!b)return;
  const {slab,block}=b;
  const podium=remote?0:10.8;
  if(!remote){
   block(0,0,0,36,podium,48,'#aab3b6');
   slab(-18.4,4.3,0,5,.48,49,shadow);
   slab(-20.85,4.3,0,.18,.55,49,i%3===0?copper:ivory);
   slab(-18.4,10.3,0,2,1.1,49,ivory);
   for(let z=-24;z<=24;z+=6){
    slab(-18.4,5.2,z,1.12,10.4,.65,silver);
    slab(-20.4,2.1,z,.34,4.2,.34,shadow);
   }
   // Service openings and the vestibule beneath the awning.
   slab(-18.5,2.1,0,1.35,4.2,5.6,shadow);
   slab(-19.3,2.3,0,.32,3.8,4.6,'#69848c');
   slab(-19.5,2.1,0,.11,4.2,.12,silver);
   if(i%5===0)return;
  }
  const w=22+Math.floor(random()*7),d=23+Math.floor(random()*9);
  const h=Math.floor((remote?18:7)+random()*(remote?32:21))*3.6;
  const tint=['#dbebf3','#d2e2de','#e1e7e8','#9abdd0','#b0d9e5'][i%5];
  const accent=i%3===2?copper:ivory;
  block(0,podium,0,w,h,d,tint,apartment);
  for(const side of [-1,1]){
   slab(-w*.5,podium+h*.5,side*(d*.5-.7),1.55,h+1,1.55,accent);
   slab(w*.5,podium+h*.5,side*(d*.5-.7),1.1,h+1,1.55,ivory);
   if(apartment)slab(1,podium+h*.5,side*d*.5,4,h+2,1.4,ivory);
  }
  if(apartment){
   slab(-w*.5,podium+h*.5,0,2,h+1,3.6,ivory);
   slab(-w*.5,podium+h*.5,1.4,2.3,h+1,.55,shadow);
   if(!remote)for(let y=3.6;y<h-.5;y+=3.6)slab(-w*.5,podium+y,0,2.5,.31,d,ivory);
  }else{
   for(let j=1;j<5;j++)slab(-w*.5,podium+h*.5,d*(j/5-.5),.85,h,.35,silver);
   slab(0,podium+h*.65,0,w+.7,1,d+.7,shadow);
  }
  slab(0,podium+h,0,w+1.5,1.1,d+1.5,ivory);
  slab(1,podium+h+2,0,w*.48,4,d*.65,silver);
  slab(1,podium+h+4,0,w*.5,.6,d*.68,shadow);
 }
 let i=0;
 for(const [from,to] of [[-290,725],[893,1120],[1312,1690]]){
  for(let s=from;s<=to;s+=61)parcel(s,i++);
 }
 for(const [from,to] of [[-339,670],[945,1170],[1290,1710],[1980,2350]]){
  for(let s=from;s<=to;s+=83)parcel(s,i++,true);
 }
 function facade(list,texture){
  const position=[],uv=[],colors=[],index=[];
  for(const [a,b,c,d,tint,u,v] of list){
   const offset=position.length/3,col=new T.Color(tint);
   for(const p of [a,b,c,d]){
    position.push(p.x,p.y,p.z);colors.push(col.r,col.g,col.b);
   }
   uv.push(0,0,u,0,u,v,0,v);
   index.push(offset,offset+3,offset+1,offset+1,offset+3,offset+2);
  }
  const geo=new T.BufferGeometry();
  geo.setIndex(index);
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({map:texture,vertexColors:true,metalness:.16,roughness:.36}));
  mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
 }
 facade(curtains,glass);facade(residential,home);
 const edging=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.75}),trims.length);
 trims.forEach(([matrix,tint],i)=>{edging.setMatrixAt(i,matrix);edging.setColorAt(i,new T.Color(tint));});
 edging.castShadow=true;edging.receiveShadow=true;
 group.add(edging);scene.add(group);
 return group;
}
