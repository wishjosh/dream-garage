import * as T from '../dist/vendor/three.module.js';

const down=new T.Vector3(0,-1,0);
const round=value=>Math.round(value*1000)/1000;

// Donor-specific livery and camera anchors from the original fitted coupes.
// Measure wing foot height on the simplified deck and flames on the actual
// outlet lips. The material named Exhaust only reaches the inner pipes.
const anchors={
  c:{mount:{tailZ:-1.83,noseY:.145,noseZ:1.96,width:.91},hood:{height:.98,forward:.88,lateral:.07},
     ink:{doorY:.52,hoodZ:1.54,roofZ:-.26,roofY:.98,stickerY:.48}},
  d:{mount:{tailZ:-1.84,noseY:.16,noseZ:2.015,width:.89},hood:{height:1.05,forward:.84,lateral:.07},
     ink:{doorY:.595,hoodZ:1.31,roofZ:-.33,roofY:1.10,stickerY:.57}},
};

export function measureCoupeFit({body,source,scale,center,family}){
  const {mount,hood,ink}=anchors[family];
  const surfaces=body.listPrimitives().map(part=>{
    const geometry=new T.BufferGeometry()
      .setAttribute('position',new T.BufferAttribute(part.getAttribute('POSITION').getArray(),3))
      .setIndex(new T.BufferAttribute(part.getIndices().getArray(),1));
    const mesh=new T.Mesh(geometry);
    mesh.material.name=part.getMaterial().getName();
    return mesh;
  });
  const deck=new T.Raycaster(new T.Vector3(.47,3,mount.tailZ+.13),down).intersectObjects(surfaces)[0];
  if(!deck)throw Error('Missing wing mount for '+family);
  const lip=family==='c'?'Alloy_Black • lip':'Chrome';
  const exhaustVertices=[];
  for(const part of source.listPrimitives().filter(part=>part.getMaterial().getName()===lip)){
    const points=part.getAttribute('POSITION').getArray();
    for(let i=0;i<points.length;i+=3){
      const point=new T.Vector3(...center.map((v,j)=>(points[i+j]-v)*scale));
      if(point.x>0&&point.y<.6&&point.z<-1.8)exhaustVertices.push(point);
    }
  }
  if(!exhaustVertices.length)throw Error('Cannot locate the '+family+' exhaust rim');
  // Use the trailing rim, clear of the diffuser. The effect mirrors this outlet.
  const rearZ=Math.min(...exhaustVertices.map(point=>point.z));
  const rim=new T.Box3().setFromPoints(exhaustVertices.filter(point=>point.z<=rearZ+.008));
  const outlet=rim.getCenter(new T.Vector3());
  const pipes=[outlet.x,outlet.y,rearZ-.003].map(round);
  return {mount:{...mount,tailY:round(deck.point.y)},hood,pipes,ink};
}
