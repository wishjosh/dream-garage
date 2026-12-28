import {tyrePosition} from './tyre-feel.mjs?v=speed-ring-verge-1';
// Race effects: tyre smoke while drifting or sliding, dust behind wheels that run on bare earth, fire from both exhausts while boosting, and now
// and then a small pop of unburnt fuel from them as the push returns after an upshift.
import * as T from './vendor/three.module.js';
import {watchUpshifts} from './gearbox.mjs?v=shift-spark-1';

const COUNT=100,LIFE=.95;
// Dust shows without words that the car has left the road. It thickens with speed and hangs behind the car.
// The car's wake pulls it along, or at speed it would pass the camera before it could be seen.
const DUST={every:.026,from:3,full:18,life:.95,strong:.66,carry:.76,behind:.55};
// A pop fades this fast. It lights the road wider than the boost fire does, because the speedometer
// can cover the pipes, and it is faint in daylight.
const POP={fade:30,day:.5};
// As on a real race car, most upshifts show nothing and no two pops are alike: one pipe or both, one
// or two pops, each with its own size and length. A quiet shift makes the next one more likely.
// Returns the pops as {wait, size, hold, left, right} (s, share of the boost fire), or none.
export function planPops(quiet,random=Math.random){
 if(random()>=.18+.17*quiet)return [];
 const one=scale=>{
  const side=random(),weak=.25+.45*random();
  return {size:(.28+.42*random()**1.5)*scale,hold:.02+.045*random(),left:side<.2?0:side<.4||side>.7?1:weak,right:side>=.2&&side<.4?0:side>.7?weak:1};
 };
 const pops=[{wait:0,...one(1)}];
 if(random()<.35)pops.push({wait:.07+.07*random(),...one(.75)});
 return pops;
}

