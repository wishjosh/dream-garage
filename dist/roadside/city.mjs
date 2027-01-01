import * as T from '../vendor/three.module.js';
import {seeded} from '../course-scenery.mjs?v=marina-cups-1';
import {cityLayout,legStart} from '../marina-city/city-plan.mjs?v=marina-cups-1';
import {createKit,loadPlants,paintSheet} from './kit.mjs?v=world-tour-1';
import {addGuides,startGate} from './guides.mjs?v=world-tour-1';
import {garage,mix} from './paint.mjs?v=marina-cups-1';
import {crowd} from './props.mjs?v=english-1';

// Marina City: a street cut through dark towers. A few windows are lit, the ground floors glow, orange lamps
// stand on the wet road and the skyline shows wherever the water opens the view. No shop names anywhere.
export const ACCENT='#35dcff';
const NIGHT={fill:[.05,.065,.12],leaves:[.34,.40,.44],haze:'#141229',windows:1.25,glow:1},DAY={fill:[1.0,1.05,1.15],leaves:[1.0,1.08,.86],haze:'#6d7a8c',windows:.10,glow:.86};

// One face of a tower: dark glass by day, a scatter of lit rooms by night.
function face(ink,w,h,light,{wall,glass,cols,floors,gap=[4,5],lit=.12,warm=.8,band=false,seed=1}){
 const r=seeded(seed),cw=w/cols,ch=h/floors;ink.fillStyle=wall;ink.fillRect(0,0,w,h);
 for(let y=0;y<floors;y++){
  const busy=r()<.24?.42:lit*(.4+r()),cool=r()>warm;
  for(let x=0;x<cols;x++){
   ink.fillStyle=mix(glass,.62+r()*.7);const X=x*cw+gap[0]/2,Y=y*ch+gap[1]/2,W=cw-gap[0],H=ch-gap[1];ink.fillRect(X,Y,W,H);
   if(r()<busy){light.fillStyle=cool?mix('#9cc8ff',.45+r()*.5):mix('#ffc070',.4+r()*.6);light.fillRect(X,Y,W,H);light.fillStyle='rgba(0,0,0,.45)';if(r()<.5)light.fillRect(X,Y+H*(.5+r()*.3),W,H*.5);}
  }
  if(band){ink.fillStyle=mix(wall,1.25);ink.fillRect(0,y*ch,w,2);}
 }
 const g=ink.createLinearGradient(0,0,0,h);g.addColorStop(0,'rgba(190,215,240,.20)');g.addColorStop(.5,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.35)');ink.fillStyle=g;ink.fillRect(0,0,w,h);
}
// Twelve metres of ground floor seen through glass: light from the ceiling, shelves, plants and people inside.
function lobby(ink,w,h,light,{tone='#ffbe74',wall='#1d2329',columns=6,seed=1,dim=1,shutters=0,shelves=.5}){
 const r=seeded(seed);ink.fillStyle=wall;ink.fillRect(0,0,w,h);
 const Y=h*.2,H=h*.74;
 for(let i=0;i<columns;i++){
  const X=w*(i+.07)/columns,W=w*.86/columns;
  if(r()<shutters){for(let k=0;k<14;k++){ink.fillStyle=k%2?'#2c343b':'#4a545d';ink.fillRect(X,Y+k*H/14,W,H/14);}continue;}
  const g=ink.createLinearGradient(0,Y,0,Y+H);g.addColorStop(0,'#7e98a5');g.addColorStop(1,'#2e3d46');ink.fillStyle=g;ink.fillRect(X,Y,W,H);
  const k0=dim*(.7+r()*.45),l=light.createLinearGradient(0,Y,0,Y+H);l.addColorStop(0,mix(tone,.75*k0));l.addColorStop(.3,mix(tone,.5*k0));l.addColorStop(1,mix(tone,.16*k0));light.fillStyle=l;light.fillRect(X,Y,W,H);
  light.fillStyle=mix(tone,1.3*dim);for(let k=0;k<3;k++)light.fillRect(X+W*(.14+k*.3),Y+h*.035,W*.13,h*.022);
  light.fillStyle='rgba(10,8,10,.78)';
  if(r()<shelves)for(let y=0;y<3;y++){light.fillRect(X+W*.08,Y+H*(.38+y*.2),W*.84,h*.014);for(let k=0;k<7;k++){const s=h*(.03+r()*.07);light.fillRect(X+W*(.1+k*.115),Y+H*(.38+y*.2)-s,W*.08,s);}}
  else{light.fillRect(X+W*.1,Y+H*.72,W*(.3+r()*.4),H*.28);const x=X+W*(.6+r()*.25),m=h*.33;light.beginPath();light.ellipse(x,Y+H-m*.9,m*.085,m*.11,0,0,7);light.fill();light.beginPath();light.roundRect(x-m*.13,Y+H-m*.78,m*.26,m*.8,m*.1);light.fill();}
  light.fillStyle='rgba(0,0,0,.7)';light.fillRect(X+W*.49,Y,W*.02,H);light.fillRect(X,Y+H*.17,W,h*.014);
 }
 ink.fillStyle='#0f1317';ink.fillRect(0,0,w,h*.17);
}
const tiles={};
const LOOKS=[
 {wall:'#1a222b',glass:'#2f414f',cols:14,floors:26,lit:.10,warm:.75},{wall:'#23211f',glass:'#3b3a3a',cols:9,floors:22,gap:[11,9],lit:.13,warm:.95},
 {wall:'#141c27',glass:'#28415a',cols:22,floors:28,gap:[1.5,7],lit:.08,warm:.45,band:true},{wall:'#2a2c31',glass:'#33424c',cols:11,floors:24,gap:[7,6],lit:.10,warm:.85}];
