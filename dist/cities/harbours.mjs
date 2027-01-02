// Original stylised waterfront landmarks. Silhouettes and positions are composed
// for the racing sight lines, not reconstructions of actual structures.
export function harbours(T,scene,track,kit){
 const key=track.city;
 if(!['songdo','marina','vancouver','sydney','park'].includes(key))return;
 const xyz=[],rgb=[],indices=[],cache=new Map(),tau=2*Math.PI;
 const white=0xf6efe4,glass=0x36718a,blue=0x26415a,metal=0x526273,gold=0xdd9e47,steel=0xc5d4d6;
 const water=track.sea;
 let X=0,Y=0,Z=0,C=1,S=0;
 function locate(x,z,y,a=0){ X=x;Z=z;Y=y;C=Math.cos(a);S=Math.sin(a) }
 function site(x,z,r,a=0,overWater=false){
  if(!kit.clear(x,z,r,overWater))return false;
  kit.reserve(x,z,r);
  locate(x,z,overWater?Math.max(water,track.height(x,z)):track.height(x,z),a);
  return true;
 }
 function v([x,y,z],color){
  xyz.push(X+x*C+z*S,Y+y,Z+z*C-x*S);
  if(!cache.has(color))cache.set(color,new T.Color(color).toArray());
  rgb.push(...cache.get(color));
 }
 function quad(a,b,c,d,col,end=col){
  const j=xyz.length/3;v(a,col);v(b,col);v(c,end);v(d,end);
  indices.push(j,j+1,j+2,j,j+2,j+3);
 }
 function loft(low,high,col,end=col){
  for(let i=0;i<low.length;i++){
   const j=(i+1)%low.length;
   quad(low[i],low[j],high[j],high[i],col,end);
  }
 }
 function rect(x,y,z,w,d){
  return [[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]];
 }
 function block(x,y,z,w,h,d,col){
  const l=rect(x,y,z,w,d),r=rect(x,y+h,z,w,d);
  loft(l,r,col);quad(...r,col);quad(...l.reverse(),col);
 }
 function ring(x,y,z,w,d,n=32,dy=()=>0){
  return Array.from({length:n},(_,i)=>{
   const a=i*tau/n;return [x+Math.cos(a)*w,y+dy(a),z-Math.sin(a)*d];
  });
 }
 function disc(x,y,z,w,d,h,col,n=32){
  const top=ring(x,y+h,z,w,d,n);
  loft(ring(x,y,z,w,d,n),top,col);
  for(let i=1;i<n-1;i++){
   const j=xyz.length/3;v(top[0],col);v(top[i],col);v(top[i+1],col);indices.push(j,j+1,j+2);
  }
 }
 function beam(p,q,r,col){
  const dir=new T.Vector3(...q).sub(new T.Vector3(...p)).normalize();
  const a=new T.Vector3().crossVectors(dir,Math.abs(dir.y)<.95?new T.Vector3(0,1,0):new T.Vector3(1,0,0)).normalize().multiplyScalar(r);
  const b=new T.Vector3().crossVectors(dir,a);
  const edge=t=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([i,j])=>[t[0]+i*a.x+j*b.x,t[1]+i*a.y+j*b.y,t[2]+i*a.z+j*b.z]);
  loft(edge(p),edge(q),col);
 }
 // Level pads also close gaps over stepped ground and piers.
 function platform(w,d){
  block(0,-14,0,w,16,d,0x697d87);
  block(0,2,0,w+1,.7,d+1,0xd4cab5);
 }
 if(key==='songdo'){
  if(site(-650,-35,84,.55)){
   platform(92,78);
   // Asymmetrical glazed prism and a diagonal sky lobby.
   for(let i=0;i<34;i++){
    const w=48-i*.28,x=i*.18,y=2.7+i*4;
    block(x,y,0,w,4,41,i%5===0?0x42758c:0x3b6176);
    block(x,y+3.46,0,w+.4,.54,41.5,steel);
   }
   for(const s of [-1,1]){
    beam([-24,3,21*s],[-12,139,21*s],1.45,white);
    beam([24,3,21*s],[25,139,21*s],1.3,white);
    beam([-18,69,21*s],[25,126,21*s],2.1,white);
   }
   block(17,109,0,24,30,45,0xcedbe1);block(17,118,0,24.5,15,45.8,glass);
   block(6,139,0,45,2.1,45,white);
  }
  if(site(-354,-74,73,.66,true)){
   platform(110,72);block(0,2.7,0,104,.25,68,0x529099);
   for(const [x,z,r] of [[-27,-4,21],[11,6,25],[32,-14,15]]){
    let prev=ring(x,2.9,z,r*.27,r*.25);
    for(let i=1;i<=9;i++){
     const t=i/9,w=r*(.27+.73*Math.sqrt(t));
     const next=ring(x,3+t*14,z,w,w*.81,32,a=>2*t*Math.sin(2*a));
     loft(prev,next,i%2?0xcdd8dc:0xb0c2cc);prev=next;
    }
    loft(prev,ring(x,18,z,1,1),0xe3e8e7);
   }
  }
  if(site(555,552,127,-.57)){
   platform(196,107);block(0,2.5,0,182,18,94,glass);
   for(let i=-2;i<=2;i++){
    let last;
    for(let j=0;j<=8;j++){
     const x=36*i+(j-4)*4.5,h=21+9*Math.sin(Math.PI*j/8);
     const edge=[[x,h,54],[x,h+4,-51]];
     if(j)quad(...last,edge[1],edge[0],white);
     beam([x,3,48],[x,h,53],.38,steel);last=edge;
    }
   }
  }
 }
 if(key==='marina'){
  if(site(330,565,175,-.35,true)){
   platform(295,118);
   for(const x of [-92,0,92]){
    // A fan of inward-sloping hotel legs under one overhanging sky deck.
    for(let j=0;j<38;j++){
     const t=j/38,z=-17*(1-t)**2,d=37+34*(1-t)**2;
     block(x,2.6+j*4,z,56,4,d,j%4===0?0x47859c:0x39768d);
     block(x,5.9+j*4,z,57,.68,d+1,0xe0d5bb);
    }
    for(const s of [-1,1]){
     block(x+s*27,2.7,0,3.9,152,40,white);
     beam([x+s*27,3,-52],[x+s*27,154,-16],1.8,white);
    }
   }
   block(0,154,0,287,8,53,white);disc(0,159,0,164,29,5,0xcac8be,64);
   block(0,164,0,247,.7,27,0x4b958a);
   for(let i=-11;i<=11;i++)disc(i*12,164.7,15,3.2,3.2,3,0x366346,7);
  }
  if(site(847,66,97,1.46)){
   platform(158,60);
   const wheel=(i,z,r=72)=>[Math.sin(i*tau/36)*r,82+Math.cos(i*tau/36)*r,z];
   for(const s of [-1,1]){
    beam([-26,2,23*s],[0,82,8*s],2.4,white);beam([26,2,23*s],[0,82,8*s],2.4,white);
    for(let j=0;j<36;j++){
     beam(wheel(j,s*4),wheel(j+1,s*4),.88,white);
     beam(wheel(j,s*4),[0,82,s*7],.19,steel);
     beam(wheel(j,s*4),wheel(j+1,-s*4),.35,white);
    }
   }
   for(let i=0;i<36;i++){
    const [x,y]=wheel(i,0,75);
    block(x,y-2,0,4.3,4,10.6,glass);block(x,y+1.4,0,4.5,.8,11,white)
   }
   beam([0,82,-12],[0,82,12],4.7,white);
  }
  if(site(75,293,51,.2,true)){
   platform(78,59);
   for(const x of [-18,18]){
    let last=ring(x,3,0,18,26);
    for(let j=1;j<10;j++){
     const a=Math.PI*.5*j/10;
     const next=ring(x,3+25*Math.sin(a),0,18*Math.cos(a),26*Math.cos(a));
     loft(last,next,j%2?steel:0xa29d8d);last=next;
    }
   }
  }
 }
 if(key==='vancouver'){
  if(site(169,66,112,.1)){
   disc(0,-11,0,99,86,16,metal,64);
   disc(0,5,0,97,83,26,blue,64);
   for(let i=0;i<7;i++)disc(0,6+i*3.7,0,98,84,.66,i===4?0xc44938:steel,64);
   // Cable stayed roof and compression ring over the playing field.
   loft(ring(0,30,0,99,85,72),ring(0,43,0,58,46,72),white);
   loft(ring(0,43,0,58,46,72),ring(0,39,0,40,30,72),steel);
   const spoke=(i,y,r)=>[98*r*Math.cos(i*tau/36),y,84*r*Math.sin(i*tau/36)];
   for(let i=0;i<36;i++){
    beam(spoke(i,2,1.025),spoke(i,34,1),1.12,steel);
    beam(spoke(i,30,1),spoke(i,62,1.04),.88,white);
    for(const j of [-1,1])beam(spoke(i,62,1.04),spoke(i+j,43,.58),.21,white);
    beam(spoke(i,34,1),spoke(i+1,34,1),.54,white);
   }
  }
  if(site(374,-74,77,.45)){
   disc(0,-12,0,67,58,17,metal);disc(0,5,0,66,55,25,0x873833);
   for(let i=0;i<5;i++)disc(0,6+i*5,0,67,56,2,glass);
   disc(0,29,0,68,57,3,white);
   loft(ring(0,32,0,67,56),ring(0,37,0,42,34),0xb6c5c9);
   disc(0,37,0,42,34,.5,steel);
   for(let j=0;j<32;j++){
    const a=j*tau/32;
    block(67*Math.cos(a),4,56*Math.sin(a),2,26,2,0xc5856d);
   }
  }
 }
 if(key==='sydney'){
  if(site(-220,-1040,293,.12,true)){
   const arch=(i,d,z)=>{const u=i/12-1;return [u*230,26+122*(1-u*u)+d*(17+16*u*u),z]};
   const frame=0x344655;
   block(0,53,0,575,8,35,frame);
   for(const a of [-1,1]){
    for(const side of [-1,1]){
     block(a*250,-20,side*18,30,106,20,0xac9a81);
     block(a*250,86,side*18,32,5,22,0xd8c6ae);
     block(a*250,53,side*18,36,9,24,0xb6ab97);
    }
    const z=a*18;
    for(let i=0;i<24;i++){
     for(const d of [0,1])beam(arch(i,d,z),arch(i+1,d,z),2,frame);
     beam(arch(i,0,z),arch(i,1,z),1.18,frame);
     beam(arch(i,i%2,z),arch(i+1,1-i%2,z),1.23,frame);
     beam(arch(i,1,z),arch(i+1,1,-z),1.12,frame);
     const [x,h]=arch(i,0,z);if(h>60)beam([x,60,z],[x,h,z],.66,frame);
    }
   }
  }
  // The shells lie on a game-scale harbour promontory in the final sight line.
  if(site(-393,265,103,-1.44,true)){
   platform(152,114);
   for(let i=0;i<6;i++)block(0,2.6+i,0,148-i*4,1.1,110-i*4,0xd0ad85);
   block(0,8,0,115,11,76,glass);
   for(const [x,z,h,w,dir] of [[-34,-20,35,19,-1],[3,-20,53,25,-1],[34,-20,37,22,1],[-29,22,28,19,-1],[6,22,41,21,-1],[38,22,27,17,1]]){
    function shell(i,j){
     const u=i/16,t=j/8-1;
     const y=(1-Math.cos(u*1.55))*.20+Math.sin(u*1.54)*.8;
     return [x+dir*w*(u*1.86-.88+.4*(1-t*t)*u),8+h*y*(1-.87*t*t),z+w*t*(.44+.56*u)];
    }
    for(let i=0;i<16;i++)for(let j=0;j<16;j++)
     quad(shell(i,j),shell(i,j+1),shell(i+1,j+1),shell(i+1,j),j%3?0xfff9e8:0xe6e3d9);
    for(let j=0;j<16;j++){
     const a=shell(16,j),b=shell(16,j+1);
     quad([a[0],8,a[2]],[b[0],8,b[2]],b,a,0x304255,0x6688a0);
     beam([a[0],8,a[2]],a,.23,white);
    }
   }
  }
 }
 if(key==='park'){
  // A steep granite headland facing the park and a second green spur.
  const peaks=[[292,740,174,303],[-161,774,126,138]];
  for(const [x,z,r,h] of peaks)if(site(x,z,r*1.1,0,true)){
   let low=ring(0,-6,0,r,r,64);
   for(let j=1;j<=22;j++){
    const t=j/22,b=1-Math.pow(t,.54)*.42-Math.pow(t,7)*.38;
    const next=ring(-t*r*.16,h*t,0,b*r,b*r,64,(a)=>Math.sin(a*3.2+1.4)*h*.02+Math.sin(9*a)*3);
    for(let i=0;i<64;i++){
     const u=Math.sin(i*2.8+j*.14)*.026+Math.sin(i*.4)*.056;
     next[i][0]+=r*b*u*Math.cos(i*tau/64);next[i][2]-=r*b*u*Math.sin(i*tau/64);
    }
    for(let i=0;i<64;i++){
     const k=(i+1)%64,plants=j<6+2*Math.cos(i*.7)+Math.sin(i*2.27)||j>21;
     const shade=plants?[0x527451,0x496a48,0x405d43]:[0x7a736b,0x867f74,0x888277];
     quad(low[i],low[k],next[k],next[i],shade[(i+Math.floor(j/6))%3]);
    }
    low=next;
   }
   disc(-r*.16,h-4,0,r*.20,r*.20,6,0x406235);
   block(-r*.16,h+1,0,27,8,16,white);block(-r*.16,h+8,0,30,2,18,0xbe4635);
  }
  function cable(t){return [-181+445*t,146+165*t-22*Math.sin(t*Math.PI),774-34*t]}
  for(let i=0;i<20;i++)beam(cable(i/20),cable((i+1)/20),.45,metal);
  for(const t of [.26,.63]){
   const [x,y,z]=cable(t);
   block(x,y-6,z,1.8,6,1.8,metal);block(x,y-13,z,14,7,7,glass);
   block(x,y-13,z,14.4,2,7.3,0xf2ab2d);block(x,y-6,z,14.4,1,7.3,white);
  }
 }
 // Keep the watercraft entirely off the racing surface.
 const moorings={
  songdo:[[-321,-51],[-176,71],[-59,176],[41,269],[184,332]],
  marina:[[30,403],[-65,489],[405,456],[568,573],[760,407],[628,455]],
  vancouver:[[314,289],[221,385],[395,265],[489,239],[-86,527],[-521,548]],
  sydney:[[-373,-308],[-459,-151],[-306,154],[-451,-374],[-457,-256],[-325,518]],
  park:[[274,201],[347,84],[404,-67],[494,-178],[164,356],[246,417],[591,303],[392,-513]]
 };
 let i=0;
 for(const [x,z] of moorings[key]){
  const r=key==='songdo'?5:10;
  if(!track.waterAt(x,z)||!site(x,z,r,.5+i*1.8,true))continue;
  i++;
  const side=i%2?1:-1;
  loft(ring(0,-.56,0,r*.44,r*.17,12),ring(0,r*.17,0,r*.77,r*.23,12),blue,white);
  disc(0,r*.17,0,r*.77,r*.23,.18,white,12);
  block(0,0,0,.16,1.8*r,.16,metal);
  quad([0,r*.32,0],[-.57*r,r*.31,0],[-.37*r,r*.89,side*.12*r],[0,r*1.75,0],white);
  quad([.06*r,r*.34,0],[.62*r,r*.34,0],[.29*r,r*.9,side*.09*r],[.06*r,r*1.43,0],i%2?gold:white);
 }
 // Set back smaller street frontages on approaches to the landmarks.
 const approaches={
  songdo:[[1040,555,552],[2520,-650,-35]],
  marina:[[3030,847,66],[3330,330,565]],
  sydney:[[560,-220,-1040],[2440,-393,265]],
  vancouver:[[80,374,-74],[3030,169,66]],
  park:[[2720,292,740],[70,-161,774]]
 };
 for(const [s,x,z] of approaches[key]){
  const f=track.frames[Math.floor(s/track.length*track.frames.length)];
  const l=Math.hypot(x-f.x,z-f.z);
  for(let d=32;d<l;d+=28)kit.reserve(f.x+(x-f.x)*d/l,f.z+(z-f.z)*d/l,Math.min(27,d*.12));
 }
 if(!indices.length)return;
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 geo.setIndex(indices);geo.computeVertexNormals();
 const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
 mesh.name='Waterfront • '+key;
 mesh.castShadow=mesh.receiveShadow=true;
 scene.add(mesh);
}
