import * as T from '../vendor/three.module.js';
import {addClearcoat} from './clearcoat.mjs?v=green-2';

import {stickerPaths} from './graphics.mjs?v=garage-coupes-1';
const stickerTextures=new Map();
function stickerTexture(id,ink) {
  const key=id+ink;
  if(stickerTextures.has(key))return stickerTextures.get(key);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  if(id && id!=='none'){
    ctx.scale(4.5,4.5);ctx.translate(2,2);
    const path=new Path2D(stickerPaths[id]);
    ctx.lineJoin='round';ctx.strokeStyle=ink;ctx.lineWidth=2.2;ctx.stroke(path);
    ctx.fillStyle='#edf1f4';ctx.fill(path,'evenodd');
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
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='italic 900 214px Arial';ctx.lineJoin='round';
  ctx.lineWidth=23;ctx.strokeStyle=team.darkInk??'#172937';
  ctx.strokeText(team.number,182,135,332);
  ctx.fillStyle='#edf1f4';ctx.fillText(team.number,182,135,332);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}

// All painted surfaces use metres in car space. Colour crosses panel joints
// continuously, and the numerals follow the door, bonnet and roof curvature.
export function teamMaterial(team,{doorY,hoodZ,roofZ,roofY,stickerY,doorZ,sideZ=.41,rearZ=-1.8,doorSize=[.83,.40]},texture=doorPlate(team),sky,{whitePaint,orangePaint,redPaint,deepPaint,goldPaint,tealPaint,magentaPaint}){
  const material=new T.MeshStandardMaterial({color:'white',vertexColors:true,metalness:.24,roughness:.34});
  if(team.stock && whitePaint)material.defines.WHITE_PAINT=1;
  if(team.stock && tealPaint)material.defines.TEAL_PAINT=1;
  if(team.stock && magentaPaint)material.defines.MAGENTA_PAINT=1;
  if(team.stock && goldPaint)material.defines.GOLD_PAINT=1;
  if(team.stock && deepPaint)material.defines.DEEP_PAINT=1;
  if(team.stock && redPaint)material.defines.RED_PAINT=1;
  if(team.stock && orangePaint)material.defines.ORANGE_PAINT=1;
  const uniforms={
    decalSpots:{value:new T.Vector2(sideZ,rearZ)},doorCenter:{value:doorZ},
    stockPaint:{value:Boolean(team.stock)}, stickerMap:{value:stickerTexture(team.sticker??'none',team.darkInk??'#172937')},
    baseInk:{value:new T.Color(team.base)}, secondInk:{value:new T.Color(team.accent)},
    keyline:{value:new T.Color(team.trim)}, plate:{value:texture}, doorSize:{value:new T.Vector2(...doorSize)},
    stickerHeight:{value:stickerY}, design:{value:patterns.indexOf(team.pattern)}, placements:{value:new T.Vector4(doorY,hoodZ,roofZ,roofY)},
  };
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader='attribute vec4 color_1; varying float shade;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nshade=color_1.r;');
    shader.vertexShader='varying vec3 carPoint; varying vec3 carNormal;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ncarPoint=position; carNormal=normal;');
    shader.fragmentShader=`
      varying float shade;
      float decalCoverage=0.;
      uniform vec2 decalSpots; uniform float doorCenter;
      varying vec3 carPoint; varying vec3 carNormal;
      uniform bool stockPaint; uniform sampler2D stickerMap;
      uniform vec3 baseInk,secondInk,keyline;
      uniform vec2 doorSize; uniform float stickerHeight; uniform sampler2D plate; uniform int design; uniform vec4 placements;
      float edge(float distance) {
        float aa=max(fwidth(distance),.001);
        return 1.0-smoothstep(-aa,aa,distance);
      }
      vec3 outlineBand(vec3 base,float distance,float halfWidth,float trim){
        return mix(mix(base,keyline,edge(distance-halfWidth-trim)),secondInk,edge(distance-halfWidth));
      }
      vec3 applyPlate(vec3 color,vec2 coords){
        vec2 halfSize=abs(coords)-.5;
        float inside=edge(max(halfSize.x,halfSize.y));
        vec4 digits=texture2D(plate,clamp(coords+.5,0.,1.));
        decalCoverage=inside*digits.a;
        return mix(color,digits.rgb,inside*digits.a);
      }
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
          c=outlineBand(c,abs(p.y-.46+.105*p.z),.14,.025);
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
        c*=shade;
        return c;
      }
    `+shader.fragmentShader;
    addClearcoat(shader,sky);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        // Match only the original pigment. Patterns and decals keep their own colours.
        vec3 pigment=diffuseColor.rgb;
        float stock=stockPaint ? 1.-smoothstep(.02,.09,length(pigment-baseInk*shade)) : 0.;
        #ifdef WHITE_PAINT
          // Preserve the cool grey of shaded panels under warm track lights.
          float light=dot(totalDiffuse,vec3(.213,.715,.072));
          vec3 panel=normalize(carNormal);
          // On the hood both sides of each ridge face up. The signed
          // lateral slope separates the bright outer face from its return.
          float outward=panel.x*sign(carPoint.x);
          float hood=smoothstep(.60,.94,carPoint.z)*smoothstep(.58,.80,panel.y);
          float ridge=hood*(1.28*smoothstep(.07,.33,outward)-.45*smoothstep(.05,.23,-outward));
          float lift=clamp(panel.y*2.5,-1.,1.)*mix(.52,.23,smoothstep(.74,.96,panel.y));
          float bevel=smoothstep(.55,.92,-panel.z)*clamp(panel.y*5.,-1.,1.);
          vec3 pearl=mix(vec3(light),totalDiffuse,.23)*vec3(.98,.98,1.04);
          vec3 base=mix(totalDiffuse,(pearl+pigment*.36)*(1.34+lift+.45*bevel+ridge),stock);
        #elif defined(ORANGE_PAINT)
          // A saturated return keeps the orange pigment visible in shade.
          vec3 base=mix(totalDiffuse,totalDiffuse*vec3(1.2,.97,.72)+pigment*vec3(.80,.53,.08),stock);
        #else
          vec3 base=totalDiffuse+stock*pigment*vec3(.28,.25,.06);
        #endif
        vec3 coated=coat(normal,normalize(vViewPosition),base,totalSpecular,skyLight);
        vec3 decalLight=totalDiffuse+totalSpecular*.20;
        #ifdef ORANGE_PAINT
          decalLight+=pigment*.33;
        #endif
        outgoingLight=mix(coated,decalLight,decalCoverage);
        #include <opaque_fragment>`);
    if(material.defines.WHITE_PAINT){
      // The steep outer faces of the two bonnet folds catch a narrow
      // white reflection even when the sky is brighter than the paint.
      shader.fragmentShader=shader.fragmentShader.replace('#include <tonemapping_fragment>',`
        #include <tonemapping_fragment>
        float crest=hood*smoothstep(.22,.55,outward)*stock*(1.-decalCoverage);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.),.48*crest);`);
    }else if(material.defines.TEAL_PAINT){
      // Preserve the deep blue-green pigment under warm light.
      shader.fragmentShader=shader.fragmentShader.replace('#include <tonemapping_fragment>',`
        #include <tonemapping_fragment>
        vec3 teal=gl_FragColor.rgb;
        float sheen=smoothstep(.036,.30,teal.r);
        float level=dot(teal.gb,vec2(.58,.42));
        level+=.82*level*(1.-level);
        teal.gb=mix(vec2(.98,1.06)*level,teal.gb,sheen);
        vec3 panel=normalize(carNormal);
        float slope=panel.x*sign(carPoint.x);
        float shoulder=smoothstep(.23,.41,slope)*(1.-smoothstep(.42,.58,slope));
        teal=mix(teal,vec3(.25,1.,1.),.28*shoulder*smoothstep(.40,.83,panel.y));
        teal.r*=mix(.22,1.,sheen);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,teal,stock*(1.-decalCoverage));`);
    }else if(material.defines.GOLD_PAINT){
      // Keep the gold hue in shade while preserving the bright sky reflection.
      shader.fragmentShader=shader.fragmentShader.replace('#include <tonemapping_fragment>',`
        #include <tonemapping_fragment>
        vec3 gold=gl_FragColor.rgb;
        float glint=smoothstep(.12,.45,gold.b);
        gold.r+=min(.98,.41+.68*gold.r)*(1.-gold.r)*smoothstep(.025,.25,gold.r);
        gold.g=mix(gold.g,gold.r*.53,.84*(1.-glint));
        gold.b*=mix(.38,1.,glint);
        vec3 panel=normalize(carNormal);
        float slope=panel.x*sign(carPoint.x);
        float ridge=smoothstep(.13,.33,slope)*(1.-smoothstep(.40,.65,slope));
        gold=mix(gold,vec3(1.,.92,.72),ridge*smoothstep(.54,.88,panel.y)*.42);
        gold*=1.-.36*smoothstep(.03,.55,-panel.y);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,gold,stock*(1.-decalCoverage));`);
    }else if(material.defines.DEEP_PAINT){
      // Restore the pigment ratios lost when filmic mapping clips dark
      // blue paint. Keep the sky streaks, decals and replacement colours.
      shader.fragmentShader=shader.fragmentShader.replace('#include <tonemapping_fragment>',`
        #include <tonemapping_fragment>
        vec3 deep=gl_FragColor.rgb;
        float glint=smoothstep(.09,.40,max(deep.r,deep.g));
        deep.b=min(1.,deep.b+1.13*deep.b*(1.-deep.b));
        deep.rg=mix(deep.rg*.52+deep.b*baseInk.rg/baseInk.b,deep.rg,glint);
        vec3 panel=normalize(carNormal);
        float slope=panel.x*sign(carPoint.x);
        float edge=smoothstep(.11,.41,slope)*(1.-smoothstep(.48,.83,slope));
        deep=mix(deep,vec3(.76,.86,1.),.24*edge*smoothstep(.36,.82,panel.y));
        deep*=1.-.40*smoothstep(.02,.55,-panel.y);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,deep,stock*(1.-decalCoverage));`);
    }else if(material.defines.MAGENTA_PAINT){
      // Preserve the cool magenta return even under the orange sunset.
      shader.fragmentShader=shader.fragmentShader.replace('#include <tonemapping_fragment>',`
        #include <tonemapping_fragment>
        vec3 pink=gl_FragColor.rgb;
        float glint=smoothstep(.10,.42,pink.g);
        pink.r+=.87*pink.r*(1.-pink.r);
        pink.gb=mix(vec2(.33*pink.g,.25*pink.b+.086*pink.r),pink.gb,glint);
        vec3 panel=normalize(carNormal);
        float slope=panel.x*sign(carPoint.x);
        float ridge=smoothstep(.16,.40,slope)*(1.-smoothstep(.47,.68,slope));
        pink=mix(pink,vec3(1.,.44,.66),.31*ridge*smoothstep(.40,.82,panel.y));
        pink*=1.-.39*smoothstep(.03,.55,-panel.y);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,pink,stock*(1.-decalCoverage));`);
    }else if(material.defines.RED_PAINT){
      // Keep the deep red in shadow and limit pastel reflections to the
      // narrow specular highlights. Decals and custom paints are untouched.
      shader.fragmentShader=shader.fragmentShader.replace('#include <tonemapping_fragment>',`
        #include <tonemapping_fragment>
        vec3 red=gl_FragColor.rgb;
        vec3 panel=normalize(carNormal);
        red.r+=.76*red.r*(1.-red.r);
        float glint=smoothstep(.13,.42,max(red.g,red.b));
        red.gb=mix(red.gb*vec2(.34,.52)+red.r*vec2(.0006,.006),red.gb,glint);
        red*=1.-.44*smoothstep(.02,.52,-panel.y);
        float slope=panel.x*sign(carPoint.x);
        float edge=smoothstep(.21,.45,slope)*(1.-smoothstep(.48,.65,slope));
        red=mix(red,vec3(1.,.44,.49),.15*edge*smoothstep(.4,.84,panel.y));
        gl_FragColor.rgb=mix(gl_FragColor.rgb,red,stock*(1.-decalCoverage));`);
    }else if(material.defines.ORANGE_PAINT){
      // Filmic tone mapping clips the green component of deep orange in
      // the shade. Restore its hue without colouring decals or white glints.
      shader.fragmentShader=shader.fragmentShader.replace('#include <tonemapping_fragment>',`
        #include <tonemapping_fragment>
        vec3 orange=gl_FragColor.rgb;
        orange.g+=.135*max(orange.r-orange.g,0.);
        orange.r+=.44*orange.r*(1.-orange.r);
        // A narrow sky reflection follows the sloping shoulder and bonnet.
        vec3 panel=normalize(carNormal);
        float slope=panel.x*sign(carPoint.x);
        float band=smoothstep(.17,.45,slope)*(1.-smoothstep(.62,.85,slope));
        float shine=band*smoothstep(.42,.83,panel.y);
        orange*=1.-.47*smoothstep(.025,.55,-panel.y);
        orange=mix(orange,vec3(1.,.82,.59),shine*.32);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,orange,stock*(1.-decalCoverage));`);
    }
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb *= paintCar();');
  };
  material.customProgramCacheKey=()=>'race-coupe-team-2';
  return material;
}
