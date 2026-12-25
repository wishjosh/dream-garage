// Lower, tauter noses for three coupes and a hatchback, applied to the original models while they are built.
// scripts/coupe-sources keeps the first shapes. Every length here is in the game's metres, with the
// origin on the ground midway between the axles (+z forward, y up). Wheels, width and tail stay put.
import {MODEL_SCALE} from './measure-car.mjs';
import {smoothPanels,splitSides} from './smooth-panels.mjs';

// was/now: the front fender's crown line, every 10 cm from 40 cm behind the front axle to 60 cm ahead of it.
// hood: how far the middle of the bonnet comes down along the same marks, edge: where it turns into the fender.
// cabin/door: the drop at the windscreen and at the top of the door, rear: behind them.
// roof: what is left of the height above .98, ridge: how far out the top of the fenders runs.
// stay: the band above which a hatchback keeps its height, seats included.
// nose: [how far it moves forward, where it ended], calm: other smoothing than usual, such as a lighter one for an angular bonnet.
// wide: the whole width goes forward, fading out between these two distances from the middle. lean: how much less the top does.
// chin: ahead of the wheel the drop reaches down to here, so the paint above a lamp is not pinched.
// fine: more points where the shape bends. brow: [near the paint's border, further out than, looking up more than] for the roll above a lamp.
// tail: the band over which the drop fades out behind the rear axle.
const SHAPES={
  'coupe-r':{was:[.886,.886,.895,.893,.884,.868,.846,.819,.781,.729,.681],now:[.816,.814,.816,.815,.811,.803,.790,.773,.757,.728,.681],
    hood:[.069,.0675,.0655,.0625,.058,.052,.044,.035,.025,.014,.005,.001,0],edge:[.35,.75],cabin:.070,door:.070,rear:.045,ridge:.77,roof:.80,nose:[.02,.96],calm:{turns:3,settle:20,drawn:8},
    tail:[.44,.64],mirror:[.73,.80],mirrorFoot:[.80,.83,.50]},
  'coupe-s':{was:[.835,.855,.870,.878,.872,.848,.804,.739,.657,.563,.463],now:[.784,.789,.792,.793,.790,.780,.760,.723,.656,.563,.463],
    hood:[.045,.038,.031,.023,.015,.008,.003,.001,0,0,0],edge:[.50,.82],cabin:.060,door:.046,rear:.05,ridge:.77,roof:1,nose:[.13,.64],wide:[.77,.95],lean:.42,fine:true,brow:[.05,.3,.4],calm:{settle:200},
    tail:[.70,.86],mirror:[.59,.76],mirrorFoot:[.65,.78,.54]},
  'coupe-p':{was:[.793,.797,.831,.854,.865,.860,.841,.804,.756,.696,.616],now:[.760,.766,.775,.782,.785,.784,.774,.754,.723,.682,.616],
    hood:[.052,.038,.022,.009,.002,0,0,0,0,0,0],edge:[.52,.82],cabin:.066,door:.060,rear:.035,ridge:.80,roof:.92,nose:[.12,.77],chin:.40,fine:true,brow:[.05,0,0],
    tail:[.75,.87],mirror:[.73,.71],mirrorFoot:[.80,.73,.76]},
  'hatch-b':{was:[.855,.881,.914,.941,.957,.964,.961,.949,.921,.868,.788,.704,.643],now:[.811,.824,.837,.847,.852,.850,.844,.832,.814,.791,.760,.701,.643],
    hood:[.040,.036,.030,.023,.016,.011,.007,.004,.002,0,0,0,0],edge:[.42,.80],cabin:.043,door:.043,rear:0,stay:[.90,1.28],ridge:.77,roof:1,nose:[0,1.1],calm:{where:([,,z])=>ease(.95,1.15,z)},
    tail:[.70,.86],mirror:[.70,.78],mirrorFoot:[.76,.80,.70]},
};

const clamp=t=>Math.min(1,Math.max(0,t)),mix=(a,b,t)=>a+(b-a)*t;
// Nothing here jumps in slope or bend, so a highlight crosses the joins without a kink.
const ease=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*t*(t*(6*t-15)+10);};
const ramp=(x,w)=>{const t=clamp(x/w+.5);return x>=w/2?x:w*t*t*t*(t*(t-3)+2.5);};
const between=(a,b,w,x)=>(ramp(x-a,w)-ramp(x-b,w))/(b-a);
// A smooth line through evenly spaced marks, level beyond both ends.
function line(marks,first,step){
  const at=i=>marks[Math.min(marks.length-1,Math.max(0,i))];
  return x=>{const u=(x-first)/step,i=Math.floor(u),t=u-i;
    return ((1-t)**3*at(i-1)+(3*t**3-6*t*t+4)*at(i)+(-3*t**3+3*t*t+3*t+1)*at(i+1)+t**3*at(i+2))/6;};
}