// Both flames, a hot spot in each pipe and the light on the road are one small mesh. Its parent is
// the car body, so the fire never trails behind the pipes.
function exhaustFire(){
 const corner=[],part=[],index=[];
 const quad=(kind,side,low)=>{const n=corner.length/2;for(const [x,y] of [[-1,low],[1,low],[1,1],[-1,1]]){corner.push(x,y);part.push(kind,side);}index.push(n,n+1,n+2,n,n+2,n+3);};
 quad(2,0,-1);for(let outlet=0;outlet<4;outlet++){quad(0,outlet,0);quad(1,outlet,-1);}
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(corner.length/2*3),3));
 geometry.setAttribute('corner',new T.Float32BufferAttribute(corner,2));geometry.setAttribute('part',new T.Float32BufferAttribute(part,2));geometry.setIndex(index);
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
  uniforms:{time:{value:0},power:{value:0},burst:{value:0},size:{value:1},light:{value:0},tilt:{value:0},sides:{value:new T.Vector2(1,1)},pipe:{value:new T.Vector3()},
   outlets:{value:Array.from({length:4},()=>new T.Vector3())},outletCount:{value:2}},
  vertexShader:`attribute vec2 corner,part;uniform float time,power,burst,size,light,tilt;uniform vec2 sides;uniform vec3 pipe,outlets[4];uniform int outletCount;varying vec2 at;varying float kind,seed,lit;
void main(){at=corner;kind=part.x;int slot=int(part.y);vec3 from=outlets[slot];
 seed=outletCount==2?(part.y*2.-1.)*3.7:(part.y-1.5)*4.9;
 lit=from.x<-.01?sides.x:from.x>.01?sides.y:max(sides.x,sides.y);
 // The tail sits down under power; the light stays on the road instead of sinking with it.
 if(kind>1.5){lit=.5*(sides.x+sides.y);float z=pipe.z-.35+corner.y*1.5;vec4 p=modelViewMatrix*vec4(corner.x*(.8+pipe.x+.9*light),.05+z*tilt,z,1.);gl_Position=projectionMatrix*p;return;}
 if(slot>=outletCount){gl_Position=vec4(2.,2.,2.,1.);return;}
 float width=outletCount==4?.66:outletCount==1?1.23:1.;
 vec3 a=(modelViewMatrix*vec4(from,1.)).xyz;
 if(kind>.5){a.xy+=corner*(.2+.12*burst)*(.6+.4*power)*size*width;a.z+=.06;gl_Position=projectionMatrix*vec4(a,1.);return;}
 float reach=(1.6+.16*sin(time*47.+seed)+.08*sin(time*83.+seed*2.)+.75*burst)*power*size*(.45+.55*lit);
 vec3 b=(modelViewMatrix*vec4(from-vec3(0.,0.,reach),1.)).xyz;
 vec3 across=normalize(cross(b-a,a));
 gl_Position=projectionMatrix*vec4(mix(a,b,corner.y)+across*corner.x*(.34+.1*burst)*size*width,1.);}`,
  fragmentShader:`uniform float time,power,burst,light;varying vec2 at;varying float kind,seed,lit;
float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4375.5);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
void main(){
 if(kind>1.5){float d=length(at);float g=smoothstep(1.,0.,d);g*=g*power*lit*(.24+.04*sin(time*61.)+.36*light);gl_FragColor=vec4(vec3(1.,.42,.1)*g,0.);return;}
 if(kind>.5){float g=smoothstep(1.,0.,length(at));vec3 c=mix(vec3(.2,.45,1.),vec3(1.,.97,.9),g);g=g*g*power*lit;gl_FragColor=vec4(c*g,g*.5);return;}
 float y=at.y,rise=time*7.;
 float sway=(noise(vec2(y*3.-rise,seed))-.5)*.5*y;
 float lick=noise(vec2(at.x*2.6+seed,y*4.5-rise*1.3))*.65+noise(vec2(at.x*5.+seed,y*9.-rise*2.1))*.35;
 float wide=.5*sqrt(min(1.,y*9.+.25))*(1.-y*.72);
 float body=1.-abs(at.x-sway)/max(.02,wide);
 float heat=clamp(body*1.5-(lick*1.5-.25)*y*1.25,0.,1.)*smoothstep(1.,.72,y);
 vec3 c=mix(vec3(.85,.12,.02),vec3(1.,.5,.07),smoothstep(0.,.4,heat));
 c=mix(c,vec3(1.,.8,.3),smoothstep(.3,.55,heat));c=mix(c,vec3(1.,.98,.86),smoothstep(.55,.95,heat)*(1.-y*.6));
 c=mix(c,mix(vec3(.16,.42,1.),vec3(.85,.94,1.),smoothstep(.3,.9,heat)),smoothstep(.36,.04,y));
 float seen=smoothstep(0.,.3,heat)*power*lit;
 gl_FragColor=vec4(c*seen,seen*.72);}`});
 const mesh=new T.Mesh(geometry,material);mesh.name='BoostFire';mesh.frustumCulled=false;mesh.visible=false;
 return mesh;
}
const PALE=new T.Color('#f2d9b0');
export function createDriftEffects(scene,random=Math.random){
 const place=new Float32Array(COUNT*3),look=new Float32Array(COUNT*3),puffs=Array.from({length:COUNT},()=>({age:LIFE,x:0,y:-50,z:0,vx:0,vz:0}));
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(place,3).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('look',new T.BufferAttribute(look,3).setUsage(T.DynamicDrawUsage));
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{height:{value:400},soil:{value:new T.Color()},dust:{value:new T.Color('#c79a68')},clear:{value:1}},
  vertexShader:'attribute vec3 look;varying float kind;uniform float height;varying float seen;void main(){seen=look.y;kind=look.z;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(look.x*projectionMatrix[1][1]*height*.5/max(.5,-p.z),height*.5);}',
  fragmentShader:`varying float seen,kind;uniform vec3 soil,dust;uniform float clear;
   void main(){
    float d=length(gl_PointCoord-.5)*2.;
    vec3 color=kind>2.5?dust:kind>1.5?soil:kind>.5?vec3(1.,.72,.23):vec3(.86,.88,.9);
    gl_FragColor=vec4(color,seen*(kind>2.5?clear:1.)*(1.-smoothstep(.1,1.,d)));
   }`});
 const smoke=new T.Points(geometry,material);smoke.frustumCulled=false;smoke.visible=false;
 // Drawn over the car's shadow and the tyre marks, which would otherwise cut into the puffs.
 smoke.renderOrder=3;
 // The door mirrors are small pictures of their own: size the puffs to them, and leave the view behind readable.
 let screenHeight=400;
 smoke.onBeforeRender=renderer=>{
  const mirror=renderer.getRenderTarget(),{height,clear}=material.uniforms;
  height.value=mirror?mirror.height:screenHeight;clear.value=mirror?.35:1;material.uniformsNeedUpdate=true;
 };
 scene.add(smoke);
 const fire=exhaustFire(),heat=fire.material.uniforms;
 const shifted=watchUpshifts();
 let next=0,wait=0,dustWait=0,dusty=0,time=0,flash=0,flashes=0,quiet=0,pops=[];
 return {
  reset(){for(const p of puffs)p.age=LIFE;smoke.visible=fire.visible=false;heat.power.value=heat.burst.value=0;fire.removeFromParent();wait=dustWait=dusty=flash=quiet=0;pops=[];shifted(null);},
  clearScrapes(){
   puffs.forEach((p,i)=>{if(p.kind){p.age=LIFE;look[3*i+1]=0;}});
   geometry.attributes.look.needsUpdate=true;
   smoke.visible=puffs.some(p=>p.age<LIFE);
  },
  scrape({at,dirt},soil,reduce){
   if(dirt)material.uniforms.soil.value.set(soil).convertLinearToSRGB();
   const count=reduce?2:dirt?4:9;
   for(let i=0;i<count;i++){
    const angle=i*2.4,speed=(dirt?.8:3.2)*(1+i/count);
    Object.assign(puffs[next++%COUNT],{age:0,kind:dirt?2:1,x:at.x,y:at.y+.045,z:at.z,
     vx:Math.sin(angle)*speed,vz:Math.cos(angle)*speed,vy:dirt?.7:1+i*.2,
     strong:(dirt?.38:.92)*(reduce?.5:1),life:dirt?.36:.21});
   }
  },
  // Draws the unlit fire once before the race, so the first flash does not wait for its shader.
  warm(body){body.add(fire);fire.visible=true;},
  // haze: smoke from an ordinary slide at the grip limit, on the same 0 to 1 scale as a drift.
  step(dt,{racer,body,pipes,exits,ground,height,haze=0,throttle=false,dark=false,earth=null,soil=null}){
   time+=dt;wait-=dt;dustWait-=dt;
   screenHeight=height;
   // The rear wheels that are on earth right now. They throw dust instead of tyre smoke.
   const speed=Number(racer.speed)||0,loose=[2,3].map(i=>{
    if(!earth||racer.crash||!racer.wheels?.[i]||racer.wheels[i].contact===false)return false;
    const [x,,z]=tyrePosition(racer,i);return earth(x,z);
   });
   dusty=0;
   if(speed>DUST.from&&loose.some(Boolean)){
    dusty=Math.min(1,(speed-DUST.from)/(DUST.full-DUST.from));
    if(dustWait<=0&&dt>0){
     dustWait=DUST.every;
     if(soil)material.uniforms.dust.value.set(soil).convertLinearToSRGB().lerp(PALE,.74);
     // It rises just behind the bumper, so no puff is cut by the body.
     const sin=Math.sin(racer.heading),cos=Math.cos(racer.heading),tail=Math.max(0,-(exits?.[0]??pipes)[2])+DUST.behind;
     for(const i of [2,3])if(loose[i-2]){
      const wheel=tyrePosition(racer,i),back=(wheel[0]-racer.x)*sin+(wheel[2]-racer.z)*cos+tail,x=wheel[0]-sin*back,z=wheel[2]-cos*back;
      Object.assign(puffs[next++%COUNT],{kind:3,age:0,life:DUST.life*(.75+.5*random()),x:x+(random()-.5)*.35,z:z+(random()-.5)*.35,y:ground(x,z)+.3,
       vx:racer.velocity[0]*DUST.carry+(random()-.5)*2.2,vz:racer.velocity[2]*DUST.carry+(random()-.5)*2.2,vy:.9+1.3*random(),strong:DUST.strong*dusty,size:.8+.5*random()});
     }
    }
   }
   const slip=racer.crash?0:Math.max(racer.driftLevel||0,haze);
   if(slip>.45&&racer.wheels&&wait<=0&&dt>0){
    wait=.028;
    for(let i=2;i<racer.wheels.length;i++){
     if(loose[i-2])continue;
     const p=puffs[next++%COUNT],[x,,z]=tyrePosition(racer,i);
     Object.assign(p,{kind:0,age:0,x:x+(Math.random()-.5)*.3,z:z+(Math.random()-.5)*.3,y:ground(x,z)+.22,vx:racer.velocity[0]*.16+(Math.random()-.5)*1.4,vz:racer.velocity[2]*.16+(Math.random()-.5)*1.4,strong:slip});
    }
   }
   let alive=0;
   puffs.forEach((p,i)=>{
    p.age+=dt;
    if(p.kind){
     const t=p.age/p.life,spark=p.kind===1;
     if(t>=1){look[i*3+1]=0;p.age=LIFE;return;}
     alive++;p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;
     if(spark)p.vy-=9.81*dt;
     place.set([p.x,p.y,p.z],i*3);
     if(p.kind===3){
      // Quick to rise and spread, then slowed by the air and thinning out.
      const drag=Math.exp(-dt*1.1);p.vx*=drag;p.vz*=drag;p.vy*=drag;
      look.set([p.size*(.5+2.1*Math.sqrt(t)),p.strong*Math.min(1,t*12)*(1-t)**1.2,3],i*3);
      return;
     }
     look.set([spark?.14:.32+.7*t,p.strong*(1-t),p.kind],i*3);
     return;
    }
    const t=p.age/LIFE;
    if(t<1){alive++;p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=.75*dt;}
    place.set([p.x,t<1?p.y:-50,p.z],i*3);look.set([.7+2.5*Math.min(1,t),t<1?.42*p.strong*(1-t)*(1-t):0,0],i*3);
   });
   smoke.visible=alive>0;
   if(alive){geometry.attributes.position.needsUpdate=true;geometry.attributes.look.needsUpdate=true;}
   // It catches with a longer burst, burns steadily, then dies down.
   const {power,burst,size,light,sides}=heat,popped=shifted(racer.gearbox);
   if(racer.boosting){if(power.value<.05||size.value<1)burst.value=1;size.value=1;light.value=flash=0;sides.value.set(1,1);pops=[];}
   else if(popped&&throttle&&(size.value<1||power.value<.05)){pops=planPops(quiet,random);quiet=pops.length?0:quiet+1;}
   for(const pop of pops)pop.wait-=dt;
   if(pops.length&&pops[0].wait<=0){
    const pop=pops.shift(),seen=dark?1:POP.day;
    size.value=pop.size;light.value=dark?1:.5;burst.value=0;power.value=1;sides.value.set(pop.left*seen,pop.right*seen);flash=pop.hold+dt;flashes++;
   }
   flash=Math.max(0,flash-dt);
   if(!flash)power.value+=((racer.boosting?1:0)-power.value)*(1-Math.exp(-dt*(racer.boosting?22:size.value<1?POP.fade:9)));
   burst.value*=Math.exp(-dt*5);
   fire.visible=power.value>.03;
   if(fire.visible){
    if(fire.parent!==body)body.add(fire);
    heat.pipe.value.fromArray(pipes);
    const outlets=heat.outlets.value;
    heat.outletCount.value=exits?.length??2;
    if(exits){
     exits.forEach((exit,i)=>outlets[i].fromArray(exit));
     heat.pipe.value.set(Math.max(Math.abs(exits[0][0]),Math.abs(exits.at(-1)[0])),exits[0][1],exits[0][2]);
    }else{
     outlets[0].set(-pipes[0],pipes[1],pipes[2]);
     outlets[1].fromArray(pipes);
    }
    heat.tilt.value=racer.motion?.enabled?Math.tan(racer.motion.pitch):0;heat.time.value=time%100;
   }
  },
  stats:()=>({smoke:smoke.visible,dust:dusty,flames:fire.visible,flashes}),
 };
}
