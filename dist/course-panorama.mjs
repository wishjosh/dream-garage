import * as T from './vendor/three.module.js';
import {trackFrame} from './race-core.mjs?v=marina-cups-1';
import {deepSky} from './deep-look.mjs?v=deep-color-1';

// Each course looks out on one photographed place. `ahead` is the part of the photograph
// (as a share of the full turn) seen straight down the start straight; `sun` is where the
// photographed sun stands, so the course is lit from the side the picture shows.
// `sunPower` and `skyPower` keep strong sunlight over deep shade.
// `ground` tints the field texture to the ground in the picture.
export const PANORAMAS=Object.freeze({
 'city-geometry-1':{file:'fields',title:'Rural Asphalt Road',author:'Alexander Scholten',page:'https://polyhaven.com/a/rural_asphalt_road',
  ahead:.78,sun:{longitude:.599,height:46},lift:.004,haze:'#6d7f92',sunlight:'#ffdca6',skylight:'#a9c8ff',bounce:'#4e6a2c',sunPower:3.1,skyPower:.72,ground:[.42,1.2,.5]},
 'geometry-rhythm-1':{file:'alps',title:'Alps Field',author:'Andreas Mischok',page:'https://polyhaven.com/a/alps_field',
  ahead:.38,sun:{longitude:.599,height:42},lift:.004,haze:'#5f7d9c',sunlight:'#ffe6bd',skylight:'#9fc4ff',bounce:'#53682f',sunPower:3.1,skyPower:.72,ground:[.4,.76,.52]},
 'speed-ring-circuit-1':{file:'desert',title:'Goegap',author:'Greg Zaal',page:'https://polyhaven.com/a/goegap',
  ahead:.18,sun:{longitude:.607,height:47},lift:.008,haze:'#8d6a50',sunlight:'#ffd49a',skylight:'#a8c0f0',bounce:'#7a4a2c',sunPower:3,skyPower:.75,ground:[1.08,.8,.74]},
 'drift-park-1':{file:'sunset',title:'Qwantani Sunset',author:'Greg Zaal, Jarod Guest',page:'https://polyhaven.com/a/qwantani_sunset',
  ahead:.56,sun:{longitude:.61,height:8},lift:.004,haze:'#8a6a5a',sunlight:'#ffc08a',skylight:'#a9b4ee',bounce:'#7a5232',sunPower:3,skyPower:.85,ground:[.98,.8,.52]},
 // The towers here reach 45 degrees above the horizon, so this photograph keeps a taller detailed band.
 'marina-city-1':{file:'downtown',title:'Portland Landing Pad',author:'Philip Modin',page:'https://polyhaven.com/a/portland_landing_pad',
  ahead:.44,sun:{longitude:.599,height:48},lift:.004,haze:'#c6deea',sunlight:'#ffe0b0',skylight:'#a9c4f0',bounce:'#5a5750',sunPower:3.6,skyPower:1.35,band:[989,2171],
  // The night has its own photograph, turned so the far bank stands at the end of the start straight.
  night:{file:'harbour-night',title:'Shanghai Bund',author:'Greg Zaal',page:'https://polyhaven.com/a/shanghai_bund',ahead:.64,haze:'#141229',horizon:'4k'}}
});

// Rows of the 8192 x 4096 source kept at full detail around the horizon: first row, row after the last.
const BAND=Object.freeze([1351,2171]);
// A low photographed sun still lights the course from above, so cars never turn into silhouettes.
const LOWEST_LIGHT=35;

export function panoramaView(spec,track){
 const start=trackFrame(track,0),heading=Math.atan2(start.tx,start.tz);
 const gridLongitude=spec.ahead+heading/(2*Math.PI);
 const bearing=(gridLongitude-spec.sun.longitude)*2*Math.PI,height=Math.max(spec.sun.height,LOWEST_LIGHT)*Math.PI/180;
 const sunDirection=new T.Vector3(Math.sin(bearing)*Math.cos(height),Math.sin(height),Math.cos(bearing)*Math.cos(height));
 return {gridLongitude,sunDirection};
}

