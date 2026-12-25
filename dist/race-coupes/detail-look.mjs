// Close-up detail for the lamps, tyres, wheels, brakes and black trim of the cars listed here. The patterns are
// formulas in car space. Each fades out before it gets finer than a pixel, and the ones that turn with a wheel
// also fade before they turn too far between two frames. Other cars keep their own programs unchanged.
import * as T from '../vendor/three.module.js';

// What differs from car to car, in metres of the finished model. A row only names what departs from these.
const COMMON={
  flanks:.5,          // how dark the band under the shoulder line gets. The sides are modelled with their real curve, so
                      // the paint adds none of its own. 0 is for a car with flat sides
  sash:0,             // how far the upper edge of the sash livery climbs at the tail to stay on the edge of the boot
  // Headlamps
  headFlute:[1,0],    // the direction across the prisms of the reflector: [1,-lean] for upright ones, [0,1] for level ones,
                      // [0,0] for none
  tip:[-2,-1],        // the inside is dark up to the first distance from the middle of the car and lit from the second
  ribs:22,            // prisms along the longest light guide
  fade:.70,           // where that guide starts to dim towards its ends, as a share of half its length
  gloss:1,            // how much the dark inside of every lamp mirrors. A wide open lamp needs less to stay black
  // Tail lamps
  tailFlute:[1,0],    // as headFlute. Longer than 1 makes the prisms finer, which a broad red face needs
  bar:.0085,          // half the height of the red light guide
  spill:.017,         // how far its light reaches into the lamp
  lit:0,              // how much of the light stored in the model (the first number of _DETAIL) counts there as well
  prisms:1,           // how strongly the prisms behind the red glass show
  bowl:false,         // both ends are half circles around the ends of the guide
  // Black parts
  vent:[-1.6,.62],    // openings behind the first and below the second mark carry a mesh
  grille:[1.6,.52],   // blades ahead of the first and below the second mark stay in the shade of the nose
  weave:.52,          // carbon shows its weave below this height and is gloss black above
  sills:[1.9,.80],    // carbon between the first mark ahead and behind and beyond the second from the middle faces sideways
  // Wheels
  disc:.082,          // width of the ring that the brake pads touch
  caliper:null,       // paint of the calipers in linear light, where the colour of the part is not right yet
  glow:.30,           // what is left of the accent colour's own light on the calipers
};
export const DETAILS=Object.freeze(Object.fromEntries(Object.entries({
  'coupe-c':{sash:.028,headFlute:[1,-.86],tip:[.30,.42],bowl:true,caliper:[.80,.165,.006]},
  'coupe-d':{flanks:.35,headFlute:[1,-.45],ribs:60,fade:.93,gloss:.35,prisms:.6,bar:.0095,spill:.022,disc:.112},
  'hatch-r':{headFlute:[1,-.72],ribs:16,fade:.80,gloss:.5,tailFlute:[2.2,0],prisms:.5,bar:.030,spill:.010,lit:.9,disc:.105},
  'hatch-b':{headFlute:[0,0],ribs:100,fade:.95,gloss:.35,prisms:.4,bar:.0095,spill:.022,disc:.105,glow:.6},
  'hatch-w':{headFlute:[1,-.30],ribs:88,fade:.95,gloss:.25,prisms:.4,bar:.021,spill:.018,disc:.101},
  'coupe-r':{headFlute:[1,-0.45],disc:0.104,lit:1.0,ribs:16,fade:0.95,tailFlute:[2.2,0],gloss:0.5,prisms:0.5},
  'coupe-g':{headFlute:[0,1],tailFlute:[0,1],lit:1.0,ribs:30,fade:0.95,vent:[-1.55,0.83],prisms:0.6},
  'coupe-s':{headFlute:[1,0],disc:0.088,lit:1.0,ribs:24,fade:0.95,tailFlute:[2.2,0],gloss:0.5,prisms:0.5},
  'coupe-p':{headFlute:[1,-0.35],lit:1.0,ribs:30,fade:0.95,tailFlute:[2.2,0],gloss:0.5,prisms:0.5},
}).map(([car,row])=>[car,Object.freeze({...COMMON,...row})])));
// The same row as numbers for the shaders. guide is the centre line of the tail lamp.
export function detailUniforms(row,guide){
  const four=(...v)=>({value:new T.Vector4(...v)});
  return {
    lampShape:four(...row.headFlute,...row.tip),
    lampBowl:{value:row.bowl?guide[0]+guide[1]:9},
    lampCalm:{value:new T.Vector2(row.gloss,row.prisms)},
    tailShape:four(...row.tailFlute,row.bar,row.spill),
    trimPlace:four(...row.vent,...row.grille),
    partShape:four(row.weave,row.disc,row.glow,row.lit),
    sillPlace:{value:new T.Vector2(...row.sills)},
    caliperPaint:{value:new T.Vector3(...row.caliper??[-1,0,0])},
  };
}

