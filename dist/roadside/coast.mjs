import * as T from '../vendor/three.module.js';
import {nearestTrack} from '../race-core.mjs?v=marina-cups-1';
import {createKit,loadPlants,loadRocks,paintSheet} from './kit.mjs?v=world-tour-1';
import {addGuides,startGate} from './guides.mjs?v=world-tour-1';
import {bricks,garage,mix,opening,shingles,stones,weather} from './paint.mjs?v=marina-cups-1';
import {crowd,flags,mast,stand} from './props.mjs?v=english-1';
import {deepSky} from '../deep-look.mjs?v=deep-color-1';

// Brake Loop: a corniche at dusk. The sea lies outside the lap, cliffs and white houses inside it.
export const ACCENT='#ff4a3a';
// How far the land reaches out on the sea side: [from, to, metres]. Elsewhere it ends SHORE metres from the road.
const SHORE=23,LAND=[[-90,60,52],[330,480,62],[1660,1870,70]];
export function landReach(s,length){
 let out=SHORE;
 for(const [a,b,reach] of LAND)for(const q of [s,s-length])if(q>a-40&&q<b+40){const t=Math.max(0,Math.min(1,(q-a+40)/40,(b+40-q)/40));out=Math.max(out,SHORE+(reach-SHORE)*t*t*(3-2*t));}
 return out;
}
// Height of the ground. Outside the lap it falls to the sea bed beyond the shore.
export function coastHeight(track,x,z){
 const n=nearestTrack(track,x,z),f=track.frames.length?n:n,d=n.distance;
 if(d<11)return -.05;
 const outside=n.lateral>0,s=n.s;
 if(!outside)return -.05+Math.min(1,(d-11)/26)*(.5+.5*Math.sin(x*.05+z*.03));
 const edge=landReach(s,track.length);
 return d<edge?-.05:-.05-Math.min(9,(d-edge)*.62);
}
const SEA=-3.3;
const tiles={
 white:[0,16,384,176,(i,w,h)=>{i.fillStyle='#efe7d8';i.fillRect(0,0,w,h);for(let k=0;k<5;k++){const x=w*(.05+k*.19),lit=k%2===0;opening(i,x,h*.14,w*.085,h*.24,{frame:'#3f7f9e',lit:lit?'#ffd18a':null,panes:[2,2]});if(k!==2)opening(i,x,h*.58,w*.085,h*.27,{frame:'#3f7f9e',lit:!lit?'#ffc878':null,panes:[2,2]});}i.fillStyle='#2f6b8a';i.beginPath();i.roundRect(w*.43,h*.54,w*.1,h*.46,[w*.05,w*.05,0,0]);i.fill();for(let k=0;k<40;k++){i.fillStyle=k%3?'#b8437a':'#4f7a3a';i.beginPath();i.arc(w*(.36+((k*.37)%1)*.06),h*(.46+((k*.61)%1)*.5),4,0,7);i.fill();}weather(i,w,h,{seed:3,foot:.25});}],
 white2:[384,16,384,176,(i,w,h)=>{i.fillStyle='#e9d9bd';i.fillRect(0,0,w,h);for(let k=0;k<4;k++){const x=w*(.07+k*.24);i.fillStyle='#8c5a3c';i.beginPath();i.roundRect(x-3,h*.5,w*.14+6,h*.5,[w*.07,w*.07,0,0]);i.fill();i.fillStyle=k===1?'#ffcf86':'#2a211d';i.beginPath();i.roundRect(x,h*.53,w*.14,h*.47,[w*.07,w*.07,0,0]);i.fill();opening(i,x+w*.03,h*.13,w*.08,h*.22,{frame:'#a4552f',lit:k%3===0?'#ffd18a':null});}weather(i,w,h,{seed:4,foot:.25});}],
 plaster:[768,16,256,176,(i,w,h)=>{i.fillStyle='#e8decb';i.fillRect(0,0,w,h);opening(i,w*.25,h*.2,w*.16,h*.24,{frame:'#3f7f9e'});opening(i,w*.62,h*.2,w*.16,h*.24,{frame:'#3f7f9e',lit:'#ffd18a'});weather(i,w,h,{seed:5,foot:.3});}],
 roof:[0,200,256,160,(i,w,h)=>{shingles(i,w,h,'#b06040',{rows:13,seed:2});weather(i,w,h,{seed:8,foot:.1});}],
 stone:[256,200,256,160,(i,w,h)=>{stones(i,w,h,'#b7a78e',{seed:12,size:24,mortar:'#6b5f50'});weather(i,w,h,{seed:12,foot:.35});}],
 bay:[512,200,256,160,(i,w,h)=>{i.fillStyle='#efe5d2';i.fillRect(0,0,w,h);i.fillStyle='#b4402c';i.fillRect(0,h*.1,w,h*.07);garage(i,w*.1,h*.25,w*.8,h*.75,{door:'#3f7f9e',open:.86});weather(i,w,h,{seed:13,foot:.15});}],
 concrete:[768,200,256,160,(i,w,h)=>{i.fillStyle='#8a837a';i.fillRect(0,0,w,h);for(let k=1;k<4;k++){i.fillStyle='rgba(0,0,0,.28)';i.fillRect(0,k*h/4,w,2);i.fillRect(k*w/4,0,2,h);}weather(i,w,h,{seed:15,dark:.8,foot:.4});}],
 scrub:[0,368,256,128,(i,w,h)=>{i.fillStyle='#6c6238';i.fillRect(0,0,w,h);for(let k=0;k<1900;k++){i.fillStyle=['#8a7a46','#4d5230','#9c8a50','#5b6236','#a3835a'][k%5];i.fillRect((k*37.7)%w,(k*91.3)%h,1+k%4,1+k%4);}}],
};

