import {createKit,loadPlants,paintSheet} from './kit.mjs?v=world-tour-1';
import {addGuides,startGate} from './guides.mjs?v=world-tour-1';
import {bricks,garage,mix,opening,planks,shingles,stones,weather} from './paint.mjs?v=marina-cups-1';
import {flags,hay,stand} from './props.mjs?v=english-1';

// Club Circuit: a country track between avenues of lime trees on a flat morning field. Each opening shows one
// thing: a windmill, tulips, a brick farm. Overhead: two tree tunnels and a brick bridge.
export const ACCENT='#ff9a3c';
const TULIPS=['#b8453c','#d3a445','#bd6484','#cfcabd','#7b4c8c','#c9753a'];
function farm(ink,w,h,seed,door){
 bricks(ink,w,h,'#8a5644',{rows:26,seed});
 for(let i=0;i<4;i++){const x=w*(.07+i*.24);if(i===door)continue;opening(ink,x,h*.24,w*.13,h*.36,{frame:'#f3efe4',lit:(i+seed)%5===0?'#ffd58c':null,panes:[2,3]});ink.fillStyle='#2f6b52';ink.fillRect(x-w*.05,h*.22,w*.036,h*.4);ink.fillRect(x+w*.144,h*.22,w*.036,h*.4);}
 const x=w*(.07+door*.24);ink.fillStyle='#f3efe4';ink.fillRect(x-4,h*.3,w*.13+8,h*.7);ink.fillStyle='#2f6b52';ink.fillRect(x,h*.33,w*.13,h*.67);ink.fillStyle='#f3efe4';ink.fillRect(x+w*.062,h*.33,3,h*.67);
 ink.fillStyle='#e8e0cc';ink.fillRect(0,h*.95,w,h*.05);weather(ink,w,h,{seed});
}
const tiles={
 clock:[772,580,240,240,(i,w,h)=>{
  bricks(i,w,h,'#94533b',{rows:29,seed:22});
  i.translate(w/2,h/2);
  for(const [r,colour] of [[104,'#382e23'],[96,'#aa8545'],[90,'#fcf1d7']]){
   i.fillStyle=colour;i.beginPath();i.arc(0,0,r,0,Math.PI*2);i.fill();
  }
  i.fillStyle='#262f2a';
  for(let j=0;j<12;j++){i.fillRect(-3,-86,6,16);i.rotate(Math.PI/6);}
  for(const a of [1.05,-1.01]){i.save();i.rotate(a);i.fillRect(-4,a>0?-74:-54,8,a>0?82:62);i.restore();}
 }],
 farmA:[0,16,384,176,(i,w,h)=>farm(i,w,h,1,1)],farmB:[384,16,384,176,(i,w,h)=>farm(i,w,h,3,2)],
 brick:[768,16,256,176,(i,w,h)=>{bricks(i,w,h,'#86523f',{rows:24,seed:5});weather(i,w,h,{seed:5});}],
 roof:[0,200,256,184,(i,w,h)=>{shingles(i,w,h,'#94543d',{rows:14,seed:2});weather(i,w,h,{seed:8,foot:.1});}],
 slate:[256,200,256,184,(i,w,h)=>{shingles(i,w,h,'#56616b',{rows:16,seed:4});weather(i,w,h,{seed:9,foot:.1});}],
 barn:[512,200,256,184,(i,w,h)=>{planks(i,w,h,'#3f6b57',{count:20,upright:true,seed:6});i.fillStyle='#ece5d2';i.fillRect(w*.3,h*.26,w*.4,h*.74);i.fillStyle='#345a49';i.fillRect(w*.32,h*.29,w*.36,h*.71);i.strokeStyle='#ece5d2';i.lineWidth=5;for(const x of [.32,.5]){i.beginPath();i.moveTo(w*x,h*.3);i.lineTo(w*(x+.18),h);i.moveTo(w*(x+.18),h*.3);i.lineTo(w*x,h);i.stroke();}weather(i,w,h,{seed:6});}],
 plank:[768,200,256,184,(i,w,h)=>{planks(i,w,h,'#8a6a48',{count:12,seed:7});weather(i,w,h,{seed:7});}],
 bay:[0,392,256,176,(i,w,h)=>{bricks(i,w,h,'#8a5644',{rows:20,seed:11});i.fillStyle='#efe8d8';i.fillRect(0,h*.13,w,h*.09);garage(i,w*.1,h*.27,w*.8,h*.73,{door:'#2f6b52',open:.84});weather(i,w,h,{seed:13,foot:.15});}],
 hedge:[256,392,256,176,(i,w,h)=>{i.fillStyle='#1f3a18';i.fillRect(0,0,w,h);for(let k=0;k<2600;k++){i.fillStyle=['#2f5a22','#437a2d','#5b9239','#1c3414','#366826'][k%5];const x=(k*61.7)%w,y=(k*37.9+(k%7)*11)%h;i.beginPath();i.ellipse(x,y,2+k%4,1.6+k%3,k,0,7);i.fill();}const g=i.createLinearGradient(0,0,0,h);g.addColorStop(0,'rgba(210,230,120,.2)');g.addColorStop(.4,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,10,0,.6)');i.fillStyle=g;i.fillRect(0,0,w,h);}],
 tulip:[512,392,256,176,(i,w,h)=>{i.fillStyle='#8f948c';i.fillRect(0,0,w,h);for(let k=0;k<2200;k++){i.fillStyle=k%6?(k%2?'#ffffff':'#d8d8d8'):'#4d6b45';const x=(k*47.3)%w,y=(k*83.1)%h;i.beginPath();i.ellipse(x,y,3.4,4.6,0,0,7);i.fill();}}],
 hay:[768,392,128,88,(i,w,h)=>{i.fillStyle='#c79a45';i.fillRect(0,0,w,h);for(let k=0;k<500;k++){i.fillStyle=['#e2bd68','#9a7130','#d4ab55'][k%3];i.fillRect((k*31.7)%w,(k*17.3)%h,8+k%9,1.4);}i.fillStyle='#7a5524';i.fillRect(w*.28,0,3,h);i.fillRect(w*.7,0,3,h);}],
 mill:[896,392,128,176,(i,w,h)=>{shingles(i,w,h,'#4c4a40',{rows:16,seed:20});opening(i,w*.36,h*.3,w*.26,h*.14,{frame:'#f4efe2'});opening(i,w*.36,h*.66,w*.26,h*.14,{frame:'#f4efe2'});weather(i,w,h,{seed:20});}],
 stone:[0,576,256,128,(i,w,h)=>{stones(i,w,h,'#a29a88',{seed:12,size:22});weather(i,w,h,{seed:12});}],
 floor:[256,576,256,128,(i,w,h)=>{i.fillStyle='#4d6230';i.fillRect(0,0,w,h);for(let k=0;k<1600;k++){i.fillStyle=['#6d7a3a','#33491f','#7b6b3a','#435a2a'][k%4];i.fillRect((k*37.7)%w,(k*91.3)%h,2+k%4,1+k%3);}}],
 water:[512,576,256,128,(i,w,h)=>{const g=i.createLinearGradient(0,0,0,h);g.addColorStop(0,'#5a86a8');g.addColorStop(1,'#274a5e');i.fillStyle=g;i.fillRect(0,0,w,h);for(let k=0;k<260;k++){i.fillStyle=k%3?'rgba(190,220,235,.28)':'rgba(10,30,40,.3)';i.fillRect((k*53.1)%w,(k*29.7)%h,12+k%22,1.5);}}],
};

export async function buildCountry({scene,track,renderer,turns,view}){
 const plants=await loadPlants('trees-country.webp');
 const kit=createKit({scene,track,renderer,plants,cells:4,leaves:[1.3,1.42,1.05],haze:view.spec.haze,range:[90,560],fill:[.58,.62,.68],sheet:paintSheet(1024,tiles,renderer)});
 const {random,spot,moved,box,gable,bar,tower,strip,bed,plant,grove,fits,quad,at,reach}=kit;
 const LIME=[0,1],BUSH=[2,3];

 // Trees at an even pace on both sides, branches meeting over the road.
 function avenue(s0,s1,{off=12.4,every=7.5,height=17,sides=[1,-1],shade=true}={}){
  for(const side of sides){
   bed(s0,s1,side,[9.4,17],{tile:'floor',wave:3});
   for(let s=s0;s<=s1;s+=every){const p=spot(s+(random()-.5)*.8,side,off+(random()-.5)*.5);plant(LIME[Math.floor(random()*2)],p.x,p.z,height*(.92+random()*.2),{margin:11.6,s:p.s});}
  }
  if(shade)kit.shadeRoad(s0-4,s1+4,{strength:.62,dapple:true});
 }
 const hedge=(s0,s1,side,{off=11.1,h=1.5,deep=1.3}={})=>strip(s0,s1,side,[[off,0],[off+.08,h],[off+deep,h],[off+deep+.05,0]],{tile:'hedge',colours:['#c9c9b8','#d8d6bc','#a9ad9c'],step:6,jitter:.12});
 function house(p,{w=17,d=10,h=4.6,tile='farmA',roof='roof'}={}){
  const q=moved(p,{v:d/2});if(!fits(q,w+2,d+2,13))return false;
  box(q,w,h,d,{front:tile,ends:'brick'});gable(q,w,d,h,d*.55,{tile:roof,colour:'#ffffff',wallTile:'brick',eave:.7});
  for(const u of [-w*.36,w*.36])box(moved(q,{u}),1,2.4,1,{y:h+d*.33,front:'brick'});return true;
 }
 function barn(p,{w=20,d=12,h=5.4}={}){const q=moved(p,{v:d/2});if(!fits(q,w+2,d+2,13))return false;box(q,w,h,d,{front:'barn',ends:'barn'});gable(q,w,d,h,d*.42,{tile:'slate',colour:'#ffffff',wallTile:'plank',eave:.8});return true;}
 const mills=[];
 function mill(p,scale=1){
  if(!fits(p,10*scale,10*scale,16))return;
  tower(p,4.4*scale,4.1*scale,4*scale,{sides:8,colour:'#8d4433'});
  const n=8,h=11*scale,lift=4*scale;
  for(let i=0;i<n;i++){const a=i/n*2*Math.PI,b=(i+1)/n*2*Math.PI,q=(w,r,y)=>at(p,Math.cos(w)*r*scale,y,Math.sin(w)*r*scale);quad(p,q(a,4,lift),q(b,4,lift),q(b,2.5,lift+h),q(a,2.5,lift+h),{tile:'mill'});}
  tower(p,5.6*scale,5.6*scale,.25,{y:lift,sides:16,colour:'#e8e2d2'});
  // Timber braces and a pale guard rail under the sweep of the sails.
  const ring=i=>[Math.cos(i*Math.PI/6)*5.32*scale,Math.sin(i*Math.PI/6)*5.32*scale];
  for(let i=0;i<12;i++){
   const [x,z]=ring(i),[nx,nz]=ring(i+1),top=lift+1.18;
   bar(p,[x*.74,lift-1.7,z*.74],[x,lift,z],.14,{colour:'#493625'});
   bar(p,[x,lift,z],[x,top,z],.09,{colour:'#e2d8c2'});
   bar(p,[x,top,z],[nx,top,nz],.095,{colour:'#ede6d6'});
  }
  tower(p,2.9*scale,.4,2.6*scale,{y:lift+h,sides:8,colour:'#3a3a34'});
  // The sails turn slowly toward the road.
  bar(p,[0,lift+h+.6*scale,-2*scale],[0,lift+h+.6*scale,-5.8*scale],.48*scale,{colour:'#433e30'});
  mills.push({p:moved(p,{v:-5.8*scale,h:lift+h+.6*scale}),r:10.5*scale});
 }
 function tulips(s0,s1,side,[near,far]){
  let i=Math.floor(random()*6);
  for(let v=near;v<far;v+=3.4,i++)bed(s0,s1,side,[v,v+2.7],{tile:'tulip',colour:TULIPS[i%6],h:.34,wave:0});
 }

 // Start: brick pit houses under a red roof, a stand under a canopy.
 for(let i=0;i<8;i++){
  const p=spot(12+i*8,1,18.4);if(fits(p,8,8,13)){box(p,8,4.4,8,{front:'bay',ends:'brick'});gable(p,8.03,8,4.4,3,{tile:'roof',colour:'#ffffff',wallTile:'brick',eave:i===0||i===7?.6:.02});box(moved(p,{v:-6.3}),7.98,.05,4.4,{colour:'#8b8a84'});}
  const q=spot(12+i*8,-1,17.6);if(!fits(q,8,8,12))continue;
  stand(kit,q,{width:8,rows:5,tile:'brick',colour:'#ffffff',seat:'#2f6b52'});
  bar(q,[-3.9,0,2.9],[-3.9,6,2.9],.2,{colour:'#e8e2d2'});quad(q,at(q,-4,5.4,-4.2),at(q,4,5.4,-4.2),at(q,4,6.2,3.4),at(q,-4,6.2,3.4),{tile:'slate'});box(q,8,.35,.12,{v:-4.25,y:5.2,colour:'#e8e2d2'});
 }
 flags(kit,82,122,1,11.4,['#ff8a2a','#f2efe6','#2f6b52']);flags(kit,82,122,-1,11.4,['#ff8a2a','#f2efe6','#2f6b52']);

 for(const side of [1,-1]){hedge(78,214,side);grove(78,220,side,[22,46],{every:11,rows:2,cells:[0,1,2,3],height:[9,14]});}
 house(spot(150,1,22),{tile:'farmA'});barn(spot(182,1,24));house(spot(140,-1,22),{tile:'farmB'});

 // First tunnel of trees.
 avenue(222,430);
 for(const side of [1,-1])grove(222,430,side,[24,60],{every:13,rows:2,cells:[0,1,2,3],height:[10,15]});

 // Tulips and the first mill, seen across an open field.
 for(const side of [1,-1])for(const [a,b] of [[436,556]]){hedge(a,b,side,{h:.8});tulips(a+4,b+90,side,[15,46]);}
 mill(spot(600,1,40),1.15);mill(spot(520,-1,58));house(spot(585,-1,24),{tile:'farmB'});barn(spot(624,-1,26));
 for(const s of [452,470,488])for(const side of [1,-1]){const p=spot(s,side,11.6);if(fits(p,3,1,10.6))hay(kit,p);}
 for(const side of [1,-1])grove(560,670,side,[50,100],{every:9,rows:2,cells:LIME,height:[11,15]});

 // Poplars round the fast left, one side only.
 avenue(660,860,{sides:[-1],height:16,shade:false});hedge(664,860,1,{h:1.1});grove(664,870,1,[15,60],{every:12,rows:3,cells:[0,1,2,3],height:[8,13]});

 // Brick bridge carrying a farm lane.
 {
  const s=905,p=spot(s,1,0),H=6.3;
  for(const side of [1,-1]){const q=spot(s,side,14);box(q,9,H+2.4,8.2,{front:'brick',ends:'brick'});box(q,9.3,.4,8.4,{y:H+2.4,colour:'#d8cfb8'});for(let i=1;i<6;i++){const r=spot(s,side,18+i*4.5);if(fits(r,8,4,13))box(r,8,(H+2)*(1-i/6),4.6,{front:'brick',ends:'brick',roof:'#5b7a38'});}}
  // The arch: a flat brick face whose lower edge is a curve.
  const n=16,R=10;
  for(const u of [-4.5,4.5])for(let i=0;i<n;i++){const v=k=>-R+2*R*k/n,h=k=>H-1.9*(v(k)/R)**2;quad(p,at(p,u,h(i),v(i)),at(p,u,h(i+1),v(i+1)),at(p,u,H+2.4,v(i+1)),at(p,u,H+2.4,v(i)),{tile:'brick'});}
  for(let i=0;i<n;i++){const v=k=>-R+2*R*k/n,h=k=>H-1.9*(v(k)/R)**2;quad(p,at(p,-4.5,h(i),v(i)),at(p,4.5,h(i),v(i)),at(p,4.5,h(i+1),v(i+1)),at(p,-4.5,h(i+1),v(i+1)),{tile:'brick',colour:'#a89a90'});}
  box(p,9,.05,20,{y:H+2.35,colour:'#7d776a'});for(const u of [-4.5,4.5])box(p,.5,.28,20.2,{u,y:H+2.4,colour:'#d8cfb8'});
  // Trapezoidal stone voussoirs trace the arch. The parapet catches the morning light.
  for(let i=0;i<n;i++){
   const edge=(k,outer)=>{
    const v=(k*2/n-1)*(outer?10.46:10);
    return at(p,-4.55,H-1.9*(v/10)**2+(outer?.68:.01),v);
   };
   quad(p,edge(i,false),edge(i+1,false),edge(i+1,true),edge(i,true),{colour:['#bcac8f','#cdbfa9','#afa082'][i%3]});
  }
  for(let v=-10;v<=10;v+=2)box(p,.14,1,.14,{u:-4.45,v,y:H+2.65,colour:'#3c493c'});
  for(const h of [2.98,3.62])box(p,.13,.1,20.1,{u:-4.45,y:H+h,colour:'#3c493c'});
  kit.shadeRoad(s-6,s+6,{strength:.6});
 }
 for(const side of [1,-1]){grove(870,1010,side,[15,52],{every:9,rows:3,cells:[0,1,2,3],height:[8,14]});hedge(926,1010,side,{h:1.2});}

 // Farms along the long back straight, a canal beside it.
 for(const side of [1,-1])hedge(1012,1150,side,{h:.9});
 house(spot(1030,1,16),{tile:'farmA'});barn(spot(1058,1,17));house(spot(1090,1,16),{tile:'farmB'});tower(spot(1072,1,31),2.6,2.6,11,{colour:'#c9ced0',cap:'#7d868c',rise:2});tower(spot(1078,1,33),2.6,2.6,13,{colour:'#c9ced0',cap:'#7d868c',rise:2});
 bed(1010,1160,-1,[15,26],{tile:'water',colour:'#ffffff',h:.04,wave:0});for(const s of [1040,1085,1130])mill(spot(s,-1,40),.85);
 grove(1010,1160,-1,[60,110],{every:8,rows:2,cells:LIME,height:[10,15]});grove(1100,1160,1,[18,50],{every:8,rows:2,cells:[0,1,2,3],height:[9,14]});

 // Second tunnel of trees, the longest.
 avenue(1160,1440,{height:18});for(const side of [1,-1])grove(1160,1440,side,[24,58],{every:12,rows:2,cells:[0,1,2,3],height:[10,15]});

 for(const side of [1,-1]){hedge(1452,1584,side,{h:.8});tulips(1456,1590,side,[15,43]);}
 mill(spot(1560,-1,52),1.1);house(spot(1500,1,48),{tile:'farmB'});grove(1450,1590,-1,[60,110],{every:9,rows:2,cells:LIME,height:[11,15]});
 avenue(1596,1730,{sides:[-1],height:16,shade:false});grove(1590,1740,1,[14,50],{every:9,rows:3,cells:[0,1,2,3],height:[8,13]});hedge(1596,1730,1,{h:1.1});
 for(const side of [1,-1]){
  hedge(1742,1834,side);hedge(1834,1926,side,{h:.72});
  grove(1736,1839,side,[30,60],{every:9,rows:2,cells:[0,1,2,3],height:[10,15]});
  grove(1840,1925,side,[46,74],{every:9,rows:2,cells:LIME,height:[11,18]});
 }
 house(spot(1790,1,15),{tile:'farmA'});barn(spot(1822,1,16));house(spot(1800,-1,15),{tile:'farmB'});flags(kit,1850,1920,1,11,['#ff8a2a','#f2efe6']);flags(kit,1850,1920,-1,11,['#ff8a2a','#f2efe6']);

 // Across the flower fields the mill turns towards the last straight.
 tulips(1840,1922,-1,[14,24]);
 mill(moved(spot(-41,-1,34),{turn:-.91}),1.2);
 // A brick timing house with a long shaded veranda and a copper spire.
 const club=spot(-44,1,21);
 if(fits(club,46,16,12)){
  const cream='#e3dac4',copper='#396c61';
  for(const u of [-10.7,10.7]){
   const wing=moved(club,{u});
   box(wing,16,5.4,9,{front:'farmA',ends:'brick'});
   gable(wing,16,9,5.4,3.6,{tile:'slate',wallTile:'brick',colour:'#eee9de',eave:.54});
   box(wing,16,.28,2.7,{v:-5.7,y:3.6,colour:copper});
   box(wing,16,.26,.16,{v:-7.08,y:3.48,colour:cream});
   for(let x=-7.5;x<=7.5;x+=3)box(wing,.19,3.5,.19,{u:x,v:-6.78,colour:cream});
  }
  box(club,6,10.6,11,{front:'brick',ends:'farmB'});
  box(club,6,6,6,{y:10.6,v:-2.5,front:'clock',ends:'clock'});
  for(const y of [4.7,10.25,16.36])box(club,6.55,.35,6.6,{v:-2.5,y,colour:cream});
  const steeple=moved(club,{v:-2.5});
  tower(steeple,4.18,.55,6,{y:16.7,sides:8,colour:copper});
  tower(steeple,.16,.05,2.5,{y:22.7,sides:6,colour:'#dfb35f'});
 }

 startGate(kit,{colour:ACCENT});
 const guides=addGuides(kit,turns,{colour:ACCENT,skip:s=>s>898&&s<912});
 const done=kit.finish(),turning=await sails(done.group,mills);
 return {...done,tick:turning,stats:{...done.stats,...guides,windmills:mills.length,face:'country'}};
}
// One instanced mesh of sails for all the mills.
async function sails(group,mills){
 const T=await import('../vendor/three.module.js'),position=[],colour=[];
 const add=(pts,c)=>{const k=new T.Color(c);for(const i of [0,1,2,0,2,3]){position.push(...pts[i],0);colour.push(k.r,k.g,k.b);}};
 for(let b=0;b<4;b++){
  const a=b*Math.PI/2,c=Math.cos(a),n=Math.sin(a),q=(x,y)=>[x*c-y*n,x*n+y*c];
  add([q(-.012,0),q(.012,0),q(.012,1),q(-.012,1)],'#efe9da');
  add([q(.012,.2),q(.17,.2),q(.17,1),q(.012,1)],'#cfc6ae');
  for(let i=0;i<=8;i++)add([q(.012,.2+i*.1),q(.17,.2+i*.1),q(.17,.212+i*.1),q(.012,.212+i*.1)],'#6b5a42');
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(position,3));g.setAttribute('color',new T.Float32BufferAttribute(colour,3));
 const mesh=new T.InstancedMesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,color:'#b9b4a8'}),mills.length);mesh.name='Windmill sails';mesh.frustumCulled=false;group.add(mesh);
 let turn=.3;const m=new T.Matrix4(),spin=new T.Matrix4();
 const tick=dt=>{turn+=dt*.55;mills.forEach(({p,r},i)=>{m.makeBasis(new T.Vector3(-p.vz,0,p.vx),new T.Vector3(0,1,0),new T.Vector3(-p.vx,0,-p.vz)).scale(new T.Vector3(r,r,r)).setPosition(p.x,p.y,p.z);mesh.setMatrixAt(i,m.multiply(spin.makeRotationZ(turn+i*.7)));});mesh.instanceMatrix.needsUpdate=true;};
 tick(0);return tick;
}
