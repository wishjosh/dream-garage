// Small movements on top of the sprung body pose: road texture, kerbs and the swing that
// follows a change of lean. Drawing only. Tyres, collisions and lap times never read it.
import {clamp,trackFrame} from './race-core.mjs?v=economy-2';

export const FINE_AMOUNT=Object.freeze({
 road:Object.freeze({off:0,soft:1,strong:2,bold:3.2}),
 kerb:Object.freeze({off:0,soft:.7,strong:1.5,bold:2.4}),
 sway:Object.freeze({off:0,soft:.7,strong:1.5,bold:2.5}),
});
const STEP=1/120,BASE=2.65,TRACK=1.66,deg=Math.PI/180;
export const FINE_LIMIT=Object.freeze({heave:.1,pitch:2.6*deg,roll:4.6*deg});
// Wavelength in metres and height in metres. Together they read as patches, not as a wave.
const BUMPS=[[13,.0105],[6.1,.0065],[2.9,.0034]];

const hash=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return (x-Math.floor(x))*2-1;};
function noise(x,seed){const i=Math.floor(x),t=x-i,w=t*t*(3-2*t);return hash(i+seed*57)*(1-w)+hash(i+1+seed*57)*w;}
// A screen drawn 30 to 60 times a second cannot show faster shaking; it would turn into flicker.
const visible=(speed,length)=>1/(1+(speed/length/9)**4);

export function roadHeight(distance,side,speed){
 let height=0;
 for(const [i,[length,size]] of BUMPS.entries())height+=size*visible(speed,length)*(.45*noise(distance/length,i+1)+.8*noise(distance/length+side*31,i+9));
 return height*(.6+.6*Math.abs(noise(distance/47,23)))*clamp(speed/14,0,1);
}
// A raised strip beside the road. The tyre is wide, so it climbs over the edge within a hand's width.
export function kerbStrip(lateral,inner,outer,height){
 const out=Math.abs(lateral);
 return height*clamp((out-inner)/.12+1,0,1)*clamp((outer-out)/.12+1,0,1);
}

const still=()=>({heave:0,pitch:0,roll:0,lift:[0,0,0,0]});
const spring=()=>({at:0,speed:0});
function follow(s,target,rate,damping){
 s.speed+=(rate*rate*(target-s.at)-2*damping*rate*s.speed)*STEP;
 s.at+=s.speed*STEP;
}

export function createFineMotion({track,kerbAt=()=>0}){
 const cars=new Map(),rest=still();
 const levels={road:'soft',kerb:'strong',sway:'soft'};
 let enabled=true;
 function create(r){
  return {travel:0,rest:0,heave:spring(),pitch:spring(),roll:spring(),
   swayPitch:{at:r.motion?.pitch||0,speed:0},swayRoll:{at:r.motion?.roll||0,speed:0},kerb:[0,0,0,0],pose:still()};
 }
 function kerbUnder(r,wheel){
  let f=trackFrame(track,r.s);
  const along=(wheel[0]-f.x)*f.tx+(wheel[2]-f.z)*f.tz;
  f=trackFrame(track,r.s+along);
  const dx=wheel[0]-f.x,dz=wheel[2]-f.z;
  // A finished car keeps its last station, so its place beside the road is unknown.
  return Math.abs(dx*f.tx+dz*f.tz)>1?0:kerbAt(f.s,dx*f.rx+dz*f.rz);
 }
 function advance(r,dt){
  let c=cars.get(r.id);
  if(!c)cars.set(r.id,c=create(r));
  const speed=Math.abs(r.forwardSpeed||0),road=FINE_AMOUNT.road[levels.road],kerb=FINE_AMOUNT.kerb[levels.kerb],sway=FINE_AMOUNT.sway[levels.sway];
  const under=r.wheels.map(w=>kerb&&w.contact!==false?kerbUnder(r,w.position):0);
  c.rest+=dt;
  let target;
  while(c.rest>=STEP-1e-9){
   c.rest-=STEP;c.travel+=speed*STEP;
   const ground=under.map((height,i)=>{
    c.kerb[i]+=(height-c.kerb[i])*Math.min(1,speed*STEP/.35);
    const at=c.travel-(i>1?BASE:0),side=i%2;
    return (road?road*roadHeight(at,side,speed):0)
     +kerb*c.kerb[i]*(1+1.1*visible(speed,2.4)*noise(at/2.4,41+side));
   });
   target={heave:(ground[0]+ground[1]+ground[2]+ground[3])/4,
    pitch:-(ground[0]+ground[1]-ground[2]-ground[3])/2/BASE,roll:(ground[0]+ground[2]-ground[1]-ground[3])/2/TRACK};
   for(const key of ['heave','pitch','roll'])follow(c[key],target[key],17,.3);
   // Quick enough to keep step with a gear change, with one small rebound.
   follow(c.swayPitch,r.motion?.pitch||0,30,.4);
   follow(c.swayRoll,r.motion?.roll||0,12,.2);
  }
  if(!target)return;
  // A stiff racing car passes part of each bump straight to the body.
  const part=key=>c[key].at*.7+target[key]*.3;
  const limit=(key,value)=>clamp(value,-FINE_LIMIT[key],FINE_LIMIT[key]);
  c.pose={heave:limit('heave',part('heave')),
   pitch:limit('pitch',part('pitch')+sway*(c.swayPitch.at-(r.motion?.pitch||0))),
   roll:limit('roll',part('roll')+sway*(c.swayRoll.at-(r.motion?.roll||0))),
   lift:kerb?[...c.kerb]:[0,0,0,0]};
 }
 return {
  levels,
  set(name,level){if(Object.hasOwn(FINE_AMOUNT[name]||{},level))levels[name]=level;},
  set enabled(on){enabled=on;cars.clear();},
  reset(){cars.clear();},
  step(racers,dt){if(enabled&&dt>0)for(const r of racers)if(r.wheels&&r.motion?.enabled)advance(r,dt);},
  forget(id){cars.delete(id);},
  pose:id=>enabled&&cars.get(id)?.pose||rest,
 };
}
