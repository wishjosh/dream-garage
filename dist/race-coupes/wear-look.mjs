// Dirt, scratches, dents and hanging pieces, drawn on the existing car meshes.
// One small picture is shared by every car. There are no extra meshes, draw calls or model files:
// the shader reads the condition, moves the struck vertices and paints the marks in car space.
import * as T from '../vendor/three.module.js';
import {LOOSE,PIECES} from '../car-condition.mjs?v=canyon-impact-1';

const SIZE=256;
let sheet;
// Red: clouds. Green: drops, each with the wear at which it appears. Blue: long scratches. Alpha: fine grain.
export function drawWearSheet(){
  let seed=20261225;
  const random=()=>{seed=Math.imul(seed^seed>>>15,seed|1);seed^=seed+Math.imul(seed^seed>>>7,seed|61);return ((seed^seed>>>14)>>>0)/4294967296;};
  const data=new Uint8Array(SIZE*SIZE*4),clouds=new Float32Array(SIZE*SIZE),grain=new Float32Array(SIZE*SIZE);
  const ease=t=>t*t*(3-2*t);
  function octave(target,cells,weight){
    const lattice=Float32Array.from({length:cells*cells},random),step=cells/SIZE;
    for(let y=0;y<SIZE;y++){
      const v=y*step,j=Math.floor(v),t=ease(v-j),a=j*cells,b=(j+1)%cells*cells;
      for(let x=0;x<SIZE;x++){
        const u=x*step,i=Math.floor(u),s=ease(u-i),k=(i+1)%cells;
        const top=lattice[a+i]+(lattice[a+k]-lattice[a+i])*s,low=lattice[b+i]+(lattice[b+k]-lattice[b+i])*s;
        target[y*SIZE+x]+=weight*(top+(low-top)*t);
      }
    }
  }
  for(const [cells,weight] of [[4,.42],[8,.27],[16,.17],[32,.09],[64,.05]])octave(clouds,cells,weight);
  for(const [cells,weight] of [[64,.6],[128,.4]])octave(grain,cells,weight);
  const spread=values=>{
    let low=9,high=-9;
    for(const v of values){low=Math.min(low,v);high=Math.max(high,v);}
    return v=>Math.round(255*(v-low)/(high-low));
  };
  const cloud=spread(clouds),fine=spread(grain);
  for(let i=0;i<clouds.length;i++){data[i*4]=cloud(clouds[i]);data[i*4+3]=fine(grain[i]);}
  const put=(x,y,channel,value)=>{
    const i=((y&SIZE-1)*SIZE+(x&SIZE-1))*4+channel;
    data[i]=Math.max(data[i],value);
  };
  for(let n=0;n<420;n++){
    const cx=random()*SIZE,cy=random()*SIZE,r=.8+4.6*random()**5,level=70+185*random(),tall=1+.7*random();
    for(let y=-9;y<=9;y++)for(let x=-6;x<=6;x++){
      const d=Math.hypot(x,y/tall)-r;
      if(d<1)put(Math.floor(cx)+x,Math.floor(cy)+y,1,level*Math.min(1,1-d));
    }
  }
  for(let n=0;n<190;n++){
    const length=12+150*random()**2,level=60+195*random(),slope=(random()-.5)*.10;
    let x=random()*SIZE,y=random()*SIZE;
    for(let i=0;i<length;i++){
      const taper=Math.min(1,i/6,(length-i)/14),part=y-Math.floor(y);
      put(Math.floor(x),Math.floor(y),2,level*taper*(1-part));put(Math.floor(x),Math.floor(y)+1,2,level*taper*part);
      x++;y+=slope;
    }
  }
  return data;
}
function wearSheet(){
  if(sheet)return sheet;
  sheet=new T.DataTexture(drawWearSheet(),SIZE,SIZE,T.RGBAFormat);
  sheet.wrapS=sheet.wrapT=T.RepeatWrapping;
  sheet.magFilter=T.LinearFilter;sheet.minFilter=T.LinearMipmapLinearFilter;
  sheet.generateMipmaps=true;sheet.anisotropy=4;sheet.needsUpdate=true;
  return sheet;
}