const CARBON=.011;      // width of one tow of the carbon weave (m)
const MESH=.017;        // width of one cell of the mesh in the vents (m)
const noise=`
  float speck(vec2 p){return fract(sin(dot(floor(p),vec2(12.9898,78.233)))*43758.5453);}
  // 1 while a pattern with this many cycles per unit is still coarser than the pixels, 0 once it is finer.
  float coarse(float cycles){return 1.-smoothstep(.16,.46,cycles);}`;

// ---- Finish: everything on the car that is not paint or glass ----
const finishPars=`
  #ifndef WORN
    uniform mat3 normalMatrix;
  #endif
  uniform float spinStep,lampBowl;
  uniform vec2 sillPlace,lampCalm;
  uniform vec4 lampShape,trimPlace,partShape;
  uniform vec3 caliperPaint;
  ${noise}
  // Rubber: raised rings on the wall, a ribbed band without letters, grooves and blocks on the tread.
  // Returns the slope away from the hub, the slope around it, the slope across the tread and the depth of a groove.
  vec4 rubber(vec3 p,vec3 d,out float dust){
    float r=length(p.yz),turn=atan(p.z,p.y)/6.2831853+.5,wide=fwidth(d.x)+.0001;
    float wall=1.-smoothstep(.45,.55,d.z),ringOut=0.,groove=0.,around=0.,across=0.;
    // Steps at fixed places on the wall, each a soft ridge.
    float a=(d.x-.30)/.018,b=(d.x-.66)/.016,c=(d.x-.80)/.013;
    ringOut=(-a*exp(-a*a)-b*exp(-b*b)*.9-c*exp(-c*c)*.8)*coarse(wide*18.)*1.9;
    float fine=smoothstep(.34,.38,d.x)*(1.-smoothstep(.58,.62,d.x));
    float blades=turn*150.;
    float still=coarse(spinStep*150.)*coarse(length(vec2(dFdx(p.y),dFdx(p.z)))*150./(6.28*r)+length(vec2(dFdy(p.y),dFdy(p.z)))*150./(6.28*r));
    // Slanted ribs come in five groups around the wall.
    float group=smoothstep(.10,.16,abs(fract(turn*5.)-.5))*fine;
    around=cos((blades+d.x*7.)*6.2831853)*.55*still*group;
    float tread=1.-wall,x=d.y;
    // Three grooves run around the tyre. Short slanted cuts divide the ribs between them.
    float w=fwidth(x)+.0001,at=min(min(abs(x-.24),abs(x-.50)),abs(x-.76));
    float cut=1.-smoothstep(.020,.020+max(.010,w*1.2),at);
    across=(x-(abs(x-.24)<.12?.24:abs(x-.50)<.13?.50:.76))/.03*exp(-pow(at/.030,2.))*coarse(w*14.);
    float sipe=fract(turn*64.+(x-.5)*1.1*sign(x-.5))-.5,sw=.06+fwidth(turn*64.)*.6;
    float slot=(1.-smoothstep(.07,.07+sw,abs(sipe)))*coarse(spinStep*64.)*coarse(length(vec2(fwidth(p.y),fwidth(p.z)))*64./(6.28*r))*step(.045,at);
    groove=tread*max(cut,slot*.75);
    // The shoulder shows where the blocks end.
    groove=max(groove,wall*smoothstep(.86,.90,d.x)*slot*.55);
    dust=mix(smoothstep(.55,1.,d.x)*.55,1.-groove,tread);
    return vec4(wall*ringOut,wall*around,tread*across,groove);
  }
  // A turned steel disc with three staggered rows of drilled holes and thin slots between them.
  vec3 brakeDisc(vec3 p,float s,out float hole){
    float r=length(p.yz),turn=atan(p.z,p.y)/6.2831853+.5,px=length(vec2(fwidth(p.y),fwidth(p.z)));
    hole=0.;vec2 lean=vec2(0.);
    float still=coarse(spinStep*36.);
    for(int i=0;i<3;i++){
      float at=float(i);
      vec2 q=vec2((fract(turn*36.+at*.3333)-.5)*6.2831853*r/36.,(s-.20-.29*at)*partShape.y);
      float d=length(q),inside=1.-smoothstep(.0036-px,.0036+px,d);
      hole=max(hole,inside);
      lean+=q/.0036*(smoothstep(.0030,.0040,d)-smoothstep(.0044,.0062,d))*coarse(px*110.);
    }
    hole*=still*coarse(px*75.);lean*=still;
    // Fine turning marks catch the light in rings.
    float marks=(speck(vec2(r*1500.,1.))-.5)*coarse(px*700.);
    return vec3(lean.y*.5+marks*.10,lean.x*.5,marks);
  }
  // Twill: every tow runs over two and under two, one step along in each row.
  vec3 twill(vec2 q){
    vec2 cell=q/${CARBON},id=floor(cell),in_=fract(cell)-.5;
    float over=step(1.5,mod(id.x+id.y,4.)),fade=coarse(max(fwidth(cell.x),fwidth(cell.y))*2.6);
    // Across the running tow the surface is rounded, and the two directions mirror the light differently.
    return vec3(mix(vec2(in_.x,0.),vec2(0.,in_.y),over)*fade,(over-.5)*fade);
  }
  // Hexagonal mesh. 1 on the wire, 0 in the hole.
  float honey(vec2 q){
    q/=${MESH};
    vec2 s=vec2(1.,1.7320508),a=mod(q,s)-s*.5,b=mod(q+s*.5,s)-s*.5,h=dot(a,a)<dot(b,b)?a:b;
    h=abs(h);
    float edge=.5-max(dot(h,vec2(.5,.8660254)),h.x),w=max(fwidth(q.x),fwidth(q.y));
    return mix(.36,1.-smoothstep(.085-w*.5,.085+w*.5,edge),coarse(w*.9));
  }`;