function sea(scene,view){
 const g=new T.PlaneGeometry(5200,5200);g.rotateX(-Math.PI/2);
 const time={value:0};
 const material=new T.ShaderMaterial({uniforms:{time,sun:{value:view.sun},haze:{value:new T.Color(view.haze)}},
  vertexShader:'varying vec3 at;void main(){at=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);}',
  fragmentShader:`uniform float time;uniform vec3 sun,haze;varying vec3 at;
   ${deepSky}
   void main(){
    vec3 look=at-cameraPosition;float away=length(look);look/=away;
    // Three trains of small waves; far away they flatten into one sheet.
    float calm=1./(1.+away*.012);vec2 p=at.xz;
    vec2 slope=calm*(vec2(.8,.5)*.16*cos(dot(p,vec2(.8,.5))*.55+time*1.3)+vec2(-.4,.9)*.14*cos(dot(p,vec2(-.4,.9))*.93+time*1.7)+vec2(.95,-.3)*.10*cos(dot(p,vec2(.95,-.3))*1.9+time*2.6));
    vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
    float edge=pow(1.-max(dot(n,-look),0.),4.);
    vec3 back=reflect(look,n);back.y=abs(back.y);
    vec3 toward=normalize(vec3(sun.x,.02,sun.z));float side=max(dot(normalize(vec3(back.x,0.,back.z)),toward),0.);
    vec3 sky=mix(vec3(.16,.26,.42),mix(vec3(.42,.36,.42),vec3(1.,.55,.26),pow(side,3.)),exp(-back.y*4.));
    vec3 c=mix(vec3(.012,.06,.085),sky,.12+.75*edge);
    c+=vec3(1.,.62,.3)*pow(max(dot(back,normalize(sun)),0.),130.)*1.6;
    gl_FragColor=vec4(mix(deepSky(c,0.),haze,.82*smoothstep(260.,1500.,away)),1.);
    #include <colorspace_fragment>
   }`});
 const mesh=new T.Mesh(g,material);mesh.name='Sea';mesh.position.y=SEA;scene.add(mesh);
 return dt=>{time.value+=dt;};
}