// Mirrors and the front splitter are separate shells inside the body mesh. Find them by shape once per
// model and number their vertices, so the shader can move a piece without cutting the model.
const BODY=0,PART={mirrorL:1,mirrorR:2,splitter:3},WHEEL=4,WING=5;
const fitted=new WeakMap();
function shells(meshes){
  const parent=[],ids=new Map(),points=[];
  const find=i=>{while(parent[i]!==i)i=parent[i]=parent[parent[i]];return i;};
  const lists=meshes.map(mesh=>{
    const {position:p}=mesh.geometry.attributes,index=mesh.geometry.index;
    const list=new Int32Array(p.count);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const key=(Math.round(x*2000)+8000)*2.56e8+(Math.round(y*2000)+8000)*16000+Math.round(z*2000)+8000;
      let id=ids.get(key);
      if(id===undefined){ids.set(key,id=parent.length);parent.push(id);points.push(x,y,z);}
      list[i]=id;
    }
    for(let i=0;i<index.count;i+=3){
      const a=find(list[index.getX(i)]);
      parent[find(list[index.getX(i+1)])]=a;
      parent[find(list[index.getX(i+2)])]=find(a);
    }
    return list;
  });
  const boxes=new Map();
  for(let i=0;i<parent.length;i++){
    const root=find(i);
    if(!boxes.has(root))boxes.set(root,new T.Box3());
    boxes.get(root).expandByPoint(new T.Vector3(points[i*3],points[i*3+1],points[i*3+2]));
  }
  return {lists,find,boxes};
}
export function findPieces(master){
  if(fitted.has(master))return fitted.get(master);
  const {body}=master,meshes=(body.isMesh?[body]:body.children).filter(m=>m.isMesh&&m.name!=='StockWing');
  const {lists,find,boxes}=shells(meshes),size=new T.Vector3(),pieces={},tags=new Map();
  // The splitter is the lowest wide blade. The slats of a grille above it stay with the body.
  let blade;
  for(const [root,box] of boxes){
    box.getSize(size);
    if(size.x>1.6&&box.max.y<.15&&box.max.z>1.95&&box.min.z>1.35&&(!blade||box.min.y<blade.box.min.y))blade={root,box};
  }
  if(blade){
    pieces.splitter=blade.box.clone();tags.set(blade.root,PART.splitter);
    // Upright vanes that stand on the blade go with it. Without it they would float in front of the nose.
    const {min,max}=blade.box;
    for(const [root,box] of boxes){
      box.getSize(size);
      if(tags.has(root)||size.x>.5||size.y<.08||size.y>.40||box.min.y>max.y+.03)continue;
      // The dark plates behind the outer intakes reach down as far, but they belong to the body.
      if(Math.min(Math.abs(box.min.x),Math.abs(box.max.x))>.35||box.min.z<min.z||box.max.z>max.z||box.max.z<1.9)continue;
      tags.set(root,PART.splitter);pieces.splitter.union(box);
    }
  }
  for(const [name,sign] of [['mirrorL',1],['mirrorR',-1]]){
    let shell=null;
    for(const box of boxes.values()){
      box.getSize(size);
      const inner=Math.min(box.min.x*sign,box.max.x*sign),outer=Math.max(box.min.x*sign,box.max.x*sign);
      if(inner<.55||outer<.84||size.x<.14||size.y<.05||size.y>.26||size.z<.07||size.z>.34)continue;
      // The cabin of a long-nosed car sits far back, and its mirrors with it.
      if(box.min.y<.68||box.min.z<-.80||box.max.z>1.1)continue;
      if(!shell||box.min.y>shell.min.y)shell=box;
    }
    if(!shell)continue;
    // Its glass, backing plate and arm sit against the housing.
    const reach=shell.clone();reach.min.y-=.12;reach.expandByVector(new T.Vector3(.04,.02,.09));
    const whole=shell.clone();
    for(const [root,box] of boxes)if(!tags.has(root)&&reach.containsBox(box)){tags.set(root,PART[name]);whole.union(box);}
    pieces[name]=whole;
  }
  meshes.forEach((mesh,m)=>{
    const part=new Float32Array(lists[m].length);
    for(let i=0;i<part.length;i++)part[i]=tags.get(find(lists[m][i]))??BODY;
    mesh.geometry.setAttribute('carPart',new T.BufferAttribute(part,1));
  });
  const all=(root,value)=>root?.traverse(mesh=>{
    if(mesh.isMesh)mesh.geometry.setAttribute('carPart',new T.BufferAttribute(new Float32Array(mesh.geometry.attributes.position.count).fill(value),1));
  });
  for(const wheel of master.wheels)all(wheel,WHEEL);
  all(body.getObjectByName('StockWing'),WING);
  const shell=new T.Box3();
  for(const mesh of meshes)if(mesh.material.name==='Paint'){mesh.geometry.computeBoundingBox();shell.union(mesh.geometry.boundingBox);}
  const front=master.wheels[0].position,back=master.wheels[2].position;
  // The tail bumper parts from the body just below the lamps.
  const lamps=new T.Box3();
  let inner=9;
  for(const mesh of meshes)if(mesh.material.name==='Tail'){
    mesh.geometry.computeBoundingBox();lamps.union(mesh.geometry.boundingBox);
    const {position:p}=mesh.geometry.attributes;
    for(let i=0;i<p.count;i++)inner=Math.min(inner,Math.abs(p.getX(i)));
  }
  const upright=lamps.min.y<.4;
  const fit={pieces,seam:upright?new T.Vector2(.52,inner):new T.Vector2(Math.min(.54,lamps.min.y-.03),9),
    // Where the nose starts and ends, then the tail. Both stay clear of the turning wheels.
    ends:new T.Vector4(front.z+front.y+.05,shell.max.z,back.z-back.y-.05,shell.min.z),
    doors:new T.Vector2(back.z+back.y+.06,front.z-front.y-.10),
    axles:new T.Vector3(front.z,back.z,(front.y+back.y)/2)};
  fitted.set(master,fit);
  return fit;
}

// carBroken holds what only a wreck shows: the right corner of the tail pushed in, the tail bumper
// hanging by its right end, the right lamp out, and the nose given way.
const zones=`
  uniform vec4 carHarm,carEnds,carBroken; uniform vec2 carSeam;
  float ramp(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
  float noseOf(float z){return clamp((z-carEnds.x)/(carEnds.y-carEnds.x),0.,1.);}
  float tailOf(float z){return clamp((carEnds.z-z)/(carEnds.z-carEnds.w),0.,1.);}
  // How far the bumper has swung away from the body at this width. Between upright lamps it is only
  // the panel in the middle, so the lamps themselves stay straight.
  float slack(vec3 p){return carBroken.y*ramp(0.,.75,tailOf(p.z))*clamp((p.x+.62)/1.5,0.,1.)*(1.-ramp(carSeam.y-.05,carSeam.y,p.x));}`;
const lampOut=`
  float lampOut(vec3 p){return carBroken.z*step(p.x,-.13+.05*sin(p.y*70.)+.03*sin(p.y*210.+1.));}`;
