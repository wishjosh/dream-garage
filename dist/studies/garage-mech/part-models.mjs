import * as T from '../../vendor/three.module.js';

import {batchParts} from '../../lineup-wheels.mjs';

const TAU = Math.PI * 2;
const v = (x,y,z) => new T.Vector3(x,y,z);

function carbonWeave() {
  const pixels = new Uint8Array(8 * 8 * 4);
  for (let y=0; y<8; y++) for (let x=0; x<8; x++) {
    const fiber = ((x >> 1) + (y >> 1)) % 4 < 2 ? y % 2 : x % 2;
    const shade = ((x >> 1) + (y >> 1)) % 4 < 2 ? 59 + fiber*14 : 40 + fiber*9;
    pixels.set([shade, shade+2, shade+5, 255], (y*8+x)*4);
  }
  const texture = new T.DataTexture(pixels, 8, 8);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(15,15);
  texture.colorSpace = T.SRGBColorSpace;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = texture.needsUpdate = true;
  return texture;
}

function finishes(color) {
  const metal = (color, roughness, metalness=.75) => new T.MeshStandardMaterial({color,roughness,metalness});
  return {
    alloy:metal('#b4b5b3',.33,.68), machined:metal('#c7d0d9',.24), cast:metal('#656a6c',.41,.62),
    dark:metal('#222930',.38), hose:metal('#24282b',.69,.09), edge:metal('#090d12',.52,.3),
    carbon:new T.MeshStandardMaterial({map:carbonWeave(),metalness:.68,roughness:.33}),
    accent:new T.MeshPhysicalMaterial({color,metalness:.32,roughness:.28,clearcoat:.7,clearcoatRoughness:.24}),
    heat:metal('#928579',.35,.77), gold:metal('#aa8454',.33), rubber:metal('#2c3034',.74,.055),
  };
}

// The outlines define the casting and covers. Bevels catch the same light as the car.
function shape(points) {
  const outline = new T.Shape();
  outline.moveTo(...points[0]);
  points.slice(1).forEach(point => outline.lineTo(...point));
  outline.closePath();
  return outline;
}

function machinedBox(w,h,d,b) {
  const x=w/2-b, y=h/2-b, c=Math.min(x,y)*.20;
  return new T.ExtrudeGeometry(shape([[-x+c,-y],[x-c,-y],[x,-y+c],[x,y-c],[x-c,y],[-x+c,y],[-x,y-c],[-x,-y+c]]),{
    depth:d-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:2,steps:1,
  }).translate(0,0,b-d/2);
}

function workshop(root, m) {
  const mesh = (geometry, material, x=0,y=0,z=0) => {
    const part = new T.Mesh(geometry,material);
    part.position.set(x,y,z);
    root.add(part);
    return part;
  };
  const block = (w,h,d,b,mat,x,y,z) => mesh(machinedBox(w,h,d,b),mat,x,y,z);
  const turn = (r1,r2,height,mat,x,y,z,segments=20,axis='y') => {
    const part = mesh(new T.CylinderGeometry(r1,r2,height,segments),mat,x,y,z);
    if(axis==='z')part.rotation.x=Math.PI/2;
    if(axis==='x')part.rotation.z=Math.PI/2;
    return part;
  };
  const ring = (radius,section,mat,x,y,z,axis='z',segments=28) => {
    const part = mesh(new T.TorusGeometry(radius,section,6,segments),mat,x,y,z);
    if(axis==='x')part.rotation.y=Math.PI/2;
    if(axis==='y')part.rotation.x=Math.PI/2;
    return part;
  };
  const pipe = (points,radius,mat,segments=12,sides=8) => {
    const route = new T.CatmullRomCurve3(points.map(point=>v(...point)));
    return mesh(new T.TubeGeometry(route,segments,radius,sides),mat);
  };
  const bolt = (x,y,z,size,axis='z') => turn(size,size*.9,size*.54,m.machined,x,y,z,6,axis);
  return {mesh,block,turn,ring,pipe,bolt};
}

