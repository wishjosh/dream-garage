import * as T from '../dist/vendor/three.module.js';

const down=new T.Vector3(0,-1,0), side=new T.Vector3(-1,0,0), back=new T.Vector3(0,0,1);
const round=value=>Math.round(value*1000)/1000;
const samples=(start,count,step)=>Array.from({length:count},(_,i)=>start+i*step);

// Measure the same near shell the game renders. Keep the stock wing out of the rays.
export function measureCoupeFit({body,wing,source,scale,center,title}){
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
  const cabin=tops.filter(hit=>Math.abs(hit.point.z)<.8&&hit.object.material.name==='Paint');
  if(!cabin.length)throw Error('Cannot measure the '+title+' painted roof');
  const roofMax=Math.max(...cabin.map(hit=>hit.point.y));
  const roof=cabin.filter(hit=>hit.point.y>=roofMax-.035);
  const roofZ=(roof[0].point.z+roof.at(-1).point.z)/2;
  const hoodStart=tops.find(hit=>hit.point.z>1&&hit.point.y<roofMax-.25&&hit.object.material.name==='Paint');
  const hoodZ=T.MathUtils.clamp((hoodStart?.point.z??1.33)+.22,1.45,1.72);
  const forward=hoodZ-.32;
  // Slide the bonnet number forward when vents break up the painted panel.
  const clearPanel=z=>[-.215,0,.215].every(offset=>[0,.15,.3].every(x=>ray(x,3,z+offset,down)?.object.material.name==='Paint'));
  const numberZ=samples(hoodZ,12,.05).find(clearPanel)??hoodZ;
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

  const exhaustVertices=[];
  for(const part of source.listPrimitives().filter(part=>part.getMaterial().getName()==='Exhaust')){
    const points=part.getAttribute('POSITION').getArray();
    for(let i=0;i<points.length;i+=3){
      const point=new T.Vector3(...center.map((v,j)=>(points[i+j]-v)*scale));
      if(point.x>0&&point.y<.6&&point.z<-1.8)exhaustVertices.push(point);
    }
  }
  if(!exhaustVertices.length)throw Error('Cannot locate the '+title+' exhaust rim');
  // Use the trailing rim, clear of the diffuser. The effect mirrors this outlet.
  const rearZ=Math.min(...exhaustVertices.map(point=>point.z));
  const rim=new T.Box3().setFromPoints(exhaustVertices.filter(point=>point.z<=rearZ+.008));
  const outlet=rim.getCenter(new T.Vector3());
  const pipes=[outlet.x,outlet.y,rearZ-.003].map(round);
  const door=samples(.41,25,.02).filter(y=>{
    const hit=ray(3,y,-.03,side);
    return hit?.object.material.name==='Paint'&&hit.face.normal.x>.65;
  });
  const doorY=door.length?T.MathUtils.clamp((door[0]+door.at(-1))/2,.55,.75):.65;
  const tailLight=surfaces.find(mesh=>mesh.material.name==='Tail');
  tailLight?.geometry.computeBoundingBox();
  const tailHint=(tailLight?.geometry.boundingBox.min.y??.72)-.15;
  const tailWidth=.42, tailBands=[];
  for(const y of samples(.41,39,.01)){
    const painted=[-.20,-.10,0,.10,.20].every(x=>{
      const hit=ray(x,y,-4,back);
      return hit?.object.material.name==='Paint'&&hit.point.z<-1.75&&hit.face.normal.z<-.57;
    });
    if(!painted)continue;
    const band=tailBands.at(-1);
    if(band&&y-band[1]<.011)band[1]=y;
    else tailBands.push([y,y]);
  }
  const tailBand=tailBands.sort(([a,b],[c,d])=>(d-c)-(b-a))[0];
  if(!tailBand)throw Error('Cannot locate the '+title+' rear number panel');
  const tailHeight=Math.min(.22,Math.max(.08,tailBand[1]-tailBand[0]-.02));
  const tailY=T.MathUtils.clamp(tailHint,tailBand[0]+tailHeight/2,tailBand[1]-tailHeight/2);
  return {
    mount:{tailY:round(deck),tailZ:round(tailZ),noseY:round((underside?.point.y??.055)+.035),noseZ,width:round(wingBox.max.x+.024)},
    hood:{height:round(lensBase+.13),forward:round(forward),lateral:.07},
    pipes,
    ink:{doorY:round(doorY),doorSize:[.72,.34],hoodZ:round(numberZ),roofZ:round(roofZ),
      roofY:round(roofMax-.13),tailY:round(tailY),stickerY:round(tailY+.05),tailSize:[tailWidth,round(tailHeight)]},
  };
}
