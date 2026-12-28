import * as T from '../vendor/three.module.js';

// Things beside the road that give way to a car: flag poles snap at the foot and fall, painted blocks are
// knocked away. They stay where they land until the next race. Only a course whose verge can be driven on
// needs them. A hit costs the car very little speed and does it no harm.
export const GIVE=Object.freeze({
 reachFront:2.35,reachBack:2.3,halfWidth:1.02,minSpeed:1.2,
 pole:Object.freeze({radius:.06,keep:.975,stump:.32}),block:Object.freeze({radius:.24,keep:.99}),
});
const G=9.81,UP=new T.Vector3(0,1,0),BLOCK=Object.freeze({w:.55,h:.5,d:.3});

function painted(geometry,colour,plain){
 const g=geometry.index?geometry.toNonIndexed():geometry,n=g.attributes.position.count,c=new T.Color(colour);
 g.setAttribute('color',new T.Float32BufferAttribute(Array.from({length:n},()=>[c.r,c.g,c.b]).flat(),3));
 g.setAttribute('uv',new T.Float32BufferAttribute(Array.from({length:n},()=>[(plain[0]+plain[2])/2,(plain[1]+plain[3])/2]).flat(),2));
 return g;
}
function joined(list){
 const g=new T.BufferGeometry();
 for(const name of ['position','normal','uv','color'])g.setAttribute(name,new T.Float32BufferAttribute(list.flatMap(p=>[...p.attributes[name].array]),list[0].attributes[name].itemSize));
 return g;
}
// Is a point inside the outline of the car, seen from above?
export function touches(car,x,z,radius){
 const s=Math.sin(car.heading),c=Math.cos(car.heading),dx=x-car.x,dz=z-car.z,along=dx*s+dz*c,across=dx*c-dz*s;
 return Math.abs(across)<GIVE.halfWidth+radius&&along<GIVE.reachFront+radius&&along>-GIVE.reachBack-radius?{along,across}:null;
}

