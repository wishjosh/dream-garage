// A closed airfield. Runway coordinates are shared with the two lanes and the finish camera.
import * as T from '../vendor/three.module.js';
import {addPanorama,PANORAMAS} from '../course-panorama.mjs?v=marina-cups-1';
import {trackFrame} from '../race-core.mjs?v=marina-cups-1';
import {START} from './drag-strip.mjs?v=songdo-garden-1';
import {RUNWAY} from './drag-rules.mjs?v=songdo-garden-1';

export async function buildRunway(scene,track,renderer){
 const sky=new T.HemisphereLight(),sun=new T.DirectionalLight();
 scene.add(sky,sun);
 const loader=new T.TextureLoader();
 const [,road]=await Promise.all([
  addPanorama(scene,track,renderer,{sun,hemisphere:sky,spec:PANORAMAS['drift-park-1']}),
  loader.loadAsync('./assets/materials/asphalt-color.jpg')
 ]);
 scene.fog=new T.FogExp2('#eab399',.0038);
 sky.intensity=1.6;renderer.toneMappingExposure=1.08;
 const f=trackFrame(track,START),field=new T.Group();
 field.name='Sunset runway';field.position.set(f.x,0,f.z);field.rotation.y=Math.atan2(f.tx,f.tz);scene.add(field);
 const length=RUNWAY.length;
 road.wrapS=road.wrapT=T.RepeatWrapping;road.colorSpace=T.SRGBColorSpace;
 road.repeat.set(5,(length+800)/9);road.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 function plane(w,d,y,material){
  const mesh=new T.Mesh(new T.PlaneGeometry(w,d).rotateX(-Math.PI/2),material);
  mesh.position.set(0,y,length/2);field.add(mesh);
 }
 plane(1700,length+1400,-.08,new T.MeshLambertMaterial({color:'#85734f'}));
 plane(45,length+800,.04,new T.MeshStandardMaterial({map:road,roughness:.76,color:'#999698'}));
 const unit=new T.BoxGeometry(),bars=[],pose=new T.Object3D();
 function box(x,y,z,w,h,d,color,ry=0,rz=0){
  pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(0,ry,rz);pose.updateMatrix();
  bars.push([pose.matrix.clone(),new T.Color(color)]);
 }
 const white='#f8efda',steel='#48515a',glass='#21384a',amber='#ffad39',lit=new T.Color(5,2.5,.78);
 // Threshold stripes, tyre paths, edge lights and distance bars give a consistent speed reference.
 for(const side of [-1,1]){
  box(side*10,.052,length/2,.23,.012,length+210,white);
  box(side*17,.052,length/2,.12,.012,length+220,amber);
  box(side*56,-.03,length/2,64,.075,length+350,'#79777a');
  for(let n=0;n<6;n++)box(side*(4+n*.93),.055,13,.62,.014,14,white);
  for(let z=-50;z<length+125;z+=12){
   box(side*11,.12,z,.4,.22,.34,steel);
   box(side*11,.265,z,.24,.095,.21,z>length-200?new T.Color(5,.4,.08):lit);
   box(side*9.2,.056,z,.28,.017,3,white);
  }
  for(let z=100;z<length;z+=100){
   for(let i=0;i<(z===500?4:2);i++)box(side*(8-i*.74),.054,z,.46,.015,13,white);
   box(side*13,1,z,.15,2,.12,steel);
   box(side*13,1.7,z,2.1,1.15,.12,glass);
   box(side*13,2.22,z,2.12,.1,.14,amber);
  }
  for(let z=-90;z<length+160;z+=56){
   box(side*25,7,z,.17,14,.17,steel);box(side*25,14,z,3,.4,.4,steel);
   for(const dx of [-1,0,1])box(side*25+dx,13.85,z-.23,.65,.25,.12,lit);
  }
 }
 // Distance remaining, readable on either side without looking away from the road.
 const signs=document.createElement('canvas');signs.width=256;signs.height=1152;
 const ink=signs.getContext('2d');ink.textAlign='center';ink.font='bold 98px Arial';
 ink.fillStyle='#15212b';ink.fillRect(0,0,256,1152);ink.fillStyle='#fff4b8';
 for(let i=1;i<=9;i++)ink.fillText(String(length-100*i),128,(i-1)*128+100);
 const atlas=new T.CanvasTexture(signs);atlas.colorSpace=T.SRGBColorSpace;
 const sign=new T.MeshBasicMaterial({map:atlas});
 for(let i=1;i<=9;i++){
  const face=new T.PlaneGeometry(2.1,1.05),uv=face.attributes.uv;
  for(let j=0;j<uv.count;j++)uv.setY(j,(9-i+uv.getY(j))/9);
  for(const side of [-1,1]){
   const panel=new T.Mesh(face,sign);panel.rotation.y=Math.PI;
   panel.position.set(side*13,1.67,i*100-.067);field.add(panel);
  }
 }
 // Terminal glazing, overhanging roofs and hangars.
 function terminal(x,z,n){
  const side=Math.sign(x),front=x-side*13;
  box(x,5,z,26,10,n,'#b4b1aa');box(x,10.6,z,32,1.25,n+3,white);
  box(front,5,z,.5,8,n,glass);
  for(let d=-n/2;d<n/2;d+=4){
   box(front-side*.35,5,z+d,.7,10,.25,steel);
   box(front-side*.29,7.8,z+d+2,.07,.25,3.7,lit);
  }
  box(front-side,4.8,z,3,.55,n,'#c3c1b4');
 }
 terminal(58,103,224);terminal(-83,460,210);terminal(66,925,246);
 for(const z of [95,240,670,750,1020]){
  const x=z<300||z>900?-95:83;
  box(x,8,z,44,16,60,'#928d87');box(x,16,z,47,1.4,62,white);
  box(x-Math.sign(x)*22,6,z,.8,12,50,'#484b53');
  for(let i=-2;i<=2;i++)box(x-Math.sign(x)*22.5,6,z+10*i,.3,12,.23,steel);
 }
 function tower(x,z,h){
  box(x,h/2,z,6,h,7,'#bcbbb7');
  for(const side of [-1,1])box(x+side*3.1,h/2,z,.48,h,2,steel);
  box(x,h-5,z,12,2,12,steel);box(x,h-3,z,14,2.4,13,white);
  box(x,h,z,13,4,12,glass);box(x,h+2.4,z,16,1,15,steel);
  for(let i=-3;i<=3;i++)box(x+i*2,h,z-6,.16,4.2,.23,'#abb3bc');
  box(x,h+6,z,.28,8,.28,steel);box(x,h+10,z,.42,.48,.42,new T.Color(5,.04,.02));
  box(x,h-1.75,z,14.3,.15,13.4,lit);
 }
 tower(35,129,33);tower(-46,785,44);
 // Parked jets share the same fuselage, swept wings and tail.
 const jet=new T.Group(),alloy=new T.MeshStandardMaterial({color:'#e4e6e9',roughness:.37});
 const navy=new T.MeshStandardMaterial({color:'#1b4163'});
 function part(geo,material,x,y,z){
  const m=new T.Mesh(geo,material);m.position.set(x,y,z);jet.add(m);return m;
 }
 const body=new T.LatheGeometry([[0,-19],[1,-17],[1.9,-13],[2,9],[1.75,13],[.98,16],[.46,17],[0,17.4]].map(p=>new T.Vector2(...p)),16);
 part(body,alloy,0,4,0).rotation.x=Math.PI/2;
 const fin=new T.Shape();fin.moveTo(-17,4);fin.lineTo(-19,12);fin.lineTo(-16,12);fin.lineTo(-10,4);
 part(new T.ExtrudeGeometry(fin,{depth:.38,bevelEnabled:false}),navy,.19,0,0).rotation.y=-Math.PI/2;
 for(const side of [-1,1]){
  for(const [span,z,depth] of [[18,-2,3.2],[6,-15,1.9]]){
   part(new T.BoxGeometry(span,.34,depth),alloy,side*span*.47,3.5,z).rotation.y=side*.36;
  }
  part(new T.CylinderGeometry(1.1,1,3.8,16),alloy,side*6,2.2,1).rotation.x=Math.PI/2;
  part(new T.CircleGeometry(.9,16),navy,side*6,2.2,2.91);
  part(new T.BoxGeometry(.45,2.3,1.4),navy,side*2,1.15,-1);
 }
 part(new T.BoxGeometry(.36,2.9,.8),navy,0,1.45,11);
 const windows=new T.InstancedMesh(new T.BoxGeometry(.12,.38,.3),navy,42);
 for(const side of [-1,1]){
  for(let i=0;i<21;i++)windows.setMatrixAt(i+(side===1?21:0),new T.Matrix4().makeTranslation(side*1.95,4.45,i-11));
  part(new T.BoxGeometry(.15,.2,21),navy,side*1.99,3.68,-1);
  part(new T.BoxGeometry(.28,.62,.98),navy,side*1.07,4.63,15.25).rotation.y=-side*.33;
  part(new T.BoxGeometry(.8,.5,.2),navy,side*.42,4.6,15.96).rotation.y=side*.25;
  for(const z of [-1,11])part(new T.CylinderGeometry(.48,.48,.45,10),navy,side*(z<0?2:.2),.48,z).rotation.z=Math.PI/2;
 }
 jet.add(windows);
 for(const [x,z,angle] of [[-42,66,2.30],[48,355,-2.25],[-46,548,2.45],[39,933,-2.45]]){
  const aircraft=jet.clone();aircraft.position.set(x,0,z);aircraft.rotation.y=angle;field.add(aircraft);
  box(x,.018,z,6,.01,32,'#474350',angle);box(x,.021,z-3,32,.01,3,'#474350',angle);
 }
 const mesh=new T.InstancedMesh(unit,new T.MeshLambertMaterial(),bars.length);
 bars.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
 field.add(mesh);
 return {groundHeight:()=>0,tick(){},update(){}};
}
