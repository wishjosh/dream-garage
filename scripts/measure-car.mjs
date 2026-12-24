// Sweep a tyre cylinder against painted triangles, in the wheel's steered frame.
// Clip to the tread width before measuring edge distances in the wheel plane.
import {Vector3} from '../dist/vendor/three.module.js';
const round=x=>Math.round(x*10000)/10000;
export const MODEL_SCALE=4.48/4.616; // published green car, including its stock wing
function clearance(faces,hub,radius,width,angle){
  let gap=Infinity;
  for(const face of faces){
    let points=face.map(p=>p.clone().sub(hub).applyAxisAngle(up,-angle));
    for(const sign of [-1,1]){
      const clipped=[];
      for(let i=0;i<points.length;i++){
        const p=points[i],q=points[(i+1)%points.length];
        if(sign*p.x<=width)clipped.push(p);
        if((sign*p.x<=width)!==(sign*q.x<=width))clipped.push(p.clone().lerp(q,(sign*width-p.x)/(q.x-p.x)));
      }
      points=clipped;
    }
    for(let i=0;i<points.length;i++){
      const p=points[i],q=points[(i+1)%points.length];
      const z=q.z-p.z,y=q.y-p.y;
      const t=Math.min(1,Math.max(0,-(p.y*y+p.z*z)/(y*y+z*z||1)));
      gap=Math.min(gap,Math.hypot(p.y+t*y,p.z+t*z)-radius);
    }
  }
  return gap;
}
const up=new Vector3(0,1,0);
export function measureArch(nodes){
  const paint=nodes.get('Body').getMesh().listPrimitives().find(p=>p.getMaterial().getName()==='Paint');
  const positions=paint.getAttribute('POSITION').getArray(),indices=paint.getIndices().getArray();
  const gaps=[],travel=[],contact=[];
  for(const name of ['FL','FR','RL','RR']){
    const wheel=nodes.get('Wheel_'+name);
    const hub=new Vector3(...wheel.getTranslation());
    const xyz=wheel.getMesh().listPrimitives()[0].getAttribute('POSITION').getArray();
    let radius=0,width=0,bottom=Infinity;
    for(let i=0;i<xyz.length;i+=3){
      radius=Math.max(radius,Math.hypot(xyz[i+1],xyz[i+2]));
      width=Math.max(width,Math.abs(xyz[i]));
      bottom=Math.min(bottom,xyz[i+1]);
    }
    const faces=[];
    for(let i=0;i<indices.length;i+=3){
      const f=[0,1,2].map(j=>new Vector3().fromArray(positions,indices[i+j]*3));
      if(f.some(p=>p.distanceTo(hub)<radius+width+.16))faces.push(f);
    }
    const angles=name[0]==='F'?[-.46,-.32,-.16,0,.16,.32,.46]:[0];
    const gap=Math.min(...angles.map(angle=>clearance(faces,hub,radius,width,angle)));
    if(!Number.isFinite(gap)||gap<.001)throw Error(name+' insufficient wheel arch: '+gap+' m');
    gaps.push(round(gap));
    // Reserve clearance for lateral sweep under simultaneous steering and body roll.
    travel.push(round(Math.min(name[0]==='F'?.004:.018,gap*.30)));
    contact.push(round(bottom+hub.y));
  }
  return {gaps,contact,travel,tiltLimit:round(Math.min(.009,...gaps.map(g=>g*.55)))};
}

export function measureFit(metrics,center,decals={}){
  const scaled=value=>round(value*MODEL_SCALE);
  function point(source){
    if(!Array.isArray(source)||source.length!==3||!source.every(Number.isFinite))throw Error('Expected XYZ in metrics.json');
    return source.map((value,i)=>scaled(value-center[i]));
  }
  const {numberSpots:spots,rearLight:light}=metrics;
  const [supportX,tailY,footZ]=point(metrics.stockWing.foot);
  const [,doorY,doorZ]=point(spots.door.center),[,hoodY,hoodZ]=point(spots.hood.center);
  const roof=spots.roof?.center?point(spots.roof.center):null;
  const [x,y]=point(light.center),lo=point(light.min),hi=point(light.max);
  // A continuous bar spans the centre seam. Its bounds describe the LED
  // thickness, not a slope between separate wing lights.
  const bar=lo[0]===0;
  const slope=bar?0:round((hi[1]-lo[1])/(hi[0]-lo[0]||1));
  const pipes=point(metrics.exhaust.rims.find(p=>p[0]>=0));
  pipes[2]=round(pipes[2]-.003);
  const height=round(Math.min(.40,(spots.door.clearRadius??.18)*2*MODEL_SCALE));
  return {
    mount:{supportX:Math.abs(supportX),tailY,tailZ:round(footZ-.13),width:scaled(metrics.size.width*.46),
      ...(metrics.stockWing.lipSeat?{lipSeat:metrics.stockWing.lipSeat.map(point)}:{})},
    hood:metrics.hoodCamera??{height:round(Math.max(hoodY+.48,(roof?.[1]??tailY)+.07)),forward:round(hoodZ*.55),lateral:.04},
    pipes,tail:bar?[0,hi[0],y,0]:[Math.abs(x),round((hi[0]-lo[0])*.48),round(y-slope*x),slope],
    ink:{doorY,doorZ,doorSize:[round(height*1.6),height],hoodZ,roofZ:roof?.[2]??99,
      roofY:round((hoodY+(roof?.[1]??tailY+.4))/2),stickerY:round(y-.10),
      sideZ:round(doorZ+height*.8+.15),rearZ:round(hi[2]+.10),...decals}
  };
}