// `tint` darkens the photograph and `night` adds a glow over the horizon and lit windows on its buildings.
export function panoramaMaterial({overview,horizon,gridLongitude,plain={value:0},lift,band=BAND,tint={value:new T.Color(1,1,1)},nightPhoto=false}){
 return new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,depthTest:nightPhoto,fog:false,
  defines:nightPhoto?{NIGHT_PHOTO:1}:{},
  uniforms:{overview,horizon,gridLongitude,plain,lift:{value:lift},
   low:{value:1-band[1]/4096},span:{value:(band[1]-band[0])/4096},tint,night:{value:0}},
  vertexShader:`
   varying vec3 direction;
   void main(){
    direction=position;
    vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    gl_Position=clip.xyww;
   }`,
  fragmentShader:`
   uniform sampler2D overview,horizon;
   #ifdef NIGHT_PHOTO
    uniform sampler2D clouds;
   #endif
   uniform float gridLongitude,lift,low,span,night,plain;
   uniform vec3 tint;
   varying vec3 direction;
   ${deepSky}
   void main(){
    const float pi=3.14159265359;
    vec3 d=normalize(direction);
    float u=gridLongitude-atan(d.x,d.z)/(2.*pi);
    // The photograph is raised a little so its far ground meets the end of the drawn ground.
    float v=.5+asin(clamp(d.y,-1.,1.))/pi-lift;
    vec2 uv=vec2(u,v);
    vec2 dx=dFdx(uv),dy=dFdy(uv);
    // Crossing the longitude seam is one texel step, never a full-turn mip footprint.
    dx.x-=floor(dx.x+.5);
    dy.x-=floor(dy.x+.5);
    vec3 sky=textureGrad(overview,uv,dx,dy).rgb;
    float t=(v-low)/span;
    vec2 scale=vec2(1.,1./span);
    vec3 detail=textureGrad(horizon,vec2(u,t),dx*scale,dy*scale).rgb;
    float weight=smoothstep(0.,.075,t)*(1.-smoothstep(.925,1.,t));
    vec3 colour=mix(sky,detail,weight);
    #ifdef NIGHT_PHOTO
    // Open coast in daylight. The night panorama keeps its photographed skyline.
    if(plain<.5){
     vec3 air=mix(vec3(.76,.875,.97),vec3(.09,.34,.76),smoothstep(-.06,.45,d.y));
     vec2 p=d.xz/max(.09,d.y+.105);
     float cloud=texture2D(clouds,p*.073).r;
     float puff=smoothstep(.52,.645,cloud)*smoothstep(.015,.16,d.y);
     colour=mix(air,vec3(.76,.8,.85)+smoothstep(.57,.78,cloud)*.24,puff);
    }
    #else
    colour=deepSky(colour,d.y);
    #endif
    gl_FragColor=vec4(colour*tint,1.);
    #include <colorspace_fragment>
    #ifndef NIGHT_PHOTO
    if(night>0.){
     float height=asin(clamp(d.y,-1.,1.))*57.2958;
     // City light on low cloud, strongest at the horizon.
     gl_FragColor.rgb+=night*vec3(.2,.135,.1)*exp(-max(height,0.)/8.)*smoothstep(-6.,0.,height);
     // In the photograph buildings are darker than the sky; some of their windows are lit.
     float building=(1.-smoothstep(.2,.42,dot(colour,vec3(.3,.6,.1))))*smoothstep(-1.5,.3,height);
     vec2 grid=vec2(u*1300.,v*650.),room=floor(grid),inside=abs(fract(grid)-.5);
     float chance=fract(sin(dot(room,vec2(12.9898,78.233)))*43758.5453);
     // Whole stretches of a building are dark; in the others a few rooms are lit.
     float busy=fract(sin(dot(floor(grid/vec2(11.,6.)),vec2(41.3,17.7)))*9631.7);
     float lit=step(mix(1.02,.87,busy),chance)*smoothstep(.36,.2,inside.x)*smoothstep(.34,.18,inside.y);
     gl_FragColor.rgb+=night*building*lit*mix(vec3(1.,.8,.52),vec3(.72,.86,1.),step(.975,chance))*(.3+.5*fract(chance*37.));
    }
    #endif
   }`
 });
}

