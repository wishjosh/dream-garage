import {seeded} from '../course-scenery.mjs?v=marina-cups-1';

// Paint a small set of sprays once, then group them around branching limbs.
// The four tiles share one cutout material and the existing sun shadow pass.
function canopyMap(T){
 const rnd=seeded(22617);
 function surface(n){
  const c=document.createElement('canvas');c.width=c.height=n;
  return c.getContext('2d');
 }
 const g=surface(1024);
 const paints=[
  ['#142b25','#253f2e','#3b5733','#557238','#719141','#9daa51','#bfca68'],
  ['#142821','#29442e','#406133','#5c813d','#7da048','#a5bc5c','#c3d97b'],
  ['#112c2c','#1a3831','#244938','#355d42','#4d7552','#729158','#91ae66'],
  ['#1c3426','#2a472a','#446131','#65803e','#809e41','#a4b951','#c4d56d']
 ];
 for(let tile=0;tile<4;tile++){
  const pine=tile===2,palette=paints[tile];
  g.save();g.translate((tile%2)*512,(tile>>1)*512);
  g.beginPath();g.rect(7,7,498,498);g.clip();
  const brushes=[];
  for(let b=0;b<8;b++){
   const m=surface(128);
   for(let j=0;j<380;j++){
    const t=rnd()*6.283,r=Math.sqrt(rnd())*(46+9*Math.sin(5*t+b));
    const x=64+r*Math.cos(t),y=64+r*Math.sin(t);
    const v=Math.floor((b%4)*.68+(1-y/128)*2.8+rnd()*2-.85);
    m.fillStyle=palette[Math.max(0,Math.min(6,v))];
    m.beginPath();m.ellipse(x,y,3+rnd()*6,pine?1.35:2+rnd()*2.6,rnd()*3,0,6.284);m.fill();
   }
   brushes.push(m.canvas);
  }
  const shoots=[];
  for(let i=0;i<29;i++){
   const angle=i*2.4,d=(.28+.66*Math.sqrt(rnd()))*194;
   const x=256+Math.cos(angle)*d,y=239+Math.sin(angle)*d*(pine?.72:.94);
   const k=256+(x-256)*.37;
   g.strokeStyle=pine?'#453e35':'#504737';g.lineWidth=1+rnd()*2.5;
   g.beginPath();g.moveTo(256,422);g.quadraticCurveTo(k,345,x,y);g.stroke();
   for(let j=0;j<5;j++){
    const a=rnd()*6.284,l=52*rnd();
    shoots.push([x+Math.cos(a)*l,y+Math.sin(a)*l,49+rnd()*63,rnd()]);
   }
  }
  // Paint shaded interior first, then sunlit tips in irregular overlapping groups.
  shoots.sort((a,b)=>b[1]-a[1]);
  for(const [x,y,w,f] of shoots){
   const h=pine?w*.66:w;
   const brightness=Math.min(3,Math.floor((1-y/512)*2.9+f*1.4));
   g.drawImage(brushes[brightness+(rnd()>.5?4:0)],x-w*.5,y-h*.5,w,h);
  }
  g.restore();
 }
 g.fillStyle='#ffffff';g.fillRect(0,0,4,4);
 const map=new T.CanvasTexture(g.canvas);
 map.colorSpace=T.SRGBColorSpace;
 return map;
}

const span=(s,a,b)=>a<=s&&s<=b;
const bridge=s=>span(s,1305,1438)||span(s,2816,2926);
const vista=s=>span(s,997,1225)||span(s,2100,2430)||span(s,3020,3215);
const grove=s=>span(s,1460,1830);
const park=s=>span(s,1830,2640);

// Reserve the sidewalk row independently of distant lots. Protect the open
// views facing the canal, the hall, the three bowls and the finish gantry.
export function songdoPlanting(track,kit,place){
 const rnd=seeded(44037),{frames,length,waterAt,height}=track;
 const at=s=>frames[Math.floor(s/length*frames.length)];
 for(let s=32;s<length-20;s+=18){
  if(bridge(s)||vista(s))continue;
  const f=at(s);
  for(const side of [-1,1]){
   if(rnd()<(park(s)?.48:grove(s)?.33:.13))continue;
   const x=f.x+side*f.rx*11.48,z=f.z+side*f.rz*11.48;
   if(waterAt(x,z))continue;
   const h=grove(s)?6.8+2.6*rnd():9.3+3.4*rnd();
   place(x,f.y+.21,z,h,s,true);
  }
 }
 for(const far of [false,true]){
  for(let s=4;s<length;s+=far?9:7){
   const f=at(s);
   for(const side of [-1,1]){
    if(bridge(s)||rnd()<(far?.21:.14))continue;
    const d=side*(far?37+rnd()*48:16+rnd()*16);
    const x=f.x+d*f.rx,z=f.z+d*f.rz;
    const h=(grove(s)?6.2:7)+rnd()*(grove(s)?4:7),r=h*.31;
    if(!kit.clear(x,z,r)||height(x,z)<.5)continue;
    kit.reserve(x,z,r);
    place(x,height(x,z)-.18,z,h,s,false,far);
   }
  }
 }
}

