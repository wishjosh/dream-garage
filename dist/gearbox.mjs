// A six-speed automatic gearbox for the race car.
// Each gear's top is the road speed (m/s) at which the engine reaches the red line.
// An upshift cuts the drive briefly, as a real shift does, so the push comes in steps.
// Downshifts happen while slowing and do not cut the drive.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const GEARBOX=Object.freeze({
 tops:Object.freeze([17.5,28.5,39.5,50.5,61.5,73]),
 redline:7600,idle:1050,launch:3600,
 shift:.13,cut:.28,
 // Drop a gear when the lower one would turn below this share of the red line.
 down:.74,
 // Keeps average push close to the old smooth engine; tuned by lap time.
 gain:1.07,
});
export function createGearbox(){return{gear:1,shiftLeft:0,shiftFrom:0,rpm:GEARBOX.idle,shifts:0,downs:0};}
const spin=(box,gear,u)=>box.redline*Math.max(0,u)/box.tops[gear-1];
// Advances the gearbox and returns the factor for the engine's push this step.
export function stepGearbox(s,box,gas,dt){
 const g=s.gearbox??=createGearbox(),u=s.u,last=box.tops.length;
 if(g.shiftLeft>0)g.shiftLeft=Math.max(0,g.shiftLeft-dt);
 else if(g.gear<last&&u>=box.tops[g.gear-1]){g.shiftFrom=g.rpm;g.gear++;g.shiftLeft=box.shift;g.shifts++;}
 else if(g.gear>1&&u<box.tops[g.gear-2]*box.down){g.gear--;g.downs++;}
 const free=spin(box,g.gear,u),floor=g.gear===1?box.idle+(box.launch-box.idle)*clamp(gas,0,1):box.idle;
 let rpm=Math.max(floor,free);
 if(g.shiftLeft>0){const k=1-g.shiftLeft/box.shift;rpm=g.shiftFrom+(rpm-g.shiftFrom)*k*k*(3-2*k);}
 g.rpm=Math.min(rpm,box.redline*1.03);
 // A mild torque curve: the push builds as the engine revs up through each gear.
 const r=clamp(Math.max(floor,free)/box.redline,0,1),curve=(.86+.22*r-.08*r*r)*box.gain;
 return g.shiftLeft>0?curve*box.cut:curve;
}
