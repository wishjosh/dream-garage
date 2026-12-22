import * as T from './vendor/three.module.js';

// What ties the game to its opening picture is not one colour but how dark and how vivid it is:
// grounds close to black, and strong colour only where it matters. The colours themselves follow
// the car in the garage and the place on the course.

// Everything lit by a scene gets deeper shade and purer colour as the last step of its own drawing,
// so the picture is never drawn a second time.
T.ShaderChunk.tonemapping_fragment=`#if defined( TONE_MAPPING )
 gl_FragColor.rgb=toneMapping(gl_FragColor.rgb);
 {
  vec3 deep=pow(clamp(gl_FragColor.rgb,0.,1.),vec3(1.22))*1.02;
  gl_FragColor.rgb=clamp(mix(vec3(dot(deep,vec3(.2126,.7152,.0722))),deep,1.3),0.,1.);
 }
#endif`;

// Photographed skies, land and trees are not lit, so they are deepened here.
// `up` is the height of the line of sight: the sky darkens upward and keeps a little warmth at the horizon.
export const deepSky=`
 vec3 deepSky(vec3 c,float up){
  c=pow(clamp(c,0.,1.),vec3(1.5));
  float bright=dot(c,vec3(.2126,.7152,.0722));
  // Bright sky keeps its own colour; pushed further it would turn acid yellow at sunset.
  c=clamp(mix(vec3(bright),c,mix(1.34,1.,smoothstep(.12,.5,bright))),0.,1.);
  c*=mix(vec3(1.),vec3(.26,.36,.62),smoothstep(.0,.36,up));
  float low=exp(-max(up,0.)*7.)*step(0.,up),warm=clamp((c.r-c.b)*2.2,0.,1.);
  return c*(1.+low*mix(vec3(.12,.06,.0),vec3(.32,-.24,-.1),warm));
 }`;

// The garage light for a car of this colour. Greys and black have next to no colour of their own,
// so they get a soft white light instead of an exaggerated tint.
export function garageGlow(paint){
 const c=new T.Color(paint),rgb=c.getRGB({},T.SRGBColorSpace),hsl=c.getHSL({},T.SRGBColorSpace);
 const chroma=Math.max(rgb.r,rgb.g,rgb.b)-Math.min(rgb.r,rgb.g,rgb.b),vivid=chroma<.1?0:Math.min(1,chroma/.45);
 const tone=(s,l)=>'#'+new T.Color().setHSL(hsl.h,.05+.95*vivid*s,l,T.SRGBColorSpace).getHexString();
 // Yellow and lime look far brighter than red or blue at the same strength, so they are held back until
 // white text stays readable on them.
 let strength=.35;
 const brightness=hex=>{const {r,g,b}=new T.Color(hex);return .2126*r+.7152*g+.0722*b;};
 while(brightness(tone(.74,strength))>.14)strength-=.01;
 return {light:tone(.74,strength),mid:tone(.35,.065),ring:tone(1,vivid?.56:.8)};
}
