// PowerShell build (dependencies live outside the game):
// npm install --prefix "$env:TEMP/dg-coupe-tools" @gltf-transform/core@4.3.0 meshoptimizer@1.0.1
// node scripts/build-race-coupes.mjs "$env:TEMP/dg-coupe-tools"
import {createRequire} from 'node:module';
import {mkdir, readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {measureG2Fit} from './measure-g2-fit.mjs';

const tools = createRequire(path.resolve(process.argv[2] ?? '.', 'package.json'));
const {NodeIO, Document, getBounds} = tools('@gltf-transform/core');
const {MeshoptSimplifier} = tools('meshoptimizer');
await MeshoptSimplifier.ready;
const base = fileURLToPath(new URL('../', import.meta.url));
const dest = path.join(base, 'dist/assets/race-coupes');
await mkdir(dest, {recursive:true});
const io = new NodeIO();
const hidden = /^(Skin|Carpet|Headliner.*|Seat.*|Pedal|Speaker|Belt.*|Screen.*|Wood|Chassis|Spring|Damper|Pad|Cast|Disc_Hat|Bolt|Steel)$/;
const distantTrim = /^(Wiper|Seal|Disc|Tread_Sport|Cap|Sidewall|Arch|Mesh_Hex|Mesh_Chrome|Trim|Lamp_Wall|Frit|Caliper_Red|Alu|Alloy_Black)$/;
const paint = /^(Paint_|Plate$)/;
// Representative sRGB texels from the V12 donor's exterior maps.
const texels={Plastic:[36,37,39],Tyre:[29,29,29],Tread_Sport:[30,30,30],Sidewall:[25,25,25],
  Mesh_Hex:[26,27,29],Mesh_Chrome:[40,42,44],Carbon:[39,40,42],Trim:[26,27,29]};
function linear(v){return ((v/255+.055)/1.055)**2.4;}

const red = /^(LED_Red|Lens_Red|Lamp_RedDark)$/;

function triangleBudget(name, wheel, far, count, nativeWing) {
  if (!far) return Math.max(2, Math.floor(count * (paint.test(name) ? .53 : wheel ? .16 : .24)));
  if (nativeWing) return Math.max(4, Math.floor(count * (paint.test(name) ? .24 : .12)));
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

function appendSurface(bin, prim, transform, far, wheel) {
  const mat = prim.getMaterial(), name = mat.getName();
  const xyz = prim.getAttribute('POSITION').getArray(), normals = prim.getAttribute('NORMAL').getArray();
  if (far && wheel){if(name==='Tyre')distantWheel(bin,prim,transform.scale);return;}
  const indices=prim.getIndices().getArray();
  if(!indices.length)return;
  // Weld coincident CAD vertices before simplification, retaining near hard-edge normals.
  const weld = new Map(), pos = [], norm = [];
  const ids = Uint32Array.from(indices, index => {
    const p = Array.from(xyz.subarray(index*3,index*3+3)), n = Array.from(normals.subarray(index*3,index*3+3));
    const key = (far ? p : [...p,...n]).map(v => Math.round(v*1e5)).join(',');
    if (!weld.has(key)) { weld.set(key,pos.length/3); pos.push(...p); norm.push(...n); }
    return weld.get(key);
  });
  let target = 3*triangleBudget(name,wheel,far,ids.length/3,transform.nativeWing);
  if(far && (red.test(name)||name==='LED'||name==='Exhaust')) target=Math.max(target,96);
  if(transform.wingPart) target=far?Math.min(ids.length,Math.max(target,270)):ids.length;
  const points = new Float32Array(pos);
  function simplify(index, budget){
    let [result]=MeshoptSimplifier.simplify(index,points,3,budget,far?.18:.025,['Prune']);
    if(far && result.length>budget*1.4)
      [result]=MeshoptSimplifier.simplifySloppy(index,points,3,null,budget,1);
    return result;
  }
  let reduced;
  if(far && (paint.test(name)||name==='Carbon'||name==='Exhaust'||red.test(name))){
    // Give disconnected panels, lamp halves and wing uprights their own budget.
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
      const loss=candidate=>candidate.length?Math.max(...bounds(candidate).map((v,i)=>Math.abs(v-original[i]))):Infinity;
      if(loss(alternate)<loss(result))result=alternate;
      if(!result.length || loss(result)>.12)
        [result]=MeshoptSimplifier.simplify(vertices,points,3,budget,.15,['Permissive']);
      reduced.push(...result);
    }
  }else reduced=simplify(ids,target);
  const mapping = new Map();
  const color = mat.getBaseColorFactor().slice(0,3);
  if (!transform.nativeWing) {
    if (texels[name]) color.splice(0,3,...texels[name].map(linear));
    if (name==='Glass') color.splice(0,3,.027,.042,.053);
    if (name==='LED') color.splice(0,3,.64,.76,.80);
  }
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
for (const [family,file] of [['c','g2'],['d','v12-grand-coupe']]) {
  const src = path.join(base,'scripts/coupe-sources',file+'.glb');
  const bytes = await readFile(src);
  const sourceAsset = JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12))).asset;
  const srcDoc = await io.read(src);
  const roots = srcDoc.getRoot().listScenes()[0].listChildren();
  const source = family==='c'?roots.find(node=>node.getName()==='Body'):roots[0];
  const wing = source.listChildren().find(node=>node.getName()==='StockWing');
  const nativeWing = Boolean(wing);
  if(family==='c'&&!nativeWing)throw Error('G2 requires a StockWing child of Body');
  const wheelNodes = (nativeWing?roots:source.listChildren()).filter(node=>node.getName().startsWith('Wheel_'));
  const {min,max} = getBounds(nativeWing?srcDoc.getRoot().listScenes()[0]:source);
  const scale = 4.48/(max[2]-min[2]);
  const center = [(min[0]+max[0])/2,min[1],(min[2]+max[2])/2];
  let fit;
  for (const far of [false,true]) {
    const doc = new Document(), buffer = doc.createBuffer(), scene=doc.createScene();
    const material = new Map(), meshes = new Map();
    function convertMesh(original,wheel,wingPart=false) {
      if (meshes.has(original)) return meshes.get(original);
      const mesh = doc.createMesh(original.getName()), groups = new Map();
      for (const prim of original.listPrimitives()) {
        const name = prim.getMaterial().getName();
        if (name==='Lens' || hidden.test(name) || (!nativeWing && far && distantTrim.test(name))) continue;
        const kind = paint.test(name) && !(nativeWing && wheel) ? 'Paint' : red.test(name) ? 'Tail' : 'Finish';
        if (!groups.has(kind)) groups.set(kind,{pos:[],normal:[],color:[],idx:[]});
        const transform={scale,center:wheel?[0,0,0]:center,nativeWing,wingPart};
        appendSurface(groups.get(kind),prim,transform,far,wheel);
      }
      const attribute = (values,type) => doc.createAccessor().setBuffer(buffer).setType(type).setArray(values);
      for (const [finish,g] of groups) {
        if (!g.idx.length) continue;
        if (g.pos.length/3>65535) throw Error('16-bit index overflow');
        if (!material.has(finish)) material.set(finish,doc.createMaterial(finish).setMetallicFactor(.32).setRoughnessFactor(.38));
        const prim = doc.createPrimitive().setMaterial(material.get(finish))
          .setAttribute('POSITION',attribute(Float32Array.from(g.pos),'VEC3'))
          .setAttribute('NORMAL',attribute(Float32Array.from(g.normal),'VEC3'))
          .setIndices(attribute(Uint16Array.from(g.idx),'SCALAR'));
        if(finish==='Finish'||finish==='Paint') prim.setAttribute('COLOR_0',attribute(Uint8Array.from(g.color),'VEC3').setNormalized(true));
        mesh.addPrimitive(prim);
      }
      meshes.set(original,mesh);
      return mesh;
    }
    const body=doc.createNode('Body').setMesh(convertMesh(source.getMesh(),false));
    scene.addChild(body);
    for (const wheel of wheelNodes) {
      const origin=wheel.getTranslation().map((v,j)=>(v-center[j])*scale);
      scene.addChild(doc.createNode(wheel.getName()).setTranslation(origin).setRotation(wheel.getRotation())
        .setMesh(convertMesh(wheel.getMesh(),true)));
    }
    if(wing){
      const wingMesh=convertMesh(wing.getMesh(),false,true);
      body.addChild(doc.createNode('StockWing').setMesh(wingMesh));
      if(!far)fit=measureG2Fit({body:body.getMesh(),wing:wingMesh,source:source.getMesh(),scale,center});
    }
    const credit=nativeWing?{copyright:'G2 · 드림 개러지 자체 제작',extras:{title:'G2',author:'드림 개러지',fit}}:
      {copyright:sourceAsset.copyright,extras:sourceAsset.extras};
    Object.assign(doc.getRoot().getAsset(),credit);
    const output=path.join(dest,family+'-'+(far?'far':'near')+'.glb');
    await io.write(output,doc);
    const triangles=doc.getRoot().listNodes().reduce((a,n)=>a+n.getMesh().listPrimitives().reduce((s,p)=>s+p.getIndices().getCount()/3,0),0);
    console.log(path.basename(output),triangles,'triangles,',(await readFile(output)).length,'bytes');
  }
}
