import * as T from '../vendor/three.module.js';

// Linear tint, brightness and illumination for the reflected skyline. No extra scene pass.
// The horizon is continuous as the car turns. A night-to-day weather change
// updates uniforms on the existing materials, including the distant model.
const skies={
  garage:  [0xffe3b3, .93, .49],
  tour:    [0xc7e2ff, .85, .92],
  rhythm:  [0xb4d9ff, .95, .94],
  circuit: [0xffe5c3, .92, .90],
  braking: [0xffb249, 1.75, .96],
  park:    [0xffac32, 2.05, .95],
  marina:  [0xb8deff, .86, .70],
  night:   [0x60aaff, 1.5, 1.15],
};

export function paintSky(course,night){
  const uniforms={horizon:{value:new T.Color()},skyLight:{value:0},city:{value:0}};
  function setNight(on){
    const key=course==='marina'&&on?'night':course;
    const [color,gain,light]=skies[key]??skies.garage;
    uniforms.horizon.value.set(color).multiplyScalar(gain);
    uniforms.skyLight.value=light;
    uniforms.city.value=key==='night'?1:0;
  }
  setNight(night);
  return {uniforms,setNight};
}

// Inject a reflection function only. The caller chooses the pigment and masks.
export function addClearcoat(shader,sky){
  Object.assign(shader.uniforms,sky.uniforms);
  shader.fragmentShader=`
    uniform vec3 horizon;
    uniform float skyLight,city;
    vec3 coat(vec3 n,vec3 eye,vec3 body,vec3 gloss,float exposure){
      // Reflection elevation bends the bright band around each panel. Anti-alias the
      // narrow core on steep rounded edges and keep the sky above it dark.
      vec3 r=reflect(-eye,n)*mat3(viewMatrix);
      float d=abs(r.y-.20);
      float width=clamp(fwidth(r.y)*.7,.016,.18);
      float streak=1.-smoothstep(.0,.032+width,d);
      float haze=1.-smoothstep(.01,.24,d);
      float grazing=1.-max(0.,dot(n,eye));
      float rim=grazing*grazing;
      vec3 tint=mix(horizon,vec3(1.1,.22,.23),city*smoothstep(.15,.7,r.x));
      float sun=.65+.35*dot(r.xz,vec2(-.6,.8));
      vec3 reflection=tint*(.105*haze+streak*1.55)*sun*(.058+rim*1.8);
      // Separate the bright horizon from the dark upper sky. A softer, warmer
      // return below it catches the rounded sides and the lip above the grille.
      float skyline=smoothstep(.22,.6,r.y);
      float bounce=1.-smoothstep(0.,.21,abs(r.y+.10));
      return body*exposure*(1.-.27*skyline)+gloss/(1.+gloss*3.)*.32+
        reflection+tint*bounce*(.04+.13*rim)*sun;
    }
  `+shader.fragmentShader;
}
