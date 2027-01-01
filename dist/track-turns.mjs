import {angleDelta,trackFrame} from './race-core.mjs?v=marina-cups-1';
// The bends of a course in metres along the lap; direction 1 is a left-hand bend.
export function flatCircuitTurns(track){
 const turns=[];
 let corner=null;
 for(let s=0;s<=track.length;s+=4){
  const a=trackFrame(track,s-6),b=trackFrame(track,s+6);
  const angle=angleDelta(Math.atan2(b.tx,b.tz),Math.atan2(a.tx,a.tz));
  const direction=Math.abs(angle)>.10?Math.sign(angle):0;
  if(corner&&corner.direction!==direction){
   if(s-corner.start>=16)turns.push({...corner,end:s});
   corner=null;
  }
  if(direction)corner??={start:s,direction};
 }
 if(corner&&track.length-corner.start>=16)turns.push({...corner,end:track.length});
 return turns;
}
