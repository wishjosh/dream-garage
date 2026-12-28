import {carSize} from '../race-coupes/catalog.mjs?v=first-edition-1';
import * as T from '../vendor/three.module.js';
import {createTyreSpray} from './tyre-spray.mjs?v=first-edition-1';
import {lightTrial} from './light-trial.mjs?v=first-edition-1';
import {HAZE_FOG,waveVaryings,waveFragment,hazeFalloff,hazeFragment} from './night-light-looks.mjs';

// A rainy night for Marina City, built from cheap parts so a phone can draw it:
// no extra render passes, one real light (the player's headlamp) besides the sky and the moon, and every
// other glow is a flat picture added to the screen.
// `HALO` is the glare around a lamp, `IMAGE` is its long reflection on the wet road
// (a picture of the lamp placed as far below the road as the lamp is above it),
// and `POOL` is the patch of road a lamp lights up.
const HALO=0,IMAGE=1,POOL=2,HAZE=3;
const glowVertex=`
 attribute vec3 center,tint,extra;
 attribute vec2 size;
 uniform float density,focus,trackLength,reach;
 varying vec2 at;
 varying vec3 light;
 varying float peak;
 #if KIND==1 && defined(WAVE)
  attribute vec3 waveSource;
  ${waveVaryings}
 #endif
 void main(){
  at=position.xy*2.;
  peak=extra.x;
  vec2 corner=position.xy*size;
  #if KIND==0 || KIND==3
   vec4 seen=viewMatrix*vec4(center,1.);
   // Stand a little in front of the lamp, so its own casing does not cut the glare in half.
   seen.xy=seen.xy*(1.+.7/min(seen.z,-1.))+corner;seen.z+=.7;
  #elif KIND==1
   vec3 toEye=cameraPosition-center;
   vec3 right=normalize(vec3(toEye.z,0.,-toEye.x));
   #ifdef WAVE
    reflectionStyle=waveSource.z;
    float width=mix(2.1,1.72,smoothstep(12.,60.,length(toEye)));
    reflectedPoint=center+right*corner.x*width+vec3(waveSource.x,corner.y,waveSource.y);
    vec4 seen=viewMatrix*vec4(reflectedPoint,1.);
   #else
    vec4 seen=viewMatrix*vec4(center+right*corner.x+vec3(0.,corner.y,0.),1.);
   #endif
  #else
   float c=cos(extra.y),s=sin(extra.y);
   vec4 seen=viewMatrix*vec4(center+vec3(corner.x*c+corner.y*s,0.,corner.y*c-corner.x*s),1.);
  #endif
  float away=length(seen.xyz);
  float strength=exp(-density*density*away*away);
  #if KIND==3
   ${hazeFalloff}
  #endif
  // Only lamps along the stretch of road being driven are drawn; lamps behind a city block are not.
  if(extra.z>=0.){
   float gap=mod(extra.z-focus+trackLength*.5,trackLength)-trackLength*.5;
   strength*=1.-smoothstep(reach*.6,reach,abs(gap));
  }
  light=tint*strength;
  gl_Position=strength<.004?vec4(2.,2.,2.,1.):projectionMatrix*seen;
 }`;
const glowFragment=`
 varying vec2 at;
 varying vec3 light;
 varying float peak;
 #if KIND==1 && defined(WAVE)
  uniform float waveTime;
  ${waveVaryings}
  ${waveFragment}
 #endif
 void main(){
  float r=length(at);
  #if KIND==0
   float a=exp(-r*r*20.)+pow(max(1.-r,0.),2.6)*.2;
  #elif KIND==1
   float v=at.y-peak;
   float along=v>0.?pow(max(1.-v/(1.-peak),0.),1.4):pow(max(1.+v/(1.+peak),0.),1.9);
   #ifdef WAVE
    float a=wetReflection(at,along);
   #else
    float a=exp(-at.x*at.x*6.)*along*(1.-smoothstep(.75,1.,abs(at.x)));
   #endif
  #elif KIND==3
   ${hazeFragment}
  #else
   float a=pow(max(1.-r,0.),1.7);
  #endif
  gl_FragColor=vec4(light*a,1.);
 }`;

