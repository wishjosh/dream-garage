import * as T from '../../vendor/three.module.js';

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
    alloy:metal('#9aa4b2',.32), machined:metal('#c7d0d9',.24), cast:metal('#48505a',.49),
    dark:metal('#222930',.38), hose:metal('#151a20',.73,.15), edge:metal('#090d12',.52,.3),
    carbon:new T.MeshStandardMaterial({map:carbonWeave(),metalness:.68,roughness:.33}),
    accent:new T.MeshPhysicalMaterial({color,metalness:.32,roughness:.28,clearcoat:.7,clearcoatRoughness:.24}),
    heat:metal('#756574',.37), gold:metal('#aa8454',.33), rubber:metal('#363d46',.69,.05),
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
  const {block,turn,ring,pipe,bolt} = workshop(root,m);
  block(1.56,.62,1.0,.068,m.cast,0,-.12,0);
  block(1.29,.27,.87,.055,m.dark,0,-.52,0);
  block(1.68,.15,1.02,.027,m.alloy,0,-.30,0);
  for (const side of [-1,1]) {
    block(1.44,.26,.27,.046,m.accent,0,.32,.37*side);
    block(1.21,.044,.21,.012,m.carbon,0,.456,.37*side);
    for (const x of [-.58,-.2,.2,.58]) {
      bolt(x,.49,.40*side,.038,'y');
      bolt(x,-.30,.535*side,.033);
      block(.065,.24,.065,.018,m.cast,x,-.10,.53*side);
    }
  }
  for (const [x,y,r] of [[-.54,-.18,.197],[-.07,-.27,.139],[.38,-.17,.115]]) {
    turn(r,r,.1,m.dark,x,y,.61,20,'z');
    ring(r*.79,.018,m.alloy,x,y,.675);
    bolt(x,y,.69,r*.29);
  }
  pipe([[-.66,-.02,.65],[-.37,.003,.65],[.38,-.055,.65],[.49,-.22,.65],[.02,-.40,.65],[-.60,-.37,.65],[-.74,-.19,.65],[-.66,-.02,.65]],.025,m.edge,25,6);
  block(.37,.22,.23,.035,m.alloy,.59,-.46,.535);
  pipe([[.62,-.4,.59],[.86,-.38,.59],[.91,-.15,.46],[.84,.22,.28]],.051,m.hose);
  ring(.052,.009,m.machined,.78,-.39,.59,'x',16);
  block(1.38,.13,.34,.035,m.carbon,0,.40,0);
  for (let i=0;i<6;i++) block(.07,.024,.25,.006,m.alloy,(i-2.5)*.137,.479,0);

  if(grade==='sprint') {
    for (const z of [-.245,.245]) for(let i=0;i<4;i++) {
      const x=(i-1.5)*.36;
      turn(.118,.078,.19,m.alloy,x,.56,z,16);
      turn(.153,.106,.13,m.machined,x,.71,z,20);
      turn(.105,.105,.008,m.edge,x,.779,z,16);
      ring(.132,.014,m.machined,x,.777,z,'y',20);
    }
    block(1.45,.066,.08,.012,m.gold,0,.52,0);
  } else if(grade==='gt') {
    for (const side of [-1,1]) {
      for(let i=0;i<3;i++) {
        const x=(i-1)*.36;
        pipe([[x,-.04,.51*side],[x,-.19,.74*side],[x+.16,-.41,.83*side],[.81,-.40,.77*side]],.059,m.heat);
      }
    }
    turn(.26,.285,.21,m.cast,1.02,-.18,.66,24,'z');
    ring(.204,.076,m.alloy,1.02,-.17,.79,'z',32);
    turn(.193,.18,.025,m.dark,1.02,-.17,.814,24,'z');
    turn(.053,.073,.045,m.machined,1.02,-.17,.845,12,'z');
    for(let i=0;i<9;i++) {
      const angle=i*TAU/9;
      const fin=block(.023,.14,.039,.007,m.machined,1.02+Math.cos(angle)*.116,-.17+Math.sin(angle)*.116,.842);
      fin.rotation.z=angle-.91;
    }
    pipe([[1.08,.045,.61],[1.12,.39,.66],[.90,.64,.53],[.55,.65,.16],[.30,.55,.02]],.105,m.machined,21,12);
    ring(.109,.018,m.dark,.56,.65,.16,'x',20);
    pipe([[1.03,-.30,.51],[1.23,-.43,.39],[1.36,-.32,.10],[1.40,-.19,-.19]],.112,m.heat,18,12);
    ring(.112,.02,m.machined,1.4,-.19,-.19);
  } else {
    block(.72,.11,.3,.033,m.dark,-.15,.54,0);
    for(let i=0;i<3;i++) block(.068,.045,.32,.012,m.alloy,-.35+i*.19,.61,0);
    pipe([[.20,.57,0],[.47,.56,.03],[.67,.53,.20],[.68,.41,.37]],.082,m.hose);
    turn(.111,.111,.052,m.alloy,.47,.56,.03,16,'x');
  }
}

