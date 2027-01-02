// Songdo road furniture. One mipmapped 12 m repeat shared by both sides.
// The horizontal bands describe the cross-section, from the asphalt outwards.
function edgeAtlas(T){
 const canvas=document.createElement('canvas');
 canvas.width=1024;canvas.height=2048;
 const g=canvas.getContext('2d');
 let seed=120405;
 const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
 function band(x,w,stops){
  const gradient=g.createLinearGradient(x,0,x+w,0);
  stops.forEach(([u,c])=>gradient.addColorStop(u,c));rect(x,0,w,2048,gradient);
 }
 function bolt(x,y,r){
  for(const [s,d,c] of [[1.28,2,'#34404a'],[1,0,'#7d8d98'],[.74,-1,'#e0e6df'],[.44,0,'#697c88']]){
   g.fillStyle=c;g.beginPath();g.arc(x+d,y+1,r*s,0,2*Math.PI);g.fill();
  }
 }
 rect(0,0,1024,2048,'#4d555c');
 // Cast and painted kerb blocks, with narrow grooves perpendicular to travel.
 for(let i=0;i<8;i++){
  const y=i*256;
  rect(0,y,184,256,i%2?'#00a7a8':'#e6e4d9');
  rect(0,y,184,5,'#333d45');rect(0,y+5,184,3,'#ffffffac');
  for(let j=0;j<7;j++){
   rect(31,y+29+31*j,125,3,'#14252846');rect(31,y+32+31*j,125,2,'#ffffff63');
  }
  for(let j=0;j<380;j++){
   rect(rnd()*172,y+256*rnd(),1+4*rnd(),2+16*rnd(),rnd()>.38?'#2733383c':'#ffffff30');
  }
 }
 band(0,184,[[0,'#1b242ccc'],[.055,'#3b42404b'],[.18,'#ffffff16'],[.68,'#141e2910'],[.9,'#19253039'],[1,'#13202bbb']]);
 // Precast drainage channel and slotted iron inlets.
 band(184,112,[[0,'#43494a'],[.1,'#cac7b9'],[.18,'#969894'],[.77,'#707878'],[1,'#333942']]);
 for(let y=0;y<2048;y+=256){
  rect(185,y,110,4,'#363f45');rect(185,y+4,110,2,'#dde3de');
 }
 for(const y of [75,1110]){
  rect(196,y,88,166,'#202831');rect(199,y+4,82,158,'#767e7e');
  for(let j=0;j<12;j++)for(const x of [204,243]){
   rect(x,y+9+j*12,33,8,'#151c22');rect(x,y+16+j*12,33,1.5,'#b7bdb2');
  }
 }
 // Rolled steel with a galvanized lip, a shadowed return and bolted overlap.
 const rib=[[0,'#364757'],[.14,'#6a7e8e'],[.28,'#e2e8eb'],[.36,'#adbdc7'],[.58,'#8294a2'],[.78,'#495c6b'],[1,'#283847']];
 band(296,108,rib);band(404,108,rib);
 for(let i=0;i<3;i++){
  const y=185+Math.round(i*2048/3);
  rect(296,y,216,50,'#dce3e429');rect(296,y,216,3,'#293b4b');
  rect(296,y+47,216,4,'#293040ad');rect(296,y+45,216,2,'#ffffffcc');
  for(const x of [337,399,448])for(const dy of [12,34])bolt(x,y+dy,5);
 }
 band(512,70,[[0,'#788c9d'],[.12,'#f5fbfb'],[.42,'#c2ced3'],[.92,'#92a6af'],[1,'#657b88']]);
 band(582,66,[[0,'#3c4148'],[.24,'#878c8f'],[.86,'#aaacaa'],[1,'#525e67']]);
 // Staggered rectangular sidewalk blocks, tactile guiding strip and joints.
 for(let col=0;col<12;col++)for(let row=-1;row<16;row++){
  const x=648+col*32,y=128*row+(col%2)*64;
  const shade=Math.floor(137+rnd()*39);
  rect(x,y,32,128,'#5a6266');rect(x+1,y+2,30,124,'rgb('+shade+','+(shade+3)+','+(shade+4)+')');
  rect(x+1,y+2,30,2,'#fff7');
  if(col===7){
   rect(x+1,y+1,30,126,'#d2a350');
   for(let j=4;j<31;j+=7){rect(x+j,y+4,2,118,'#ffda81');rect(x+j+2,y+5,2,118,'#926938')}
  }
 }
 const pixels=g.getImageData(0,0,1024,2048);
 for(let i=0;i<pixels.data.length;i+=4){
  const x=(i/4)%1024;
  const delta=(rnd()+rnd()-1)*(x>295&&x<582?13:41);
  for(let j=0;j<3;j++)pixels.data[i+j]+=delta;
 }
 g.putImageData(pixels,0,0);
 const tex=new T.CanvasTexture(canvas);
 tex.colorSpace=T.SRGBColorSpace;tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
 return tex;
}

