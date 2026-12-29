import {readFile} from 'node:fs/promises';
import {MODEL_SCALE,measureArch,measureFit} from './measure-car.mjs';
import {reshaper} from './reshape-coupes.mjs';
import {evenSurface} from './even-surface.mjs';
import path from 'node:path';

// Keeps the shape of the published green export, its hand-tuned fit and per-LOD rounding. Only the light on its paint is evened out.
export async function buildCar({io,Document,getBounds,base,dest,row,source=path.join(base,'scripts/coupe-sources',row.id)}){
  const metrics=row.green?null:JSON.parse(await readFile(path.join(source,'metrics.json'),'utf8'));
  if(metrics && (!/^#[a-f0-9]{6}$/i.test(metrics.paint)||metrics.paint.toLowerCase()!==(row.sourcePaint??row.paint).toLowerCase()))
    throw Error(row.id+': set catalog paint to metrics.paint '+metrics.paint);
  const shape=metrics&&reshaper(row.id,metrics);
  const results=[];
  let fit;
  for(const detail of ['near','far']){
    const src=await io.read(row.green?path.join(base,'scripts/coupe-sources','green-'+detail+'.glb'):path.join(source,detail+'.glb'));
    const nodes=src.getRoot().listNodes();
    const {min,max}=getBounds(src.getRoot().listScenes()[0]);
    const scale=row.green?4.48/(max[2]-min[2]):MODEL_SCALE;
    // A car whose source already has its final shape keeps the centre of its first shape, so its axles stay put.
    const center=[0,0,metrics?.center?.[detail]??(min[2]+max[2])/2];
    // The centre comes from the original shape, so a longer nose leaves the wheels where they were.
    shape?.model(src,detail);
    fit??=row.green?row.fit:measureFit(shape?.metrics()??metrics,center,row.decals);
    const built=new Map();
    const doc=new Document(),scene=doc.createScene(),buffer=doc.createBuffer();
    const materials=new Map();
    const attribute=(data,type)=>doc.createAccessor().setBuffer(buffer).setType(type).setArray(data);
    function material(kind){
      if(!materials.has(kind)){
        const mat=doc.createMaterial(kind);
        if(kind==='Glass')mat.setAlphaMode('BLEND').setBaseColorFactor([1,1,1,row.glassOpacity??.74]).setMetallicFactor(0).setRoughnessFactor(.09);
        // The clear cover of a lamp. Its shader decides how much of the inside shows through.
        if(kind==='Lens')mat.setAlphaMode('BLEND').setMetallicFactor(0).setRoughnessFactor(.05);
        if(kind==='Head')mat.setEmissiveFactor([1,1,1]).setMetallicFactor(0);
        materials.set(kind,mat);
      }
      return materials.get(kind);
    }
    let triangles=0;
    // The close-up body may gain an eighth of its triangles where the paint bends. The distant one only gets calmer light.
    const before=nodes.reduce((sum,node)=>sum+node.getMesh().listPrimitives().reduce((n,part)=>n+part.getIndices().getCount()/3,0),0);
    const room=detail==='near'?Math.floor(before*.115/4):0;
    for(const original of nodes){
      const name=original.getName(),wheel=name.startsWith('Wheel_');
      const mesh=doc.createMesh(name),node=doc.createNode(name).setMesh(mesh);
      built.set(name,node);
      const driver=name==='Driver'||name==='Driver_Head';
      if(!['Body','StockWing','Driver','Driver_Head','GarageWheel','Wheel_FL','Wheel_FR','Wheel_RL','Wheel_RR'].includes(name))throw Error('Unexpected node '+name);
      if(row.green)(name==='StockWing'?built.get('Body'):scene).addChild(node);
      if(driver||name==='GarageWheel')node.setTranslation(original.getTranslation().map((x,i)=>(x-(name==='Driver_Head'?0:center[i]))*scale)).setRotation(original.getRotation());

      const groups=new Map();
      for(const part of original.getMesh().listPrimitives()){
        const mat=part.getMaterial(),id=mat.getName();
        const kind=({Paint_Body:driver?'Helmet':'Paint',LED:'Head',LED_Red:'Tail',Lens:'Lens',Glass:detail==='near'||row.driver?'Glass':'Finish'})[id]??'Finish';
        if(!groups.has(kind))groups.set(kind,{pos:[],normal:[],color:[],surface:[],uv:[],idx:[]});
        const bin=groups.get(kind),offset=bin.pos.length/3;
        const xyz=part.getAttribute('POSITION').getArray(),shade=part.getAttribute('COLOR_1');
        const ao=shade?.getArray(),stride=shade?.getElementSize();
        // The open windscreen reflects sky. Keep the visor's dark tint.
        const color=row.driver&&name==='Body'&&kind==='Glass'?[52,106,114]:
          mat.getBaseColorFactor().slice(0,3).map(v=>Math.round(v*255));
        const rough=Math.round(mat.getRoughnessFactor()*255),metal=Math.round(mat.getMetallicFactor()*255);
        // COLOR_1.a separates finishes without adding draw calls. Reserve
        // >.5 for paintable spokes. Keep the original green export intact.
        // Lamp interiors, tyres and brake discs carry their own measurements in place of a colour.
        const own=part.getAttribute('_DETAIL')?.getArray(),uv=part.getAttribute('TEXCOORD_0')?.getArray();
        let mask=0;
        if(id==='Lamp')mask=44;
        if(id==='Disc')mask=84;
        if(wheel&&id==='Rim')mask=255;
        if(!row.green&&name==='Body'&&id==='Carbon')mask=64;
        if(row.orangePaint&&id==='Accent')mask=112;
        if((row.deepPaint||row.goldPaint||row.tealPaint||row.magentaPaint)&&id==='Accent')mask=32;
        for(let i=0;i<xyz.length;i+=3){
          for(let j=0;j<3;j++)bin.pos.push((xyz[i+j]-(wheel||driver||name==='GarageWheel'?0:center[j]))*scale);
          // The intake slats share Carbon with the black splitter. Lift
          // only their albedo before applying the original vertex shadows.
          const grille=row.grille;
          if(grille&&mask===64&&bin.pos.at(-1)>grille.front&&bin.pos.at(-2)>grille.bottom&&bin.pos.at(-2)<grille.top)
            bin.color.push(36,36,38);
          else if(own)bin.color.push(own[i/3*4],own[i/3*4+1],own[i/3*4+2]);
          else bin.color.push(...color);
          if(uv)bin.uv.push(uv[i/3*2],uv[i/3*2+1]);
          const light=ao?ao[i/3*stride]:255;
          bin.surface.push(ao instanceof Float32Array?Math.round(light*255):light,rough,metal,mask);
        }
        for(const v of part.getAttribute('NORMAL').getArray())bin.normal.push(v);
        for(const i of part.getIndices().getArray())bin.idx.push(i+offset);
      }
      if(name==='Body'){const {report,...paint}=evenSurface(groups.get('Paint'),{points:room,car:row.id,...(detail==='far'&&{flow:0})});groups.set('Paint',{...paint,uv:[]});console.log(row.id,detail,'surface',JSON.stringify(report,(k,v)=>typeof v==='number'?+v.toFixed(2):v));}
      for(const [kind,b] of groups){
        if(b.pos.length/3>65535)throw Error('16-bit index overflow');
        triangles+=b.idx.length/3;
        const prim=doc.createPrimitive().setMaterial(material(kind))
          .setAttribute('POSITION',attribute(Float32Array.from(b.pos),'VEC3'))
          .setAttribute('NORMAL',attribute(Float32Array.from(b.normal),'VEC3'))
          .setIndices(attribute(Uint16Array.from(b.idx),'SCALAR'));
        if(b.uv.length)prim.setAttribute('TEXCOORD_0',attribute(Uint16Array.from(b.uv),'VEC2').setNormalized(true));
        if(kind!=='Head'&&kind!=='Tail'&&kind!=='Lens'){
          prim.setAttribute('COLOR_0',attribute(Uint8Array.from(b.color),'VEC3').setNormalized(true));
          if(kind!=='Glass')prim.setAttribute('COLOR_1',attribute(Uint8Array.from(b.surface),'VEC4').setNormalized(true));
        }
        mesh.addPrimitive(prim);
      }
      if(wheel){
        const hub=original.getTranslation().map((v,j)=>(v-center[j])*scale);
        hub[1]=-getBounds(node).min[1];
        node.setTranslation(hub);
      }
    }
    if(!row.green){
      if(row.driver && (!built.has('Driver')||!built.has('Driver_Head')||!built.has('GarageWheel')))throw Error('Missing driver nodes');
      for(const [name,node] of built){
        const parent=name==='Driver_Head'?built.get('Driver'):name==='Driver'||name==='GarageWheel'||name==='StockWing'?built.get('Body'):scene;
        parent.addChild(node);
      }
      fit={...fit,arch:measureArch(built)};
    }
    Object.assign(doc.getRoot().getAsset(),{copyright:'Dream Garage',extras:{
      title:row.green?'Green Hypercar':row.name,source:'Original procedural model, 2026-12-24',fit}});
    const file=row.file+'-'+detail+'.glb';
    results.push({file,doc});
    console.log(file,triangles,'triangles',fit);
  }
  for(const {file,doc} of results)await io.write(path.join(dest,file),doc);
}