export async function buildCoast({scene,track,renderer,turns,sun}){
 const [rocks,plants]=await Promise.all([loadRocks('rocks-coast.glb'),loadPlants('trees-dry.webp')]);
 const haze='#8f6d62',land=(x,z)=>coastHeight(track,x,z);
 const kit=createKit({scene,track,renderer,groundHeight:land,rocks,plants,cells:6,leaves:[1.35,1.05,.8],haze,range:[90,560],rockTint:{all:'#e3c4a6'},rockGain:1.35,fill:[.56,.5,.62],sheet:paintSheet(1024,tiles,renderer)});
 const {random,spot,moved,box,gable,bar,tower,strip,rock,plant,grove,fits,quad,at}=kit,UMBRELLA=[0,1],BUSH=[4,5];
 const water=sea(scene,{sun,haze});

 // White wall along the sea, and the rocks its foot stands on.
 function parapet(s0,s1,side=1){
  strip(s0,s1,side,[[10.4,0],[10.4,.95],[10.95,.95],[10.95,0]],{tile:'plain',colours:['#d9cdb9','#efe6d6','#8f8576'],step:5});
  for(let s=s0+4;s<s1;s+=11){const q=spot(s+random()*4,side,20+random()*5);kit.rock('boulder',q,{size:.45+random()*.5,turn:random()*6,sink:1.1,margin:12});}
 }
 function pines(s0,s1,side,{off=13.6,every=17,height=11}={}){for(let s=s0;s<s1;s+=every){const p=spot(s+(random()-.5)*4,side,off+random()*2.5);plant(UMBRELLA[Math.floor(random()*2)],p.x,p.z,height*(.85+random()*.35),{s:p.s,margin:11.8});}}
 function cliff(s0,s1,side,{off=11.5,tall=1,back=true}={}){
  let k=0;for(let s=s0;s<s1;s+=11,k++){
   const ease=Math.min(1,.5+Math.min(s-s0,s1-s)/26)*tall;
   rock(k%3===1?'blocks':'slab',spot(s,side,off+random()*1.5),{wide:.95+random()*.25,tall:ease*(k%3===1?1.25:.95+random()*.3),deep:.75,turn:(random()-.5)*.34,sink:.8});
   if(back&&k%2===0)rock('slab',spot(s+5,side,off+8),{wide:1.35,tall:ease*1.35,deep:.9,turn:(random()-.5)*.5,sink:.8});
   if(random()<.8){const p=spot(s+random()*9,side,off+9+random()*8);plant(random()<.45?UMBRELLA[0]:BUSH[k%2],p.x,p.z,random()<.4?13+random()*4:9+random()*4,{s,shadow:false,margin:15});}
  }
  for(let s=s0;s<s1;s+=8)rock('boulder',spot(s+random()*4,side,off-.5),{size:.2+random()*.3,turn:random()*6,sink:.3,margin:9.8});
 }
 function house(p,{w=11,d=8,h=5.6,tile='white',flat=false,base=0}={}){
  const q=moved(p,{v:d/2});if(!fits(q,w+1,d+1,12.2))return false;
  if(base)box(q,w+1.6,base,d+1.6,{front:'stone',ends:'stone',roof:'#a8967c'});const r=moved(q,{h:base});
  box(r,w,h,d,{front:tile,ends:'plaster',roof:'#e2d6c2'});
  if(!base&&h>4.5)terrace(r,w,h,d,tile);
  if(flat){box(r,w+.3,.5,d+.3,{y:h,colour:'#efe6d6'});if(random()<.5)tower(moved(r,{u:w*.2}),2,.2,1.9,{y:h+.4,colour:'#3f7f9e',sides:10});}
  else gable(r,w,d,h,d*.27,{tile:'roof',colour:'#ffffff',wall:'#e8decb',eave:.5,across:random()<.3});return true;
 }
 // Recessed terraces, iron rails and striped sun shades catch the low evening sun.
 function terrace(p,w,h,d,tile){
  const rail='#354850',colour=tile==='white'?'#346f88':'#aa482d';
  const front=-d/2,deck=h*.48;
  box(p,w*.88,.17,.94,{v:front-.44,y:deck-.15,colour:'#cbb79d'});
  box(p,w*.88,.08,.07,{v:front-.89,y:deck+.84,colour:rail});
  for(let k=-5;k<=5;k++)box(p,.046,.86,.046,{u:k*w*.084,v:front-.89,y:deck,colour:rail});
  for(const side of [-1,1]){
   const x=side*w*.255;
   box(p,w*.22,.25,.29,{u:x,y:deck+.31,v:front-.73,colour:'#8f4a30'});
   box(p,w*.23,.22,.33,{u:x,y:deck+.53,v:front-.73,colour:'#576531'});
   const point=(i,edge)=>at(p,x+w*(i-3)*.057,deck-.22-edge*.32,front-.03-edge*1.15);
   for(let i=0;i<6;i++)quad(p,point(i,1),point(i+1,1),point(i+1,0),point(i,0),{colour:i%2?colour:'#fbefd4'});
  }
 }
 // Houses climbing in steps from the road.
 function village(s0,s1,side,rows=3){for(let row=0;row<rows;row++)for(let s=s0+row*5;s<s1;s+=14+random()*4)house(spot(s,side,13.4+row*12+random()*1.5),{w:10+random()*3.5,h:5+random()*2,tile:random()<.55?'white':'white2',flat:random()<.5,base:row*3.1});}

 // Start: white garages with red bands and a stand with the sea behind it.
 for(let i=0;i<6;i++){
  const p=spot(6+i*9,1,18.6);if(fits(p,9,8,13)){box(p,9,4.6,8,{front:'bay',ends:'plaster',roof:'#cfc3b0'});box(p,9.05,.35,8.4,{y:4.6,colour:'#b4402c'});box(moved(p,{v:-6.4}),9,.05,4.6,{colour:'#8f887d'});}
  if(i<5){const q=spot(8+i*9,-1,16);if(fits(q,9,6,11.4)){stand(kit,q,{width:9,rows:4,from:-2.4,tile:'stone',colour:'#ffffff',seat:'#3f7f9e'});for(let k=0;k<2;k++)box(q,4.4,.12,5.6,{u:-2.25+k*4.5,y:4.7+(k%2)*.02,colour:k%2?'#efe6d6':'#b4402c'});for(const u of [-4.3,4.3])bar(q,[u,0,2.2],[u,4.7,2.2],.14,{colour:'#efe6d6'});}}
 }
 // Turn one: cliff inside, open sea outside.
 cliff(74,330,-1,{off:11.6,tall:1.05});parapet(66,330);pines(70,320,1,{every:24});
 // First village on its headland, with a white bridge between the houses.
 village(338,476,1,3);cliff(336,480,-1,{off:12.5,tall:.55,back:false});pines(340,480,-1,{off:15,every:20});
 {
  const s=418,p=spot(s,1,0),H=6.5;
  for(const side of [1,-1])box(spot(s,side,11.9),5,H+2.6,3,{front:'plaster',ends:'plaster',colour:'#ffffff',roof:'#efe6d6'});
  const n=14,R=10.4,v=k=>-R+2*R*k/n,h=k=>H-2.2*(v(k)/R)**2;
  for(const u of [-2.2,2.2])for(let i=0;i<n;i++)quad(p,at(p,u,h(i),v(i)),at(p,u,h(i+1),v(i+1)),at(p,u,H+1.7,v(i+1)),at(p,u,H+1.7,v(i)),{colour:'#e3d8c5'});
  for(let i=0;i<n;i++)quad(p,at(p,-2.2,h(i),v(i)),at(p,2.2,h(i),v(i)),at(p,2.2,h(i+1),v(i+1)),at(p,-2.2,h(i+1),v(i+1)),{colour:'#a3988a'});
  for(const u of [-2.2,2.2])box(p,.3,.9,20.8,{u,y:H+1.7,colour:'#efe6d6'});box(p,4.4,.1,20.8,{y:H+1.65,colour:'#b06040'});kit.shadeRoad(s-3,s+3,{strength:.55});
 }
 // The run of lefts: rock on both sides, tight and high.
 cliff(488,772,-1,{off:11.7,tall:1.05});parapet(480,790);pines(486,780,1,{every:21,height:12});
 // Down along the water: sea wall, lamps, a harbour stand of pines.
 parapet(790,1290);for(let s=790;s<1290;s+=34){const p=spot(s,1,11.7);mast(kit,p,{height:7.5,arm:2.2,colour:'#e6dcca'});}
 cliff(860,985,-1,{off:12,tall:.8});pines(985,1090,-1,{off:14,every:13});village(1000,1082,-1,1);cliff(1090,1290,-1,{off:11.7,tall:1});
 // Tunnel through the headland on the long straight.
 {
  const [a,b]=[1380,1470],W=10,H=7.4;
  const arch=[[W,0],[W,3.4],[W-1,5.4],[W-3.6,6.9],[0,H],[-W+3.6,6.9],[-W+1,5.4],[-W,3.4],[-W,0]];
  strip(a,b,1,arch,{tile:'concrete',colours:['#b5aa9c','#8e8478','#6d655c','#57514a','#57514a','#6d655c','#8e8478','#b5aa9c'],step:7,follow:false});
  for(let s=a+5;s<b;s+=9)for(const side of [1,-1]){const p=spot(s,side,W-1.35);box(p,3.4,.16,.3,{y:5.1,colour:'#ffcf8a',glow:true});}
  for(const side of [1,-1])strip(a,b,side,[[W-.06,.95],[W-.06,1.18]],{colours:[ACCENT],glow:true,step:7,follow:false});
  // Portals: a stone face with the arch cut out of it.
  for(const s of [a,b]){
   const p=spot(s,1,0),top=11.5,out=17;
   for(let i=0;i<arch.length-1;i++){const [v0,h0]=arch[i],[v1,h1]=arch[i+1];quad(p,at(p,0,h0,v0),at(p,0,h1,v1),at(p,0,top,v1),at(p,0,top,v0),{tile:'stone'});}
   for(const j of [1,-1])for(let k=0;k<2;k++)quad(p,at(p,0,0,j*(W+k*3.5)),at(p,0,0,j*(W+3.5+k*3.5)),at(p,0,top-k*2.4-2.4,j*(W+3.5+k*3.5)),at(p,0,top-k*2.4,j*(W+k*3.5)),{tile:'stone'});
   box(p,1.3,.7,W*2+1,{y:top-.1,colour:'#d9cdb9'});
  }
  for(let s=a+4;s<b;s+=10)for(const side of [1,-1]){rock('slab',spot(s,side,11.4+random()),{wide:1.15,tall:1.05+random()*.35,deep:.9,turn:(random()-.5)*.3,sink:.6});rock('slab',spot(s+4,side,20),{wide:1.5,tall:1.5,deep:1,turn:(random()-.5)*.5,sink:2});}
  // The hill over the road.
  for(let s=a+7;s<b-3;s+=9)for(const v of [-7,1,8]){const p=spot(s,1,v);rock('blocks',moved(p,{h:H+1.1}),{wide:1.05,tall:1.05+random()*.5,deep:1.4,turn:(random()-.5)*.8,sink:.8,margin:0});}
  for(let i=0;i<16;i++){const p=spot(a+8+random()*(b-a-16),random()<.5?1:-1,13+random()*10);plant(random()<.5?UMBRELLA[i%2]:BUSH[i%2],p.x,p.z,15+random()*4,{s:p.s,shadow:false,margin:11.5});}
  kit.shadeRoad(a-1,b+1,{strength:.72});
 }
 cliff(1296,1376,-1,{off:12,tall:.9});cliff(1300,1376,1,{off:13,tall:.55,back:false});parapet(1476,1640);cliff(1476,1660,-1,{off:12,tall:.8});pines(1480,1640,1,{every:19});
 // The lighthouse on its point, straight ahead for the whole of the long straight.
 {
  const p=spot(1712,1,50);tower(p,7,6.4,2.2,{colour:'#c9b79c',sides:14});
  tower(p,3.6,2.5,21,{y:2.2,bands:['#efe6d6','#c33a2c','#efe6d6','#c33a2c','#efe6d6'],sides:14});tower(p,3.5,3.5,.5,{y:23.2,colour:'#3a3230',sides:14});
  tower(p,1.7,1.7,2.4,{y:23.7,colour:'#ffe2a0',sides:10,glow:true});tower(p,2.2,.2,2,{y:26.1,colour:'#c33a2c',sides:10});
  house(moved(p,{u:13,v:-3}),{w:11,d:7,h:4,tile:'white'});for(let i=0;i<9;i++){const q=moved(p,{u:(random()-.5)*50,v:6+random()*12});kit.rock('boulder',q,{size:.8+random(),turn:random()*6,margin:14});}
 }
 // Fishing village after it.
 village(1742,1872,1,3);cliff(1660,1740,-1,{off:12,tall:.6,back:false});pines(1735,1880,-1,{off:14.5,every:15});for(let s=1745;s<1870;s+=31)mast(kit,spot(s,-1,11.6),{height:7.5,arm:2.2,colour:'#e6dcca'});
 cliff(1884,2010,-1,{off:11.8,tall:1});parapet(1880,2170);pines(1890,2170,1,{every:26});pines(2015,2130,-1,{off:14,every:14});cliff(2130,2205,-1,{off:12,tall:.7});
 flags(kit,2206,2256,-1,11,[ACCENT,'#efe6d6','#3f7f9e']);flags(kit,56,64,-1,11,[ACCENT]);
 // Sailing boats at anchor.
 for(const [s,off] of [[150,90],[196,140],[240,80],[590,95],[660,150],[720,85],[930,95],[1040,140],[1160,90],[1560,120],[1610,85],[1960,95],[2040,150],[2110,100]]){
  const p=spot(s,1,off);if(coastHeight(track,p.x,p.z)>SEA-1)continue;const q={...p,y:SEA};
  box(q,8,1.1,2.4,{colour:'#efe6d6'});box(q,3.4,.8,1.7,{y:1.1,colour:'#b4402c'});bar(q,[0,1,0],[0,11,0],.16,{colour:'#d9cdb9'});quad(q,at(q,.3,2.2,0),at(q,4,2.2,.6),at(q,.3,10.6,0),at(q,.3,10.6,0),{colour:'#efe6d6'});quad(q,at(q,-.3,2.2,0),at(q,-3.4,2.2,.4),at(q,-.3,9.4,0),at(q,-.3,9.4,0),{colour:'#d8c7ae'});
 }
 for(let s=0;s<track.length;s+=9)for(const side of [1,-1]){const p=spot(s+random()*6,side,11.6+random()*5);if(random()<.55)plant(BUSH[Math.floor(random()*2)],p.x,p.z,1.1+random()*1.6,{s:p.s,margin:11.4,shadow:false});}
 // The bell tower stands on the headland just before the line. The open lantern
 // and the dome are visible above the villa roofs from the last turn.
 {
  const p=spot(track.length-34,1,24);
  const chalk='#f0dfc3',limestone='#c6ad88',bronze='#79512c',blue='#306986';
  if(fits(p,10,10,13)){
   box(p,8,2.6,8,{front:'stone',ends:'stone',roof:limestone});
   box(p,6.3,9.1,6.3,{y:2.6,front:'plaster',ends:'plaster',roof:chalk});
   for(const y of [2.6,8.6,11.6,16.4])box(p,7.1,.33,7.1,{y,colour:chalk});
   for(const u of [-2.6,2.6])for(const v of [-2.6,2.6]){
    box(p,.94,4.6,.94,{u,v,y:11.9,colour:chalk});
    box(p,1.28,.3,1.28,{u,v,y:15.9,colour:limestone});
   }
   tower(p,1.45,.8,1.8,{y:12.8,colour:bronze});
   tower(p,.9,.5,.55,{y:14.6,colour:bronze});
   bar(p,[0,15,0],[0,16.5,0],.21,{colour:bronze});
   tower(p,3.16,3.16,1.1,{y:16.7,bands:[blue,chalk,chalk]});
   for(let k=0;k<7;k++){
    const radius=t=>3.13*Math.sqrt(1-(t/7)**2);
    tower(p,radius(k),radius(k+1),.47,{y:17.8+.47*k,colour:blue,sides:16});
   }
   tower(p,.12,.08,1.4,{y:21,colour:bronze,cap:'#f6c66f',rise:.2});
  }
  for(const s of [-67,-52,-17]){
   house(spot(track.length+s,1,15),{w:11,h:s===-52?7.1:5.7,tile:s===-17?'white2':'white'});
  }
  // The opposite road edge remains open between pairs of stone pines.
  for(const s of [-48,-40,-22,-13]){
   const pine=spot(track.length+s,-1,15);
   plant(s%2?0:1,pine.x,pine.z,8+Math.abs(s%5),{s:pine.s});
  }
 }
 // A thin guard rail and a second, lower balcony silhouette on the lighthouse.
 {
  const p=spot(1712,1,50),metal='#433e37';
  const rim=(k,h)=>[Math.sin(k*Math.PI/8)*3.27,h,Math.cos(k*Math.PI/8)*3.27];
  for(let k=0;k<16;k++){
   bar(p,rim(k,23.65),rim(k,24.7),.085,{colour:metal});
   bar(p,rim(k,24.7),rim(k+1,24.7),.11,{colour:metal});
  }
  tower(p,2.9,2.86,.24,{y:21.8,colour:metal});
 }
 // Porticoes and a walkable parapet along the stone bridge.
 for(const sign of [-1,1]){
  const p=spot(418,1,0),u=sign*2.2;
  bar(p,[u,9.18,-10.35],[u,9.18,10.35],.1,{colour:'#354850'});
  for(let i=-8;i<=8;i++)bar(p,[u,8.55,i*1.28],[u,9.18,i*1.28],.08,{colour:'#354850'});
 }
 startGate(kit,{colour:ACCENT,s:3});
 const guides=addGuides(kit,turns,{colour:ACCENT,skip:s=>(s>1370&&s<1480)||(s>412&&s<424)});
 const done=kit.finish({lift:.07});
 return {...done,tick:water,stats:{...done.stats,...guides,face:'coast'}};
}
// The land: a fine mesh from the road out to the sea bed.
export function coastLand(scene,track,grass){
 const position=[],uv=[],index=[],outs=[10.9,14,18,22,25,30,38,50,64,80,100],ins=[10.9,16,24,34],step=6,n=Math.ceil(track.length/step);
 for(const [side,list] of [[1,outs],[-1,ins]]){
  const base=position.length/3;
  for(let i=0;i<=n;i++){
   const f=track.frames[Math.round(i/n*track.frames.length)%track.frames.length];
   for(const v of list){const x=f.x+f.rx*side*v,z=f.z+f.rz*side*v;position.push(x,coastHeight(track,x,z),z);uv.push(x/9,z/9);}
   if(i<n)for(let j=0;j<list.length-1;j++){const a=base+i*list.length+j,b=a+list.length;index.push(a,b,a+1,a+1,b,b+1);}
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(position,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();
 const mesh=new T.Mesh(g,new T.MeshLambertMaterial({map:grass,color:'#ece3c4',emissive:'#4d3928',side:T.DoubleSide}));mesh.name='Coast land';scene.add(mesh);
 // The middle of the lap, a little lower than the edges drawn above.
 const shape=new T.Shape(track.frames.filter((_,i)=>i%4===0).map(f=>new T.Vector2(f.x-f.rx*28,-(f.z-f.rz*28)))),inner=new T.ShapeGeometry(shape);inner.rotateX(-Math.PI/2);
 const at=inner.attributes.position,tex=[];for(let i=0;i<at.count;i++)tex.push(at.getX(i)/9,at.getZ(i)/9);inner.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
 const field=new T.Mesh(inner,mesh.material);field.position.y=-.06;scene.add(field);
}
