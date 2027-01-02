// Both lanes use the same distance, shift windows and fixed clock.
export const LENGTH=475;
export const STEP=1/120;
export const NONE=0,EARLY=1,LATE=2,GOOD=3,PERFECT=4;
// Seconds from the start of a gear to the middle of its green zone. Even hands that are late in every gear reach the sixth
// before the view goes to the finish line, and good ones have about three seconds of it.
export const GEARS=Object.freeze([1.2,1.45,1.7,1.95,2.2]);
export const HARBOR=Object.freeze({length:LENGTH,shove:.56,gears:GEARS});
export const RUNWAY=Object.freeze({length:1000,shove:1.15,gears:Object.freeze([1.3,1.55,1.8,2.1,2.45,2.95,3.45])});
// Half widths of the zones (s): spot on, and good.
export const ZONE=Object.freeze({perfect:.08,good:.25});
// The dial: the needle starts a gear at `from`, the middle of the green zone is always at `mid`, and it stops at 1.
export const DIAL=Object.freeze({from:.3,mid:.8,idle:.12,ready:.72,lift:.6});
export const LIGHTS=Object.freeze({beat:.9,wait:.7,early:.1,hasty:.35,perfect:.25,good:.6,spin:2.5});
const RULE=Object.freeze({
 // The speed a clean run builds up: top (m/s), how fast it gets there (s), and how quickly a lost bit comes back (1/s).
 top:74,rise:7,back:.8,most:13,
 // Creeping on spinning wheels until the launch, and the share of that wait the launch wins back.
 creep:4,creepPush:2.6,credit:.5,
 // Spread each grade over a longer interval at runway speeds, where the engine adds less per second. Each perfect in a row adds a share.
 perfect:2.6,row:.15,early:-2.4,haste:2,late:-1,
 // A gear held at the end of the dial changes by itself after this long (s).
 stuck:1.6,
 // The race ends this long after the rival (s).
 wait:8,
});
// The view goes to the finish line this far before it (m).
export const FINISH_VIEW=36;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const speedAt=(t,power)=>RULE.top*power*(1-Math.exp(-t/RULE.rise));

// Where the needle stands after p seconds of pull in a gear.
export function dialAt(gear,p,gears=GEARS){
 const mid=gears[gear-1];
 // The last gear climbs all the way to the line and never comes to a stop.
 return mid?Math.min(1,DIAL.from+(DIAL.mid-DIAL.from)*p/mid):DIAL.from+.48*(1-Math.exp(-p/1.9));
}
// Seconds of pull at which the needle reaches a place on the dial.
const pullTo=(gear,at,gears)=>gears[gear-1]*(at-DIAL.from)/(DIAL.mid-DIAL.from);
export const zoneOf=(gear,half,gears=GEARS)=>[dialAt(gear,gears[gear-1]-half,gears),dialAt(gear,gears[gear-1]+half,gears)];
export function gradeOf(error){
 const off=Math.abs(error);
 // A hair of rounding must not turn the edge of a zone into a miss.
 return off<=ZONE.perfect+1e-9?PERFECT:off<=ZONE.good+1e-9?GOOD:error<0?EARLY:LATE;
}

const NUMBERS=['pending','d','v','push1','push2','run','gear','p','stuck','row','shifts','launched','launch','changed','done','power'];
const newCar=(power,strip)=>({strip,pending:0,d:0,v:0,push1:0,push2:0,run:0,gear:1,p:0,stuck:0,row:0,shifts:0,launched:0,launch:NONE,changed:0,done:0,power,
 marks:new Uint8Array(strip.gears.length),errors:new Float64Array(strip.gears.length)});
// The lights start by themselves.
const newState=(power,strip,other)=>({n:0,e:0,lit:LIGHTS.wait,green:LIGHTS.wait+2*LIGHTS.beat,me:newCar(power,strip),rival:newCar(other,strip)});
function copyCar(to,from){
 for(let i=0;i<NUMBERS.length;i++)to[NUMBERS[i]]=from[NUMBERS[i]];
 for(let i=0;i<from.marks.length;i++){to.marks[i]=from.marks[i];to.errors[i]=from.errors[i];}
}
function copyState(to,from){
 to.n=from.n;to.e=from.e;to.lit=from.lit;to.green=from.green;
 copyCar(to.me,from.me);copyCar(to.rival,from.rival);
}
// Speed on the road: the clean run plus the shove of the last change.
export const speedOf=c=>c.v+c.push2/c.strip.shove;

