import {createKit,loadPlants,loadRocks,paintSheet} from './kit.mjs?v=world-tour-1';
import {createBreakables} from './breakables.mjs?v=english-1';
import {closeBack} from './rock-back.mjs?v=english-1';
import {addGuides,startGate} from './guides.mjs?v=world-tour-1';
import {metal,weather} from './paint.mjs?v=marina-cups-1';
import {flags,stand} from './props.mjs?v=english-1';

// Speed Ring: a fast road through a red canyon. The rocks come from canyon-plan.mjs, because the car can reach them.
export const ACCENT='#ffb52e';
const tiles={
 sand:[0,16,256,128,(i,w,h)=>{i.fillStyle='#b87c4c';i.fillRect(0,0,w,h);for(let k=0;k<1500;k++){i.fillStyle=['#c98f5c','#9a6238','#d39c68','#a86f44'][k%4];i.fillRect((k*37.7)%w,(k*91.3)%h,1+k%4,1+k%3);}}],
 steel:[256,16,256,128,(i,w,h)=>{metal(i,w,h,'#7c8489',{ribs:18});weather(i,w,h,{seed:3});}],
 wall:[512,16,256,128,(i,w,h)=>{i.fillStyle='#a79a8c';i.fillRect(0,0,w,h);for(let k=1;k<4;k++){i.fillStyle='rgba(0,0,0,.25)';i.fillRect(k*w/4,0,2,h);}weather(i,w,h,{seed:5,dark:.8,foot:.5});}],
};
// Where each rock's own picture shows a clean face, for the walls behind it.
const BACKS={blocks:{patch:[.02,.64,.17,.96],metres:4.2,bulge:1.2,grain:1.05,seed:2},
 ledge:{patch:[.03,.63,.145,.86],metres:4.4,stone:4,bulge:1.5,grain:1.3,seed:5}};
export function closeRocks(rocks){
 for(const [name,look] of Object.entries(BACKS)){
  rocks[name]={...rocks[name],geometry:closeBack(rocks[name].geometry,look)};
  rocks[name+'-far']={...rocks[name+'-far'],geometry:closeBack(rocks[name+'-far'].geometry,{...look,grain:(look.grain??1.15)*1.9})};
 }
}
// The observation balloons hang above the course. All their panels and rigging
// share the existing scenery batches. No new random draws change the rock plan.
function observationBalloons({spot,moved,quad,at,box,bar}){
 function balloon(p,y,r,paint){
  const sections=24;
  const profile=[[0,.13],[.25,.28],[.64,.61],[1,.86],[1.31,.99],[1.56,1],[1.86,.88],[2.09,.64],[2.23,.34],[2.27,0]];
  function pt(i,j){
   const [h,w]=profile[j],a=i*2*Math.PI/sections;
   return at(p,r*w*Math.cos(a),y+h*r,r*w*Math.sin(a));
  }
  for(let i=0;i<sections;i++)for(let j=1;j<profile.length;j++){
   const colour=j===1?'#392e29':j===4||j===5?((i+j)%2?'#f3dfb6':paint[1]):paint[Math.floor(i/2)%paint.length];
   quad(p,pt(i,j-1),pt(i+1,j-1),pt(i+1,j),pt(i,j),{colour,shade:i%2?.96:1});
  }
  box(p,r*.15,r*.11,r*.14,{colour:'#6f4726',y:y-r*.36});
  for(const u of [-1,1])for(const v of [-1,1])
   bar(p,[u*r*.06,y-r*.26,v*r*.06],[u*r*.09,y,v*r*.09],.075,{colour:'#302d29'});
 }
 balloon(moved(spot(0),{u:407,v:219}),86,15,['#af3922','#f1a02d','#fce8c1']);
 balloon(moved(spot(0),{u:468,v:335}),122,12,['#235065','#e9d4ab','#ad4121']);
 balloon(spot(2140,-1,100),48,11,['#cf7228','#fce8c1','#732e20']);
}