// A push from the original position only, so split vertices stay together. Its slope is below one:
// panels crumple without turning inside out, and the lamps and trim travel with the metal around them.
const vertexPars=`
  attribute float carPart;
  uniform vec2 carDoors; uniform mat4 loosePieces[3];
  varying vec3 wearPoint,wearNormal; varying float wearTag;
  ${zones}
  vec3 dentShell(vec3 p){
    float nose=smoothstep(0.,1.,noseOf(p.z)),tail=smoothstep(0.,1.,tailOf(p.z));
    float low=1.-smoothstep(.30,.64,p.y);
    // The nose gives way at its left corner and the tail at its right one, as one broad bend each.
    float f=smoothstep(.22,1.,carHarm.x),r=smoothstep(.22,1.,carHarm.y);
    vec3 q=p;
    q.z+=tail*r*(.020+.150*smoothstep(.10,-.95,p.x)*(.6+.4*low))-nose*f*(.025+.165*smoothstep(-.10,.95,p.x)*(.6+.4*low));
    q.y+=(tail*r*smoothstep(.15,-.8,p.x)-nose*f*smoothstep(-.05,.8,p.x)*.6)*.030*(1.-low);
    // One side of the bumper comes off its clips.
    float sag=nose*smoothstep(.40,1.,carHarm.x)*smoothstep(.75,-.9,p.x)*.8+tail*smoothstep(.40,1.,carHarm.y)*smoothstep(-.75,.9,p.x);
    q.y=max(q.y-sag*low*.135,min(p.y,.022));
    float flank=p.x>0. ? carHarm.z : carHarm.w;
    float door=smoothstep(carDoors.x,carDoors.x+.30,p.z)*(1.-smoothstep(carDoors.y-.30,carDoors.y,p.z));
    float skin=smoothstep(.70,.97,abs(p.x))*smoothstep(.10,.28,p.y)*(1.-smoothstep(.66,.84,p.y));
    q.x-=sign(p.x)*door*skin*smoothstep(.25,1.,flank)*(.015+.075*(.5+.5*cos(p.z*3.4-.6)));
    if(carBroken.x+carBroken.y+carBroken.w<=0.)return q;
    // A wreck has another outline. The corner of the boot is pushed in and down, and the lid buckles
    // beside it. Over the wheels only what lies above the tyre moves.
    float high=ramp(.62,.80,p.y),lid=high*(1.-ramp(.95,1.22,p.y));
    float back=mix(tail,ramp(carEnds.z+.20,carEnds.w+.08,p.z),high)*carBroken.x;
    float corner=back*ramp(-.12,-.88,p.x)*(1.-ramp(.95,1.25,p.y));
    q.z+=corner*.20;
    q.x+=corner*.15*ramp(-.40,-.95,p.x);
    q.y+=back*lid*.075*ramp(.45,-.10,p.x)*ramp(-.62,-.22,p.x)-corner*.16*ramp(.50,.78,p.y);
    // The bumper hangs by its right end. Its left end swings out and drags on the road.
    float loose=slack(p)*(1.-ramp(carSeam.x-.075,carSeam.x,p.y));
    q.x+=loose*.08*ramp(.30,.95,p.x);q.z-=loose*.15;
    q.y=max(q.y-loose*.22,min(p.y,.022));
    // The bonnet rises in a shallow ridge, and the front bumper drops at the right.
    float bonnet=ramp(.95,1.40,p.z)*(1.-ramp(1.50,1.95,p.z))*(1.-ramp(.38,.78,abs(p.x-.08)))*ramp(.48,.62,p.y);
    q.y+=carBroken.w*.085*bonnet;
    q.y=max(q.y-carBroken.w*nose*low*.09*ramp(.7,-.9,p.x),min(p.y,.022));
    // The broken corner sits lower.
    q.y+=.028*max(carBroken.x,carBroken.y)*p.x*ramp(.12,.40,p.y);
    return q;
  }`;
// The light has to follow the new shape, so the surface is felt out a centimetre to each side.
const vertexTurn=`#include <beginnormal_vertex>
  if(carPart<3.5&&carHarm.x+carHarm.y+carHarm.z+carHarm.w>0.){
    vec3 along=normalize(abs(objectNormal.y)<.9 ? cross(objectNormal,vec3(0.,1.,0.)) : cross(objectNormal,vec3(1.,0.,0.)));
    vec3 across=cross(objectNormal,along),here=dentShell(position);
    vec3 turned=cross(dentShell(position+along*.01)-here,dentShell(position+across*.01)-here);
    if(dot(turned,turned)>1e-12)objectNormal=normalize(turned);
  }`;
const vertexMain=`#include <begin_vertex>
  wearPoint=position; wearNormal=normal; wearTag=carPart;
  if(carPart<3.5)transformed=dentShell(transformed);
  if(carPart>.5&&carPart<3.5)transformed=(loosePieces[int(carPart+.5)-1]*vec4(transformed,1.)).xyz;`;