// poles: {x,y,z,yaw,height,colour}, blocks: {x,y,z,yaw}. `yaw` turns local z away from the road.
export function createBreakables({poles=[],blocks=[],groundHeight=()=>0,material,plain=[0,0,1,1],random=Math.random}){
 const group=new T.Group();group.name='Breakables';
 const height=poles[0]?.height??6.4,up=height-GIVE.pole.stump;
 const pole=painted(new T.BoxGeometry(.1,1,.1).translate(0,.5,0),'#c6ccd0',plain);
 const cloth=new T.BufferGeometry(),corner=(v,h)=>[v*.25,h-GIVE.pole.stump,v],[a,b,c,d]=[corner(.05,height-3.6),corner(.95,height-3.4),corner(1.02,height-.35),corner(.05,height-.1)];
 cloth.setAttribute('position',new T.Float32BufferAttribute([a,b,c,a,c,d].flat(),3));cloth.computeVertexNormals();painted(cloth,'#ffffff',plain);
 const block=joined([painted(new T.BoxGeometry(BLOCK.w,BLOCK.h,BLOCK.d),'#e6d9c4',plain),painted(new T.BoxGeometry(BLOCK.w+.02,.16,BLOCK.d+.02).translate(0,.17,0),'#c0462a',plain)]);
 const make=(name,geometry,count)=>{const m=new T.InstancedMesh(geometry,material,Math.max(1,count));m.count=count;m.name=name;m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(m);return m;};
 // Each pole is drawn as an upper part that can fall and a stump that stays.
 const poleMesh=make('Flag poles',pole,poles.length*2),clothMesh=make('Flags',cloth,poles.length),blockMesh=make('Edge blocks',block,blocks.length);
 poles.forEach((p,i)=>clothMesh.setColorAt(i,new T.Color(p.colour)));
 const at=new T.Vector3(),q=new T.Quaternion(),r=new T.Quaternion(),size=new T.Vector3(),matrix=new T.Matrix4(),axis=new T.Vector3();
 let standing=[],lying=[],moving=new Set();

 function drawPole(p){
  q.setFromAxisAngle(UP,p.yaw+p.twist);
  if(p.angle)q.premultiply(r.setFromAxisAngle(axis.set(p.dz,0,-p.dx),p.angle));
  at.set(p.x,p.y,p.z);
  poleMesh.setMatrixAt(p.i,matrix.compose(at,q,size.set(1,up,1)));clothMesh.setMatrixAt(p.i,matrix.compose(at,q,size.set(1,1,1)));
  poleMesh.instanceMatrix.needsUpdate=clothMesh.instanceMatrix.needsUpdate=true;
 }
 function drawBlock(b){blockMesh.setMatrixAt(b.i,matrix.compose(at.set(b.x,b.y,b.z),b.q,size.set(1,1,1)));blockMesh.instanceMatrix.needsUpdate=true;}
 function reset(){
  moving.clear();
  standing=poles.map((p,i)=>{
   poleMesh.setMatrixAt(poles.length+i,matrix.compose(at.set(p.x,p.y,p.z),q.identity(),size.set(1.02,GIVE.pole.stump,1.02)));
   const now={kind:'pole',i,x:p.x,y:p.y+GIVE.pole.stump,z:p.z,yaw:p.yaw,twist:0,angle:0,broken:false};drawPole(now);return now;
  });
  lying=blocks.map((b,i)=>{const now={kind:'block',i,x:b.x,y:b.y+BLOCK.h/2,z:b.z,q:new T.Quaternion().setFromAxisAngle(UP,b.yaw),still:0};drawBlock(now);return now;});
 }
 // The car's own movement carries the thing on, and the side it was hit on pushes it out of the way.
 function push(car,across){
  const s=Math.sin(car.heading),c=Math.cos(car.heading),side=Math.abs(across)<.05?(random()<.5?-1:1):Math.sign(across),v=car.velocity??[s*car.speed,0,c*car.speed];
  return {side,vx:v[0],vz:v[2],ox:c*side,oz:-s*side,speed:Math.hypot(v[0],v[2])};
 }
 function snap(p,car,{across}){
  let {vx,vz,ox,oz,speed}=push(car,across);
  // It must not end up across the road, so a push that way is a light one.
  if(ox*Math.sin(p.yaw)+oz*Math.cos(p.yaw)<0){ox*=.33;oz*=.33;}
  const n=Math.max(.1,speed),dx=vx/n+ox*.75,dz=vz/n+oz*.75,l=Math.hypot(dx,dz);
  Object.assign(p,{broken:true,dx:dx/l,dz:dz/l,vx:vx*.85+ox*(2+speed*.09),vz:vz*.85+oz*(2+speed*.09),vy:1.2+speed*.04,spin:1.1+speed*.055});
  // Turn the cloth, on the way down, until it can lie flat.
  const lies=Math.atan2(p.dz,-p.dx)-Math.atan2(.25,1);let turn=(lies-p.yaw)%Math.PI;if(turn>Math.PI/2)turn-=Math.PI;if(turn<-Math.PI/2)turn+=Math.PI;
  p.turn=turn;moving.add(p);
 }
 function knock(b,car,{across}){
  const {vx,vz,ox,oz,speed}=push(car,across),k=.75+.35*random();
  Object.assign(b,{vx:vx*k+ox*(1+speed*.12*random()),vz:vz*k+oz*(1+speed*.12*random()),vy:Math.min(7,.6+speed*(.1+.09*random())),still:0,flat:null,
   wx:(random()-.5)*speed*.5,wy:(random()-.5)*speed*.4,wz:(random()-.5)*speed*.5});
  moving.add(b);
 }
 function fall(p,dt){
  const floor=groundHeight(p.x,p.z)+.05;
  p.x+=p.vx*dt;p.z+=p.vz*dt;p.vy-=G*dt;p.y+=p.vy*dt;
  if(p.y<=floor){p.y=floor;p.vy=Math.max(0,p.vy);const k=Math.exp(-dt*2.6);p.vx*=k;p.vz*=k;}
  // It ends lying along the slope it fell on.
  const end=Math.PI/2-Math.atan2(groundHeight(p.x+p.dx*up,p.z+p.dz*up)+.05-p.y,up);
  p.spin+=G*.42*Math.sin(p.angle)*dt;p.angle+=p.spin*dt;
  if(p.angle>=end){p.angle=end;p.spin=p.spin>.7?-.22*p.spin:0;}
  const t=Math.min(1,p.angle/(Math.PI/2));p.twist=p.turn*t*t*(3-2*t);
  drawPole(p);
  if(p.angle===end&&!p.spin&&Math.hypot(p.vx,p.vz)<.15&&p.y<=floor+.01)moving.delete(p);
 }
 const face=new T.Vector3(),SIDES=[[1,0,0,BLOCK.w],[0,1,0,BLOCK.h],[0,0,1,BLOCK.d]];
 function tumble(b,dt){
  b.x+=b.vx*dt;b.z+=b.vz*dt;b.vy-=G*dt;b.y+=b.vy*dt;
  const turn=Math.hypot(b.wx,b.wy,b.wz);
  if(turn>.001&&!b.flat)b.q.premultiply(r.setFromAxisAngle(axis.set(b.wx/turn,b.wy/turn,b.wz/turn),turn*dt)).normalize();
  let low=0,best=null;
  for(const [x,y,z,l] of SIDES){face.set(x,y,z).applyQuaternion(b.q);low+=Math.abs(face.y)*l/2;if(!best||Math.abs(face.y)>Math.abs(best.y))best={y:face.y,x:face.x,z:face.z,half:l/2};}
  const floor=groundHeight(b.x,b.z)+low;
  if(b.y<floor){
   b.y=floor;b.vy=b.vy<-1.1?-.36*b.vy:0;
   b.vx*=.74;b.vz*=.74;b.wx*=.7;b.wy*=.7;b.wz*=.7;
  }
  // Slow enough: it tips onto its nearest side and stops.
  if(b.vy===0&&Math.hypot(b.vx,b.vz)<1.6){
   b.flat??=new T.Quaternion().setFromUnitVectors(face.set(best.x,best.y,best.z).normalize(),new T.Vector3(0,Math.sign(best.y)||1,0)).multiply(b.q);
   b.q.rotateTowards(b.flat,dt*7);b.vx*=Math.exp(-dt*8);b.vz*=Math.exp(-dt*8);b.still+=dt;
   if(b.still>.6){b.q.copy(b.flat);b.y=groundHeight(b.x,b.z)+best.half;moving.delete(b);}
  }
  drawBlock(b);
 }
 reset();
 return {group,reset,
  // Returns what each car ran into: {id, kind, keep}, keep being the share of its speed it has left.
  step(dt,cars=[]){
   if(!(dt>0))return [];
   const hits=[];
   for(const car of cars){
    if(!(car.speed>GIVE.minSpeed)||!Number.isFinite(car.x))continue;
    for(const p of standing){
     if(p.broken||Math.abs(p.x-car.x)>4||Math.abs(p.z-car.z)>4)continue;
     const hit=touches(car,p.x,p.z,GIVE.pole.radius);if(hit){snap(p,car,hit);hits.push({id:car.id,kind:'pole',keep:GIVE.pole.keep,x:p.x,z:p.z});}
    }
    for(const b of lying){
     if(moving.has(b)||Math.abs(b.x-car.x)>4||Math.abs(b.z-car.z)>4)continue;
     const hit=touches(car,b.x,b.z,GIVE.block.radius);if(hit){knock(b,car,hit);hits.push({id:car.id,kind:'block',keep:GIVE.block.keep,x:b.x,z:b.z});}
    }
   }
   for(let left=Math.min(dt,.1);left>1e-6;left-=1/60)for(const m of [...moving])(m.kind==='pole'?fall:tumble)(m,Math.min(left,1/60));
   return hits;
  },
  stats:()=>({poles:poles.length,blocks:blocks.length,broken:standing.filter(p=>p.broken).length,moving:moving.size}),
  states:()=>({poles:standing,blocks:lying}),
 };
}