export function plantSongdo(T,scene,track,kit,beds,texture=canopyMap(T)){
 const rnd=seeded(2859),mat=new T.MeshBasicMaterial({
  map:texture,vertexColors:true,alphaTest:.45,side:T.DoubleSide,toneMapped:false
 });
 const color=new T.Color();
 const sets=Array.from({length:8},()=>({xyz:[],rgb:[],uv:[],indices:[]}));
 let batch,shade;
 const use=s=>batch=sets[Math.floor(s/track.length*sets.length)];
 function point(x,y,z,u,v,light){
  batch.xyz.push(x,y,z);batch.uv.push(u,v);
  batch.rgb.push(shade.r*light,shade.g*light,shade.b*light);
 }
 function join(a,b,c,d){
  batch.indices.push(a,b,c,c,d,a);
 }
 // Tapered limbs with bark facets. Each joint is perpendicular to its segment.
 function wood(a,b,r,t,n=4){
  const i=batch.xyz.length/3;
  const axis=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
  const u=new T.Vector3(axis.y,-axis.x,0).normalize(),v=new T.Vector3().crossVectors(axis,u);
  for(let j=0;j<n;j++){
   const c=Math.cos(j*6.283185/n),s=Math.sin(j*6.283185/n);
   const dx=u.x*c+v.x*s,dy=u.y*c+v.y*s,dz=u.z*c+v.z*s;
   const l=.68-.32*dx-.13*dz;
   point(a[0]+r*dx,a[1]+r*dy,a[2]+r*dz,.002,.998,l*.82);
   point(b[0]+t*dx,b[1]+t*dy,b[2]+t*dz,.002,.998,l);
   const k=i+j*2,next=i+(j+1)%n*2;join(k,next,next+1,k+1);
  }
 }
 // Each spray stays fixed in world space, including in the finish camera.
 function spray(x,y,z,w,h,a,tile,light,tilt){
  const dx=Math.cos(a)*w/2,dz=Math.sin(a)*w/2;
  const i=batch.xyz.length/3,u=(tile%2)*.5+.006,v=.506-(tile>>1)*.5;
  const sy=h/2,ox=-Math.sin(a)*tilt,oz=Math.cos(a)*tilt;
  point(x-dx-ox,y-sy,z-dz-oz,u,v,.52*light);
  point(x+dx-ox,y-sy,z+dz-oz,u+.488,v,.58*light);
  point(x+dx+ox,y+sy,z+dz+oz,u+.488,v+.488,1.11*light);
  point(x-dx+ox,y+sy,z-dz+oz,u,v+.488,1.28*light);
  join(i,i+1,i+2,i+3);
 }
 function plant(x,y,z,h,s,near,far=false){
  use(s);
  const pine=grove(s)&&rnd()<(near?.95:.71);
  const phase=rnd()*6.28,lean=h*(pine?.115:.028),radius=h*(pine?.34:park(s)?.39:.318);
  const vx=Math.cos(phase)*lean,vz=Math.sin(phase)*lean;
  const foot=[x,y-.5,z],fork=[x+vx,y+h*.32,z+vz],tip=[x-vx*.33,y+h*.78,z-vz*.33];
  const bark=pine?0x765340:0x66584d;
  shade=color.setHex(bark);
  if(far)wood(foot,tip,h*.019,h*.005,3);
  else{
   wood(foot,fork,h*.023,h*.015,near?6:4);
   wood(fork,tip,h*.016,h*.005);
  }
  const hue=pine?0xf3fff4:[0xe7faf9,0xfff2dd,0xe2f6dc,0xffe6bf,0xd4e8ef][Math.floor(rnd()*5)];
  if(far){
   shade=color.setHex(hue);
   for(let j=0;j<2;j++)spray(x,y+h*.655,z,2.22*radius,h*.85,phase+j*1.571,pine?2:j,1,0);
   return;
  }
  if(!near&&park(s)){
   shade=color.setHex(0xf7f2d2);
   for(let i=-1;i<=1;i++){
    const dx=x+i*1.32*Math.cos(phase),dz=z+i*1.32*Math.sin(phase);
    spray(dx,y+.44,dz,2.7,1.7,phase,3,1,.24);
    spray(dx,y+.42,dz,2.2,1.6,phase+1.57,3,.9,-.33);
   }
  }
  const count=near?7:5;
  for(let j=0;j<count;j++){
   const q=j/(count-1),a=phase+j*2.4;
   const d=radius*(.64+rnd()*.27)*Math.sqrt(1-q);
   const cx=x+vx*(.75-q)+Math.cos(a)*d,cz=z+vz*(.75-q)+Math.sin(a)*d;
   const cy=y+h*((pine?.47:.54)+.32*q+.065*rnd());
   const bend=h*.037*Math.cos(phase+j*6.21);
   const mid=[cx*.61+fork[0]*.39+bend,cy-(pine?.05:.12)*h,cz*.61+fork[2]*.39-bend];
   const start=fork.map((f,k)=>f+(tip[k]-f)*q*.81);
   shade=color.setHex(bark);
   if(near){
    wood(start,mid,h*.0085,h*.005,4);
    wood(mid,[cx,cy,cz],h*.0055,h*.0015,3);
    if(j<4)wood(mid,[cx-Math.sin(a)*h*.088,cy+h*.03,cz+Math.cos(a)*h*.088],h*.0037,h*.001,3);
   }else wood(start,[cx,cy,cz],h*.008,h*.001,3);
   shade=color.setHex(hue);
   const w=radius*(1.29+rnd()*.52),height=pine?h*.315:h*.474;
   const tile=pine?2:j%2;
   spray(cx,cy,cz,w,height,a+.65,tile,.81+.33*q,w*.13);
   if(near||j%2===0)spray(cx,cy,cz,w*.95,height,a+2.23,pine?2:1-tile,.87+.25*q,-w*.18);
  }
 }
 songdoPlanting(track,kit,plant);
 const gardenRnd=seeded(2858);
 for(const [s,x,y,z,tx,tz,w,kind] of beds){
  if(kind){
   use(s);
   if(kind==='avenue'){
    shade=color.setHex(0x675a4e);
    wood([x,y-1,z],[x,y+w*.77,z],.18,.06);
    shade=color.setHex(0xe5edc8);
    for(let i=0;i<3;i++){
     spray(x,y+w*.69,z,w*.86,w*.86,i*2.094,i%2,1,.65);
    }
    continue;
   }
   const angle=Math.atan2(tz,tx),n=Math.max(3,Math.ceil(w/(kind==='base'?1.23:1.03)));
   const pine=kind==='pine',patch=kind==='edge';
   for(let k=0;k<n;k++){
    const offset=((k+.5)/n-.5)*w,dx=x+offset*tx,dz=z+offset*tz;
    const crown=(pine?.62:patch?.85:kind==='base'?1.47:1.04)*(.65+.48*gardenRnd()+.24*Math.cos(k*1.15));
    const colorway=pine?0xb4dbbb:patch?0xebeeab:0xd5eda6;
    shade=color.setHex(k%4===0?0xa5d8b9:colorway);
    spray(dx,y+crown*.4,dz,1.78,crown,angle,3,1,.18);
    if(k%2===0)spray(dx,y+crown*.32,dz,1.23,crown*.96,angle+1.6,3,.97,-.16);
   }
   continue;
  }
  use(s);shade=color.setHex(rnd()<.6?0xe7f5dd:0xffe6b8);
  const axis=Math.atan2(tz,tx);
  for(let k=-3;k<=3;k++){
   const h=.61+rnd()*.46,dx=x+k*tx*.91,dz=z+k*tz*.91;
   spray(dx,y+h*.38,dz,1.74,h,axis,3,1,.21);
   spray(dx,y+h*.37,dz,1.2,h,axis+1.46,3,.84,-.24);
  }
 }
 for(const {xyz,rgb,uv,indices} of sets){
  if(!indices.length)continue;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  const mesh=new T.Mesh(geo,mat);
  mesh.name='Songdo • canopy and gardens';mesh.castShadow=true;
  scene.add(mesh);
 }
}
