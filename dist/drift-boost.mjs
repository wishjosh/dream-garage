// Boost race driving: left/right buttons that hold a bend, a drift started by tapping the brake
// while turning, and a boost filled by drifting. It wraps the player's car only. The ordinary
// race, the rivals and the tyre model are untouched.
import {DRIFT_PROFILES} from './drift-profiles.mjs?v=marina-cups-1';
import {clamp,angleDelta,trackFrame,nearestTrack} from './race-core.mjs?v=marina-cups-1';
import {DT} from './handling-physics.mjs?v=english-1';
import {steerGrip} from './race-handling.mjs?v=songdo-garden-1';
import {assistedSteer} from './driver-feel.mjs?v=shift-steer-1';
import {stepBodyMotion} from './body-motion.mjs?v=deeper-squat-1';

const deg=Math.PI/180;
export const DRIFT=Object.freeze({
 tap:.28,        // a brake press shorter than this is a tap; longer is ordinary braking
 buffer:.35,     // a tap still counts this long after the brake is released
 minSpeed:13,    // m/s, about 45 km/h
 angle:30*deg,   // how far the nose points into the bend
 grip:1.12,      // cornering force compared with full steering
 catch:.3,       // extra force near the outside edge, so a late start still makes the bend
 scrub:4.2,      // m/s lost per second at the full angle
 hold:.78,       // share of the bend's own speed limit that a long drift keeps instead of slowing further
 release:.32,    // letting go of the direction for this long ends the drift
 line:4.2,       // metres from the centre line towards the inside of the bend
});
export const BOOST=Object.freeze({fill:3,stock:2,seconds:2.6,push:6.2,limit:80});
const SIDE_LINE=5,HARD_KNOCK=.9,APPROACH=5;
const ROOM=Object.freeze({beside:5.5,width:2.9,edge:5.6,ahead:1.1});

// Curvature of the road just ahead; positive bends to the left.
function roadBend(track,s){
 const a=trackFrame(track,s+2),b=trackFrame(track,s+14);
 return angleDelta(Math.atan2(b.tx,b.tz),Math.atan2(a.tx,a.tz))/12;
}

// Sideways acceleration that follows the road while moving over to a line beside its centre.
function towardsLine(place,speed,line,strength){
 // Far from the line the approach stays shallow, so the car does not shoot across the road.
 const pull=1.15*clamp(line-place.lateral,-APPROACH,APPROACH)-1.6*speed*Math.sin(place.course);
 // Crossing the road steeply, the car comes back to its direction harder than it left it.
 const most=pull*place.course<0&&Math.abs(place.course)>.22?strength*2:strength;
 return speed*speed*place.bend+clamp(pull,-most,most);
}

// After a knock the ordinary car has its sideways speed damped. In a drift that would turn the car
// towards its nose, into the inside rail, so here a knock only costs speed.
function shakeOff(s,remaining){
 const v=Math.hypot(s.u,s.v);if(remaining<=0||v<1)return;
 const keep=1-1.2*clamp(remaining/.8,0,1)*DT/v;s.u*=keep;s.v*=keep;
}

// The thumb position that makes the ordinary steering help produce this wheel angle.
function thumbFor(angle,speed,c,grip){
 const want=Math.min(1,Math.abs(angle)/c.maxSteer),reach=raw=>assistedSteer(raw,speed,c.a+c.b,c.maxSteer,false,grip);
 if(reach(1)<=want)return Math.sign(angle);
 let low=0,high=1;
 for(let i=0;i<12;i++){const middle=(low+high)/2;if(reach(middle)<want)low=middle;else high=middle;}
 return Math.sign(angle)*high;
}

