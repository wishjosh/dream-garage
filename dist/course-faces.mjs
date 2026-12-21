import * as T from './vendor/three.module.js';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';
import {nearestTrack,trackFrame} from './race-core.mjs';
import {seeded,seedOf} from './course-scenery.mjs?v=course-tour-1';

// The three courses built from the shared flat layout each get the look of the place in their photograph,
// so they no longer read as one circuit with a different sky:
// Club Circuit, Dutch fields: a brick clubhouse, windmills and tulip fields.
// Rhythm Link, Alpine valley: a chalet pit, wooden fences and round hay bales.
// Drift Park, savanna at sunset: shipping containers, tyre walls and flags.
// Sponsors are a few clusters of boards with the brands that suit the place (indexes into SPONSORS).
export const FACES=Object.freeze({
 'city-geometry-1':{name:'dutch',pit:'clubhouse',stand:'stand',brands:[0,4,3],every:3,props:['windmills','tulips']},
 'geometry-rhythm-1':{name:'alpine',pit:'chalet',stand:'terrace',brands:[1,5,0],every:3,props:['fences','hay']},
 'drift-park-1':{name:'savanna',pit:'containers',stand:'containers',brands:[2,6,7],every:2,props:['tyres','flags']},
});
export const faceOf=id=>FACES[id]??FACES['city-geometry-1'];

const CONTAINER_COLOURS=['#b8432f','#2f6f8f','#d99a2b','#3f7f4f','#8a8f94','#c4602d'];
const TULIPS=['#d8323a','#f2c230','#e86aa0','#f4f0e4','#e3592b'];

// A spot in the open field: `away` metres to one side of the course at `s`, far enough from every part of it.
function fieldSpot(track,s,away,clear){
 const f=trackFrame(track,s);
 for(const side of [1,-1]){
  const x=f.x+f.rx*side*away,z=f.z+f.rz*side*away;
  if(nearestTrack(track,x,z).distance>=clear)return {x,z,yaw:Math.atan2(f.tx,f.tz),side};
 }
 return null;
}

function windmill(white,dark,sail){
 const tower=new T.CylinderGeometry(1.7,3.1,13,8);tower.translate(0,6.5,0);
 const cap=new T.ConeGeometry(2.3,3.4,8);cap.translate(0,14.6,0);
 const body=new T.Group();
 body.add(new T.Mesh(tower,white),new T.Mesh(cap,dark));
 // Four lattice sails on one hub, turned as one piece.
 const parts=[];
 for(let i=0;i<4;i++){
  const arm=new T.BoxGeometry(.32,10.5,.25);arm.translate(0,5.4,0);
  const lattice=new T.BoxGeometry(1.7,8,.12);lattice.translate(1.0,6.2,0);
  for(const g of [arm,lattice]){g.rotateZ(i*Math.PI/2);parts.push(g);}
 }
 const sails=new T.Mesh(mergeGeometries(parts),sail);
 sails.position.set(0,13.2,3.2);
 body.add(sails);
 return {body,sails};
}

