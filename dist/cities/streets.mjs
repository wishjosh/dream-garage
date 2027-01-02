// Original street furniture, facades and planting. One generated atlas and one
// opaque static batch per city. The rear of a building also faces another street.
import {seeded,seedOf} from '../course-scenery.mjs?v=marina-cups-1';
import {plantSongdo} from './songdo-trees.mjs?v=songdo-garden-1';

import {glazing,songdoGardens} from './songdo-gardens.mjs?v=songdo-garden-1';

const districts={
 // skyline family, storeys, facade palette, roof palette, trees, street wall spacing
 songdo:['ribbon',6,19,[0xc6d0ca,0xb6c6c0,0xa6bdb9,0xd9d4c6],[0x758690,0xd5d6d1],['avenue','broad'],33],
 marina:['garden',5,16,[0x89aca5,0x75a4a7,0xdeccaf,0xb5cec0],[0x526960,0x539181],['palm','broad','palm'],34],
 tour:['dutch',2,4,[0x944637,0xa45136,0x793e34,0x8b6251,0xc68060,0x995742],[0x623b2e,0x634e45,0x54575c],['broad','avenue'],20],
 rhythm:['tyrol',3,5,[0xe8bc92,0xe8d9ad,0xb4cfc1,0xf2d9ca,0xe6a28c],[0x734d41,0x5a5554,0x4c515a],['pine','pine','avenue'],23],
 circuit:['resort',4,15,[0xe6c990,0xd0b586,0xbbbfc0,0xa99676],[0xc59248,0x777169],['palm','palm','cypress'],40],
 vancouver:['pacific',4,14,[0x8da7ac,0x91adbb,0x7995a5,0xc8c5bc],[0x465463,0x786353],['pine','broad','broad'],33],
 park:['ocean',4,11,[0xf0ebd9,0xf1e1c0,0xe9c4a3,0xc2dcd9],[0xc6b59b,0xaeb6b8],['palm','palm','broad'],30],
 valparaiso:['port',2,4,[0xbe4035,0x427d9b,0xe5a733,0x308477,0xed9e72,0xda6867],[0x644e47,0x7d877f,0x445b6e],['avenue','broad'],21],
 braking:['cape',2,5,[0xfff2d6,0xeae5d7,0xb7c9ca,0xceabc0,0xdacbaf],[0x645f5b,0x7c6362],['palm','broad','cypress'],25],
 marrakech:['riad',2,4,[0xc77a54,0xe8a472,0xb66848,0xcd835d,0xd88864],[0x9b5234,0xb26c46],['palm','palm','cypress'],26],
 sydney:['quay',4,13,[0xc9c0ac,0xc0d0d7,0xb7b3a9,0xd3b18d],[0x72818e,0x607485],['broad','broad','palm'],33]
};

