import * as T from '../vendor/three.module.js';

// Cache the static architecture, not the cars. The light follows the player
// in large tiles so that its direction is constant and the map stays still.
export function roadsideShadows({scene,renderer,roadside,sun,track}){
 const direction=sun.position.clone().normalize();
 const camera=sun.shadow.camera;
 Object.assign(camera,{left:-62,right:62,top:62,bottom:-62,near:.5,far:300});
 camera.updateProjectionMatrix();
 sun.shadow.mapSize.set(1024,1024);
 sun.shadow.bias=-.00035;sun.shadow.normalBias=.05;
 scene.add(sun.target);sun.castShadow=true;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;
 for(const part of roadside.group.children){
  if(part.name.startsWith('Roadside matte'))part.castShadow=part.receiveShadow=true;
 }
 let x0,z0;
 function update(_,player){
  if(!player)return;
  const x=Math.round(player.x/24)*24,z=Math.round(player.z/24)*24;
  if(x===x0&&z===z0)return;
  x0=x;z0=z;
  sun.target.position.set(x,0,z);
  sun.position.copy(sun.target.position).addScaledVector(direction,140);
  renderer.shadowMap.needsUpdate=true;
 }
 update(null,track.frames[0]);
 return update;
}
