import {trackFrame} from './race-core.mjs?v=marina-cups-1';
// Recreate the approach, not the outcome. The ordinary collision solver
// determines which car trips, the impulse and how each one lands.
export function prepareCrash(physics,kind,at=45){
 const pair=kind==='pair',launch=kind==='launch';
 for(const e of physics.entries){
  const i=e.index,active=!i||pair&&i===1;
  const s=at+(active?i*.8:80+i*9),f=trackFrame(physics.track,s);
  let lane=!physics.rails&&!pair&&!i?6.45:active?(pair?(i?5:-5):-4):e.r.lane;
  const dir=active?(pair?(i?-.41:.41):launch?.36:.59):0;
  // Keep the review approach's initial gap to the rail at the outer front corner.
  if(physics.rails&&kind==='roll'&&!i){
   const h=e.body.shapes[0].halfExtents;
   lane-=(h.x-.98)*Math.cos(dir)+(h.z-2.14)*Math.sin(dir);
  }
  Object.assign(e.s,{x:f.x+lane*f.rx,z:f.z+lane*f.rz,heading:Math.atan2(f.tx,f.tz)+dir,u:active?58:28,v:0,yawRate:0});
  if(!physics.rails&&!pair&&!i)Object.assign(e.s,{heading:Math.atan2(f.tx,f.tz),u:45,v:launch?24:35});
  Object.assign(e.r,{distance:s,s:f.s,gate:Math.floor(s/physics.track.length*4)});
  physics.placeBody(e);physics.sync(e,false);
 }
}
