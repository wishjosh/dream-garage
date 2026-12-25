import * as T from '../../vendor/three.module.js';

export function parkCar(car,shadow,[sx,sy,sz]=[1,1,1]){
  if(shadow){
    const ao=new T.Mesh(new T.PlaneGeometry(2.77*sx,5.35*sz),new T.MeshBasicMaterial({
      map:shadow,blending:T.MultiplyBlending,transparent:true,toneMapped:false,depthWrite:false,
      premultipliedAlpha:true,polygonOffset:true,polygonOffsetFactor:-1,
    }));
    ao.rotation.x=-Math.PI/2;ao.position.y=.005;ao.renderOrder=1;
    car.add(ao);car.userData.dreamOwned.materials.push(ao.material);car.userData.dreamOwned.geometry.push(ao.geometry);
  }
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d'),fade=ctx.createRadialGradient(64,64,6,64,64,63);
  fade.addColorStop(0,'rgba(29,22,18,.95)');fade.addColorStop(.48,'rgba(29,22,18,.66)');fade.addColorStop(1,'rgba(29,22,18,0)');
  ctx.fillStyle=fade;ctx.fillRect(0,0,128,128);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const m=new T.MeshBasicMaterial({map,transparent:true,toneMapped:false,depthWrite:false});
  const plane=new T.PlaneGeometry(1,1);car.userData.dreamOwned.materials.push(m);car.userData.dreamOwned.geometry.push(plane);
  m.addEventListener('dispose',()=>map.dispose());
  const contact=(x,z,w,l,sort)=>{
    const sm=new T.Mesh(plane,m);sm.rotation.x=-Math.PI/2;sm.scale.set(w,l,1);sm.position.set(x,.008,z);sm.renderOrder=sort;car.add(sm);
  };
  contact(-.12*sx,-.22*sz,3.25*sx,5.24*sz,2);
  for(const id of ['fl','fr','rl','rr']){
    const wheel=car.getObjectByName('wheel_'+id);
    if(wheel)contact(wheel.position.x,wheel.position.z,.57*sy,.75*sy,3);
  }
}