function tireProfile(wide) {
  const half=wide?.39:.28;
  const grooves=wide?[-.16,.16]:[-.145,-.051,.051,.145];
  return [
    [.36,-half+.065],[.45,-half+.017],[.575,-half],[.66,-half+.012],
    [.710,-half+.050],[.728,-half+.097],
    ...grooves.flatMap(x=>[[.728,x-.016],[.688,x-.009],[.688,x+.009],[.728,x+.016]]),
    [.728,half-.097],[.710,half-.050],[.66,half-.012],[.575,half],
    [.45,half-.017],[.36,half-.065],[.36,-half+.065],
  ].map(([r,z])=>new T.Vector2(r,z));
}

function buildTire(root,m,wide) {
  const {mesh,ring,block}=workshop(root,m);
  const half=wide?.39:.28;
  const tread=mesh(new T.LatheGeometry(tireProfile(wide),72),m.rubber);
  tread.rotation.x=Math.PI/2;
  for(const side of [-1,1]){
    for (const [r,at,s,mat] of [[.369,.057,.017,m.dark],[.431,.027,.008,m.dark],[.66,.001,.011,m.dark],[.56,-.003,.005,m.hose]]) {
      ring(r,s,mat,0,0,side*(half-at),'z',56);
    }
    for(let i=0;i<12;i++){
      const a=i*TAU/12;
      const mark=block(.015,.026,.006,.002,m.dark,.606*Math.cos(a),.606*Math.sin(a),side*(half+.003));
      mark.rotation.z=a;
    }
  }
  if(wide)return;
  // Quiet, staggered sipes across the tread lands; the four circumferential channels
  // themselves are cut into the profile so they still read from a shallow angle.
  for(const lane of [-.17,-.098,.098,.17]){
    const positions=[],triangles=[];
    for(let i=0;i<31;i++){
      const a=(i+(lane<0?.5:0))*TAU/31;
      const first=positions.length/3;
      for(const [da,z] of [[-.027,lane-.027],[-.008,lane-.029],[.040,lane+.025],[.020,lane+.027]]){
        positions.push(.729*Math.cos(a+da),.729*Math.sin(a+da),z);
      }
      triangles.push(first,first+1,first+2,first,first+2,first+3);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setIndex(triangles);
    geometry.computeVertexNormals();
    mesh(geometry,m.edge);
  }
}

function discPlate(radius,sport,depth) {
  const disc=new T.Shape();
  disc.absarc(0,0,radius,0,TAU,false);
  const hole=(x,y,r)=>{
    const path=new T.Path();
    path.absarc(x,y,r,0,TAU,true);
    disc.holes.push(path);
  };
  hole(0,0,radius*.48);
  if(sport)for(let i=0;i<13;i++) {
    const angle=i*TAU/13;
    [radius*.64,radius*.82].forEach((r,j)=>hole(Math.cos(angle+j*.068)*r,Math.sin(angle+j*.068)*r,radius*.033));
  }
  return new T.ExtrudeGeometry(disc,{depth,curveSegments:12,bevelEnabled:false});
}

function buildBrake(root,m,sport) {
  const {mesh,block,turn,ring,bolt}=workshop(root,m);
  const r=sport?.71:.58, split=sport?.16:.101;
  mesh(discPlate(r,sport,.042),m.machined,0,0,split/2-.015);
  mesh(discPlate(r,sport,.042),m.alloy,0,0,-split/2-.026);
  for(let i=0;i<22;i++){
    const a=i*TAU/22;
    const fin=block(.19,split,.029,.008,m.dark,Math.cos(a)*r*.84,Math.sin(a)*r*.84,0);
    fin.rotation.set(Math.PI/2,0,a+.28,'ZYX');
  }
  turn(r*.52,r*.52,.214,m.cast,0,0,0,48,'z');
  turn(r*.41,r*.45,.080,m.dark,0,0,.139,40,'z');
  turn(r*.142,r*.153,.041,m.edge,0,0,.190,28,'z');
  for(let i=0;i<5;i++){
    const a=i*TAU/5+.24;
    bolt(Math.cos(a)*r*.318,Math.sin(a)*r*.318,.183,.045);
  }
  // Tooled rings and the inner lip stay just below the rotor face.
  ring(r*.969,.006,m.dark,0,0,split/2+.028,'z',56);
  ring(r*.543,.005,m.cast,0,0,split/2+.028,'z',56);
  if(!sport)for(const ratio of [.69,.74,.82,.94])ring(r*ratio,.0038,m.alloy,0,0,split/2+.026,'z',48);

  const caliper=new T.Group();
  const w=workshop(caliper,m), height=sport?.82:.48, depth=sport?.38:.27;
  const hw=.14, hh=height/2;
  const cast=shape([[-hw,-hh*.61],[-.051,-hh],[.116,-hh*.91],[.202,-hh*.56],[.224,0],[.193,hh*.67],[.106,hh],[-.048,hh*.94],[-hw,hh*.57],[-hw*.82,0]]);
  w.mesh(new T.ExtrudeGeometry(cast,{depth:depth-.09,bevelEnabled:true,bevelSize:.036,bevelThickness:.045,bevelSegments:2}),m.accent,0,0,-depth/2+.045);
  w.block(.13,height*.58,.06,.022,m.dark,-.034,0,depth/2+.029);
  const pistons=sport?[-.25,0,.25]:[-.097,.097];
  for(const y of pistons){
    w.turn(.078,.070,.037,m.cast,.085,y,depth/2+.035,16,'z');
    w.bolt(.085,y,depth/2+.059,.033);
  }
  w.block(.105,height*.72,.073,.019,m.alloy,-.13,0,-depth/2+.041);
  for(const y of [-hh*.76,hh*.76])w.bolt(.024,y,-depth/2-.011,.033);
  w.pipe([[.18,hh*.59,-.055],[.255,hh*.25,-.076],[.26,-hh*.39,-.086],[.177,-hh*.63,-.073]],.020,m.alloy);
  caliper.position.set(r*.91,r*.16,.046);
  caliper.rotation.z=.28;
  root.add(caliper);
}

export function makePartModel(id,color) {
  const root = new T.Group(), m = finishes(color);
  const [kind,grade] = id.split('-');
  if (kind==='engine') buildEngine(root,m,grade);
  if (kind==='tires') buildTire(root,m,grade==='grip');
  if (kind==='brakes') buildBrake(root,m,grade==='sport');
  const materials = Object.values(m);
  return {root, dispose() {
    root.traverse(part=>part.geometry?.dispose());
    m.carbon.map.dispose();
    materials.forEach(material=>material.dispose());
  }};
}
