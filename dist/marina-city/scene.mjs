import {addWaterfront} from './waterfront.mjs?v=marina-cups-1';
import * as T from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/GLTFLoader.js';
import {trackFrame,nearestTrack} from '../race-core.mjs?v=marina-cups-1';
import {BLOCKS,STREETS,WATER,inWater,streetDistance} from './plan.mjs';
import {addPanorama,blendGround} from '../course-panorama.mjs?v=marina-cups-1';
import {createNightRain,GROUND_ORDER} from './night-rain.mjs?v=marina-cups-1';
import {buildCity} from '../roadside/city.mjs?v=marina-cups-1';
import {flatCircuitTurns} from '../track-turns.mjs?v=marina-cups-1';
import {roadSheen} from '../road-sheen.mjs?v=english-1';
import {showLightTrial,lightTrial} from './light-trial.mjs?v=english-1';
import {roadFlow} from '../road-flow.mjs?v=english-1';
const source=new URL('../studies/circuit-elevation/assets/',import.meta.url).href;
const assets=new URL('../assets/',import.meta.url).href;
export async function buildMarinaCity(scene,track,{renderer,night=true}){
 scene.environmentIntensity=.8;
 const sky=new T.HemisphereLight('#c6d9ed','#74705f',2.1);scene.add(sky);
 const sun=new T.DirectionalLight('#ffe0b9',2.3);scene.add(sun);
 // A photographed downtown surrounds the city; the sun lights the streets from the same side.
 const view=await addPanorama(scene,track,renderer,{sun,hemisphere:sky,night});
 // Marine air separates the distant shoreline from the bright street.
 scene.fog=new T.FogExp2(view.spec.haze,.0031);
 renderer.toneMappingExposure=1.02;
 sun.color.set('#fff0d4');sky.intensity=1.75;
 view.sunDirection.set(-.44,.65,-1).normalize();
 sun.position.copy(view.sunDirection).multiplyScalar(300);
 const texLoader=new T.TextureLoader(),gltf=new GLTFLoader();
 async function texture(url,color=false,repeat=1){const t=await texLoader.loadAsync(url);if(color)t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(repeat,repeat);t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return t;}
 const [asphalt,roadNormal,rough,wall,wallNormal,grass,facade,palm,leafTexture,leafAlpha]=await Promise.all([
  texture(assets+'materials/asphalt-color.jpg',true),texture(assets+'materials/asphalt-normal-512.jpg'),texture(assets+'materials/asphalt-roughness-512.jpg'),
  texture(source+'concrete_wall_001/Diffuse.jpg',true),texture(source+'concrete_wall_001/nor_gl.jpg'),texture(source+'grass_ground/Diffuse.jpg',true),
  gltf.loadAsync(assets+'marina-city/facade/facade.gltf'),gltf.loadAsync(assets+'tree_palmDetailedTall.glb'),texture(assets+'marina-city/foliage/leaves.jpg',true),texture(assets+'marina-city/foliage/alpha.png')
 ]);
 const std=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.8,...extra});
 const mats={road:std('#b4b4b3',{map:asphalt,normalMap:roadNormal,normalScale:new T.Vector2(.12,.12),roughnessMap:rough}),concrete:std('#b8b6ab',{map:wall,normalMap:wallNormal,normalScale:new T.Vector2(.15,.15)}),pavement:blendGround(std('#969289'),view,{texture:wall,tile:4,gain:1.3,near:200,far:700}),stone:std('#b9b5aa'),metal:std('#485659',{metalness:.55,roughness:.46}),white:std('#e4e2d6'),paint:std('#e4e2d6'),red:std('#9e3027'),grass:std('#70846b',{map:grass}),glass:std('#5c737d',{metalness:.65,roughness:.28}),dark:std('#343d40'),warm:std('#f1debd',{emissive:'#ffd49b',emissiveIntensity:.8}),pool:std('#223b45',{metalness:.65,roughness:.2})};
 const unit=new T.BoxGeometry(1,1,1),batches=new Map();
 function box(w,h,d,x,y,z,mat=mats.concrete,angle=0){if(!batches.has(mat))batches.set(mat,[]);batches.get(mat).push({x,y,z,w,h,d,angle});}
 // Draw the road before the lots and lower layers it covers.
 const localDetails=[];
 function flush(){
  for(const [mat,items] of batches){
   const mesh=new T.InstancedMesh(unit,mat,items.length),o=new T.Object3D();
   items.forEach((p,i)=>{
    o.position.set(p.x,p.y,p.z);o.scale.set(p.w,p.h,p.d);o.rotation.set(0,p.angle,0);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);
   });
   mesh.computeBoundingSphere();mesh.name='Marina architecture and streets';mesh.receiveShadow=true;
   if(flat.has(mat))mesh.renderOrder=GROUND_ORDER+(mat===mats.ground?4:mat===mats.pavement?2:0);
   if(items.length>90)localDetails.push({mesh,items,source:mesh.instanceMatrix.array.slice()});
   scene.add(mesh);
  }
  batches.clear();
 }
 // Keep the buildings. Cull small details beyond the fog in the same draw call.
 let lastX=Infinity,lastZ=Infinity;
 function updateDetails(player){
  if(!player||Math.hypot(player.x-lastX,player.z-lastZ)<28)return;
  lastX=player.x;lastZ=player.z;
  for(const {mesh,items,source} of localDetails){
   const target=mesh.instanceMatrix;
   let n=0;
   for(let i=0;i<items.length;i++){
    const {x,z,w,h,d}=items[i];
    if(h<12&&w<15&&d<15&&(x-lastX)**2+(z-lastZ)**2>360**2)continue;
    for(let j=0;j<16;j++)target.array[n*16+j]=source[i*16+j];
    n++;
   }
   mesh.count=n;target.clearUpdateRanges();target.addUpdateRange(0,n*16);target.needsUpdate=true;
  }
 }
 // Flat ground is drawn before everything that stands on it, so reflections can be laid on it in between.
 const flat=new Set();
 function polygon(points,y,mat){const shape=new T.Shape(points.map(p=>new T.Vector2(p[0],-p[1]))),g=new T.ShapeGeometry(shape);g.rotateX(-Math.PI/2);const pos=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<pos.count;i++)uv.setXY(i,pos.getX(i)/5,pos.getZ(i)/5);const m=new T.Mesh(g,mat);m.position.y=y;m.renderOrder=GROUND_ORDER+3;scene.add(m);return m;}
 // Open ground is worn asphalt, like the lots in the photograph.
 mats.ground=blendGround(std('#a9aaa4'),view,{texture:asphalt,tile:6,gain:1.7,near:120,far:520});
 box(2200,.3,2100,50,-.5,100,mats.ground);
 // Water reads as water from a low car: seen at a glancing angle it mirrors the sky, and at night the city's
 // lights break into short shimmering streaks on it.
 const water=new T.ShaderMaterial({uniforms:{skyline:view.pictures.overview,bearing:view.pictures.longitude,time:{value:0},shade:{value:1},night:{value:0}},vertexShader:'varying vec3 world; void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}',fragmentShader:`uniform sampler2D skyline;uniform float time,shade,night,bearing;varying vec3 world;
  void main(){float r=sin(world.x*.51+sin(world.z*.32)+time*.5)*sin(world.z*.88-time*.2);float bands=pow(max(0.,sin(world.z*.135+world.x*.018+time*.1)),12.);
   vec3 c=mix(vec3(.13,.25,.29),vec3(.27,.38,.42),.5+r*.18)+bands*.025;
   vec3 eye=normalize(cameraPosition-world);float glance=pow(1.-abs(eye.y),4.);
   vec3 sky=mix(vec3(.62,.7,.76),vec3(.11,.15,.24),night);
   c=mix(c*shade,sky,glance*.75);
   float ripple=sin(world.x*1.7+time*1.3+sin(world.z*.9))*sin(world.z*2.3-time*.8);
   if(night>0.){
    float u=bearing-atan(-eye.x,-eye.z)/6.28318531+ripple*.002;
    vec3 bank=textureLod(skyline,vec2(u,.511+abs(eye.y)*.18+r*.008),1.).rgb;
    c+=sqrt(bank)*(.56+.36*ripple)*glance;
   }
   gl_FragColor=vec4(c,1.);}`,side:T.DoubleSide});
 WATER.forEach(p=>polygon(p,-.1,water));
 const quayStreets=STREETS.map(st=>st.a[1]<-298?{...st,a:[st.a[0],-291]}:st);
 const streetVertices=[],streetUV=[],streetIndices=[];
 for(const street of quayStreets){const a=street.a,b=street.b,l=Math.hypot(b[0]-a[0],b[1]-a[1]),angle=Math.atan2(b[0]-a[0],b[1]-a[1]);box(street.width+7,.18,l,(a[0]+b[0])/2,-.06,(a[1]+b[1])/2,mats.pavement,angle);const nx=(b[1]-a[1])/l*street.width/2,nz=-(b[0]-a[0])/l*street.width/2;const i=streetVertices.length/3;
  for(const [x,z] of [[a[0]-nx,a[1]-nz],[a[0]+nx,a[1]+nz],[b[0]+nx,b[1]+nz],[b[0]-nx,b[1]-nz]]){
   streetVertices.push(x,.044,z);streetUV.push(x/5,z/5);
  }
  streetIndices.push(i,i+2,i+1,i,i+3,i+2);
 }
 const streetGeo=new T.BufferGeometry();
 streetGeo.setAttribute('position',new T.Float32BufferAttribute(streetVertices,3));
 streetGeo.setAttribute('uv',new T.Float32BufferAttribute(streetUV,2));streetGeo.setIndex(streetIndices);streetGeo.computeVertexNormals();
 const cityRoads=new T.Mesh(streetGeo,mats.road);cityRoads.renderOrder=GROUND_ORDER;scene.add(cityRoads);
 function ribbon(width,y,mat){const v=[],uv=[],idx=[],n=track.frames.length;for(let i=0;i<=n;i++){const f=track.frames[i%n];for(const side of [-1,1]){v.push(f.x+f.rx*width*side,y,f.z+f.rz*width*side);uv.push((side+1)*width/3,i/n*track.length/3);}if(i<n){const a=i*2;idx.push(a,a+2,a+1,a+1,a+2,a+3);}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();const m=new T.Mesh(g,mat);m.receiveShadow=true;m.renderOrder=GROUND_ORDER+(mat===raceRoad?-2:-1);scene.add(m);}
 // The lap has its own road: it shines toward the sun by day and is smoothest along the middle when wet.
 const raceRoad=roadSheen(mats.road.clone(),{sunDirection:view.sunDirection,sunColor:view.spec.sunlight,skyColor:view.spec.skylight,metres:3,centre:8.2});
 raceRoad.color.setRGB(1.32,1.34,1.31);raceRoad.normalScale.setScalar(.07);
 const flow=roadFlow(raceRoad,{metresPerU:3,metresPerV:3});
 ribbon(11.5,.046,mats.pavement);ribbon(8.2,.055,raceRoad);
 // Knee-high barriers leave the streets and the skyline in view; the collision boxes are unchanged.
 mats.yellow=std('#dbaa53');
 const count=Math.floor(track.length/5),ds=track.length/count;
 for(let i=0;i<count;i++){const f=trackFrame(track,i*ds),a=Math.atan2(f.tx,f.tz);for(const side of [-1,1]){const x=f.x+f.rx*side*8.8,z=f.z+f.rz*side*8.8,prev=trackFrame(track,i*ds-ds/2),next=trackFrame(track,i*ds+ds/2),span=Math.hypot(next.x+next.rx*side*8.8-prev.x-prev.rx*side*8.8,next.z+next.rz*side*8.8-prev.z-prev.rz*side*8.8)+.05;box(.44,.6,span,x,.3,z,mats.concrete,a);if(i%3===0)box(.46,.14,span,x,.5,z,mats.red,a);if(i%2===0)box(.13,.012,4.5,f.x+f.rx*side*7.55,.067,f.z+f.rz*side*7.55,mats.paint,a);}if(f.z<-279.9&&Math.abs(f.tz)<.001){
   if(f.s>2&&f.s<track.length-1)for(const d of [-.13,.13])box(.115,.01,ds+.015,f.x,.067,f.z+d,mats.yellow,a);
  }else if(i%3===0)box(.12,.012,3,f.x,.068,f.z,mats.paint,a);}
 // Streets remain visible beyond the barriers at ordinary city intersections.
 for(const street of quayStreets){const dx=street.b[0]-street.a[0],dz=street.b[1]-street.a[1],len=Math.hypot(dx,dz),tx=dx/len,tz=dz/len;for(let s=20;s<len;s+=40){const x=street.a[0]+tx*s,z=street.a[1]+tz*s;if(nearestTrack(track,x,z).distance<13||inWater(x,z))continue;box(.15,.012,8,x,.052,z,mats.paint,Math.atan2(tx,tz));}}
 // Low, planted blocks form a civic district rather than a ring of buildings.
 for(const b of BLOCKS){box(b.w+7,.2,b.d+7,b.x,-.01,b.z,mats.pavement);if(b.kind==='park'){box(b.w,.08,b.d,b.x,.12,b.z,mats.grass);box(5,.1,b.d,b.x,.19,b.z,mats.stone);box(b.w,.1,4,b.x,.2,b.z,mats.stone);}}
 // Three tower styles, so the skyline is not one building repeated: blue glass in a grid, warm stone with
 // punched windows, and dark glass in long bands.
 const TOWER_STYLES=[
  {wall:'#697b83',glass:['#b8ab8e','#566c78','#71858e'],cols:12,rows:32,gap:[3,4],tint:'#c5cbd0',metal:.5,rough:.37},
  {wall:'#b3a58f',glass:['#d8c59c','#3f4d55','#55646b'],cols:8,rows:26,gap:[10,8],tint:'#d6d0c4',metal:.1,rough:.7},
  {wall:'#2f3b42',glass:['#a99b80','#4b6370','#5c7480'],cols:24,rows:30,gap:[1,7],tint:'#aebac2',metal:.65,rough:.25}];
 function windowMap({wall,glass,cols,rows,gap}){const c=document.createElement('canvas');c.width=256;c.height=512;const ctx=c.getContext('2d');ctx.fillStyle=wall;ctx.fillRect(0,0,256,512);const cw=256/cols,ch=512/rows;for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){const n=(x*13+y*19)%17;ctx.fillStyle=n<2?glass[0]:n<8?glass[1]:glass[2];ctx.fillRect(x*cw+gap[0]/2,y*ch+gap[1]/2,cw-gap[0],ch-gap[1]);}const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;return t;}
 const towerMats=TOWER_STYLES.map(style=>{const windows=windowMap(style);return std(style.tint,{map:windows,emissiveMap:windows,emissive:'#a18c70',emissiveIntensity:.16,metalness:style.metal,roughness:style.rough});});
 // Shop windows along the ground floor, lit at night.
 mats.shops=std('#46545a',{emissive:'#ffcf8a',emissiveIntensity:.12,metalness:.3,roughness:.3});
 mats.shopsPink=std('#46545a',{emissive:'#ff4aa8',emissiveIntensity:.12,metalness:.3,roughness:.3});
 mats.shopsBlue=std('#46545a',{emissive:'#3aa6ff',emissiveIntensity:.12,metalness:.3,roughness:.3});
 // One window per 8 m shop, about two in three lit, with a strip of wall between neighbours.
 let shopCount=0;
 const roadReflections=[],shopWhite=new T.Color('#fff0d8'),kerbBlue=new T.Color('#35dcff');
 function shopWindow(x,y,z,width,mat,nx,nz){
  box(nx ? .12 : width,2.4,nz ? .12 : width,x,y,z,mat);
  if(mat===mats.glass)return;
  const edge=nearestTrack(track,x,z);
  if(edge.distance>27||(edge.x-x)*nx+(edge.z-z)*nz<=0)return;
  const color=mat===mats.shops?shopWhite:mat.emissive;
  roadReflections.push({x,z,height:y,width:width*.72,length:8,color,power:.24,s:edge.s,dx:nx*3.5,dz:nz*3.5});
 }
 function shopFronts(w,d,x,z,y=2.2){
  const face=(length,place)=>{const n=Math.max(1,Math.floor(length/8)),pitch=length/n;for(let i=0;i<n;i++){const lit=(shopCount++*7)%3!==0;place(-length/2+(i+.5)*pitch,pitch*.8,lit?mats['shops'+['','','Pink','','Blue'][shopCount%5]]:mats.glass);}};
  for(const side of [-1,1]){
   face(w*.92,(at,width,mat)=>shopWindow(x+at,y,z+side*(d/2+.07),width,mat,0,side));
   face(d*.92,(at,width,mat)=>shopWindow(x+side*(w/2+.07),y,z+at,width,mat,side,0));
  }
 }
 const facadePlacements=new Map(),facadeGroups=[];
 for(const [bi,b] of BLOCKS.entries()){
  if(b.kind==='park')continue;
  if(b.kind==='office'){
   const cols=b.w>180?3:2,scale=b.id.startsWith('tower-')?.5:b.id.startsWith('south-')||b.id==='outer-south'?.63:1;
   for(let k=0;k<cols;k++){const x=b.x+(k-(cols-1)/2)*(b.w/cols),w=b.w/cols*.62,d=b.d*.52,h=b.h*(.72+.19*((bi+k)%3))*scale;const towerMat=towerMats[(bi+k)%towerMats.length];box(w+10,7,d+14,x,3.6,b.z,mats.concrete);shopFronts(w+10,d+14,x,b.z);box(w,h,d,x,h/2+7,b.z,towerMat);if((bi+k)%2)box(w*.7,h*.12,d*.7,x,h+7+h*.06,b.z,towerMat);box(w*.85,3,d*.85,x,h+8,b.z,mats.metal);for(let y=17;y<h;y+=20)box(w+.3,.3,d+.3,x,y,b.z,mats.metal);for(const side of [-1,1])box(.5,h,.6,x+side*w/2,h/2+7,b.z+d/2+.05,mats.stone);}
  }else if(b.kind==='civic'){
   box(82,11,54,b.x,5.6,b.z,mats.concrete);box(94,1.2,64,b.x,11.7,b.z,mats.stone);for(let k=-4;k<=4;k++)box(1.1,8,1.1,b.x+k*9,4.6,b.z-32,mats.stone);box(88,.4,13,b.x,.3,b.z-32,mats.stone);box(58,8,1,b.x,4.8,b.z-27.2,mats.glass);
  }else{
   const w=b.w*.34,d=b.d*.52,facades=[];for(const side of [-1,1]){const x=b.x+side*b.w*.24,h=b.h*(side===1?1:.83);box(w,h,d,x,h/2+.2,b.z,mats.concrete);shopFronts(w,d,x,b.z,1.4);box(w+1,.45,d+1,x,h+.4,b.z,mats.stone);for(let y=3.2;y<h;y+=3.4){box(w+.4,.16,d+.4,x,y,b.z,mats.stone);for(const front of [-1,1]){if(['old-north','old-square'].includes(b.id)&&front===-1&&y<10){for(let k=0;k<8;k++)facades.push({x:x-12+k*3+1.5,y:y-3,z:b.z+front*(d/2+.06),angle:Math.PI});box(w*.88,2.2,.05,x,y-1.1,b.z-d/2-.025,mats.glass);}else{box(w*.88,2.2,.06,x,y-1.1,b.z+front*(d/2+.06),mats.glass);for(let k=-3;k<=3;k++)box(.3,2.5,.15,x+k*w/8,y-1.1,b.z+front*(d/2+.1),mats.stone);}}}box(w*.9,.35,3.5,x,3,b.z-d/2-1.7,mats.metal);}if(facades.length)facadePlacements.set(b,facades);
  }
 }
 // Original detailed facade modules: wall, inset windows and cornice kept together.
 const template=new T.Group();for(const name of ['wall_window_centered_double_01','window_centered_double_01','cornice_standard_standard_01']){const obj=facade.scene.getObjectByName(name).clone(true);obj.position.set(1.5,0,0);template.add(obj);}template.updateMatrixWorld(true);
 const detail=[];
 template.traverse(m=>{if(m.isMesh)detail.push({geo:m.geometry.clone().applyMatrix4(m.matrixWorld),mat:m.material});});
 let facadeCount=0;
 for(const [b,placements] of facadePlacements){
  const group=new T.Group(),o=new T.Object3D(),front=b.z-b.d*.26;
  group.name='Poly Haven original facade modules';scene.add(group);
  facadeCount+=placements.length;
  for(const {geo,mat} of detail){
   const mesh=new T.InstancedMesh(geo,mat,placements.length);
   placements.forEach((p,i)=>{o.position.set(p.x,p.y,p.z);o.rotation.y=p.angle;o.updateMatrix();mesh.setMatrixAt(i,o.matrix);});
   mesh.computeBoundingSphere();group.add(mesh);
  }
  facadeGroups.push({group,x:b.x,z:front});
 }
 function updateFacades(player){
  for(const {group,x,z} of facadeGroups)group.visible=!!player&&player.z<z+5&&Math.hypot(player.x-x,player.z-z)<112;
 }
 // Lower hotel across the boulevard marks the turn back into the city.
 for(const [x,z,h,w] of [[262,-273,32,27],[288,-255,19,18]]){
  box(w,h,30,x,h/2,z,towerMats[1]);
  for(let y=3;y<h;y+=3.25)box(w+2,.39,32,x,y,z,mats.stone);
  box(w+1.2,.7,31,x,h,z,mats.white);
 }
 // Three terraced towers and an elevated garden are a fictional waterfront landmark.
 for(const x of [20,92,164]){box(32,91,43,x,45.5,610,towerMats[2]);for(let y=12;y<91;y+=12)box(33,.6,44,x,y,610,mats.stone);}box(207,5,52,92,93,610,mats.stone);box(198,.6,44,92,96,610,mats.grass);
 // Bridge rails and repeated steel frames expose the water channel below.
 const frameMat=std('#2c3948'),trace=new T.MeshBasicMaterial({color:'#5ad7ff'});
 box(22,1,90,300,-.5,220,mats.concrete);
 for(const side of [-1,1]){
  const x=300+side*12.8;
  box(.28,1.2,87,300+side*12.5,.7,220,mats.stone);
  for(let z=178;z<263;z+=7){
   box(.25,5,.25,x,2.5,z,frameMat);
   box(.066,4.7,.07,x-side*.11,2.6,z-.14,trace);
   box(.31,.28,.31,x,5.05,z,mats.warm);
   if((z-178)%21===0){
    box(.25,4.3,.25,x,7.15,z,frameMat);
    box(.07,4.3,.07,x-side*.11,7.15,z-.14,trace);
    if(side>0){
     box(25.6,.27,.22,300,9.35,z,frameMat);
     box(25.6,.07,.06,300,9.24,z-.13,trace);
     for(let j=-8;j<=8;j++)box(.18,.18,.18,300+j*1.46,9.09,z,mats.warm);
    }
   }
   if(z<262){
    box(.18,.18,7,x,2.6,z+3.5,frameMat);box(.055,.065,7,x-side*.1,2.6,z+3.5,trace);
    for(let j=1;j<5;j++)box(.19,.19,.19,x,2.79,z+1.4*j,mats.warm);
   }
  }
 }
 // Bay edge, broad promenade and correctly scaled seats.
 for(let x=-65;x<235;x+=5){box(5,.8,1.1,x,-.1,274,mats.concrete);box(.07,1.1,.07,x,.85,276,mats.metal);}box(303,.07,.07,85,1.38,276,mats.metal);box(306,.13,11,85,.01,281,mats.pavement);
 for(let x=-50;x<220;x+=35){box(2,.15,.58,x,.53,280,mats.metal);box(.08,.5,.5,x-.75,.25,280,mats.metal);box(.08,.5,.5,x+.75,.25,280,mats.metal);}
 // A marina: yachts moored along the bay edge, their masts showing above the railing from the course.
 const boats=[];
 for(let x=-55;x<150;x+=19){const z=255+(Math.abs(x)%3)*2,l=8+(Math.abs(x*7)%5),angle=Math.PI/2+((x/19)%2?.05:-.05);boats.push({x,z});
  box(2.9,.9,l,x,.25,z,mats.white,angle);box(2.2,.35,l*.92,x,.82,z,mats.stone,angle);box(2,1.1,l*.38,x,1.5,z,mats.white,angle);box(2.05,.42,l*.36,x,1.55,z,mats.glass,angle);
  if((x/19)%2===0)box(.12,9+l*.4,.12,x,(9+l*.4)/2+.9,z,mats.metal);box(.5,.18,.6,x,2.1,z,mats.warm,angle);}
 // Lamps along the bay edge; at night their light lies on the water.
 const bayLamps=[];for(let x=-60;x<230;x+=32){box(.12,6,.12,x,3,277,mats.metal);box(.7,.18,.7,x,6,277,mats.warm);bayLamps.push({x,y:6,z:277,s:-1});}
 const waterfront=addWaterfront(scene,track,{night});
 // Tropical trees are reused CC0 Kenney models, normalized by their actual bounds.
 const trees=[];for(const b of BLOCKS.filter(b=>b.kind==='park'))for(let x=b.x-b.w/2+10;x<b.x+b.w/2;x+=24)for(const side of [-1,1])trees.push({x,z:b.z+side*(b.d/2-10),h:7.5+(Math.abs(x)%4)});
 for(let x=-60;x<220;x+=28)trees.push({x,z:283,h:8});
 const palmTrees=Array.from({length:8},(_,i)=>({x:350+(i%2)*48,z:60+Math.floor(i/2)*28,h:9+(i%3)}));
 const palmRoot=palm.scene;palmRoot.updateMatrixWorld(true);const pb=new T.Box3().setFromObject(palmRoot),height=pb.max.y-pb.min.y,center=pb.getCenter(new T.Vector3());palmRoot.traverse(m=>{if(!m.isMesh)return;const g=m.geometry.clone().applyMatrix4(m.matrixWorld);g.translate(-center.x,-pb.min.y,-center.z);const mat=m.material.clone();mat.roughness=.95;mat.color.set('#a4a17c');const inst=new T.InstancedMesh(g,mat,palmTrees.length),o=new T.Object3D();palmTrees.forEach((p,i)=>{o.position.set(p.x,.18,p.z);o.rotation.y=i*.9;o.scale.setScalar(p.h/height);o.updateMatrix();inst.setMatrixAt(i,o.matrix);});inst.computeBoundingSphere();scene.add(inst);});

 // Near trees use real CC0 foliage on lightweight canopy cards, not the 2M-triangle source tree.
 const leafMat=new T.MeshStandardMaterial({map:leafTexture,alphaMap:leafAlpha,alphaTest:.55,side:T.DoubleSide,roughness:1,color:'#a5b394'}),leafGeo=new T.PlaneGeometry(.95,1.25),leafUv=leafGeo.attributes.uv;
 for(let i=0;i<leafUv.count;i++)leafUv.setXY(i,.42+leafUv.getX(i)*.38,.46+leafUv.getY(i)*.44);
 const leafCount=70,leafInstances=new T.InstancedMesh(leafGeo,leafMat,trees.length*leafCount),trunkGeo=new T.CylinderGeometry(.12,.23,1,7),trunkMat=std('#645b48',{map:wall}),trunks=new T.InstancedMesh(trunkGeo,trunkMat,trees.length),branches=new T.InstancedMesh(new T.CylinderGeometry(.04,.11,1,5),trunkMat,trees.length*5),treeObject=new T.Object3D();
 const random=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
 trees.forEach((p,i)=>{const trunkHeight=p.h*.66;treeObject.position.set(p.x,trunkHeight/2+.18,p.z);treeObject.rotation.set(0,0,0);treeObject.scale.set(1,trunkHeight,1);treeObject.updateMatrix();trunks.setMatrixAt(i,treeObject.matrix);
  for(let k=0;k<5;k++){const a=k*Math.PI*2/5+i;treeObject.position.set(p.x+Math.cos(a)*.7,trunkHeight-.3,p.z+Math.sin(a)*.7);treeObject.rotation.set(Math.sin(a)*.8,0,-Math.cos(a)*.8);treeObject.scale.set(1,2.3,1);treeObject.updateMatrix();branches.setMatrixAt(i*5+k,treeObject.matrix);}
  for(let k=0;k<leafCount;k++){const n=i*leafCount+k,angle=random(n+1)*Math.PI*2,rad=Math.sqrt(random(n+2))*2.1,dy=(random(n+3)-.5)*2.1;treeObject.position.set(p.x+Math.cos(angle)*rad,trunkHeight+.3+dy,p.z+Math.sin(angle)*rad);treeObject.rotation.set((random(n+5)-.5)*2,random(n+6)*Math.PI*2,(random(n+7)-.5));treeObject.scale.setScalar(1+random(n+8)*.6);treeObject.updateMatrix();leafInstances.setMatrixAt(n,treeObject.matrix);}});
 for(const inst of [trunks,branches,leafInstances]){inst.computeBoundingSphere();scene.add(inst);}
 // Floodlight structures use one emissive material; no hundreds of real-time lights.
 const lamps=[];
 for(let s=0;s<track.length;s+=32){const f=trackFrame(track,s),a=Math.atan2(f.tx,f.tz);for(const side of [-1,1]){const x=f.x+f.rx*side*11.8,z=f.z+f.rz*side*11.8;box(.14,10,.14,x,5,z,mats.metal);box(3.1,.13,.16,x-f.rx*side*1.4,10,z-f.rz*side*1.4,mats.metal,a);box(1.2,.12,.8,x-f.rx*side*2.7,9.9,z-f.rz*side*2.7,mats.warm,a);lamps.push({x:x-f.rx*side*2.7,y:9.9,z:z-f.rz*side*2.7,s});}}
 // Sparse highlights from the cyan strip already running along the kerb.
 for(let s=8;s<track.length;s+=18){
  const f=trackFrame(track,s);
  for(const side of [-1,1]){
   roadReflections.push({x:f.x+f.rx*side*8.62,z:f.z+f.rz*side*8.62,height:.73,width:2.3,length:5,color:kerbBlue,power:.17,s,dx:-f.rx*side*1.6,dz:-f.rz*side*1.6});
  }
 }
 // Grid boxes run up to the stripe and make the last metres legible.
 for(let i=0;i<16;i++){
  const f=trackFrame(track,-8-i*7),z=f.z+(i%2?-3:3);
  box(.15,.015,2.75,f.x,.074,z,mats.paint);
  for(const side of [-1,1])box(1.25,.015,.13,f.x-.55,.074,z+side*1.33,mats.paint);
 }
 for(let row=0;row<3;row++)for(let col=0;col<16;col++){const f=trackFrame(track,(row-1)*.75);box(.95,.016,.7,f.x+f.rx*(col-7.5),.076,f.z+f.rz*(col-7.5),(row+col)%2?mats.white:mats.dark,Math.atan2(f.tx,f.tz));}
 // A light observation wheel is readable from the channel, without branded geometry.
 const wheel=new T.Group();wheel.position.set(365,36,105);wheel.rotation.y=.6;scene.add(wheel);
 const rimGeo=new T.TorusGeometry(30,.28,5,64),rimMat=std('#dededc'),rimDark=new T.MeshBasicMaterial({vertexColors:true}),rim=new T.Mesh(rimGeo,rimMat);
 const vv=[],wireInk=[],rimInk=[],colour=new T.Color(),position=rimGeo.attributes.position;
 for(let i=0;i<position.count;i++){const a=Math.atan2(position.getY(i),position.getX(i));rimInk.push(...colour.setHSL(.66+.25*Math.sin(a),.95,.63).toArray());}
 rimGeo.setAttribute('color',new T.Float32BufferAttribute(rimInk,3));wheel.add(rim);
 const cabins=new T.InstancedMesh(new T.BoxGeometry(2.1,1.7,2),mats.glass,24),seat=new T.Matrix4();
 for(let i=0;i<24;i++){const a=i/24*Math.PI*2,x=Math.cos(a)*30,y=Math.sin(a)*30;vv.push(0,0,0,x,y,0);wireInk.push(.48,.29,.38,...colour.setHSL(.66+.25*Math.sin(a),.82,.56).toArray());cabins.setMatrixAt(i,seat.makeTranslation(x,y,0));}
 wheel.add(cabins);const spokes=new T.BufferGeometry();spokes.setAttribute('position',new T.Float32BufferAttribute(vv,3));spokes.setAttribute('color',new T.Float32BufferAttribute(wireInk,3));
 const wireDay=new T.LineBasicMaterial({color:'#bfc4c3'}),wireDark=new T.LineBasicMaterial({vertexColors:true}),wire=new T.LineSegments(spokes,wireDay);
 wheel.add(wire);box(.65,35,.65,357,17.5,105,mats.white);box(.65,35,.65,373,17.5,105,mats.white);
 const wheelLighting={set(on){rim.material=on?rimDark:rimMat;wire.material=on?wireDark:wireDay;trace.color.set(on?'#5ad7ff':'#627993');}};
 const roadside=await buildCity({scene,track,renderer,turns:flatCircuitTurns(track)});
 for(const mat of [mats.road,mats.pavement,mats.ground,mats.grass,mats.paint])flat.add(mat);
 flush();
 showLightTrial();
 // Only static shoreline objects cast into this local map. Reuse it while driving.
 renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;
 renderer.shadowMap.type=T.PCFShadowMap;
 sun.castShadow=true;scene.add(sun.target);
 const shadow=sun.shadow;
 shadow.mapSize.set(1024,1024);
 Object.assign(shadow.camera,{left:-59,right:59,top:59,bottom:-59,near:.5,far:240});
 shadow.camera.updateProjectionMatrix();shadow.normalBias=.04;shadow.bias=-.0004;
 let cx=Infinity,cz=Infinity;
 function moveShadow(player){
  if(!player)return;
  const x=Math.round(player.x/24)*24,z=Math.round(player.z/24)*24;
  if(x===cx&&z===cz)return;
  cx=x;cz=z;sun.target.position.set(x,0,z);
  sun.position.copy(sun.target.position).addScaledVector(view.sunDirection,125);
  renderer.shadowMap.needsUpdate=true;
 }
 moveShadow(track.frames[0]);
 roadside.group.traverse(m=>{
  if(m.isMesh&&m.name.startsWith('Roadside matte'))m.castShadow=m.receiveShadow=true;
 });
 const mood=createNightRain({scene,track,renderer,night,lamps:[...lamps,...bayLamps],glows:roadside.glows,roadReflections,neon:[roadside,wheelLighting,waterfront],parts:{sun,hemisphere:sky,view,skyMaterial:view.skyMaterial,roads:[mats.road,raceRoad],pavement:mats.pavement,ground:mats.ground,towers:towerMats,warm:mats.warm,shops:[mats.shops,mats.shopsPink,mats.shopsBlue],water}});
 {
  let flowEnabled=false;
  lightTrial.watch('flow',on=>{flowEnabled=on;if(!on)flow.clear();});
  const setMood=mood.set;
  mood.set=async night=>{
   const changed=await setMood(night);
   if(changed&&!night)flow.clear();
   return changed;
  };
  const frameMood=mood.frame;
  mood.frame=frame=>{
   frameMood(frame);
   if(flowEnabled&&mood.on&&frame.driving&&frame.player)flow.step(frame.dt,frame.player.forwardSpeed);
   else flow.clear();
  };
 }
 return{mood,roadside,groundHeight:()=>0,update:(_,player)=>{moveShadow(player);updateFacades(player);updateDetails(player);},tick:dt=>{water.uniforms.time.value+=dt;roadside.tick(dt);waterfront.tick(dt);},stats:()=>({...roadside.stats,kind:'marina-city',...view.stats,blocks:BLOCKS.length,streets:STREETS.length,waterBodies:WATER.length,sourceFacadeModules:facadeCount,trees:trees.length,boats:boats.length,towerStyles:towerMats.length,bridge:'flat playable deck over visual channel'})};
}
