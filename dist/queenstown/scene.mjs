import * as T from '../vendor/three.module.js';
import {trackFrame} from '../race-core.mjs?v=marina-cups-1';
import {flatCircuitTurns} from '../track-turns.mjs?v=marina-cups-1';
import {kerbStrip} from '../fine-motion.mjs?v=marina-cups-1';
import {groundPictures} from '../course-panorama.mjs?v=marina-cups-1';
import {roadsideShadows} from '../roadside/course-shadows.mjs?v=world-tour-1';
import {town} from './town.mjs?v=queenstown-1';
import {horizon} from './horizon.mjs?v=songdo-garden-1';
export function sky(scene,track,radius=6250){
 const mesh=new T.Mesh(new T.SphereGeometry(radius,40,20),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,vertexShader:`varying vec3 ray;
 void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 uniforms:{warm:{value:['marina','circuit'].includes(track.city)?1:track.city==='marrakech'?.35:0}},
 fragmentShader:`varying vec3 ray;uniform float warm;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float n(vec2 p){vec2 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);return mix(mix(hash(i),hash(i+vec2(1,0)),a.x),mix(hash(i+vec2(0,1)),hash(i+1.),a.x),a.y);}
 void main(){
 vec3 r=normalize(ray);
 float h=max(.01,r.y);
 vec3 col=mix(vec3(.80,.90,.98),vec3(.22,.55,.83),smoothstep(.0,.68,pow(h,.74)));
 col=mix(col,mix(vec3(1.,.69,.51),vec3(.21,.31,.57),smoothstep(.0,.54,pow(h,.74))),warm);
 vec2 p=r.xz/(h+.045)*vec2(1.8,2.7);
 float c=.55*n(p)+.25*n(p*2.23)+.13*n(p*5.7)+.07*n(p*12.);
 col=mix(col,vec3(1.,.99,.97),smoothstep(.53,.78,c)*smoothstep(.04,.25,h)*.85);
 float light=max(0.,dot(r,normalize(vec3(-.60,.85,-.32))));
 gl_FragColor=vec4(col+vec3(1.,.88,.63)*(.38*pow(light,13.)+.7*pow(light,320.)),1.);
 }`}));
 mesh.renderOrder=-100;mesh.frustumCulled=false;scene.add(mesh);
}
function land(scene,track,field){
 const geo=new T.PlaneGeometry(1920,1728,242,216).rotateX(-Math.PI/2);
 const pos=geo.attributes.position,colors=[],c=new T.Color();
 for(let i=0;i<pos.count;i++){
  const stretch=a=>Math.sign(a)*(Math.abs(a)*.75+Math.max(0,Math.abs(a)-735)*2.6);
  const x=stretch(pos.getX(i)),z=stretch(pos.getZ(i)),h=track.height(x,z);
  pos.setX(i,x);pos.setZ(i,z);geo.attributes.uv.setXY(i,x/1920,z/1728);
  pos.setY(i,h-.72);
  c.set(h<2.4?'#ffeaca':h<45?'#b5ebd4':'#95cdbc');
  c.multiplyScalar(1.55*(.94+.15*Math.sin(x/18+z/25)*Math.sin(z/8))*(h>60?.78:1));
  colors.push(c.r,c.g,c.b);
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
 field.wrapS=field.wrapT=T.RepeatWrapping;field.repeat.set(90,81);
 const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({map:field,vertexColors:true}));
 mesh.receiveShadow=true;scene.add(mesh);
}
export function paintSign(w,h,painter){
 const c=document.createElement('canvas');c.width=w;c.height=h;painter(c.getContext('2d'),w,h);
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 return new T.MeshBasicMaterial({map,side:T.DoubleSide,toneMapped:false});
}
export function boards(scene,track,box){
 function face(s,lat,y,w,h,m,angle=0){
  const f=trackFrame(track,s),p=new T.Mesh(new T.PlaneGeometry(w,h),m);
  p.position.set(f.x+lat*f.rx,track.height(f.x,f.z)+y,f.z+lat*f.rz);
  p.rotation.y=Math.atan2(-f.tx,-f.tz)+angle;scene.add(p)
 }
 const banner=paintSign(2048,192,(g,w,h)=>{
  g.fillStyle='#103040';g.fillRect(0,0,w,h);g.fillStyle=track.colour||'#4be3ba';g.fillRect(0,h-12,w,12);
  for(let i=0;i<6;i++)for(let j=0;j<4;j++)for(let u of [0,w-270])if((i+j)%2)g.fillRect(u+45*i,j*45,45,45);
  g.font='italic 900 132px Arial';g.textAlign='center';g.fillStyle='#fff';g.fillText(track.sign?track.sign.split('').join(' '):'Q U E E N S T O W N',w*.5,139,1400)
 });
 for(const side of [-1,1])box(0,side*9.35,3.6,.6,7.4,.64,'#243742');
 box(0,0,6.4,19.5,1.86,.54,'#203648');
 face(-.29,0,6.4,19.5,1.85,banner);
 const arrows=[-1,1].map(dir=>paintSign(512,200,(g,w,h)=>{
  g.fillStyle='#141f29';g.fillRect(0,0,w,h);g.fillStyle='#ffcb38';
  for(let x=81;x<w;x+=173){g.beginPath();for(let [a,b] of [[-76,9],[4,9],[76,100],[4,191],[-76,191],[-4,100]])g.lineTo(x+dir*a,b);g.closePath();g.fill()}
 }));
 for(const t of flatCircuitTurns(track)){
  for(const ofs of [0,13,26]){
   const side=-t.direction,s=t.start+ofs;
   box(s,side*9.45,.82,.12,1.62,.12,'#505155');
   face(s-.31,side*9.45,1.9,3.26,1.28,arrows[t.direction<0?1:0],t.direction*.34);
  }
 }
}
export async function buildQueenstown(scene,track,{renderer}){
 const dusk=['marina','circuit'].includes(track.city);
 const sun=new T.DirectionalLight(dusk?'#ffc187':'#fff1d6',dusk?1.75:2.58);sun.position.set(-600,dusk?340:850,-320);
 scene.add(new T.HemisphereLight('#daeaff','#b7a485',1.56),sun);
 scene.fog=new T.Fog(dusk?'#f6c1ab':'#b5cfdf',130,1380);scene.background=new T.Color('#9fc4dd');
 scene.environmentIntensity=.6;renderer.toneMappingExposure=1.03;
 sky(scene,track);if(!track.city)horizon(T,scene,track);
 const [map,normalMap,{field}]=await Promise.all(['asphalt-color.jpg','asphalt-normal-512.jpg'].map(file=>new T.TextureLoader().loadAsync(new URL('../assets/materials/'+file,import.meta.url).href)).concat(groundPictures(renderer)));
 map.colorSpace=T.SRGBColorSpace;
 for(const t of [map,normalMap]){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4}
 if(track.city){const {cityScene}=await import('../cities/terrain.mjs?v=songdo-garden-1');await cityScene(T,scene,track,field)}else land(scene,track,field);
 const material=(color,props={})=>new T.MeshStandardMaterial({color,roughness:.89,...props});
 const accent=track.colour?new T.Color(track.colour).toArray():[.015,.37,.33];
 function strip(u,y,v,h,mat,alt=false){
  const positions=[],uv=[],ids=[],color=[],n=track.frames.length;
  for(let i=0;i<=n;i++){
   const f=track.frames[i%n];
   for(const [a,b] of [[u,y],[v,h]]){
    positions.push(f.x+a*f.rx,f.y+b,f.z+a*f.rz);
    uv.push(a/7,i/n*Math.round(track.length/7));
    if(alt)color.push(...(Math.floor(i/2)%2?accent:[.94,.91,.85]));
   }
   const j=2*i;if(i<n)ids.push(j,j+2,j+1,j+1,j+2,j+3);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  if(alt)geo.setAttribute('color',new T.Float32BufferAttribute(color,3));
  geo.setIndex(ids);geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,mat);mesh.receiveShadow=true;scene.add(mesh)
 }
 const boxes=[],o=new T.Object3D();
 function box(s,lat,y,w,h,d,color){
  const f=trackFrame(track,s),x=f.x+f.rx*lat,z=f.z+f.rz*lat;
  const grade=(track.height(x+f.tx,z+f.tz)-track.height(x-f.tx,z-f.tz))*.5;
  o.position.set(x,track.height(x,z)+y,z);o.rotation.set(-Math.atan(grade),Math.atan2(f.tx,f.tz),0,'YXZ');o.scale.set(w,h,d);o.updateMatrix();
  boxes.push([o.matrix.clone(),new T.Color(color)]);
 }
 if(track.city==='songdo'){
  const {buildSongdoRoad}=await import('../cities/songdo-road.mjs?v=songdo-garden-1');
  buildSongdoRoad(T,scene,track,map,normalMap,flatCircuitTurns(track),box);
 }else{
  const road=material('#c5c5c3',{map,normalMap,normalScale:new T.Vector2(.25,.25)});
  strip(-8.9,.01,8.9,.01,material('#978e7c'));
  strip(-8.2,.045,8.2,.045,road);
  const paint=material('#fffbed'),curb=material('white',{vertexColors:true}),al=material('#a7bec5',{side:T.DoubleSide,metalness:.34}),dark=material('#43545d',{side:T.DoubleSide});
  for(const a of [-1,1]){
   strip(a*7.18-.075,.057,a*7.18+.075,.057,paint);
   strip(a*7.65-.36,.072,a*7.65+.36,.072,curb,true);
   strip(a*8.72,.34,a*8.72,.94,dark);
   for(let y of [.39,.64,.89])strip(a*8.62,y-.075,a*8.62,y+.075,al);
   strip(a*8.6,.97,a*8.86,.97,al);
   strip(a*8.85,.02,a*10.5,-.88,material('#847e70',{side:T.DoubleSide}));
   for(let s=0;s<track.length;s+=5)box(s,a*8.84,.5,.16,1.06,.17,'#556571');
   for(let s=60;s<track.length-85;s+=12)box(s,a*3.38,.059,.115,.01,3,'#e4e1d1');
  }
 }
 for(let row=-1;row<=1;row++)for(let j=0;j<16;j++)box(row*.75,j-7.5,.06,.998,.015,.747,(j+row)%2?'#fff':'#18222a');
 for(let i=0;i<10;i++){
  let s=-8-i*7,l=i%2?2.35:-2.35;
  box(s,l,.062,2.55,.015,.15,'white');
  for(let a of [-1,1])box(s-.6,l+1.22*a,.061,.1,.015,1.24,'white');
 }
 boards(scene,track,box);
 const fence=new T.InstancedMesh(new T.BoxGeometry(),material('white'),boxes.length);
 boxes.forEach(([m,c],i)=>{fence.setMatrixAt(i,m);fence.setColorAt(i,c)});
 scene.add(fence);if(!track.city)town(T,scene,track,track.height);
 const village=scene.getObjectByName('Queenstown · village and shelter belts');
 if(village)village.castShadow=true;
 const group=new T.Group();group.name=track.sign||'Lake Wakatipu';scene.add(group);
 const roadside={group};
 return {roadside,groundHeight:track.height,kerbAt:(s,l)=>kerbStrip(l,7.29,8.01,.027),tick(){},update:roadsideShadows({scene,renderer,roadside,sun,track}),stats:()=>({kind:track.city||'queenstown'})};
}