export async function buildCanyon({scene,track,renderer,turns,view,groundHeight,plan}){
 const [rocks,plants]=await Promise.all([loadRocks('rocks-canyon.glb'),loadPlants('trees-dry.webp')]);
 // A car can drive round these rocks and see their backs.
 closeRocks(rocks);
 const poles=[],blocks=[];
 const kit=createKit({scene,track,renderer,groundHeight,rocks,plants,cells:6,leaves:[1.35,1.2,.85],haze:view.spec.haze,range:[140,800],rockTint:{all:'#d6c0ae'},rockGain:1.45,fill:[.58,.52,.56],clear:12.4,sheet:paintSheet(512,tiles,renderer)});
 const {random,spot,moved,box,bar,strip,plant,grove,fits,quad,at}=kit,UMBRELLA=[0,1],ALOE=[2,3],BUSH=[4,5];
 for(const r of plan)kit.rock(r.name,spot(r.s,r.side,r.off),{wide:r.wide,tall:r.tall,deep:r.deep,turn:r.turn,sink:r.lift?-r.lift/r.tall:r.sink,margin:0});
 // Under the slab of a gate it is dark, and its shadow lies on the road.
 for(const r of plan.filter(r=>r.lift)){const p=spot(r.s,1,0);quad(p,at(p,1,r.lift+.35,-20),at(p,10.5,r.lift+.35,-20),at(p,10.5,r.lift+.35,20),at(p,1,r.lift+.35,20),{colour:'#3a2219'});kit.shadeRoad(r.s-1,r.s+14,{strength:.62});}
 const free=(x,z,m)=>plan.every(r=>Math.hypot(r.x-x,r.z-z)>m);
 // Aloes and thorn bushes in the sand between road and rock.
 for(let s=8;s<track.length;s+=9){
  for(const side of [1,-1]){
   const p=spot(s+random()*7,side,13.6+random()*13);if(random()<.75)plant(BUSH[Math.floor(random()*2)],p.x,p.z,1.2+random()*2,{margin:13,s:p.s,shadow:false});
   if(random()<.3){const q=spot(s+random()*7,side,15+random()*24);if(free(q.x,q.z,7)&&!(q.x>-2&&q.x<215&&q.z>-280&&q.z<150))plant(ALOE[Math.floor(random()*2)],q.x,q.z,4+random()*3.4,{margin:14,s:q.s});}
  }
 }
 for(const side of [1,-1])grove(1860,2120,side,[26,110],{every:20,rows:3,cells:[0,1,2,3],height:[6,12],shadow:true});
 // Low painted blocks trace the edge of the sand through the canyon.
 for(let s=6;s<track.length;s+=12)for(const side of [1,-1]){const p=spot(s,side,11.2);if(s<130&&side>0||s>2520&&side>0)continue;blocks.push({x:p.x,y:p.y,z:p.z,yaw:Math.atan2(p.vx,p.vz)});}
 // A stand and flags opposite the pits, where the start is seen.
 for(let i=0;i<9;i++){const p=spot(20+i*8,-1,18.4);stand(kit,p,{width:8,rows:5,tile:'wall',colour:'#ffffff',seat:'#8a3a22'});for(const u of [-3.9])bar(p,[u,0,3],[u,6.4,3],.22,{colour:'#3b4247'});quad(p,at(p,-4,5.9,-4.4),at(p,4,5.9,-4.4),at(p,4,6.6,3.4),at(p,-4,6.6,3.4),{tile:'steel'});box(p,8,.35,.12,{v:-4.45,y:5.72,colour:ACCENT});}
 flags(kit,104,184,-1,13.2,[ACCENT,'#e6d9c4','#c0462a'],{loose:poles});flags(kit,2580,2760,-1,13.2,[ACCENT,'#e6d9c4','#c0462a'],{every:12,loose:poles});
 // A steel footbridge over the fast straight.
 {
  const s=640,H=7.2,p=spot(s,1,0);
  for(const side of [1,-1]){const q=spot(s,side,15.2);box(q,3.4,H,2.4,{front:'wall',ends:'wall'});}
  box(p,3.2,.45,33,{y:H,colour:'#30373c'});
  for(const u of [-1.6,1.6]){box(p,.16,.16,33,{u,y:H+2.2,colour:'#30373c'});for(let v=-16;v<16;v+=2.6){bar(p,[u,H+.4,v],[u,H+2.2,v+1.3],.13,{colour:'#4a545b'});bar(p,[u,H+2.2,v+1.3],[u,H+.4,v+2.6],.13,{colour:'#4a545b'});}}
  box(p,.1,.14,30,{u:-1.72,y:H+.14,colour:ACCENT,glow:true});kit.shadeRoad(s-2.5,s+2.5,{strength:.5});
 }
 startGate(kit,{colour:ACCENT,reach:10.4});
 const guides=addGuides(kit,turns,{colour:ACCENT,off:11.6,every:12,early:true});
 // A weather station on the existing bridge, entirely above the clearance.
 const bridge=spot(640,1,0);
 for(const side of [-1,1]){
  const v=side*12.9;
  bar(bridge,[0,9.3,v],[0,13,v],.115,{colour:'#475058'});
  for(let j=0;j<5;j++){
   const rim=(k,a)=>at(bridge,.65*k,12.7-.13*k+Math.sin(a)*(.4-k*.049),v+Math.cos(a)*(.4-k*.049));
   for(let k=0;k<8;k++){
    const a=k*Math.PI/4,b=(k+1)*Math.PI/4;
    quad(bridge,rim(j,a),rim(j,b),rim(j+1,b),rim(j+1,a),{colour:j%2?'#f1e4c8':'#d44b21'});
   }
  }
 }
 // New low scrub is placed last so it cannot perturb the seeded stand or
 // flags. Only soft plants in the runoff, clustered against solid rock faces.
 for(const r of plan){
  if(r.name!=='blocks'||r.lift||r.off<14)continue;
  for(let j=0;j<3;j++){
   const p=spot(r.s+(random()-.5)*r.w,r.side,r.off-.8-random()*2.5);
   if(p.x>-2&&p.x<215&&p.z>-280&&p.z<150)continue;
   plant(j===1?ALOE[0]:BUSH[j/2],p.x,p.z,.52+random()*.74,
    {s:p.s,margin:12.6,shadow:true,shade:1.05,sink:.03});
  }
 }
 observationBalloons(kit);
 const done=kit.finish({lift:.075});
 const breakables=createBreakables({poles,blocks,groundHeight,material:kit.matte,plain:kit.sheet.places.plain});done.group.add(breakables.group);
 return {...done,breakables,stats:{...done.stats,...guides,face:'canyon',poles:poles.length,blocks:blocks.length}};
}
