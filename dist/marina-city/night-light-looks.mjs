export const HAZE_FOG={color:'#413638',density:.0062};

export const waveVaryings=`
 varying vec3 reflectedPoint;
 varying float reflectionStyle;
`;

// Each fragment sees the intersection of its reflection ray with the horizontal road.
// Sampling that point keeps the broken bands anchored to the asphalt as the car moves.
export const waveFragment=`
 float wetReflection(vec2 at,float along){
  vec3 ray=reflectedPoint-cameraPosition;
  vec2 road=cameraPosition.xz+ray.xz*((cameraPosition.y-.05)/max(.05,-ray.y));
  vec2 p=vec2(dot(road,vec2(.81,-.59)),dot(road,vec2(.59,.81)));
  float crossWave=sin(p.x*3.6+p.y*.9);
  float widePhase=p.y*8.6+crossWave*1.8+sin(p.y*2.5-p.x*.75)*1.1;
  float finePhase=p.y*15.0+p.x*9.0+crossWave*1.8+waveTime*.42;
  // Blend unresolved ripples back to a soft reflection in the distance.
  float wide=1.-smoothstep(.6,2.6,fwidth(widePhase));
  float fine=1.-smoothstep(.55,2.3,fwidth(finePhase));
  float wiggle=(sin(widePhase)*.18+crossWave*.13)*wide+sin(finePhase)*.075*fine;
  float x=at.x+wiggle;
  float bands=.17+.83*smoothstep(-.4,.84,sin(widePhase+.85));
  float fragments=.52+.48*smoothstep(-.65,.7,sin(finePhase+.9));
  float water=mix(.58,bands,wide)*mix(1.,fragments,fine);
  float edge=1.-smoothstep(.72,1.,abs(at.x));
  float playerTail=1.-step(.5,abs(reflectionStyle-2.));
  float core=exp(-x*x*8.)*water;
  float spread=exp(-x*x*3.3)*water*.30;
  return (core+spread)*along*edge*mix(1.46,2.5,playerTail);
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