// Blend the previous needle into the advancing next gear before the next tap can count.
// A shorter RPM drop at higher speeds keeps the engine singing through the shift.
export function shiftFeel(c,since,lead=0){
 const gears=c.strip.gears,at=dialAt(c.gear,c.p+lead,gears);
 const base=gear=>gear<=1?DIAL.from:.51+.018*Math.min(gear-2,6);
 const rev=(gear,dial)=>dial<DIAL.mid?DIAL.mid-(DIAL.mid-dial)*(DIAL.mid-base(gear))/(DIAL.mid-DIAL.from):dial;
 const t=clamp(since/.24,0,1);
 let dial=at,rpm=rev(c.gear,at);
 if(c.shifts&&t<1){
  const last=c.shifts-1,prev=dialAt(c.gear-1,gears[last]+c.errors[last],gears);
  const weight=1-t*t*(3-2*t);
  dial+=(prev-at)*weight;
  rpm+=(rev(c.gear-1,prev)-rpm)*weight;
 }
 const dip=c.shifts&&t<1?Math.sin(Math.PI*t)**2:0;
 return {dial,rpm:900+6750*rpm,pull:1-.12*dip,shifting:dip>0};
}

function reward(c,grade){
 c.row=grade===PERFECT?c.row+1:0;
 c.push1+=grade===PERFECT?RULE.perfect*(1+RULE.row*(c.row-1)):grade===EARLY?RULE.early:grade===LATE?RULE.late:0;
}
function launch(c,t,green){
 const wait=Math.max(0,t-green);
 c.launched=1;c.gear=1;c.p=0;c.changed=t;c.run=RULE.credit*Math.min(wait,LIGHTS.spin);
 c.launch=wait<=LIGHTS.perfect?PERFECT:wait<=LIGHTS.good?GOOD:LATE;
 // Waiting at the light already costs metres, so a slow launch gets no second punishment.
 if(c.launch===PERFECT)reward(c,PERFECT);
}
function change(c,t){
 const i=c.gear-1,error=c.p-c.strip.gears[i],grade=gradeOf(error);
 c.marks[i]=grade;c.errors[i]=error;c.gear++;c.shifts++;c.p=0;c.stuck=0;c.changed=t;
 reward(c,grade);
 // The further ahead of the zone, the dearer: drumming on the glass must not beat watching the dial.
 if(grade===EARLY)c.push1+=RULE.early*RULE.haste*(-ZONE.good-error);
}
const canChange=c=>c.gear<=c.strip.gears.length&&c.p>=pullTo(c.gear,DIAL.lift,c.strip.gears);

// Moves one car by dt; t is the time at the end of it.
function run(c,t,dt,spinning){
 if(c.launched&&!c.done){
  let push=1;
  c.p+=dt;
  if(c.gear<=c.strip.gears.length){
   const fade=c.strip.gears[c.gear-1]+ZONE.good,end=pullTo(c.gear,1,c.strip.gears);
   // Past the green zone the pull fades, and at the end of the dial the speed stands still.
   if(c.p>fade)push*=clamp((end-c.p)/(end-fade),0,1);
   if(c.p>=end){c.p=end;c.stuck+=dt;if(c.stuck>RULE.stuck)change(c,t);}
  }
  c.run+=dt;
  const clean=speedAt(c.run,c.power),gain=RULE.top*c.power/RULE.rise*Math.exp(-c.run/RULE.rise);
  c.v=Math.max(0,c.v+dt*push*Math.min(RULE.most,gain+RULE.back*(clean-c.v)));
 }else if(spinning)c.v=Math.min(RULE.creep,c.v+RULE.creepPush*dt);
 const move=c.push2/c.strip.shove*dt;
 c.push2+=(c.push1-c.push2)/c.strip.shove*dt;c.push1-=c.push1/c.strip.shove*dt;
 const before=c.d;
 // A shove backwards may slow the car, never roll it back.
 c.d+=Math.max(0,c.v*dt+move);
 if(!c.done&&c.d>=c.strip.length)c.done=t-dt*(c.d-c.strip.length)/Math.max(1e-6,c.d-before);
}

function tap(s,t,c){
 if(c.launched){if(canChange(c)&&!c.done)change(c,t);return;}
 // The first early tap settles it, so drumming at the lights cannot catch the green one.
 if(c.pending)return;
 // Just before green counts as green, any earlier starts a little late.
 if(t>=s.green)go(s,t,c);else c.pending=t>=s.green-LIGHTS.early?s.green:s.green+LIGHTS.hasty;
}
function go(s,t,c){c.pending=0;launch(c,t,s.green);}

