// Tyre marks on the road for every car. All cars follow the same rule (markStrength in tyre-feel.mjs).
// A straight mark grows as one long strip, so a fixed pool of strips covers about a lap of racing.
import * as T from './vendor/three.module.js';
import {markStrength,tyrePosition} from './tyre-feel.mjs?v=speed-ring-verge-1';
export const MARKS=Object.freeze({strips:1600,every:.06,width:.22,longest:8,lift:.075,bend:.03,jump:6});
export function createSkidMarks({groundHeight=()=>0,strips=MARKS.strips}={}){
 const geometry=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),shade=new T.InstancedBufferAttribute(new Float32Array(strips),1);
 geometry.setAttribute('markShade',shade);
 const material=new T.MeshBasicMaterial({color:'#0a141b',transparent:true,depthWrite:false});
 // Each strip has its own opacity: faint under hard braking, dark in a slide.
 material.onBeforeCompile=shader=>{
  shader.vertexShader='attribute float markShade;\nvarying float vMarkShade;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vMarkShade=markShade;');
  shader.fragmentShader='varying float vMarkShade;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.a*=vMarkShade;');
 };
 const mesh=new T.InstancedMesh(geometry,material,strips);
 mesh.count=0;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);shade.setUsage(T.DynamicDrawUsage);
 const side=new T.Vector3(),up=new T.Vector3(),along=new T.Vector3(),matrix=new T.Matrix4();
 let next=0,clock=0,trails=new Map();
 // Send only the strips that changed to the graphics chip.
 function touch(attribute,index,size){
  if(attribute.updateRanges.length>96){attribute.clearUpdateRanges();attribute.addUpdateRange(0,strips*size);}
  attribute.addUpdateRange(index*size,size);attribute.needsUpdate=true;
 }
 function lay(index,x0,z0,x1,z1,strength){
  const y0=groundHeight(x0,z0),y1=groundHeight(x1,z1);
  along.set(x1-x0,y1-y0,z1-z0);const length=along.length();
  side.set(along.z,0,-along.x).normalize().multiplyScalar(MARKS.width);
  up.crossVectors(along,side).normalize();
  along.multiplyScalar((length+.03)/length);
  matrix.makeBasis(side,up,along).setPosition((x0+x1)/2,(y0+y1)/2+MARKS.lift,(z0+z1)/2);
  mesh.setMatrixAt(index,matrix);touch(mesh.instanceMatrix,index,16);
  shade.setX(index,strength);touch(shade,index,1);
 }
 function roll(trail,x,z,strength){
  const step=Math.hypot(x-trail.x,z-trail.z);
  if(step<.02)return;
  if(step>MARKS.jump){Object.assign(trail,{x,z,strip:-1});return;}
  const dx=x-trail.fromX,dz=z-trail.fromZ,length=Math.hypot(dx,dz);
  // Grow the last strip while the car runs straight at about the same strength.
  const straight=trail.strip>=0&&length<MARKS.longest&&Math.abs(strength-trail.strength)<.04&&Math.abs((trail.x-trail.fromX)*dz-(trail.z-trail.fromZ)*dx)/length<MARKS.bend;
  if(!straight){
   Object.assign(trail,{fromX:trail.x,fromZ:trail.z,strength,strip:next});
   next=(next+1)%strips;mesh.count=Math.min(strips,mesh.count+1);
  }
  lay(trail.strip,trail.fromX,trail.fromZ,x,z,trail.strength);
  trail.x=x;trail.z=z;
 }
 return{mesh,
  step(dt,racers,{tyres=true}={}){
   clock+=dt;if(clock<MARKS.every)return;clock=0;
   for(const racer of racers){
    const strength=markStrength(racer,{tyres});
    if(!strength){trails.delete(racer.id);continue;}
    const old=trails.get(racer.id),rear=[tyrePosition(racer,2),tyrePosition(racer,3)];
    if(old)rear.forEach((p,i)=>roll(old[i],p[0],p[2],strength));
    else trails.set(racer.id,rear.map(p=>({x:p[0],z:p[2],strip:-1})));
   }
  },
  // A car put back on the road starts a new mark; the marks already laid stay.
  lift(id){trails.delete(id);},
  reset(){mesh.count=0;next=0;clock=0;trails.clear();},
  stats:()=>({strips:mesh.count,marking:[...trails.keys()]}),
  dispose(){geometry.dispose();material.dispose();mesh.dispose();},
 };
}
