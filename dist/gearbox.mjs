// A six-speed automatic gearbox for the race car.
// Each gear's top is the road speed (m/s) at which the engine reaches the red line.
// In an upshift the push fades, then comes back stronger than before and settles.
// It works like a race car's: it is over before the push has gone.
// Downshifts happen while slowing and do not cut the drive.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const GEARBOX=Object.freeze({
 tops:Object.freeze([17.5,28.5,39.5,50.5,61.5,73]),
 redline:7600,idle:1050,launch:3600,
 // Length of an upshift (s), how much of it the push takes to fade, and the share of the push that stays.
 shift:.10,fall:.08,keep:.33,
 // After the shift: time for the push to return (s), how much extra it brings, and how fast that fades (s).
 rise:.04,kick:.7,fade:.22,
 // Drop a gear when the lower one would turn below this share of the red line.
 down:.74,
 // Keeps average push close to the old smooth engine; tuned by lap time.
 gain:.981,
});
// since: time since the last upshift ended. pull: push now as a share of the usual push.
// surge: 0 to 1, how much of the extra push after an upshift reaches the road.
export function createGearbox(){return{gear:1,shiftLeft:0,shiftFrom:0,rpm:GEARBOX.idle,shifts:0,downs:0,since:9,pull:1,surge:0};}
// Tells the sound and the exhaust flash, once per upshift, that the push is coming back.
// It counts shifts, so one that starts and ends between two drawn frames still shows.
export function watchUpshifts(){
 let seen=null;
 return box=>{
  if(!box){seen=null;return false;}
  if(box.shifting)return false;
  const done=seen!==null&&box.shifts>seen;seen=box.shifts;return done;
 };
}
const ease=x=>{const k=clamp(x,0,1);return k*k*(3-2*k);};
const spin=(box,gear,u)=>box.redline*Math.max(0,u)/box.tops[gear-1];
// Advances the gearbox and returns the factor for the engine's push this step.
// hold is the factor that just keeps the car at its speed against the air and rolling drag.
export function stepGearbox(s,box,gas,dt,hold=0){
 const g=s.gearbox??=createGearbox(),u=s.u,last=box.tops.length;
 if(g.shiftLeft>0)g.shiftLeft=Math.max(0,g.shiftLeft-dt);
 else if(g.gear<last&&u>=box.tops[g.gear-1]){g.shiftFrom=g.rpm;g.gear++;g.shiftLeft=box.shift;g.shifts++;}
 else if(g.gear>1&&u<box.tops[g.gear-2]*box.down){g.gear--;g.downs++;}
 const free=spin(box,g.gear,u),floor=g.gear===1?box.idle+(box.launch-box.idle)*clamp(gas,0,1):box.idle;
 let rpm=Math.max(floor,free);
 if(g.shiftLeft>0){rpm=g.shiftFrom+(rpm-g.shiftFrom)*ease(1-g.shiftLeft/box.shift);}
 g.rpm=Math.min(rpm,box.redline*1.03);
 // A mild torque curve: the push builds as the engine revs up through each gear.
 const r=clamp(Math.max(floor,free)/box.redline,0,1),curve=(.86+.22*r-.08*r*r)*box.gain;
 const still=clamp(Math.max(hold,curve*box.keep),0,curve);let push;
 if(g.shiftLeft>0){g.since=0;push=curve+(still-curve)*ease((box.shift-g.shiftLeft)/box.fall);}
 else{
  g.since=Math.min(9,g.since+dt);
  const extra=1+box.kick*Math.exp(-Math.max(0,g.since-box.rise)/box.fade);
  push=still+(curve*extra-still)*ease(g.since/box.rise);
 }
 g.pull=push/curve;g.surge=clamp((g.pull-1)/box.kick,0,1)*clamp(gas,0,1);
 return push;
}