// Tileable cloud density. Generate once to keep the moving sky to one sample per pixel.
function cloudLayer(){
 const n=512,data=new Uint8Array(n*n);
 let state=1509;
 const grid=Float32Array.from({length:n*n},()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296));
 const mix=(a,b,t)=>a+(b-a)*t*t*(3-2*t);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  let v=0,w=.49;
  for(let s=32;s>=1;s/=2){
   const i=x/s|0,j=y/s|0,mask=n/s-1,a=i+n*j,b=((i+1)&mask)+n*j,c=n*((j+1)&mask);
   v+=w*mix(mix(grid[a],grid[b],x/s-i),mix(grid[c+i],grid[c+((i+1)&mask)],x/s-i),y/s-j);
   w*=.53;
  }
  data[y*n+x]=Math.min(255,v*255);
 }
 const map=new T.DataTexture(data,n,n,T.RedFormat);
 map.wrapS=map.wrapT=T.RepeatWrapping;
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
 map.generateMipmaps=true;map.needsUpdate=true;
 return map;
}

const asset=file=>new URL('./assets/panoramas/'+file,import.meta.url).href;
async function photograph(file){
 const map=await new T.TextureLoader().loadAsync(asset(file));
 map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;
 return map;
}

// Keep the current pair until both pictures for the latest choice are ready.
export function panoramaSwap(load,apply,initial=null){
 let current=initial,revision=0,pending;
 return function choose(spec){
  if(pending?.spec===spec)return pending.result;
  const ticket=++revision;
  pending=null;
  if(current===spec)return Promise.resolve(true);
  const result=Promise.resolve().then(()=>load(spec)).then(pair=>{
   if(ticket!==revision){pair.forEach(map=>map.dispose());return false;}
   apply(pair,spec);current=spec;return true;
  },()=>false).finally(()=>{if(ticket===revision)pending=null;});
  pending={spec,result};
  return result;
 };
}

// Adds the photographed surroundings and lights the scene to match them.
export async function addPanorama(scene,track,renderer,{sun,hemisphere,night=false,spec=PANORAMAS[track.id]}={}){
 if(!spec)throw Error('No panorama for '+track.id);
 const width=renderer.capabilities.maxTextureSize>=8192?'8k':'4k';
 async function load(photo){
  const results=await Promise.allSettled([photograph(photo.file+'.webp'),photograph(photo.file+'-horizon-'+(photo.horizon??width)+'.webp')]);
  if(results.some(r=>r.status==='rejected')){
   results.forEach(r=>{if(r.status==='fulfilled')r.value.dispose();});
   throw Error('Unable to load the '+photo.file+' panorama');
  }
  return results.map(r=>r.value);
 }
 const first=(night&&spec.night)||spec;
 const pair=await load(first).catch(error=>{if(!spec.night)throw error;return null;});
 const view=panoramaView(spec,track),tint={value:new T.Color(1,1,1)};
 // Shared by the sky and the ground that runs into it, so changing the photograph changes both.
 const pictures={overview:{value:null},horizon:{value:null},longitude:{value:view.gridLongitude},plain:{value:0}};
 const sky=new T.Mesh(new T.SphereGeometry(1,64,32),panoramaMaterial({overview:pictures.overview,horizon:pictures.horizon,gridLongitude:pictures.longitude,plain:pictures.plain,lift:spec.lift,band:spec.band,tint,nightPhoto:!!spec.night}));
 if(spec.night)sky.material.uniforms.clouds={value:cloudLayer()};
 // With the hardware depth test, only uncovered pixels need the night photograph shader.
 sky.name='Course panorama';sky.renderOrder=spec.night?1000:-1000;sky.frustumCulled=false;
 scene.add(sky);
 scene.background=new T.Color(spec.haze);
 if(sun){sun.color.set(spec.sunlight);sun.intensity=spec.sunPower;}
 if(hemisphere){hemisphere.intensity=spec.skyPower;hemisphere.color.set(spec.skylight);hemisphere.groundColor.set(spec.bounce);}
 const stats={panorama:null,horizonWidth:0};
 const available={value:0};
 function apply(next,photo){
  const old=[pictures.overview.value,pictures.horizon.value];
  pictures.overview.value=next?.[0]??null;pictures.horizon.value=next?.[1]??null;
  pictures.plain.value=photo===spec?0:1;
  pictures.longitude.value=view.gridLongitude+photo.ahead-spec.ahead;
  scene.background.set(photo.haze);sky.visible=!!next;available.value=next?1:0;
  stats.panorama=next?photo.file:null;stats.horizonWidth=next?.[1].image.width??0;
  old.forEach(map=>map?.dispose());
 }
 apply(pair,first);
 const choose=spec.night?panoramaSwap(load,apply,pair?first:null):null;
 return {...view,pictures,available,atNight:choose&&(on=>choose(on?spec.night:spec)),spec,tint,skyMaterial:sky.material,stats};
}

