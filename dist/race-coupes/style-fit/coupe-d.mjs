// Keep the two silver A-shaped struts. The moulded plate has distinct bevel heights.
const levels=new Set([4659,4684,4710,4784,4858,4968,5078,5208,5338,6891,7021,7151,7261,7371,7445,7519,7544,7570]);
const fit={
  height:{low:.012,dropped:.024},
  arch:{start:.64,end:.82,bottom:.30,top:.74,free:.005,
    fitInner(p,i,x,y,z){
      // Recess the inner wheel well and the front corner of the undertray.
      if(Math.abs(x-.6454)<.0005&&y>.099&&y<.68&&z>.84&&z<1.56)
        return p.setX(i,Math.sign(p.getX(i))*.578);
      if(Math.abs(x-.6346)<.0005&&y<.2&&Math.abs(z-1.5454)<.001)
        return p.setX(i,Math.sign(p.getX(i))*.565);
    }},
  glass:{},
  removeBlade:(i,{attributes:a})=>a.carPart.getX(i)===3&&levels.has(Math.round(a.position.getY(i)*1e5)),
  blade:{
    deck:.05143,back:1.54,rise:.122,rollStart:.7,rollSpan:.3,
    half:[[0,2.315],[.16,2.300],[.32,2.256],[.46,2.202],[.594,2.12],
      [.72,2.013],[.82,1.895],[.90,1.791],[.949,1.72],[.969,1.66],[.975,1.602]],
    pads:[[.25,2.091,.058,.062,.06405],[.505,1.966,.060,.064,.06405],[.772,1.699,.076,.063,.09125]],
  },
  removePipe:(x,y,z)=>x>.572&&x<.773&&y>.378&&y<.459&&z< -1.870,
  pipes:{
    center:{ports:[[0,.329,-2.168]],mouth:[.118,.064],frame:[.127,.073],
      seat:(u,v)=>[u*.12,.335+v*.1,-2.09910-.00355*Math.abs(u)*.12-.025*v*.1]},
    dual:{ports:[[-.688,.396,-2.102],[.688,.396,-2.102]],rake:.34,
      mouth:[.084,.084],frame:[.093,.093]},
    quad:{ports:[[-.753,.389,-2.0799],[-.623,.395,-2.1241],[.623,.395,-2.1241],[.753,.389,-2.0799]],
      mouth:[.060,.037,.009],frame:[.137,.045,.014],rake:.34,slope:.006/.130},
  },
  // Close the stock oval cut-outs with the same perforated grille material.
  makePipes({T,pack,join,pipeSet},master,id){
    const parts=[pipeSet(id,fit)];
    const trim=master.body.children.find(m=>m.material?.name==='Finish');
    const {index,attributes:{position:p}}=trim.geometry;
    const grille=new Set();
    for(let i=0;i<index.count;i+=3){
      const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)];
      if(!ids.every(n=>fit.removePipe(Math.abs(p.getX(n)),p.getY(n),p.getZ(n))))
        for(const n of ids)grille.add(n);
    }
    for(const side of [-1,1]){
      const edge=[];
      for(const i of grille){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        if(side*x>.57&&side*x<.77&&y>.385&&y<.453&&z< -1.989&&z> -2.050)
          edge.push([x,y,z]);
      }
      const rim=[...new Map(edge.map(pt=>[pt.join(),pt])).values()];
      rim.sort(([x,y],[u,v])=>Math.atan2(v-.419,u-side*.673)-Math.atan2(y-.419,x-side*.673));
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(rim.flatMap((pt,i)=>
        [[side*.673,.419,-2.018],pt,rim[(i+1)%rim.length]].flat()),3));
      g.computeVertexNormals();
      parts.push(pack(g,['#111318',.78,.80,0,0],0));
    }
    return join(parts);
  },
  seat:(u,v,side)=>[side*.688+u*.055,.354+v*.05,-2.02024+side*.33319*u*.055+.00330*v*.05],
};
export default fit;