function buildEngine(root,m,grade) {
  const {mesh,block,turn,ring,pipe,bolt}=workshop(root,m);
  const stock=grade==='stock', sprint=grade==='sprint';
  const ports=[-.39,-.13,.13,.39];
  const width=stock?.69:.94;
  block(width*.73,.245,.92,.04,m.dark,0,-.515,0);
  block(width,.066,1.14,.013,m.alloy,0,-.38,0);
  block(width*.94,.52,1.10,.045,m.cast,0,-.095,0);
  for(const s of [-1,1]){
    for(const z of ports){
      block(.055,.43,.06,.012,m.alloy,s*width*.47,-.131,z);
      bolt(s*width*.41,-.422,z,.033,'y');
    }
    // An offset collector leaves each primary visible where it bends under the head.
    if(stock && s>0)continue;
    const start=stock?.30:.60;
    for(const [i,z] of ports.entries()){
      const x=start+.22+.032*i;
      pipe([[s*start,.165,z],[s*(x-.044),.115,z],[s*x,-.02,z],
        [s*(x-.032),-.226,z+.04],[s*(start+.13),-.32,.25+z*.29]],.068,m.heat,10,9);
    }
    const outlet=s*(start+.13);
    turn(.108,.134,.33,m.heat,outlet,-.32,.47,24,'z');
    turn(.13,.13,.029,m.cast,outlet,-.32,.613,12,'z');
    turn(.088,.093,.009,m.edge,outlet,-.32,.636,24,'z');
    ring(.098,.012,m.machined,outlet,-.32,.635,'z',24);
    for(const z of ports){
      turn(.089,.089,.039,m.cast,s*(start+.063),.149,z,12,'x');
    }
  }

  // Local Y points out of the cylinder head. Keep the covers, seals and coil rail
  // in that frame so that the two banks can share the same tools.
  for(const s of stock?[0]:[-1,1]){
    const head=new T.Group(), w=workshop(head,m);
    head.position.set(.423*s,stock?.238:.245,0);
    head.rotation.z=-s*.62;
    const span=stock?.78:.52;
    w.block(span,.34,1.15,.032,m.alloy,0,-.116,0);
    w.block(span+.025,.048,1.17,.01,m.edge,0,.065,0);
    w.block(span,.145,1.15,.041,m.dark,0,.146,0);
    w.block(span-.043,.094,1.065,.028,m.accent,0,.199,0);
    w.block(span*.51,.045,1.094,.014,m.carbon,0,.247,0);
    for(const z of ports){
      w.turn(.073,.082,.024,m.dark,0,.279,z,12);
      w.turn(.052,.052,.012,m.cast,0,.295,z,12);
      w.bolt(0,.307,z,.028,'y');
      for(const side of [-1,1])w.bolt(span*.37*side,.245,z,.023,'y');
    }
    for(const side of [-1,1]){
      w.turn(.015,.015,.986,m.machined,span*.273*side,.259,0,8,'z');
      w.turn(.119,.119,.06,m.dark,side*span*.24,.068,.574,16,'z');
      w.bolt(side*span*.24,.068,.61,.044);
    }
    w.turn(.074,.079,.046,m.dark,span*.3,.264,-.39,16);
    w.turn(.05,.05,.01,m.gold,span*.3,.292,-.39,16);
    w.block(.019,.012,.091,.003,m.cast,span*.3,.301,-.39);
    batchParts(head);
    root.add(head);
  }

  // Belt and accessory drive on the timing cover.
  block(width,.49,.115,.044,m.alloy,0,-.113,.55);
  const pulleys=[[0,-.291,.186],[-.321,.027,.134],[.29,.059,.119],[.471,-.175,.099]];
  for(const [x,y,r] of pulleys){
    turn(r,r,.117,m.edge,x,y,.651,24,'z');
    turn(r*.91,r*.98,.024,m.alloy,x,y,.718,24,'z');
    turn(r*.76,r*.76,.012,m.dark,x,y,.732,24,'z');
    turn(r*.38,r*.46,.022,m.cast,x,y,.749,12,'z');
    bolt(x,y,.766,.032);
    for(let i=0;i<6;i++){
      const a=i*TAU/6;
      turn(r*.101,r*.101,.008,m.edge,x+r*.585*Math.cos(a),y+r*.585*Math.sin(a),8,'z');
    }
  }
  // Tangent spans around the outer edges of the pulleys.
  for(let i=0;i<pulleys.length;i++){
    const [x,y,r]=pulleys[i], [u,v,t]=pulleys[(i+1)%pulleys.length];
    const a=Math.atan2(v-y,u-x)+Math.acos((r-t)/Math.hypot(u-x,v-y));
    const nx=Math.cos(a),ny=Math.sin(a);
    const belt=mesh(new T.BoxGeometry(Math.hypot(u-x+(t-r)*nx,v-y+(t-r)*ny),.018,.089),m.hose,
      (x+u+(r+t)*nx)/2,(y+v+(r+t)*ny)/2,.665);
    belt.rotation.z=a-Math.PI/2;
  }
  // Ribbed bosses secure the drive to the crankcase.
  for(const [x,y,r] of pulleys){
    turn(r*.91,r*.81,.127,m.cast,x,y,.549,18,'z');
    for(const s of [-1,1])bolt(x+s*r*.71,y-r*.72,.608,.018);
  }
  for(const s of [-1,1]){
    const x=s*(stock?.337:.574);
    pipe([[x,.173,-.48],[x*1.20,.09,-.651],[x*1.32,-.234,-.56],[x,-.33,-.295]],.032,m.hose);
    turn(.046,.046,.045,m.alloy,x*1.32,-.212,-.577,12);
  }
  turn(.146,.155,.25,m.alloy,.455,-.179,.47,16,'z');
  for(let i=0;i<5;i++)turn(.16,.16,.016,m.cast,.455,-.179,.39+i*.043,16,'z');
  turn(.335,.320,.108,m.cast,0,-.165,-.59,32,'z');
  turn(.245,.296,.035,m.dark,0,-.165,-.658,32,'z');
  if(!stock)block(.48,.206,1.028,.035,m.dark,0,.235,0);
  for(const z of ports){
    if(stock){
      pipe([[.224,.236,z],[.473,.286,z],[.628,.198,z],[.617,-.052,z]],.086,m.dark,10);
    }else if(sprint){
      for(const s of [-1,1]){
        const bell=new T.LatheGeometry([[.053,0],[.075,.165],[.108,.209],[.121,.210],[.122,.195],
          [.094,.161],[.084,.097],[.086,0]].reverse().map(p=>new T.Vector2(...p)),20);
        mesh(bell,m.machined,s*.143,.431,z);
        turn(.062,.061,.012,m.edge,s*.143,.475,z,16);
        turn(.091,.092,.152,m.cast,s*.143,.386,z,16);
        turn(.095,.095,.025,m.gold,s*.143,.441,z,16);
      }
    }else{
      for(const s of [-1,1])pipe([[s*.36,.324,z],[s*.315,.474,z],[s*.224,.544,z],[s*.143,.539,z]],.079,m.alloy,7);
    }
  }
  if(stock){
    block(.266,.243,1.061,.051,m.cast,.607,-.091,0);
    pipe([[.612,-.108,-.32],[.672,.167,-.563],[.5,.308,-.62],[.289,.34,-.60]],.084,m.hose);
    turn(.098,.098,.067,m.machined,.394,.33,-.609,16,'x');
  }else if(sprint){
    turn(.03,.03,1.025,m.gold,0,.422,0,10,'z');
    for(const s of [-1,1])pipe([[s*.068,.425,.482],[s*.147,.432,.616],[s*.346,.188,.61]],.026,m.hose);
  }else{
    block(.417,.251,1.092,.066,m.carbon,0,.546,0);
    for(const s of [-1,1])turn(.014,.014,.909,m.machined,s*.123,.67,0,8,'z');
    for(const z of ports)block(.159,.014,.036,.004,m.alloy,0,.674,z);
    // Two-stage turbo housing, compressor inlet, twisted impeller and charge pipe.
    const x=-.864, y=-.093;
    turn(.198,.24,.235,m.heat,x,y,.366,24,'z');
    turn(.235,.216,.157,m.cast,x,y,.542,24,'z');
    ring(.206,.089,m.alloy,x,y,.647,'z',36);
    turn(.153,.159,.077,m.dark,x,y,.689,28,'z');
    ring(.161,.024,m.machined,x,y,.745,'z',32);
    for(let i=0;i<11;i++){
      const fin=new T.PlaneGeometry(.106,.046,3,1), p=fin.attributes.position;
      for(let j=0;j<p.count;j++){
        const t=p.getX(j)/.106+.5;
        p.setXYZ(j,.035+t*.106,.065*t*t+p.getY(j)*.55,.773-.035*t+p.getY(j));
      }
      fin.computeVertexNormals();
      mesh(fin.rotateZ(i*TAU/11),m.alloy,x,y,0);
    }
    turn(.025,.058,.055,m.machined,x,y,.771,16,'z');
    bolt(x,y,.805,.026);
    pipe([[x-.192,y,.627],[x-.15,.191,.627],[x+.103,.346,.606],
      [-.327,.383,.599],[-.086,.527,.631],[0,.538,.522]],.092,m.machined,24,16);
    turn(.108,.108,.199,m.hose,-.559,.367,.604,20,'x').rotation.z+=.08;
    for(const dx of [-.074,.074])turn(.113,.113,.022,m.alloy,-.559+dx,.367+dx*.08,.604,20,'x').rotation.z+=.08;
    pipe([[x,y,.366],[x,-.249,.168],[x,-.308,-.436]],.10,m.heat);
  }
  batchParts(root);
}