export function reshaper(id,metrics){
  const s=SHAPES[id];
  if(!s)return null;
  const k=MODEL_SCALE,wheels=[metrics.wheels.Wheel_FL,metrics.wheels.Wheel_RL].map(({center:[,y,z]})=>({z:z*k,r:y*k}));
  const front=wheels[0].z,rear=wheels[1].z;
  // Drops from 1.2 m behind the front axle. The rear value holds behind that.
  const behind=drop=>[0,0,.2,.5,.8,1,1,1].map(t=>mix(s.rear,drop,t));
  const crown=line([...behind(s.door),...s.was.map((h,i)=>h-s.now[i])],front-1.2,.1),hood=line([...behind(s.cabin),...s.hood],front-1.2,.1);
  // Just above the arch. Away from the wheel it runs down to the middle of the door.
  const lip=z=>wheels.reduce((low,{z:at,r})=>{
    const R=r+.035,d=Math.abs(z-at),turn=.8*R,h=r+(d<turn?Math.sqrt(R*R-d*d):.6*R-(d-turn)*4/3)+.012;
    return low+ramp(h-low,.08);
  },mix(.55,s.chin??.55,ease(.10,.45,z-front)));
  // The height of the original skin seen from above, every centimetre, and along the top of the fender.
  const CELL=.01,WIDE=110,LONG=520,skin=new Float32Array(WIDE*LONG);
  let shoulder;
  const height=(x,z)=>{
    const u=Math.min(WIDE-1.001,Math.abs(x)/CELL),v=Math.min(LONG-1.001,Math.max(0,(z+2.6)/CELL)),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,at=(m,n)=>skin[n*WIDE+m];
    return mix(mix(at(i,j),at(i+1,j),a),mix(at(i,j+1),at(i+1,j+1),a),b);
  };
  function trace(triangles){
    for(const [a,b,c] of triangles){
      const area=(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
      if(Math.abs(area)<1e-9)continue;
      const xs=[a[0],b[0],c[0]],zs=[a[2],b[2],c[2]];
      for(let j=Math.ceil((Math.min(...zs)+2.6)/CELL);j<=(Math.max(...zs)+2.6)/CELL;j++)for(let i=Math.max(0,Math.ceil(Math.min(...xs)/CELL));i<=Math.min(WIDE-1,Math.max(...xs)/CELL);i++){
        const x=i*CELL,z=j*CELL-2.6,u=((x-a[0])*(c[2]-a[2])-(z-a[2])*(c[0]-a[0]))/area,v=((b[0]-a[0])*(z-a[2])-(b[2]-a[2])*(x-a[0]))/area;
        if(u>=-1e-6&&v>=-1e-6&&u+v<=1+1e-6){const y=a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]),at=j*WIDE+i;if(y>skin[at])skin[at]=y;}
      }
    }
    // On the bonnet, count the floor of a vent as skin a little beyond its rim too, so its walls move as one.
    const seen=skin.slice();
    for(let j=3;j<LONG-3;j++)for(let i=0;i<56;i++){
      let least=9;
      for(let n=-3;n<=3;n++)for(let m=-3;m<=3;m++)least=Math.min(least,seen[(j+n)*WIDE+Math.abs(i+m)]);
      skin[j*WIDE+i]=mix(least,seen[j*WIDE+i],ease(.48,.56,i*CELL));
    }
    // Smooth over 12 cm: only the general rise and fall of the shoulder matters.
    const marks=Array.from({length:84},(_,i)=>{const z=-2.1+i*.05;let sum=0;for(let j=-6;j<=6;j++)sum+=height(s.ridge,z+j*.01);return Math.max(.5,sum/13);});
    shoulder=line(marks,-2.1,.05);
  }
  // Moves a point given in the game's metres.
  function move([x,y,z]){
    const dz=z-front,side=Math.abs(x),tail=1-ease(rear-.62,rear-.30,z);
    // From the skin the drop fades out evenly down to the arch, which stays where it was.
    const low=mix(lip(z),s.tail[0],tail),high=mix(shoulder(z),s.tail[1],tail);
    const fade=(from,to)=>between(0,1,.10,(y-from)/(to-from)),outside=fade(low,Math.max(low+.02,high));
    // Between the ridges the skin goes down as one sheet, however low the bonnet lies.
    const top=height(x,z),reach=ramp(low-top+.075,.05)*(1-ease(.58,.66,side)),sheet=fade(low-reach,Math.max(low-reach+.02,top))*ease(.44,.54,y),inside=ease(.35,.62,y+.35*ease(.05,.55,dz));
    const cabin=mix(outside,inside,(1-ease(.60,.70,side))*ease(-1.0,-.4,dz)),nose=mix(sheet,outside,ease(s.ridge-.015,s.ridge+.015,side));
    const drop=mix(hood(z),crown(z),ease(...s.edge,side))*mix(cabin,nose,ease(-.55,-.25,dz))*(s.stay?1-ease(...s.stay,y):1);
    // High up the nose may start to reach forward earlier than beside the wheel.
    const aloft=ease(.52,.76,y),start=mix(.40,.30,aloft),width=mix(.06,.12,aloft);
    // A wide nose goes forward as one, so its V keeps its angle and both lamps stay in sight. Only the outer corner is held by the arch.
    const forward=s.wide?(1-ease(...s.wide,side))*(1-s.lean*ease(.34,.66,y))*between(.05,s.nose[1]-.35*x*x,.25,dz):between(start,s.nose[1],width,dz);
    return [x,y-drop-(1-s.roof)*ramp(y-.98,.10),z+s.nose[0]*forward];
  }
  // The same stretch and squeeze on a surface normal: the transposed inverse of the local slope.
  function turn(p,n){
    const e=1e-4,cols=[0,1,2].map(j=>{const a=[...p],b=[...p];a[j]-=e;b[j]+=e;const u=move(a),v=move(b);return u.map((q,i)=>(v[i]-q)/(2*e));});
    const [a,b,c]=cols,cross=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    const rows=[cross(b,c),cross(c,a),cross(a,b)],det=a[0]*rows[0][0]+a[1]*rows[0][1]+a[2]*rows[0][2];
    if(det<.12)throw Error(`${id}: folded at ${p.map(v=>v.toFixed(3))} (${det.toFixed(3)})`);
    const m=[0,1,2].map(i=>rows[0][i]*n[0]+rows[1][i]*n[1]+rows[2][i]*n[2]),l=Math.hypot(...m)||1;
    return m.map(v=>v/l);
  }
  const lift=(p,at)=>{const q=move(at);return p.map((v,i)=>v+q[i]-at[i]);};
  const source=(p,f=move)=>f(p.map(v=>v*k)).map(v=>v/k);
  // Seats and the driver shorten evenly from the cushion up, so belts and shoulders are not pinched.
  const seat={low:.29,high:1.01},settle=([x,y,z])=>{
    if(s.stay)return [x,y,z];
    const drop=seat.high-move([.3,seat.high,-.3])[1];
    return [x,y-drop*clamp((y-seat.low)/(seat.high-seat.low)),z];
  };
  function group({lo,hi}){
    const inner=Math.min(Math.abs(lo[0]),Math.abs(hi[0])),same=lo[0]*hi[0]>0;
    if(same&&inner>s.mirror[0]&&lo[1]>s.mirror[1]&&lo[2]>.35&&hi[2]<.84)return 'mirror';
    if(lo[0]>.05&&hi[0]<.60&&lo[2]>.30&&hi[2]<.56&&lo[1]>.60)return 'wheel';
    if(same&&inner>.05&&hi[0]<.60&&lo[0]>-.60&&lo[2]>-.60&&hi[2]<.02&&hi[1]>.85&&lo[1]>.25)return 'seat';
    return 'shell';
  }
  // Mirrors and the steering wheel are carried along whole. A squeezed housing or an oval wheel would show.
  const movers={mirror:p=>lift(p,[Math.sign(p[0])*s.mirrorFoot[0],s.mirrorFoot[1],s.mirrorFoot[2]]),wheel:p=>lift(p,[.32,.84,.42]),seat:settle,shell:move};
  function body(mesh,fine){
    const parent=[],ids=new Map(),box=[];
    const find=i=>{while(parent[i]!==i)i=parent[i]=parent[parent[i]];return i;};
    const parts=mesh.listPrimitives().map(part=>{
      const position=part.getAttribute('POSITION').getArray(),index=part.getIndices().getArray(),list=[];
      for(let i=0;i<position.length;i+=3){
        const key=[0,1,2].map(j=>Math.round(position[i+j]*5000)).join();
        let at=ids.get(key);
        if(at===undefined){ids.set(key,at=parent.length);parent.push(at);const p=[...position.subarray(i,i+3)].map(v=>v*k);box.push({lo:[...p],hi:[...p]});}
        list.push(at);
      }
      for(let i=0;i<index.length;i+=3)for(let j=1;j<3;j++)parent[find(list[index[i+j]])]=find(list[index[i]]);
      return {part,list};
    });
    for(let i=0;i<parent.length;i++){const root=box[find(i)];for(let j=0;j<3;j++){root.lo[j]=Math.min(root.lo[j],box[i].lo[j]);root.hi[j]=Math.max(root.hi[j],box[i].hi[j]);}}
    if(!shoulder){
      const count=new Map(),triangles=[];
      for(let i=0;i<parent.length;i++)count.set(find(i),(count.get(find(i))??0)+1);
      for(const {part,list} of parts){
        const position=part.getAttribute('POSITION').getArray(),index=part.getIndices().getArray();
        for(let i=0;i<index.length;i+=3)if(count.get(find(list[index[i]]))>300)triangles.push([0,1,2].map(j=>[...position.subarray(index[i+j]*3,index[i+j]*3+3)].map(v=>v*k)));
      }
      trace(triangles);
    }
    if(fine){
      // Where the new shape bends a long side by more than two millimetres, give it a point in between first.
      // What is carried along whole keeps its sides, and so does the round of a wheel arch.
      const name=p=>p.map(v=>Math.round(v/k*5000)).join(),whole=new Set([...ids].filter(([,i])=>group(box[find(i)])!=='shell').map(([at])=>at));
      const arch=([x,y,z])=>Math.abs(x)>.7&&wheels.some(({z:at,r})=>Math.abs(Math.hypot(y-r,z-at)-r-.045)<.045);
      splitSides(mesh,k,(a,b)=>{
        if(Math.hypot(...a.map((v,i)=>v-b[i]))<.03||arch(a)&&arch(b)||whole.has(name(a)))return false;
        const [u,v,m]=[a,b,a.map((q,i)=>(q+b[i])/2)].map(move);
        return Math.hypot(...m.map((q,i)=>q-(u[i]+v[i])/2))>.002;
      });
      return body(mesh);
    }
    const kinds=new Map();
    for(const {part,list} of parts)change(part,(p,i)=>{
      const root=find(list[i]);
      if(!kinds.has(root))kinds.set(root,group(box[root]));
      return kinds.get(root);
    });
  }
  function change(part,kindOf,origin=[0,0,0]){
    const position=Float32Array.from(part.getAttribute('POSITION').getArray()),normal=Float32Array.from(part.getAttribute('NORMAL').getArray());
    for(let i=0;i<position.length;i+=3){
      const p=[0,1,2].map(j=>(position[i+j]+origin[j])*k),kind=kindOf(p,i/3),q=movers[kind](p);
      if(kind==='shell')normal.set(turn(p,[...normal.subarray(i,i+3)]),i);
      position.set(q.map((v,j)=>v/k-origin[j]),i);
    }
    part.getAttribute('POSITION').setArray(position);part.getAttribute('NORMAL').setArray(normal);
  }
  return {move,
    model(document,detail){
      for(const node of document.getRoot().listNodes()){
        const name=node.getName(),at=node.getTranslation();
        if(name==='Body'){
          body(node.getMesh(),detail==='near'&&s.fine);
          if(detail==='near')console.log(id,smoothPanels(node.getMesh(),{...s.calm,brow:s.brow&&{crease:12,reach:s.brow[0],side:s.brow[1],up:s.brow[2],from:front+.38},scale:k,wheels:wheels.map(({z,r})=>({y:r,z,r}))}));
        }
        else if(name==='StockWing'){
          // Standing on the rear deck, it only goes down with it.
          const foot=metrics.stockWing.foot.map(v=>v*k);
          movers.wing=p=>lift(p,foot);
          for(const part of node.getMesh().listPrimitives())change(part,()=>'wing');
        }else if(name==='Driver')for(const part of node.getMesh().listPrimitives())change(part,()=>'seat',at);
        else if(name==='Driver_Head'){
          const base=metrics.driver.nodes.Driver_Head,down=source(base,settle)[1]-base[1];
          node.setTranslation([at[0],at[1]+down,at[2]]);
        }else if(name==='GarageWheel')node.setTranslation(source(at,settle));
      }
    },
    metrics(){
      const m=structuredClone(metrics),{numberSpots:spots,stockWing:wing,rearLight:light}=m;
      for(const spot of [spots.door,spots.hood,spots.roof])if(spot?.center)spot.center=source(spot.center);
      wing.foot=source(wing.foot);
      if(wing.lipSeat)wing.lipSeat=wing.lipSeat.map(p=>source(p));
      for(const key of ['center','min','max'])light[key]=source(light[key]);
      m.exhaust.rims=m.exhaust.rims.map(p=>source(p));
      return m;
    }};
}