const fragmentPars=`
  uniform mat3 normalMatrix;
  uniform float carWear; uniform vec3 carSoil,carPipes,carAxles; uniform sampler2D wearMap;
  uniform int carTipCount; uniform vec3 carTips[4];
  varying vec3 wearPoint,wearNormal; varying float wearTag;
  ${zones}
  ${lampOut}
  // How hard this spot was struck, 0-1. The flanks reach round the corners, where they show from behind.
  float struckAt(vec3 p){
    float flank=p.x>0. ? carHarm.z : carHarm.w,wide=abs(p.x);
    if(wearTag>4.5)return carHarm.y*.8*smoothstep(.15,.75,wide);
    if(wearTag>3.5)return 0.;
    if(wearTag>2.5)return carHarm.x;
    if(wearTag>.5)return flank;
    float nose=noseOf(p.z),tail=tailOf(p.z);
    float ends=max(carHarm.x*smoothstep(.05,.75,nose),carHarm.y*smoothstep(.05,.6,tail));
    float corner=max(smoothstep(.77,.95,wide),smoothstep(.42,.86,wide)*smoothstep(.35,.9,max(nose,tail)));
    return max(ends,flank*corner)*(1.-smoothstep(.80,1.04,p.y));
  }
  // A panel pushed in like a shallow pyramid: a few broad flat faces that meet in sharp folds.
  // Slope in xyz, and in w the thin line where two faces meet.
  vec4 pressed(vec3 p,vec3 at,vec3 size){
    vec3 d=(p-at)/size;
    vec3 a=vec3(.35,.93,.42),b=vec3(-.30,-.55,.95),c=vec3(.95,-.28,.12);
    vec3 m=vec3(dot(d,a),dot(d,b),dot(d,c)),n=abs(m);
    float top=max(n.x,max(n.y,n.z)),second=max(min(n.x,n.y),min(max(n.x,n.y),n.z)),inside=1.-smoothstep(.97,1.,top);
    vec3 face=n.x>=top ? a*sign(m.x) : n.y>=top ? b*sign(m.y) : c*sign(m.z);
    return vec4(face*inside,max(1.-smoothstep(.0,.045,top-second),1.-smoothstep(.0,.05,abs(top-.97)))*step(top,1.03));
  }
  vec4 foldAt(vec3 p){
    float s=sign(p.x);
    // Each side has its own places, so the two sides never mirror each other.
    vec4 h=pressed(p,vec3(s*.86,.47+.08*s,.30*s+.14),vec3(.60,.24,.52));
    h+=pressed(p,vec3(s*.86,.60-.05*s,-.78-.16*s),vec3(.60,.17,.34))*.8;
    h+=pressed(p,vec3(.52,.50,carEnds.y-.18),vec3(.50,.26,.60));
    h+=pressed(p,vec3(-.46,.55,carEnds.w+.10),vec3(.44,.22,.60));
    return h;
  }
  vec2 wearSpot(vec3 p,vec3 f){return f.x>max(f.y,f.z) ? p.zy : f.y>f.z ? p.zx : p.xy;}
  // Each layer covers the ones before it. The colour is weighted by its cover until the end.
  void layer(inout vec4 veil,vec3 tint,float cover){veil=mix(veil,vec4(tint,1.),clamp(cover,0.,1.));}
  // Dirt thrown by a wheel: long drops that point away from it, thick close by and fine further out.
  // q is measured from the wheel, along the throw in x.
  float thrown(vec2 q,float amount){
    float r=length(q),a=atan(q.y,q.x)+step(0.,wearPoint.x)*.31;
    float big=texture2D(wearMap,vec2(r*.26+.11,a*1.7+.37)).g,small=texture2D(wearMap,vec2(r*.52+.63,a*3.6+.19)).g;
    float gate=1.02-.94*amount;
    return max(smoothstep(gate,gate+.16,big),smoothstep(gate+.02,gate+.18,small));
  }
  // Everything on top of the finish: colour without light, and how much of the finish it hides.
  vec4 wornSkin(vec3 pigment){
    vec3 p=wearPoint,f=abs(normalize(wearNormal));
    vec2 spot=wearSpot(p,f);
    vec4 wide=texture2D(wearMap,spot*.45+.13),fine=texture2D(wearMap,spot*1.25+.4);
    vec4 veil=vec4(0.);
    vec3 dark=vec3(.016,.015,.015),grey=vec3(dot(carSoil,vec3(.3,.5,.2)));
    float level=dot(pigment,vec3(.213,.715,.072)),pale=smoothstep(.30,.60,level),trim=BARE_TRIM*(1.-smoothstep(.04,.11,level));
    // Dry dust shows as beige on a strong colour and as tan on white. Wet earth is dark on both.
    vec3 dust=mix(mix(grey,carSoil,.36)*vec3(10.6,11.1,10.2),mix(grey,carSoil,.95)*3.2,smoothstep(.12,.45,min(pigment.r,min(pigment.g,pigment.b)))),earth=carSoil*.62;
    if(wearTag>3.5&&wearTag<4.5){
      // Brake dust bakes onto the rim, darkest near the hub. The tyre wall only picks up dry earth.
      float r=length(p.yz)/carAxles.z,rim=1.-smoothstep(.72,.78,r);
      layer(veil,vec3(.030,.017,.010),rim*carWear*(.50+.45*wide.r)*mix(1.,.72,smoothstep(.25,.7,r)));
      layer(veil,mix(grey,carSoil,.12)*.8,(1.-rim)*carWear*(.05+.45*fine.r*fine.r));
      return veil;
    }
    float nose=noseOf(p.z),tail=tailOf(p.z),side=smoothstep(.66,.90,abs(p.x));
    float skin=max(side,max(smoothstep(0.,.25,nose),smoothstep(0.,.25,tail)));
    if(wearTag>4.5)skin=nose=tail=0.;
    if(carWear>0.){
      float height=p.y+(wide.r-.5)*.30+(fine.r-.5)*.12,old=sqrt(carWear);
      // Rubber and bare plastic hold only a greyish bloom.
      dust=mix(dust,grey,trim);
      // Road film climbs from the sills. The tail, in the dirty air, gets the most, and rain has run through it.
      float top=mix(.22,.44,carWear)+tail*mix(.36,.52,carWear);
      float run_=texture2D(wearMap,vec2(p.y*.30+.2,p.x*.85)).b*tail;
      float film=skin*(1.-smoothstep(top*.35,top+.16,height))*(.50+.50*smoothstep(.25,.75,fine.r*.6+wide.r*.4))*(1.-.55*run_);
      // Each tyre throws earth over the panel behind it, and both rear tyres over the tail.
      vec2 behind=(carAxles.xy-carAxles.z*.55)-p.z;
      vec2 fan=smoothstep(-.10,.06,behind)*exp(-1.5*max(behind,0.));
      float reach=side*max(fan.x,fan.y)*(1.-smoothstep(.16,.42+.42*carWear,height));
      layer(veil,dust,max(film*.92,reach*.88)*pow(carWear,.38)*mix(1.,.36,trim));
      vec2 from=vec2((fan.x>fan.y ? carAxles.x : carAxles.y)-p.z,p.y+.05);
      float drops=side*max(fan.x,fan.y)*thrown(from,old*(1.-smoothstep(.30,1.0,p.y))*(.60+.40*max(fan.x,fan.y)));
      float wake=tail*(1.-side*.6)*thrown(vec2(p.y+.12,abs(p.x)-.70),old*(1.-smoothstep(.25,1.15,p.y)));
      layer(veil,mix(earth,dust,trim),.90*max(drops,wake)*mix(1.,.5,trim));
      // A thin film everywhere else keeps the pigment's own hue.
      layer(veil,mix(dust,pigment*.55,.7),.16*carWear*(.4+wide.r)*(1.-veil.a));
      // Soot around the tail pipes.
      vec2 pipe=vec2(abs(p.x)-carPipes.x,p.y-carPipes.y-.10);
      float gap=carTipCount==0?dot(pipe,pipe):99.;
      for(int i=0;i<4;i++){
        if(i>=carTipCount)break;
        vec2 d=(p-carTips[i]).xy-vec2(0.,.10);
        gap=min(gap,dot(d,d));
      }
      layer(veil,dark,.85*old*tail*exp(-gap*mix(30.,13.,carWear))*(.45+.7*wide.r));
      // Tyre rubber from close racing, and stone chips on everything that faces the road ahead.
      vec2 run=f.z>max(f.x,f.y) ? p.xy : f.x>f.y ? p.zy : p.zx;
      float rubbed=texture2D(wearMap,run*vec2(.20,.62)+.31).b;
      float gate=1.02-.46*carWear*max(nose,.75*side*(1.-smoothstep(.62,.82,p.y)));
      layer(veil,dark,.60*smoothstep(gate,gate+.30,rubbed));
      float chips=texture2D(wearMap,spot*2.7+.71).g;
      gate=1.02-.45*carWear*nose*smoothstep(-.1,.4,normalize(wearNormal).z);
      layer(veil,mix(vec3(.30,.28,.25),vec3(.07),pale),.8*(1.-trim)*smoothstep(gate,gate+.08,chips));
      // Paint rubs through first on sharp edges. Drop the detail once it is finer than a pixel.
      float step_=length(fwidth(p)),bend=length(fwidth(normalize(wearNormal)))/max(step_,.0003);
      float ridge=smoothstep(9.,34.,bend)*(1.-smoothstep(.005,.016,step_))*smoothstep(.62-.30*carWear,.80-.30*carWear,fine.a);
      layer(veil,mix(vec3(.40,.38,.35),vec3(.13),pale),.60*carWear*ridge*max(skin,.4)*(1.-.7*trim));
    }
    if(carHarm.x+carHarm.y+carHarm.z+carHarm.w>0.){
      float harm=struckAt(p);
      // Marks run along the flanks, and at a slant over the ends where cars meet at an angle.
      bool flank=f.x>.80||nose+tail<.12;
      vec2 run=flank ? p.zy : vec2(p.x*.93+p.y*.37,p.y*.93-p.x*.37*sign(p.x));
      vec4 drag=texture2D(wearMap,run*vec2(.24,1.15)+.07);
      float lines=texture2D(wearMap,run*vec2(.42,1.35)+.55).b;
      // Light contact: rubbed bands made of many fine scratches, in primer grey and tyre black.
      float mark=drag.r*.70+lines*.30+fine.a*.09;
      float gate=mix(.64,.50,smoothstep(.02,.70,harm));
      vec3 scuff=mix(mix(mix(vec3(.58,.55,.51),vec3(.13,.125,.12),pale),vec3(.10),trim),dark*1.4,smoothstep(.50,.56,wide.r+.25*(fine.a-.5)));
      layer(veil,scuff,step(.02,harm)*(.60+.35*harm)*smoothstep(gate,gate+.09,mark)*(.55+.45*lines+.20*fine.a)*(1.-.4*trim));
      // A harder knock folds the panel. Soft shadow collects along the creases.
      float bent=smoothstep(.24,.90,harm);
      layer(veil,pigment*.16,.36*bent*min(foldAt(p).w,1.)*(1.-smoothstep(.006,.02,length(fwidth(p)))*.5));
      // The struck corners lose their paint in a few broad patches, down to dull dark metal.
      float corner=smoothstep(.45,.95,abs(p.x))*max(nose,tail)+side*.45;
      float torn=wide.r*.84+fine.r*.16+.16*corner;
      gate=mix(1.10,.73,smoothstep(.30,.95,harm));
      float inside=torn-gate;
      vec3 bare=mix(vec3(.36,.35,.34),mix(vec3(.135,.132,.138),vec3(.22),pale)+.16*lines,smoothstep(.012,.034,inside));
      layer(veil,bare,step(.30,harm)*(1.-.8*trim)*smoothstep(0.,.018,inside));
      // Where the bumper has come away there is a dark gap.
      if(wearTag<.5){
        float gap=slack(p)-.10,at=abs(p.y-carSeam.x+.037)-.031*min(gap*2.4,1.);
        layer(veil,vec3(.004),step(0.,gap)*(1.-smoothstep(0.,max(.002,fwidth(p.y)),at)));
      }
    }
    return veil;
  }`;
