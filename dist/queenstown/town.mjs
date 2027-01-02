// The village is an original interpretation of Otago lakeside architecture.
// A single opaque, vertex-coloured batch avoids a material per roof or shop.
import {seeded} from '../course-scenery.mjs?v=marina-cups-1';

export function town(T,scene,track,height){
 const rnd=seeded(168662),range=(a,b)=>a+(b-a)*rnd(),pick=a=>a[Math.floor(rnd()*a.length)];
 const pos=[],col=[],indices=[],occupied=[],palette=new Map();
 const frames=track.frames;
 function tint(s,k=1){
  if(!palette.has(s))palette.set(s,new T.Color(s));
  const c=palette.get(s);
  return [c.r*k,c.g*k,c.b*k];
 }
 // Local +z points out of the front door, towards the street.
 let ox,oy,oz,dx,dz;
 function local(x,y,z,u,v){ox=x;oy=y;oz=z;dx=u;dz=v}
 function vertex([x,y,z],c){
  pos.push(ox+dz*x+dx*z,oy+y,oz-dx*x+dz*z);
  col.push(...c);
 }
 function quad(a,b,c,d,base,top=base){
  const i=pos.length/3;
  vertex(a,base);vertex(b,base);vertex(c,top);vertex(d,top);
  indices.push(i,i+1,i+2,i,i+2,i+3);
 }
 function tri(a,b,c,base,top=base){
  const i=pos.length/3;
  vertex(a,base);vertex(b,base);vertex(c,top);indices.push(i,i+1,i+2);
 }
 function block(x,y,z,w,h,d,c){
  const l=x-w/2,r=x+w/2,f=z+d/2,b=z-d/2,u=y+h;
  quad([l,y,f],[r,y,f],[r,u,f],[l,u,f],c);
  quad([r,y,b],[l,y,b],[l,u,b],[r,u,b],c);
  quad([r,y,f],[r,y,b],[r,u,b],[r,u,f],c);
  quad([l,y,b],[l,y,f],[l,u,f],[l,u,b],c);
  quad([l,u,f],[r,u,f],[r,u,b],[l,u,b],c);
 }
 function facade(x,y,z,w,h,c,t=c){
  quad([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],c,t)
 }
 const dark=tint('#29343b'),rail=tint('#4a4542'),stone=tint('#898782'),cream=tint('#eedfc6');
 function lodge(w,d,floors,shop,base){
  const half=w/2,front=d/2,H=floors*3.24;
  const stucco=tint(pick(['#e2dacc','#dfd1bb','#cdb499','#dbcbb8','#b8b7ad','#a18a78']));
  const wood=tint(pick(['#996740','#735344','#76503b','#a36e45','#5f5048']));
  const roof=tint(pick(['#354049','#545959','#3a4446','#5c4f47','#4d555d']));
  const trim=pick([cream,wood,dark]);
  const pitch=Math.min(4.4,range(.47,.74)*half);
  const bays=Math.max(3,Math.floor(w/3.05)),spacing=(w-.9)/bays;
  block(0,-base,0,w+.3,base+.24,d+.3,stone);
  block(0,.22,0,w,H-.22,d,stucco);
  const ridge=H+pitch;
  for(const s of [-1,1]){
   tri([-half,H,front*s],[half,H,front*s],[0,ridge,front*s],wood);
   const extent=(half+.67)*s,eave=H-.67*pitch/half,lip=front+.82;
   quad([0,ridge,lip],[extent,eave,lip],[extent,eave,-lip],[0,ridge,-lip],roof);
   quad([0,ridge-.2,lip],[extent,eave-.2,lip],[extent,eave,lip],[0,ridge,lip],trim);
   block(extent,eave-.17,0,.12,.2,2*lip,dark);
   // Paired high narrow attic lights under the forward gable.
   if(pitch>2.2)facade(.52*s,H+.1,front+.04,.77,pitch*.46,dark,tint('#82999d'));
   block((half-.08)*s,.22,front+.05,.16,H-.22,.18,wood);
  }
  block(-half*.56,H-.1,-.9,.65,pitch*.72+.68,.69,stone);
  block(-half*.56,H+pitch*.72+.49,-.9,.82,.18,.84,dark);
  for(let floor=0;floor<floors;floor++){
   const Y=floor*3.24,store=!floor&&shop;
   if(floor)block(0,Y-.14,0,w+.15,.18,d+.15,wood);
   for(let j=0;j<bays;j++){
    const x=spacing*(j-(bays-1)/2),door=!floor&&j===Math.floor(bays/2);
    const ww=store?spacing-.24:spacing*.67,wh=door||store?2.35:1.67;
    const y=Y+(door||store?.25:.84);
    const reflection=rnd()<.13?'#f2bf80':pick(['#92b2bf','#9cbdc6','#7e9ba8']);
    facade(x,y-.1,front+.03,ww+.21,wh+.21,trim);
    facade(x,y,front+.06,ww,wh,dark,tint(reflection));
    facade(x,y,front+.085,.085,wh,dark);
    facade(x,y+wh*.72,front+.09,ww,.065,dark);
    if(!store)block(x,y-.15,front+.1,ww+.37,.11,.3,cream);
    if(door)block(x,.05,front+.35,ww+.52,.19,.7,stone);
   }
   for(let j=-1;j<=1;j++)for(const s of [-1,1]){
    const z=j*d*.29,y=Y+.95,x=(half+.035)*s;
    quad([x,y,z-.81],[x,y,z+.81],[x,y+1.55,z+.81],[x,y+1.55,z-.81],dark,tint('#829daa'));
   }
   if(floor&&floor<3){
    const W=w-.7;
    block(0,Y,front+.59,W,.21,1.3,wood);
    block(0,Y+1.15,front+1.21,W,.12,.12,dark);
    for(let j=0;j<=bays*3;j++){
     const x=(j/(bays*3)-.5)*(W-.12);
     facade(x,Y+.2,front+1.21,.083,.95,rail);
    }
    for(const s of [-1,1])block((W-.12)*.5*s,Y+.16,front+.63,.1,1.02,1.22,wood);
   }
  }
  if(shop){
   const canvas=tint(pick(['#b45139','#147b76','#d28835','#315474','#405f47']));
   const e=front+1.92;
   quad([-half,2.58,e],[half,2.58,e],[half,3.14,front],[-half,3.14,front],canvas);
   facade(0,2.34,e,w,.25,canvas);facade(0,2.37,e+.02,w,.042,cream);
   for(const s of [-1,1])block((half-.3)*s,-base,e-.18,.12,base+2.62,.12,dark);
  }
 }
 // Varied skirts with ragged branch tips. Each tier shades the one below.
 function tree(h,r,poplar){
  block(0,-.73,0,.29,h*.59,.29,tint('#574837'));
  const c=poplar?pick(['#d6a446','#b69e3b','#dbba51','#93a14d']):pick(['#355b46','#466550','#3b6459','#537253','#325349']);
  const levels=poplar?[ [.16,.12],[.35,.85],[.57,1],[.78,.66],[1,.05] ]:
   [[.15,.95],[.44,.49],[.34,1],[.64,.38],[.53,.74],[.83,.19],[.72,.44],[1,.025]];
  let prev,angle=rnd()*6;
  for(const [v,w] of levels){
   const row=[];
   for(let j=0;j<9;j++){
    const a=j*Math.PI*2/9+angle,R=r*w*range(.69,1);
    row.push([Math.sin(a)*R,h*(v+range(-.047,.047)),Math.cos(a)*R]);
   }
   if(prev)for(let j=0;j<9;j++){
    const k=(j+1)%9,m=range(.82,1.18);
    quad(prev[j],prev[k],row[k],row[j],tint(c,m*(.35+v*.40)),tint(c,m*(.62+v*.59)));
   }
   prev=row;angle+=.23;
  }
 }
 function clear(x,z,r){
  const safe=(12.5+r)**2;
  for(const f of frames)if((f.x-x)**2+(f.z-z)**2<safe)return false;
  for(const o of occupied)if((o.x-x)**2+(o.z-z)**2<(o.r+r+.65)**2)return false;
  return true;
 }
 function reserve(x,z,r){occupied.push({x,z,r})}
 function frame(s){return frames[Math.floor(s/track.length*frames.length)%frames.length]}
 const vista=s=>(s>1030&&s<1630)||(s>2260&&s<3120);
 for(const side of [-1,1])for(let s=8;s<track.length;s+=range(23,35)){
  const f=frame(s),centre=s<700||s>3130;
  if(vista(s)||(!centre&&rnd()<.52))continue;
  const shop=centre&&rnd()<.57,hotel=centre&&rnd()<.26;
  const w=hotel?range(16,21):range(8.8,13),d=range(8,11),r=Math.hypot(w/2+.9,d/2+2);
  const offset=side*(r+(centre?range(14,21):range(17,32)));
  const x=f.x+f.rx*offset,z=f.z+f.rz*offset;
  if(!clear(x,z,r))continue;
  const Y=height(x,z),corners=[Y];
  for(const a of [-w/2,w/2])for(const b of [-d/2,d/2])
   corners.push(height(x+a*f.tx+b*f.rx,z+a*f.tz+b*f.rz));
  const low=Math.min(...corners),high=Math.max(...corners);
  if(low<2||high-low>3.4)continue;
  reserve(x,z,r);
  local(x,(high+Y)/2,z,-side*f.rx,-side*f.rz);
  lodge(w,d,hotel?4:rnd()<.74?2:3,shop,high-low+1.2);
 }
 for(let s=0;s<track.length;s+=range(9,18)){
  const f=frame(s),side=pick([-1,1]),open=vista(s);
  if(open&&(side*f.rz>-.4||rnd()<.78))continue;
  const sunny=rnd()<.28,offset=side*range(17,57);
  const count=open?1:Math.floor(range(2,6));
  for(let i=0;i<count;i++){
   const x=f.x+offset*f.rx+range(-10,10),z=f.z+offset*f.rz+range(-10,10);
   const h=range(6,16)*(open?.65:1),r=h*(sunny?.113:.184);
   if(!clear(x,z,r))continue;
   const Y=height(x,z);
   if(Y<1.8)continue;
   reserve(x,z,r);local(x,Y,z,0,1);tree(h,r,sunny);
  }
 }
 // Break up the uphill cut with dense patches; keep the south-facing bay open.
 for(let s=720;s<1650;s+=range(6,10)){
  const f=frame(s);
  for(let j=0;j<4;j++){
   const x=f.x+range(18,85),z=f.z-range(14,78);
   if(z>10||height(x,z)<3)continue;
   if(x<390&&z>-135)continue;
   const h=range(6,13),r=h*.18;
   if(!clear(x,z,r))continue;
   reserve(x,z,r);local(x,height(x,z)-.6,z,0,1);tree(h,r,rnd()<.12);
  }
 }
 if(!indices.length)return;
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
 geo.setIndex(indices);geo.computeVertexNormals();
 const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
 mesh.name='Queenstown · village and shelter belts';
 mesh.receiveShadow=true;
 scene.add(mesh);
}
