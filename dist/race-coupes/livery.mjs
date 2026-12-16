import * as T from '../vendor/three.module.js';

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
export function teamMaterial(team,{doorY,hoodZ,roofZ,roofY,stickerY,doorSize=[.83,.40]},texture=doorPlate(team)){
  const material=new T.MeshStandardMaterial({color:'white',vertexColors:true,metalness:.21,roughness:.38,side:T.DoubleSide});
  const uniforms={
    stockPaint:{value:Boolean(team.stock)}, stickerMap:{value:stickerTexture(team.sticker??'none',team.darkInk??'#172937')},
    baseInk:{value:new T.Color(team.base)}, secondInk:{value:new T.Color(team.accent)},
    keyline:{value:new T.Color(team.trim)}, plate:{value:texture}, doorSize:{value:new T.Vector2(...doorSize)},
    stickerHeight:{value:stickerY}, design:{value:patterns.indexOf(team.pattern)}, placements:{value:new T.Vector4(doorY,hoodZ,roofZ,roofY)},
  };
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader='varying vec3 originalPaint; varying vec3 carPoint; varying vec3 carNormal;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\noriginalPaint=color; carPoint=position; carNormal=normal;');
    shader.fragmentShader=`
      varying vec3 carPoint; varying vec3 carNormal;
      varying vec3 originalPaint; uniform bool stockPaint; uniform sampler2D stickerMap;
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
        return mix(color,digits.rgb,inside*digits.a);
      }
      vec3 paintCar(){
        vec3 p=carPoint;
        vec3 n=normalize(carNormal);
        float shoulder=abs(p.x);
        vec3 c=stockPaint ? originalPaint : baseInk;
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
          float check=step(0.,sin(tile.x*3.14159)*sin(tile.y*3.14159));
          c=mix(c,mix(c,secondInk,check),edge(p.z+.63));
        }else if(design==6){
          c=outlineBand(c,abs(p.z+.95*shoulder-.35),.23,.045);
        }else if(design==7){
          c=outlineBand(c,abs(p.x+.35),.18,.04);
          c=outlineBand(c,abs(p.y-.36),.065,.018);
        }
        if(shoulder>.57 && abs(n.x)>.48){
          c=applyPlate(c,vec2(-sign(p.x)*(p.z+.03),p.y-placements.x)/doorSize);
        }else if(n.y>.36){
          float roof=step(placements.w,p.y);
          float z=mix(placements.y,placements.z,roof);
          vec2 size=mix(vec2(.67,.43),vec2(.81,.49),roof);
          c=applyPlate(c,vec2(-p.x,p.z-z)*mix(-1.,1.,roof)/size);
        }
        vec2 decal=(p.z < -1.6 && n.z < -.4) ? vec2((.51-p.x)/.32,(p.y-stickerHeight)/.20) :
          (abs(n.x)>.45 ? vec2(-sign(p.x)*(p.z+.78)/.38,(p.y-placements.x)/.29) : vec2(2.));
        if(max(abs(decal.x),abs(decal.y))<.5){
          vec4 mark=texture2D(stickerMap,decal+.5);
          c=mix(c,mark.rgb,mark.a);
        }
        return c;
      }
    `+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb *= paintCar();');
  };
  material.customProgramCacheKey=()=>'race-coupe-team-1';
  return material;
}