// Decides what the pixel is made of before the light reaches it.
const finishColor=`
  float isTyre=step(.86,surface.g)*step(surface.b,.01);
  float isDisc=step(.30,surface.a)*step(surface.a,.36),isLamp=step(.15,surface.a)*step(surface.a,.19);
  float isWeave=step(.20,surface.a)*step(surface.a,.30),isTrim=step(.78,surface.g)*step(surface.g,.82)*step(surface.b,.01);
  #ifdef BARE_CARBON
    isWeave=max(isWeave,step(.12,surface.b)*step(surface.b,.18));
  #endif
  float isRim=step(.5,surface.a),isCaliper=max(step(.40,surface.a)*step(surface.a,.50),step(.10,surface.a)*step(surface.a,.15))*step(.2,panel.y);
  float detailRough=surface.g,detailMetal=surface.b,detailDust=0.,detailHole=0.,detailWire=0.;
  vec3 detailLean=vec3(0.);
  float plain=step(vColor.r+vColor.g+vColor.b,.06);
  if(isTyre>.5){
    vec4 slope=vec4(0.);
    if(plain<.5)slope=rubber(panel,vColor.rgb,detailDust);
    float r=max(length(panel.yz),.001);
    detailLean=vec3(slope.z*.55,(vec2(slope.x,slope.x)*panel.yz+vec2(-panel.z,panel.y)*slope.y)/r*.42);
    detailHole=slope.w;
    vec3 grit=vec3(speck(panel.yz*900.+panel.x*700.));
    // Dark grey rubber. What rolls on the road is paler with dry dust.
    diffuseColor.rgb=mix(vec3(.0125,.0125,.0130),vec3(.029,.0275,.0255),detailDust*.60)*(.90+.20*grit*coarse(length(fwidth(panel))*500.));
    diffuseColor.rgb*=surface.r*(1.-.86*detailHole);
    detailRough=mix(.62,.92,detailDust);
  }else if(isDisc>.5){
    float s=vColor.r,hat=vColor.g,edge=vColor.b;
    vec3 lean=brakeDisc(panel,s,detailHole);
    float r=max(length(panel.yz),.001);
    detailHole*=(1.-hat)*(1.-edge);
    detailLean=vec3(0.,(panel.yz*lean.x+vec2(-panel.z,panel.y)*lean.y)/r)*(1.-hat)*(1.-edge);
    // The pads polish the middle of the ring. Its rims stay darker with heat and dust.
    float swept=smoothstep(.0,.10,s)*(1.-smoothstep(.93,1.,s));
    diffuseColor.rgb=mix(mix(vec3(.050,.050,.051),vec3(.200,.203,.208),swept)*(1.+.22*lean.z),vec3(.028,.028,.030),max(hat,edge*.75));
    diffuseColor.rgb*=surface.r*(1.-.95*detailHole);
    detailRough=mix(mix(.50,.38,swept),.55,max(hat,edge));detailMetal=mix(.88,.35,max(hat,detailHole));
  }else if(isLamp>.5){
    float mirror=step(.35,vColor.g)*step(vColor.g,.75),ring=step(.75,vColor.g);
    // Broad flutes lie along the lamp like the prisms of a reflector. Only the reflector has them, and in a
    // headlamp they stay faint, or the dark inside would look like cloth.
    float along=panel.z>0. ? abs(panel.x)*lampShape.x+panel.y*lampShape.y : panel.x*tailShape.x+sign(panel.x)*panel.y*tailShape.y;
    float cycles=fwidth(along)*90.;
    float flute=sin(along*6.2831853*90.)*coarse(cycles)*(panel.z>0. ? .38*mirror : lampCalm.y);
    // A tail lamp ends in a plain round bowl.
    if(panel.z<0.)flute*=1.-smoothstep(-.050,-.012,abs(panel.x)-lampBowl);
    detailWire=flute;
    // Clear blades between the lights (the third number of _DETAIL) stay a shade paler than the dark around them.
    diffuseColor.rgb=(mirror*mix(vec3(.012,.0125,.0135),vec3(.040,.044,.056),vColor.b)*(1.+.7*flute)+ring*vec3(.055,.057,.062)+(1.-mirror-ring)*vec3(.006,.006,.0065))*surface.r;
    detailRough=mix(.30,.24,ring);detailMetal=mirror*.60+ring*.80;
    detailLean=vec3(panel.z<0. ? tailShape.xy : lampShape.x>.5 ? vec2(1.,0.) : vec2(0.,1.),0.)*flute*(.30*mirror+.04*(1.-mirror-ring));
  }else if(isWeave>.5){
    bool low=panel.y<partShape.x;
    vec3 face=abs(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
    vec3 tow=twill(low&&abs(panel.z)<sillPlace.x&&abs(panel.x)>sillPlace.y ? panel.zy : panel.y>.70||panel.y<.20 ? panel.xz : panel.xy);
    detailWire=tow.z;
    diffuseColor.rgb=vec3(.0125,.0128,.0135)*(1.+.12*tow.z)*surface.r;
    detailLean=low ? vec3(tow.x,0.,tow.y)*.05 : vec3(0.);
    detailRough=.40;detailMetal=0.;
  }else if(isTrim>.5&&abs(panel.z)>1.45){
    // Behind each opening a mesh stands in front of the dark. The blades of the grille are satin plastic.
    float wire=0.,vent=0.;
    if(panel.z<trimPlace.x){
      // Only faces that look backwards carry it, or the cells would stretch into stripes.
      vec3 flat_=cross(dFdx(panel),dFdy(panel));
      wire=honey(panel.xy);vent=step(panel.y,trimPlace.y)*step(.6*length(flat_),abs(flat_.z));
    }
    detailWire=vent*wire;
    float grain=speck(panel.xy*1300.)*coarse(length(fwidth(panel))*700.);
    diffuseColor.rgb=mix(vec3(.0078,.0077,.0076)*(.85+.3*grain),vec3(.001)+vec3(.030)*wire,vent)*surface.r*smoothstep(.30,.80,surface.r+.45*vent);
    detailRough=mix(.62,.52,vent);
  }
  if(isCaliper>.5&&abs(panel.x)>.70&&caliperPaint.x>=0.)diffuseColor.rgb=caliperPaint*surface.r;
  if(isRim>.5){
    float deep=smoothstep(.30,1.,surface.r);
    detailRough=.30;detailMetal=.72;
    diffuseColor.rgb*=mix(.55,1.12,deep);
  }`;
