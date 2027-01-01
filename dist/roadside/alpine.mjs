import {createKit,loadPlants,loadRocks,paintSheet} from './kit.mjs?v=world-tour-1';
import {addGuides,startGate} from './guides.mjs?v=world-tour-1';
import {crowd} from './props.mjs?v=english-1';
import {garage,mix,opening,planks,shingles,stones,weather} from './paint.mjs?v=marina-cups-1';

// Rhythm Link: a mountain road at noon. Fir forest and rock walls close in on the bends, then let go over a
// village. Overhead: a gallery against falling rock, a covered wooden bridge and a cable car.
export const ACCENT='#4fd8ff';
const WOOD='#6d4227',DARK='#3d2618';

function chalet(ink,w,h,seed){
 stones(ink,w,h,'#8d8a80',{seed,size:22});
 ink.save();ink.beginPath();ink.rect(0,0,w,h*.42);ink.clip();planks(ink,w,h*.42,WOOD,{count:9,seed});ink.restore();
 ink.fillStyle='#e3dac6';ink.fillRect(0,h*.42,w,h*.34);weather(ink,w,h*.8,{seed,foot:0});
 for(let i=0;i<4;i++){
  const x=w*(.09+i*.235);
  opening(ink,x,h*.12,w*.11,h*.17,{frame:'#d9c8a4',lit:i===seed%4?'#ffcf80':null});
  if(i!==2){opening(ink,x,h*.5,w*.11,h*.17,{frame:'#f0ead9'});ink.fillStyle='#2f5b46';ink.fillRect(x-w*.055,h*.49,w*.036,h*.19);ink.fillRect(x+w*.128,h*.49,w*.036,h*.19);}
 }
 ink.fillStyle=DARK;ink.fillRect(w*.545,h*.56,w*.13,h*.44);ink.fillStyle='#8a5b35';ink.fillRect(w*.56,h*.58,w*.1,h*.42);
 // A balcony with flowers right across the front.
 ink.fillStyle='rgba(0,0,0,.5)';ink.fillRect(0,h*.415,w,h*.05);ink.fillStyle=mix(WOOD,1.15);ink.fillRect(0,h*.33,w,h*.022);ink.fillRect(0,h*.4,w,h*.022);
 for(let x=0;x<w;x+=w/34){ink.fillStyle=mix(WOOD,.9);ink.fillRect(x,h*.34,w/62,h*.07);}
 for(let i=0;i<60;i++){ink.fillStyle=['#c8372f','#e0584a','#2f5c33','#386b3a'][i%4];ink.fillRect(w*(.04+i*.0155),h*(.375+(i*7%5)*.004),w*.014,h*.024);}
 weather(ink,w,h,{seed:seed+4});
}
const tiles={
 chaletA:[0,16,384,240,(i,w,h)=>chalet(i,w,h,1)],chaletB:[384,16,384,240,(i,w,h)=>chalet(i,w,h,3)],
 side:[768,16,256,240,(i,w,h)=>{stones(i,w,h,'#8d8a80',{seed:5,size:22});planks(i,w,h*.76,WOOD,{count:15,seed:6});opening(i,w*.2,h*.2,w*.18,h*.2);opening(i,w*.62,h*.2,w*.18,h*.2);weather(i,w,h,{seed:3});}],
 roof:[0,256,256,192,(i,w,h)=>{shingles(i,w,h,'#7d6555',{rows:15,seed:2});weather(i,w,h,{seed:8,foot:.1});}],
 plank:[256,256,256,192,(i,w,h)=>{planks(i,w,h,WOOD,{count:13,seed:9});weather(i,w,h,{seed:9});}],
 upright:[512,256,256,192,(i,w,h)=>{planks(i,w,h,'#5b3a26',{count:18,upright:true,seed:10});weather(i,w,h,{seed:10,foot:.5});}],
 stone:[768,256,256,192,(i,w,h)=>{stones(i,w,h,'#85857d',{seed:12,size:26});weather(i,w,h,{seed:12,foot:.4});}],
 bay:[0,448,256,192,(i,w,h)=>{planks(i,w,h,'#74492c',{count:12,seed:13});i.fillStyle=DARK;i.fillRect(0,h*.2,w,h*.05);garage(i,w*.11,h*.27,w*.78,h*.73,{door:'#8f6a48',open:.86});weather(i,w,h,{seed:13,foot:.15});}],
 concrete:[256,448,256,192,(i,w,h)=>{i.fillStyle='#74777a';i.fillRect(0,0,w,h);for(let k=1;k<4;k++){i.fillStyle='rgba(0,0,0,.28)';i.fillRect(0,k*h/4,w,2);i.fillRect(k*w/4,0,2,h);}weather(i,w,h,{seed:15,dark:.8,foot:.5});}],
 church:[512,448,256,192,(i,w,h)=>{i.fillStyle='#e8e2d4';i.fillRect(0,0,w,h);for(let k=0;k<3;k++)opening(i,w*(.16+k*.27),h*.24,w*.1,h*.42,{panes:[2,4],frame:'#a89c86'});weather(i,w,h,{seed:17,dark:.5});}],
 floor:[896,448,128,192,(i,w,h)=>{i.fillStyle='#5d5a34';i.fillRect(0,0,w,h);for(let k=0;k<1400;k++){i.fillStyle=['#7a6a40','#3e4a26','#8a7c48','#4c6030'][k%4];const x=(k*37.7)%w,y=(k*91.3)%h;i.fillRect(x,y,1+k%5,1+k%3);}}],
 log:[768,448,128,128,(i,w,h)=>{i.fillStyle='#20140d';i.fillRect(0,0,w,h);for(let y=0;y<5;y++)for(let x=0;x<5;x++){const X=(x+.5+(y%2)*.4)*w/5.2,Y=(y+.5)*h/5,r=w*.092;i.fillStyle=mix('#b98a58',.8+((x*3+y*7)%5)*.08);i.beginPath();i.arc(X,Y,r,0,7);i.fill();i.strokeStyle='#6a4526';i.lineWidth=2;i.beginPath();i.arc(X,Y,r*.55,0,7);i.stroke();i.beginPath();i.arc(X,Y,r,0,7);i.stroke();}}],
};