const dentNormal=`#include <normal_fragment_maps>
  if(carHarm.x+carHarm.y+carHarm.z+carHarm.w>0.){
    vec3 flat_=normalize(wearNormal);
    float dented=smoothstep(.20,.92,struckAt(wearPoint));
    vec3 slope=foldAt(wearPoint).xyz;
    slope-=flat_*dot(slope,flat_);
    normal=normalize(normal-normalMatrix*slope*dented*.36*faceDirection);
  }`;
// The marks take the light that reached the finish below them, and the game's own tone curve.
const overlay=`
  if(carWear+carHarm.x+carHarm.y+carHarm.z+carHarm.w>0.){
    vec4 veil=wornSkin(diffuseColor.rgb);
    veil.rgb/=max(veil.a,.001);
    const vec3 eye=vec3(.213,.715,.072);
    vec3 lit=veil.rgb*min(6.,dot(WEAR_LIGHT,eye)/max(.0025,dot(material.diffuseColor,eye)));
    vec4 clean=gl_FragColor;
    gl_FragColor.rgb=lit;
    #include <tonemapping_fragment>
    gl_FragColor=vec4(mix(clean.rgb,gl_FragColor.rgb,veil.a),clean.a);
  }
  #include <colorspace_fragment>`;
const glassPars=`
  uniform float carWear,carWiper; uniform vec3 carSoil; uniform sampler2D wearMap;
  varying vec3 wearPoint,wearNormal; varying float wearTag;
  ${zones}
  float dice(float n){return fract(sin(n*91.7)*437.6);}
  // Cracks spread from one blow like a web: straight spokes, joined by short chords. They never open a hole.
  float cracked(vec2 q,float reach){
    float r=length(q),wide=.0004+.20*(fwidth(q.x)+fwidth(q.y)),turn=atan(q.y,q.x)*2.0690+6.5;
    turn+=.22*sin(turn*2.1);
    float i=floor(turn),w=fract(turn)-.5,chord=r*cos(w*.483)*7.+dice(i)*.9;
    float spoke=(.5-abs(w))*.483*r,ring=abs(fract(chord)-.5)/7.;
    float long_=reach*(.55+.45*dice(w>0. ? i+1. : i)),there=step(.45,dice(i*3.+floor(chord)))*step(r,reach*.62);
    float line=max((1.-smoothstep(wide*.4,wide*1.6,spoke))*(1.-smoothstep(long_*.8,long_,r)),there*.7*(1.-smoothstep(wide*.4,wide*1.6,ring)));
    return max(line,.8*(1.-smoothstep(.008,.022,r)));
  }`;
