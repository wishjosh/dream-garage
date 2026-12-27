import * as T from '../vendor/three.module.js';
import {mergeGeometries} from '../vendor/BufferGeometryUtils.js';
import {STYLE_CAR, styleChoice, styleDepth} from './style-options.mjs?v=garage-parts-1';
import {findPieces} from './wear-look.mjs?v=garage-parts-1';

const assets = new WeakMap();
const tau = Math.PI * 2;
const alloy = ['#c3cad3',.82,.28,.82,0];
const tinted = ['#9aa5b4',.82,.32,.61,1];
const steel = ['#465363',.72,.37,.53,0];
const dark = ['#23272e',.74,.44,.27,0];
const carbon = ['#24272b',.70,.56,.24,.25];
const carbonEdge = ['#3c4147',.58,.50,.20,0];
const hollow = ['#11151b',.58,.74,.03,0];
const pipeMetal = ['#49474b',.60,.45,.51,0];
const pipeLip = ['#a3a5aa',.73,.33,.57,0];
const surround = ['#20232a',.68,.53,.30,0];

const glassFinishes = {
  smoke:['#18212b','#dee6ed',.69],
  blue:['#466173','#d4ecfb',.52],
  gold:['#7d7254','#fff0b8',.49],
};

// Use a reflective dielectric layer with a clearer view through the pane head-on.
// Clone preserves the prototype hook when the wear and wash materials wrap the pane.
class TintedGlass extends T.MeshPhysicalMaterial {
  onBeforeCompile(shader) {
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float glassAngle=1.-abs(dot(normal,normalize(vViewPosition)));
      diffuseColor.a=mix(diffuseColor.a*.70,min(.96,diffuseColor.a+.41),pow(glassAngle,1.75));
      #include <opaque_fragment>
    `);
  }
  customProgramCacheKey() { return 'sprint-tinted-glass'; }
}

// Each pipe mouth is in the car's own coordinates, at the outside face of its bevel.
const exits = {
  center:[[0,.395,-2.035]],
  dual:[[-.681,.382,-1.987],[.681,.382,-1.987]],
  quad:[[-.726,.382,-1.986],[-.618,.391,-2.022],[.618,.391,-2.022],[.726,.382,-1.986]],
};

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

function frontBlade(id) {
  const track=id==='track';
  // The mould follows the section measured at the original lower bumper edge.
  const half=[[0,2.162],[.26,2.147],[.43,2.117],[.63,2.057],[.78,1.987],[.88,1.923],[.94,1.855],[.984,1.770]];
  const outline=[...half.slice(1).reverse().map(([x,z])=>[-x,z]),...half];
  const curve=new T.SplineCurve(outline.map(([x,z])=>new T.Vector2(x,z)));
  const [front,back]=[[],[]];
  for(const {x,y:z} of curve.getPoints(46)){
    const outer=T.MathUtils.smoothstep(Math.abs(x),.64,.984);
    const roll=track?.086*T.MathUtils.smoothstep(Math.abs(x),.755,.965):0;
    const shoulder=track?.019*(T.MathUtils.smoothstep(Math.abs(x),.69,.852)-T.MathUtils.smoothstep(Math.abs(x),.905,.984)):0;
    const projection=(track?.059:.034)*(1-.92*outer)+shoulder;
    const reach=z+projection, depth=(.29-.153*outer)*(1-.98*T.MathUtils.smoothstep(Math.abs(x),.966,.987));
    const lipY=.075-.003*outer+roll, lipX=x-Math.sign(x)*roll*.22;
    const thickness=(.019-.013*outer)*(1-.90*T.MathUtils.smoothstep(Math.abs(x),.965,.988));
    front.push([
      [lipX,lipY-.002,reach-.005],[lipX,lipY-.004,reach],
      [lipX,lipY-thickness+.003,reach],[lipX,lipY-thickness,reach-.005],
    ]);
    back.push([
      [x,lipY-thickness+.014,reach-depth],[x,lipY+.014,reach-depth],
    ]);
  }
  const shell=front.map((slice,i)=>[back[i][1],...slice,back[i][0]]);
  const parts=[
    pack(skinnedRows(shell,true,true),carbon,3),
    pack(skinnedRows(front.map(row=>[row[1],row[2]].map(([x,y,z])=>[x,y,z+.0004])),false,true),carbonEdge,3),
  ];
  for(const side of [-1,1]){
    parts.push(pack(bolt(.007,.003).translate(.61*side,.080,2.042),steel,3));
    parts.push(pack(bolt(.006,.003).translate(.83*side,.078,1.953),steel,3));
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

function rearSlope(side,x) {
  return side*.31*x;
}

function pipeMouth(center,outline) {
  const [x0,y0,z0]=center, side=Math.sign(x0);
  const cross=(size,z)=>outline.map(([x,y])=>[x0+x*size,y0+(y-side*x*.09)*size,z0+z+rearSlope(side,x*size)]);
  return [
    pack(skinnedRows([cross(.96,.102),cross(1,.033),cross(1,.007),cross(.98,.002)],true),pipeMetal,0),
    pack(skinnedRows([cross(.98,.002),cross(.94,0),cross(.84,0),cross(.79,.003),cross(.76,.011)],true),pipeLip,0),
    pack(skinnedRows([cross(.76,.011),cross(.73,.027),cross(.68,.036),cross(.005,.044)],true),hollow,0),
  ];
}

function pipeMount(centers,outline,width,height,radius) {
  const [x,y,z]=centers[0].map((_,axis)=>centers.reduce((sum,center)=>sum+center[axis],0)/centers.length);
  const side=Math.sign(x), face=z+.034;
  const panel=path(outletOutline(width,height,radius));
  for(const [tipX,tipY] of centers){
    const hole=path(outline.map(([u,v])=>[tipX-x+u*1.013,tipY-y+(v-side*u*.09)*1.013]));
    panel.holes.push(hole);
  }
  const socket=new T.ExtrudeGeometry(panel,{depth:.045,bevelEnabled:true,bevelSegments:1,bevelThickness:.005,bevelSize:.005});
  socket.applyMatrix4(new T.Matrix4().set(1,0,0,x, -side*.085,1,0,y, side*.31,0,1,face, 0,0,0,1));
  return pack(socket,surround,0);
}

function pipeSet(id) {
  const square=id==='quad', big=id==='center';
  const outline=outletOutline(big?.140:square?.049:.071,big?.054:square?.025:.061,square?.006:0);
  const ports=exits[id];
  const mounts=square?[ports.slice(0,2),ports.slice(2)]:ports.map(point=>[point]);
  const parts=mounts.map(centers=>pipeMount(centers,outline,big?.158:square?.116:.084,big?.074:square?.040:.072,square?.012:0));
  for(const center of ports)parts.push(...pipeMouth(center,outline));
  return join(parts);
}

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
  if(!player||car!==STYLE_CAR)return null;
  const style=Object.fromEntries(['wheelShape','splitter','exhaust','height','glass'].map(group=>[group,styleChoice(group,loadout[group])]));
  const {wheelShape,splitter,exhaust,glass}=style;
  if(Object.values(style).every(id=>id==='stock'))return null;
  const depth=styleDepth[style.height], relief=Math.max(0,depth-.012);
  return {
    exits:exits[exhaust],depth,
    fitBody(master,body,finish,glassMaterials){
      if(splitter!=='stock'||exhaust!=='stock'||depth){
        findPieces(master);
        body.traverse(mesh=>{
          const {geometry}=mesh;
          if(!geometry?.hasAttribute('carPart')||mesh.parent!==body)return;
          const {position,carPart}=geometry.attributes, trim=mesh.material===finish;
          const replaceBlade=trim&&splitter!=='stock', replacePipes=trim&&exhaust!=='stock';
          if(!replaceBlade&&!replacePipes&&(!relief||mesh.material.name!=='Paint'&&!trim))return;
          const pipe=i=>Math.abs(position.getX(i))<.120&&position.getY(i)>.347&&position.getY(i)<.452&&position.getZ(i)<-1.888;
          mesh.geometry=cached(master,`${geometry.id}/${replaceBlade}/${replacePipes}/${style.height}`,()=>{
            const next=withoutTriangles(geometry,(a,b,c)=>
              replaceBlade&&carPart.getX(a)===3 || replacePipes&&pipe(a)&&pipe(b)&&pipe(c));
            if(relief && (mesh.material.name==='Paint'||trim)){
              const p=next.attributes.position;
              for(let i=0;i<p.count;i++){
                const x=Math.abs(p.getX(i)),y=p.getY(i),z=p.getZ(i);
                if(x<.68||y<.34||y>.80)continue;
                const axle=master.wheels[z>0?0:2].position, r=axle.y;
                const arch=1-T.MathUtils.smoothstep(Math.abs(Math.hypot(y-r,z-axle.z)-r),.034,.153);
                const edge=T.MathUtils.smoothstep(x,.68,.88)*T.MathUtils.smoothstep(y,r-.008,r+.060);
                p.setY(i,y+relief*arch*edge);
              }
              next.computeBoundingBox();
            }
            return next;
          });
        });
      }
      for(const [name,id,make] of [['StyleSplitter',splitter,frontBlade],['StyleExhaust',exhaust,pipeSet]]){
        if(id==='stock')continue;
        const mesh=new T.Mesh(cached(master,name+id,()=>make(id)),finish);
        mesh.name=name;
        body.add(mesh);
      }
      if(glass!=='stock')body.traverse(mesh=>{
        if(mesh.material?.name!=='Glass')return;
        const [color,specularColor,opacity]=glassFinishes[glass], original=mesh.material;
        mesh.material=new TintedGlass({name:'Glass',color,specularColor,opacity,transparent:true,side:original.side,
          depthWrite:original.depthWrite,roughness:.19,metalness:0,ior:1.46,specularIntensity:1,
          clearcoat:.78,clearcoatRoughness:.135});
        glassMaterials.add(mesh.material);
      });
    },
    fitWheel(master,wheel,i,finish) {
      if(wheelShape==='stock')return wheel;
      const source=master.wheels[i], {position:p,color_1:surface}=source.geometry.attributes;
      const side=Math.sign(source.position.x), radius=source.position.y;
      const remove=n=>surface.getW(n)>.5;
      wheel.geometry=cached(master,'tyre'+i,()=>withoutTriangles(source.geometry,(a,b,c)=>remove(a)&&remove(b)&&remove(c)));
      const rim=new T.Mesh(cached(master,wheelShape+i,()=>{
        let outer=0;
        for(let n=0;n<p.count;n++)if(remove(n))outer=Math.max(outer,p.getX(n)*side);
        return wheelFace(wheelShape,radius,outer-.003,side);
      }),finish);
      rim.name='StyleRim';
      const hub=new T.Group().add(wheel,rim);
      return hub;
    },
  };
}
