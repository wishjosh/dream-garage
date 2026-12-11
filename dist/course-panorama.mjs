import * as T from './vendor/three.module.js';
import {trackFrame} from './race-core.mjs';

// Each course looks out on one photographed place. `ahead` is the part of the photograph
// (as a share of the full turn) seen straight down the start straight; `sun` is where the
// photographed sun stands, so the course is lit from the side the picture shows.
export const PANORAMAS=Object.freeze({
 'city-geometry-1':{file:'fields',title:'Rural Asphalt Road',author:'Alexander Scholten',page:'https://polyhaven.com/a/rural_asphalt_road',
  ahead:.78,sun:{longitude:.599,height:46},lift:.004,haze:'#c5d3de',sunlight:'#fff0d6',skylight:'#e3eeff',bounce:'#7b8a55'},
 'geometry-rhythm-1':{file:'alps',title:'Alps Field',author:'Andreas Mischok',page:'https://polyhaven.com/a/alps_field',
  ahead:.38,sun:{longitude:.599,height:42},lift:.004,haze:'#b7cadb',sunlight:'#fff3df',skylight:'#dcebff',bounce:'#7d8558'},
 'speed-ring-circuit-1':{file:'desert',title:'Goegap',author:'Greg Zaal',page:'https://polyhaven.com/a/goegap',
  ahead:.18,sun:{longitude:.607,height:47},lift:.008,haze:'#c2ad94',sunlight:'#fff1d8',skylight:'#dfe8f4',bounce:'#8a7458'},
 // The towers here reach 45 degrees above the horizon, so this photograph keeps a taller detailed band.
 'marina-city-1':{file:'downtown',title:'Portland Landing Pad',author:'Philip Modin',page:'https://polyhaven.com/a/portland_landing_pad',
  ahead:.44,sun:{longitude:.599,height:48},lift:.004,haze:'#aab0b8',sunlight:'#fff0dc',skylight:'#dde3ea',bounce:'#77736a',band:[989,2171]}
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

export function panoramaMaterial({overview,horizon,gridLongitude,lift,band=BAND}){
 return new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,depthTest:false,fog:false,
  uniforms:{overview:{value:overview},horizon:{value:horizon},gridLongitude:{value:gridLongitude},lift:{value:lift},
   low:{value:1-band[1]/4096},span:{value:(band[1]-band[0])/4096}},
  vertexShader:`
   varying vec3 direction;
   void main(){
    direction=position;
    vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    gl_Position=clip.xyww;
   }`,
  fragmentShader:`
   uniform sampler2D overview,horizon;
   uniform float gridLongitude,lift,low,span;
   varying vec3 direction;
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
    gl_FragColor=vec4(mix(sky,detail,weight),1.);
    #include <colorspace_fragment>
   }`
 });
}

const asset=file=>new URL('./assets/panoramas/'+file,import.meta.url).href;
async function photograph(file){
 const map=await new T.TextureLoader().loadAsync(asset(file));
 map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;
 return map;
}

// Adds the photographed surroundings and lights the scene to match them.
export async function addPanorama(scene,track,renderer,{sun,hemisphere,spec=PANORAMAS[track.id]}={}){
 if(!spec)throw Error('No panorama for '+track.id);
 const width=renderer.capabilities.maxTextureSize>=8192?'8k':'4k';
 const [overview,horizon]=await Promise.all([photograph(spec.file+'.webp'),photograph(spec.file+'-horizon-'+width+'.webp')]);
 const view=panoramaView(spec,track);
 const sky=new T.Mesh(new T.SphereGeometry(1,64,32),panoramaMaterial({overview,horizon,gridLongitude:view.gridLongitude,lift:spec.lift,band:spec.band}));
 sky.name='Course panorama';sky.renderOrder=-1000;sky.frustumCulled=false;
 scene.add(sky);
 scene.background=new T.Color(spec.haze);
 if(sun)sun.color.set(spec.sunlight);
 if(hemisphere){hemisphere.color.set(spec.skylight);hemisphere.groundColor.set(spec.bounce);}
 return {...view,spec,stats:{panorama:spec.file,horizonWidth:horizon.image.width}};
}