const glassOverlay=`
  if(carWear+carHarm.x+carHarm.y+carHarm.z+carHarm.w>0.){
    vec3 p=wearPoint,n=normalize(wearNormal);
    float light=min(6.,dot(totalDiffuse,vec3(.213,.715,.072))/max(.0025,dot(material.diffuseColor,vec3(.213,.715,.072))));
    vec4 wide=texture2D(wearMap,vec2(p.x+p.z,p.y)*.6);
    float back=smoothstep(.1,.6,-n.z)*step(p.z,-1.2);
    // The rear wiper keeps an arc of the window clear.
    float swept=length(vec2(p.x*.86,p.y-carWiper));
    float wiped=back*step(.1,carWiper)*(1.-smoothstep(.335,.375,swept));
    float low=1.-smoothstep(.72,1.02,p.y+.10*(wide.r-.5));
    float film=(.05+.20*low+back*.15)*(1.-.92*wiped);
    film*=pow(carWear,.8)*(.35+.9*wide.r);
    float front=smoothstep(.40,.8,n.y+n.z)*step(0.,p.z),flank=p.x>0. ? carHarm.z : carHarm.w;
    float crack=0.;
    if(carHarm.x>.70)crack=front*cracked(vec2(p.x-.40,(p.z-.86)*1.15),.34*smoothstep(.70,1.,carHarm.x));
    if(flank>.80)crack=max(crack,step(.6,abs(n.x))*cracked(vec2(p.z-.12,p.y-.94),.30*smoothstep(.80,1.,flank)));
    vec3 lit=mix(mix(carSoil*1.6,vec3(.11,.10,.09),.65),vec3(.42,.47,.50),crack)*max(light,.30*crack);
    vec4 clean=gl_FragColor;
    gl_FragColor.rgb=lit;
    #include <tonemapping_fragment>
    lit=gl_FragColor.rgb;gl_FragColor=clean;
    float cover=max(film,.34*crack);
    gl_FragColor.rgb=mix(gl_FragColor.rgb,lit,cover/max(.001,cover+gl_FragColor.a*(1.-cover)));
    gl_FragColor.a+=cover*(1.-gl_FragColor.a);
  }
  #include <colorspace_fragment>`;

// A separate garage program. Race materials keep the original shader and perform no wash sampling.
const washVertex=`uniform mat4 washFrame; varying vec3 washPoint;\n`;
const washFragment=`
  varying vec3 washPoint;
  uniform highp sampler3D washMap;
  uniform vec3 washMin,washSpan;
  uniform float washSweep;
  float mudHere(){
    return texture(washMap,(washPoint-washMin)/washSpan).r;
  }
  float washLight(){
    float where=(washPoint.z+.32*washPoint.x-washMin.z)/washSpan.z;
    vec3 p=(washPoint-washMin)/washSpan;
    vec2 glintA=abs(p.xz-vec2(.29,.69)),glintB=abs(p.xz-vec2(.68,.32));
    float sparkA=exp(-105.*min(glintA.x+glintA.y*.24,glintA.y+glintA.x*.28));
    float sparkB=exp(-110.*min(glintB.x+glintB.y*.25,glintB.y+glintB.x*.28));
    float bright=.24+.6*max(sparkA,sparkB)*smoothstep(.38,.65,p.y);
    return bright*exp(-pow((where-washSweep)*19.,2.));
  }
`;
const localWear = code => code.replace(/\bcarWear\b/g,'panelWear');