function facades(T,rnd,city){
 const [style,min,max,walls]=districts[city],pick=a=>a[Math.floor(rnd()*a.length)];
 const size=1024,S=256,pixels=new Uint8Array(size*size*4).fill(255);
 const profiles=[];
 const warm=style==='resort'||style==='riad';
 // v points upwards, even on the lower half of a tile.
 for(let i=0;i<15;i++){
  const glass=min>=4&&(style==='pacific'?i%2===1:i%4!==0)&&style!=='ocean';
  const levels=Math.round(min+(max-min)*i/14);
  const masonry=style==='pacific'&&!glass||style==='dutch';
  const plaster=masonry?pick([0x994d36,0x805448,0xa45239,0xa66b52]):pick(walls);
  const width=style==='dutch'?8.6:style==='port'?10:glass?19:style==='riad'?16:14;
  const bays=Math.round(width/(glass?2.35:3.1));
  const trim=style==='riad'?0x863b27:glass?0xbbc8cb:0xf3e9d8;
  const pale=style==='dutch'||style==='port'||style==='tyrol'||style==='ocean';
  const pane=warm?0xb69769:pick([0x86b1c4,0x8faabb,0x87a6b2,0x689ba9,0x95b6bc]);
  const line=style==='riad'?0x6e3228:glass?0x395269:0x4a4740;
  const ox=i%4*S,oy=(i>>2)*S;
  function rect(x,y,w,h,c,f=1){
   const x1=Math.max(0,Math.round(x)),y1=Math.max(0,Math.round(y));
   const x2=Math.min(S,Math.round(x+w)),y2=Math.min(S,Math.round(y+h));
   const r=Math.min(255,(c>>>16)*f),g=Math.min(255,((c>>8)&255)*f),b=Math.min(255,(c&255)*f);
   for(let Y=y1;Y<y2;Y++){
    let j=((oy+Y)*size+ox+x1)*4;
    for(let X=x1;X<x2;X++,j+=4){pixels[j]=r;pixels[j+1]=g;pixels[j+2]=b}
   }
  }
  rect(0,0,S,S,plaster);
  if(masonry){
   for(let y=0;y<S;y+=3){
    rect(0,y,S,1,plaster,1.16);
    for(let x=y%2*4;x<S;x+=9)rect(x,y+1,8,2,plaster,.86+rnd()*.28);
   }
  }else if(style==='port')for(let x=0;x<S;x+=4)rect(x,0,1,S,plaster,.8);
  const D=S/levels,W=S/bays;
  const shade=pick([0x314660,0x364b43,0x675f56,0x1a4145]);
  for(let j=0;j<levels;j++){
   const y0=j*D;
   if(j>0&&style!=='riad')rect(0,y0,S,Math.max(1,D*.043),plaster,.71);
   if(glass||style==='ocean'||style==='tyrol')rect(0,y0+1,S,Math.max(1,D*.07),trim);
   for(let k=0;k<bays;k++){
    const door=j===0&&k===Math.floor(bays/2);
    const scale=glass?.94:style==='riad'?.33:style==='ocean'?.82:(door||!j)?.72:.53;
    const w=W*scale,x=(k+.5)*W-w/2;
    const h=D*(door?.83:glass?.74:style==='riad'?.47:.57);
    const y=y0+D*(door?.01:glass?.11:style==='riad'?.29:.222);
    const lit=rnd()<(style==='resort'?.22:.07);
    const f=(.9+.18*rnd())*(.82+.24*j/levels);
    const margin=glass?1:Math.max(1,W*.045);
    rect(x-margin,y-margin,w+2*margin,h+2*margin,pale?trim:line);
    if(style==='riad'){
     // Painted pointed keyhole with a dark recessed inner arch.
     for(let n=0;n<h*.41;n++){
      const reach=w*.64*Math.sqrt(1-n/(h*.41));
      rect(x+w/2-reach,y+h-2+n,2*reach,2,0x6b3628);
     }
    }
    rect(x,y,w,h,lit?0xefbb71:shade,f);
    if(!lit){
     rect(x,y+h*.29,w,h*.71,pane,f*.84);
     rect(x,y+h*.56,w,h*.44,pane,f);
     if(rnd()<.5)rect(x,y+h*.78,w,h*.22,0xe1dfcf,.74);
    }
    if(city==='songdo'){
     glazing(rect,x,y,w,h,j,levels,k,i,lit,(i+k+j)%4===0);
    }
    if(!glass){
     rect(x+w*.475,y,w*.055,h,style==='dutch'?trim:line);
     rect(x,y+h*.67,w,Math.max(1,h*.05),line);
     rect(x-margin*1.6,y-margin*1.6,w+margin*3.2,margin,trim);
     if(style==='tyrol'||style==='cape'){
      for(const side of [-1,1])rect(x+w*.5+side*w*.676-w*.112,y,w*.224,h,shade);
     }
    }
   }
  }
  rect(0,S-4,S,4,plaster,.68);
  rect(0,0,S,2,line);
  profiles.push({i,levels,width,glass,plaster,trim});
 }
 const texture=new T.DataTexture(pixels,size,size);
 texture.colorSpace=T.SRGBColorSpace;texture.generateMipmaps=true;
 texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
 texture.anisotropy=4;texture.needsUpdate=true;
 return {texture,profiles};
}

