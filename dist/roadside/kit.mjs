import * as T from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/GLTFLoader.js';
import {nearestTrack,trackFrame} from '../race-core.mjs?v=marina-cups-1';
import {seeded,seedOf} from '../course-scenery.mjs?v=marina-cups-1';
import {deepSky} from '../deep-look.mjs?v=deep-color-1';

// The building blocks every course's roadside is made of. A course only says what stands where; this file
// draws it cheaply: painted buildings and structures are merged by stretch of road, rocks and plants are
// instanced by stretch of road, and nothing outside the picture is drawn.
//
// A spot is a place beside the road. u runs along the lap, v away from the road, h up, all in metres.
const STRETCH=260,ROCK_NEAR=75;
const asset=file=>new URL('../assets/roadside/'+file,import.meta.url).href;
const WHITE=new T.Color('#ffffff');

export async function loadRocks(file){
 const {scene}=await new GLTFLoader().loadAsync(asset(file)),rocks={};
 scene.updateMatrixWorld(true);
 scene.traverse(o=>{if(o.isMesh){
  const map=o.material.map;map.anisotropy=2;
  rocks[o.name]={geometry:o.geometry.clone().applyMatrix4(o.matrixWorld),map};
 }});
 return rocks;
}
export async function loadPlants(file){
 const map=await new T.TextureLoader().loadAsync(asset(file));
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;
 return map;
}

// A picture sheet painted once by a course: `tiles` maps a name to [x, y, w, h, paint(ink, w, h)] in pixels.
// The first 8 x 8 pixels stay white for plain painted surfaces.
// With `lights` every tile also draws, on a second black sheet, only what shines at night.
export function paintSheet(size,tiles,renderer,{lights=false}={}){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
 const ink=canvas.getContext('2d'),places={plain:[2/size,1-6/size,6/size,1-2/size]};
 ink.fillStyle='#ffffff';ink.fillRect(0,0,8,8);
 const dark=lights?Object.assign(document.createElement('canvas'),{width:size,height:size}):null,shine=dark?.getContext('2d');
 if(shine){shine.fillStyle='#000';shine.fillRect(0,0,size,size);}
 for(const [name,[x,y,w,h,paint]] of Object.entries(tiles)){
  for(const c of [ink,shine])if(c){c.save();c.translate(x,y);c.beginPath();c.rect(0,0,w,h);c.clip();}
  paint(ink,w,h,shine);ink.restore();shine?.restore();
  places[name]=[(x+1.5)/size,1-(y+h-1.5)/size,(x+w-1.5)/size,1-(y+1.5)/size];
 }
 const texture=source=>{const t=new T.CanvasTexture(source);t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(4,renderer?.capabilities.getMaxAnisotropy()??1);return t;};
 return {map:texture(canvas),lights:dark&&texture(dark),places};
}

const plantMaterial=(map,cells,leaves,haze,range)=>new T.ShaderMaterial({
 side:T.DoubleSide,alphaToCoverage:true,
 uniforms:{map:{value:map},leaves,haze,range:{value:new T.Vector2(...range)}},
 vertexShader:`
  attribute vec2 look;
  varying vec2 at;varying float shade,away;
  void main(){
   // look.x picks the plant and its sign mirrors it; look.y is how bright it stands.
   at=vec2((abs(look.x)-1.+(look.x<0.?1.-uv.x:uv.x))/${cells}.,uv.y);shade=look.y;
   vec3 right=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));
   vec3 point=instanceMatrix[3].xyz+right*position.x*instanceMatrix[0].x+vec3(0.,position.y*instanceMatrix[1].y,0.);
   vec4 seen=viewMatrix*vec4(point,1.);away=-seen.z;
   gl_Position=projectionMatrix*seen;
  }`,
 fragmentShader:`
  uniform sampler2D map;uniform vec3 leaves,haze;uniform vec2 range;
  varying vec2 at;varying float shade,away;
  ${deepSky}
  void main(){
   vec4 leaf=texture2D(map,at);
   float cover=clamp((leaf.a-.36)/max(fwidth(leaf.a),.0001)+.5,0.,1.);
   if(cover<.05)discard;
   // The inside of a crown and its foot are darker than its top.
   vec3 c=deepSky(leaf.rgb*leaves*shade*(.62+.5*at.y),0.);
   gl_FragColor=vec4(mix(c,haze,.8*smoothstep(range.x,range.y,away)),cover);
   #include <colorspace_fragment>
  }`
});