// Makes drawn ground belong to the photograph. Close by it shows `texture` laid out in metres
// (two sizes of the same picture, so no repeat is visible); between `near` and `far` metres it
// turns into the photographed ground on the same line of sight, so no edge shows at the horizon.
export function blendGround(material,view,{texture,tile=5,gain=1,near=60,far=330}){
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{photograph:view.pictures.overview,photographLongitude:view.pictures.longitude,photographPlain:view.pictures.plain,photographLift:{value:view.spec.lift},
   groundMap:{value:texture},groundScale:{value:new T.Vector2(1/tile,gain)},groundRange:{value:new T.Vector2(near,far)},photographTint:view.tint,photographAvailable:view.available??{value:1}});
  shader.vertexShader=shader.vertexShader
   .replace('#include <common>','#include <common>\nvarying vec3 groundPoint;')
   .replace('#include <fog_vertex>',`#include <fog_vertex>
    vec4 groundAt=vec4(transformed,1.);
    #ifdef USE_INSTANCING
     groundAt=instanceMatrix*groundAt;
    #endif
    groundPoint=(modelMatrix*groundAt).xyz;`);
  shader.fragmentShader=shader.fragmentShader
   .replace('#include <common>',`#include <common>
    varying vec3 groundPoint;
    uniform sampler2D photograph,groundMap;
    uniform float photographLongitude,photographLift,photographPlain,photographAvailable;
    uniform vec2 groundScale,groundRange;
    uniform vec3 photographTint;
    ${deepSky}`)
   .replace('#include <map_fragment>',`#include <map_fragment>
    vec2 groundUv=groundPoint.xz*groundScale.x;
    diffuseColor.rgb*=groundScale.y*sqrt(texture2D(groundMap,groundUv).rgb*texture2D(groundMap,groundUv.yx/7.3).rgb);`)
   .replace('#include <fog_fragment>',`
    vec3 sight=groundPoint-cameraPosition;
    float away=length(sight);
    sight/=away;
    vec2 pictured=vec2(photographLongitude-atan(sight.x,sight.z)/6.28318531,.5+asin(clamp(sight.y,-1.,1.))/3.14159265-photographLift-.002);
    vec3 far=textureLod(photograph,pictured,1.).rgb;
    // The sky sphere is not tone mapped, so its colour joins after the ground has its final one.
    gl_FragColor.rgb=mix(gl_FragColor.rgb,sRGBTransferOETF(vec4(mix(deepSky(far,sight.y),far,photographPlain)*photographTint,1.)).rgb,photographAvailable*smoothstep(groundRange.x,groundRange.y,away));`);
 };
 material.customProgramCacheKey=()=>'photographed-ground-5';
 return material;
}

// The field picture shared by the grass circuits.
export async function groundPictures(renderer){
 const field=await photograph('field.webp');
 field.wrapT=T.RepeatWrapping;field.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),4);
 return {field};
}
