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
const graphite=finish('Graphite','#424851',.68,.32);
const titanium=finish('Titanium','#acb1b5',.77,.31);

// Sketch in the side elevation (Z, Y) so the mounts and end plates share
// the rear deck reference even where the catalogue scales a car.
function profile(points,thickness,bevel,steps=1){
  const section=new T.Shape(points.map(([z,y])=>new T.Vector2(z,y)));
  return new T.ExtrudeGeometry(section,{steps,depth:thickness-2*bevel,bevelEnabled:true,
    bevelThickness:bevel,bevelSize:bevel,bevelSegments:2})
    .translate(0,0,bevel-thickness/2).rotateY(-Math.PI/2);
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
  const lip=wing==='lip';
  const span=width*(wing==='high'?.98:.88);
  const lift=wing==='high'?.43:lip?.052:.25;
  const section=lip
    ?[[-.093,.032],[-.049,.028],[.092,-.006],[.09,-.018],[-.04,-.018],[-.089,.009]]
    :[[-.16,.046],[-.092,.017],[.026,.004],[.14,.011],[.169,.005],[.166,-.009],
      [.099,-.026],[-.006,-.028],[-.094,-.009],[-.161,.032]];
  const foil=profile(section,span*2,.004,16);
  // Lift the tips and sweep them forward as the chord narrows.
  const p=foil.attributes.position;
  for(let i=0;i<p.count;i++){
    const t=(p.getX(i)/span)**4;
    p.setXYZ(i,p.getX(i),p.getY(i)+(lip?-.019:.018)*t,p.getZ(i)*(1-(lip?.5:.22)*t)+(lip?.101:.041)*t);
  }
  foil.computeVertexNormals();
  part(group,foil,carbon,0,tailY+lift,tailZ);
  for(const s of [-1,1]){
    const x=s*supportX;
    const brace=lip
      ?[[.156,-.032],[.162,.001],[.072,lift],[.016,lift],[.065,-.032]]
      :[[.184,-.032],[.186,0],[.077,lift-.046],[.113,lift-.013],[-.075,lift-.013],
        [.026,lift-.061],[.093,.01],[.058,-.032]];
    part(group,profile(brace,.035,.005),graphite,x,tailY,tailZ);
    part(group,profile([[.048,-.027],[.206,-.027],[.188,.007],[.069,.007]],.083,.004),carbon,x,tailY,tailZ);
    if(lip)continue;
    const end=profile([[-.127,.095],[-.014,.08],[.136,.047],[.192,-.006],[.17,-.026],
      [.081,-.028],[.055,-.045],[-.085,-.05],[-.124,-.018]],.015,.003);
    part(group,end,graphite,s*span,tailY+lift,tailZ);
    for(const z of [-.06,.024,.126]){
      const screw=new T.CylinderGeometry(.009,.009,.007,8).rotateZ(Math.PI/2);
      part(group,screw,titanium,s*(span+.009),tailY+lift+(z<0?.034:.012),tailZ+z);
    }
    for(const z of [.086,.165]){
      part(group,new T.CylinderGeometry(.011,.012,.008,6),titanium,x,tailY+.014,tailZ+z);
    }
  }
  batchParts(group);
  return group;
}
