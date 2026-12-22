import * as T from '../vendor/three.module.js';
import {nearestTrack} from '../race-core.mjs';
import {START_ROWS} from './plan.mjs?v=marina-lap-1';

// The start straight as a harbour shopping street: low shop houses close to both barriers, signs that stand
// out over the pavement, lights strung over the road and a lit edge on the barrier. Low roofs leave the far
// bank in view. Everything is drawn in a handful of batches and glows without real lights.
const ROAD_Z=-280,FRONT=14.2,DEPTH=11;
export const INK={pink:'#ff2f92',cyan:'#22d3ff',gold:'#ffb52e',red:'#ff3b2f',violet:'#9a4dff',green:'#2dff9a'};
// Everyday words, no real shops.
const SHOPS=[
 {name:'TEA HOUSE',mark:'茶',ink:'gold',wall:'#5a3426',floors:3},{name:'NOODLE BAR',mark:'面',ink:'red',wall:'#3d4650',floors:2},
 {name:'JAZZ CLUB',mark:'夜',ink:'violet',wall:'#4b3040',floors:4},{name:'HARBOUR CAFE',mark:'海',ink:'cyan',wall:'#6a5c49',floors:3},
 {name:'NIGHT MARKET',mark:'市',ink:'pink',wall:'#2f3d49',floors:2},{name:'SILK & CO',mark:'絲',ink:'pink',wall:'#6b4a3a',floors:4},
 {name:'RAMEN & RICE',mark:'飯',ink:'red',wall:'#544c45',floors:3},{name:'ARCADE',mark:'樂',ink:'green',wall:'#2c3344',floors:3}];
const CELL=512,COLS=4;

