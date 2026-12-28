import * as T from '../vendor/three.module.js';
import {tyrePosition} from '../tyre-feel.mjs?v=speed-ring-verge-1';

// Water thrown up by the tyres on the rainy night: a low, thin mist and short bright drops.
// The whole field is one mesh. A drop's start is written once, and the graphics chip moves it from there.
export const SPRAY=Object.freeze({slots:1000,from:7,full:42,mist:180,drops:480,rival:.4,reach:75,clear:[1.8,4.2]});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// How much water a car throws, from 0 (rolling slowly) to 1 (flat out).
export function sprayAmount(racer){
 if(!racer||racer.crash||!racer.wheels?.length)return 0;
 const t=clamp(((Number(racer.speed)||0)-SPRAY.from)/(SPRAY.full-SPRAY.from),0,1);
 return t*(1.6-.6*t);
}

const vertexShader=`
 attribute vec3 start,motion,tint;
 attribute vec4 info;
 uniform float time;
 uniform vec2 clear;
 uniform vec3 eyeMotion;
 varying vec2 at;
 varying vec3 light;
 varying float drop;
 void main(){
  float age=(time-info.x)/info.y;
  at=position.xy*2.;drop=info.w;
  if(age<0.||age>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
  float t=age*info.y,slow=drop>.5?1.4:3.2;
  // Air slows the water down, and only the drops fall back.
  vec3 p=start+motion*(1.-exp(-slow*t))/slow;
  if(drop>.5)p.y=max(.03,p.y-4.9*t*t);
  float size=info.z*(drop>.5?1.:.45+1.5*sqrt(age));
  if(drop<.5)p.y=max(p.y,size*.36);
  vec4 seen=viewMatrix*vec4(p,1.);
  if(drop>.5){
   vec3 now=motion*exp(-slow*t);now.y-=9.8*t;
   vec3 trail=(viewMatrix*vec4(now-eyeMotion,0.)).xyz*.02;
   float far=length(trail);trail*=min(1.,.4/max(far,.001));
   vec3 side=normalize(cross(trail+vec3(0.,.0001,0.),seen.xyz));
   seen.xyz+=trail*position.y+side*position.x*size;
  }else seen.xy+=position.xy*vec2(size*1.1,size*.8);
  // Water close to the camera fades away, so it never covers the road ahead.
  float fade=smoothstep(clear.x,clear.y,-seen.z)*(1.-smoothstep(55.,75.,-seen.z));
  light=tint*fade*(drop>.5?1.-age*age:smoothstep(0.,.12,age)*(1.-age)*(1.-age));
  gl_Position=projectionMatrix*seen;
 }`;
const fragmentShader=`
 varying vec2 at;
 varying vec3 light;
 varying float drop;
 void main(){
  float a;
  if(drop>.5)a=(1.-at.x*at.x)*(1.-at.y*at.y);
  else{float r=dot(at,at);a=max(1.-r,0.);a*=a;}
  gl_FragColor=vec4(light*a,1.);
 }`;

export function createTyreSpray({lamps=[],lampColor='#ff9a45',random=Math.random}={}){
 const {slots}=SPRAY,plane=new T.PlaneGeometry(1,1),geometry=new T.InstancedBufferGeometry(),data={};
 geometry.index=plane.index;geometry.setAttribute('position',plane.attributes.position);
 for(const [name,width] of Object.entries({start:3,motion:3,tint:3,info:4})){
  data[name]=new T.InstancedBufferAttribute(new Float32Array(slots*width),width).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute(name,data[name]);
 }
 geometry.instanceCount=slots;
 const uniforms={time:{value:0},clear:{value:new T.Vector2(...SPRAY.clear)},eyeMotion:{value:new T.Vector3()}};
 const mesh=new T.Mesh(geometry,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,blending:T.AdditiveBlending,side:T.DoubleSide,transparent:true,depthWrite:false,toneMapped:false}));
 mesh.name='Tyre spray';mesh.frustumCulled=false;mesh.visible=false;
 const warm=new T.Color(lampColor),due=new Map();
 let next=0,time=0,last=-1,thrown=0;
 function clear(){for(let i=0;i<slots;i++)data.info.setXYZW(i,-9,1,0,0);data.info.needsUpdate=true;mesh.visible=false;last=-1;due.clear();}
 clear();
 function lit(racer){
  let near=1e9;
  for(const lamp of lamps)near=Math.min(near,(lamp.x-racer.x)**2+(lamp.z-racer.z)**2);
  return 1/(1+near/90);
 }
 function throwWater(racer,wheel,back,drop,amount,glow){
  const [x,,z]=tyrePosition(racer,wheel),[vx,,vz]=racer.velocity,i=next++%slots;
  const spread=random()-.5,sin=Math.sin(racer.heading),cos=Math.cos(racer.heading);
  const side=drop?spread*3.4:spread*2,carry=drop?.62+.34*random():.62+.24*random();
  const rise=drop?.8+2.9*random()*amount:.7+1.5*random()*amount;
  data.start.setXYZ(i,x-vx*back-sin*.3+(random()-.5)*.22,.08+random()*.16,z-vz*back-cos*.3+(random()-.5)*.22);
  data.motion.setXYZ(i,vx*carry+cos*side,rise,vz*carry-sin*side);
  data.info.setXYZW(i,time-back,drop?.26+.2*random():.42+.3*random(),drop?.007+.011*random():.75+.6*random(),drop?1:0);
  const power=(drop?.4:.2)*(.45+.55*amount),red=racer.braking?.5:.06;
  data.tint.setXYZ(i,power*(.56+red+glow*.7*warm.r),power*(.68+glow*.7*warm.g),power*(.86+glow*.7*warm.b));
  last=Math.max(last,time+.75);thrown++;
 }
 return {mesh,clear,
  // `driving` is false while the race is paused or over: the water then hangs still with the cars.
  step({dt,driving=true,racers,player,camera,eyeMotion}){
   if(!driving||!(dt>0))return;
   time+=dt;uniforms.time.value=time;if(eyeMotion)uniforms.eyeMotion.value.copy(eyeMotion);
   const before=thrown;
   for(const racer of racers){
    let amount=sprayAmount(racer);
    if(!amount||!racer.velocity)continue;
    if(racer!==player){
     if(Math.hypot(racer.x-camera.position.x,racer.z-camera.position.z)>SPRAY.reach)continue;
    }
    const share=racer===player?1:SPRAY.rival,glow=lit(racer),left=due.get(racer.id)||[0,0];
    for(const drop of [0,1]){
     left[drop]+=(drop?SPRAY.drops:SPRAY.mist)*amount*share*Math.min(dt,.05);
     while(left[drop]>=1){left[drop]--;const n=racer.wheels.length;throwWater(racer,n-1-(thrown%Math.min(2,n)),random()*dt,drop,amount,glow);}
    }
    due.set(racer.id,left);
   }
   if(thrown!==before)for(const attribute of Object.values(data))attribute.needsUpdate=true;
   mesh.visible=time<last;
  },
  stats:()=>({visible:mesh.visible,thrown})};
}
