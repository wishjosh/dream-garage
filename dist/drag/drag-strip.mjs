// What the drag race adds to the marina straight: a start line, a dashed middle line and one gate at the finish.
import * as T from '../vendor/three.module.js';
import {trackFrame} from '../race-core.mjs?v=marina-cups-1';
import {LENGTH} from './drag-rules.mjs?v=songdo-garden-1';

// The straight begins 200 m before the lap line. The cars stand a little way into it.
export const START=-194;
// Half the space between the two lanes, and how far the nose is ahead of the middle of a car (m).
export const LANE=1.5,NOSE=2.35;
// Dashes of the middle line, ten metres apart.
const dashCount=length=>Math.floor((length-6)/10)+1;

function checker(columns,rows){
 const c=document.createElement('canvas'),size=8;c.width=columns*size;c.height=rows*size;
 const ink=c.getContext('2d');ink.fillStyle='#14171c';ink.fillRect(0,0,c.width,c.height);ink.fillStyle='#e9e8e2';
 for(let y=0;y<rows;y++)for(let x=y%2;x<columns;x+=2)ink.fillRect(x*size,y*size,size,size);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.magFilter=T.NearestFilter;t.anisotropy=4;return t;
}
// The lap line of the circuit lies halfway down the strip, with a chequered gate of its own. In this race only one line may
// look like the finish, so the old one and the old middle dashes are folded away. The page is reloaded for any other race.
function clearLapLine(scene,group){
 group.updateMatrixWorld(true);
 const home=group.matrixWorld.clone().invert(),v=new T.Vector3(),m=new T.Matrix4(),none=new T.Matrix4().makeScale(0,0,0),lap=-START;
 scene.traverse(o=>{
  if(o.name==='Marina architecture and streets'&&o.isInstancedMesh){
   let found=0;
   for(let i=0;i<o.count;i++){
    o.getMatrixAt(i,m);v.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld).applyMatrix4(home);
    if(v.y<.1&&(Math.abs(v.z-lap-.4)<1&&Math.abs(v.x)<7.52&&Math.abs(v.y-.076)<.006||Math.abs(v.x)<.2&&v.z>-4&&v.z<LENGTH+8)){o.setMatrixAt(i,none);found++;}
   }
   if(found)o.instanceMatrix.needsUpdate=true;
  }else if(o.name.startsWith('Roadside ')&&o.isMesh&&!o.isInstancedMesh&&!o.geometry.index){
   const p=o.geometry.attributes.position;let found=0;
   for(let i=0;i<p.count;i+=3){
    let inside=true;
    for(let k=0;k<3&&inside;k++){v.fromBufferAttribute(p,i+k).applyMatrix4(o.matrixWorld).applyMatrix4(home);inside=Math.abs(v.z-lap-2)<.8&&Math.abs(v.x)<10.6;}
    if(inside){for(let k=0;k<3;k++)p.setXYZ(i+k,0,-50,0);found++;}
   }
   if(found)p.needsUpdate=true;
  }
 });
}
export function buildStrip(scene,track,distance=LENGTH){
 const COUNT=dashCount(distance);
 const f=trackFrame(track,START),heading=Math.atan2(f.tx,f.tz),group=new T.Group();
 group.name='Drag strip';group.position.set(f.x,0,f.z);group.rotation.y=heading;scene.add(group);
 // Inside the group z runs down the road and x points to the left of the driver.
 const paint=new T.MeshStandardMaterial({color:'#d9d8d0',roughness:.55,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
 const flat=(w,l,x,z,material=paint)=>{const m=new T.Mesh(new T.PlaneGeometry(w,l).rotateX(-Math.PI/2),material);m.position.set(x,.074,z);m.renderOrder=-8;group.add(m);return m;};
 flat(15.4,.4,0,NOSE+.25);
 const dashes=new T.InstancedMesh(new T.PlaneGeometry(.16,4).rotateX(-Math.PI/2),paint,COUNT),at=new T.Matrix4();
 for(let i=0;i<COUNT;i++)dashes.setMatrixAt(i,at.makeTranslation(0,.074,8+i*10));
 dashes.renderOrder=-8;dashes.frustumCulled=false;group.add(dashes);
 const end=distance+NOSE,line=new T.MeshStandardMaterial({map:checker(18,3),roughness:.5,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
 flat(16.2,2.7,0,end+1.35,line);
 const steel=new T.MeshStandardMaterial({color:'#2b323b',metalness:.5,roughness:.45}),picture=checker(26,2);
 const cloth=new T.MeshStandardMaterial({map:picture,emissiveMap:picture,emissive:'#ffffff',emissiveIntensity:.34,roughness:.7});
 const block=(w,h,l,x,y,z,material=steel)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,l),material);m.position.set(x,y,z);group.add(m);};
 for(const side of [-1,1])block(.42,7.2,.42,side*9.7,3.6,end);
 block(19.8,.22,.5,0,7.2,end);block(19.8,.22,.5,0,5.55,end);
 block(18.9,1.44,.3,0,6.37,end,cloth);
 if(distance===LENGTH)clearLapLine(scene,group);
 return {heading,x:f.x,z:f.z,tx:f.tx,tz:f.tz,length:track.length};
}