// Two pictures of the same eight fronts: the walls as painted, and only what shines.
function shopFronts(){
 const make=()=>{const c=document.createElement('canvas');c.width=CELL*COLS;c.height=CELL*2;return c;};
 const wall=make(),light=make(),w=wall.getContext('2d'),l=light.getContext('2d');
 l.fillStyle='#000';l.fillRect(0,0,light.width,light.height);
 SHOPS.forEach((shop,i)=>{
  drawFront(w,l,shop,i,i%COLS*CELL,Math.floor(i/COLS)*CELL);
 });
 return [wall,light].map(texture);
}
export function drawFront(w,l,shop,i,ox=0,oy=0){
  const ink=INK[shop.ink],ground=shop.floors===2?200:shop.floors===3?160:128,rise=(CELL-ground)/(shop.floors-1);
  w.fillStyle=shop.paint??shop.wall;w.fillRect(ox,oy,CELL,CELL);
  for(let f=0;f<shop.floors-1;f++){
   const top=oy+f*rise;w.fillStyle='#00000055';w.fillRect(ox,top+rise-10,CELL,10);
   w.fillStyle='#ffffff18';w.fillRect(ox,top,CELL,6);
   // Light from the street climbs the wall, tinted by the shop's own neon.
   const wash=l.createLinearGradient(0,top,0,top+rise);wash.addColorStop(0,'#000');wash.addColorStop(1,shop.wall);
   l.globalAlpha=f===shop.floors-2?.75:.4;l.fillStyle=wash;l.fillRect(ox,top,CELL,rise);l.globalAlpha=1;
   for(let k=0;k<6;k++){
    const x=ox+22+k*80,y=top+rise*.2,h=rise*.58,n=(i*7+f*5+k*11)%10;
    w.fillStyle='#263842';w.fillRect(x-5,y-5,78,h+10);
    const pane=w.createLinearGradient(0,y,0,y+h);pane.addColorStop(0,'#93b0ba');pane.addColorStop(1,'#456776');
    w.fillStyle=pane;w.fillRect(x,y,68,h);w.fillStyle='#354b53';w.fillRect(x+32,y,4,h);w.fillRect(x,y+h*.45,68,3);
    if(n>6)continue;
    const g=l.createLinearGradient(0,y,0,y+h);g.addColorStop(0,n<4?'#ffcf8a':n<6?'#ffe9c8':'#8fc7ff');g.addColorStop(1,n<4?'#c8691f':n<6?'#c99a5c':'#2f6fb8');
    l.fillStyle=g;l.globalAlpha=.35+.09*n;l.fillRect(x,y,68,h);l.globalAlpha=1;
    l.fillStyle='#000';l.fillRect(x+32,y,4,h);l.fillRect(x,y+h*.45,68,3);
   }
  }
  // Shop window, door and the lit name above it.
  const base=oy+CELL-ground,band=ground*.3;
  w.fillStyle='#273941';w.fillRect(ox,base,CELL,ground);
  const dayGlass=w.createLinearGradient(0,base+band,0,oy+CELL);dayGlass.addColorStop(0,'#a9c1c5');dayGlass.addColorStop(.48,'#729aa6');dayGlass.addColorStop(1,'#3e5659');
  w.fillStyle=dayGlass;for(let k=0;k<4;k++)w.fillRect(ox+16+k*122,base+band+12,112,ground-band-30);
  // A recessed entrance and a fine reflected strip on the daytime shop glass.
  const door=ox+16+(i%4)*122;
  w.fillStyle='#233d4d';w.fillRect(door+15,base+band+16,82,ground-band-16);
  w.fillStyle='#72919a';w.fillRect(door+21,base+band+20,70,ground-band-30);
  w.fillStyle='#f9e6bd';w.fillRect(door+72,base+band+33,4,22);
  w.fillStyle='#f4fcff55';for(let k=0;k<4;k++)w.fillRect(ox+16+k*122,base+band+16,112,4);
  const g=l.createLinearGradient(0,base+band,0,oy+CELL);g.addColorStop(0,'#fff0cf');g.addColorStop(.6,'#ffb861');g.addColorStop(1,'#8a4312');
  l.fillStyle=g;for(let k=0;k<4;k++){if(k===i%4)continue;l.fillRect(ox+16+k*122,base+band+12,112,ground-band-30);}
  l.fillStyle='#7a3c12';l.fillRect(ox+16+(i%4)*122+26,base+band+12,60,ground-band-14);
  // Shelves and people-sized shadows break up the bright glass.
  l.fillStyle='#0009';for(let k=0;k<9;k++){const x=ox+24+((k*53+i*31)%460),h=(ground-band)*(.25+.3*((k*7+i)%4)/4);l.fillRect(x,oy+CELL-18-h,14+(k*5)%16,h);}
  l.fillStyle='#120a10';l.fillRect(ox+8,base+4,CELL-16,band);l.strokeStyle=ink;l.lineWidth=5;l.strokeRect(ox+12,base+8,CELL-24,band-8);
  l.shadowColor=ink;l.shadowBlur=14;l.fillStyle='#fff';l.font=`800 ${Math.round(band*.62)}px Arial, sans-serif`;l.textAlign='center';l.textBaseline='middle';
  l.fillText(shop.name,ox+CELL/2,base+4+band*.52,CELL-50);l.shadowBlur=0;
  w.fillStyle=shop.wall;w.fillRect(ox+8,base+4,CELL-16,band);w.strokeStyle='#e1b38f';w.lineWidth=3;w.strokeRect(ox+12,base+8,CELL-24,band-8);
  w.fillStyle='#fff7df';w.textAlign='center';w.textBaseline='middle';w.font=l.font;w.fillText(shop.name,ox+CELL/2,base+4+band*.52,CELL-50);
  // A neon line under the roof.
  l.fillStyle=ink;l.fillRect(ox,oy+4,CELL,7);
}

function texture(canvas){const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;return t;}

// Tall signs that stand out from the walls, one column each.
function bladeSigns(){
 const c=document.createElement('canvas');c.width=1024;c.height=512;const x=c.getContext('2d');
 SHOPS.forEach((shop,i)=>{
  const at=i*128,ink=INK[shop.ink];x.fillStyle=i%2?ink:'#14070f';x.fillRect(at,0,128,512);
  x.strokeStyle=i%2?'#fff':ink;x.lineWidth=9;x.strokeRect(at+8,8,112,496);
  x.fillStyle=i%2?'#fff':ink;x.shadowColor=i%2?'#0008':ink;x.shadowBlur=12;x.textAlign='center';x.textBaseline='middle';
  x.font='800 88px "PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif';x.fillText(shop.mark,at+64,78);
  const word=shop.name.split(' ')[0];x.save();x.translate(at+64,320);x.rotate(Math.PI/2);x.font='800 70px Arial, sans-serif';x.fillText(word,0,4,330);x.restore();x.shadowBlur=0;
 });
 return texture(c);
}

