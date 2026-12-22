import * as T from './vendor/three.module.js';

// Sketch, on only with ?look=deep: dark grounds with a few strong colours, as in the opening picture.
// The colours themselves follow the place and the car; what stays the same is how dark and how vivid they are.
export const deepLook=typeof location!=='undefined'&&new URLSearchParams(location.search).get('look')==='deep';

// Everything lit by the scene gets deeper shade and purer colour as the last step of its own drawing,
// so the picture is never drawn a second time.
if(deepLook)T.ShaderChunk.tonemapping_fragment=`#if defined( TONE_MAPPING )
 gl_FragColor.rgb=toneMapping(gl_FragColor.rgb);
 {
  vec3 deep=pow(clamp(gl_FragColor.rgb,0.,1.),vec3(1.22))*1.02;
  gl_FragColor.rgb=clamp(mix(vec3(dot(deep,vec3(.2126,.7152,.0722))),deep,1.3),0.,1.);
 }
#endif`;

// The photographed surroundings are not lit, so they are deepened here. `up` is the height of the line of sight.
// How far the garage light reaches, as a share of the gradient.
export const glowReach=deepLook?.38:.48;

export const deepSky=deepLook?`
 vec3 deepSky(vec3 c,float up){
  c=pow(clamp(c,0.,1.),vec3(1.5));
  c=clamp(mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.32),0.,1.);
  c*=mix(vec3(1.),vec3(.26,.36,.62),smoothstep(.0,.36,up));
  return c*(1.+vec3(.34,.14,-.12)*exp(-max(up,0.)*9.)*step(0.,up));
 }`:'vec3 deepSky(vec3 c,float up){return c;}';

const DEEP_LIGHT={'city-geometry-1':{sunlight:'#ffdca6',skylight:'#a9c8ff',bounce:'#4e6a2c',sun:3.1,hemisphere:.72,haze:'#6d7f92',ground:[.42,1.2,.5]}};
export function deepenLight(id,{sun,hemisphere,scene,ground}){
 const light=deepLook&&DEEP_LIGHT[id];
 if(!light)return;
 sun.color.set(light.sunlight);sun.intensity=light.sun;
 hemisphere.color.set(light.skylight);hemisphere.groundColor.set(light.bounce);hemisphere.intensity=light.hemisphere;
 ground.color.setRGB(...light.ground);
 scene.fog.color.set(light.haze);scene.background.set(light.haze);
}

// The garage lamps take the colour of the car on the turntable.
export function garageGlow(root,base){
 if(!deepLook)return;
 const c=new T.Color(base),hsl=c.getHSL({});
 const tone=(s,l)=>'#'+new T.Color().setHSL(hsl.h,hsl.s<.2?.08:s,l).getHexString();
 const look={
  '--garage-light':tone(.95,.17),'--garage-mid':tone(.4,.022),'--garage-deep':'#030406',
  '--garage-ink':'#f6f7f9','--garage-muted':'#b9bec8','--garage-gold':'#ffc53d',
  // One colour to press and one to mark a choice, whatever car is shown.
  '--garage-go':'#c8f52a','--garage-on-go':'#141a02','--garage-pick':'#f6f7f9','--garage-on-pick':'#0b0c10',
  '--garage-glass':'rgba(8,10,14,.62)','--garage-line':'rgba(255,255,255,.17)',
  '--garage-sky':'radial-gradient(ellipse at 42% 62%, var(--garage-light), var(--garage-mid) 38%, var(--garage-deep))'};
 for(const [name,value] of Object.entries(look))root.style.setProperty(name,value);
 return tone(1,.52);
}