// The surface stays at the original wheel contact height. All paint and rubber
// share the asphalt's depth so there are no floating decals or lane flicker.
function asphalt(T,map,normalMap,length){
 const mat=new T.MeshStandardMaterial({map,normalMap,roughness:.83,normalScale:new T.Vector2(.26,.26)});
 mat.onBeforeCompile=shader=>{
  shader.uniforms.songdoLength={value:length};
  shader.vertexShader='attribute vec3 wear; varying vec3 vWear;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWear=wear;');
  shader.fragmentShader='uniform float songdoLength; varying vec3 vWear;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
   vec2 p = vMapUv*8.;
   float x = abs(p.x);
   float aa = clamp(fwidth(p.x)*.65,.005,.28);
   float y = vWear.z;
   vec3 grainSample=texture2D(map,vMapUv).rgb;
   float grain=dot(grainSample,vec3(.26,.58,.16));
   float fine=texture2D(map,vMapUv.yx*2.0).g;
   float coarse=texture2D(map,vMapUv*vec2(.33,.2)+vec2(.17,.04)).g;
   // A cooler, dry aggregate with a darker pair of swept wheel tracks.
   float mixStone=clamp(.020+grain*.34+fine*.39+coarse*.133,.024,.24);
   vec3 base=vec3(.98,1.0,1.018)*mixStone;
   float line=p.x-vWear.x;
   float weave=sin(y*.091)*.058+sin(y*.19)*.02;
   float trackD=abs(abs(line+weave)-.87);
   float polish=1.-smoothstep(.02,.73,trackD);
   float race=1.-smoothstep(1.0,3.65,abs(line));
   float rubber=vWear.y*(.13*race+.19*polish+.12*(1.-smoothstep(.06,.16+aa,trackD)));
   // Overlapping, slightly displaced passes break up the polished line.
   float streak=abs(abs(line+.32+.24*sin(y*.038))-.84);
   rubber+=(1.-smoothstep(.09,.19+aa,streak))*.17*smoothstep(.48,.91,vWear.y);
   base*=1.-rubber*clamp(.93+2.2*(coarse-.06)+.1*sin(y*.46),.56,1.19);
   // A faint longitudinal paving join and staggered resurfacing passes.
   float joint=abs(x-3.60-.016*sin(y*1.1)-.009*sin(y*2.9));
   base*=1.-.29*(1.-smoothstep(.009,.027+aa,joint));
   base*=1.-.08*smoothstep(3.6,3.64,x);
   float edge=smoothstep(5.45,7.3,x);
   base*=1.-.23*edge;
   // Steel expansion joints at both ends of each of the two game bridges.
   float jointY=min(abs(abs(y-1372.)-52.),abs(abs(y-2872.)-40.));
   float dy=clamp(fwidth(y)*.43,.006,.7);
   float seal=1.-smoothstep(.046-dy,.046+dy,jointY);
   float steel=1.-smoothstep(.135-dy,.135+dy,jointY);
   base=mix(base,vec3(.135,.15,.16)*(1.-.89*seal),steel*.94);
   // A cast shadow along the base of the barrier, on the sun-facing verge.
   base*=1.-.12*smoothstep(6.58,7.3,x);
   float white=1.-smoothstep(.07-aa,.07+aa,abs(x-7.18));
   float dash=1.-smoothstep(.067-aa,.067+aa,abs(x-3.38));
   float fade=clamp(fwidth(y),.02,1.45);
   dash*=1.-smoothstep(1.52-fade,1.52+fade,abs(mod(y+6.,12.)-6.));
   dash*=smoothstep(51.,56.,y)*(1.-smoothstep(songdoLength-90.,songdoLength-85.,y));
   float distress=clamp(.55+fine*2.4+grain*1.95,.51,1.);
   vec3 paint=vec3(.82,.83,.80)*distress;
   diffuseColor.rgb=mix(base,paint,max(white,dash))*(1.-.1*rubber);
  `);
 };
 return mat;
}


// A smooth lateral sweep leads from the outside through the apex and back.
// This is surface wear only. No steering or car forces depend on it.
function sweep(s,turns){
 let offset=0,pressure=.32;
 for(const turn of turns){
  const half=(turn.end-turn.start)/2,dist=s-turn.start-half;
  if(Math.abs(dist)>half+120)continue;
  const shape=t=>Math.exp(-t*t);
  const apex=shape(dist/(half+12));
  const entry=shape((dist+half+50)/46),exit=shape((dist-half-47)/48);
  offset+=turn.direction*(3.6*apex-1.9*entry-1.46*exit);
  pressure=Math.max(pressure,.33+.57*apex+.36*entry+.13*exit);
 }
 return [offset,pressure,s];
}

export function buildSongdoRoad(T,scene,track,map,normalMap,turns,box,atlas=edgeAtlas(T)){
 const n=track.frames.length,L=track.length;
 const loops=Math.round(L/12);
 const edge=new T.MeshLambertMaterial({map:atlas,side:T.DoubleSide,emissive:0x333a43,emissiveMap:atlas});
 const deck=asphalt(T,map,normalMap,L);
 // (offset, height, position across texture). Share bevels within each strip.
 const kerb=[[7.29,.045,5],[7.34,.072,22],[7.95,.072,163],[8.01,.045,180]];
 const drain=[[8.01,.045,188],[8.1,.016,211],[8.43,.016,270],[8.56,.106,292]];
 const footing=[[8.56,.106,585],[8.59,.31,643],[8.83,.31,644]];
 const rail=[[8.765,.305,300],[8.57,.418,327],[8.57,.51,357],[8.735,.638,403],
  [8.57,.751,435],[8.57,.858,466],[8.716,.967,508]];
 const lip=[[8.716,.967,516],[8.908,.967,578],[8.913,.33,580]];
 const walk=[[8.82,.2,654],[9.04,.21,683],[12.44,.21,1017]];
 const wall=[[12.44,.21,640],[12.44,-1.31,590]];
 const bridge=s=>(s>=1315&&s<=1429)||(s>=2827&&s<=2917);
 function batch(mat,first,last,road){
  const pos=[],uv=[],index=[],far=[],wear=[];
  function strip(side,profile,bridgeCut=false){
   const m=profile.length;
   let cursor=pos.length/3;
   for(let i=first;i<=last;i++){
    const f=track.frames[i%n],s=i*L/n;
    const sc=road?sweep(s,turns):null;
    const narrow=bridgeCut&&bridge(s);
    for(const [x,y,u] of profile){
     const a=side*(narrow&&x>12?9.64:x);
     pos.push(f.x+f.rx*a,f.y+y,f.z+f.rz*a);
     if(road){uv.push(x/8,i/n*Math.round(L/8));wear.push(...sc)}
     else uv.push(u/1024,1-i/n*loops);
    }
    if(i!==last)for(let j=0;j<m-1;j++){
     const k=cursor+j;
     if(side>0)index.push(k,k+m,k+1,k+1,k+m,k+m+1);
     else index.push(k,k+1,k+m,k+1,k+m+1,k+m);
    }
    // Reuse the same end points and UVs for distant verge sections.
    if(!road&&i!==last){
     const k=cursor,r=k+m-1;
     if(side>0)far.push(k,k+m,r,r,k+m,r+m);
     else far.push(k,r,k+m,r,r+m,k+m);
    }
    cursor+=m;
   }
  }
  if(road)strip(1,[[-7.29,.045],[7.29,.045]]);
  else for(const sign of [-1,1]){
   for(const pf of [kerb,drain,footing,rail,lip])strip(sign,pf);
   strip(sign,walk,true);strip(sign,wall,true);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  if(road)geo.setAttribute('wear',new T.Float32BufferAttribute(wear,3));
  geo.setIndex(index);geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,mat);
  mesh.name=road?'Songdo • racing surface':'Songdo • kerbs and barriers';
  mesh.receiveShadow=true;
  if(road){scene.add(mesh);return}
  // The maximum section length is 200 m. Even the nearest end of a
  // simplified section stays well beyond the immediate driving space.
  geo.computeBoundingSphere();
  const center=geo.boundingSphere.center;
  const simple=new T.BufferGeometry();
  for(const [name,attribute] of Object.entries(geo.attributes))simple.setAttribute(name,attribute);
  simple.setIndex(far);
  const distant=new T.Mesh(simple,mat);
  distant.receiveShadow=true;
  const level=new T.LOD();
  level.position.copy(center);mesh.position.copy(center).negate();distant.position.copy(mesh.position);
  level.addLevel(mesh,0);level.addLevel(distant,215,.08);
  scene.add(level);
 }
 batch(deck,0,n,true);
 // Small static sections cull the detailed verge behind the chase camera.
 for(let i=0;i<n;i+=100)batch(edge,i,Math.min(i+100,n),false);
 for(const side of [-1,1]){
  for(let k=0;k<loops;k++){
   const s=(k+.102)*L/loops;
   box(s,side*8.83,.596,.155,1.05,.17,'#465869');
   box(s,side*8.83,1.121,.167,.044,.195,'#b2bdc1');
  }
 }
}
