import * as T from '../dist/vendor/three.module.js';

const down=new T.Vector3(0,-1,0), side=new T.Vector3(-1,0,0), back=new T.Vector3(0,0,1);
const round=value=>Math.round(value*1000)/1000;
const samples=(start,count,step)=>Array.from({length:count},(_,i)=>start+i*step);

// Measure the same near shell the game renders. Keep the stock wing out of the rays.
export function measureG2Fit({body,wing,source,scale,center}){
  const surfaces=body.listPrimitives().map(part=>{
    const geometry=new T.BufferGeometry()
      .setAttribute('position',new T.BufferAttribute(part.getAttribute('POSITION').getArray(),3))
      .setIndex(new T.BufferAttribute(part.getIndices().getArray(),1));
    const mesh=new T.Mesh(geometry);
    mesh.material.name=part.getMaterial().getName();
    return mesh;
  });
  const ray=(x,y,z,direction)=>new T.Raycaster(new T.Vector3(x,y,z),direction).intersectObjects(surfaces)[0];
  const tops=samples(-1.15,110,.03).map(z=>ray(0,3,z,down)).filter(Boolean);
  const cabin=tops.filter(hit=>Math.abs(hit.point.z)<.8);
  if(!cabin.length)throw Error('Cannot measure the G2 cabin');
  const roofMax=Math.max(...cabin.map(hit=>hit.point.y));
  const roof=cabin.filter(hit=>hit.point.y>=roofMax-.035);
  const roofZ=(roof[0].point.z+roof.at(-1).point.z)/2;
  const hoodStart=tops.find(hit=>hit.point.z>1&&hit.point.y<roofMax-.25&&hit.object.material.name==='Paint');
  const hoodZ=T.MathUtils.clamp((hoodStart?.point.z??1.33)+.22,1.45,1.72);
  const forward=hoodZ-.32;
  const lensBase=ray(.07,3,forward,down)?.point.y??.85;

  const wingBox=new T.Box3();
  for(const part of wing.listPrimitives()){
    const points=part.getAttribute('POSITION').getArray();
    for(let i=0;i<points.length;i+=3)wingBox.expandByPoint(new T.Vector3().fromArray(points,i));
  }
  const tailZ=(wingBox.min.z+wingBox.max.z)/2-.045;
  const deck=ray(.47,3,tailZ+.13,down)?.point.y??.95;
  const noseZ=2.04;
  const underside=new T.Raycaster(new T.Vector3(0,-1,noseZ),new T.Vector3(0,1,0)).intersectObjects(surfaces)[0];

  const pipesBox=new T.Box3();
  for(const part of source.listPrimitives().filter(part=>part.getMaterial().getName()==='Exhaust')){
    const points=part.getAttribute('POSITION').getArray();
    for(let i=0;i<points.length;i+=3){
      if(points[i]<=0)continue;
      pipesBox.expandByPoint(new T.Vector3(...center.map((v,j)=>(points[i+j]-v)*scale)));
    }
  }
  const pipes=pipesBox.isEmpty()?[.463,.22,-2.196]:[
    (pipesBox.min.x+pipesBox.max.x)/2,(pipesBox.min.y+pipesBox.max.y)/2,pipesBox.min.z-.003,
  ].map(round);
  const door=samples(.41,25,.02).filter(y=>{
    const hit=ray(3,y,-.03,side);
    return hit?.object.material.name==='Paint'&&hit.face.normal.x>.65;
  });
  const doorY=door.length?T.MathUtils.clamp((door[0]+door.at(-1))/2,.55,.75):.65;
  const tailLight=surfaces.find(mesh=>mesh.material.name==='Tail');
  tailLight?.geometry.computeBoundingBox();
  const tailHint=(tailLight?.geometry.boundingBox.min.y??.72)-.15;
  const rear=ray(0,tailHint,-4,back);
  const tailY=rear?.object.material.name==='Paint'?tailHint:.57;
  return {
    mount:{tailY:round(deck),tailZ:round(tailZ),noseY:round((underside?.point.y??.055)+.035),noseZ,width:round(wingBox.max.x+.024)},
    hood:{height:round(lensBase+.13),forward:round(forward),lateral:.07},
    pipes,
    ink:{doorY:round(doorY),doorSize:[.72,.34],hoodZ:round(hoodZ),roofZ:round(roofZ),
      roofY:round(roofMax-.13),tailY:round(tailY),stickerY:round(tailY+.05),tailSize:[.42,.22]},
  };
}