function hoardingPicture(){
 const c=document.createElement('canvas');c.width=1024;c.height=104;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,1024,0);
 g.addColorStop(0,'#5a0f4a');g.addColorStop(.5,'#1a1140');g.addColorStop(1,'#0a3a55');x.fillStyle=g;x.fillRect(0,0,1024,104);
 x.fillStyle='#ffffff14';for(let i=-2;i<22;i++){x.beginPath();x.moveTo(i*50,104);x.lineTo(i*50+24,104);x.lineTo(i*50+76,0);x.lineTo(i*50+52,0);x.fill();}
 x.fillStyle='#fff';x.font='italic 800 60px Arial, sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('MARINA CITY  NIGHT  RACE',512,55,960);
 return texture(c);
}

// Flat pictures collected into one mesh.
function sheet(){
 const position=[],uv=[],normal=[],index=[];
 return{
  // `at` is the middle, `right` the direction the picture reads in.
  add([x,y,z],[rx,rz],w,h,[u0,v0,u1,v1]){
   const n=position.length/3;
   for(const [a,b] of [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]){position.push(x+rx*a*w,y+b*h,z+rz*a*w);normal.push(-rz,0,rx);uv.push(a<0?u0:u1,b<0?v0:v1);}
   index.push(n,n+1,n+2,n,n+2,n+3);
  },
  mesh(material,name){
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(position,3));g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);
   const m=new T.Mesh(g,material);m.name=name;return m;
  }};
}