export function createArcade(physics){
 const track=physics.track,entry=physics.entries[0],ordinary=physics.drive.bind(physics);
 const profile=DRIFT_PROFILES[entry.r.car]??{...DRIFT,entry:5.5,recover:6.5,push:1};
 const state={mode:'grip',dir:0,slide:0,course:0,gauge:0,stock:0,boost:0,drifts:0,boosts:0};
 let braking=0,tapAge=9,loose=0,coast=0,asked=false;

 function reset(){
  Object.assign(state,{mode:'grip',dir:0,slide:0,gauge:0,stock:0,boost:0,drifts:0,boosts:0});
  braking=loose=coast=0;tapAge=9;asked=false;
 }
 function placeOf(s){
  const n=entry.nearCourse||nearestTrack(track,s.x,s.z),speed=Math.hypot(s.u,s.v);
  return {s:n.s,lateral:n.lateral,bend:roadBend(track,n.s),speed,
   course:angleDelta(s.heading+Math.atan2(s.v,Math.max(.1,s.u)),Math.atan2(n.tx,n.tz))};
 }
 // While drifting the game picks the line, so it also leaves room for the rivals: never across
 // one that is alongside, and around one that is being caught.
 function freeLine(place,line){
  let low=-ROOM.edge,high=ROOM.edge;const taken=[];
  for(const e of physics.entries){
   const n=e.nearCourse;if(e===entry||!n)continue;
   const gap=((n.s-place.s+track.length*1.5)%track.length)-track.length/2;
   if(Math.abs(gap)<ROOM.beside){if(n.lateral>place.lateral)high=Math.min(high,n.lateral-ROOM.width);else low=Math.max(low,n.lateral+ROOM.width);}
   else if(gap>0&&gap<ROOM.beside+Math.max(0,place.speed-e.r.speed)*ROOM.ahead)taken.push(n.lateral);
  }
  if(low>high)return clamp((low+high)/2,-ROOM.edge,ROOM.edge);
  const open=x=>x>=low-1e-6&&x<=high+1e-6&&taken.every(y=>Math.abs(x-y)>=ROOM.width-1e-6);
  const choices=[clamp(line,low,high),low,high,...taken.flatMap(y=>[y-ROOM.width,y+ROOM.width])].filter(open);
  // The nearest open line to where the car already is, with a lean towards the wanted one.
  return choices.length?choices.reduce((a,b)=>cost(b)<cost(a)?b:a):clamp(place.lateral,low,high);
  function cost(x){return Math.abs(x-line)+Math.abs(x-place.lateral);}
 }
 // One button means "over to that side of the road": the game keeps the angle the bend needs.
 function buttonSteer(s,turn,place){
  const c=entry.config,v=place.speed;
  if(v<7||Math.abs(place.course)>(turn?1:.5))return turn===Math.sign(place.course)&&Math.abs(place.course)>1?0:turn;
  // With no button down the car only settles parallel to the road; it does not take the bend.
  const pull=turn?towardsLine(place,v,turn*SIDE_LINE,5.5):clamp(-1.3*v*Math.sin(place.course),-3,3),curve=pull/(v*v);
  const L=c.a+c.b,slip=c.mass/L*(c.b/c.frontStiffness-c.a/c.rearStiffness);
  return thumbFor(curve*(L+slip*v*v)+(curve*v-s.yawRate)*.05,v,c,steerGrip(c,v));
 }
 function begin(s,turn){
  state.mode='drift';state.dir=turn;state.drifts++;loose=coast=0;tapAge=9;
  state.slide=-Math.atan2(s.v,Math.max(1,s.u));state.course=s.heading-state.slide;
 }
 function leave(){if(state.mode==='drift')state.mode='straighten';}

 function slideStep(s,input,turn,place){
  const c=entry.config,v=Math.max(1,place.speed),dir=state.dir,drifting=state.mode==='drift';
  const into=place.bend*dir>.004,wide=clamp(-place.lateral*dir/5,0,1),limit=(DRIFT.grip+DRIFT.catch*wide)*steerGrip(c,v);
  let pull;
  if(!drifting)pull=(into?v*v*place.bend*.85:0)+clamp(-2.2*v*Math.sin(place.course),-6,6);
  // Held past the end of the bend, the car stays on its line instead of turning into the rail.
  else if(turn===dir)pull=towardsLine(place,v,freeLine(place,dir*DRIFT.line),5);
  else pull=v*v*place.bend*.75;
  pull=clamp(pull,-limit,limit);
  const before=s.heading;
  state.course+=pull/v*DT;
  state.slide+=((drifting?dir*profile.angle:0)-state.slide)*(1-Math.exp(-DT*(drifting?profile.entry:profile.recover)));
  const gas=Number(input.throttle)||0,bite=Math.abs(Math.sin(state.slide))/Math.sin(profile.angle);
  // The slide costs speed only down to what the bend allows, so a long bend is worth drifting through.
  const held=into?Math.sqrt(DRIFT.grip*steerGrip(c,v)/Math.abs(place.bend))*DRIFT.hold:0,scrub=profile.scrub*bite*clamp((v-held)/2+.5,0,1);
  const push=profile.push*gas*c.engine/c.mass*.5*clamp(1-(v/c.maxSpeed)**4,0,1);
  const ax=push-(v*.018+.46*v*v/c.mass)-scrub-(gas?0:1.6)-(Number(input.brake)||0)*c.brake/c.mass*.7;
  const speed=Math.max(0,v+ax*DT);
  s.heading=state.course+state.slide;
  s.u=speed*Math.cos(state.slide);s.v=-speed*Math.sin(state.slide);
  s.yawRate=angleDelta(s.heading,before)/DT;
  s.x+=speed*Math.sin(state.course)*DT;s.z+=speed*Math.cos(state.course)*DT;
  // The front wheels point where the car is going, against the slide.
  s.steer+=(clamp(-state.slide*.55,-.3,.3)-s.steer)*(1-Math.exp(-DT*12));
  s.push=ax;s.ax+=(ax-s.ax)*(1-Math.exp(-DT*9));s.ay+=(pull-s.ay)*(1-Math.exp(-DT*9));
  s.gas=gas;s.braking=Number(input.brake)||0;s.reverse=false;s.reverseBlocked=false;s.powerSlip=0;
  s.beta=-state.slide;s.handling='oversteer';s.time+=DT;s.wheelAngle+=s.u*DT/.33;
  if(drifting){
   if(state.stock<BOOST.stock)state.gauge+=DT/BOOST.fill*bite*clamp(v/30,.4,1.3)*(into?1:.35);
   if(state.gauge>=1){state.stock++;state.gauge=state.stock<BOOST.stock?state.gauge-1:0;}
  }else if(Math.abs(state.slide)<2.5*deg)settle(s);
 }
 function settle(s){
  state.mode='grip';state.slide=0;s.steer*=.3;s.handling='grip';entry.inputSteer=0;
 }

 function drive(e,input,assist){
  if(e!==entry)return ordinary(e,input,assist);
  const s=e.s,wheel=Number.isFinite(input.steer)?input.steer:0;
  const turn=Math.sign((input.left?1:0)-(input.right?1:0))||(Math.abs(wheel)>.35?Math.sign(wheel):0);
  if(input.brake)braking+=DT;
  else{if(braking>0&&braking<DRIFT.tap)tapAge=0;braking=0;}
  tapAge+=DT;
  // Let the circuit tyres and sand resistance take over off the pavement.
  const looseSurface=e.r.surface==='runoff'||e.r.surface==='grass'||e.r.surface==='pit';
  if(looseSurface&&state.mode!=='grip')settle(s);
  const place=placeOf(s),ready=!looseSurface&&place.speed>DRIFT.minSpeed&&!input.reverse&&!input.brake&&e.impactRecovery<HARD_KNOCK&&Math.abs(place.course)<1.2;
  if(state.mode!=='drift'&&turn&&tapAge<DRIFT.buffer&&ready)begin(s,turn);
  if(state.mode==='drift'){
   loose=turn===state.dir?0:loose+DT;coast=input.throttle?0:coast+DT;
   if(loose>profile.release||turn===-state.dir||coast>.7||braking>DRIFT.tap||place.speed<9)leave();
  }
  if(asked&&state.stock&&!state.boost){state.stock--;state.boost=BOOST.seconds;state.boosts++;}
  asked=false;
  if(state.mode!=='grip'&&e.impactRecovery>0){
   // Rubbing a rival nudges the car and the drift goes on; a hard hit ends it.
   const angle=-Math.atan2(s.v,Math.max(1,s.u));
   if(Math.abs(angle)>1||place.speed<6)settle(s);
   else{state.slide=angle;state.course=s.heading-angle;if(e.impactRecovery>HARD_KNOCK)leave();}
  }
  if(state.mode==='grip'){
   const helped=assist&&!input.reverse&&!Number.isFinite(input.steer);
   ordinary(e,helped?{...input,left:false,right:false,drift:false,steer:ease(buttonSteer(s,turn,place))}:{...input,drift:false},assist);
   if(!helped)e.helped=0;
  }else{
   slideStep(s,input,turn,place);
   shakeOff(s,e.impactRecovery);e.impactRecovery=Math.max(0,e.impactRecovery-DT);
   stepBodyMotion(e.motion,{ax:s.push,ay:s.ay,speed:Math.hypot(s.u,s.v)},e.r.car,DT);
   Object.assign(e.r,{rawSteer:turn,commandedSteer:0,stabilityAssist:!!assist,drifting:state.mode==='drift',driftLevel:Math.min(1,Math.abs(state.slide)/profile.angle),reverseBlocked:false,driveMode:input.brake?'brake':input.throttle?'forward':'coast',braking:!!input.brake});
  }
  if(state.boost){
   state.boost=Math.max(0,state.boost-DT);
   const v=Math.hypot(s.u,s.v);
   if(s.u>2&&v<BOOST.limit){const more=1+BOOST.push*DT/v;s.u*=more;s.v*=more;}
  }
  e.r.boosting=state.boost>0;
 }
 // Buttons are on or off, so the wheel needs a moment to get there.
 function ease(target){
  entry.helped=(entry.helped??0)+clamp(target-(entry.helped??0),-4.5*DT,4.5*DT);
  return entry.helped;
 }
 physics.onCrash=e=>{
  if(e!==entry)return;
  state.mode='grip';state.slide=state.boost=0;tapAge=9;asked=false;
 };
 physics.drive=drive;
 const recover=physics.recover.bind(physics);
 physics.recover=(r,options)=>{const done=recover(r,options);if(r===entry.r&&done!==false){state.mode='grip';state.slide=0;state.boost=0;tapAge=9;}return done;};
 return {state,reset,boost(){asked=state.stock>0;return asked;},
  // Told by the touch itself, so a quick tap between two drawn frames still counts.
  tap(){tapAge=0;},course:()=>state.mode==='grip'?null:state.course};
}
