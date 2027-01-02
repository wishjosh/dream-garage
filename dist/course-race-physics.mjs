import {tournamentOf} from './race-coupes/catalog.mjs?v=songdo-garden-1';
import {RacePhysics as CityPhysics,FIXED_DT} from './studies/mixed-city/physics.mjs?v=songdo-garden-1';
import {trackFrame,nearestTrack,angleDelta,clamp} from './race-core.mjs?v=marina-cups-1';
import {vehicleConfig} from './race-handling.mjs?v=songdo-garden-1';
import {itemById} from './garage-core.mjs?v=songdo-garden-1';
import {LEVELS,BOOST_RIVALS,boostLevel} from './opponent-difficulty.mjs?v=pro-spread-1';
import {raceGridPace} from './race-lab.mjs?v=cleanup-six-1';
export {FIXED_DT};
// Rivals use the same tyre, brake and engine simulation as the player.
export class RacePhysics extends CityPhysics{
 constructor(track,racers,rigs,options={}){
  super(track,racers,rigs,options);
  this.crashes=true;
  this.kerbs=track.id==='marina-city-1'?0:7.395;
  this.lapFactor=tournamentOf(racers[0]?.car).lapFactor;
  this.opponentLevel=LEVELS[options.difficulty];
  if(this.opponentLevel && racers.length>4){
   this.opponentLevel={...this.opponentLevel,gridPace:raceGridPace(this.opponentLevel.gridPace,racers.length)};
  }
  this.masterGrid=options.difficulty==='master';
  let kit=null;
  if(this.masterGrid){
   this.opponentLevel={...this.opponentLevel,...this.opponentLevel.courses[track.id]};
   const engine=itemById('engine-gt');
   kit={force:engine.force,maxSpeed:engine.maxSpeed,rollingForce:engine.rollingForce,grip:itemById('tires-grip').grip,brake:itemById('brakes-sport').brake};
  }
  if(options.style==='boost'&&this.opponentLevel){
   this.opponentLevel=boostLevel(this.opponentLevel);
   kit={...kit,...Object.fromEntries(Object.entries(BOOST_RIVALS.kit).map(([key,value])=>[key,value*(kit?.[key]??1)]))};
  }
  if(kit)for(const e of this.entries.slice(1))e.config=vehicleConfig(e.r.car,kit);
 }
 // Scale the rate of the entire field, never the fixed collision step or tyre forces.
 step(dt,input,assist){
  const result=super.step(dt/this.lapFactor,input,assist);
  result.raceSeconds=result.steps*FIXED_DT*this.lapFactor;
  return result;
 }
 route(e){
  const profile=e.index?this.opponentLevel:null;
  const s=e.s,n=nearestTrack(this.track,s.x,s.z),speed=Math.abs(s.u),look=10+speed*(profile?.look??.58);
  const masterDriver=this.masterGrid&&e.index!==0;
  const lane=e.index?e.r.lane*(masterDriver?(profile.laneScale??1):.65):0,target=trackFrame(this.track,n.s+look);
  const desired=Math.atan2(target.x+target.rx*lane-s.x,target.z+target.rz*lane-s.z);
  const steer=Math.atan(2*(e.config.a+e.config.b)*Math.sin(angleDelta(desired,s.heading))/look)/e.config.maxSteer;
  // The faster drivers already start ahead. A spread gives the player someone
  // to catch without putting a slower car in front of the whole pack.
  const pace=profile?.gridPace?.[e.index-1];
  let targetSpeed=e.index?(profile?.straight??34)*(pace??1)-(pace===undefined?(e.index-1)*.6:0):35;
  for(let d=0;d<=240;d+=8){
   const a=trackFrame(this.track,n.s+d),b=trackFrame(this.track,n.s+d+10);
   const k=Math.max(.0005,Math.abs(angleDelta(Math.atan2(b.tx,b.tz),Math.atan2(a.tx,a.tz)))/10);
   const corner=Math.sqrt((profile?.corner??4.7)/k)*(pace??1),room=Math.max(0,d-speed*(profile?.reaction??.4)-(profile?.margin??5));
   targetSpeed=Math.min(targetSpeed,Math.sqrt(corner*corner+2*(profile?.deceleration??4.5)*room));
  }
  if(masterDriver){
   // Ease off near the outside edge, keeping grip for the return to the lane.
   targetSpeed*=clamp(1-.07*Math.max(0,Math.abs(n.lateral)-5.2),.65,1);
   // If a car occupies our line, leave braking room for its actual road speed.
   for(const other of this.entries){
    if(other===e)continue;
    const dx=other.s.x-s.x,dz=other.s.z-s.z,ahead=dx*n.tx+dz*n.tz;
    if(ahead<=0||ahead>32||Math.abs(dx*n.rx+dz*n.rz)>2.7)continue;
    const leadSpeed=Math.max(0,other.r.velocity[0]*n.tx+other.r.velocity[2]*n.tz);
    const room=ahead-5-speed*profile.reaction;
    targetSpeed=Math.min(targetSpeed,Math.sqrt(Math.max(0,leadSpeed*leadSpeed+2*profile.deceleration*room)));
   }
  }
  return{steer:clamp(steer,-1,1),throttle:clamp((targetSpeed-s.u)*.7,0,1),brake:clamp((s.u-targetSpeed)*.3,0,.9)};
 }
}