function wrap(material,kind,uniforms,wash){
  if(wash && kind==='paint')material.userData.washPaint=true;
  const {onBeforeCompile}=material,key=material.customProgramCacheKey();
  material.onBeforeCompile=function(shader,renderer){
    onBeforeCompile.call(this,shader,renderer);
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=vertexPars+'\n'+shader.vertexShader.replace('#include <begin_vertex>',vertexMain);
    if(kind==='lamp'){
      // A broken lens keeps a few dull splinters and gives no light.
      if(shader.fragmentShader.includes('tailDistance'))shader.fragmentShader=zones+lampOut+'\n'+shader.fragmentShader
        .replace('#include <opaque_fragment>','outgoingLight=mix(outgoingLight,vec3(.020,.0012,.0016)*step(.35,fract(panel.x*7.3+panel.y*19.)),lampOut(panel));\n#include <opaque_fragment>');
      return;
    }
    shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>',vertexTurn);
    const glass=kind==='glass';
    shader.fragmentShader=(glass?glassPars:fragmentPars.replace('BARE_TRIM',kind==='paint'?'0.':'1.'))+'\n'+shader.fragmentShader
      .replace('#include <colorspace_fragment>',glass?glassOverlay:overlay.replace('WEAR_LIGHT',kind==='paint'?'dusted':'totalDiffuse'));
    if(!glass)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',dentNormal);
    if(kind==='skin')shader.fragmentShader=shader.fragmentShader.replace('*(inner*mix(','*(1.-lampOut(panel))*(inner*mix(');
    // Worn lacquer mirrors less of the surroundings.
    if(kind==='paint')shader.fragmentShader=shader.fragmentShader.replace('vec3 decalLight=','if(carWear>0.)coated=mix(coated,base,.45*carWear);\n        vec3 decalLight=');
    if(wash){
      const panelWear = kind==='paint'
        ? 'float panelWear=mudHere()*mix(.73,1.,carWear);\n'
        : 'float panelWear=0.;\n';
      const visibleMud = kind==='paint'
        ? `float grain = texture2D(wearMap, washPoint.yz*1.7+washPoint.x*.57).r;
           vec3 mud = mix(vec3(.115,.054,.024),vec3(.40,.255,.121),smoothstep(.18,.8,grain));
           gl_FragColor.rgb=mix(gl_FragColor.rgb,mud,panelWear*.91);\n`
        : '';
      Object.assign(shader.uniforms,wash);
      shader.vertexShader=washVertex+shader.vertexShader.replace('wearPoint=position;',
        'washPoint=(washFrame*modelMatrix*vec4(position,1.)).xyz; wearPoint=position;');
      shader.fragmentShader=washFragment+shader.fragmentShader
        .replace(/vec4 wornSkin\(vec3 pigment\)\{[\s\S]*?return veil;\n  \}/,code=>
          localWear(code).replace('vec3 p=',panelWear+'vec3 p='))
        .replace(/  if\(carWear\+carHarm[\s\S]*?#include <colorspace_fragment>/,code=>
          panelWear+localWear(code).replace('#include <colorspace_fragment>',
            visibleMud+'gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.),washLight());\n#include <colorspace_fragment>'))
        .replace('if(carWear>0.)coated=mix(coated,base,.45*carWear);',
          'coated=mix(coated,base,.45*mudHere());');
    }
  };
  material.customProgramCacheKey=()=>key+'|wear-'+kind+(wash?'|wash':'');
  return material;
}

// The right tail lamp goes out here. The left one always works, so the brakes can still be seen.
export const LAMP_BREAKS=.62;
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const pivot=new T.Vector3(),angles=new T.Euler(),turn=new T.Quaternion(),still=new T.Vector3(1,1,1);
const away=new T.Matrix4(),world=new T.Matrix4(),toCar=new T.Matrix4();
const about=(target,at,x,y,z,shift)=>{
  turn.setFromEuler(angles.set(x,y,z));
  target.compose(pivot.copy(at).applyQuaternion(turn).negate().add(at).add(shift??new T.Vector3()),turn,still);
  return target;
};

// Materials of one car share these uniforms, so its near and far models always look the same.
export function createWearLook({master,condition,soil,pipes,tips,wiper=0,paint,finish,lamp,wash}){
  const fit=findPieces(master),nothing=new T.Matrix4().makeScale(0,0,0);
  const pieces={...fit.pieces};
  const matrices=[0,1,2].map(()=>new T.Matrix4());
  const uniforms={carWear:{value:0},carHarm:{value:new T.Vector4()},carEnds:{value:fit.ends},carBroken:{value:new T.Vector4()},carSeam:{value:fit.seam},carDoors:{value:fit.doors},
    carAxles:{value:fit.axles},carPipes:{value:new T.Vector3(...pipes)},carTipCount:{value:tips?.length??0},
    carTips:{value:Array.from({length:4},(_,i)=>new T.Vector3(...tips?.[i]??[]))},carWiper:{value:wiper},carSoil:{value:new T.Color(soil)},
    loosePieces:{value:matrices},wearMap:{value:wearSheet()}};
  wrap(paint,'paint',uniforms,wash);wrap(finish,'skin',uniforms,wash);wrap(lamp,'lamp',uniforms);
  const own=new Map(),bodies=[],flying=new Map(),matrix=new T.Matrix4();
  function fitBody(body,model){
    findPieces(model);
    body.traverse(mesh=>{
      const source=mesh.material;
      if(!source||(source.name!=='Glass'&&source.name!=='Head'))return;
      if(!own.has(source))own.set(source,wrap(source.clone(),source.name==='Glass'?'glass':'lamp',uniforms,wash));
      mesh.material=own.get(source);
    });
    const wing=body.children.find(child=>child.visible&&(child.name==='StockWing'||child.name.startsWith('Wing_')));
    const blade=body.getObjectByName('StyleSplitter');
    if(blade)pieces.splitter=new T.Box3().setFromBufferAttribute(blade.geometry.attributes.position);
    bodies.push({body,wing});
    show(condition);
  }
  let wingBox;
  function wingAt(){
    if(!wingBox&&bodies[0]?.wing){
      wingBox=new T.Box3();
      const inverse=bodies[0].wing.matrixWorld.clone().invert(),part=new T.Box3();
      bodies[0].wing.updateMatrixWorld(true);
      bodies[0].wing.traverse(mesh=>{if(mesh.isMesh){mesh.geometry.computeBoundingBox();wingBox.union(part.copy(mesh.geometry.boundingBox).applyMatrix4(world.multiplyMatrices(inverse,mesh.matrixWorld)));}});
    }
    return wingBox;
  }
  // The rest pose of a piece in car space: in place, hanging by one fixing, or gone.
  function hang(id,c,target){
    const harm=c.damage[PIECES[id]],[from,to]=LOOSE[id],k=smooth(from,to,harm),box=id==='wing'?wingAt():pieces[id];
    if(!box)return target.identity();
    if(!k)return target.identity();
    if(id==='splitter'){
      // The left end drops to the road and the blade slides forward on its last bolt.
      return about(target,new T.Vector3(box.min.x*.8,box.max.y,box.min.z),.020*k,-.060*k,-.050*k);
    }
    if(id==='wing'){
      const tall=box.max.y-box.min.y>.2;
      // A wing on struts folds over one of them. A low lip slips off the edge and droops at one end:
      // it has no underside, so it must never rise.
      return tall?about(target,new T.Vector3(-.45,box.min.y,(box.min.z+box.max.z)/2),.09*k,-.16*k,-.27*k)
        :about(target,new T.Vector3(box.min.x*.9,box.max.y,box.max.z),-.26*k,.12*k,-.125*k,new T.Vector3(0,-.02*k,-.08*k));
    }
    const sign=id==='mirrorL'?1:-1;
    return about(target,new T.Vector3(sign>0?box.min.x:box.max.x,box.min.y+.05,(box.min.z+box.max.z)/2),.45*k,sign*.55*k,-sign*1.15*k);
  }
  function place(id,target){
    if(id==='wing')for(const {wing} of bodies){
      if(!wing)continue;
      wing.visible=target!==nothing;
      if(wing.visible)target.decompose(wing.position,wing.quaternion,wing.scale);
    }else matrices[PART[id]-1].copy(target);
  }
  function show(c){
    uniforms.carWear.value=c.wear;
    const {front,rear,left,right}=c.damage;
    uniforms.carHarm.value.set(front,rear,left,right);
    // The bumper shakes loose from any hard crash. The driver mostly sees the car from behind.
    uniforms.carBroken.value.set(smooth(.52,.90,Math.max(rear,right*.9)),smooth(.52,.90,Math.max(rear,left*.92,front*.85)),
      Math.max(rear,right*.8)>LAMP_BREAKS?1:0,smooth(.52,.92,front));
    for(const id of Object.keys(PIECES))if(!flying.has(id))place(id,c.lost.includes(id)?nothing:hang(id,c,matrix));
  }
  return {uniforms,fitBody,show,pieces,
    get lampOut(){return uniforms.carBroken.value.z>0;},
    get materials(){return [...own.values()];},
    // A torn piece keeps most of the car's speed, tumbles over the road and is gone after a moment.
    tear(id,racer){
      const box=id==='wing'?wingAt():pieces[id],body=bodies[0]?.body;
      if(!box||!body)return;
      const sign=id==='mirrorL'?1:id==='mirrorR'?-1:.5,h=racer.heading,[vx=0,,vz=0]=racer.velocity??[];
      body.updateWorldMatrix(true,false);
      flying.set(id,{age:0,at:box.getCenter(new T.Vector3()),start:body.matrixWorld.clone(),ground:body.position.y+.05,
        move:new T.Vector3(vx*.80+Math.cos(h)*sign*2.2,id==='splitter'?1.4:3.1,vz*.80-Math.sin(h)*sign*2.2),spin:new T.Vector3(-5,2.5*sign,4*sign),
        position:box.getCenter(new T.Vector3()).applyMatrix4(body.matrixWorld),rotation:new T.Euler()});
    },
    update(dt,c){
      for(const [id,piece] of flying){
        piece.age+=dt;
        piece.move.y-=9.8*dt;
        piece.position.addScaledVector(piece.move,dt);
        if(piece.position.y<piece.ground){
          piece.position.y=piece.ground;piece.move.set(piece.move.x*.72,Math.abs(piece.move.y)*.38,piece.move.z*.72);piece.spin.multiplyScalar(.7);
        }
        const {x,y,z}=piece.spin;piece.rotation.set(piece.rotation.x+x*dt,piece.rotation.y+y*dt,piece.rotation.z+z*dt);
        if(piece.age>2.6){flying.delete(id);continue;}
        const body=bodies[0].body;
        body.updateWorldMatrix(true,false);
        // Back into car space, because the piece is still drawn with the car.
        toCar.copy(body.matrixWorld).invert();
        const still_=away.copy(piece.start).setPosition(0,0,0);
        world.makeRotationFromEuler(piece.rotation).multiply(still_).setPosition(piece.position);
        place(id,matrix.multiplyMatrices(toCar,world).multiply(away.makeTranslation(-piece.at.x,-piece.at.y,-piece.at.z)));
      }
      show(c);
    },
    get flying(){return [...flying.keys()];},
    dispose(){for(const material of own.values())material.dispose();},
  };
}