const finishNormal=`#include <normal_fragment_maps>
  if(dot(detailLean,detailLean)>0.){
    normal=normalize(normal-normalMatrix*detailLean*faceDirection);
  }`;
// What the eye finally sees of these parts, after the game's tone curve.
const finishTone=`
  if(isTyre>.5){
    // Rubber keeps a soft grey sheen at a shallow angle instead of falling to black.
    float rim_=1.-abs(dot(normal,normalize(vViewPosition)));
    gl_FragColor.rgb+=vec3(.0024,.0024,.0025)*surface.r*(1.-.8*detailHole)*(.5+1.2*rim_*rim_+.5*detailDust);
  }
  // Rims stay readable in the shadow of the wheel arch, in their own colour.
  if(isRim>.5)gl_FragColor.rgb+=min(diffuseColor.rgb*.075,vec3(.02))*surface.r*surface.r;
  #if NUM_DIR_LIGHTS>0
    if(isDisc>.5&&vColor.g<.5){
      // Turning marks stretch the light into an hourglass across the disc.
      vec3 around=normalize(normalMatrix*vec3(0.,-panel.z,panel.y)),half_=normalize(directionalLights[0].direction+normalize(vViewPosition));
      float bow=pow(max(0.,1.-pow(dot(around,half_),2.)),42.);
      gl_FragColor.rgb+=min(directionalLights[0].color*.05,vec3(.14))*bow*surface.r*(1.-.9*detailHole)*(1.-vColor.b)*(1.+.5*detailLean.x);
    }
  #endif
  // Gloss black shows an edge of light, never a white sheet.
  if(isWeave>.5&&panel.y>=partShape.x){vec3 lit=gl_FragColor.rgb;gl_FragColor.rgb=lit/(1.+5.*lit);}
  // The blades of the front grille stay in the shade of the nose, and far off they close up like the distant model.
  if(isTrim>.5&&panel.z>trimPlace.z&&panel.y<trimPlace.w)gl_FragColor.rgb*=mix(.70,.22,smoothstep(9.,19.,vViewPosition.z));
  if(isDisc>.5)gl_FragColor.rgb=mix(vec3(dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722)))*vec3(.985,1.,1.03),gl_FragColor.rgb,.12);
  if(isLamp>.5){
    vec3 lit=gl_FragColor.rgb;
    float ring=step(.75,vColor.g);
    // The sharp inner corner of the opening is too narrow for a highlight.
    if(panel.z>0.)lit*=smoothstep(lampShape.z,lampShape.w,abs(panel.x));
    // The round bowl at the end of a tail lamp is only lit by its own light, or its few faces would fan out.
    else lit*=1.-smoothstep(-.034,-.014,abs(panel.x)-lampBowl);
    // Reflections inside a lamp stay calmer than its light, so the two bars always read as two.
    lit*=mix(lampCalm.x,1.,max(ring,vColor.b));
    gl_FragColor.rgb=lit/(1.+mix(46.,16.,max(ring,vColor.b))*lit);
    if(panel.z>0.)gl_FragColor.rgb+=vec3(.74,.87,1.)*pow(vColor.r,1.5)*(.40+.24*detailWire);
  }`;