export function streets(T,scene,track,kit){
 const city=track.city,[style,min,,,roofs,trees,spacing]=districts[city];
 const rnd=seeded(seedOf(city+'-roads')),range=(a,b)=>a+(b-a)*rnd(),pick=a=>a[Math.floor(rnd()*a.length)];
 const {texture,profiles}=facades(T,rnd,city);
 const pos=[],rgb=[],index=[],uv=[],palette=new Map();
 const tint=(c,f=1)=>{
  if(!palette.has(c))palette.set(c,new T.Color(c));
  const {r,g,b}=palette.get(c);return [r*f,g*f,b*f];
 };
 const white=tint(0xffffff),ecru=tint(0xefe4cc),iron=tint(0x354556),stone=tint(0x828387);
 let X,Y,Z,U,V;
 function align(x,y,z,u,v){X=x;Y=y;Z=z;U=u;V=v}
 function put([x,y,z],color,tile,u,v){
  pos.push(X+V*x+U*z,Y+y,Z-U*x+V*z);
  rgb.push(...color);
  if(tile<0)uv.push(.875,.875);
  else uv.push((tile%4+.008+u*.984)*.25,((tile>>2)+.008+v*.984)*.25);
 }
 function quad(a,b,c,d,lo,hi=lo,tile=-1){
  const i=pos.length/3;
  put(a,lo,tile,0,0);put(b,lo,tile,1,0);put(c,hi,tile,1,1);put(d,hi,tile,0,1);
  index.push(i,i+1,i+2,i,i+2,i+3);
 }
 function tri(a,b,c,lo,hi=lo){
  const i=pos.length/3;
  put(a,lo,-1);put(b,lo,-1);put(c,hi,-1);
  index.push(i,i+1,i+2);
 }
 function box(x,y,z,w,h,d,c,tile=-1,cap=c){
  const l=x-w/2,r=x+w/2,f=z+d/2,b=z-d/2,t=y+h;
  const lo=tile<0?c:city==='songdo'?[.89,.96,.93]:[.66,.7,.76];
  quad([l,y,f],[r,y,f],[r,t,f],[l,t,f],lo,c,tile);
  quad([r,y,b],[l,y,b],[l,t,b],[r,t,b],lo,c,tile);
  quad([r,y,f],[r,y,b],[r,t,b],[r,t,f],lo,c,tile);
  quad([l,y,b],[l,y,f],[l,t,f],[l,t,b],lo,c,tile);
  quad([l,t,f],[r,t,f],[r,t,b],[l,t,b],cap);
 }
 function front(x,y,z,w,h,c){
  quad([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],c);
 }
 function building(p,w,d,base){
  const {levels,glass}=p,D=style==='tyrol'?3.65:3.2,H=levels*D;
  const a=w/2,b=d/2,wall=tint(p.plaster),trim=tint(p.trim),roof=tint(pick(roofs));
  const band=style==='resort'?tint(0xe9ad43):style==='garden'?tint(0x42775c):trim;
  const timber=style==='tyrol'?tint(0x754335):tint(0x484950);
  box(0,-base,0,w+.42,base+.22,d+.42,stone);
  box(0,.22,0,w,H-.22,d,white,p.i,roof);
  if(['dutch','tyrol','port'].includes(style)){
   const peak=Math.min(5,a*(style==='dutch'?1.15:style==='port'?.45:.65));
   for(const side of [-1,1]){
    const e=(a+.48)*side,g=b+.56;
    tri([-a,H,side*b],[a,H,side*b],[0,H+peak,side*b],wall);
    quad([0,H+peak,g],[e,H-.12,g],[e,H-.12,-g],[0,H+peak,-g],roof);
    quad([0,H+peak-.26,g],[e,H-.35,g],[e,H-.1,g],[0,H+peak,g],trim);
    front(side*.75,H+.25,b+.08,.83,peak*.39,iron);
   }
   if(style==='dutch'){
    // Canal houses: brick stepped gables and pale stone caps.
    for(let j=0;j<5;j++){
     const span=w*(1-j*.2),y=H+j*peak*.201;
     box(0,y,b+.62,span,peak*.21,.21,wall);
     box(0,y+peak*.21,b+.62,span+.2,.13,.32,ecru);
    }
    front(0,H+.48,b+.78,1.66,2.06,ecru);
    front(0,H+.6,b+.81,1.39,1.8,iron);
    front(0,H+.6,b+.84,.09,1.8,ecru);
    front(0,H+1.75,b+.86,1.45,.1,ecru);
   }
   box(-a*.53,H-.3,-b*.37,.72,peak*.71+.7,.85,wall);
   box(-a*.53,H+peak*.71+.36,-b*.37,.87,.16,1.04,iron);
  }else if(style==='riad'){
   box(0,H-.15,0,w+.64,.33,d+.64,roof);
   box(0,H+.12,0,w,.64,d,wall);
   for(let x=-a+.55;x<=a;x+=1.27)box(x,H+.76,b-.1,.59,.6,.49,wall);
   box(a*.38,H+.75,0,4.2,1.8,4.2,wall);
   box(a*.38,H+2.55,0,4.6,.23,4.6,tint(0x457863));
   for(let s of [-1,1])box(a*s,0,b,.86,H+1.4,.91,wall);
  }else{
   box(0,H-.1,0,w+.54,.39,d+.54,band);
   box(-a*.23,H+.29,-b*.14,a*.87,range(1.2,2.8),b*.84,roof);
   box(a*.53,H+.29,b*.37,a*.58,1.3,b*.47,stone);
   if(style==='quay'||style==='resort'){
    box(0,H+.24,0,w*.72,1.4,d*.75,roof);
    box(0,H+1.65,0,w*.74,.14,d*.76,trim);
   }
   if(style==='ribbon'||style==='resort'||style==='quay'){
    for(let x of [-a+.26,a-.26])box(x,.2,b,.48,H+.38,.46,band);
   }
   if(style==='resort'){
    const accent=tint(pick([0xd53c69,0x384c9e,0x1eaea5,0xff7324]),1.5);
    for(const y of [H-.25,D,D+.51])box(0,y,0,w+.45,.31,d+.44,accent);
    box(-w*.35,D,0,.93,H*.9,d+.7,accent);
   }
   if(style==='garden'){
    for(let y=3*D;y<H;y+=3*D){
     box(0,y,0,w+1.3,.36,d+1.42,trim);
     box(0,y+.33,b+.35,w,.65,.68,band);
    }
   }
  }
  // Balconies and summer awnings contribute a changing silhouette in profile.
  if(['tyrol','ocean','cape','pacific','port','ribbon'].includes(style)){
   const edge=style==='tyrol'?timber:ecru;
   const span=w*(glass?.52:.84),offset=glass?w*.17:0;
   for(let j=1;j<levels;j+=levels>9?2:1){
    const y=j*D;
    box(offset,y,b+.59,span,.21,1.31,edge);
    front(offset,y+.22,b+1.23,span,.78,style==='tyrol'?timber:tint(0x708d90));
    front(offset,y+1,b+1.26,span,.12,edge);
    for(let x=-span/2+.16;x<span*.5;x+=1.28)front(offset+x,y+.2,b+1.26,.084,.81,edge);
   }
  }
  if(glass&&style!=='resort'){
   box(0,2.83,b+.9,w*.75,.25,1.86,iron);
   const stone=style==='pacific'?tint(0x955c47):trim;
   for(let s of [-1,1])box(a*s*.69,-base,b+1.45,.33,base+2.9,.36,stone);
  }else if(rnd()<.65){
   const c=tint(pick(city==='songdo'?[0x426b64,0x9a6552,0xa6875d,0x4c6672,0x626c62]:[0x1e7971,0xbd432e,0xb58234,0x315377,0x63416f]));
   const e=b+1.83;
   quad([-a,2.65,e],[a,2.65,e],[a,3.08,b],[ -a,3.08,b],c);
   front(0,2.37,e,w,.3,c);front(0,2.44,e+.03,w,.051,ecru);
  }
 }
 function tree(h,r,kind){
  const bark=tint(kind==='palm'?0x836449:0x594536),w=h*.032;
  box(0,-1.28,0,w,1.28+h*(kind==='palm'?.91:.65),w,bark);
  if(kind==='palm'){
   // Fronds rise, split and droop; no alpha planes or camera-facing sprites.
   for(let i=0;i<11;i++){
    const a=i*2.4,t=Math.sin(a),v=Math.cos(a),l=range(.68,1)*r;
    const y=h*.89,tip=(i%3===0?1.04:.81)*h;
    const c=pick([0x628644,0x5e904b,0x496e46]);
    const m=tint(c,.68),n=tint(c,1.24),end=[l*t,tip,l*v];
    const origin=[0,y,0],mid=[l*.53*t,h,l*.53*v];
    for(const side of [-1,1]){
     const leaf=[mid[0]+v*r*.144*side,h*.966,mid[2]-t*r*.144*side];
     tri(origin,leaf,mid,m,n);tri(mid,leaf,end,n,m);
    }
   }
   return;
  }
  const pine=kind==='pine',slim=kind==='cypress'||kind==='avenue';
  const levels=pine?[[.19,.9],[.44,.55],[.37,1],[.68,.45],[.58,.75],[1,.01]]:
   slim?[[.2,.1],[.44,.96],[.75,.72],[1,.095]]:[[.32,.23],[.49,.94],[.78,1],[.97,.34],[1,.05]];
  const color=pine||kind==='cypress'?pick([0x345444,0x496850,0x355e54]):
   kind==='avenue'&&rnd()<.37?pick([0xbba13d,0xde9c41]):pick([0x708f40,0x5a803c,0x657f49,0x43763f,0x44725c]);
  const phase=rnd()*6;
  let prev=null;
  for(let [a,b] of levels){
   const ring=[];
   for(let j=0;j<7;j++){
    const R=r*b*range(.75,1),t=phase+j*Math.PI*2/7+a*.46;
    ring.push([Math.sin(t)*R,(a+range(-.032,.032))*h,Math.cos(t)*R]);
   }
   if(prev)for(let j=0;j<7;j++){
    const k=(j+1)%7;
    quad(prev[j],prev[k],ring[k],ring[j],tint(color,a*.75),tint(color,range(.94,1.32)*a));
   }
   prev=ring;
  }
 }
 const gardens=city==='songdo'?songdoGardens(track,{align,box,quad,tint}):null;
 const {frames,length,height,waterAt}=track;
 const frame=s=>frames[Math.floor(s/length*frames.length)%frames.length];
 const hill=style==='port'||style==='quay';
 function outlook(f,side){
  return [40,76,110].some(d=>waterAt(f.x+d*side*f.rx,f.z+d*side*f.rz))
   ||(hill&&height(f.x+side*65*f.rx,f.z+side*65*f.rz)<f.y-7);
 }
 // Interleave the two sides and leave sight lines to the water and the hills.
 for(let s=5;s<length;s+=spacing*range(.74,1.16)){
  for(const side of [-1,1]){
   const f=frame(s+range(0,7));
   if(outlook(f,side)||rnd()<(hill?.27:.18))continue;
   const p=pick(profiles),w=p.width*range(.9,1.14),d=range(.66,.87)*w;
   const r=Math.hypot(w/2+.62,d/2+2.03);
   const offset=side*(r+range(13,style==='dutch'?17:26));
   const x=f.x+offset*f.rx,z=f.z+offset*f.rz;
   if(!kit.clear(x,z,r))continue;
   const center=height(x,z),Y=[center];let wet=false;
   for(const a of [-w/2,w/2])for(const b of [-d/2,d/2]){
    const u=x+a*f.tx+b*f.rx,v=z+a*f.tz+b*f.rz;
    Y.push(height(u,v));wet=wet||waterAt(u,v);
   }
   const high=Math.max(...Y),low=Math.min(...Y);
   if(wet||high-low>5.4)continue;
   const y=(high+center)/2;
   kit.reserve(x,z,r);align(x,y,z,-side*f.rx,-side*f.rz);
   building(p,w,d,y-low+1.4);
   gardens?.terrace(s,side,f,offset,x,y,z,w,d);
  }
  if(index.length>3*61500)break;
 }
 // Broken lines of lamps and garden beds provide near-field motion even on flat sections.
 gardens?.edges();
 const beds=[];
 const night=style==='resort'||style==='garden',green=style==='ribbon'||style==='garden';
 const standard=tint(0x586573),light=tint(night?0xffcf78:0xf4f6f4,night?3:1);
 for(let s=23;s<length;s+=green?36:51){
  const f=frame(s);
  for(const side of [-1,1]){
   const x=f.x+side*f.rx*11.65,z=f.z+side*f.rz*11.65;
   if((style==='ribbon'&&s>2080&&s<2420)||waterAt(x,z)||(style==='ribbon'&&((s>1310&&s<1430)||(s>2825&&s<2920))))continue;
   const y=height(x,z),h=night?8.4:6.6;
   align(x,y,z,-side*f.rx,-side*f.rz);
   box(0,-.98,0,.19,h+.98,.19,standard);
   box(0,h-.08,.98,.15,.15,2.1,standard);
   box(0,h-.17,1.8,.4,.14,1.3,light);
   if(green||style==='dutch'||style==='quay'||style==='ocean'){
    // Local Z points towards the track. Keep the long planter parallel to the rail.
    if(city==='songdo')align(x,y+.22,z,f.tx,f.tz);
    box(0,-1,0,.94,1.07,7,tint(0x98988f));
    if(city==='songdo')beds.push([s,x,y+.29,z,f.tx,f.tz]);
    else box(0,.07,0,.89,.54,6.7,tint(pick([0x487145,0x628445,0x52734a])));
   }
  }
 }
 if(city==='songdo')plantSongdo(T,scene,track,kit,beds.concat(gardens.beds));
 else for(let s=7;s<length;s+=range(6,12)){
  for(const side of [-1,1]){
   const f=frame(s),kind=pick(trees);
   if(rnd()<(outlook(f,side)?.32:.07))continue;
   const h=range(6.1,13.2)*(kind==='pine'?1.16:1),r=h*({palm:.32,broad:.31,pine:.2,avenue:.16,cypress:.1}[kind]);
   const offset=side*range(13+r,style==='dutch'?27:34),x=f.x+f.rx*offset,z=f.z+f.rz*offset;
   if(waterAt(x,z)||!kit.clear(x,z,r+.2))continue;
   kit.reserve(x,z,r+.2);align(x,height(x,z),z,0,1);tree(h,r,kind);
  }
  if(index.length>3*87400)break;
 }
 // Plant in clusters on the far side of the road cuts and on the park lawns.
 if(city!=='songdo')for(let s=8;s<length;s+=range(7,14)){
  const f=frame(s),side=rnd()<.5?-1:1;
  const off=side*range(35,78);
  if(rnd()<.33&&outlook(f,side))continue;
  for(let j=0;j<5;j++){
   const x=f.x+off*f.rx+range(-9,9),z=f.z+off*f.rz+range(-9,9);
   const kind=pick(trees),h=range(5,13),r=h*(kind==='pine'?.23:kind==='avenue'?.17:.3);
   if(!kit.clear(x,z,r)||height(x,z)<1)continue;
   kit.reserve(x,z,r);align(x,height(x,z)-.5,z,0,1);tree(h,r,kind);
  }
  if(index.length>3*113000)break;
 }
 if(!index.length){texture.dispose();return}
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geo.setIndex(index);geo.computeVertexNormals();
 const material=new T.MeshLambertMaterial({map:texture,vertexColors:true,side:T.DoubleSide});
 if(gardens){
  // A small amount of sky and green reflected light stays visible in the shade.
  material.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*vec3(.095,.136,.129);');
  };
 }
 const mesh=new T.Mesh(geo,material);
 mesh.name='City streets / '+city;
 mesh.castShadow=mesh.receiveShadow=true;
 scene.add(mesh);
}
