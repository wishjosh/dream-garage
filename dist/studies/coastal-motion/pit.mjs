import * as T from '../../vendor/three.module.js';

const newAsset=file=>new URL(file,import.meta.url).href;
export async function buildPit(scene){
  const plate=await new T.TextureLoader().loadAsync(newAsset('service-bay.webp'));
  plate.colorSpace=T.SRGBColorSpace;
  scene.background=plate;scene.fog=null;scene.environmentIntensity=.82;
  scene.add(new T.HemisphereLight('#ffedda','#767675',1.08));
  const door=new T.DirectionalLight('#ffca94',1.85);
  door.position.set(4.3,3.4,4.7);scene.add(door);
  const fill=new T.DirectionalLight('#c5ddd9',.68);fill.position.set(-4.5,2,1.2);scene.add(fill);
  const group=new T.Group();group.name='Coastal pit 07';group.userData.sign=new T.Object3D();
  group.userData.art={id:'coastal-service-bay',floorY:.24};scene.add(group);
  return group;
}
export function framePit(camera,plate,width,height){
  const aspect=width/height,reference=plate.image.width/plate.image.height,tall=aspect<1;
  const cropX=Math.min(1,aspect/reference),cropY=Math.min(1,reference/aspect);
  plate.repeat.set(cropX,cropY);plate.offset.set((1-cropX)*(tall?.48:.5),(1-cropY)*.45);
  camera.up.set(0,1,0);camera.position.set(-4.98,1.67,-105.7);
  camera.lookAt(0,.86,-110);camera.fov=T.MathUtils.radToDeg(2*Math.atan((tall?.44:.53)/aspect));
  const targetX=tall?.50:.44,targetY=tall?.55:.524;
  camera.setViewOffset(width,height,width*(.5-targetX),height*(.5-targetY),width,height);camera.updateProjectionMatrix();
}
export {parkCar} from './car-contact.mjs';
export {installCoastalRaceUI as installPitUI} from './race.mjs?v=new-garage-default-1';
