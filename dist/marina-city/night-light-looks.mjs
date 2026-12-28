export const HAZE_FOG={color:'#392f3b',density:.0060};

export const waveVaryings=`
 varying vec3 reflectedPoint;
 varying float reflectionStyle;
`;

// Each fragment sees the intersection of its reflection ray with the horizontal road.
// Sampling that point keeps the broken light anchored to the asphalt as the car moves.
// Uneven noise instead of waves of one length: puddles tear a reflection apart without a pattern.
export const waveFragment=`
 float wetHash(vec2 cell){vec3 q=fract(vec3(cell.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float wetNoise(vec2 p){
  vec2 cell=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(wetHash(cell),wetHash(cell+vec2(1.,0.)),f.x),mix(wetHash(cell+vec2(0.,1.)),wetHash(cell+vec2(1.,1.)),f.x),f.y);
 }
 float wetReflection(vec2 at,float along){
  vec3 ray=reflectedPoint-cameraPosition;
  vec2 road=cameraPosition.xz+ray.xz*((cameraPosition.y-.05)/max(.05,-ray.y));
  // Turned away from the streets, so the grid of the noise never lines up with the road.
  vec2 p=vec2(dot(road,vec2(.81,-.59)),dot(road,vec2(.59,.81)));
  float span=max(length(dFdx(p)),length(dFdy(p)));
  // Blend unresolved ripples back to a soft reflection in the distance.
  float wide=1.-smoothstep(.35,1.1,span),fine=1.-smoothstep(.10,.42,span);
  float slow=wetNoise(p*.95+3.7),mid=wetNoise(p*2.1+vec2(waveTime*.16,-waveTime*.11)),small=wetNoise(p*5.3-vec2(waveTime*.12,0.));
  float x=at.x+((slow-.5)*.62+(mid-.5)*.66)*wide+(small-.5)*.34*fine;
  float torn=mix(.58,.10+1.06*smoothstep(.26,.74,mid*.62+slow*.38),wide)*mix(1.,.62+.62*smoothstep(.3,.75,small),fine);
  float edge=1.-smoothstep(.72,1.,abs(at.x));
  float playerTail=1.-step(.5,abs(reflectionStyle-2.));
  float core=exp(-x*x*8.)*torn,spread=exp(-x*x*3.)*torn*.32;
  return (core+spread)*along*edge*mix(1.46,2.3,playerTail);
 }
`;

export const hazeFalloff=`
 // Near lamps keep their small existing halo; air catches light down the street.
 strength*=smoothstep(24.,65.,-seen.z)*(1.-smoothstep(125.,190.,-seen.z));
`;

export const hazeFragment=`
 float r2=dot(at,at);
 float a=exp(-r2*2.8)*(1.-smoothstep(.38,1.,r2));
`;
