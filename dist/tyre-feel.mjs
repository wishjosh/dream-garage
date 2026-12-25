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
// How dark a mark the car leaves, from 0 (none) up. Every car follows the same rule: a slide
// leaves a dark mark, and braking with about 40% of the front grip or more leaves a fainter one
// that darkens with the braking. With tyre marks switched off, only a drift still draws.
const BRAKE_MARK=Object.freeze({from:.39,full:.77,faint:.36,dark:.5,minSpeed:6});
export function markStrength(racer,{tyres=true}={}){
 if(!racer)return 0;
 if(racer.drifting)return .6;
 if(!tyres)return 0;
 if(tyreSlip({...racer,driftLevel:0})>=TYRE_FEEL.marks)return .6;
 const use=Number(racer.brakeUse)||0;
 if(!racer.braking||use<BRAKE_MARK.from||!(racer.speed>BRAKE_MARK.minSpeed))return 0;
 return BRAKE_MARK.faint+(BRAKE_MARK.dark-BRAKE_MARK.faint)*clamp((use-BRAKE_MARK.from)/(BRAKE_MARK.full-BRAKE_MARK.from),0,1);
}

// Smoke and skid marks follow the visual hubs, without moving the physics contacts.
export function tyrePosition(racer,i){
 const p=racer.wheels[i].position,d=racer.tyreOffsets?.[i];
 if(!d)return p;
 const c=Math.cos(racer.heading),s=Math.sin(racer.heading);
 return [p[0]+c*d.x+s*d.z,p[1]+d.y,p[2]+c*d.z-s*d.x];
}