export async function buildAlpine({scene,track,renderer,turns,view}){
 const [rocks,plants]=await Promise.all([loadRocks('rocks-alpine.glb'),loadPlants('trees-alpine.webp')]);
 const kit=createKit({scene,track,renderer,rocks,plants,cells:4,leaves:[1.35,1.6,1.4],haze:view.spec.haze,range:[90,560],rockTint:{all:'#c9d0d6'},sheet:paintSheet(1024,tiles,renderer)});
 const {random,spot,moved,box,gable,bar,tower,strip,bed,rock,plant,grove,fits}=kit;
 const FIR=[0,1,2];

 function house(p,{w=14,d=10,h=6,tile='chaletA',across=false}={}){
  const q=moved(p,{v:d/2});if(!fits(q,w+2,d+2,13))return false;
  box(q,w,h,d,{front:tile,ends:'side',roof:'#4c3a2e'});gable(q,w,d,h,across?w*.3:d*.36,{tile:'roof',colour:'#ffffff',wallTile:'plank',eave:1.5,across});
  // Timber balconies project beyond the flat plaster. Flower boxes face the road.
  const v=-d/2-.76,y=h*.56;
  box(q,w*.97,.23,1.59,{v,y,colour:DARK});
  box(q,w*.97,.13,.16,{v:v-.73,y:y+1,colour:WOOD});
  for(let i=-4;i<=4;i++)box(q,.12,.9,.13,{v:v-.73,u:i*w*.117,y:y+.2,colour:WOOD});
  for(const sign of [-1,1]){
   const u=sign*w*.29;
   box(q,w*.25,.36,.44,{u,v:v-.88,y:y+.32,front:'plank'});
   box(q,w*.24,.16,.38,{u,v:v-.88,y:y+.68,colour:'#39521d'});
   for(let i=-2;i<=2;i++)box(q,.42,.16,.23,{u:u+i*.5,v:v-1.02,y:y+.78,colour:i%2?'#c22529':'#df6451'});
   bar(q,[u,y-1,-d/2],[u,y,v-.47],.14,{colour:DARK});
  }
  box(moved(q,{u:w*.25,v:d*.1}),1,2.2,1,{y:h+d*.2,colour:'#8a857b',front:'stone'});return true;
 }
 // A wall of rock slabs along the road, firs standing on its top.
 function cliff(s0,s1,side,{off=11.4,tall=1,every=11}={}){
  let k=0;
  for(let s=s0;s<s1;s+=every,k++){
   const ease=Math.min(1,.5+Math.min(s-s0,s1-s)/24),size=(.92+random()*.3)*ease*tall,p=spot(s,side,off+random()*1.4);
   rock(k%3===1?'ledge':'slab',p,{wide:.86+random()*.18,tall:k%3===1?size*1.5:size*.78,deep:.8,turn:(random()-.5)*.3,sink:1.2});
   if(k%2===0)rock('slab',spot(s+4,side,off+9+random()*4),{wide:1.2,tall:size*1.12,deep:1,turn:(random()-.5)*.5,sink:1});
   for(let i=0;i<2;i++){const q=spot(s+random()*every,side,off+11+random()*9);plant(FIR[Math.floor(random()*3)],q.x,q.z,17+random()*9,{shadow:false,shade:.86,s});}
  }
  for(let s=s0+3;s<s1;s+=7)rock(random()<.5?'stone-a':'stone-b',spot(s,side,off-.4),{size:.35+random()*.4,turn:random()*6,sink:.3,margin:9.9});
 }
 const forest=(s0,s1,side,near=13.5)=>{bed(s0,s1,side,[Math.max(9.4,near-7),near+24],{tile:'floor'});grove(s0,s1,side,[near,near+26],{every:7.5,rows:3,cells:FIR,height:[13,21],shadow:false});};

 // Snow stakes: the same step all the way round, so speed can be read from them.
 for(let s=6;s<track.length;s+=12)for(const side of [1,-1]){const p=spot(s,side,9.75);if(!fits(p,0,0,9.6))continue;box(p,.1,2.1,.1,{colour:'#d8dde0'});for(const h of [.75,1.55])box(p,.13,.36,.13,{y:h,colour:'#e8542a'});}

 // Start: a long timber pit house and a wooden terrace under a roof.
 for(let i=0;i<8;i++){
  const p=spot(12+i*8,1,18.2);if(!fits(p,8,8,13))continue;
  box(p,8,4.2,8,{front:'bay',ends:'plank'});gable(p,8.05,8,4.2,2.6,{tile:'roof',wallTile:'plank',eave:i===0||i===7?.8:.02});
  box(p,8,.5,.3,{v:-4.7,y:3.6,colour:'#4b2f1e'});box(moved(p,{u:0,v:-6.2}),7.9,.06,4,{colour:'#7d7a74'});
  const t=spot(12+i*8,-1,17);
  for(let row=0;row<4;row++)box(t,8,.45+row*.62,1.15,{v:-2.6+row*1.15,front:'plank'});
  for(let row=0;row<4;row++)crowd(kit,t,{width:7.6,v:-2.6+row*1.15,y:.45+row*.62});
  for(const u of [-3.9,3.9])bar(t,[u,0,2.6],[u,4.6,2.6],.22,{colour:DARK});
  kit.quad(t,kit.at(t,-4,4.1,-3.4),kit.at(t,4,4.1,-3.4),kit.at(t,4,5.2,3.4),kit.at(t,-4,5.2,3.4),{tile:'roof'});
 }
 for(const [s,side,off] of [[98,1,14],[120,1,15],[143,1,14],[104,-1,15],[128,-1,14],[152,-1,16],[2262,1,15],[2240,-1,15],[2215,1,16],[2190,-1,15]])
  house(spot(s,side,off),{tile:random()<.5?'chaletA':'chaletB',w:13+random()*4,h:5.6+random()*1.6,across:random()<.4});
 for(const side of [1,-1]){
  forest(84,190,side,30);forest(2100,2284,side,31);
  grove(0,80,side,[27,48],{every:6,rows:2,cells:FIR,height:[14,22]});
  // An uneven second pine ridge leaves gaps to the mountains between the roofs.
  grove(2115,2284,side,[59,88],{every:9,rows:2,cells:FIR,height:[19,31],shade:[.74,.89]});
  strip(2120,2275,side,[[11.4,0],[11.4,.66],[11.92,.66],[11.92,0]],{tile:'stone',step:6,colours:['#cfc6b3','#fff2d9','#aa9c89']});
 }
 // A second span of the cable railway crosses the village on the way to the pass.
 // Keep both cabins above the track clearance even at the lowest point of the rope.
 {
  const mid=spot(-34,1,0),steel='#6e7a7a',iron='#2b343a';
  const rope=v=>13+6*(v/28)**2;
  for(const sign of [-1,1]){
   const t=spot(-34,sign,28);
   if(!fits(t,7,4,13))continue;
   for(const u of [-2,2]){
    bar(t,[u,0,0],[u*.32,18.4,0],.46,{colour:steel});
    for(let y=0;y<16;y+=4){
     const a=u*(1-y*.037),b=u*(1-(y+4)*.037);
     bar(t,[a,y,0],[-b,y+4,0],.14,{colour:iron});
    }
   }
   box(t,7.3,.53,1.45,{y:18.4,colour:steel});
  }
  for(const u of [-2.8,2.8]){
   for(let v=-28;v<28;v+=4)bar(mid,[u,rope(v),v],[u,rope(v+4),v+4],.09,{colour:iron});
   const v=u<0?-4:12,top=rope(v),c=moved(mid,{u,v,h:top-4.25});
   bar(c,[0,2.55,0],[0,4.25,0],.17,{colour:iron});
   box(c,.32,.26,1.55,{y:4.15,colour:iron});
   box(c,2.8,.24,3.5,{colour:iron});
   box(c,3.1,.82,3.8,{y:.23,colour:'#c43524'});
   box(c,3,1.3,3.7,{y:1.04,colour:'#223c49'});
   for(const side of [-1,1])for(const offset of [-1.8,0,1.8])box(c,.12,1.32,.13,{u:side*1.5,v:offset,y:1.04,colour:'#f2ddba'});
   box(c,3.16,.23,3.92,{y:2.34,colour:'#de4828'});
   box(c,2.96,.14,3.7,{y:2.57,colour:'#dedacf'});
  }
 }

 // Forest bends.
 for(const side of [1,-1]){forest(196,500,side);strip(200,498,side,[[11.2,0],[11.2,.55],[11.7,.55],[11.7,0]],{colours:['#ffffff','#cfcac0'],tile:'stone',step:7});}
 for(const [s,side] of [[290,1],[300,-1],[412,1],[424,1]]){const p=spot(s,side,12.8);if(fits(p,7,2,11))box(p,7,2.1,1.9,{front:'log',ends:'log',colour:'#ffffff'});}

 // The gallery: rock on one side, daylight between pillars on the other.
 {
  const [a,b]=[506,582],H=6.7;
  cliff(496,724,-1,{off:11.2,tall:1.1});
  strip(a,b,-1,[[10,0],[10,H]],{tile:'concrete',colours:['#8d9296'],step:8});
  strip(a,b,-1,[[10,H],[-10.6,H]],{tile:'concrete',colours:['#5a5f63'],step:8});
  strip(a-1,b+1,-1,[[-11.4,H+.05],[-11.4,H+1.3],[10,H+2.6],[14,H+3.2]],{tile:'concrete',colours:['#a5abae','#70757a','#7a7f74'],step:8});
  for(let s=a;s<=b;s+=6){const p=spot(s,1,10.4);box(p,1,H,1,{front:'concrete',ends:'concrete',colour:'#a1a7aa'});}
  for(let s=a+3;s<b;s+=9)box(spot(s,-1,9.86),2.6,.16,.1,{y:4.6,colour:'#ffe2b0',glow:true});
  for(const s of [a-.6,b+.6]){const p=spot(s,1,0);box(p,.9,1.7,22.4,{y:H,front:'concrete',ends:'concrete',colour:'#b4babd'});}
  for(let s=a;s<b-4;s+=6){
   const p=spot(s,1,10.4);
   bar(p,[0,H-1.9,0],[0,H,-2.55],.5,{colour:'#979a98'});
   bar(p,[0,H-.21,0],[0,H-.21,-20.4],.38,{colour:'#7a8180'});
  }
  kit.shadeRoad(a-2,b+2,{strength:.62});
  forest(500,590,1,24);
 }
 cliff(724,836,-1,{off:12});forest(590,838,1);

 // The village in the open valley.
 for(const [s,side,off] of [[858,1,14],[880,1,17],[905,1,14],[934,1,16],[868,-1,15],[893,-1,14],[948,-1,16],[975,-1,14],[1004,1,15],[1030,-1,15],[1052,1,17]])
  house(spot(s,side,off),{tile:random()<.5?'chaletA':'chaletB',w:12+random()*5,d:9+random()*2,h:5.4+random()*2,across:random()<.45});
 {const p=spot(968,1,25);if(fits(p,20,14,14)){box(p,18,8,9,{front:'church',ends:'church'});gable(p,18,9,8,5.4,{tile:'roof',eave:.5});const t=moved(p,{u:-11.5});box(t,5,19,5,{front:'church',ends:'church'});tower(t,3.9,.05,11,{y:19,sides:4,colour:'#33443f'});box(t,.25,2.4,.25,{y:30,colour:'#e8c46a'});box(t,1.4,.25,.25,{y:31.3,colour:'#e8c46a'});}}
 for(const side of [1,-1]){strip(846,1100,side,[[11.2,0],[11.2,1],[11.9,1],[11.9,0]],{tile:'stone',colours:['#ffffff','#d8d4c8'],step:7});forest(840,1110,side,46);grove(850,1100,side,[24,42],{every:19,rows:1,cells:FIR,height:[10,16],shadow:true});}

 // Rock cutting through the ridge.
 cliff(1112,1356,-1,{off:11.5,tall:1.15});cliff(1130,1352,1,{off:11.8,tall:1});

 // Forest straight with the covered bridge.
 for(const side of [1,-1])forest(1356,1610,side);
 {
  const [a,b]=[1452,1500],H=6.4;
  for(const side of [1,-1]){
   strip(a,b,side,[[10.1,0],[10.1,1.5]],{tile:'upright',colours:['#ffffff'],step:8});
   strip(a,b,side,[[10.1,4.7],[10.1,H]],{tile:'upright',colours:['#ffffff'],step:8});
   strip(a-1.5,b+1.5,side,[[12,H-.7],[0,H+4.6]],{tile:'roof',colours:['#e6dcd2'],step:8});
   for(let s=a;s<=b+.1;s+=4){const p=spot(s,side,10.1);bar(p,[0,0,0],[0,H,0],.42,{colour:'#4a2e1c'});if(s<b){bar(p,[0,1.5,0],[4,4.7,0],.24,{colour:'#6b452a'});bar(p,[4,1.5,0],[0,4.7,0],.24,{colour:'#6b452a'});}bar(p,[0,H,0],[0,H+4.3,-9.6],.26,{colour:'#4a2e1c'});bar(p,[0,H,0],[0,H,-10.1],.3,{colour:'#4a2e1c'});}
  }
  for(const s of [a-.4,b+.4]){const p=spot(s,1,0);for(const j of [1,-1])kit.quad(p,kit.at(p,0,H-.2,j*11),kit.at(p,0,H-.2,0),kit.at(p,0,H+4.4,0),kit.at(p,0,H,j*11),{tile:'upright'});}
  for(let s=a+4;s<b;s+=8)box(spot(s,1,0),.5,.18,1.4,{y:H-.35,colour:'#ffdf9c',glow:true});
  kit.shadeRoad(a-1,b+1,{strength:.6});
 }

 // Under the cable car: two pylons and cabins crossing the bend.
 cliff(1600,1790,-1,{off:12,tall:1.2});forest(1604,1880,1,16);forest(1790,1880,-1);
 {
  const s=1690,ends=[[1,46],[-1,60]].map(([side,off])=>spot(s,side,off)).map(p=>({...p,top:25}));
  for(const p of ends)if(fits(p,3,3,14)){for(const [u,v] of [[-1.6,-1.6],[1.6,-1.6],[1.6,1.6],[-1.6,1.6]])bar(p,[u,0,v],[u*.35,25,v*.35],.35,{colour:'#7c878d'});for(let h=5;h<25;h+=5)box(p,2.6-h*.05,.2,2.6-h*.05,{y:h,colour:'#7c878d'});box(p,1,.6,7,{y:25,colour:'#59646a'});}
  const m=spot(s,1,0);
  for(const du of [-2.6,2.6]){bar(m,[du,25.6,46],[du,17.5,-6],.12,{colour:'#20262a'});bar(m,[du,17.5,-6],[du,25.6,-60],.12,{colour:'#20262a'});}
  for(const [du,v] of [[-2.6,20],[2.6,-24],[-2.6,-46]]){const h=17.5+(v>0?(v+6)/52:(-v-6)/54)*8.1;bar(m,[du,h,v],[du,h-2.2,v],.16,{colour:'#20262a'});box(moved(m,{u:du,v}),3.6,2.4,2.2,{y:h-4.6,colour:'#d8402c'});box(moved(m,{u:du,v}),3.66,.9,2.26,{y:h-3.4,colour:'#1b262e'});}
 }
 cliff(1884,2090,-1,{off:12.2,tall:.95});forest(1880,2100,1);

 startGate(kit,{colour:ACCENT});
 const guides=addGuides(kit,turns,{colour:ACCENT,skip:s=>(s>500&&s<590)||(s>1448&&s<1504)});
 const done=kit.finish();
 return {...done,stats:{...done.stats,...guides,face:'alpine'}};
}
