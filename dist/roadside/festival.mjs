import {createKit,loadPlants,loadRocks,paintSheet} from './kit.mjs?v=world-tour-1';
import {addGuides,startGate} from './guides.mjs?v=world-tour-1';
import {mix,weather} from './paint.mjs?v=marina-cups-1';
import {crowd,flags,floodlight,lights} from './props.mjs?v=english-1';

// Drift Park: an evening festival on the savanna. Container walls hug the bends, rock hills and umbrella trees
// stand against the sunset, lamps and strings of light carry the road through the dusk.
export const ACCENT='#ff6a1f';
const BOXES=['#a5452c','#2f5d6b','#b57a2e','#4a4f58','#6b3a57','#3f5a48'];
const tiles={
 long:[0,16,384,160,(i,w,h)=>{for(let k=0;k<44;k++){const x=k*w/44,g=i.createLinearGradient(x,0,x+w/44,0);g.addColorStop(0,'#8a8a8a');g.addColorStop(.3,'#ffffff');g.addColorStop(.6,'#e4e4e4');g.addColorStop(1,'#777777');i.fillStyle=g;i.fillRect(x,0,w/44+1,h);}
  i.fillStyle='#9a9a9a';i.fillRect(0,0,w,h*.05);i.fillRect(0,h*.95,w,h*.05);i.fillRect(0,0,w*.014,h);i.fillRect(w*.986,0,w*.014,h);
  for(let k=0;k<70;k++){i.fillStyle=`rgba(70,34,16,${.1+.3*((k*.37)%1)})`;const x=(k*71.3)%w;i.fillRect(x,h*((k*.23)%.8),2+k%4,10+k%40);}weather(i,w,h,{seed:3,foot:.5});}],
 end:[384,16,160,160,(i,w,h)=>{i.fillStyle='#d8d8d8';i.fillRect(0,0,w,h);for(const x of [.06,.53]){i.fillStyle='#f4f4f4';i.fillRect(w*x,h*.06,w*.41,h*.88);for(let k=0;k<5;k++){i.fillStyle='#b4b4b4';i.fillRect(w*x,h*(.1+k*.18),w*.41,h*.06);}}i.fillStyle='#6f6f6f';for(const x of [.2,.36,.62,.78])i.fillRect(w*x,h*.04,w*.022,h*.92);weather(i,w,h,{seed:4,foot:.5});}],
 stall:[544,16,256,160,(i,w,h)=>{i.fillStyle='#2a1d1a';i.fillRect(0,0,w,h);const g=i.createRadialGradient(w/2,h*.3,8,w/2,h*.45,w*.55);g.addColorStop(0,'#ffd48a');g.addColorStop(.5,'#c9762f');g.addColorStop(1,'#3a2018');i.fillStyle=g;i.fillRect(w*.05,h*.12,w*.9,h*.5);
  for(let k=0;k<16;k++){i.fillStyle=['#5b2a1c','#e8c079','#7f3b22','#d9a050'][k%4];i.fillRect(w*(.08+k*.053),h*(.34+(k%3)*.03),w*.035,h*.14);}for(const x of [.3,.62]){i.fillStyle='#1c1210';i.beginPath();i.arc(w*x,h*.34,h*.075,0,7);i.fill();i.fillRect(w*x-h*.1,h*.4,h*.2,h*.22);}
  i.fillStyle='#74452a';i.fillRect(0,h*.62,w,h*.38);for(let k=0;k<9;k++){i.fillStyle='rgba(0,0,0,.4)';i.fillRect(k*w/9,h*.62,2,h*.38);}i.fillStyle='#a2673c';i.fillRect(0,h*.6,w,h*.05);}],
 awning:[800,16,128,96,(i,w,h)=>{for(let k=0;k<8;k++){i.fillStyle=k%2?'#e9ddc6':'#ffffff';i.globalAlpha=1;i.fillRect(k*w/8,0,w/8+1,h);if(k%2===0){i.fillStyle='#b9b9b9';i.fillRect(k*w/8,0,w/8,h);}}}],
 paint:[0,184,384,160,(i,w,h)=>{tiles.long[4](i,w,h);i.globalAlpha=.85;const c=['#ff8a2a','#1c1f26','#f4e9d4','#7a2f8f'];for(let k=0;k<6;k++){i.fillStyle=c[k%4];i.beginPath();i.moveTo(w*(k*.17-.05),h);i.lineTo(w*(k*.17+.1),h);i.lineTo(w*(k*.17+.3),0);i.lineTo(w*(k*.17+.15),0);i.fill();}i.globalAlpha=.28;for(let k=0;k<44;k++){i.fillStyle='#000';i.fillRect(k*w/44,0,w/110,h);}i.globalAlpha=1;weather(i,w,h,{seed:6,foot:.5});}],
 dirt:[384,184,256,160,(i,w,h)=>{i.fillStyle='#8d6743';i.fillRect(0,0,w,h);for(let k=0;k<1500;k++){i.fillStyle=['#a57a50','#6f4e33','#b58c5c','#7c5a3a'][k%4];i.fillRect((k*37.7)%w,(k*91.3)%h,1+k%4,1+k%3);}}],
 tyre:[640,184,128,96,(i,w,h)=>{i.fillStyle='#0d0e10';i.fillRect(0,0,w,h);for(let y=0;y<4;y++)for(let x=0;x<3;x++){i.fillStyle=(x+y)%5===0?'#c9c2b4':'#2c2f34';i.beginPath();i.roundRect(x*w/3+2,y*h/4+1.5,w/3-4,h/4-3,6);i.fill();i.fillStyle='rgba(0,0,0,.35)';i.fillRect(x*w/3+2,y*h/4+h*.16,w/3-4,3);}}],
 screen:[768,184,256,144,(i,w,h)=>{const g=i.createLinearGradient(0,0,w,h);g.addColorStop(0,'#ff9a3c');g.addColorStop(.5,'#c2307a');g.addColorStop(1,'#3a1c66');i.fillStyle=g;i.fillRect(0,0,w,h);i.strokeStyle='#ffe3b8';i.lineWidth=9;i.beginPath();i.arc(w*.42,h*.95,h*.55,3.4,5.9);i.stroke();i.strokeStyle='#1a0f26';i.lineWidth=5;i.beginPath();i.arc(w*.42,h*.95,h*.68,3.4,5.8);i.stroke();i.fillStyle='#1a0f26';i.save();i.translate(w*.68,h*.42);i.rotate(.5);i.beginPath();i.roundRect(-30,-10,60,20,7);i.fill();i.beginPath();i.roundRect(-16,-20,30,14,6);i.fill();i.restore();}],
 grass:[0,352,256,128,(i,w,h)=>{i.fillStyle='#7d6a3c';i.fillRect(0,0,w,h);for(let k=0;k<1800;k++){i.fillStyle=['#a58d4e','#5d5230','#b79d59','#6e6238'][k%4];i.fillRect((k*37.7)%w,(k*91.3)%h,1+k%2,3+k%5);}}],
};