export function addFace(scene,track,face,{box,trackside,guardRail,mats,turns}){
 const random=seeded(seedOf(track.id)+11),spinning=[];
 const stats={face:face.name};
 const pitClear=s=>s<70||s>track.length-12;

 if(face.props.includes('windmills')){
  const white=new T.MeshStandardMaterial({color:'#e9e4d6',roughness:.85}),dark=new T.MeshStandardMaterial({color:'#3a3633',roughness:.8});
  const sail=new T.MeshStandardMaterial({color:'#f3efe6',roughness:.9});
  let placed=0;
  for(const at of [.04,.22,.5,.78]){
   const spot=fieldSpot(track,track.length*at,62+random()*30,48);if(!spot)continue;
   const {body,sails}=windmill(white,dark,sail);
   body.position.set(spot.x,0,spot.z);
   // The sails face the course.
   body.rotation.y=spot.yaw+(spot.side>0?-Math.PI/2:Math.PI/2);
   const scale=1+random()*.25;body.scale.setScalar(scale);
   sails.rotation.z=random()*Math.PI;spinning.push({sails,speed:.35+random()*.2});
   scene.add(body);placed++;
  }
  stats.windmills=placed;
 }

 if(face.props.includes('tulips')){
  let rows=0;
  for(const at of [.12,.36,.63,.88]){
   const s=track.length*at,spot=fieldSpot(track,s,34,24);if(!spot||pitClear(s))continue;
   const f=trackFrame(track,s),across=[f.rx*spot.side,f.rz*spot.side];
   const palette=[TULIPS[Math.floor(random()*TULIPS.length)],TULIPS[Math.floor(random()*TULIPS.length)]];
   for(let r=0;r<10;r++){
    const lateral=r*2.4-10;
    box(mats.white,spot.x+across[0]*lateral,.18,spot.z+across[1]*lateral,1.5,.36,34,spot.yaw,palette[r%2]);
    rows++;
   }
  }
  stats.tulipRows=rows;
 }

 if(face.props.includes('fences')){
  // A farm fence on both sides, a little beyond the steel guard, wherever the field is open.
  const step=4;let posts=0;
  for(let s=0;s<track.length;s+=step){
   if(pitClear(s))continue;
   for(const side of [-1,1]){
    const f=trackFrame(track,s),x=f.x+f.rx*side*17,z=f.z+f.rz*side*17;
    if(nearestTrack(track,x,z).distance<16.5)continue;
    trackside(s,side*17,.55,.16,1.1,.16,mats.wood);
    for(const y of [.45,.9])guardRail(s,side*17,y,.07,.12,step,mats.wood);
    posts++;
   }
  }
  stats.fencePosts=posts;
 }

 if(face.props.includes('hay')){
  const bale=new T.CylinderGeometry(.75,.75,1.25,14);bale.rotateZ(Math.PI/2);
  const spots=[];
  for(let i=0;i<70&&spots.length<36;i++){
   const s=random()*track.length,spot=fieldSpot(track,s,24+random()*45,20);
   if(spot&&!pitClear(s))spots.push(spot);
  }
  const hay=new T.InstancedMesh(bale,new T.MeshStandardMaterial({color:'#c9a65a',roughness:1}),spots.length),o=new T.Object3D();
  spots.forEach((p,i)=>{o.position.set(p.x,.75,p.z);o.rotation.set(0,p.yaw+random()*Math.PI,0);o.scale.setScalar(.9+random()*.25);o.updateMatrix();hay.setMatrixAt(i,o.matrix);});
  hay.computeBoundingSphere();hay.name='hay bales';scene.add(hay);
  stats.hayBales=spots.length;
 }

 if(face.props.includes('tyres')){
  // Painted tyre walls on the outside of every bend, three tyres high.
  const tyre=new T.CylinderGeometry(.38,.38,.26,12);
  const spots=[];
  for(const {start,direction} of turns){
   for(let s=start-6;s<start+34;s+=.8){
    const f=trackFrame(track,s),lateral=-direction*11.3,x=f.x+f.rx*lateral,z=f.z+f.rz*lateral;
    if(nearestTrack(track,x,z).distance<10.6)continue;
    for(let h=0;h<3;h++)spots.push({x,z,y:.13+h*.26,paint:Math.floor(s/2.4)%2});
   }
  }
  const black=new T.InstancedMesh(tyre,new T.MeshStandardMaterial({color:'#ffffff',roughness:.9}),spots.length),o=new T.Object3D();
  spots.forEach((p,i)=>{o.position.set(p.x,p.y,p.z);o.rotation.set(0,0,0);o.updateMatrix();black.setMatrixAt(i,o.matrix);black.setColorAt(i,new T.Color(p.paint&&p.y>.3&&p.y<.5?'#e8e4da':'#1d1e20'));});
  black.computeBoundingSphere();black.name='tyre walls';scene.add(black);
  stats.tyres=spots.length;
 }

 if(face.props.includes('flags')){
  const colours=['#ff8b3d','#ffd633','#1d2026','#e8e4da'];let flags=0;
  for(let s=4;s<70;s+=6)for(const side of [-1,1]){
   trackside(s,side*12.4,3,.08,6,.08,mats.steel);
   trackside(s+.7,side*12.4,5.3,.03,1.1,1.4,mats.white,colours[(flags++)%colours.length]);
  }
  stats.flags=flags;
 }

 return {tick(dt){for(const w of spinning)w.sails.rotation.z-=w.speed*dt;},stats};
}

// The building on the pit side of the start straight, one 8 m bay at `s`.
export function pitBay(face,s,trackside,mats,random){
 const side=1;
 if(face.pit==='chalet'){
  trackside(s,side*18,1.5,7.2,3,7.9,mats.plaster);
  trackside(s,side*14.36,1.25,.14,2.5,5.6,mats.wood);
  // A wide wooden roof leaning down to both sides.
  for(const tilt of [-1,1])trackside(s,side*(18+tilt*2.05),3.55,4.6,.3,8.2,mats.darkWood,null,tilt*-.42);
  trackside(s,side*18,2.75,7.6,.22,8.0,mats.wood);
  return;
 }
 if(face.pit==='containers'){
  for(let level=0;level<2;level++){
   const colour=CONTAINER_COLOURS[Math.floor(random()*CONTAINER_COLOURS.length)];
   trackside(s,side*(17.6+level*.4),1.3+level*2.62,2.44,2.6,7.6,mats.ribbed,colour);
  }
  trackside(s,side*15.9,5.4,.1,.6,7.4,mats.white,'#ff8b3d');
  return;
 }
 // Clubhouse: red brick with a white trim and a glass room on top.
 trackside(s,side*18,1.65,7.2,3.3,7.9,mats.brick);
 trackside(s,side*14.33,1.35,.17,2.55,5.7,mats.steel);
 trackside(s,side*18,3.46,8.0,.28,7.95,mats.white);
 trackside(s,side*18,3.92,6.8,.64,7.85,mats.glass);
}
