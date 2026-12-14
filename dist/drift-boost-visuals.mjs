// Trial effects: tyre smoke while drifting and two exhaust flames while boosting.
import * as T from './vendor/three.module.js';

const COUNT=70,LIFE=.95;
export function createDriftEffects(scene){
 const place=new Float32Array(COUNT*3),look=new Float32Array(COUNT*2),puffs=Array.from({length:COUNT},()=>({age:LIFE,x:0,y:-50,z:0,vx:0,vz:0}));
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(place,3).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('look',new T.BufferAttribute(look,2).setUsage(T.DynamicDrawUsage));
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{height:{value:400}},
  vertexShader:'attribute vec2 look;uniform float height;varying float seen;void main(){seen=look.y;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(look.x*projectionMatrix[1][1]*height*.5/max(.5,-p.z),height*.5);}',
  fragmentShader:'varying float seen;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.86,.88,.9,seen*smoothstep(1.,.1,d));}'});
 const smoke=new T.Points(geometry,material);smoke.frustumCulled=false;smoke.visible=false;scene.add(smoke);
 const cone=new T.ConeGeometry(.15,1,10,1,true).rotateX(-Math.PI/2).translate(0,0,-.5),core=new T.ConeGeometry(.08,.6,8,1,true).rotateX(-Math.PI/2).translate(0,0,-.3);
 const glow=(color,opacity)=>new T.MeshBasicMaterial({color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,toneMapped:false});
 const materials=[glow('#3aa8ff',.75),glow('#fff1c8',.95)],flames=new T.Group();
 for(const x of [-.42,.42])for(const [i,shape] of [cone,core].entries()){const flame=new T.Mesh(shape,materials[i]);flame.position.set(x,.33,-2.12);flames.add(flame);}
 flames.visible=false;scene.add(flames);
 let next=0,wait=0,time=0;
 return {
  reset(){for(const p of puffs)p.age=LIFE;smoke.visible=flames.visible=false;wait=0;},
  step(dt,{racer,body,ground,height}){
   time+=dt;wait-=dt;
   material.uniforms.height.value=height;
   const slip=racer.driftLevel||0;
   if(slip>.45&&racer.wheels&&wait<=0&&dt>0){
    wait=.028;
    for(const wheel of racer.wheels.slice(2)){
     const p=puffs[next++%COUNT],[x,,z]=wheel.position;
     Object.assign(p,{age:0,x:x+(Math.random()-.5)*.3,z:z+(Math.random()-.5)*.3,y:ground(x,z)+.22,vx:racer.velocity[0]*.16+(Math.random()-.5)*1.4,vz:racer.velocity[2]*.16+(Math.random()-.5)*1.4,strong:slip});
    }
   }
   let alive=0;
   puffs.forEach((p,i)=>{
    p.age+=dt;const t=p.age/LIFE;
    if(t<1){alive++;p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=.75*dt;}
    place.set([p.x,t<1?p.y:-50,p.z],i*3);look.set([.7+2.5*Math.min(1,t),t<1?.42*p.strong*(1-t)*(1-t):0],i*2);
   });
   smoke.visible=alive>0;
   if(alive){geometry.attributes.position.needsUpdate=true;geometry.attributes.look.needsUpdate=true;}
   flames.visible=!!racer.boosting;
   if(racer.boosting){flames.position.copy(body.position);flames.quaternion.copy(body.quaternion);flames.children.forEach((f,i)=>f.scale.set(1,1,1.05+.35*Math.sin(time*61+i*2)+.2*Math.sin(time*97+i)));}
  },
  stats:()=>({smoke:smoke.visible,flames:flames.visible}),
 };
}
