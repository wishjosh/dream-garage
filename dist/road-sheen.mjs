import * as T from './vendor/three.module.js';

// Dry asphalt in sunlight: the road glows softly on the side the sun stands, and the strip most
// cars drive on is polished smoother than the rest. It is worked out while the road is drawn, so
// there is no extra pass. A high sun shines almost white (`whiten`), a low one keeps its colour. `metres` turns the texture's sideways coordinate into metres from the middle.
export const SHEEN=Object.freeze({edge:.94,lane:.6,from:1.8,to:6,glow:.5});
export function roadSheen(material,{sunDirection,sunColor='#ffe6c0',skyColor='#a9c0dc',whiten=.55,metres=7,centre=0,...options}={}){
 const {edge,lane,from,to,glow}={...SHEEN,...options};
 const flat=new T.Vector3(sunDirection.x,0,sunDirection.z).normalize();
 const uniforms={sheenSun:{value:flat},sheenColor:{value:new T.Color(sunColor).lerp(new T.Color('#ffffff'),whiten)},sheenSky:{value:new T.Color(skyColor)},sheenLane:{value:new T.Vector4(metres,centre,from,to)},sheenLook:{value:new T.Vector3(edge,lane,glow)}};
 material.roughness=1;
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms);
  shader.fragmentShader='uniform vec3 sheenSun,sheenColor,sheenSky,sheenLook;uniform vec4 sheenLane;\n'+shader.fragmentShader
   .replace('#include <roughnessmap_fragment>',`
  float grain=dot(texture2D(map,vMapUv).rgb,vec3(.333));
  float polished=1.-smoothstep(sheenLane.z,sheenLane.w,abs(vMapUv.x*sheenLane.x-sheenLane.y));
  // Long worn patches keep the strip from looking painted on.
  polished*=.82+.18*sin(vMapUv.y*.9+sin(vMapUv.y*.37)*2.);
  float roughnessFactor=clamp(mix(sheenLook.x,sheenLook.y,polished)+(.5-grain)*.25,.3,1.);`)
   .replace('#include <opaque_fragment>',`
  vec3 along=(vec4(-normalize(vViewPosition),0.)*viewMatrix).xyz;
  vec3 bumped=(vec4(normal,0.)*viewMatrix).xyz;
  float facing=dot(normalize(vec3(along.x,0.,along.z)),sheenSun);
  float graze=pow(1.-clamp(-along.y,0.,1.),4.);
  // The far road mirrors the bright sky a little everywhere, and much more toward the sun.
  float toward=pow(max(facing*.5+.5,0.),5.);
  float sparkle=clamp(1.+2.5*dot(bumped,vec3(-sheenSun.x,0.,-sheenSun.z))+(grain-.35)*1.2,.25,2.2);
  float lit=graze*(.3+.7*polished)*sparkle;
  outgoingLight+=(sheenSky*.2+sheenColor*toward)*lit*sheenLook.z;
  #include <opaque_fragment>`);
 };
 material.customProgramCacheKey=()=>'road-sheen';
 return material;
}
