import path from 'node:path';

// Stage 3 already supplied both LODs, split normals and ambient occlusion.
// Coordinates in its metrics.json are metres, measured from the axle midpoint.
function greenFit(scale,center){
  const round=x=>Math.round(x*1000)/1000;
  const point=(...p)=>p.map((v,j)=>round((v-center[j])*scale));
  const [supportX,tailY,footZ]=point(.362,.711,-1.803);
  const [,doorY,doorZ]=point(.849,.46,.088);
  return {
    mount:{supportX,tailY,tailZ:round(footZ-.13),noseY:.105,noseZ:1.92,width:.93},
    hood:{height:.99,forward:.93,lateral:.04},
    pipes:point(.693,.431,-2.041),
    ink:{doorY,doorZ,doorSize:[.58,.37],hoodZ:point(0,0,1.848)[2],
      roofZ:point(0,0,.152)[2],roofY:.81,stickerY:.51}
  };
}

export async function buildGreenCoupe({io,Document,getBounds,base,dest}){
  let fit;
  for(const detail of ['near','far']){
    const src=await io.read(path.join(base,'scripts/coupe-sources','green-'+detail+'.glb'));
    const nodes=src.getRoot().listNodes();
    const {min,max}=getBounds(src.getRoot().listScenes()[0]);
    const scale=4.48/(max[2]-min[2]);
    const center=[0,0,(min[2]+max[2])/2];
    fit??=greenFit(scale,center);
    const doc=new Document(),scene=doc.createScene(),buffer=doc.createBuffer();
    const materials=new Map();
    const attribute=(data,type)=>doc.createAccessor().setBuffer(buffer).setType(type).setArray(data);
    function material(kind){
      if(!materials.has(kind)){
        const mat=doc.createMaterial(kind);
        if(kind==='Glass')mat.setAlphaMode('BLEND').setBaseColorFactor([1,1,1,.74]).setMetallicFactor(0).setRoughnessFactor(.09);
        if(kind==='Head')mat.setEmissiveFactor([1,1,1]).setMetallicFactor(0);
        materials.set(kind,mat);
      }
      return materials.get(kind);
    }
    let body,triangles=0;
    for(const original of nodes){
      const name=original.getName(),wheel=name.startsWith('Wheel_');
      const mesh=doc.createMesh(name),node=doc.createNode(name).setMesh(mesh);
      if(name==='Body')body=node;
      (name==='StockWing'?body:scene).addChild(node);

      const groups=new Map();
      for(const part of original.getMesh().listPrimitives()){
        const mat=part.getMaterial(),id=mat.getName();
        const kind=({Paint_Body:'Paint',LED:'Head',LED_Red:'Tail',Glass:detail==='near'?'Glass':'Finish'})[id]??'Finish';
        if(!groups.has(kind))groups.set(kind,{pos:[],normal:[],color:[],surface:[],idx:[]});
        const bin=groups.get(kind),offset=bin.pos.length/3;
        const xyz=part.getAttribute('POSITION').getArray(),ao=part.getAttribute('COLOR_1').getArray();
        const color=mat.getBaseColorFactor().slice(0,3).map(v=>Math.round(v*255));
        const rough=Math.round(mat.getRoughnessFactor()*255),metal=Math.round(mat.getMetallicFactor()*255);
        for(let i=0;i<xyz.length;i+=3){
          for(let j=0;j<3;j++)bin.pos.push((xyz[i+j]-(wheel?0:center[j]))*scale);
          bin.color.push(...color);
          // Pack the source greyscale shade, roughness, metalness and spoke mask
          // into one normalized attribute. Each entire wheel is one draw.
          bin.surface.push(ao[i/3*4],rough,metal,wheel&&id==='Rim'?255:0);
        }
        bin.normal.push(...part.getAttribute('NORMAL').getArray());
        for(const i of part.getIndices().getArray())bin.idx.push(i+offset);
      }
      for(const [kind,b] of groups){
        if(b.pos.length/3>65535)throw Error('16-bit index overflow');
        triangles+=b.idx.length/3;
        const prim=doc.createPrimitive().setMaterial(material(kind))
          .setAttribute('POSITION',attribute(Float32Array.from(b.pos),'VEC3'))
          .setAttribute('NORMAL',attribute(Float32Array.from(b.normal),'VEC3'))
          .setIndices(attribute(Uint16Array.from(b.idx),'SCALAR'));
        if(kind!=='Head'&&kind!=='Tail'){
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
    Object.assign(doc.getRoot().getAsset(),{copyright:'Dream Garage',extras:{
      title:'Green Hypercar',source:'Original procedural model, 2026-12-24',fit}});
    await io.write(path.join(dest,'d-'+detail+'.glb'),doc);
    console.log('d-'+detail,triangles,'triangles',fit);
  }
}
