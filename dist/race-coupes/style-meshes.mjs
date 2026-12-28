import * as T from '../vendor/three.module.js';
import {mergeGeometries} from '../vendor/BufferGeometryUtils.js';
import {styleFit, styleChoice} from './style-options.mjs?v=speed-ring-verge-1';
import {findPieces} from './wear-look.mjs?v=speed-ring-verge-1';

const assets = new WeakMap();
const tau = Math.PI * 2;
const alloy = ['#c3cad3',.82,.28,.82,0];
const tinted = ['#9aa5b4',.82,.32,.61,1];
const steel = ['#465363',.72,.37,.53,0];
const dark = ['#23272e',.74,.44,.27,0];
const carbon = ['#24272b',.70,.56,.24,.25];
const paintEdge = ['#ffffff',1,.32,.21,-1];
const hollow = ['#06070a',.23,.75,.04,0];
const pipeMetal = ['#49474b',.60,.45,.51,0];
const pipeLip = ['#eae7df',1,.27,.68,-2];
const pipeBevel = ['#b0b4bc',.88,.22,.78,-2];
const surround = ['#20232a',.68,.53,.30,0];

const glassFinishes = {
  smoke:['#060606','#969696',.93],
  blue:['#466173','#d4ecfb',.52],
  gold:['#27201c','#ffca61',.59],
};