function glowLayer(kind,count,uniforms){
 const plane=new T.PlaneGeometry(1,1),geometry=new T.InstancedBufferGeometry();
 geometry.index=plane.index;geometry.setAttribute('position',plane.attributes.position);
 const fields={center:3,tint:3,extra:3,size:2},data={};
 if(kind===IMAGE)fields.waveSource=3;
 for(const [name,width] of Object.entries(fields)){
  data[name]=new T.InstancedBufferAttribute(new Float32Array(count*width),width);
  geometry.setAttribute(name,data[name]);
 }
 geometry.instanceCount=0;
 const image=kind===IMAGE;
 const material=new T.ShaderMaterial({defines:{KIND:kind},uniforms,vertexShader:glowVertex,fragmentShader:glowFragment,
  blending:T.AdditiveBlending,depthWrite:false,depthTest:!image,transparent:!image,toneMapped:false,
  polygonOffset:kind===POOL,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
 const mesh=new T.Mesh(geometry,material);
 mesh.frustumCulled=false;mesh.visible=false;
 // Reflections go on right after the ground and before anything that stands on it.
 if(image)mesh.renderOrder=IMAGE_ORDER;
 let used=0,source,last=-Infinity,wave=false;
 return {mesh,
  clear(){used=0;},
  setWave(on){
   if(wave===on)return;
   wave=on;last=-Infinity;
   if(on)material.defines.WAVE=1;
   else delete material.defines.WAVE;
   material.needsUpdate=true;
  },
  // Compact the fixed lights only when the car leaves a 24 m margin.
  // The shader still fades them smoothly at the edge of the visible stretch.
  focus(s){
   if(Math.abs(s-last)<24)return;
   last=s;
   source??=Object.values(data).map(a=>({array:a.array.slice(),target:a}));
   const {array:extra}=source.find(a=>a.target===data.extra),length=uniforms.trackLength.value;
   const waveSources=source.find(a=>a.target===data.waveSource)?.array;
   let count=0;
   for(let i=0;i<used;i++){
    const at=extra[i*3+2],gap=Math.abs(at-s);
    if(!wave&&waveSources?.[i*3+2]===3)continue;
    if(at>=0&&Math.min(gap,length-gap)>uniforms.reach.value+25)continue;
    for(const {array,target} of source){
     const n=target.itemSize;
     for(let k=0;k<n;k++)target.array[count*n+k]=array[i*n+k];
    }
    count++;
   }
   geometry.instanceCount=count;
   for(const {target} of source){target.clearUpdateRanges();target.addUpdateRange(0,count*target.itemSize);target.needsUpdate=true;}
  },
  // `peak` is where an image is brightest between the bottom (-1) and the top (1) of its picture.
  add({x,y,z,w,h,color,power=1,peak=0,turn=0,s=-1,dx=0,dz=0,style=0}){
   if(used===count)return;
   data.center.setXYZ(used,x,y,z);data.size.setXY(used,w,h);
   data.tint.setXYZ(used,color.r*power,color.g*power,color.b*power);data.extra.setXYZ(used,peak,turn,s);
   data.waveSource?.setXYZ(used,dx,dz,style);
   used++;
  },
  commit(dynamic=false){
   geometry.instanceCount=used;
   for(const attribute of Object.values(data)){if(dynamic)attribute.setUsage(T.DynamicDrawUsage);attribute.needsUpdate=true;}
  }};
}

// Ground is drawn first, then the reflections, then everything else.
export const GROUND_ORDER=-20;
const IMAGE_ORDER=-10;

// A light at `height` above the road and its reflection: the picture hangs from the road surface
// down past the mirrored lamp, and is brightest where the mirrored lamp is.
function addImage(layer,{x,z,height,width,length,color,power,s,dx,dz,style}){
 const depth=height+length;
 layer.add({x,y:-depth/2,z,w:width,h:depth,color,power,peak:1-2*height/depth,s,dx,dz,style});
}

const rainVertex=`
 attribute vec3 seed;
 uniform vec3 origin,drift,streak;
 varying float alpha;
 varying float across;
 void main(){
  const vec3 box=vec3(26.,16.,26.);
  vec3 p=origin+mod(seed*box+drift-origin,box)-box*.5;
  vec3 side=normalize(cross(streak,cameraPosition-p));
  p+=streak*position.y+side*position.x*.016;
  vec4 seen=viewMatrix*vec4(p,1.);
  alpha=smoothstep(1.2,4.,-seen.z)*(1.-smoothstep(9.,13.,-seen.z));
  across=position.x*2.;
  gl_Position=projectionMatrix*seen;
 }`;
const rainFragment=`
 uniform vec3 colour;
 varying float alpha;
 varying float across;
 void main(){gl_FragColor=vec4(colour*alpha*(1.-across*across),1.);}`;

const NIGHT=Object.freeze({
 exposure:1.05,environment:.3,
 fog:'#0d1522',fogDensity:.0042,
 sky:'#6f86b8',skyGround:'#20242c',skyPower:.5,
 moon:'#a9bdea',moonPower:.38,
 photograph:[.075,.085,.17],
 // Orange street lamps all the way: the one warm colour on a dark blue road.
 lamps:['#ff9a45','#ffa758'],headlamp:'#e6efff',tail:'#ff2a14'
});

// `parts` are the pieces of the scene that look different at night.
export function createNightRain({scene,track,renderer,lamps,parts,glows=[],roadReflections=[],shopSigns,neon=[],night=false}){
 const {sun,hemisphere,view,skyMaterial,roads,pavement,ground,towers,warm,shops,water}=parts;
 const uniforms={density:{value:NIGHT.fogDensity},focus:{value:0},trackLength:{value:track.length},reach:{value:190},waveTime:{value:0}};
 const lampColors=NIGHT.lamps.map(lamp=>new T.Color(lamp)),headColor=new T.Color(NIGHT.headlamp),tailColor=new T.Color(NIGHT.tail);
 const group=new T.Group();group.name='Rainy night';scene.add(group);
 const layers={halo:glowLayer(HALO,lamps.length+glows.length,uniforms),image:glowLayer(IMAGE,lamps.length+glows.length+roadReflections.length,uniforms),pool:glowLayer(POOL,lamps.length+glows.length,uniforms),
  carHalo:glowLayer(HALO,32,uniforms),carImage:glowLayer(IMAGE,32,uniforms),carPool:glowLayer(POOL,8,uniforms)};
 for(const [i,lamp] of lamps.entries()){
  const lampColor=lampColors[i%lampColors.length];
  layers.halo.add({x:lamp.x,y:lamp.y-.15,z:lamp.z,w:5.2,h:5.2,color:lampColor,power:.85,s:lamp.s});
  addImage(layers.image,{x:lamp.x,z:lamp.z,height:lamp.y,width:2.6,length:16,color:lampColor,power:.42,s:lamp.s});
  layers.pool.add({x:lamp.x,y:.085,z:lamp.z,w:26,h:26,color:lampColor,power:.2,s:lamp.s});
 }
 // Shop windows and neon around the lap: a wide soft glare and a coloured streak on the wet road.
 function addStreetGlow(layers,glow){
  const color=new T.Color(glow.color);
  if(glow.size)layers.halo.add({x:glow.x,y:glow.y,z:glow.z,w:glow.size,h:glow.size,color,power:.32,s:glow.s});
  addImage(layers.image,{x:glow.x,z:glow.z,height:glow.y,width:glow.width,length:11,color,power:.34,s:glow.s,dx:(glow.dx??0)*2.6,dz:(glow.dz??glow.side??0)*2.6});
  if(glow.pool!==false)layers.pool.add({x:glow.x+(glow.dx??0)*4,y:.085,z:glow.z+(glow.dz??glow.side)*4,w:13,h:13,color,power:.2,s:glow.s});
 }
 for(const reflection of roadReflections){
  addImage(layers.image,{...reflection,style:3});
 }
 for(const glow of glows)addStreetGlow(layers,glow);
 for(const name of ['halo','image','pool'])layers[name].commit();
 for(const layer of Object.values(layers))group.add(layer.mesh);

 // Street lamps are pictures only (glare, reflection and a lit patch of road). Real lights are costly on a
 // phone because every point on the screen adds up every one of them, so only the player's headlamp is real.
 const headlight=new T.SpotLight(NIGHT.headlamp,0,60,.5,.75,1.3);
 group.add(headlight,headlight.target);

 const drops=1100,plane=new T.PlaneGeometry(1,1),rainGeometry=new T.InstancedBufferGeometry(),seeds=new Float32Array(drops*3);
 let n=7;const random=()=>{n=(n*16807)%2147483647;return n/2147483647;};
 for(let i=0;i<seeds.length;i++)seeds[i]=random();
 rainGeometry.index=plane.index;rainGeometry.setAttribute('position',plane.attributes.position);
 rainGeometry.setAttribute('seed',new T.InstancedBufferAttribute(seeds,3));rainGeometry.instanceCount=drops;
 const rainUniforms={origin:{value:new T.Vector3()},drift:{value:new T.Vector3()},streak:{value:new T.Vector3(0,-.3,0)},colour:{value:new T.Color(.15,.175,.22)}};
 const rain=new T.Mesh(rainGeometry,new T.ShaderMaterial({uniforms:rainUniforms,vertexShader:rainVertex,fragmentShader:rainFragment,
  blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false}));
 rain.frustumCulled=false;rain.name='Rain';group.add(rain);
 const spray=createTyreSpray({lamps,lampColor:NIGHT.lamps[0]});group.add(spray.mesh);

 const windows=towers.map((_,i)=>litWindows(i));
 const day={exposure:renderer.toneMappingExposure,environment:scene.environmentIntensity,fog:scene.fog.color.clone(),fogDensity:scene.fog.density,
  sky:hemisphere.color.clone(),skyGround:hemisphere.groundColor.clone(),skyPower:hemisphere.intensity,sun:sun.color.clone(),sunPower:sun.intensity,
  roads:roads.map(road=>({color:road.color.clone(),roughness:road.roughness,normal:road.normalScale.x,glow:road.userData.sheenLook?.z})),pavement:{color:pavement.color.clone(),roughness:pavement.roughness},
  ground:{color:ground.color.clone(),roughness:ground.roughness},towers:towers.map(tower=>({map:tower.emissiveMap,emissive:tower.emissive.clone(),power:tower.emissiveIntensity})),
  warm:warm.emissiveIntensity,shops:shops[0].emissiveIntensity};
 let on=false,wave=false,haze=false,hazeLayer;
 let signWanted=false,signGroup,signLayers;
 function applyLightLooks(){
  layers.image.setWave(on&&wave);
  signLayers?.[1].setWave(on&&wave);
  layers.carImage.setWave(on&&wave);
  layers.image.focus(uniforms.focus.value);
  const nightFog=view.atNight?view.spec.night.haze:NIGHT.fog;
  if(on){
   scene.fog.color.set(haze?HAZE_FOG.color:nightFog);
   scene.fog.density=haze?HAZE_FOG.density:NIGHT.fogDensity;
  }
  if(on&&haze&&!hazeLayer){
   hazeLayer=glowLayer(HAZE,lamps.length,uniforms);
   const color=new T.Color('#ffc795');
   for(const lamp of lamps){
    hazeLayer.add({x:lamp.x,y:lamp.y*.60,z:lamp.z,w:27,h:19,color,power:.42,s:lamp.s});
   }
   hazeLayer.commit();
   hazeLayer.mesh.name='Street lamp haze';
   group.add(hazeLayer.mesh);
  }
  if(hazeLayer){
   hazeLayer.mesh.visible=on&&haze;
   if(hazeLayer.mesh.visible)hazeLayer.focus(uniforms.focus.value);
  }
 }
 function applySigns(){
  if(on&&signWanted&&!signGroup){
   const signs=shopSigns(),count=signs.glows.length;
   signGroup=signs.group;group.add(signGroup);
   const halo=glowLayer(HALO,count,uniforms),image=glowLayer(IMAGE,count,uniforms),pool=glowLayer(POOL,count,uniforms);
   for(const glow of signs.glows)addStreetGlow({halo,image,pool},glow);
   signLayers=[halo,image,pool];
   image.setWave(on&&wave);
   for(const layer of signLayers){layer.commit();layer.mesh.visible=true;signGroup.add(layer.mesh);}
  }
  if(signGroup)signGroup.visible=on&&signWanted;
 }
 function apply(night){
  on=night;group.visible=night;
  applySigns();
  for(const layer of Object.values(layers))layer.mesh.visible=night;
  renderer.toneMappingExposure=night?NIGHT.exposure:day.exposure;
  scene.environmentIntensity=night?NIGHT.environment:day.environment;
  if(!night){scene.fog.color.copy(day.fog);scene.fog.density=day.fogDensity;}
  hemisphere.color.copy(night?new T.Color(NIGHT.sky):day.sky);hemisphere.groundColor.copy(night?new T.Color(NIGHT.skyGround):day.skyGround);
  hemisphere.intensity=night?NIGHT.skyPower:day.skyPower;
  sun.color.copy(night?new T.Color(NIGHT.moon):day.sun);sun.intensity=night?NIGHT.moonPower:day.sunPower;
  // With its own night photograph the sky needs no darkening and no drawn windows.
  view.tint.value.setRGB(...(night&&!view.atNight?NIGHT.photograph:[1,1,1]));skyMaterial.uniforms.night.value=night&&!view.atNight?1:0;
  applyLightLooks();
  for(const part of neon)part.set(night);
  // Wet asphalt is darker and smoother, with the grain still breaking up what it reflects.
  roads.forEach((road,i)=>{
   const was=day.roads[i],look=road.userData.sheenLook;
   road.color.copy(night?new T.Color('#5f6266'):was.color);road.roughness=night?.3:was.roughness;road.normalScale.setScalar(night?.32:was.normal);
   if(look)look.z=night?0:was.glow;
  });
  pavement.color.copy(night?new T.Color('#33322f'):day.pavement.color);pavement.roughness=night?.42:day.pavement.roughness;
  ground.color.copy(night?new T.Color('#2b2c2f'):day.ground.color);ground.roughness=night?.5:day.ground.roughness;
  towers.forEach((tower,i)=>{const was=day.towers[i];tower.emissiveMap=night?windows[i]:was.map;tower.emissive.copy(night?new T.Color('#ffffff'):was.emissive);tower.emissiveIntensity=night?.5:was.power;tower.needsUpdate=true;});
  warm.emissiveIntensity=night?7:day.warm;for(const shop of shops)shop.emissiveIntensity=night?.7:day.shops;
  water.uniforms.shade.value=night?.16:1;water.uniforms.night.value=night?1:0;
  headlight.visible=night;spray.clear();
 }

 const previous=new T.Vector3(),velocity=new T.Vector3(),fall=new T.Vector3(1.2,-11,.6),relative=new T.Vector3();
 const forward=new T.Vector3(),toEye=new T.Vector3(),spot=new T.Vector3();
 let moved=false;
 // Where a car's lamps sit, in metres from its middle: sideways, up, forwards. A car that knows its own tail
 // lamps says so in `tailAt`, with a last number for the right lamp: 0 when it is broken.
 const TAIL=[.56,.7,-2.16],HEAD=[.68,.63,2.1];
 function frame({dt,camera,racers,player,driving=true}){
  if(!on||!player)return;
  uniforms.focus.value=player.s;
  layers.halo.focus(player.s);layers.image.focus(player.s);layers.pool.focus(player.s);
  if(haze)hazeLayer?.focus(player.s);
  if(wave)uniforms.waveTime.value+=dt;
  if(signGroup?.visible)for(const layer of signLayers)layer.focus(player.s);
  if(moved&&dt>0)velocity.lerp(relative.copy(camera.position).sub(previous).divideScalar(dt),.25);
  previous.copy(camera.position);moved=true;
  rainUniforms.origin.value.copy(camera.position);rainUniforms.origin.value.y+=3.5;
  rainUniforms.drift.value.addScaledVector(fall,dt);
  relative.copy(fall).sub(velocity).multiplyScalar(.02);
  const length=relative.length();if(length>.8)relative.multiplyScalar(.8/length);
  rainUniforms.streak.value.copy(relative);

  spray.step({dt,driving,racers,player,camera,eyeMotion:velocity});

  layers.carHalo.clear();layers.carImage.clear();layers.carPool.clear();
  for(const racer of racers){
   const sin=Math.sin(racer.heading),cos=Math.cos(racer.heading),y=racer.y||0;
   forward.set(sin,0,cos);
   const [sx,sy,sz]=carSize(racer.car);
   const place=([side,up,along],sign)=>spot.set(racer.x+sin*along+cos*side*sign,y+up,racer.z+cos*along-sin*side*sign);
   toEye.set(camera.position.x-racer.x,camera.position.y-y,camera.position.z-racer.z).normalize();
   const facing=forward.dot(toEye);
   const behind=T.MathUtils.smoothstep(-facing,-.1,.4),front=T.MathUtils.smoothstep(facing,-.1,.4);
   const braking=racer.braking?2.1:1;
   for(const sign of [-1,1]){
    const tail=racer.tailAt??TAIL,lit=sign>0||tail[3]!==0;
    place(tail,sign);
    if(behind>0&&lit)layers.carHalo.add({x:spot.x,y:spot.y,z:spot.z,w:1.5*braking**.5,h:.62*braking**.5,color:tailColor,power:.36*behind*braking**.6});
    if(lit)addImage(layers.carImage,{x:spot.x,z:spot.z,height:spot.y,width:.75,length:2.4,color:tailColor,power:.4*braking,style:racer===player?2:0});
    place([HEAD[0]*sx,HEAD[1]*sy,HEAD[2]*sz],sign);
    if(front>0)layers.carHalo.add({x:spot.x,y:spot.y,z:spot.z,w:2.6,h:2.1,color:headColor,power:.9*front});
    if(front>0)addImage(layers.carImage,{x:spot.x,z:spot.z,height:spot.y,width:.9,length:4,color:headColor,power:.45*front});
   }
   // Rivals light the road ahead with a painted beam; the player's car carries the real one.
   if(racer!==player)layers.carPool.add({x:racer.x+sin*9.5,y:.085,z:racer.z+cos*9.5,w:6.5,h:17,color:headColor,power:.22,turn:racer.heading});
  }
  for(const name of ['carHalo','carImage','carPool'])layers[name].commit(true);
  const sin=Math.sin(player.heading),cos=Math.cos(player.heading),y=player.y||0;
  const [,sy,sz]=carSize(player.car);
  headlight.position.set(player.x+sin*1.7*sz,y+.75*sy,player.z+cos*1.7*sz);
  headlight.target.position.set(player.x+sin*26,y-.6,player.z+cos*26);
  headlight.intensity=230;
 }
 apply(night);
 lightTrial.watch('wave',value=>{wave=value;applyLightLooks();});
 lightTrial.watch('haze',value=>{haze=value;applyLightLooks();});
 if(shopSigns)lightTrial.watch('sign',wanted=>{signWanted=wanted;applySigns();});
 let revision=0;
 async function set(night){
  const then=++revision;
  const loaded=!view.atNight||await view.atNight(night);
  if(!loaded||then!==revision)return false;
  if(on!==night)apply(night);
  return true;
 }
 return {set,frame,lamps,spray:spray.stats,get on(){return on;}};
}

// A few lit rooms on each tower floor, drawn once; each tower style lights a different pattern of rooms.
function litWindows(style=0){
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=512;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#05070a';ctx.fillRect(0,0,256,512);
 for(let y=0;y<32;y++)for(let x=0;x<12;x++){
  const n=(x*29+y*47+x*y*7+style*13)%23;
  if(n>3)continue;
  ctx.fillStyle=n<2?'#ffd48a':n<3?'#ff9f4a':(x+y)%3?'#6fb4ff':'#ff6fb5';
  ctx.globalAlpha=n%2?.9:.55;
  ctx.fillRect(x*21+2,y*16+2,18,12);
 }
 const texture=new T.CanvasTexture(canvas);
 texture.colorSpace=T.SRGBColorSpace;texture.wrapS=texture.wrapT=T.RepeatWrapping;
 return texture;
}