export async function buildFestival({scene,track,renderer,turns,view}){
 const [rocks,plants]=await Promise.all([loadRocks('rocks-canyon.glb'),loadPlants('trees-dry.webp')]);
 const kit=createKit({scene,track,renderer,rocks,plants,cells:6,leaves:[1.25,1.0,.72],haze:view.spec.haze,range:[90,520],rockTint:{all:'#b9aa9c'},rockGain:1.15,fill:[.62,.52,.62],sheet:paintSheet(1024,tiles,renderer)});
 const {random,spot,moved,box,bar,strip,bed,rock,plant,grove,fits,quad,at,tower}=kit,UMBRELLA=[0,1],BUSH=[4,5],pick=a=>a[Math.floor(random()*a.length)];

 // Shipping containers end to end along the road, some stacked, people sitting on the lower ones.
 function containers(s0,s1,side,{off=12.2,stack=.45,people=.5}={}){
  for(let s=s0+3.2;s<s1;s+=6.35){
   const p=spot(s,side,off+random()*.25);if(!fits(p,6.2,2.5,10.4))continue;
   const art=random()<.24;box(p,6.1,2.55,2.44,{front:art?'paint':'long',ends:'end',colour:art?'#ffffff':pick(BOXES),roof:'#55504c'});
   if(random()<stack){const q=moved(p,{h:2.58,u:(random()-.5)*1.2,turn:(random()-.5)*.06});box(q,6.1,2.55,2.44,{front:random()<.2?'paint':'long',ends:'end',colour:pick(BOXES),roof:'#55504c'});if(random()<people*.5)crowd(kit,q,{width:5.6,y:2.55,full:.5});}
   else if(random()<people)crowd(kit,p,{width:5.6,y:2.58,full:.6});
  }
 }
 const tyres=(s0,s1,side,off=10.7)=>strip(s0,s1,side,[[off,0],[off,1.05],[off+.85,1.05]],{tile:'tyre',colours:['#ffffff','#777777'],step:3});
 const savanna=(s0,s1,side,near=16,far=80)=>{grove(s0,s1,side,[near,far],{every:26,rows:3,cells:UMBRELLA,height:[10,15],shadow:true,shade:[.8,1.05]});grove(s0,s1,side,[near-3,near+34],{every:9,rows:2,cells:BUSH,height:[2,4.4]});};
 function kopje(s,side,off,size=1){ // a pile of great boulders
  for(const [u,v,k,n,t] of [[0,0,1.15,'blocks',0],[-9,3,.8,'ledge',.3],[10,4,.9,'blocks',-.4],[2,8,1.35,'blocks',.2],[-3,-3,1.1,'boulder',.8],[7,-3,.9,'boulder',2]])rock(n,moved(spot(s,side,off),{u:u*size,v:v*size}),{size:k*size*(n==='ledge'?.62:1),turn:t+(random()-.5)*.3,sink:.9,margin:10.6});
  for(let i=0;i<3;i++){const q=moved(spot(s,side,off+5),{u:(random()-.5)*26*size,v:random()*12});plant(pick(UMBRELLA),q.x,q.z,9+random()*5,{s});}
 }
 function stall(p,colour){
  if(!fits(p,5,3,11))return;box(p,4.6,2.7,2.8,{front:'stall',ends:'long',colour:'#ffffff',roof:'#3a2c28'});
  quad(p,at(p,-2.5,2.45,-2.7),at(p,2.5,2.45,-2.7),at(p,2.5,3.2,-1.3),at(p,-2.5,3.2,-1.3),{tile:'awning',colour});box(p,4.6,.08,.08,{v:-1.5,y:2.5,colour:'#ffcf86',glow:true});
 }
 function tent(p,r,colour){if(!fits(p,2*r,2*r,12))return;tower(p,r,r*.96,2.3,{sides:12,colour:'#d9c9ac'});for(let i=0;i<12;i++){const q=(k,R,h)=>at(p,Math.cos(k/12*6.2832)*R,h,Math.sin(k/12*6.2832)*R);quad(p,q(i,r*1.08,2.2),q(i+1,r*1.08,2.2),q(i+1,.15,2.3+r*.85),q(i,.15,2.3+r*.85),{colour:i%2?colour:'#e8dabd'});}bar(p,[0,2.3+r*.85,0],[0,4+r*.85,0],.1);quad(p,at(p,0,4+r*.85,0),at(p,1.3,3.7+r*.85,.3),at(p,1.3,3.7+r*.85,.3),at(p,0,3.2+r*.85,0),{colour:ACCENT});}

 // Start: garages made of containers and a double row of spectators, under strings of lamps.
 for(let i=0;i<9;i++){
  const p=spot(10+i*7,1,17.4),q=spot(10+i*7,-1,15.4);
  if(fits(p,7,8,12)){box(moved(p,{v:-1.4}),7,.05,10,{colour:'#4c4744'});
   if(i%3!==2){for(const h of [0])box(p,6.7,3,6,{front:'stall',ends:'end',colour:'#ffffff'});box(moved(p,{h:3.05}),6.2,2.55,2.5,{v:-1.2,front:random()<.4?'paint':'long',ends:'end',colour:pick(BOXES)});}
   else{for(const h of [0,2.58])box(moved(p,{h}),6.2,2.55,2.5,{front:'long',ends:'end',colour:pick(BOXES)});crowd(kit,p,{width:5.8,y:5.15});}}
  if(fits(q,7,6,11)){for(let k=0;k<3;k++){box(moved(q,{v:k*2.5}),6.2,.7+k*1.35,2.44,{front:'long',ends:'end',colour:BOXES[(i+k)%6]});crowd(kit,q,{width:6,v:k*2.5-.5,y:.72+k*1.35});crowd(kit,q,{width:6,v:k*2.5+.5,y:.72+k*1.35,full:.5});}}
 }
 for(const s of [18,34,50,66]){const p=spot(s,1,0);for(const v of [-10.4,10.4])bar(p,[0,0,v],[0,8.4,v],.16,{colour:'#2b2526'});lights(kit,p,[0,8.3,-10.4],[0,8.3,10.4],{sag:.55,count:16,colours:['#ffd08a','#ff9a4a','#ffe6bd']});}
 kopje(112,1,17,.8);containers(84,150,-1);

 // The big right-hander: a full ring of containers on its outside.
 tyres(166,400,1);containers(150,404,1,{off:13.6,stack:.6,people:.8});savanna(150,410,-1,15);kopje(300,-1,18,.9);
 for(const s of [190,245,300,355]){const p=spot(s,1,18.5);if(fits(p,3,3,14))floodlight(kit,p,{height:17,across:5});}

 // Festival ground on the outside of the left.
 tyres(436,590,-1);
 for(const [i,s] of [444,452,460,468,492,500,508,516,540,548,556].entries())stall(spot(s,-1,15.4),['#c8562c','#8a3f6e','#d79a35'][i%3]);
 for(const [s,r,c] of [[478,6,'#c8562c'],[528,7,'#8a3f6e'],[575,5.5,'#d79a35']])tent(spot(s,-1,30),r,c);
 {const p=spot(505,-1,34);if(fits(p,20,8,16)){box(p,18,1.6,8,{colour:'#241d22'});box(p,14,7.6,.5,{v:2.6,y:2.4,colour:'#120e14'});const q=(u,h)=>at(p,u*p.side,h,2.3);quad(p,q(-6.6,2.9),q(6.6,2.9),q(6.6,9.5),q(-6.6,9.5),{tile:'screen'});for(const u of [-8.6,8.6]){box(p,1.8,8,1.8,{u,y:1.6,colour:'#17131a'});for(let k=0;k<5;k++)box(p,1.3,1,.1,{u,v:-.98,y:2+k*1.45,colour:'#3a3340'});}}}
 for(let s=440;s<590;s+=18){const p=spot(s,-1,12.6);bar(p,[0,0,0],[0,5.6,0],.12,{colour:'#2b2526'});lights(kit,p,[0,5.5,0],[18,5.5,0],{sag:.8,count:12});}
 savanna(430,600,1,16);kopje(520,1,20);

 // Gate of stacked containers: one across the road on two towers.
 {
  const s=648,p=spot(s,1,0);
  for(const side of [1,-1]){const q=spot(s,side,11.7);for(const [k,c] of [[0,0],[1,3],[2,1]])box(moved(q,{h:k*2.58}),6.1,2.55,2.44,{front:k===1?'paint':'long',ends:'end',colour:k===1?'#ffffff':BOXES[c]});}
  for(const u of [-1.3,1.3])box(moved(p,{u}),2.44,2.6,25.5,{y:7.75,front:'long',ends:'long',colour:u<0?'#8a3b26':'#2f5d6b'});
  for(const h of [7.86,10.1])box(p,.1,.1,20,{u:-2.6,y:h,colour:ACCENT,glow:true});
  crowd(kit,moved({...p,ux:p.vx,uz:p.vz,vx:p.ux,vz:p.uz},{}),{width:18,y:10.36,full:.6});
  kit.shadeRoad(s-5,s+5,{strength:.5});
 }
 for(const side of [1,-1])savanna(596,820,side,15,95);
 kopje(620,-1,17,.9);kopje(700,1,18,1);kopje(745,-1,19,1.05);
 flags(kit,760,808,1,11,[ACCENT,'#e8dabd','#7a3a68']);flags(kit,760,808,-1,11,[ACCENT,'#e8dabd','#7a3a68']);

 // The long right: spectators on containers, then rock on both sides.
 tyres(818,1060,1);containers(820,960,1,{off:13.6,stack:.55,people:.8});kopje(990,1,18.5);kopje(1030,1,18);savanna(820,1060,-1,14);kopje(930,-1,17,.85);
 for(const s of [840,900]){const p=spot(s,1,18.5);if(fits(p,3,3,14))floodlight(kit,p,{height:17,across:5});}
 // Two fast bends through the rocks.
 for(let s=1072;s<1180;s+=22){const side=(s/22|0)%2?1:-1;kopje(s,side,17,.85);rock('rubble',spot(s+8,-side,11.4),{size:.8,turn:random()*6});}
 for(const side of [1,-1])savanna(1070,1330,side,24,90);
 tyres(1184,1290,-1);containers(1186,1290,-1,{off:13.4,stack:.5,people:.6});kopje(1240,1,18);
 tyres(1326,1480,1);containers(1328,1476,1,{off:13.4,stack:.6,people:.7});savanna(1330,1480,-1,15);
 for(const s of [1350,1440]){const p=spot(s,1,18.5);if(fits(p,3,3,14))floodlight(kit,p,{height:17,across:5});}

 // The dark straight: lamp strings all the way, trees against the sky.
 for(let s=1510;s<1770;s+=20){const p=spot(s,1,0);for(const v of [-10.6,10.6])bar(p,[0,0,v],[0,8.2,v],.14,{colour:'#2b2526'});lights(kit,p,[0,8.1,-10.6],[0,8.1,10.6],{sag:.6,count:14,colours:['#ffd08a','#ff9a4a','#ffe6bd']});}
 for(const side of [1,-1])savanna(1490,1800,side,14,100);kopje(1560,1,18);kopje(1640,-1,19,1.1);kopje(1730,1,18,.9);
 tyres(1796,1990,1);containers(1800,1986,1,{off:13.6,stack:.55,people:.8});savanna(1800,2000,-1,15);for(const s of [1830,1890,1950]){const p=spot(s,1,18.5);if(fits(p,3,3,14))floodlight(kit,p,{height:17,across:5});}
 for(const side of [1,-1]){flags(kit,2010,2112,side,11.2,[ACCENT,'#e8dabd','#7a3a68']);savanna(2000,2118,side,17,70);}
 for(const side of [1,-1])for(let s=70;s<2110;s+=150)bed(s,s+110,side,[10.2,13+random()*6],{tile:'dirt',wave:4,h:.025});

 // A fairground wheel beside the paddock. Both rims, spokes and gondolas
 // share the same roadside batches, including the lamps along the circumference.
 {
  const p=moved(spot(89,1,40),{turn:.32});
  const steel='#433f45',ivory='#d5bea4',amber='#ffae59',rose='#ea557d';
  const rim=(k,r,u)=>[u,18+r*Math.cos(k*Math.PI/24),r*Math.sin(k*Math.PI/24)];
  if(fits(p,13,34,13)){
   box(p,12,.9,22,{front:'long',colour:'#544646'});
   for(const side of [-1,1]){
    const u=side*1.35;
    for(const v of [-8,8])bar(p,[side*4.5,.9,v],[u,18,0],.56,{colour:steel});
    bar(p,[side*4,4,-6.6],[side*4,4,6.6],.3,{colour:steel});
    for(let k=0;k<48;k++){
     bar(p,rim(k,14,u),rim(k+1,14,u),.19,{colour:ivory});
     bar(p,rim(k,13.55,u),rim(k+1,13.55,u),.1,{colour:k%12<6?amber:rose,glow:true});
     if(k%3===0)bar(p,[u,18,0],rim(k,14,u),.075,{colour:ivory});
    }
   }
   bar(p,[-2,18,0],[2,18,0],1.5,{colour:steel});
   for(let k=0;k<48;k+=3){
    const [,y,v]=rim(k,14,0);
    bar(p,rim(k,14,-1.35),rim(k,14,1.35),.12,{colour:steel});
    const q=moved(p,{h:y-2.34,v});
    box(q,2.25,.84,1.85,{colour:k%2?'#a33b22':'#66314c'});
    box(q,2.1,1.04,1.7,{y:.84,colour:'#261f27'});
    box(q,2.36,.16,1.92,{y:1.88,glow:true,colour:k%2?amber:rose});
    bar(q,[0,2,0],[0,2.36,0],.18,{colour:steel});
   }
  }
 }

 // Low, backlit fabric peaks over the paddock stands. Keep the trusses
 // outside the spectator rows, with the front edge raised for a clear view.
 for(let k=0;k<3;k++){
  const p=spot(17+k*21,-1,18),colour=k%2?'#be5529':'#993863';
  if(!fits(p,21,12,10.7))continue;
  for(const u of [-10,10]){
   bar(p,[u,0,5.2],[u,8.6,5.2],.25,{colour:'#312b30'});
   bar(p,[u,6.9,5.2],[u,8.6,-5.2],.22,{colour:'#47383b'});
   bar(p,[u,8.6,-5.2],[u,8.6,5.2],.14,{colour:'#47383b'});
  }
  const corner=n=>at(p,n<2?-10:10,8.6,n===0||n===3?-5.2:5.2);
  const top=at(p,0,12.8,0);
  for(let n=0;n<4;n++)quad(p,corner(n),corner((n+1)%4),top,top,{colour:n%2?colour:'#dfc398'});
  bar(p,[-10,8.52,-5.2],[10,8.52,-5.2],.14,{glow:true,colour:'#ffd083'});
 }

 // Balloon envelopes seen against the horizon beyond the two long approaches.
 // Their profile and the vertical gores are built from rings in world space.
 function balloon(p,altitude,r,colour){
  const q=moved(p,{h:altitude});
  const profile=[[.14,.24],[.33,.51],[.8,1.09],[.98,1.55],[1,1.87],[.91,2.21],[.72,2.45],[.43,2.6],[0,2.65]];
  const node=(i,k)=>{
   const [radius,h]=profile[i],a=k*Math.PI/10;
   return at(q,r*radius*Math.sin(a),r*h,r*radius*Math.cos(a));
  };
  for(let i=0;i<profile.length-1;i++)for(let k=0;k<20;k++){
   quad(q,node(i,k),node(i,k+1),node(i+1,k+1),node(i+1,k),
    {colour:i===3?'#e4b65e':k%4<2?colour:'#ebd4ae'});
  }
  box(q,r*.21,r*.15,r*.21,{y:-r*.15,colour:'#563523'});
  for(const sign of [-1,1])bar(q,[0,0,sign*r*.095],[0,r*.25,sign*r*.14],.08,{colour:'#36242a'});
 }
 balloon(spot(157,1,78),26,8.5,'#b74328');
 balloon(spot(202,-1,29),42,6.5,'#693450');
 balloon(spot(1925,1,104),36,8,'#a9353e');

 // Amber outlines on the overhead walkway and lighting truss of the outdoor stage.
 for(const [s,side,off,span,y] of [[505,-1,34,8.9,10.3],[648,1,0,11.7,11.4]]){
  const p=spot(s,side,off);
  const pt=(x,h)=>s===505?[x,h,0]:[-2.54,h,x];
  const steel='#423439';
  for(const x of [-span,span])bar(p,pt(x,s===505?1.6:10.3),pt(x,y+.6),.2,{colour:steel});
  for(const h of [y,y+.6])bar(p,pt(-span,h),pt(span,h),.105,{colour:steel});
  for(let k=0;k<22;k++){
   const x=(k/11-1)*span;
   bar(p,pt(x,y+(k%2)*.6),pt(x+span/11,y+((k+1)%2)*.6),.06,{colour:'#c8aa84'});
  }
 }
 startGate(kit,{colour:ACCENT});
 const guides=addGuides(kit,turns,{colour:ACCENT,off:10.35,skip:s=>s>640&&s<656});
 const done=kit.finish();
 return {...done,stats:{...done.stats,...guides,face:'festival'}};
}