// Use a reflective dielectric layer with a clearer view through the pane head-on.
// Clone preserves the prototype hook when the wear and wash materials wrap the pane.
class TintedGlass extends T.MeshPhysicalMaterial {
  onBeforeCompile(shader) {
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      ${this.userData.gold ? `
        // Tint the reflected scene, leaving the view through the cabin neutral.
        float reflected=dot(totalSpecular,vec3(.2126,.7152,.0722));
        outgoingLight=totalDiffuse+vec3(1.,.575,.085)*reflected*5.5;
      ` : ''}
      ${this.userData.smoke ? `
        outgoingLight=totalDiffuse*.24+totalSpecular*.20;
        diffuseColor.a=min(.985,diffuseColor.a+.06*(1.-abs(dot(normal,normalize(vViewPosition)))));
      ` : `
      float glassAngle=1.-abs(dot(normal,normalize(vViewPosition)));
      diffuseColor.a=mix(diffuseColor.a*.70,min(.96,diffuseColor.a+.41),pow(glassAngle,1.75));
      `}
      #include <opaque_fragment>
    `);
  }
  customProgramCacheKey() { return this.userData.smoke?'dark-glass':this.userData.gold?'sprint-gold-glass':'sprint-tinted-glass'; }
}

function pack(geometry,finish,part) {
  const [hex,tone,rough,metal,mask]=finish, c=new T.Color(hex);
  const mesh=geometry.index?geometry.toNonIndexed():geometry;
  if(mesh!==geometry)geometry.dispose();
  mesh.deleteAttribute('uv');
  const count=mesh.attributes.position.count;
  const color=new Float32Array(count*3), spec=new Float32Array(count*4);
  const tags=new Float32Array(count).fill(part);
  for(let i=0;i<count;i++){
    color.set([c.r,c.g,c.b],i*3);
    spec.set([tone,rough,metal,mask],i*4);
  }
  mesh.setAttribute('color',new T.BufferAttribute(color,3));
  mesh.setAttribute('color_1',new T.BufferAttribute(spec,4));
  mesh.setAttribute('carPart',new T.BufferAttribute(tags,1));
  return mesh;
}

function join(pieces) {
  const mesh=mergeGeometries(pieces);
  for(const piece of pieces)piece.dispose();
  return mesh;
}

function path(points) {
  const shape=new T.Shape();
  shape.moveTo(...points[0]);
  for(const point of points.slice(1))shape.lineTo(...point);
  shape.closePath();
  return shape;
}

function plate(points,depth,bevel) {
  return new T.ExtrudeGeometry(path(points),{depth,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1});
}

function ring(profile,sides) {
  return new T.LatheGeometry(profile.map(([r,z])=>new T.Vector2(r,z)),sides);
}

function bolt(r,d) {
  return new T.CylinderGeometry(r*.88,r,d,6);
}

function wheelFace(id,radius,axis,side) {
  const parts=[], lip=radius*.795, deep=id==='deep', disc=id==='disc', inset=deep?.042:.016;
  const add=(g,finish)=>parts.push(pack(g,finish,4));
  add(ring([[lip-.017,-.055],[lip-.008,-.055],[lip+.005,-.007],[lip+.002,0],[lip-.004,.005],[lip-.016,.005],[lip-.020,0]],36)
    .rotateZ(-Math.PI/2),alloy);
  add(ring([[lip-.016,0],[lip-.020,-.006],[lip-.033,-inset],[lip-.038,-inset-.008],[lip-.039,-inset-.019]],36)
    .rotateZ(-Math.PI/2),steel);
  if(disc){
    // A shallow blanking plate protects the brake. The raised centre and slots still catch a rim light.
    add(ring([[lip*.94,-.029],[lip*.90,-.020],[lip*.75,-.014],[lip*.30,-.012],[lip*.14,-.004],[0,-.006]],40)
      .rotateZ(-Math.PI/2),tinted);
    for(let i=0;i<9;i++){
      const angle=i*tau/9;
      add(plate([[lip*.67,-.017],[lip*.88,-.011],[lip*.91,.007],[lip*.72,.010]],.002,.002)
        .translate(0,0,-.017).rotateY(Math.PI/2).rotateX(angle),dark);
    }
  }else{
    const count=deep?6:14, h=deep?.036:.012, hub=deep?.081:.062;
    for(let i=0;i<count;i++){
      const sweep=deep?.024:(i%2===0?.021:-.021);
      add(plate([[hub,-h*.85],[lip-.026,sweep-h*.66],[lip-.026,sweep+h*.58],[hub,h]],deep?.011:.008,deep?.005:.003)
        .translate(0,0,-inset-.008).rotateY(Math.PI/2).rotateX(i*tau/count),tinted);
    }
    add(ring([[.039,-inset-.010],[hub,-inset-.010],[hub+.002,-inset+.001],[hub-.006,-inset+.007],[.041,-inset+.008]],24)
      .rotateZ(-Math.PI/2),tinted);
  }
  add(bolt(.030,.014).rotateZ(-Math.PI/2).translate(-inset+.012,0,0),steel);
  for(let i=0;i<5;i++){
    const angle=(i+.5)*tau/5;
    add(bolt(.009,.009).rotateZ(-Math.PI/2)
      .translate(-inset+.011,.043*Math.cos(angle),.043*Math.sin(angle)),alloy);
  }
  const face=join(parts).translate(axis,0,0);
  return side===1?face:face.rotateY(Math.PI);
}

function skinnedRows(rows,wrap,reverse=false) {
  const position=rows.flatMap(row=>row.flatMap(point=>point)), index=[];
  const columns=rows[0].length;
  for(let row=0;row<rows.length-1;row++)for(let col=0;col<columns-(wrap?0:1);col++){
    const a=row*columns+col,b=a+columns,c=(row+1)*columns+(col+1)%columns,d=c-columns;
    if(reverse)index.push(a,c,b,a,d,c);
    else index.push(a,b,c,a,c,d);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(position,3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function frontBlade({deck,back,half,rise:lift,pads=[],rollStart=.60,rollSpan=.40}) {
  const curve=new T.SplineCurve(half.map(([x,z])=>new T.Vector2(x,z)));
  const stations=curve.getPoints(50);
  const rows=stations.map(({x,y:z},i)=>{
    const t=i/50, roll=Math.max(0,(t-rollStart)/rollSpan);
    const rise=lift*roll*roll;
    const lean=Math.atan2(2*lift*roll,rollSpan*curve.getTangent(t).x);
    const depth=z-back, thickness=.012+.013*(1-roll);
    const width=Math.min(depth*.67,.036/Math.max(.45,Math.cos(lean)));
    const at=(inset,down)=>[x+Math.sin(lean)*down,deck+rise-Math.cos(lean)*down,z-inset];
    const nose=(inset,down)=>at(inset,down-.014*(1-roll));
    return [at(depth,0),at(Math.min(depth*.85,.123),0),
      nose(width,0),nose(.006,0),nose(0,.005),nose(0,thickness-.004),
      nose(.005,thickness),nose(.008+.032*roll,thickness),at(depth,.011)];
  });
  const full=[...rows.slice(1).reverse().map(row=>row.map(([x,y,z])=>[-x,y,z])),...rows];
  const strip=(a,b,finish)=>pack(skinnedRows(full.map(row=>row.slice(a,b+1)),false,true),finish,3);
  const parts=[strip(0,2,carbon),strip(2,5,paintEdge),strip(5,7,paintEdge),strip(7,8,carbon),
    pack(skinnedRows(full.map(row=>[row[8],row[0]]),false,true),carbon,3)];
  for(const side of [-1,1]){
    const tip=side<0?full[0]:full.at(-1);
    const cap=new T.BufferGeometry();
    cap.setAttribute('position',new T.Float32BufferAttribute(tip.flat(),3));
    const index=[0,1,8,1,2,8,2,3,6,3,4,5,3,5,6,2,6,7,2,7,8];
    cap.setIndex(side<0?index.reverse():index);
    cap.computeVertexNormals();
    parts.push(pack(cap,paintEdge,3));
    for(const [x,z,width,length,top] of pads){
      if(!x&&side<0)continue;
      parts.push(pack(new T.BoxGeometry(width,top-deck,length).translate(side*x,(top+deck)/2,z),carbon,3));
    }
  }
  return join(parts);
}

function outletOutline(width,height,radius) {
  if(!radius)return Array.from({length:32},(_,i)=>[width*Math.cos(i*tau/32),height*Math.sin(i*tau/32)]);
  const points=[];
  for(let corner=0;corner<4;corner++){
    const center=corner*Math.PI/2+Math.PI/4;
    for(let i=0;i<5;i++){
      const angle=corner*Math.PI/2+i*Math.PI/8;
      points.push([Math.sign(Math.cos(center))*(width-radius)+radius*Math.cos(angle),
        Math.sign(Math.sin(center))*(height-radius)+radius*Math.sin(angle)]);
    }
  }
  return points;
}

function pipeMouth(center,outline,slope,rake) {
  const [x0,y0,z0]=center, side=Math.sign(x0);
  const cross=(size,z)=>outline.map(([x,y])=>[x0+x*size,y0+(y-side*x*slope)*size,z0+z+side*rake*x*size]);
  return [
    pack(skinnedRows([cross(1,.034),cross(1,.007),cross(.98,.003)],true),pipeMetal,0),
    pack(skinnedRows([cross(.98,.003),cross(.92,0),cross(.77,0)],true),pipeLip,0),
    pack(skinnedRows([cross(.77,0),cross(.68,.005),cross(.66,.011)],true),pipeBevel,0),
    pack(skinnedRows([cross(.66,.011),cross(.64,.026),cross(.57,.038),cross(0,.041)],true),hollow,0),
  ];
}

function pipeMount(centers,outline,{frame,slope=0,rake=.24,depth=.012,seat,shoulder}) {
  const [x,y,z]=centers[0].map((_,axis)=>centers.reduce((sum,center)=>sum+center[axis],0)/centers.length);
  const side=Math.sign(x);
  const panel=path(outletOutline(...frame));
  for(const [tipX] of centers)panel.holes.push(path(outline.map(([u,v])=>[tipX-x+u,v])));
  const socket=new T.ExtrudeGeometry(panel,{depth,bevelEnabled:false});
  socket.applyMatrix4(new T.Matrix4().set(1,0,0,x, -side*slope,1,0,y, side*rake,0,1,z+.034, 0,0,0,1));
  // Taper the back of the holder to a seat on the recessed grille.
  const outer=outletOutline(...frame);
  const flange=outer.map(([u,v])=>[x+u,y+v-side*slope*u,z+(.034+depth)+side*rake*u]);
  const neck=outer.map(([u,v])=>shoulder?.(u,v,side,x,y,z)??
    [x+u*.58,y+v*.46,z+(.038+depth)+side*rake*u*.58]);
  const base=outer.map(([u,v])=>seat(u,v,side,x,y,z));
  return join([pack(socket,surround,0),pack(skinnedRows([base,neck,flange],true),surround,0)]);
}

function pipeSet(id,fit) {
  const spec={seat:fit.seat,...fit.pipes[id]};
  const {ports,mouth,slope=0,rake=.24}=spec;
  const outline=outletOutline(...mouth);
  const mounts=id==='quad'?[ports.slice(0,2),ports.slice(2)]:ports.map(point=>[point]);
  const parts=mounts.map(centers=>pipeMount(centers,outline,spec));
  for(const center of ports)parts.push(...pipeMouth(center,outline,slope,rake));
  return join(parts);
}

// Optional model-specific builders return the same packed geometry as the defaults.
const builders={T,pack,join,skinnedRows,frontBlade,pipeSet,wheelFace,carbon,paintEdge,surround};

function cached(master,key,build) {
  if(!assets.has(master))assets.set(master,new Map());
  const set=assets.get(master);
  if(!set.has(key))set.set(key,build());
  return set.get(key);
}

export function releaseStyleMeshes(master) {
  for(const geometry of assets.get(master)?.values()??[])geometry.dispose();
  assets.delete(master);
}

function withoutTriangles(source,omit) {
  const geometry=source.clone(), keep=[], index=source.index;
  for(let i=0;i<index.count;i+=3){
    const a=index.getX(i), b=index.getX(i+1), c=index.getX(i+2);
    if(!omit(a,b,c))keep.push(a,b,c);
  }
  geometry.setIndex(keep);
  return geometry;
}

export function fittedStyle(car,loadout,player) {
  const fit=styleFit(car);
  if(!player||!fit)return null;
  const style=Object.fromEntries(['wheelShape','splitter','exhaust','height','glass'].map(group=>[group,styleChoice(group,loadout[group])]));
  const {wheelShape,splitter,exhaust,glass}=style;
  if(Object.values(style).every(id=>id==='stock'))return null;
  const depth=fit.height[style.height]??0, range=fit.arch, relief=Math.max(0,depth-range.free);
  return {
    exits:fit.pipes[exhaust]?.ports,depth,
    fitBody(master,body,finish,glassMaterials){
      if(splitter!=='stock'||exhaust!=='stock'||depth){
        findPieces(master);
        body.traverse(mesh=>{
          const {geometry}=mesh;
          if(!geometry?.hasAttribute('carPart')||mesh.parent!==body)return;
          const {position,carPart}=geometry.attributes, trim=mesh.material===finish;
          const replaceBlade=trim&&splitter!=='stock', replacePipes=trim&&exhaust!=='stock';
          if(!replaceBlade&&!replacePipes&&(!relief||mesh.material.name!=='Paint'&&!trim))return;
          const pipe=i=>fit.removePipe(Math.abs(position.getX(i)),position.getY(i),position.getZ(i),i,geometry);
          const blade=i=>fit.removeBlade?.(i,geometry)??(carPart.getX(i)===3);
          mesh.geometry=cached(master,`${geometry.id}/${replaceBlade}/${replacePipes}/${style.height}`,()=>{
            const next=withoutTriangles(geometry,(a,b,c)=>
              replaceBlade&&blade(a)&&blade(b)&&blade(c) || replacePipes&&pipe(a)&&pipe(b)&&pipe(c));
            if(relief && (mesh.material.name==='Paint'||trim)){
              const p=next.attributes.position;
              for(let i=0;i<p.count;i++){
                const x=Math.abs(p.getX(i)),y=p.getY(i),z=p.getZ(i);
                // Some cars bake the inner liner and fixed brake calipers into Finish.
                if(trim&&range.fitInner?.(p,i,x,y,z,depth))continue;
                if(x<range.start||y<range.bottom||y>range.top)continue;
                const axle=master.wheels[z>0?0:2].position, r=axle.y;
                const arch=1-T.MathUtils.smoothstep(Math.abs(Math.hypot(y-r,z-axle.z)-r),.034,.153);
                const edge=T.MathUtils.smoothstep(x,range.start,range.end)*T.MathUtils.smoothstep(y,r-.008,r+.060);
                p.setY(i,y+relief*arch*edge);
              }
              next.computeBoundingBox();
            }
            return next;
          });
        });
      }
      for(const [name,id,make] of [
        ['StyleSplitter',splitter,()=>fit.makeBlade?.(builders,master)??frontBlade(fit.blade)],
        ['StyleExhaust',exhaust,()=>fit.makePipes?.(builders,master,exhaust)??pipeSet(exhaust,fit)],
      ]){
        if(id==='stock')continue;
        const mesh=new T.Mesh(cached(master,name+id,make),finish);
        mesh.name=name;
        body.add(mesh);
      }
      if(glass!=='stock')body.traverse(mesh=>{
        if(mesh.material?.name!=='Glass')return;
        const [color,specularColor,opacity]=glassFinishes[glass], original=mesh.material;
        mesh.material=new TintedGlass({name:'Glass',color,specularColor,opacity:fit.glass?.[glass]??opacity,transparent:true,side:original.side,
          depthWrite:original.depthWrite,roughness:.19,metalness:0,ior:1.46,specularIntensity:1,
          clearcoat:.78,clearcoatRoughness:.135});
        if(glass==='smoke')mesh.material.userData.smoke=true;
        if(glass==='gold')mesh.material.userData.gold=true;
        glassMaterials.add(mesh.material);
      });
    },
    fitWheel(master,wheel,i,finish) {
      if(wheelShape==='stock')return wheel;
      const source=master.wheels[i], {position:p,color_1:surface}=source.geometry.attributes;
      const side=Math.sign(source.position.x), radius=source.position.y;
      const remove=n=>fit.removeRim?.(n,source.geometry,i)??(surface.getW(n)>.5);
      wheel.geometry=cached(master,'tyre'+i,()=>withoutTriangles(source.geometry,(a,b,c)=>remove(a)&&remove(b)&&remove(c)));
      const rim=new T.Mesh(cached(master,wheelShape+i,()=>{
        let outer=0;
        for(let n=0;n<p.count;n++)if(remove(n))outer=Math.max(outer,p.getX(n)*side);
        return fit.makeWheel?.(builders,source,wheelShape,outer,i)??
          wheelFace(wheelShape,radius*(fit.rimScale??1),outer-(fit.rimInset??.003),side);
      }),finish);
      rim.name='StyleRim';
      const hub=new T.Group().add(wheel,rim);
      return hub;
    },
  };
}