export function createKit({scene,track,renderer,groundHeight=()=>0,sheet=paintSheet(64,{},renderer),rocks={},rockTint={},plants=null,cells=4,leaves=[1,1,1],haze='#7d8a94',range=[120,620],clear=10.35,fill=[.56,.62,.74],rockGain=1.5}){
 const skyFill={value:new T.Vector3(...fill)},leafLight={value:new T.Vector3(...leaves)},random=seeded(seedOf(track.id)+29),chunks=new Map(),stones=new Map(),bushes=new Map(),shades=[],solids=[],placed=[];
 // Light from the whole sky: the side turned away from the sun stays dark but keeps its colour and drawing.
 const skylit=material=>{
  material.onBeforeCompile=shader=>{
   shader.uniforms.skyFill=skyFill;
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 skyFill;')
    .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.indirectDiffuse+=diffuseColor.rgb*skyFill;');
  };
  material.customProgramCacheKey=()=>'roadside-sky-fill-1';return material;
 };
 const matte=skylit(new T.MeshLambertMaterial({map:sheet.map,vertexColors:true,side:T.DoubleSide,...(sheet.lights?{emissiveMap:sheet.lights,emissive:'#ffffff',emissiveIntensity:0}:{})}));
 const glowing=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});
 const tint=new T.Color(),leafHaze={value:new T.Color(haze)};

 function spot(s,side=1,off=0){
  const f=trackFrame(track,s),x=f.x+f.rx*side*off,z=f.z+f.rz*side*off;
  return {s:f.s,side,off,x,z,y:groundHeight(x,z),ux:f.tx,uz:f.tz,vx:f.rx*side,vz:f.rz*side};
 }
 // A spot turned about its own upright axis (radians) or moved along, out and up.
 function moved(p,{u=0,v=0,h=0,turn=0}){
  const c=Math.cos(turn),n=Math.sin(turn);
  return {...p,x:p.x+p.ux*u+p.vx*v,z:p.z+p.uz*u+p.vz*v,y:p.y+h,ux:p.ux*c+p.vx*n,uz:p.uz*c+p.vz*n,vx:p.vx*c-p.ux*n,vz:p.vz*c-p.uz*n};
 }
 const at=(p,u,h,v)=>[p.x+p.ux*u+p.vx*v,p.y+h,p.z+p.uz*u+p.vz*v];
 const reach=(x,z)=>nearestTrack(track,x,z).distance;
 // Is a w x d footprint clear of every part of the course?
 function fits(p,w=0,d=0,margin=clear){
  for(let i=-1;i<=1;i+=Math.min(1,16/Math.max(w,1)))for(const j of [-1,0,1]){
   const [x,,z]=at(p,i*w/2,0,j*d/2);
   if(reach(x,z)<margin)return false;
  }
  return true;
 }
 function builder(p,glow){
  const key=(glow?'glow ':'matte ')+Math.floor(p.s/STRETCH);
  if(!chunks.has(key))chunks.set(key,{glow,position:[],uv:[],colour:[]});
  return chunks.get(key);
 }
 // Four corners in order; the picture's bottom left corner is the first.
 function quad(p,a,b,c,d,{tile='plain',colour='#ffffff',glow=false,shade=1}={}){
  const out=builder(p,glow),[u,v,r,t]=sheet.places[tile]??sheet.places.plain;
  tint.set(colour).multiplyScalar(shade);
  for(const [q,x,y] of [[a,u,v],[b,r,v],[c,r,t],[a,u,v],[c,r,t],[d,u,t]]){
   out.position.push(...q);out.uv.push(x,y);out.colour.push(tint.r,tint.g,tint.b);
  }
 }
 // A box standing on the spot. `front` is the picture on the side that faces the road, `ends` on the other sides.
 function box(p,w,h,d,{front='plain',ends=front,top='plain',colour='#ffffff',roof=colour,glow=false,u=0,v=0,y=0}={}){
  const a=w/2*p.side,b=d/2,q=(i,k,j)=>at(p,u+i*a,y+k*h,v+j*b),o={colour,glow};
  quad(p,q(-1,0,-1),q(1,0,-1),q(1,1,-1),q(-1,1,-1),{...o,tile:front});
  quad(p,q(1,0,1),q(-1,0,1),q(-1,1,1),q(1,1,1),{...o,tile:ends});
  quad(p,q(1,0,-1),q(1,0,1),q(1,1,1),q(1,1,-1),{...o,tile:ends});
  quad(p,q(-1,0,1),q(-1,0,-1),q(-1,1,-1),q(-1,1,1),{...o,tile:ends});
  quad(p,q(-1,1,-1),q(1,1,-1),q(1,1,1),q(-1,1,1),{tile:top,colour:roof,glow});
 }
 // Any straight bar between two points given as [u, h, v].
 function bar(p,from,to,thick,{colour='#30363a',glow=false}={}){
  const a=at(p,...from),b=at(p,...to),along=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
  const n=Math.abs(along.y)>.9?new T.Vector3(p.ux,0,p.uz):new T.Vector3(0,1,0),m=new T.Vector3().crossVectors(along,n).normalize();
  n.crossVectors(m,along).normalize();
  const r=thick/2,edge=(e,i,j)=>[e[0]+(n.x*i+m.x*j)*r,e[1]+(n.y*i+m.y*j)*r,e[2]+(n.z*i+m.z*j)*r];
  for(const [i,j,k,l] of [[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1],[-1,-1,1,-1]])quad(p,edge(a,i,j),edge(b,i,j),edge(b,k,l),edge(a,k,l),{colour,glow});
 }
 // A pitched roof over a w x d building, ridge along the road unless `across`.
 function gable(p,w,d,y,rise,{colour='#5a3028',wall='#ffffff',tile='plain',wallTile='plain',eave=.6,across=false}={}){
  const [W,D]=across?[d,w]:[w,d],q=(i,k,j)=>across?at(p,j,y+k,i):at(p,i,y+k,j),a=W/2+eave,b=D/2+eave,drop=-rise*eave/(D/2);
  for(const j of [-1,1])quad(p,q(-a*p.side,drop,j*b),q(a*p.side,drop,j*b),q(a*p.side,rise,0),q(-a*p.side,rise,0),{colour,tile,shade:j<0?1:.82});
  for(const i of [-1,1]){const x=i*W/2;quad(p,q(x,0,-D/2),q(x,0,D/2),q(x,rise,0),q(x,rise,0),{colour:wall,tile:wallTile});}
 }
 // A round tower or silo, narrower toward the top when r1 < r0.
 function tower(p,r0,r1,h,{colour='#ffffff',sides=12,y=0,cap=null,rise=0,bands=null,glow=false}={}){
  const ring=(r,k)=>Array.from({length:sides+1},(_,i)=>at(p,Math.cos(i/sides*2*Math.PI)*r,y+k,Math.sin(i/sides*2*Math.PI)*r));
  const levels=bands??[colour],n=levels.length;
  for(let l=0;l<n;l++){
   const low=ring(r0+(r1-r0)*l/n,h*l/n),high=ring(r0+(r1-r0)*(l+1)/n,h*(l+1)/n);
   for(let i=0;i<sides;i++)quad(p,low[i],low[i+1],high[i+1],high[i],{colour:levels[l],glow});
  }
  if(cap){const rim=ring(r1*1.12,h),tip=at(p,0,y+h+rise,0);for(let i=0;i<sides;i++)quad(p,rim[i],rim[i+1],tip,tip,{colour:cap});}
 }
 // Panels that follow the road from s0 to s1, `v` metres out: walls, hedges, rails, roofs.
 // profile: [[off, height], ...] from the road outward; colours one per strip of it.
 function strip(s0,s1,side,profile,{step=6,colours=['#888888'],tile='plain',glow=false,jitter=0,follow=true}={}){
  const n=Math.max(1,Math.round((s1-s0)/step));let last=null;
  for(let i=0;i<=n;i++){
   const s=s0+(s1-s0)*i/n,p=spot(s,side,0);
   const row=profile.map(([off,h],k)=>{const wob=jitter?(Math.sin(s*.37+k*2.1)+Math.sin(s*.91+k*4.7))*jitter*.5:0,q=at(p,0,h+(k?wob:0),off+(k?wob*.6:0));
    if(follow)q[1]+=groundHeight(q[0],q[2])-p.y;return q;});
   if(last)for(let k=0;k<row.length-1;k++){
    const shade=jitter?.9+.16*Math.sin(i*2.3+k*1.7):1,o={colour:colours[k%colours.length],tile,glow,shade};
    if(side>0)quad(last.p,last.row[k],row[k],row[k+1],last.row[k+1],o);else quad(last.p,row[k],last.row[k],last.row[k+1],row[k+1],o);
   }
   last={p,row};
  }
 }
 // Ground cover beside the road (needles, sand, paving), ragged at its far edge and never lying on another part of the course.
 function bed(s0,s1,side,[near,far],{tile='plain',colour='#ffffff',step=9,h=.03,wave=5}={}){
  const n=Math.max(1,Math.round((s1-s0)/step));let last=null;
  for(let i=0;i<=n;i++){
   const s=s0+(s1-s0)*i/n,p=spot(s,side,0);let out=far+Math.sin(s*.13)*wave*.5+Math.sin(s*.41+side)*wave*.5;
   const end=v=>at(p,0,h,v),open=v=>{const q=end(v);return reach(q[0],q[2])>Math.min(near,v)-.6;};
   while(out>near+1&&!open(out))out-=3;
   const a=end(near),b=end(Math.max(near+.5,out));
   for(const q of [a,b])q[1]=groundHeight(q[0],q[2])+h;
   if(last){const o={tile,colour};if(side>0)quad(p,last.a,a,b,last.b,o);else quad(p,a,last.a,last.b,b,o);}
   last={a,b};
  }
 }
 // A rock: `size` scales the model (its own width is given in metres in the prepare script), `sink` buries its foot.
 // Its face looks at the road unless turned.
 function rock(name,p,{size=1,wide=size,tall=size,deep=size,turn=0,sink=.4,solid=0,margin=clear}={}){
  const model=rocks[name];if(!model)return false;
  model.geometry.boundingBox??model.geometry.computeBoundingBox();
  const {min,max}=model.geometry.boundingBox,w=(max.x-min.x)*wide,d=(max.z-min.z)*deep;
  const q=moved(p,{turn});
  // The model's face is at v=0 and its body behind it.
  if(margin&&!fits(moved(q,{v:d/2}),w*.86,d*.9,margin))return false;
  if(!stones.has(name))stones.set(name,[]);
  const m=new T.Matrix4().makeBasis(new T.Vector3(-q.vz,0,q.vx).multiplyScalar(wide),new T.Vector3(0,tall,0),new T.Vector3(-q.vx,0,-q.vz).multiplyScalar(deep));
  // Model axes: x across the face, y up, +z out of the face toward the road.
  m.setPosition(q.x,q.y-sink*tall,q.z);
  if(m.determinant()<0)throw Error('mirrored rock');
  stones.get(name).push(m);
  placed.push({kind:'rock',name,x:q.x+q.vx*d/2,z:q.z+q.vz*d/2,w,d,ux:q.ux,uz:q.uz,s:p.s});
  if(solid)solids.push({x:q.x+q.vx*d/2,z:q.z+q.vz*d/2,w:w*.9,d:d*.86,h:4,yaw:Math.atan2(q.ux,q.uz)});
  return true;
 }
 function plant(cell,x,z,height,{shade=1,margin=clear+1.2,shadow=true,sink=.1,s=null}={}){
  if(margin&&reach(x,z)<margin)return false;
  const y=groundHeight(x,z),key=s===null?Math.floor(x/STRETCH)+' '+Math.floor(z/STRETCH):'s'+Math.floor(s/STRETCH);
  if(!bushes.has(key))bushes.set(key,[]);
  bushes.get(key).push({cell:random()<.5?-cell-1:cell+1,x,y:y-sink,z,height,shade:shade*(.86+random()*.26)});
  if(shadow)shades.push({x,y:y+.03,z,r:height*.42});
  return true;
 }
 // Plants scattered along a stretch between two distances from the road.
 function grove(s0,s1,side,[near,far],{every=6,rows=2,cells:use=[0,1],height=[9,14],shade=[.8,1.05],margin=near-1,shadow=false}={}){
  let n=0;
  for(let row=0;row<rows;row++)for(let s=s0+random()*every;s<s1;s+=every*(.7+random()*.6)){
   const off=near+(far-near)*(rows>1?(row+random()*.9)/rows:random()),p=spot(s,side,off);
   if(plant(use[Math.floor(random()*use.length)],p.x,p.z,height[0]+random()*(height[1]-height[0]),{shade:shade[0]+random()*(shade[1]-shade[0]),margin,shadow,s:p.s}))n++;
  }
  return n;
 }
 // Something the car must not drive through where a course has no barrier in front of it.
 const solid=(p,w,d,h=4)=>solids.push({x:p.x,z:p.z,w,d,h,yaw:Math.atan2(p.ux,p.uz)});
 // Shade lying on the road: under trees (broken) or under a roof (even).
 const roadShade=[];
 const shadeRoad=(s0,s1,{strength=.5,dapple=false,half=8.7}={})=>roadShade.push({s0,s1,strength,dapple,half});

 function finish({lift=.075}={}){
  const group=new T.Group();group.name='Roadside';
  for(const [name,{glow,position,uv,colour}] of chunks){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(position,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(colour,3));
   if(!glow)g.computeVertexNormals();
   const mesh=new T.Mesh(g,glow?glowing:matte);mesh.name='Roadside '+name;group.add(mesh);
  }
  const looks=new Map();
  // Rocks: only those in view are drawn, and those further than ROCK_NEAR with the simple model of the same rock.
  const piles=[];
  for(const [name,poses] of stones){
   if(!looks.has(name))looks.set(name,skylit(new T.MeshLambertMaterial({map:rocks[name].map,color:new T.Color(rockTint[name]??rockTint.all??'#ffffff').multiplyScalar(rockGain),side:T.DoubleSide,vertexColors:!!rocks[name].geometry.attributes.color})));
   const geometry=rocks[name].geometry;geometry.computeBoundingSphere();
   const [near,far]=[geometry,rocks[name+'-far']?.geometry??geometry].map((g,i)=>{
    const mesh=new T.InstancedMesh(g,looks.get(name),poses.length);
    mesh.frustumCulled=false;mesh.count=0;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.name=(i?'Far rocks ':'Rocks ')+name;mesh.userData.poses=i?[]:poses;group.add(mesh);return mesh;
   });
   piles.push({near,far,list:poses.map(m=>({m,ball:geometry.boundingSphere.clone().applyMatrix4(m)}))});
  }
  if(piles.length){
   const seen=new T.Matrix4(),now=new T.Matrix4(),view=new T.Frustum(),eye=new T.Vector3();
   scene.onBeforeRender=(_,__,camera)=>{
    now.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);if(now.equals(seen))return;
    seen.copy(now);view.setFromProjectionMatrix(now);eye.setFromMatrixPosition(camera.matrixWorld);
    for(const {near,far,list} of piles){
     let a=0,b=0;
     for(const {m,ball} of list)if(view.intersectsSphere(ball)){if(ball.distanceToPoint(eye)<ROCK_NEAR)near.setMatrixAt(a++,m);else far.setMatrixAt(b++,m);}
     near.count=a;far.count=b;near.visible=a>0;far.visible=b>0;near.instanceMatrix.needsUpdate=far.instanceMatrix.needsUpdate=true;
    }
   };
  }
  if(plants){
   const material=plantMaterial(plants,cells,leafLight,leafHaze,range),o=new T.Object3D();
   for(const list of bushes.values()){
    const g=new T.PlaneGeometry(1,1);g.translate(0,.5,0);
    g.setAttribute('look',new T.InstancedBufferAttribute(new Float32Array(list.flatMap(({cell,shade})=>[cell,shade])),2));
    const mesh=new T.InstancedMesh(g,material,list.length);
    list.forEach(({x,y,z,height},i)=>{o.position.set(x,y,z);o.scale.setScalar(height);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);});
    mesh.computeBoundingSphere();mesh.boundingSphere.radius+=8;mesh.name='Plants';group.add(mesh);
   }
  }
  if(shades.length){
   const mesh=new T.InstancedMesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:softSpot(),color:'#000000',transparent:true,opacity:.5,depthWrite:false,fog:false}),shades.length),o=new T.Object3D();
   shades.forEach(({x,y,z,r},i)=>{o.position.set(x,y,z);o.scale.set(r,1,r);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);});
   mesh.computeBoundingSphere();mesh.name='Plant shade';mesh.renderOrder=1;group.add(mesh);
  }
  for(const kind of [false,true]){
   const list=roadShade.filter(r=>r.dapple===kind);if(!list.length)continue;
   const position=[],uv=[],colour=[],index=[];
   for(const {s0,s1,strength,half} of list){
    const n=Math.ceil((s1-s0)/4);
    for(let i=0;i<=n;i++){
     const s=s0+(s1-s0)*i/n,p=spot(s,1,0),fade=kind?Math.min(1,i/3,(n-i)/3):Math.min(1,i/1.5+.35,(n-i)/1.5+.35);
     for(const e of [-1,1]){const [x,y,z]=at(p,0,lift,e*half);position.push(x,groundHeight(x,z)+lift+(y-y),z);uv.push((e+1)*half/18,s/18);colour.push(0,0,0,strength*fade);}
     if(i<n){const a=position.length/3-2;index.push(a,a+2,a+1,a+1,a+2,a+3);}
    }
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(position,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(colour,4));g.setIndex(index);
   const mesh=new T.Mesh(g,new T.MeshBasicMaterial({map:kind?leafShade():null,vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));
   mesh.name='Road shade';mesh.renderOrder=2;group.add(mesh);
  }
  scene.add(group);
  let plantCount=0;for(const list of bushes.values())plantCount+=list.length;
  return {group,solids,placed,stats:{rocks:placed.length,plants:plantCount,meshes:group.children.length}};
 }
 return {scene,track,random,sheet,matte,spot,moved,at,fits,reach,quad,box,bar,gable,tower,strip,bed,rock,plant,grove,solid,shadeRoad,finish,solids,
  // What changes between day and night.
  light({fill,leaves,haze,windows=0,glow=1}){skyFill.value.set(...fill);leafLight.value.set(...leaves);leafHaze.value.set(haze);matte.emissiveIntensity=windows;glowing.color.setScalar(glow);}};
}

function softSpot(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
 const ink=canvas.getContext('2d'),g=ink.createRadialGradient(32,32,2,32,32,32);
 g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.55,'rgba(255,255,255,.6)');g.addColorStop(1,'rgba(255,255,255,0)');
 ink.fillStyle=g;ink.fillRect(0,0,64,64);
 return new T.CanvasTexture(canvas);
}
// Sun falling through leaves: dark blots that leave small bright gaps. Repeats every 18 m.
function leafShade(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
 const ink=canvas.getContext('2d'),random=seeded(77);
 for(let i=0;i<300;i++){
  const x=random()*256,y=random()*256,r=7+random()*19;
  for(const dx of [-256,0,256])for(const dy of [-256,0,256]){
   const g=ink.createRadialGradient(x+dx,y+dy,0,x+dx,y+dy,r);g.addColorStop(0,'rgba(255,255,255,.55)');g.addColorStop(.7,'rgba(255,255,255,.4)');g.addColorStop(1,'rgba(255,255,255,0)');
   ink.fillStyle=g;ink.fillRect(x+dx-r,y+dy-r,2*r,2*r);
  }
 }
 const map=new T.CanvasTexture(canvas);map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
 return map;
}
export {WHITE};
