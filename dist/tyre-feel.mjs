// How close the tyres are to letting go, from 0 (well within grip) to 1 (sliding).
// The tyre model reports how much of each axle's grip is in use; above about 90% a
// real tyre starts to squeal, so sound and marks begin there.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const TYRE_FEEL=Object.freeze({from:.9,span:.45,minSpeed:4,fullSpeed:10,marks:.45});
export function tyreSlip(racer){
 if(!racer)return 0;
 const use=Number(racer.tyreUse)||0,speed=Number(racer.speed)||0;
 const slide=clamp((use-TYRE_FEEL.from)/TYRE_FEEL.span,0,1)*clamp((speed-TYRE_FEEL.minSpeed)/(TYRE_FEEL.fullSpeed-TYRE_FEEL.minSpeed),0,1);
 return Math.max(slide,clamp(Number(racer.driftLevel)||0,0,1));
}
