import * as T from '../vendor/three.module.js';
import {batchParts} from '../lineup-wheels.mjs';

export const finish = (name,color,metalness=.22,roughness=.32) =>
  new T.MeshStandardMaterial({name,color,metalness,roughness,side:T.DoubleSide});
const carbon = finish('Carbon','#20282c',.24,.47);
function part(group,geometry,material,x=0,y=0,z=0){
  const mesh=new T.Mesh(geometry,material);
  mesh.position.set(x,y,z);
  group.add(mesh);
  return mesh;
}
function box(group,material,x,y,z,w,h,d){
  return part(group,new T.BoxGeometry(w,h,d),material,x,y,z);
}
function pod(group,material,x,y,z,w,h,d){
  const geometry=new T.SphereGeometry(1,12,5);
  geometry.scale(w,h,d);
  return part(group,geometry,material,x,y,z);
}
function bar(group,material,a,b,r){
  const start=new T.Vector3(...a), end=new T.Vector3(...b);
  const dir=end.clone().sub(start);
  const mesh=part(group,new T.CylinderGeometry(r,r,dir.length(),7),material);
  mesh.position.copy(start).lerp(end,.5);
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());
}
export function rearWing(wing,{tailY,tailZ,width,supportX=.47,lipSeat}){
  const group=new T.Group();
  if(wing==='lip' && lipSeat){
    // Fit a continuous, tapered lip to the measured rear deck curve.
    const n=lipSeat.length-1;
    const blade=new T.BoxGeometry(1,1,1,2*n,1,1);
    const p=blade.attributes.position;
    for(let i=0;i<p.count;i++){
      const step=Math.round(p.getX(i)*2*n);
      const [x,y,z]=lipSeat[Math.abs(step)];
      const top=p.getY(i)>0;
      const lift=.068-.036*(step/n)**4;
      p.setXYZ(i,Math.sign(step)*x,y+(top?lift:-.015),z+(top?-.026:0)+p.getZ(i)*(top?.054:.096));
    }
    blade.computeVertexNormals();
    part(group,blade,carbon,0,0,0);
    return group;
  }
  const span=width*(wing==='high'?.98:.88);
  const lift=wing==='high'?.43:wing==='low'?.25:.052;
  for(const s of [-1,1]){
    bar(group,carbon,[s*supportX,tailY-.035,tailZ+.13],[s*(supportX+.03),tailY+lift,tailZ],wing==='lip'?.025:.037);
  }
  const blade=pod(group,carbon,0,tailY+lift,tailZ,span,.037,wing==='lip'?.105:.175);
  blade.rotation.x=-.07;
  if(wing!=='lip') for(const s of [-1,1]){
    const plate=box(group,carbon,s*span*.97,tailY+lift+.018,tailZ,.023,.14,.31);
    plate.rotation.x=-.10;
  }
  batchParts(group);
  return group;
}
