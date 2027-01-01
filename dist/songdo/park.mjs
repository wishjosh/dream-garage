import * as T from '../vendor/three.module.js';
import {createKit,loadPlants} from '../roadside/kit.mjs?v=world-tour-1';
import {addGuides,startGate} from '../roadside/guides.mjs?v=songdo-1';
import {flags} from '../roadside/props.mjs?v=english-1';
import {addSkyline} from './skyline.mjs?v=songdo-1';

const mint='#25d1c3',iron='#314554',silver='#a0b0ba',warm='#ffae42';
function overhead(kit,s,title,latin,no){
 const p=kit.spot(s);
 for(const side of [-1,1]){
  kit.box(p,.42,6.65,.48,{v:side*10,colour:iron});
  kit.bar(p,[0,4.5,side*10],[0,6.36,side*7],.18,{colour:silver});
 }
 kit.box(p,.44,.37,20.6,{y:6.32,colour:silver});
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=232;
 const c=canvas.getContext('2d');
 c.fillStyle='#006c60';c.fillRect(0,0,1024,232);
 c.strokeStyle='#edfaff';c.lineWidth=7;c.strokeRect(6,6,1012,220);
 c.fillStyle='#164581';c.beginPath();c.arc(115,116,72,0,Math.PI*2);c.fill();c.stroke();
 c.fillStyle='#fff';c.font='bold 76px Arial';c.textAlign='center';c.fillText(no,115,142);
 c.font='bold 94px "Malgun Gothic", sans-serif';c.fillText(title,502,115,575);
 c.font='bold 47px Arial';c.fillText(latin,502,184,585);
 c.lineWidth=21;c.beginPath();c.moveTo(907,185);c.lineTo(907,54);c.moveTo(852,112);c.lineTo(907,54);c.lineTo(962,112);c.stroke();
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const panel=new T.Mesh(new T.PlaneGeometry(10.4,2.36),new T.MeshBasicMaterial({map,toneMapped:false}));
 panel.position.set(...kit.at(p,-.3,6.65,0));panel.rotation.y=Math.atan2(-p.ux,-p.uz);kit.scene.add(panel);
}
function lake(kit){
 // A continuous canal within the circuit. Round the inside bank separately from the race line.
 const {scene,track,spot,bar,box,moved}=kit;
 const basin=new T.Mesh(new T.PlaneGeometry(220,700),new T.MeshStandardMaterial({color:'#2e617b',metalness:.22,roughness:.26}));
 basin.rotation.order='YXZ';basin.rotation.x=-Math.PI/2;basin.rotation.y=.89;basin.position.set(-6,.034,94);scene.add(basin);
 for(const [a,b] of [[46,722],[1280,1710],[1890,2190]]){
  kit.strip(a,b,-1,[[17,.18],[17,.075],[97,.075]],{colours:['#c3cbc7','#2f6775']});
  for(let s=a;s<b;s+=9){
   const p=spot(s,-1,16.85);
   for(const h of [.48,.96])box(p,9.1,.075,.075,{y:h,colour:iron});
   box(p,.12,1,.12,{colour:silver});
   for(let i=0;i<4;i++)box(p,2+kit.random()*6,.012,.13+kit.random()*.26,{u:kit.random()*6,v:2+kit.random()*51,y:.091,colour:i===1?'#60979e':'#2a5661'});
  }
 }
 // Paired white arches of the pedestrian bridge span the canal.
 for(const s of [305,605,1510]){
  const p=spot(s,-1,17);
  box(p,5,.68,95,{v:47.5,y:2.3,colour:'#b5bcc2'});
  for(const u of [-2.38,2.38]){
   for(let i=0;i<24;i++){
    const point=j=>[u,2.8+Math.sin(Math.PI*j/24)*12,3.9*j];
    bar(p,point(i),point(i+1),.51,{colour:'#f1f1e9'});
    if(i%2===1)bar(p,[u,2.6,3.9*i],point(i),.09,{colour:silver});
   }
   bar(p,[u,3.9,0],[u,3.9,94],.13,{colour:iron});
  }
  for(const v of [4,90])box(p,4.5,2.6,2.4,{v,colour:silver});
  for(const a of [-1,1]){
   const boat=moved(p,{u:30*a,v:a>0?20:35,turn:a*.16});
   box(boat,6.4,.57,2.45,{y:.18,colour:'#fff8eb'});box(boat,5,.12,2.35,{y:.75,colour:mint});
   box(boat,3.8,.94,1.9,{y:.87,colour:'#253c54'});box(boat,4.36,.17,2.2,{y:1.81,colour:'#e6e9ed'});
  }
 }
}
export async function buildPark({scene,track,renderer,turns,view}){
 const plants=await loadPlants('trees-country.webp');
 const kit=createKit({scene,track,renderer,plants,cells:4,leaves:[1.18,1.32,1.1],haze:view.spec.haze,range:[145,700],fill:[.62,.68,.74]});
 const {spot,box,bar,strip,plant,random}=kit;
 addSkyline(scene,track);lake(kit);
 for(const side of [-1,1]){
  strip(0,track.length,side,[[8.9,.052],[9.2,.17],[12.8,.17],[13,.15],[14.8,.15],[15,.17],[17,.17]],{colours:['#767974','#948f84','#c8c2b8','#8e5448','#c2b8aa','#858785']});
  for(let s=12;s<track.length-10;s+=16){
   const p=spot(s,side,15.8);
   if(side>0||s>745&&s<1250||s>2210){
    kit.box(p,13,.46,1.9,{y:.16,colour:'#334e35',roof:'#547638'});
    for(let i=0;i<6;i++)kit.box(p,1.9+random()*.36,.14+random()*.34,1.77,{u:i*2.1-5.2,y:.51,colour:i%2?'#57713c':'#536736'});
   }
  }
  for(let s=16;s<track.length;s+=32){
   const p=spot(s,side,11.85);
   box(p,.33,.8,.33,{colour:iron});box(p,.14,8,.14,{colour:silver});
   bar(p,[0,7.5,0],[0,8.35,-2.8],.14,{colour:silver});
   box(p,.45,.17,1.55,{v:-3.3,y:8.21,colour:iron});
   box(p,.36,.09,1.25,{v:-3.3,y:8.13,glow:true,colour:'#fff5d1'});
   if(s<360||s>2560){
    box(p,.06,2.35,1.02,{v:.61,y:4.4,colour:s%64===16?mint:iron});
    for(let i=0;i<3;i++)bar(p,[-.04,4.72+i*.38,.25],[-.04,5.01+i*.38,.94],.12,{glow:true,colour:'#fff'});
   }
   for(let j=0;j<2;j++){
    const z=s+7+16*j,q=spot(z,side,side>0?15.8:12.1);
    const water=side<0&&(z<736||z>1280&&z<1690||z>1900&&z<2190);
    if(!water||s%96===16)plant(j,q.x,q.z,6+random()*3,{s:z});
    if(!water){
     const far=spot(z,side,22+random()*8);plant(j,far.x,far.z,9+random()*5,{s:z});
    }
   }
  }
  flags(kit,track.length-128,track.length-32,side,11,[mint,'#fbfdff',iron]);
 }
 for(const [a,b] of [[31,66],[263,315],[473,527],[939,1004],[1530,1585],[2225,2280],[2722,2777]]){
  kit.shadeRoad(a,b,{strength:.28});
  kit.shadeRoad(a-5,b+5,{strength:.24,dapple:true});
 }
 for(const args of [[190,'센트럴로','Central-ro','01'],[925,'센트럴파크','Central Park','02'],[1400,'테크노파크로','Techno park-ro','03'],[2055,'인천타워대로','Incheon tower-daero','04'],[2690,'아트센터대로','Art center-daero','05']])overhead(kit,...args);
 startGate(kit,{colour:mint,s:0});
 const guides=addGuides(kit,turns,{colour:warm,before:38});
 const done=kit.finish();return {...done,stats:{...done.stats,...guides}};
}