export function detailFinish(shader){
  shader.fragmentShader=shader.fragmentShader
    .replace('void main() {',finishPars+'\nvoid main() {')
    .replace('diffuseColor.rgb*=surface.r;','diffuseColor.rgb*=surface.r;\n'+finishColor)
    .replace('float roughnessFactor=surface.g;','float roughnessFactor=detailRough;')
    .replace('float metalnessFactor=surface.b;','float metalnessFactor=detailMetal;')
    .replace('#include <normal_fragment_maps>',finishNormal);
}
export const DETAIL_TONE=finishTone;
// How far the wheels turned since the last frame, as a share of a full turn.
export const spinUniform=()=>({value:0});

// ---- Headlamps ----
// Materials that survive clone(), because a worn car makes its own copy of each lamp.
class LampMaterial extends T.MeshStandardMaterial{
  // What differs between cars is kept in userData, which copy() carries over.
  constructor(parameters,own){super(parameters);this.name='Head';this.userData={...own};}
  customProgramCacheKey(){return this.constructor.key+JSON.stringify(this.userData);}
}
// The bars are thick light guides: brightest along the middle, dim and glassy at the edges.
export class HeadGuide extends LampMaterial{
  static key='head-guide-1';
  constructor({ribs=COMMON.ribs,fade=COMMON.fade}={}){super({color:0x2b3036,roughness:.16,metalness:0},{ribs,fade});}
  onBeforeCompile(shader){
    const {ribs,fade}=this.userData;
    shader.vertexShader='varying vec2 guide;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nguide=uv;');
    shader.fragmentShader='varying vec2 guide;\n'+noise+'\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float side=abs(guide.x-.5)*2.,end=abs(guide.y-.5)*2.;
      float ribs=guide.y*${ribs.toFixed(1)},rib=.5+.5*cos(ribs*6.2831853),near=coarse(fwidth(ribs));
      float core=1.-smoothstep(.16,.86,side),body=1.-smoothstep(.60,1.04,side);
      float reach=1.-smoothstep(${fade.toFixed(2)},1.,end);
      float power=(9.*core*core+1.1*body+.20)*mix(.25,1.,reach)*mix(1.,.92+.16*rib,near*(1.-.7*core));
      // The distant model has no such coordinates. It shows the average of a bar.
      if(guide.x+guide.y<=0.)power=2.2;
      outgoingLight=outgoingLight*.55+mix(vec3(.66,.82,1.),vec3(.96,.985,1.),core)*power;
      #include <opaque_fragment>`);
  }
}
// The clear cover follows the body over the opening. It mirrors the surroundings and carries a dark printed edge.
export class LampCover extends LampMaterial{
  static key='lamp-cover-1';
  constructor({bowl=false}={}){super({color:0x000000,roughness:.05,metalness:0,transparent:true,depthWrite:false},{bowl});}
  onBeforeCompile(shader){
    shader.vertexShader='varying vec2 cover;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncover=uv;');
    // The cover works out its own light below, so the usual lighting would only be thrown away.
    for(const part of ['begin','maps','end'])shader.fragmentShader=shader.fragmentShader.replace(`#include <lights_fragment_${part}>`,'');
    shader.fragmentShader='varying vec2 cover;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eye=normalize(vViewPosition);
      float mirror=.018+.50*pow(1.-clamp(dot(normal,eye),0.,1.),4.);
      vec3 seen=vec3(0.);
      #ifdef USE_ENVMAP
        seen=min(getIBLRadiance(eye,normal,.06),vec3(1.1));
        seen=mix(seen,vec3(dot(seen,vec3(.2126,.7152,.0722))),.35);
      #endif
      float rear=step(.495,cover.y),upper=clamp((cover.y-.5*rear)/.48,0.,1.),rim=cover.x;
      // The rim of a tail lamp with round ends follows its height alone, so the ends stay plain.
      ${this.userData.bowl?'rim=mix(rim,min(upper,1.-upper)*2.,rear);':''}
      float print_=1.-smoothstep(.10,.26,rim);
      // The brow of the opening shades the rest, so only the upper edge shows a faint reflection.
      mirror*=mix(.07,1.,smoothstep(.70,.96,upper))*mix(1.,.45,rear)*smoothstep(.0,.16,rim);
      seen*=mirror;
      #if NUM_DIR_LIGHTS>0
        seen+=directionalLights[0].color*pow(max(0.,dot(reflect(-eye,normal),directionalLights[0].direction)),900.)*.5*smoothstep(.10,.60,cover.x);
      #endif
      float tint=mix(.02*(1.-rear),.94,print_*mix(1.,.55,rear));
      vec3 stain=mix(vec3(.002,.003,.004),vec3(.10,.0004,.0006),rear)*(1.-print_*(1.-rear));
      float whole=mirror+tint*(1.-mirror);
      outgoingLight=(stain*tint*(1.-mirror)+seen)/max(whole,.001);
      diffuseColor.a=whole;
      #include <opaque_fragment>`);
  }
}

// ---- Tail lamp ----
// The same guide behind red glass: a clear seam of light, faint cells along it, and a soft falloff above and below.
export const DETAIL_TAIL=`
  #ifdef CAR_DETAIL
    float along=abs(panel.x)*tailShape.x+panel.y*tailShape.y;
    float cells=.5+.5*cos(along*6.2831853/.021),fineCells=1.-smoothstep(.16,.46,fwidth(along)/.021);
    float away=clamp(tailDistance()/tailShape.z,0.,1.);
    diffuseColor.rgb*=mix(mix(1.08,.62,away*away)*mix(1.,.76+.36*cells,fineCells*.8*away),1.06,brake);
    diffuseColor.gb*=mix(.42,1.,brake);
  #endif`;
