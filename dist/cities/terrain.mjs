import {streets} from './streets.mjs?v=songdo-garden-1';
import {landmarks} from './landmarks.mjs?v=songdo-garden-1';
import {harbours} from './harbours.mjs?v=songdo-garden-1';
import {makeWater} from '../queenstown/horizon.mjs?v=songdo-garden-1';
const clamp=x=>Math.max(0,Math.min(1,x));
function reserveSpace(track){
 const reservations=[],points=track.frames;
 return {
  clear(x,z,r,overWater=false){
   if(!overWater&&track.waterAt(x,z))return false;
   if(track.city==='songdo'&&r<36){
    // Keep park views open and bridge shoulders clear of generated structures.
    if(x>-465&&x<160&&z>-.58*Math.abs(x)-76&&z<315+x*.47&&z>x*.78-140)return false;
    if(x>-420&&x<90&&z>0&&z<375+x*.55&&r>4)return false;
    if(x<-530&&z>-135&&z<5&&r>4)return false;
   }
   const limit=(12.5+r)**2;
   for(let i=0;i<points.length;i+=2)if((x-points[i].x)**2+(z-points[i].z)**2<limit)return false;
   for(const [a,b,d] of reservations)if((x-a)**2+(z-b)**2<(r+d)**2)return false;
   return true;
  },
  reserve:(x,z,r)=>reservations.push([x,z,r])
 };
}
// Polar samples of the local terrain form a real profile through the gaps in the city.
// The last distance bands fade towards sky colour independently of the street fog.
function range(T,scene,{radii,relief},track,desert){
 const {city}=track,n=relief[0].length,pos=[],rgb=[],idx=[];
 const isAlpine=city==='rhythm'||city==='vancouver',warm=city==='circuit'||city==='marina';
 const shade=new T.Color(desert?'#95624d':warm?'#62516c':'#375969'),grass=new T.Color(desert?'#d99b6b':'#658265'),ice=new T.Color('#edf3fe');
 const haze=new T.Color(warm?'#ffbc92':'#b6d3e7');
 const h=(j,i)=>relief[j][(i+n)%n];
 for(let j=0;j<radii.length;j++)for(let i=0;i<n;i++){
  const a=i*2*Math.PI/n,x=Math.sin(a),z=Math.cos(a),r=radii[j],y=h(j,i);
  const ridge=h(j,i-1)-h(j,i+1),angle=ridge/(4*Math.PI*r/n);
  const rise=(h(Math.min(j+1,radii.length-1),i)-h(Math.max(j-1,0),i))/(r*.12);
  const sun=clamp(.52+.53*(angle*z+x*rise)+.21*(z*rise-x*angle));
  const col=shade.clone().lerp(grass,clamp(1-Math.abs(rise)*1.65-y*.0005)*.84);
  if(isAlpine)col.lerp(ice,clamp((y-(city==='rhythm'?1300:930)+ridge*1.55)/270));
  col.multiplyScalar(.44+sun*.97).lerp(haze,.05+.68*Math.pow(j/radii.length,1.2));
  rgb.push(col.r,col.g,col.b);
  pos.push(r*x,j===0?Math.min(-6,y):y,r*z);
  if(j){const a=(j-1)*n+i,b=(j-1)*n+(i+1)%n;idx.push(a,b,a+n,b,b+n,a+n)}
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.setIndex(idx);
 const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false,toneMapped:false}));
 scene.add(mesh);
}
function ground(T,scene,track,field,desert){
 const geo=new T.PlaneGeometry(2560,2560,320,320).rotateX(-Math.PI/2);
 const pos=geo.attributes.position,colors=[],c=new T.Color();
 const built=['songdo','marina','vancouver','sydney','tour','circuit'].includes(track.city);
 const fertile=track.city==='park'||track.city==='rhythm';
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=pos.getZ(i),h=track.height(x,z);
  const wet=track.waterAt(x,z);
  const y=wet?-1.4:h-.74;
  pos.setY(i,y);
  const patch=Math.sin(x*.017+Math.sin(z*.031))*Math.cos(z*.015);
  c.set(wet?'#82938e':desert?(patch>.4?'#bd986f':'#d6b386'):track.city==='songdo'?'#839e70':track.city==='vancouver'?'#91a38d':built?'#b4b7ae':fertile?'#8bb174':'#c0cb90');
  c.multiplyScalar(.78+.19*patch+.07*Math.cos(.3*x+.4*z));
  colors.push(c.r,c.g,c.b)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
 field.wrapS=field.wrapT=T.RepeatWrapping;field.repeat.set(145,145);
 const mat=new T.MeshLambertMaterial({vertexColors:true,map:field});
 // Use luminance detail from the in-game field without painting a yellow cast on city paving.
 mat.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',
 'diffuseColor.rgb *= .76 + .72*dot(texture2D(map,vMapUv).rgb,vec3(.21,.72,.07));')};
 const mesh=new T.Mesh(geo,mat);mesh.receiveShadow=true;scene.add(mesh);
}
// Lower-detail third row of buildings, based on the axes of the mapped footprints.
function skyline(T,scene,track,kit,blocks){
 const {city}=track;
 const tall=['songdo','marina','circuit','vancouver','sydney','park'].includes(city),port=city==='valparaiso';
 const night=city==='circuit'||city==='marina';
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=512;
 const g=canvas.getContext('2d');g.fillStyle=tall?'#acc5ce':'#ffeecf';g.fillRect(0,0,256,512);
 let seed=91;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(let j=0;j<32;j++)for(let i=0;i<14;i++){
  g.fillStyle=night&&rnd()<.18?'#ffe5a1':tall?(rnd()<.3?'#6791a4':'#497288'):(rnd()<.4?'#797370':'#676768');
  g.fillRect(2+i*18,j*16+2,tall?16:10,tall?12:8)
 }
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 const geom=new T.BoxGeometry(1,1,1);
 const mesh=new T.InstancedMesh(geom,new T.MeshLambertMaterial({map}),blocks.length);
 const obj=new T.Object3D(),color=new T.Color();let count=0;
 for(const [x,z,w,d,angle] of blocks){
  const width=Math.min(w,41),depth=Math.min(d,36),r=Math.hypot(width,depth)/2;
  if(!kit.clear(x,z,r)||track.height(x,z)<1.2)continue;
  if(track.frames.some((f,i)=>i%12===0&&(f.x-x)**2+(f.z-z)**2<(100+r)**2))continue;
  if(!tall&&rnd()<.24)continue;
  const y=track.height(x,z),h=tall?Math.min(155,14+(width+depth)*2.15*rnd()):port?8+rnd()*12:9+rnd()*17;
  kit.reserve(x,z,r);
  obj.position.set(x,y+(h-10)/2,z);obj.scale.set(width,h+10,depth);obj.rotation.y=-angle;obj.updateMatrix();
  mesh.setMatrixAt(count,obj.matrix);
  color.setHSL(port?rnd():city==='marrakech'?.05:.54,port?.54:city==='marrakech'?.56:.12,.66+.31*rnd());
  mesh.setColorAt(count++,color)
 }
 mesh.count=count;if(count)scene.add(mesh)
}
export async function cityScene(T,scene,track,field){
 const kit=reserveSpace(track),layer=await track.landscape();
 const desert=track.city==='marrakech'||track.city==='circuit';
 range(T,scene,layer,track,desert);ground(T,scene,track,field,desert);
 if(!desert)scene.add(makeWater(T));
 harbours(T,scene,track,kit);landmarks(T,scene,track,kit);
 streets(T,scene,track,kit);
 skyline(T,scene,track,kit,layer.blocks);
}
