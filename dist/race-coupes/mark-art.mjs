import * as T from '../vendor/three.module.js';
import {stickerPaths} from './graphics.mjs?v=garage-coupes-1';
import {MARK_IDS, markFit} from './mark-spots.mjs?v=english-1';

const kinds = ['number', ...Object.keys(stickerPaths).filter(id => id !== 'none')];
const sheetSize = 1024, cell = 256;
// Tile zero keeps the old 384 ? 256 raster at its original resolution.
const tiles = kinds.map((kind,i) => kind === 'number'
  ? {x:256,y:192,w:384,h:256}
  : {x:((i-1)%4+.5)*cell,y:(Math.floor((i-1)/4)+1.5)*cell,w:128,h:128});

export function drawNumber(ctx, number, ink) {
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='italic 900 214px Arial';ctx.lineJoin='round';
  ctx.lineWidth=23;ctx.strokeStyle=ink;
  ctx.strokeText(number,182,135,332);
  ctx.fillStyle='#edf1f4';ctx.fillText(number,182,135,332);
}

export function drawSticker(ctx, id, ink) {
  ctx.scale(4.5,4.5);ctx.translate(2,2);
  const path=new Path2D(stickerPaths[id]);
  ctx.lineJoin='round';ctx.strokeStyle=ink;ctx.lineWidth=2.2;ctx.stroke(path);
  ctx.fillStyle=id==='tracks'?'#ffd598':'#edf1f4';ctx.fill(path,'evenodd');
  if(id==='fennec'){
    ctx.fillStyle='#f08a38';
    ctx.fill(new Path2D('M2.5 3L9 9L15 9L21.5 3L19 11L21 14L14 12L12 18L10 12L3 14L5 11ZM4 5L5 11L8 9ZM20 5L16 9L19 11Z'),'evenodd');
  }
}

function markTexture(number, ink) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = sheetSize;
  const ctx = canvas.getContext('2d');
  kinds.forEach((kind, i) => {
    const {x,y,w,h} = tiles[i];
    ctx.save();
    ctx.translate(x-w/2,y-h/2);
    if (kind === 'number') {
      if (number) drawNumber(ctx, number, ink);
    } else drawSticker(ctx, kind, ink);
    ctx.restore();
  });
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function markSheet(car, team, marks) {
  const ink = team.darkInk ?? '#172937';
  const texture = markTexture(team.number, ink);
  const legacy = new T.Vector4();
  const centers = [], frames = [], stamps = [];
  for (const spot of MARK_IDS) {
    const fit = markFit(car, spot), mark = marks[spot];
    const i = mark ? kinds.indexOf(mark.kind) : -1;
    const [x=0,y=0,z=0,width=1,height=1,large=1] = fit ?? [];
    const scale = mark?.size === 'large' ? large : 1;
    centers.push(new T.Vector3(x,y,z));
    frames.push(new T.Vector2(width*scale,height*scale));
    const tile = new T.Vector4(-1,0,0,0);
    if (i >= 0) {
      const {x,y,w,h}=tiles[i];
      tile.set(x/sheetSize,1-y/sheetSize,w/sheetSize,h/sheetSize);
      if (mark.legacy) {
        if (mark.kind === 'number') {
          legacy.x += spot === 'door' ? 1 : spot === 'hood' ? 2 : 4;
        } else if (spot === 'rear') legacy.z = i;
        else legacy.y = i;
        tile.x = -1;
      }
    }
    stamps.push(tile);
  }
  return {texture, centers, frames, tiles:stamps, legacy};
}

// Custom spots are bounded to an outward-facing, lit paint patch. Legacy
// projections use their original masks, so each old mark can be kept by itself.
export const MARK_SHADER = `
  uniform sampler2D markMap;
  uniform vec3 markCenters[7];
  uniform vec2 markFrames[7];
  uniform vec4 markTiles[7], oldMarks;
  vec4 tileById(float i){
    if(i<.5)return vec4(.25,.8125,.375,.25);
    float index=i-1.;
    return vec4((mod(index,4.)+.5)*.25,1.-(floor(index*.25)+1.5)*.25,.125,.125);
  }
  vec3 putMark(vec3 color, vec2 coords, vec4 tile){
    if(tile.x<0. || max(abs(coords.x),abs(coords.y))>=.5)return color;
    vec4 mark=texture2D(markMap,tile.xy+coords*tile.zw);
    decalCoverage=max(decalCoverage,mark.a);
    return mix(color,mark.rgb,mark.a);
  }
  vec3 customMark(vec3 color, vec2 position, int slot){
    return putMark(color,position/markFrames[slot],markTiles[slot]);
  }
  vec3 paintMarks(vec3 color, vec3 p, vec3 n){
    if(oldMarks.x>0. || oldMarks.y>0. || oldMarks.z>0.){
      float shoulder=abs(p.x);
      if(shoulder>.70){
        if(mod(oldMarks.x,2.)>=1.)
          color=putMark(color,vec2(-sign(p.x)*(p.z-doorCenter),p.y-placements.x)/doorSize,tileById(0.));
      }else if(n.y>.36){
        float roof=step(placements.w,p.y), bit=mix(2.,4.,roof);
        if(mod(floor(oldMarks.x/bit),2.)>=1.){
          vec2 size=mix(vec2(.62,.40),vec2(.68,.41),roof);
          color=putMark(color,vec2(-p.x,p.z-mix(placements.y,placements.z,roof))*mix(-1.,1.,roof)/size,tileById(0.));
        }
      }
      if(p.z<decalSpots.y && oldMarks.z>0.)
        color=putMark(color,vec2(-p.x/.18,(p.y-stickerHeight)/.146),tileById(oldMarks.z));
      else if(p.z>=decalSpots.y && shoulder>.70 && oldMarks.y>0.)
        color=putMark(color,vec2(-sign(p.x)*(p.z-decalSpots.x)/.28,(p.y-placements.x)/.26),tileById(oldMarks.y));
    }
    if(shade<.46)return color;
    if(abs(p.x)>.68 && n.x*sign(p.x)>.28){
      vec2 side=vec2(-sign(p.x),1.);
      color=customMark(color,(p.zy-markCenters[0].zy)*side,0);
      color=customMark(color,(p.zy-markCenters[1].zy)*side,1);
      return customMark(color,(p.zy-markCenters[2].zy)*side,2);
    }
    if(n.y>.36){
      color=customMark(color,(p.xz-markCenters[3].xz)*vec2(-1.,1.),3);
      color=customMark(color,(p.xz-markCenters[4].xz)*vec2(-1.,1.),4);
    }
    if(n.z<-.28 && p.z<markCenters[5].z+.24)
      return customMark(color,(p.xy-markCenters[5].xy)*vec2(-1.,1.),5);
    if(n.z>.28 && p.z>markCenters[6].z-.24)
      return customMark(color,p.xy-markCenters[6].xy,6);
    return color;
  }
`;

