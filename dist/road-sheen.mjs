import * as T from './vendor/three.module.js';

// Dry asphalt in sunlight: the road glows softly on the side the sun stands, and the strip most
// cars drive on is polished smoother than the rest. It is worked out while the road is drawn, so
// there is no extra pass. A high sun shines almost white (`whiten`), a low one keeps its colour.
// `metres` and `centre` turn the texture's sideways coordinate into metres from the middle of the
// road; a road without such a coordinate brings its own `lane` attribute instead. `grit` is how much the stones in the asphalt glitter.
export const SHEEN=Object.freeze({edge:.94,lane:.6,from:1.8,to:6,glow:.5,grit:4});
export function roadSheen(material,{sunDirection,sunColor='#ffe6c0',skyColor='#a9c0dc',whiten=.55,metres=7,centre=0,attribute=false,...options}={}){
 const {edge,lane,from,to,glow,grit}={...SHEEN,...options};
 const flat=new T.Vector3(sunDirection.x,0,sunDirection.z).normalize();
 const uniforms={sheenSun:{value:flat},sheenColor:{value:new T.Color(sunColor).lerp(new T.Color('#ffffff'),whiten)},sheenSky:{value:new T.Color(skyColor)},sheenLane:{value:new T.Vector4(metres,centre,from,to)},sheenLook:{value:new T.Vector4(edge,lane,glow,grit)}};
 material.roughness=1;
 // The night switches the sunlight off through this.
 material.userData.sheenLook=uniforms.sheenLook.value;
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms);
  if(attribute){
   shader.vertexShader='attribute float lane;varying float vLane;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vLane=lane;');
   shader.fragmentShader='varying float vLane;\n'+shader.fragmentShader;
  }
  shader.fragmentShader='uniform vec3 sheenSun,sheenColor,sheenSky;uniform vec4 sheenLane,sheenLook;\n'+shader.fragmentShader
   .replace('#include <roughnessmap_fragment>',`
  float grain=dot(texture2D(map,vMapUv).rgb,vec3(.333));
  float polished=1.-smoothstep(sheenLane.z,sheenLane.w,abs(${attribute?'vLane':'vMapUv.x*sheenLane.x-sheenLane.y'}));
  // Long worn patches keep the strip from looking painted on.
  polished*=.82+.18*sin(vMapUv.y*.9+sin(vMapUv.y*.37)*2.);
  float stones=0.;
  #ifdef USE_ROUGHNESSMAP
   // Smoother and rougher patches around the average of the asphalt picture.
   stones=0.805-texture2D(roughnessMap,vRoughnessMapUv).g;
  #endif
  float roughnessFactor=clamp(roughness*(mix(sheenLook.x,sheenLook.y,polished)+(.5-grain)*.25-stones),.12,1.);`)
   .replace('#include <opaque_fragment>',`
  vec3 along=(vec4(-normalize(vViewPosition),0.)*viewMatrix).xyz;
  vec3 bumped=(vec4(normal-nonPerturbedNormal,0.)*viewMatrix).xyz;
  float facing=dot(normalize(vec3(along.x,0.,along.z)),sheenSun);
  float graze=pow(1.-clamp(dot(nonPerturbedNormal,normalize(vViewPosition)),0.,1.),4.);
  // The far road mirrors the bright sky a little everywhere, and much more toward the sun.
  float toward=pow(max(facing*.5+.5,0.),5.);
  #if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHTS>0
   // directLight still holds the sun as the last shadow left it.
   toward*=clamp(directLight.color.g/max(directionalLights[0].color.g,.001),0.,1.);
  #endif
  float sparkle=clamp(1.+2.5*dot(bumped,vec3(-sheenSun.x,0.,-sheenSun.z))+(grain-.35)*1.2+stones*sheenLook.w,.1,3.);
  float lit=graze*(.3+.7*polished)*sparkle;
  outgoingLight+=(sheenSky*.2+sheenColor*toward)*lit*sheenLook.z;
  #include <opaque_fragment>`);
 };
 material.customProgramCacheKey=()=>'road-sheen'+(attribute?' lane':'');
 return material;
}
