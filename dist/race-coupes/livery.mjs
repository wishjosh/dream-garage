import * as T from '../vendor/three.module.js';
import {addClearcoat} from './clearcoat.mjs?v=english-1';

import {drawNumber,drawSticker,MARK_SHADER} from './mark-art.mjs?v=canyon-impact-1';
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

// The garage is a dark room: its lamps light the car, and the walls send a little back.
const SHOWROOM={value:new T.Vector3(.30,.32,.36)};

// The panels of the models are flatter than pressed steel, so a wall of paint gets a slight crown where it mirrors.
// A car whose doors are modelled with their real curve shows that curve instead.
const PRESSED=`
  float swell=.85;
  #ifdef SHAPED_FLANKS
    swell*=1.-smoothstep(.50,.80,abs(normalize(carNormal).x));
  #endif
  vec3 crown=(viewMatrix*vec4(0.,1.,0.,0.)).xyz*(1.-abs(normalize(carNormal).y))*(carPoint.y-.50-.05*carPoint.z)*swell;
  vec3 pressed=normalize(normal+crown);`;

// The car stands in the light of the place, on the road and in the garage. A panel is as bright as the light it can see, and
// sinks into its own shadow towards the road. Clear lacquer over it mirrors the sky line by day and the city at night.
function roadPaint(shader,room){
  shader.vertexShader='varying vec3 across;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nacross=normalize(normalMatrix[0])*position.x;');
  shader.fragmentShader='varying vec3 across;\n'+shader.fragmentShader.replace('#include <clipping_planes_pars_fragment>',`
        #include <clipping_planes_pars_fragment>
        // How strongly the lacquer mirrors the sky by day and the lights of the city at night.
        const float DAY_COAT=2.4,NIGHT_COAT=3.;
        // The walls of the garage send light back to the foot of the doors, where a street stays dark.
        const float WALLS=${room?'.50':'0.'};
        // A crease is a pixel or two wide, and a small lamp or the sun would cross it as a row of dots. The more
        // the panel turns inside one pixel, the wider and fainter its glint. The light it sends back stays the same.
        float glintOf(float along,float tight,float turn){
          float wide=tight/(1.+tight*turn);
          return pow(max(along,0.),wide)*wide/tight;
        }
        // The curve of the game without its mixing of the channels.
        vec3 screenCurve(vec3 c){
          #if defined(TONE_MAPPING)
            c=RRTAndODTFit(max(c,0.)*toneMappingExposure/.6);
          #endif
          return pow(clamp(c,0.,1.),vec3(1.22))*1.02;
        }`)
      .replace('#include <lights_fragment_maps>',`
        ${PRESSED}
        // A slight curve lets the reflection travel across a flat roof or boot.
        float lean=normalize(carNormal).y,day=step(.0001,roadside),top=smoothstep(.10,.90,lean);
        vec3 lift=(viewMatrix*vec4(0.,1.,0.,0.)).xyz*(1.-abs(lean));
        vec3 panel=normalize(pressed+across*(.13+.10*top)+lift*(.17-.30*carPoint.x*carPoint.x));
        // Small lights and kerbs melt together before they could break up on a moving panel.
        vec4 seen=mirrored(panel,geometryViewDir,max(mirrorBlur(panel),mix(.15,.09,day)),1.);
        #ifdef USE_ENVMAP
          iblIrradiance+=getIBLIrradiance(geometryNormal);
          radiance+=seen.rgb;
        #endif`)
      .replace('#include <opaque_fragment>',`
        vec3 pigment=diffuseColor.rgb,eye=geometryViewDir;
        float strong=max(pigment.r,max(pigment.g,pigment.b)),vivid=1.-min(pigment.r,min(pigment.g,pigment.b))/max(strong,.001);
        float warm=vivid*clamp((pigment.r-pigment.b)/max(strong,.001),0.,1.),white=(1.-vivid)*smoothstep(.50,.80,strong);
        // The outline of the car is only a pixel wide. A full mirror there would break up into white dots.
        float toEye=dot(normal,eye),facing=clamp(toEye,0.,1.),mirror=.05+.65*pow(1.-max(facing,.14),3.6);
        mirror*=smoothstep(-.02,.16,toEye)*(1.-.55*smoothstep(.12,.70,length(fwidth(normal))));

        // What a panel sees of the sky: a roof all of it, a wall half, an edge that leans in only the dark road.
        // Everything sinks towards the car's own shadow, and deep gaps see next to nothing.
        float high=mix(mix(WALLS,1.,smoothstep(.16,1.,carPoint.y)),1.,smoothstep(.55,.95,lean));
        float up=smoothstep(-.6,1.,lean),side=abs(normalize(carNormal).x),open=mix(.38-.18*vivid+.12*(1.-day)*(vivid-warm),1.,up*sqrt(up))*mix(.32,1.,high)*(1.+2.2*side*side)*(1.6-.6*vivid);
        float sunk=mix(.45,1.,smoothstep(.45,.95,kept));
        vec3 sunny=reflectedLight.directDiffuse/max(material.diffuseColor,vec3(.0004));
        vec3 around=(irradiance+iblIrradiance)*RECIPROCAL_PI*skyFill;
        float sky=smoothstep(.16,.92,seen.w);
        // Metal flakes under the lacquer throw the sun forward and carry the same picture as the lacquer: a panel is
        // bright where it mirrors the sky and deep where it mirrors the trees and the road.
        float picture=sky*smoothstep(0.,1.,brightness(seen.rgb)/max(brightness(around),.08));
        // Orange would turn to brown and white to steel in a dark part of the picture, so theirs is never that dark.
        float carried=mix(1.,mix(mix(.40+.20*day,.52-.25*day,vivid)+.20*day*warm+.18*white,1.2+.05*day,picture),mix(.25,1.,top));
        vec3 flakes=around*.8*top+min(seen.rgb,vec3(1.))*.3*(1.-day);
        #if NUM_DIR_LIGHTS>0
          vec3 sun=directionalLights[0].direction;
          // The side of a roof or boot that curves away from the sun falls off, though the panel itself is nearly flat.
          carried*=1.+day*top*(.85*dot(across,sun)-.08);
          flakes+=directionalLights[0].color*RECIPROCAL_PI*.6*pow(max(dot(normal,normalize(sun+eye)),0.),9.)*smoothstep(0.,.3,dot(normal,sun));
        #endif
        vec3 gleam=vec3(0.),turnX=dFdx(normal),turnY=dFdy(normal),back=reflect(-eye,normal);
        float turn=min(2.*(dot(turnX,turnX)+dot(turnY,turnY)),1.);
        #if NUM_DIR_LIGHTS>0
          float toSun=dot(back,sun);
          // A lamp in a room is wide and soft, and its picture is in the room already. Only the sun is a sharp point.
          gleam+=directionalLights[0].color*(glintOf(toSun,900.,turn)*3.+glintOf(toSun,60.,turn)*.05)*(.4+mirror)*(1.-2.*WALLS);
        #endif
        for(int i=0;i<4;i++){
          if(lampSpots[i].w<=0.)continue;
          vec3 to=(viewMatrix*vec4(lampSpots[i].xyz,1.)).xyz+vViewPosition;
          float reach=dot(to,to),power=lampSpots[i].w*100./(60.+reach);
          to/=sqrt(reach);
          vec3 lamp=vec3(1.,.43,.13)*power;
          sunny+=lamp*max(dot(normal,to)*1.35-.35,0.);
          gleam+=lamp*glintOf(dot(back,to),260.,turn)*1.6;
        }
        // White stays white in the shade of a hill, while silver and black may go deeper.
        vec3 light=carried*(sunny*mix(.26-.12*day,1.25,high*high)+around*open+flakes)*sunk;
        // Each kind of paint sends a little more or less of the light back.
        float answer=1.+.78*warm+(vivid-warm)*mix(.60,1.4*strong-.66,day)-(.10+.14*day)*(1.-vivid)+(.22+.04*day)*white;
        light*=answer;
        // Metal flakes lie flat in the paint: a panel that faces the eye flashes, one that turns away goes deep.
        // At night there is little light to lose, so the deep side stays lighter there.
        float inside=step(.01,WALLS),dusk=(1.-day)*(1.-inside);
        light*=mix(1.,mix(.50+.32*dusk,1.22-.17*inside+.14*dusk,pow(facing,.9)),metallic*(1.-decalCoverage));
        // The lamp of the garage would bleach the shop colours, so they would not match their own buttons.
        // White stripes, numbers and dust keep the full lamp, and so do the panels in its shade.
        float calm=mix(1.,shopLevel,smoothstep(0.,.6,vivid)*(1.-decalCoverage)*smoothstep(.08,.9,brightness(light)));
        light*=calm;
        #ifdef SHAPED_FLANKS
          // The band under the shoulder line leans in and sees only the dark road. A number on the door stays readable.
          light*=1.-SHAPED_FLANKS*(1.-1.4*WALLS)*(1.-.9*decalCoverage)*smoothstep(.04,.42,-lean);
        #endif
        // Coloured light tints the paint, but only so far that everyone still knows whose car it is.
        // The curve of the screen flattens bright paint, so the light gets its depth back first.
        float level=max(brightness(light),.0001);
        light=paintLight*1.5*pow(level/1.5,1.2)*mix(vec3(1.),light/level,mix(mix(1.-.5*white,.30,day),.40-.25*warm*day,vivid));
        // A sticker under the tail must still be read.
        light=mix(light,max(light,max(vec3(2.4*WALLS),vec3(.62)*brightness(sunny*.5+around))),decalCoverage);
        vec3 base=material.diffuseColor*(light+.008);
        // Dust on the car takes this light. In the garage the child looks closely, so orange paint must not tint it.
        vec3 dusted=WALLS>0. ? base*.75/(answer*pow(calm,1.2)) : base;
        // Below the sky line the lacquer shows the dark trees, above it the sky.
        float skyline=4.*sky*(1.-sky);
        vec3 reflected=(seen.rgb+around*(sky+1.6*skyline)*day)*mirror*sunk*mix(NIGHT_COAT,DAY_COAT*mix(.2,1.,sky),day)/(1.+1.3*brightness(seen.rgb));
        // Even a panel that faces the road carries a little of the light around it, so its colour calms down in the shade.
        reflected+=around*open*mix(.09,.10,day);
        // Black paint has no flakes to scatter the sky. It stays black under a thin, sharp mirror.
        reflected*=mix(.5-.2*day,1.,smoothstep(.02,.12,strong));
                outgoingLight=base+totalSpecular*.20;
        #include <opaque_fragment>`)
      // Numbers and stickers take the curve of the game. The paint keeps its own hue on that curve, or orange would
      // turn to brick in the shade and to salmon under a blue sky.
      .replace('#include <tonemapping_fragment>',`
        #include <tonemapping_fragment>
        vec3 under=base*(1.-mirror);
        float most=max(under.r,max(under.g,under.b));
        vec3 body=screenCurve(vec3(most)),hue=pow(under/max(most,.0001)+.0001,mix(vec3(1.04),vec3(mix(.95,1.06,warm)),body));
        body*=hue;
        // Flakes send most of the sky back in the colour of the paint. Only the brightest lights stay white.
        float power=brightness(reflected);
        vec3 tint=mix(vec3(1.),pow(hue,vec3(.6+.28*warm)),.88+.07*warm);
        // The lacquer is clear glass: the sky keeps its own light in it, and only the flakes below give it the paint's colour.
        float dyed=mix(mix(.86,.92,warm),mix(.76,.86,warm),smoothstep(.07,.40,mirror));
        reflected=mix(reflected,vec3(power)*mix(vec3(1.),vec3(1.05,1.,.93),warm),mix(.45,.8,warm)*vivid*day);
        reflected=mix(reflected,power*(1.9-brightness(tint))*tint,vivid*mix(1.-.6*(1.-.6*warm)*smoothstep(.2,.7,power),dyed,day));
        reflected=mix(reflected,vec3(power),(.6*day+.5*(1.-day)*white)*(1.-vivid));
        vec3 shine=screenCurve(reflected)+screenCurve(gleam);
        // Wear fades the clear coat here. Dirt still takes the linear light from the panel below it.
        {
          vec3 base=body,coated=body+(1.-body)*clamp(shine,0.,1.);
          vec3 decalLight=gl_FragColor.rgb;
          gl_FragColor.rgb=mix(coated,decalLight,decalCoverage);
        }`);
}

