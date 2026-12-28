import * as T from '../vendor/three.module.js';
import {addClearcoat} from './clearcoat.mjs?v=speed-ring-verge-1';

import {drawNumber,drawSticker,MARK_SHADER} from './mark-art.mjs?v=speed-ring-verge-1';
const stickerTextures=new Map();
function stickerTexture(id,ink) {
  const key=id+ink;
  if(stickerTextures.has(key))return stickerTextures.get(key);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  if(id && id!=='none'){
    drawSticker(ctx,id,ink);
  }
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  stickerTextures.set(key,texture);return texture;
}
const patterns=['twins','slash','twoTone','sash','checker','solid','chevron','offset'];
export function doorPlate(team){
  const canvas=document.createElement('canvas');
  canvas.width=384;canvas.height=256;
  const ctx=canvas.getContext('2d');
  // Transparent race numerals, without a rectangular plaque or lettering.
  drawNumber(ctx,team.number,team.darkInk??'#172937');
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}

// The garage is a dark room: its lamps light the car, and little comes back from the walls.
const SHOWROOM={value:new T.Vector3(.30,.32,.36)};

// All painted surfaces use metres in car space. Colour crosses panel joints
// continuously, and the numerals follow the door, bonnet and roof curvature.
export function teamMaterial(team,{doorY,hoodZ,roofZ,roofY,stickerY,doorZ,sideZ=.41,rearZ=-1.8,doorSize=[.83,.40]},texture=doorPlate(team),fill=SHOWROOM,marks=null){
  const material=new T.MeshStandardMaterial({color:'white',vertexColors:true,metalness:.24,roughness:.34});
  // The last number is the power of a street lamp near the car. All are out until the race lights them.
  const lampSpots=material.userData.lampSpots=Array.from({length:4},()=>new T.Vector4(0,0,0,0));
  const uniforms={
    decalSpots:{value:new T.Vector2(sideZ,rearZ)},doorCenter:{value:doorZ},
    skyFill:fill, indoors:{value:fill===SHOWROOM?1:0}, lampSpots:{value:lampSpots},
    baseInk:{value:new T.Color(team.base)}, secondInk:{value:new T.Color(team.accent)},
    keyline:{value:new T.Color(team.trim)}, doorSize:{value:new T.Vector2(...doorSize)},
    stickerHeight:{value:stickerY}, design:{value:patterns.indexOf(team.pattern)}, placements:{value:new T.Vector4(doorY,hoodZ,roofZ,roofY)},
  };
  if(marks){
    uniforms.markMap={value:marks.texture};
    uniforms.markCenters={value:marks.centers};
    uniforms.markFrames={value:marks.frames};
    uniforms.markTiles={value:marks.tiles};
    uniforms.oldMarks={value:marks.legacy};
  }else{
    uniforms.plate={value:texture};
    uniforms.stickerMap={value:stickerTexture(team.sticker??'none',team.darkInk??'#172937')};
  }
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader='attribute vec4 color_1; varying float shade;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nshade=color_1.r;');
    shader.vertexShader='varying vec3 carPoint; varying vec3 carNormal;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ncarPoint=position; carNormal=normal;');
    shader.fragmentShader=`
      varying float shade;
      float decalCoverage=0.,kept=1.;
      uniform vec2 decalSpots; uniform float doorCenter;
      varying vec3 carPoint; varying vec3 carNormal;
      uniform vec3 skyFill; uniform float indoors; uniform vec4 lampSpots[4];
      uniform vec3 baseInk,secondInk,keyline;
      uniform vec2 doorSize; uniform float stickerHeight; uniform int design; uniform vec4 placements;
      float edge(float distance) {
        float aa=max(fwidth(distance),.001);
        return 1.0-smoothstep(-aa,aa,distance);
      }
      vec3 outlineBand(vec3 base,float distance,float halfWidth,float trim){
        return mix(mix(base,keyline,edge(distance-halfWidth-trim)),secondInk,edge(distance-halfWidth));
      }
      ${marks ? MARK_SHADER : `
      uniform sampler2D plate,stickerMap;
      vec3 applyPlate(vec3 color,vec2 coords){
        vec2 halfSize=abs(coords)-.5;
        float inside=edge(max(halfSize.x,halfSize.y));
        vec4 digits=texture2D(plate,clamp(coords+.5,0.,1.));
        decalCoverage=inside*digits.a;
        return mix(color,digits.rgb,inside*digits.a);
      }
      `}
      vec3 paintCar(){
        vec3 p=carPoint;
        vec3 n=normalize(carNormal);
        float shoulder=abs(p.x);
        vec3 c=baseInk;
        if(design==0){
          c=outlineBand(c,abs(shoulder-.221),.081,.019);
          c=outlineBand(c,abs(p.y-.29),.053,.012);
        }else if(design==1){
          float cut=p.z+.68*p.x-.88*p.y+.27;
          c=mix(mix(c,keyline,edge(cut-.065)),secondInk,edge(cut));
        }else if(design==2){
          c=mix(mix(c,keyline,edge(p.y-.51)),secondInk,edge(p.y-.47));
        }else if(design==3){
          // The upper edge can climb onto the tail edge of a car whose lamp sits in the shade below it.
          float rise=0.;
          #ifdef SASH_RISE
            rise=.5*SASH_RISE*smoothstep(1.72,1.95,-p.z);
          #endif
          c=outlineBand(c,abs(p.y-.46+.105*p.z-rise),.14+rise,.025);
        }else if(design==4){
          float wrap=shoulder+max(0.,.78-p.y);
          vec2 tile=vec2(wrap,p.z)*4.3;
          float check=edge(-sin(tile.x*3.14159)*sin(tile.y*3.14159));
          c=mix(c,mix(c,secondInk,check),edge(p.z+.63));
        }else if(design==6){
          c=outlineBand(c,abs(p.z+.95*shoulder-.35),.23,.045);
        }else if(design==7){
          c=outlineBand(c,abs(p.x+.35),.18,.04);
          c=outlineBand(c,abs(p.y-.36),.065,.018);
        }
        ${marks ? 'c=paintMarks(c,p,n);' : `
        // Orthographic side coordinates keep the digits continuous over the door crease.
        if(shoulder>.70){
          c=applyPlate(c,vec2(-sign(p.x)*(p.z-doorCenter),p.y-placements.x)/doorSize);
        }else if(n.y>.36){
          float roof=step(placements.w,p.y);
          vec2 size=mix(vec2(.62,.40),vec2(.68,.41),roof);
          c=applyPlate(c,vec2(-p.x,p.z-mix(placements.y,placements.z,roof))*mix(-1.,1.,roof)/size);
        }
        vec2 decal=p.z < decalSpots.y ? vec2(-p.x/.18,(p.y-stickerHeight)/.146) :
          (shoulder>.70 ? vec2(-sign(p.x)*(p.z-decalSpots.x)/.28,(p.y-placements.x)/.26) : vec2(2.));
        if(max(abs(decal.x),abs(decal.y))<.5){
          vec4 mark=texture2D(stickerMap,decal+.5);
          decalCoverage=max(decalCoverage,mark.a);
          c=mix(c,mark.rgb,mark.a);
        }
        `}
        // Numbers and stickers stay readable where the panel under them is hollow and dark.
        kept=mix(shade,max(shade,.95),decalCoverage);
        c*=kept;
        return c;
      }
    `+shader.fragmentShader;
    addClearcoat(shader,fill.roadside);
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        #ifdef SHAPED_FLANKS
          // A number on a panel that leans in takes the light of an upright door, or its lower half sinks into the dark.
          vec3 upward=(viewMatrix*vec4(0.,1.,0.,0.)).xyz;
          normal=normalize(normal+upward*1.15*decalCoverage*max(0.,-normalize(carNormal).y));
        #endif`).replace('#include <lights_fragment_maps>',`
        // The panels of the model are flatter than pressed steel, so a wall of paint gets a slight crown here.
        // A car whose doors are modelled with their real curve shows that curve instead.
        float swell=.85;
        #ifdef SHAPED_FLANKS
          swell*=1.-smoothstep(.50,.80,abs(normalize(carNormal).x));
        #endif
        vec3 crown=(viewMatrix*vec4(0.,1.,0.,0.)).xyz*(1.-abs(normalize(carNormal).y))*(carPoint.y-.50-.05*carPoint.z)*swell;
        vec3 pressed=normalize(normal+crown);
        // Beside the road the walls of the car mirror it softly. A sharp picture there would draw every rail and
        // kerb as a thin bright line that breaks at each fold.
        float day=step(.0001,roadside),wall=1.-smoothstep(.25,.75,abs(normalize(carNormal).y));
        vec4 seen=mirrored(pressed,geometryViewDir,max(mirrorBlur(normal),.18*day*wall),1.);
        #ifdef USE_ENVMAP
          iblIrradiance+=getIBLIrradiance(geometryNormal);
          // By day that one picture also serves the gloss of the paint. At night and in the garage the gloss is wider.
          if(roadside>0.)radiance+=seen.rgb;
          else radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness);
        #endif`)
      .replace('#include <opaque_fragment>',`
        // Sunlight falls from above. The light of the sky and the road fades towards the car's own shadow.
        vec3 pigment=diffuseColor.rgb;
        float open=mix(.22,1.,smoothstep(.02,.80,carPoint.y));
        // Even a sunlit side sinks towards the road, and an edge that tips upwards catches the light first.
        float settle=mix(.50,1.08,smoothstep(.06,.86,carPoint.y));
        // Coloured light tints the paint, but only so far that everyone still knows whose car it is.
        vec3 sunny=reflectedLight.directDiffuse/max(material.diffuseColor,vec3(.0004));
        vec3 around=(irradiance+iblIrradiance)*RECIPROCAL_PI;
        float strong=max(pigment.r,max(pigment.g,pigment.b)),vivid=1.-min(pigment.r,min(pigment.g,pigment.b))/max(strong,.001);
        sunny=mix(vec3(dot(sunny,vec3(.2126,.7152,.0722))),sunny,mix(.85,.60,vivid))*1.22;
        #if NUM_DIR_LIGHTS>0
          vec3 tipped=normalize(normal+.75*(viewMatrix*vec4(0.,1.,0.,0.)).xyz);
          float edge=smoothstep(.10,.45,normalize(carNormal).y)*(1.-smoothstep(.80,.97,normalize(carNormal).y));
          sunny+=directionalLights[0].color*RECIPROCAL_PI*.75*edge*max(0.,dot(tipped,directionalLights[0].direction)-max(0.,dot(normal,directionalLights[0].direction)));
        #endif
        // The lamps of the garage hang over the car, so its back and shoulders shine a little more than its sides.
        sunny*=mix(settle,mix(1.,settle,.55)*(.86+.26*smoothstep(-.05,.80,normalize(carNormal).y)),indoors);
        around=mix(vec3(dot(around,vec3(.2126,.7152,.0722))),around,mix(.55,.20,vivid));
        // The wet road under a lamp sends some of its light back up, which brings out a strong colour at night.
        vec3 eye=normalize(vViewPosition),gleam=vec3(0.);
        for(int i=0;i<4;i++){
          if(lampSpots[i].w<=0.)continue;
          vec3 to=(viewMatrix*vec4(lampSpots[i].xyz,1.)).xyz+vViewPosition;
          float reach=dot(to,to),power=lampSpots[i].w*100./(60.+reach);
          to/=sqrt(reach);
          vec3 lamp=vec3(1.,.43,.13)*power;
          sunny+=mix(vec3(dot(lamp,vec3(.2126,.7152,.0722))),lamp,mix(.9,.6,vivid))*(max(dot(normal,to)*1.35-.35,0.)+.24*vivid*open);
          gleam+=lamp*pow(max(dot(reflect(-eye,normal),to),0.),260.)*1.6;
        }
        vec3 base=material.diffuseColor*(sunny+around*open*skyFill+.02);
        // What the panel is turned to decides how deep the paint looks: bright under the sky, deep where it faces the
        // trees, and a little lighter again over the road. This line runs along the flanks and over the shoulders.
        float mirror=mirrorShare(normal,eye);
        float outlook=mix(1.,.56+.66*seen.w,day);
        #ifdef USE_ENVMAP
          // At night and in the garage the picture itself tells bright from dark.
          float towards=brightness(radiance)*PI/max(brightness(iblIrradiance),.0001);
          outlook*=mix(mix(.62,1.12,smoothstep(.30,1.25,towards)),1.,.5*max(indoors,day));
        #endif
        // Deep gaps, the inside of the arches and the foot of the doors see neither the sky nor the road.
        float sunk=mix(.55,1.,smoothstep(.45,.95,kept))*mix(mix(mix(.50,.78,day),1.,smoothstep(.10,.46,carPoint.y)),1.,.5*indoors);
        #ifdef SHAPED_FLANKS
          // The band under the shoulder line leans in and sees only the dark road. A number on the door stays readable.
          base*=1.-SHAPED_FLANKS*(1.-.9*decalCoverage)*smoothstep(.04,.42,-normalize(carNormal).y);
        #endif
        // White and grey paint has no flakes. Deep shade there would read as bare metal.
        base*=(1.+.10*day*wall)*mix(mix(1.,outlook*sunk,.45),outlook*sunk,smoothstep(.15,.55,vivid));
        seen.rgb*=mirror*sunk*sunk*mix(2.4,2.,indoors)*mix(.35,1.,smoothstep(0.,.6,seen.w));
        // A blue sky over a strong colour would turn orange to salmon, so only its brightness is mirrored there.
        vec4 lacquer=vec4(mix(seen.rgb,vec3(brightness(seen.rgb)),max(.8*indoors,vivid))+sunGlint(normal,eye,mirror),mirror);
        vec3 coated=coat(lacquer,base,pigment,totalSpecular,.68+.16*vivid)+gleam;
        vec3 decalLight=base+totalSpecular*.20;
        outgoingLight=mix(coated,decalLight,decalCoverage);
        #include <opaque_fragment>`)
      // The filmic curve bleaches strong pigments and turns their shade grey. Keep the brightness it
      // chose, and most of the colour the light and the paint had before it.
      .replace('#include <tonemapping_fragment>',`
        vec3 mixed=gl_FragColor.rgb;
        #include <tonemapping_fragment>
        float peak=max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b));
        mixed*=peak/max(max(mixed.r,max(mixed.g,mixed.b)),.0001);
        mixed=max(mix(vec3(dot(mixed,vec3(.2126,.7152,.0722))),mixed,1.05),0.);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,mixed,.72*(1.-decalCoverage));
        // A strong colour keeps its own hue in the shade. The screen darkens its weaker parts faster than its
        // strong one, which turns orange to brick and magenta to red, so they fall a little less there.
        vec3 own=mix(peak,sqrt(peak),.16)*pow(max(pigment/max(strong,.001),.0001),vec3(mix(.80,1.08,sqrt(peak))));
        gl_FragColor.rgb=mix(gl_FragColor.rgb,own,.80*vivid*smoothstep(.03,.12,strong)*(1.-smoothstep(.20,.60,lacquer.a))*(1.-decalCoverage));`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb *= paintCar();');
  };
  material.customProgramCacheKey=()=>'race-coupe-team-5'+(marks?'|marks':'');
  return material;
}
