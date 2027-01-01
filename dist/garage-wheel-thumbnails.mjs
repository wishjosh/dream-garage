import * as T from './vendor/three.module.js';

function thumbnails({items,makeModel,environment,disposeModel,select,frame}) {
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(156,120);
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.04;
  const scene=new T.Scene();
  scene.environment=environment;
  scene.environmentIntensity=.8;
  const light=new T.DirectionalLight('#f4f8ff',2.3);
  light.position.set(-4,5,3);
  const rim=new T.DirectionalLight('#dce8fe',1.55);
  rim.position.set(1,3,-4);
  scene.add(new T.HemisphereLight('#edf3fa','#6d747d',1.4),light,rim);
  const camera=new T.PerspectiveCamera(30,156/120,.001,100);
  const images={};
  try {
    for(const item of items){
      const model=makeModel(item);
      try {
        model.updateMatrixWorld(true);
        const source=select(model,item);
        if(!source)continue;
        const part=source.clone(true), mount=new T.Group();
        part.matrix.copy(source.matrixWorld);
        part.matrix.decompose(part.position,part.quaternion,part.scale);
        mount.add(part);
        scene.add(mount);
        const box=new T.Box3().setFromObject(part);
        frame(camera,box,item);
        camera.updateMatrixWorld();
        renderer.render(scene,camera);
        images[item.id]=renderer.domElement.toDataURL('image/png');
        scene.remove(mount);
      } finally {
        disposeModel(model);
      }
    }
  } finally {
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return images;
}

export function wheelThumbnails({rig,...options}) {
  const wheel=rig.wheels[0];
  return thumbnails({...options,
    select:model=>model.getObjectByName(wheel.name),
    frame(camera,box){
      const center=box.getCenter(new T.Vector3()), size=box.getSize(new T.Vector3());
      const radius=Math.max(size.y,size.z)*.5;
      camera.position.copy(center).add(new T.Vector3((Math.sign(wheel.position[0])||1)*radius*4.45,radius*.29,radius*.55));
      camera.lookAt(center);
    },
  });
}

export function wingThumbnails(options) {
  return thumbnails({...options,
    select:(model,{id})=>id==='none'?model:model.getObjectByName(id==='stock'?'StockWing':'Wing_'+id),
    frame(camera,box,{id}){
      const center=box.getCenter(new T.Vector3()), size=box.getSize(new T.Vector3());
      if(id==='none'){
        center.y=box.min.y+size.y*.65;
        center.z=box.min.z+size.z*.12;
      }
      const distance=Math.max(size.x*1.61,size.y*2.10);
      camera.position.copy(center).add(new T.Vector3(distance*.25,distance*.53,-distance*.81));
      camera.lookAt(center);
    },
  });
}

export function styleThumbnails(group,options) {
  if(group==='wheelShape')return wheelThumbnails(options);
  return thumbnails({...options,
    select:model=>model,
    frame(camera,box){
      const center=box.getCenter(new T.Vector3()), size=box.getSize(new T.Vector3());
      const aim=center.clone();
      if(group==='splitter'){
        aim.set(center.x,box.min.y+size.y*.18,box.max.z-size.z*.024);
        camera.position.copy(aim).add(new T.Vector3(-.36,.19,3.75));
      }else if(group==='diffuser'||group==='stopLamp'){
        aim.set(center.x,box.min.y+size.y*(group==='diffuser'?.21:.48),box.min.z+size.z*.045);
        camera.position.copy(aim).add(new T.Vector3(-.23,.15,-2.68));
      }else if(group==='exhaust'){
        aim.set(center.x,box.min.y+size.y*.37,box.min.z+size.z*.045);
        camera.position.copy(aim).add(new T.Vector3(-.32,.20,-3.75));
      }else if(group==='glass'){
        aim.set(center.x,box.min.y+size.y*.77,center.z+size.z*.10);
        camera.position.copy(aim).add(new T.Vector3(-1.42,1.32,2.39));
      }else{
        aim.y=box.min.y+size.y*.47;
        camera.position.copy(aim).add(new T.Vector3(-size.z*1.68,0,0));
      }
      camera.lookAt(aim);
    },
  });
}