// All painted surfaces use metres in car space. Colour crosses panel joints
// continuously, and the numerals follow the door, bonnet and roof curvature.
export function teamMaterial(team,{doorY,hoodZ,roofZ,roofY,stickerY,doorZ,sideZ=.41,rearZ=-1.8,doorSize=[.83,.40]},texture=doorPlate(team),fill=SHOWROOM,marks=null){
  const room=fill===SHOWROOM,material=new T.MeshStandardMaterial({color:'white',vertexColors:true,metalness:.24,roughness:.34});
  // The last number is the power of a street lamp near the car. All are out until the race lights them.
  const lampSpots=material.userData.lampSpots=Array.from({length:4},()=>new T.Vector4(0,0,0,0));
  const uniforms={
    decalSpots:{value:new T.Vector2(sideZ,rearZ)},doorCenter:{value:doorZ},
    metallic:{value:team.finish==='metallic'?1:0}, shopLevel:{value:room&&team.stock===false?.50:1}, skyFill:fill, paintLight:fill.paint??{value:1}, lampSpots:{value:lampSpots},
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
      uniform vec3 skyFill; uniform float paintLight,metallic,shopLevel; uniform vec4 lampSpots[4];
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
        #endif`);
    roadPaint(shader,room);
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb *= paintCar();');
  };
  material.customProgramCacheKey=()=>'race-coupe-team-7'+(room?'|room':'')+(marks?'|marks':'');
  return material;
}