export function addNightStreet({scene,track,box,mats,renderer}){
 const [walls,lights]=shopFronts(),blades=bladeSigns(),sharp=Math.min(4,renderer.capabilities.getMaxAnisotropy());
 for(const t of [walls,lights,blades])t.anisotropy=sharp;
 const front=new T.MeshLambertMaterial({map:walls,emissiveMap:lights,emissive:'#ffffff',emissiveIntensity:.1});
 const blade=new T.MeshBasicMaterial({map:blades,side:T.DoubleSide});
 const bulbs=[],ink=new T.MeshBasicMaterial();
 function light(w,h,d,x,y,z,color){bulbs.push({w,h,d,x,y,z,color});}
 const hedge=new T.MeshStandardMaterial({color:'#3f6b3a',emissive:'#12301a',emissiveIntensity:1,roughness:1}),lanterns=[];
 const bulb='#ffd79a',wall=new T.MeshStandardMaterial({color:'#3a3f4a',roughness:.9});
 const garage='#e8a35a',hoarding=new T.MeshBasicMaterial({map:hoardingPicture()});
 const fronts=sheet(),signs=sheet(),boards=sheet(),glows=[];
 let n=0;
 for(const {side,from,to} of START_ROWS)for(let x=from;x<to-8;n++){
  // `side` 1 is the driver's right.
  const shop=SHOPS[(n*3+(side>0?0:5))%SHOPS.length],i=SHOPS.indexOf(shop),width=Math.min(14+(n*5)%9,to-x),height=3.6*shop.floors+1.2,z=ROAD_Z+side*FRONT,at=x+width/2;
  box(width-.1,height,DEPTH,at,height/2,z+side*(DEPTH/2+.05),wall);
  // The side wall that faces the cars has lit windows too.
  const beside=SHOPS[(n+3)%SHOPS.length],bi=SHOPS.indexOf(beside),bu=bi%COLS/COLS,bv=1-Math.floor(bi/COLS)*.5,first=x===from;
  if(first)fronts.add([x-.02,height/2,z+side*(DEPTH/2)],[0,1],DEPTH,height,[bu+.002,bv-.498,bu+1/COLS-.002,bv-.002]);
  box(width+.2,.35,.7,at,height+.1,z+side*.1,mats.metal);
  const u=i%COLS/COLS,v=1-Math.floor(i/COLS)*.5;
  fronts.add([at,height/2,z],[-side,0],width,height,[u+.002,v-.498,u+1/COLS-.002,v-.002]);
  // An awning over the window, and the tall sign facing the cars that come up the straight.
  const groundFloor=height*(shop.floors===2?200:shop.floors===3?160:128)/CELL;
  box(width*.8,.1,1.1,at,groundFloor*.68,z-side*.55,wall);
  const tall=Math.min(4.6,height-groundFloor-.6),bx=x+width*.12,foot=groundFloor+.3;
  signs.add([bx,foot+tall/2,z-side*1.15],[0,1],1.35,tall,[i/8+.002,0,(i+1)/8-.002,1]);
  box(.14,tall+.2,1.5,bx+.1,foot+tall/2,z-side*1.15,wall);
  const s=nearestTrack(track,at,ROAD_Z).s??-1;
  glows.push({x:bx-.4,y:foot+tall/2,z:z-side*1.15,color:INK[shop.ink],size:7.5,width:2.4,side:-side,s});
  if(n%2)glows.push({x:at,y:1.9,z:z-side*.3,color:'#ffb861',size:8,width:4.2,side:-side,s});
  x+=width;
 }
 for(const side of [-1,1]){
  // A line of light along the top of the barrier, broken so its speed can be read.
  for(let x=-322;x<184;x+=6)light(4.6,.09,.12,x,.66,ROAD_Z+side*8.62,INK[side>0?'pink':'cyan']);
  for(let x=-340;x<168;x+=9){
   if(Math.abs(x+160)<15||Math.abs(x-80)<15||(side<0&&x>-178&&x<-42))continue;
   box(.22,.95,.22,x,.48,ROAD_Z+side*10.9,mats.metal);light(.24,.1,.24,x,.98,ROAD_Z+side*10.9,bulb);
   if((x+340)%27===0){box(2.4,.6,1,x+4.5,.32,ROAD_Z+side*12.1,mats.stone);box(2.1,.7,.8,x+4.5,.95,ROAD_Z+side*12.1,hedge);light(2.42,.08,.06,x+4.5,.6,ROAD_Z+side*11.58,bulb);}
  }
 }
 // Lights strung across the road, sagging in the middle, with a paper lantern on every third one.
 for(let x=-296,k=0;x<176;x+=29,k++){
  if(Math.abs(x+160)<14||Math.abs(x-80)<14)continue;
  for(let i=0;i<=18;i++){const t=i/9-1,y=9.55-2*(1-t*t);light(.16,.16,.16,x,y,ROAD_Z+t*FRONT,bulb);if(i%3===1)lanterns.push([x,y-.62,ROAD_Z+t*FRONT]);}
 }
 const paper=new T.MeshBasicMaterial({color:'#ff3a22'}),balls=new T.InstancedMesh(new T.SphereGeometry(.46,8,5),paper,lanterns.length),place=new T.Matrix4();
 lanterns.forEach((at,i)=>balls.setMatrixAt(i,place.makeScale(1,.86,1).setPosition(...at)));balls.computeBoundingSphere();balls.name='Paper lanterns';scene.add(balls);
 // The pits: open garages with the lights on, under a line of neon.
 for(let i=0;i<18;i++)light(3.7,3.3,.1,-168+i*6.8,1.85,-310.28,i%5===2?INK.cyan:i%7===4?INK.pink:garage);
 light(131,.22,.16,-110,6.45,-307.4,INK.cyan);light(114,.18,.12,-110,8.7,-313.9,INK.pink);
 for(let x=-165;x<-50;x+=16)glows.push({x,y:2,z:-309,color:'#ffc98a',size:9,width:3.5,side:1,s:nearestTrack(track,x,ROAD_Z).s??-1});
 // Hoardings close the side streets, low enough to keep the far bank in view.
 for(const [x,side] of [[-160,1],[80,1],[80,-1]]){
  boards.add([x,1.75,ROAD_Z+side*12.95],[-side,0],26.6,2.7,[0,0,1,1]);
  light(27,.12,.16,x,3.35,ROAD_Z+side*12.95,INK.gold);
 }
 const boxes=new T.InstancedMesh(new T.BoxGeometry(1,1,1),ink,bulbs.length),colour=new T.Color();
 bulbs.forEach(({w,h,d,x,y,z,color},i)=>{boxes.setMatrixAt(i,place.makeScale(w,h,d).setPosition(x,y,z));boxes.setColorAt(i,colour.set(color));});boxes.computeBoundingSphere();boxes.name='Harbour street lamps';
 scene.add(boxes,fronts.mesh(front,'Harbour street fronts'),signs.mesh(blade,'Harbour street signs'),boards.mesh(hoarding,'Side street hoardings'));
 const colours=[ink,paper].map(m=>[m,m.color.clone()]);
 return{glows,neon:[{set(night){front.emissiveMap=night?lights:walls;front.emissiveIntensity=night?1.25:.54;blade.color.setScalar(night?1:.76);hoarding.color.setScalar(night?.9:.85);hedge.emissiveIntensity=night?1:0;for(const [m,c] of colours)m.color.copy(c).multiplyScalar(night?1:.45);}}]};
}
