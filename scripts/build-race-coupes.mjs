// PowerShell build (dependencies live outside the game):
// npm install --prefix "$env:TEMP/dg-coupe-tools" @gltf-transform/core@4.3.0 meshoptimizer@1.0.1
// node scripts/build-race-coupes.mjs "$env:TEMP/dg-coupe-tools"
import {buildGreenCoupe} from './build-green-coupe.mjs';
import {STOCK} from '../dist/race-coupes/customization.mjs';
import {measureCoupeFit} from './measure-coupe-fit.mjs';
import {createRequire} from 'node:module';
import {mkdir, readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const tools = createRequire(path.resolve(process.argv[2] ?? '.', 'package.json'));
const {NodeIO, Document, getBounds} = tools('@gltf-transform/core');
const {MeshoptSimplifier} = tools('meshoptimizer');
await MeshoptSimplifier.ready;
const base = fileURLToPath(new URL('../', import.meta.url));
const dest = path.join(base, 'dist/assets/race-coupes');
await mkdir(dest, {recursive:true});
const io = new NodeIO();
const hidden = /^(Plate|Plate_Back|Skin|Carpet|Headliner.*|Seat.*|Pedal|Speaker|Belt.*|Screen.*|Wood|Chassis|Spring|Damper|Pad|Cast|Disc_Hat|Bolt|Steel)$/;
const distantTrim = /^(Wiper|Seal|Disc|Tread_Sport|Cap|Sidewall|Arch|Trim|Lamp_Wall|Frit|Caliper_Red|Alu|Alloy_Black)$/;
const paint = /^Paint_/;
// Representative sRGB texels (the perforated chrome grille includes its dark backing) measured from the two donors' shared exterior maps.
const texels={Plastic:[36,37,39],Tyre:[29,29,29],Tread_Sport:[30,30,30],Sidewall:[25,25,25],
  Mesh_Hex:[26,27,29],Mesh_Chrome:[40,42,44],Carbon:[39,40,42],Trim:[26,27,29]};
function linear(v){return ((v/255+.055)/1.055)**2.4;}

// Preserve the guides separately from their darker housings. Transparent
// studio covers would become opaque in the game's vertex-colour pass.
const covers=/^(Lens($|_Red| •)|V12 \| (Front|Rear) lens$)/;
const red=/^(LED_Red • (center|edge)|V12 \| Red (light guide|guide edge))$/;
const white=/^(LED • ice|V12 \| White light guide)$/;
const trim=/ • |^V12 \| /;
const distantLamp=/garnet|Burgundy housing|Front housing|Lamp_Black • tub|Alloy_Black • lip|Carbon • sill/;

function triangleBudget(name, wheel, far, count) {
  if (red.test(name)||white.test(name)) return Math.min(count,far?40:160);
  if (trim.test(name)) return Math.min(count,far?32:Math.max(64,Math.min(360,Math.floor(count*.18))));
  if (!far) return Math.max(2, Math.floor(count * (paint.test(name) ? .43 : wheel ? .13 : .19)));
  if (paint.test(name)) return Math.max(2, Math.floor(count * .048));
  return Math.max(4, Math.floor(count * (wheel ? .009 : .019)));
}

// At 26 metres a closed tyre and a contrasting spoke face preserve a turning wheel silhouette.
function distantWheel(bin,prim,scale){
  const pos=prim.getAttribute('POSITION').getArray(), idx=prim.getIndices().getArray();
  let radius=0,left=Infinity,right=-Infinity;
  for(const i of idx){
    radius=Math.max(radius,Math.hypot(pos[i*3+1],pos[i*3+2])*scale);
    left=Math.min(left,pos[i*3]*scale);right=Math.max(right,pos[i*3]*scale);
  }
  function vertex(x,r,angle,n,color){
    const i=bin.pos.length/3;bin.pos.push(x,r*Math.cos(angle),r*Math.sin(angle));
    bin.normal.push(...n);bin.color.push(color,color,color);return i;
  }
  for(let j=0;j<10;j++){
    const a=j*Math.PI/5,b=(j+1)*Math.PI/5,n=[0,Math.cos((a+b)/2),Math.sin((a+b)/2)];
    const t=[vertex(left,radius,a,n,4),vertex(left,radius,b,n,4),vertex(right,radius,b,n,4),vertex(right,radius,a,n,4)];
    bin.idx.push(t[0],t[1],t[2],t[0],t[2],t[3]);
    for(const [x,sign] of [[left,-1],[right,1]]){
      const face=[sign,0,0],rim=radius*.71;
      const p=[vertex(x,radius,a,face,4),vertex(x,radius,b,face,4),vertex(x,rim,b,face,5),vertex(x,rim,a,face,5)];
      const spoke=j%2===0?40:12;
      const cap=[vertex(x,0,a,face,spoke),vertex(x,rim,a,face,spoke),vertex(x,rim,b,face,spoke)];
      const triangles=[p[0],p[1],p[2],p[0],p[2],p[3],...cap];
      if(sign<0)triangles.reverse();
      bin.idx.push(...triangles);
    }
  }
}

// Far Track Day cars omit the inner ducts. A recessed dark liner follows
// the rear curvature behind both grilles, hiding the road between the fins.
function distantGrilleLiner(bin,scale,center){
  for(let x=-.8;x<.81;x+=.4){
    const i=bin.pos.length/3;
    for(const y of [.195,.76]){
      bin.pos.push(x*scale,(y-center[1])*scale,(-1.98+.28*x*x-center[2])*scale);
      bin.normal.push(0,0,-1);
      bin.color.push(2,2,3);
    }
    if(x>-.8)bin.idx.push(i-2,i-1,i,i,i-1,i+1);
  }
}

// The donor's carbon blade/endplates and piano-black uprights are disjoint from
// the painted deck and grilles. Split whole triangles before either LOD is simplified.
function splitTrackWing(prim) {
  const name=prim.getMaterial().getName(), xyz=prim.getAttribute('POSITION').getArray();
  const indices=prim.getIndices().getArray(), body=[], wing=[];
  function onWing(i) {
    const x=Math.abs(xyz[3*i]), y=xyz[3*i+1], z=xyz[3*i+2];
    return name==='Carbon' ? y>1.05 && z<-1.75 : x>.44 && x<.48 && y>.85 && z<-1.65;
  }
  for(let i=0;i<indices.length;i+=3){
    const [a,b,c]=indices.subarray(i,i+3);
    const part=onWing(a);
    if(part!==onWing(b)||part!==onWing(c)) throw Error('Wing boundary crosses '+name+' triangle');
    (part?wing:body).push(a,b,c);
  }
  return {body,wing};
}
// Two 44-triangle V12 licence plate mounts use the same Plastic as
// the interior. Remove only those isolated pads, before either LOD.
function withoutPlateMounts(prim) {
  const pos=prim.getAttribute('POSITION').getArray(), idx=prim.getIndices().getArray();
  const keep=[];
  let front=0,rear=0;
  for(let i=0;i<idx.length;i+=3){
    const face=idx.subarray(i,i+3);
    if(face.every(v=>Math.abs(pos[3*v])<.267 && pos[3*v+2]>2.31))front++;
    else if(face.every(v=>Math.abs(pos[3*v])<.267 && pos[3*v+2]<-2.41))rear++;
    else keep.push(...face);
  }
  if(front!==44 || rear!==44)throw Error('Check V12 plate mounts before building');
  return keep;
}
function appendSurface(bin, prim, transform, far, wheel, indices=prim.getIndices().getArray()) {
  const mat = prim.getMaterial(), name = mat.getName();
  const xyz = prim.getAttribute('POSITION').getArray(), normals = prim.getAttribute('NORMAL').getArray();
  if (far && wheel){if(name==='Tyre')distantWheel(bin,prim,transform.scale);return;}
  if(!indices.length)return;
  // Weld coincident CAD vertices before simplification, retaining near hard-edge normals.
  const weld = new Map(), pos = [], norm = [];
  const ids = Uint32Array.from(indices, index => {
    const p = Array.from(xyz.subarray(index*3,index*3+3)), n = Array.from(normals.subarray(index*3,index*3+3));
    const key = (far ? p : [...p,...n]).map(v => Math.round(v*1e5)).join(',');
    if (!weld.has(key)) { weld.set(key,pos.length/3); pos.push(...p); norm.push(...n); }
    return weld.get(key);
  });
  let target = 3*triangleBudget(name,wheel,far,ids.length/3);
  if(far && name==='Exhaust') target=Math.max(target,96);
  if(far && transform.wingPart) target=Math.min(ids.length,Math.max(target,270));
  const points = new Float32Array(pos);
  function simplify(index, budget){
    let [result]=MeshoptSimplifier.simplify(index,points,3,budget,far ? .18 : wheel ? .045 : .025,wheel?['Prune','Permissive']:['Prune']);
    if(far && result.length>budget*1.4)
      [result]=MeshoptSimplifier.simplifySloppy(index,points,3,null,budget,1);
    return result;
  }
  let reduced;
  if(far && (name==='Mesh_Hex'||name==='Mesh_Chrome')){
    // The grilles are also the dark backing behind the former plates.
    [reduced]=MeshoptSimplifier.simplify(ids,points,3,Math.min(ids.length,180),.02,[]);
  }else if(!far && name==='Chrome'){
    // The V12's oval outlets share Chrome with the grille and window trim.
    // Keep their thin rims round at chase distance.
    const rim=[],rest=[];
    for(let i=0;i<ids.length;i+=3){
      const a=ids[i],b=ids[i+1],c=ids[i+2];
      (pos[a*3+1]<.6 && pos[a*3+2]<-1.8 ? rim : rest).push(a,b,c);
    }
    reduced=[...rim,...simplify(Uint32Array.from(rest),Math.min(target,rest.length))];
  }else if(trim.test(name)){
    // Avoid collapsing an entire guide or reflector on one side of the car.
    // Do not use sloppy clustering on thin strips.
    reduced=[];
    for(const sign of [-1,1]){
      const side=[];
      for(let i=0;i<ids.length;i+=3){
        const a=ids[i],b=ids[i+1],c=ids[i+2];
        if(((pos[a*3]+pos[b*3]+pos[c*3])<0?-1:1)===sign)side.push(a,b,c);
      }
      const budget=Math.min(side.length,3*Math.ceil(target/6));
      if(budget===side.length)reduced.push(...side);
      else reduced.push(...MeshoptSimplifier.simplify(Uint32Array.from(side),points,3,budget,far?.1:.006,[])[0]);
    }
  }else if(far && (paint.test(name)||name==='Carbon'||name==='Exhaust')){
    // Give disconnected panels and wing uprights their own budget.
    // A global collapse can otherwise erase a whole thin part at the rear.
    const parent=Array.from({length:points.length/3},(_,i)=>i);
    function find(i){
      while(i!==parent[i]){parent[i]=parent[parent[i]];i=parent[i];}
      return i;
    }
    for(let i=0;i<ids.length;i+=3){
      parent[find(ids[i+1])]=find(ids[i]);parent[find(ids[i+2])]=find(ids[i]);
    }
    const groups=new Map();
    for(let i=0;i<ids.length;i+=3){
      const key=find(ids[i]);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(ids[i],ids[i+1],ids[i+2]);
    }
    // Pick between the whole-shell and per-panel candidates. Thin panels can lose
    // a dimension during clustering; retain the candidate covering the original bounds.
    const shell=new Map();
    const whole=simplify(ids,target);
    for(let i=0;i<whole.length;i+=3){
      const [a,b,c]=whole.subarray(i,i+3),key=find(a);
      if(find(b)!==key||find(c)!==key)continue;
      if(!shell.has(key))shell.set(key,[]);
      shell.get(key).push(a,b,c);
    }
    const bounds=indices=>{
      const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
      for(const i of indices)for(let k=0;k<3;k++){
        lo[k]=Math.min(lo[k],pos[i*3+k]);hi[k]=Math.max(hi[k],pos[i*3+k]);
      }
      return lo.concat(hi);
    };
    reduced=[];
    for(const [component,indices] of groups){
      const budget=Math.min(indices.length,Math.max(12,3*Math.round(target*indices.length/ids.length/3)));
      const vertices=Uint32Array.from(indices);
      let result=simplify(vertices,budget);
      const alternate=shell.get(component)??[];
      const original=bounds(vertices);
      // Preserve both V12 bumpers and the deck edge. Sloppy clustering
      // otherwise exposes the interior where the two plate mounts used to be.
      if(name==='Paint_Steel_Blue' && original[1]<.8 && original[0]<-.4 && original[3]>.4 &&
          (original[2]<-2.35 || original[5]>2.31)){
        [result]=MeshoptSimplifier.simplify(vertices,points,3,Math.max(budget,570),.013,['Permissive']);
        reduced.push(...result);
        continue;
      }
      const loss=candidate=>candidate.length?Math.max(...bounds(candidate).map((v,i)=>Math.abs(v-original[i]))):Infinity;
      if(loss(alternate)<loss(result))result=alternate;
      if(!result.length || loss(result)>.12)
        [result]=MeshoptSimplifier.simplify(vertices,points,3,budget,.15,['Permissive']);
      reduced.push(...result);
    }
  }else reduced=simplify(ids,target);
  const mapping = new Map();
  const color = mat.getBaseColorFactor().slice(0,3);
  if (texels[name]) color.splice(0,3,...texels[name].map(linear));
  if (name==='Glass') color.splice(0,3,.027,.042,.053);

  for (const i of reduced) {
    if (!mapping.has(i)) {
      mapping.set(i,bin.pos.length/3);
      for(let j=0;j<3;j++) {
        bin.pos.push((pos[3*i+j]-transform.center[j])*transform.scale);
        bin.normal.push(norm[3*i+j]);
        bin.color.push(Math.round(Math.max(0,Math.min(1,color[j]))*255));
      }
    }
    bin.idx.push(mapping.get(i));
  }
}
await buildGreenCoupe({io,Document,getBounds,base,dest});
{
  const family='c',file='track-day-coupe';
  const src = path.join(base,'scripts/coupe-sources',file+'-lamps.glb');
  const bytes = await readFile(src);
  const sourceAsset = JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12))).asset;
  const srcDoc = await io.read(src);
  const source = srcDoc.getRoot().listScenes()[0].listChildren()[0];
  const {min,max} = getBounds(source);
  // The numbered racing graphics are applied in the shader, never on a
  // licence plate. Retain the V12 black trim when recolouring the shell.
  const baseColor=STOCK['coupe-'+family].slice(1).match(/../g).map(hex=>linear(parseInt(hex,16)));
  for(const mat of srcDoc.getRoot().listMaterials()){
    if(paint.test(mat.getName()) && mat.getName()!=='Paint_Black')mat.setBaseColorFactor([...baseColor,1]);
  }
  const scale = 4.48/(max[2]-min[2]);
  const center = [(min[0]+max[0])/2,min[1],(min[2]+max[2])/2];
  let fit;
  for (const far of [false,true]) {
    const doc = new Document(), buffer = doc.createBuffer(), scene=doc.createScene();
    const material = new Map(), meshes = new Map();
    let stockWing;
    function convertMesh(original,wheel) {
      if (meshes.has(original)) return meshes.get(original);
      const mesh = doc.createMesh(original.getName()), groups = new Map();
      for (const prim of original.listPrimitives()) {
        const name = prim.getMaterial().getName();
        if (covers.test(name) || hidden.test(name) || (far && distantTrim.test(name))) continue;
        if(far && trim.test(name) && !red.test(name) && !white.test(name) && !distantLamp.test(name))continue;
        const kind = paint.test(name) ? 'Paint' : red.test(name) ? 'Tail' : white.test(name) ? 'Head' : 'Finish';
        if (!groups.has(kind)) groups.set(kind,{pos:[],normal:[],color:[],idx:[]});
        const transform={scale,center:wheel?[0,0,0]:center};
        if(!wheel && family==='c' && (name==='Carbon'||name==='Piano')){
          const {body,wing}=splitTrackWing(prim);
          if(!groups.has('StockWing'))groups.set('StockWing',{pos:[],normal:[],color:[],idx:[]});
          appendSurface(groups.get('StockWing'),prim,{...transform,wingPart:true},far,false,wing);
          appendSurface(groups.get(kind),prim,transform,far,false,body);
          continue;
        }
        const indices=family==='d' && !wheel && name==='Plastic' ? withoutPlateMounts(prim) : undefined;
        appendSurface(groups.get(kind),prim,transform,far,wheel,indices);
      }
      if(far && !wheel && family==='c')distantGrilleLiner(groups.get('Finish'),scale,center);
      const attribute = (values,type) => doc.createAccessor().setBuffer(buffer).setType(type).setArray(values);
      for (const [kind,g] of groups) {
        if (!g.idx.length) continue;
        if (g.pos.length/3>65535) throw Error('16-bit index overflow');
        const finish=kind==='StockWing'?'Finish':kind;
        if (!material.has(finish)) material.set(finish,doc.createMaterial(finish).setMetallicFactor(.32).setRoughnessFactor(.38));
        if(finish==='Head') material.get(finish).setEmissiveFactor([.68,.84,1]);
        const prim = doc.createPrimitive().setMaterial(material.get(finish))
          .setAttribute('POSITION',attribute(Float32Array.from(g.pos),'VEC3'))
          .setAttribute('NORMAL',attribute(Float32Array.from(g.normal),'VEC3'))
          .setIndices(attribute(Uint16Array.from(g.idx),'SCALAR'));
        if(finish==='Finish'||finish==='Paint') prim.setAttribute('COLOR_0',attribute(Uint8Array.from(g.color),'VEC3').setNormalized(true));
        if(kind==='StockWing')stockWing=doc.createMesh('StockWing').addPrimitive(prim);
        else mesh.addPrimitive(prim);
      }
      meshes.set(original,mesh);
      return mesh;
    }
    const body=doc.createNode('Body').setMesh(convertMesh(source.getMesh(),false));
    scene.addChild(body);
    for (const wheel of source.listChildren().filter(n=>n.getName().startsWith('Wheel_'))) {
      const origin=wheel.getTranslation().map((v,j)=>(v-center[j])*scale);
      const wheelMesh=convertMesh(wheel.getMesh(),true);
      // Place the simplified tyre on the ground even after the lowest
      // tread vertex is removed (or the far wheel becomes a decagon).
      const node=doc.createNode(wheel.getName()).setMesh(wheelMesh).setRotation(wheel.getRotation());
      origin[1]=-getBounds(node).min[1];
      scene.addChild(node.setTranslation(origin));
    }
    if(stockWing)body.addChild(doc.createNode('StockWing').setMesh(stockWing));
    if(!far)fit=measureCoupeFit({body:body.getMesh(),source:source.getMesh(),scale,center,family});
    Object.assign(doc.getRoot().getAsset(),{copyright:sourceAsset.copyright,extras:{...sourceAsset.extras,
      changes:sourceAsset.extras.changes+'; licence plates removed, repainted, simplified',fit}});
    const output=path.join(dest,family+'-'+(far?'far':'near')+'.glb');
    await io.write(output,doc);
    const triangles=doc.getRoot().listNodes().reduce((a,n)=>a+n.getMesh().listPrimitives().reduce((s,p)=>s+p.getIndices().getCount()/3,0),0);
    console.log(path.basename(output),triangles,'triangles,',(await readFile(output)).length,'bytes');
  }
}