LOOKS.forEach((look,i)=>{tiles['tower'+i]=[i*256,16,256,480,(a,w,h,l)=>face(a,w,h,l,{...look,seed:i+3})];tiles['side'+i]=[i*256,504,256,360,(a,w,h,l)=>face(a,w,h,l,{...look,floors:Math.round(look.floors*.75),lit:look.lit*.7,seed:i+13})];});
[{tone:'#ffb868',seed:2},{tone:'#ffd9a2',columns:5,seed:3,dim:.85,shelves:.15},{tone:'#7fb2f0',columns:7,seed:4,dim:.5,shelves:0},{tone:'#ffa552',columns:6,seed:5,shutters:.55,dim:.8}].forEach((look,i)=>{tiles['lobby'+i]=[1024,16+i*120,512,112,(a,w,h,l)=>lobby(a,w,h,l,look)];});
tiles.bay=[1024,504,256,160,(a,w,h,l)=>{a.fillStyle='#262c33';a.fillRect(0,0,w,h);garage(a,w*.08,h*.2,w*.84,h*.8,{door:'#6d7881',open:.88});const g=l.createLinearGradient(0,h*.2,0,h);g.addColorStop(0,'#ffe2b4');g.addColorStop(.5,'#d08a45');g.addColorStop(1,'#4a2a14');l.fillStyle=g;l.fillRect(w*.08,h*.3,w*.84,h*.7);l.fillStyle='rgba(8,6,8,.8)';l.fillRect(w*.14,h*.62,w*.2,h*.38);l.fillRect(w*.42,h*.78,w*.26,h*.1);l.fillRect(w*.74,h*.5,w*.12,h*.5);}];
tiles.train=[1024,680,512,64,(a,w,h,l)=>{a.fillStyle='#aeb8bf';a.fillRect(0,0,w,h);a.fillStyle='#1d8fb4';a.fillRect(0,h*.72,w,h*.1);for(let k=0;k<12;k++){a.fillStyle='#26343d';a.fillRect(w*(k+.12)/12,h*.2,w*.063,h*.4);l.fillStyle=k%5===4?'#ffd9a0':'#fff0d2';l.fillRect(w*(k+.12)/12,h*.2,w*.063,h*.4);}}];
tiles.concrete=[1280,504,256,160,(a,w,h)=>{a.fillStyle='#4a4f55';a.fillRect(0,0,w,h);for(let k=1;k<4;k++){a.fillStyle='rgba(0,0,0,.35)';a.fillRect(k*w/4,0,2,h);a.fillRect(0,k*h/4,w,2);}for(let k=0;k<60;k++){a.fillStyle=`rgba(0,0,0,${.05+(k%5)*.03})`;a.fillRect((k*53)%w,(k*31)%h,3+k%9,20+k%30);}}];

