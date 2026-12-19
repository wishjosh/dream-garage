const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rad=n=>n*Math.PI/180;
export const BODY_FEEL=Object.freeze({
 tavaculo:Object.freeze({rollGain:rad(.41),pitchGain:rad(.40),maxRoll:rad(5.6),maxPitch:rad(3.1),squatGain:rad(.26),maxSquat:rad(2.6),squatLoad:.08,squatRelease:.18,frequency:10,pitchFrequency:22,damping:.78}),
 f2002:Object.freeze({rollGain:rad(.20),pitchGain:rad(.12),maxRoll:rad(1.6),maxPitch:rad(.9),maxSquat:rad(.9),frequency:15,pitchFrequency:15,damping:.9})
});
export function createBodyMotion(){return{roll:0,rollVelocity:0,pitch:0,pitchVelocity:0,squat:0};}
// Deliberately expressive sprung body pose, driven by achieved acceleration.
// The tail settles under a push and eases up slowly while a gear changes, so the nose never drops
// as if the car had braked. Real braking lets go of the squat at once and dips the nose.
// Wheels and collision shape stay on the flat road. This is not 3-D suspension.
export function stepBodyMotion(state,{ax=0,ay=0,speed=0},car,dt){
 const c=BODY_FEEL[car]||BODY_FEEL.tavaculo;
 if(!Number.isFinite(dt)||dt<=0)return state;
 const weight=clamp(Math.abs(speed)/1.5,0,1);
 const squat=clamp(ax*(c.squatGain??c.pitchGain)*weight,0,c.maxSquat),braking=clamp(-ax/3,0,1);
 const ease=squat>state.squat?c.squatLoad||0:(c.squatRelease||0)*(1-braking);
 state.squat=ease>0?state.squat+(squat-state.squat)*-Math.expm1(-dt/ease):squat;
 const targets={roll:clamp(ay*c.rollGain*weight,-c.maxRoll,c.maxRoll),pitch:clamp(-ax*c.pitchGain*weight,0,c.maxPitch)-state.squat};
 const count=Math.ceil(dt/(1/240)),h=dt/count;
 for(let i=0;i<count;i++)for(const key of ['roll','pitch']){
  const velocity=key+'Velocity',rate=key==='roll'?c.frequency:c.pitchFrequency;
  state[velocity]+=(rate*rate*(targets[key]-state[key])-2*c.damping*rate*state[velocity])*h;
  state[key]+=state[velocity]*h;
  const low=key==='roll'?-c.maxRoll:-c.maxSquat,high=key==='roll'?c.maxRoll:c.maxPitch;
  if(state[key]<low||state[key]>high){state[key]=clamp(state[key],low,high);state[velocity]=0;}
 }
 return state;
}