// One fixed step, cut at the exact moment of every tap, light and change of the rival.
function step(s,plan,taps){
 const end=(s.n+1)*STEP;
 let t=s.n*STEP;
 for(;;){
  const {rival}=s,own=taps[s.e],i=rival.gear-1;
  const input=own?.time<end?own.time:Infinity;
  const mine=s.me.launched?Infinity:s.me.pending||s.green+LIGHTS.spin;
  const theirs=rival.done?Infinity:!plan?(rival.launched?Infinity:rival.pending||s.green+LIGHTS.spin):!rival.launched?s.green+plan.react:i<rival.strip.gears.length?rival.changed+rival.strip.gears[i]+plan.errors[i]:Infinity;
  const next=Math.max(t,Math.min(input,mine,theirs)),stop=next<end?next:end;
  if(stop>t){
   // The wheels only spin once the light is green.
   const from=Math.max(t,Math.min(stop,s.green)),spin=stop-from;
   for(let k=0;k<2;k++){
    const c=k?rival:s.me;
    if(c.launched)run(c,stop,stop-t,false);else if(spin>0)run(c,stop,spin,true);
   }
   t=stop;
  }
  if(stop===end)break;
  if(next>=input&&input<=Math.min(mine,theirs)){s.e++;tap(s,t,own.lane===2?rival:s.me);}
  else if(mine<=theirs)go(s,t,s.me);
  else if(!rival.launched)go(s,t,rival);
  else change(rival,t);
 }
 s.n++;
}

// Taps arrive a little after the frame they belong to, and frames are 8 to 100 ms long. So a second copy of the
// race waits a quarter of a second behind; a late tap goes back to it and the time since then is worked out again.
const BEHIND=.25;
export function createRace({plan,power=1,strip=HARBOR,otherPower=1}){
 const base=newState(power,strip,otherPower),live=newState(power,strip,otherPower),taps=[];
 let stale=false;
 const runTo=(s,time)=>{while((s.n+1)*STEP<=time+1e-9)step(s,plan,taps);};
 return {
  plan,state:live,me:live.me,rival:live.rival,
  tap(time,lane=1){
   if(lane!==1&&(lane!==2||plan))return;
   const t=Math.max(time,base.n*STEP);
   let at=taps.length;while(at>base.e&&taps[at-1].time>t)at--;
   taps.splice(at,0,{time:t,lane});
   if(t<live.n*STEP||at<live.e)stale=true;
  },
  advance(time){
   runTo(base,time-BEHIND);
   if(stale){copyState(live,base);stale=false;}
   runTo(live,time);
  },
  // Time the drawn picture is ahead of the last whole step.
  lead:time=>clamp(time-live.n*STEP,0,STEP),
  // 0 dark, 1 red, 2 amber, 3 green
  lamp(time){const {lit,green}=live;return time<lit?0:time<lit+LIGHTS.beat?1:time<green?2:3;},
  get over(){const {me,rival}=live;return !me.done&&rival.done>0&&live.n*STEP>rival.done+RULE.wait;},
  // 1 or 2; the exact moments at the line decide.
  rank(){const {me,rival}=live;return me.done&&(!rival.done||me.done<=rival.done)?1:2;},
 };
}

// Rivals follow the very same rules. They differ only in how quickly and how evenly they tap.
export const RIVALS=Object.freeze([
 {react:.74,reactSpread:.12,spread:.34},
 {react:.55,reactSpread:.1,spread:.25},
 {react:.45,reactSpread:.1,spread:.18},
 {react:.39,reactSpread:.05,spread:.12},
 {react:.26,reactSpread:.035,spread:.071},
]);
export function seeded(seed){let n=seed>>>0||1;return()=>{n=(n+0x6d2b79f5)>>>0;let t=Math.imul(n^n>>>15,1|n);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
// A child who loses twice in a row meets the same rival a little slower off the line and less even, until it is beaten.
export const easier=(rival,losses)=>{const e=Math.min(.6,.15*Math.max(0,losses-1));return e?{...rival,react:rival.react+e,spread:rival.spread+e*.35}:rival;};
export function makePlan({react,reactSpread,spread},random=Math.random,strip=HARBOR){
 const bell=()=>Math.sqrt(-2*Math.log(1-random()))*Math.cos(2*Math.PI*random());
 return {react:clamp(react+reactSpread*bell(),.16,1.2),errors:strip.gears.map(()=>clamp(spread*bell(),-.35,.5))};
}
// Better parts help a little: an engine is worth about half a car length, the best car with it a little over one.
export const powerOf=({force=1,maxSpeed=1}={})=>1+.03*(force-1)+.01*(maxSpeed-1);

// A dead heat awards no point. Use the same milliseconds as the result board.
export function duelResult(race,score,target){
 const elapsed=c=>Math.round((c.done-race.state.green)*1000);
 const times=[elapsed(race.me),elapsed(race.rival)];
 const winner=times[0]===times[1]?0:times[0]<times[1]?1:2;
 const points=score.map((n,i)=>n+Number(winner===i+1));
 return {times,winner,points,complete:points.includes(target)};
}