// One printed panel used on the gantry and on the pit wall.
tiles.harbour=[32,900,1280,150,(c,w,h,l)=>{
 const sea=c.createLinearGradient(0,0,w,h);sea.addColorStop(0,'#105472');sea.addColorStop(.6,'#073252');sea.addColorStop(1,'#0b7791');
 c.fillStyle=sea;c.fillRect(0,0,w,h);
 for(const pen of [c,l]){
  pen.fillStyle=pen===l?'#778593':'#fff7e9';
  pen.font='900 italic 106px Arial';pen.textAlign='center';
  pen.fillText('MARINA  CITY',w*.5,113);
  for(const d of [0,1])for(let x=0;x<4;x++)for(let y=0;y<3;y++){
   if((x+y)%2===0)pen.fillRect(52+d*(w-246)+x*35+y*6,22+y*35,35,35);
  }
 }
}];

export async function buildCity({scene,track,renderer,turns}){
 const plants=await loadPlants('trees-country.webp'),sheet=paintSheet(1536,tiles,renderer,{lights:true});
 const kit=createKit({scene,track,renderer,plants,cells:4,leaves:DAY.leaves,haze:DAY.haze,range:[120,620],fill:DAY.fill,sheet});
 const {random,spot,moved,box,bar,strip,plant,quad,at,fits}=kit,glows=[],layout=cityLayout(track).filter(o=>
  o.z>=-292 && !(o.z<-245&&o.x+o.w/2>-181&&o.x-o.w/2<-64));
 const glow=(p,u,h,v,color,size,width,{pool=true}={})=>{const [x,y,z]=at(p,u,h,v);glows.push({x,y,z,color,size,width,s:p.s,pool,dx:-p.vx,dz:-p.vz});};
 layout.forEach((o,i)=>{
  const p=spot(o.s,o.side,o.off),look=(i*7+o.group*3)%4,front=-o.d/2,H=o.h,foot=4.5,l=(i*5+o.group)%4;
  // Ground floor, set back under the tower, then the tower and a smaller top.
  box(p,o.w-.7,foot,o.d-1.4,{colour:'#14191e',v:.45});
  const parts=Math.max(1,Math.round((o.w-.6)/12)),width=(o.w-.6)/parts;
  for(let k=0;k<parts;k++){const u=(-(o.w-.6)/2+(k+.5)*width)*o.side,half=width/2*o.side;quad(p,at(p,u-half,0,front+1.08),at(p,u+half,0,front+1.08),at(p,u+half,foot,front+1.08),at(p,u-half,foot,front+1.08),{tile:'lobby'+(k%2?(l+1)%4:l)});}
  for(const e of [-1,1]){const u=e*((o.w-.6)/2+.02),z0=front+1.1,z1=o.d/2-.4;quad(p,at(p,u,0,z0),at(p,u,0,z1),at(p,u,foot,z1),at(p,u,foot,z0),{tile:'lobby'+l});}
  box(p,o.w,.5,o.d,{y:foot,colour:'#1b2026'});
  const step=H>42?.72:1,body=(H-foot)*(H>42?.68:1);
  box(p,o.w,body,o.d,{y:foot+.5,front:'tower'+look,ends:'side'+look,roof:'#14181d'});
  if(H>42){box(p,o.w*step,H-foot-body,o.d*step,{y:foot+.5+body,front:'side'+look,ends:'side'+look,roof:'#14181d'});}
  box(p,o.w*step*.5,2.2,o.d*step*.5,{y:H+.5,colour:'#22282f'});
  // Balconies and recessed sun screens along the hotels facing the bay.
  if((o.group===0&&o.side<0)||i%5===2){
   const stucco=['#ae9d85','#cdc3aa','#9aafaf'][i%3];
   for(let k=0;k<4;k++){
    const u=(k/3-.5)*(o.w-.48);
    box(p,.45,body,1.2,{u,v:front-.44,y:foot+.5,colour:stucco});
   }
   for(let y=foot+.45;y<foot+body-.5;y+=3.25){
    box(p,o.w,.26,1.6,{v:front-.76,y,colour:stucco});
    box(p,o.w,.53,.09,{v:front-1.48,y:y+.24,colour:'#596d71'});
    box(p,o.w,.07,.09,{v:front-1.48,y:y+.89,colour:'#ddd7ce'});
   }
   box(p,o.w,.32,3.6,{v:front-.92,y:3.66,colour:i%2?'#995938':'#1d4f60'});
  }
  // One quiet line of light on some towers: an edge, a crown or the underside of the first floor.
  const kind=i%6,colour=i%4===1?'#ffb46a':i%4===3?'#7f9cff':ACCENT;
  if(kind===0||kind===3)for(const u of kind?[-1]:[-1,1])box(p,.16,body,.16,{u:u*(o.w/2+.02),v:front-.04,y:foot+.5,colour:mix(colour,.7),glow:true});
  if(kind===1||kind===4)box(p,o.w*step+.1,.22,.12,{v:-o.d*step/2-.06,y:H+.2,colour,glow:true});
  box(p,o.w*.94,.1,.12,{v:front-.05,y:foot+.12,colour:l===2?'#9ccfff':'#ffb566',glow:true});
  if(H>50){bar(p,[0,H,0],[0,H+7,0],.18,{colour:'#2a3138'});box(p,.4,.4,.4,{y:H+7,colour:'#ff3b2a',glow:true});}
  if(o.off-o.d/2<19){glow(p,0,2.4,front+.2,l===2?'#7db4ff':'#ffab5c',9,4.6);if(kind===0)glow(p,-o.w/2,7,front,colour,0,1.6,{pool:false});}
 });

 // The kerb: a dark plinth with one thin line of light, the same all round the lap.
 const lap=track.length;
 for(const side of [1,-1])for(let s=0;s<lap;s+=6)strip(s,Math.min(lap,s+4.6),side,[[8.62,.66],[8.62,.75]],{colours:[mix(ACCENT,.72)],glow:true,step:4.6});
 // Street trees and benches on the pavement in front of the towers, and rows of trees by the parks and the bay.
 for(let s=18;s<lap;s+=16)for(const side of [1,-1]){
  const f=spot(s,side,12.1);if(f.z<-289||!fits(f,1,1,11.5)||Math.abs(f.x-300)<16&&f.z>170&&f.z<268)continue;
  const near=layout.some(o=>o.side===side&&Math.abs(o.s-s)<12);
  if(s%32<16){box(f,2.3,.55,1,{colour:'#30363c'});box(f,2.32,.07,1.02,{y:.36,colour:'#ffb566',glow:true});plant(2+(s/16|0)%2,f.x,f.z,2.1,{s:f.s,margin:11,shadow:false,sink:-.45});}
  else if(!near||f.z<-263)plant((s/16|0)%2,f.x,f.z,9+random()*2,{s:f.s,margin:11.4,shadow:false});
 }
 for(const [leg,sides] of [[3,[-1]],[6,[1]],[7,[1]],[8,[1]]])for(const side of sides)for(let s=legStart(track,leg)+8;s<track.turns[leg].s-6;s+=11){
  const p=spot(s,side,18+random()*3);plant(Math.floor(random()*2),p.x,p.z,11+random()*4,{s:p.s,margin:14,shadow:false});
  const q=spot(s+5,side,27+random()*6);plant(Math.floor(random()*2),q.x,q.z,12+random()*4,{s:q.s,margin:18,shadow:false});
  if(Math.floor(s/11)%2){const b=spot(s,side,14);box(b,.24,1.05,.24,{colour:'#2b3238'});box(b,.27,.16,.27,{y:.86,colour:'#ffcf9a',glow:true});glow(b,0,1,0,'#ffb870',2.6,1.4,{pool:false});}
 }
 // Glass pavilions by the park: low, warm and open.
 for(const s of [900,1360,1500,1712])for(const side of [1]){const p=spot(s,side,16.6);if(!fits(p,14,5,12.5))continue;box(p,13,3.6,5,{front:'lobby1',ends:'lobby1'});box(p,15,.35,7,{y:3.6,colour:'#1b2026'});box(p,14.9,.1,.1,{v:-3.5,y:3.72,colour:'#ffb566',glow:true});glow(p,0,2,-2,'#ffb66c',9,5);}

 // The pits, open to the start line, with a gallery of guests above them.
 for(let i=0;i<14;i++){
  const p=spot(-46+i*7.6,-1,19.5);
  box(p,7.6,4.6,6,{front:'bay',ends:'concrete'});
  for(const u of [-3.3,3.3])box(p,.23,4.6,.22,{u,v:-3.13,colour:'#aaa490'});
  box(p,7.5,.68,.2,{v:-3.2,y:3.62,colour:i%3===0?'#9b3520':'#245575'});
  box(p,7.5,.12,.2,{v:-3.2,y:3.46,colour:'#ddddce'});box(p,7.6,.35,8,{y:4.6,colour:'#20262c'});box(p,7.6,.1,.12,{v:-4.05,y:4.72,colour:ACCENT,glow:true});
  box(p,7.55,.92,.08,{v:-3.8,y:4.95,front:'harbour',ends:'concrete'});
  for(const u of [-3.6,3.6])box(p,.18,7.9,.24,{u,v:-3.12,colour:'#e5dac5'});
  box(p,7.6,.25,8.8,{y:7.93,colour:'#c8c2af'});
  box(p,7.6,.36,.1,{v:-4.4,y:7.9,colour:'#245675'});
  crowd(kit,p,{width:7,v:-2.8,y:5.62,full:.8});
  crowd(kit,p,{width:7,v:-1.75,y:5.85,full:.68});
  box(p,7.6,.7,1.05,{y:4.94,v:-2.8,colour:'#444e4d'});
  box(p,7.6,.86,1.15,{y:4.99,v:-1.7,colour:'#696864'});
  if(i%2)glow(p,0,2.2,-3.2,'#ffbf80',10,4.4);
 }

 // The city railway crosses above the street twice.
 const trains=[];
 for(const s of [416,2130]){
  const p=spot(s,1,0),H=7.6,reach=[1,-1].map(side=>{let v=14;while(v<120&&!layout.some(o=>{const q=at(p,0,0,side*v);return Math.abs((q[0]-o.x)*o.tx+(q[2]-o.z)*o.tz)<o.w/2+3&&Math.abs((q[0]-o.x)*o.tz-(q[2]-o.z)*o.tx)<o.d/2;}))v+=2;return side*v;});
  const [a,b]=[reach[1],reach[0]],mid=(a+b)/2,long=b-a;
  box(p,6.4,1.5,long,{v:mid,y:H,front:'concrete',ends:'concrete',roof:'#23282e'});
  for(const u of [-3.2,3.2]){box(p,.2,1,long,{u,v:mid,y:H+1.5,colour:'#333b43'});box(p,.1,.1,long,{u:u*1.03,v:mid,y:H+.2,colour:ACCENT,glow:true});}
  for(let v=Math.ceil(a/14)*14;v<=b;v+=14){if(Math.abs(v)<11.4)continue;box(p,2,H,2,{v,front:'concrete',ends:'concrete'});}
  for(const v of [-11.9,11.9])box(p,2.2,H,1.9,{v,front:'concrete',ends:'concrete'});
  for(let v=-7;v<=7;v+=7)box(p,.5,.12,1.6,{v,y:H-.12,colour:'#ffd9a4',glow:true});
  kit.shadeRoad(s-3.4,s+3.4,{strength:.5});
  trains.push({p,a:a+13,b:b-13,h:H+1.6});
 }
 // Glass bridges between towers that face each other.
 for(const leg of [0,1,4,9]){
  const left=layout.filter(o=>o.group===leg&&o.side>0&&o.h>24),right=layout.filter(o=>o.group===leg&&o.side<0&&o.h>24);let best=null;
  for(const m of left)for(const n of right){const gap=Math.abs(m.s-n.s);if(gap<Math.min(m.w,n.w)*.35&&(!best||gap<best.gap)&&m.s>30)best={gap,s:(m.s+n.s)/2};}
  if(!best)continue;const p=spot(best.s,1,0);
  box(p,4,3.4,28.4,{y:11,front:'lobby1',ends:'lobby1',colour:'#ffffff',roof:'#14181d'});box(p,4.3,.4,28.4,{y:10.7,colour:'#171c21'});box(p,4.3,.4,28.4,{y:14.4,colour:'#171c21'});box(p,.1,.1,28,{u:-2.2,y:10.6,colour:ACCENT,glow:true});
 }

 startGate(kit,{colour:ACCENT,s:0,height:5.85});
 const gantry=spot(0,1,0);
 for(const side of [-1,1]){
  bar(gantry,[0,1.7,side*9.95],[0,5.95,side*6.6],.43,{colour:'#e4dec9'});
  bar(gantry,[0,3.3,side*9.95],[0,5.95,side*8.35],.18,{colour:'#e4dec9'});
  box(gantry,1.22,1.38,3.15,{y:5.84,v:side*8.54,colour:'#d7d9d6'});
 }
 box(gantry,1.32,1.85,13.95,{y:5.7,colour:'#193848'});
 quad(gantry,...[[7,5.72],[-7,5.72],[-7,7.55],[7,7.55]].map(([v,h])=>at(gantry,-.68,h,v)),{tile:'harbour'});
 const guides=addGuides(kit,turns,{colour:ACCENT,off:10.35});
 const done=kit.finish({lift:.082});
 // Trains pass now and then; one mesh for both lines.
 const g=new T.BufferGeometry(),position=[],uv=[],[u0,v0,u1,v1]=sheet.places.train;
 for(const [x,flip] of [[-1.35,1],[1.35,-1]])for(const [i,j] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){position.push(x,j*3,(i-.5)*24*flip);uv.push(i?u1:u0,j?v1:v0);}
 for(const [i,j] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){position.push((i-.5)*2.7,3,(j-.5)*24);uv.push(...[(sheet.places.concrete[0]+sheet.places.concrete[2])/2,(sheet.places.concrete[1]+sheet.places.concrete[3])/2]);}
 g.setAttribute('position',new T.Float32BufferAttribute(position,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
 const coach=new T.MeshLambertMaterial({map:sheet.map,emissiveMap:sheet.lights,emissive:'#ffffff',side:T.DoubleSide}),cars=new T.InstancedMesh(g,coach,trains.length),m=new T.Matrix4();
 cars.name='City trains';cars.frustumCulled=false;done.group.add(cars);let clock=0;
 function tick(dt){clock+=dt;trains.forEach(({p,a,b,h},i)=>{const t=((clock+i*5)%11)/7,v=a+(b-a)*(i?1-t:t);if(t>1)m.makeScale(0,0,0);else{const [x,y,z]=at(p,0,h,v);m.makeRotationY(Math.atan2(p.vx,p.vz)).setPosition(x,y,z);}cars.setMatrixAt(i,m);});cars.instanceMatrix.needsUpdate=true;}
 tick(0);
 function set(night){const mood=night?NIGHT:DAY;kit.light(mood);coach.emissiveIntensity=night?1.2:.1;}
 return {...done,glows,tick,set,stats:{...done.stats,...guides,towers:layout.length,face:'city'}};
}