// Build the lateral cuts as gaps between curved tread blocks. The shoulders
// round down to the sidewalls instead of ending in square teeth.
function buildTire(root,m,grade) {
  const wide=grade==='grip', dirt=grade==='dirt';
  const {mesh,ring}=workshop(root,m);
  const half=dirt?.32:wide?.375:.268, edge=half-.048;
  const grooves=dirt?[.032,.149]:wide?[.108]:[.052,.133];
  const profile=[[.449,-half+.04],[.470,-half+.01],[.542,-half],[.619,-half+.006],
    [.676,-half+.026],[.70,-edge],[.70,edge],[.676,half-.026],[.619,half-.006],
    [.542,half],[.470,half-.01],[.449,half-.04],[.449,-half+.04]];
  mesh(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),80).rotateX(Math.PI/2),m.hose);
  const count=dirt?20:wide?22:36, pitch=TAU/count;
  for(const side of [-1,1]){
    ring(.459,.013,m.edge,0,0,side*(half-.021),'z',64);
    ring(.504,.005,m.dark,0,0,side*(half-.003),'z',64);
    ring(.637,.006,m.hose,0,0,side*(half-.010),'z',64);
    const lands=[...grooves.slice(1),edge];
    for(const [lane,end] of lands.entries()){
      const from=grooves[lane]+.013;
      const shoulder=end===edge;
      const to=shoulder?end:end-.013;
      const positions=[], indices=[];
      for(let i=0;i<count;i++){
        const base=(i+.48*lane+(side>0?.29:0))*pitch;
        const line=(z,r,cut)=>{
          const t=(z-from)/(to-from);
          const a=base+pitch*(dirt?(lane?.42:-.41)*t+cut*.84:(wide?.57:.33)*t*t+.14*t+cut);
          if(dirt && r>.704)r+=.028;
          positions.push(r*Math.cos(a),r*Math.sin(a),side*z);
        };
        const k=positions.length/3;
        for(const [t,r] of [[0,.692],[0,.722],[.07,.728],[.55,.728],[.93,shoulder?.713:.728],[1,shoulder?.698:.723],[1,.69]]){
          const z=from+t*(to-from);
          for(const [cut,drop] of [[0,.022],[0,.005],[.04,0],[.83,0],[.87,.005],[.87,.022]])line(z,r-drop,cut);
        }
        for(let j=0;j<6;j++)for(let l=0;l<5;l++){
          const a=k+j*6+l;
          if(side>0)indices.push(a,a+1,a+6,a+6,a+1,a+7);
          else indices.push(a,a+6,a+1,a+6,a+7,a+1);
        }
      }
      const tread=new T.BufferGeometry();
      tread.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      tread.setIndex(indices);
      tread.computeVertexNormals();
      mesh(tread,m.rubber);
    }
    // Broken sidewall stripe and register marks follow the curvature of the casing.
    for(let i=0;i<2;i++){
      const a=i*Math.PI+.22;
      for(const [r,w,arc] of [[.599,.009,2.35],[.612,.005,2.13]]){
        mesh(new T.RingGeometry(r,r+w,40,1,a,arc),dirt?m.heat:wide?m.gold:m.cast,0,0,side*(half-.002)).rotation.y=side<0?Math.PI:0;
      }
      for(let j=0;j<4;j++){
        const g=new T.RingGeometry(.53,.60,3,1,a-.075*(j+1),.043);
        g.rotateZ(.13);
        mesh(g,dirt?m.gold:wide?(j===0?m.gold:m.alloy):m.cast,0,0,side*(half+.001)).rotation.y=side<0?Math.PI:0;
      }
    }
  }
  const center=grooves[0]-.013;
  const rib=[[.69,-center],[.723,-center],[.728,-center+.006],[.728,center-.006],[.723,center],[.69,center]];
  mesh(new T.LatheGeometry(rib.map(p=>new T.Vector2(...p)),80).rotateX(Math.PI/2),m.rubber);
  batchParts(root);
}

function discPlate(radius,sport,depth) {
  const disc=new T.Shape();
  for(let i=0;i<84;i++){
    const a=i*TAU/84;
    disc[i?'lineTo':'moveTo'](radius*Math.cos(a),radius*Math.sin(a));
  }
  disc.closePath();
  const hole=(x,y,r)=>{
    const path=new T.Path();
    path.absarc(x,y,r,0,TAU,true);
    disc.holes.push(path);
  };
  hole(0,0,radius*.48);
  if(sport)for(let i=0;i<16;i++) {
    const angle=i*TAU/16;
    [radius*.625,radius*.75,radius*.875].forEach((r,j)=>hole(Math.cos(angle+j*.057)*r,Math.sin(angle+j*.057)*r,radius*.021));
  }
  return new T.ExtrudeGeometry(disc,{depth,curveSegments:8,bevelEnabled:false});
}

function buildBrake(root,m,sport) {
  const {mesh,block,turn,ring,bolt}=workshop(root,m);
  const r=sport?.71:.58, split=sport?.16:.101;
  // Planar UVs keep lathe marks concentric even across long triangles
  // between the drillings. The sheen on the steel is radial.
  const face=discPlate(r,sport,.042);
  const {uv,position}=face.attributes;
  const size=256, samples=new Uint8Array(size*size*4);
  for(let i=0;i<size*size;i++){
    const x=i%size+.5-size/2, y=Math.floor(i/size)+.5-size/2;
    const radius=Math.hypot(x,y), a=Math.atan2(y,x);
    const l=186+9*Math.sin(radius*2.34)+4*Math.cos(radius*.99)+22*Math.sin(a*4+.7)+9*Math.sin(a*8);
    samples.set([l-3,l,l+3,255],4*i);
  }
  const grain=new T.DataTexture(samples,size,size);
  grain.colorSpace=T.SRGBColorSpace;
  grain.magFilter=T.LinearFilter;
  grain.minFilter=T.LinearMipmapLinearFilter;
  grain.generateMipmaps=grain.needsUpdate=true;
  m.rotor=new T.MeshStandardMaterial({map:grain,metalness:.52,roughness:.37});
  for(let i=0;i<position.count;i++)uv.setXY(i,.5+position.getX(i)/(2*r),.5+position.getY(i)/(2*r));
  mesh(face,m.rotor,0,0,split/2-.015);
  mesh(discPlate(r,sport,.042),m.alloy,0,0,-split/2-.026);
  for(let i=0;i<22;i++){
    const a=i*TAU/22;
    const fin=block(.19,split,.029,.008,m.dark,Math.cos(a)*r*.84,Math.sin(a)*r*.84,0);
    fin.rotation.set(Math.PI/2,0,a+.28,'ZYX');
  }
  turn(r*.52,r*.52,.220,m.cast,0,0,0,48,'z');
  turn(r*.41,r*.45,.080,m.dark,0,0,.139,40,'z');
  turn(r*.142,r*.153,.041,m.edge,0,0,.190,28,'z');
  ring(r*.148,.013,m.alloy,0,0,.209);
  ring(r*.406,.008,m.machined,0,0,.177);
  if(sport)for(let i=0;i<12;i++){
    const a=i*TAU/12, x=Math.cos(a)*r*.482,y=Math.sin(a)*r*.482;
    turn(.026,.027,.018,m.gold,x,y,.124,12,'z');
    bolt(x,y,.137,.015);
  }
  for(let i=0;i<5;i++){
    const a=i*TAU/5+.24;
    const x=Math.cos(a)*r*.291,y=Math.sin(a)*r*.291;
    turn(.049,.049,.012,m.edge,x,y,.182,12,'z');
    bolt(x,y,.196,.033);
  }
  // Tooled rings and the inner lip stay just below the rotor face.
  ring(r*.969,.006,m.dark,0,0,split/2+.028,'z',56);
  ring(r*.543,.005,m.cast,0,0,split/2+.028,'z',56);
  if(!sport)for(const ratio of [.69,.74,.82,.94])ring(r*ratio,.0038,m.alloy,0,0,split/2+.026,'z',48);

  const caliper=new T.Group();
  const w=workshop(caliper,m), height=sport?.82:.48, depth=sport?.38:.27;
  const hw=.128, hh=height/2;
  const cast=shape([[-hw,-hh*.61],[-.051,-hh],[.116,-hh*.91],[.202,-hh*.56],[.224,0],[.193,hh*.67],[.106,hh],[-.048,hh*.94],[-hw,hh*.57],[-hw*.59,0]]);
  w.mesh(new T.ExtrudeGeometry(cast,{depth:depth-.09,bevelEnabled:true,bevelSize:.029,bevelThickness:.045,bevelSegments:4}),m.accent,0,0,-depth/2+.045);
  w.block(.125,height*.76,.038,.016,m.dark,-.061,0,depth/2+.010);
  w.block(.092,height*.59,.035,.014,m.accent,-.059,0,depth/2+.035);
  for(const s of [-1,1]){
    w.block(.124,.072,depth+.023,.019,m.cast,-.026,s*hh*.73,0);
    w.bolt(-.027,s*hh*.73,depth/2+.019,.027);
  }
  const pistons=sport?[-.25,0,.25]:[-.097,.097];
  for(const y of pistons){
    w.turn(.088,.104,.048,m.accent,.088,y,depth/2+.009,22,'z');
    w.turn(.039,.046,.009,m.cast,.088,y,depth/2+.036,18,'z');
    w.bolt(.088,y,depth/2+.045,.02);
  }
  for(const s of [-1,1]){
    w.block(.022,.096,.065,.009,m.dark,.181,s*hh*.49,depth/2-.017).rotation.z=s*.19;
    w.turn(.024,.029,.047,m.alloy,.019,s*(hh+.022),.042,8);
  }
  w.block(.105,height*.72,.073,.019,m.alloy,-.13,0,-depth/2+.041);
  for(const y of [-hh*.76,hh*.76])w.bolt(.024,y,-depth/2-.011,.033);
  w.pipe([[.18,hh*.59,-.055],[.255,hh*.25,-.076],[.26,-hh*.39,-.086],[.177,-hh*.63,-.073]],.020,m.alloy);
  caliper.position.set(r*.91,r*.16,.046);
  caliper.rotation.z=.28;
  w.pipe([[.08,hh*.68,.085],[.225,hh*.64,.09],[.285,0,.09],[.228,-hh*.61,.09],[.08,-hh*.67,.085]],.015,m.gold);
  batchParts(caliper);
  batchParts(root);
  root.add(caliper);
}

export function makePartModel(id,color) {
  const root = new T.Group(), m = finishes(color);
  const [kind,grade] = id.split('-');
  if (kind==='engine') buildEngine(root,m,grade);
  if (kind==='tires') buildTire(root,m,grade);
  if (kind==='brakes') buildBrake(root,m,grade==='sport');
  const materials = Object.values(m);
  return {root, dispose() {
    root.traverse(part=>part.geometry?.dispose());
    m.carbon.map.dispose();
    m.rotor?.map.dispose();
    materials.forEach(material=>material.dispose());
  }};
}
