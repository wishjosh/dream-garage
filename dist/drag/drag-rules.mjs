// A straight 400 m against one rival, driven with a single button. Only numbers here: no screen, no sound.
// Two ways to play the same race. hold: press to pull, let go to change up. tap: the car pulls by itself, a tap changes up.
export const LENGTH=400;
export const STEP=1/120;
export const NONE=0,EARLY=1,LATE=2,GOOD=3,PERFECT=4;
// Seconds from the start of a gear to the middle of its green zone. The sixth gear runs to the line.
export const GEARS=Object.freeze([1.3,1.55,1.85,2.15,2.45]);
// Half widths of the zones (s): spot on, and good.
export const ZONE=Object.freeze({perfect:.08,good:.25});
// The dial: the needle starts a gear at `from`, the middle of the green zone is always at `mid`, and it stops at 1.
export const DIAL=Object.freeze({from:.3,mid:.8,idle:.12,ready:.72,lift:.6});
export const LIGHTS=Object.freeze({beat:.9,wait:.7,early:.1,hasty:.35,perfect:.25,good:.6,spin:2.5});
const RULE=Object.freeze({
 // The speed a clean run builds up: top (m/s), how fast it gets there (s), and how quickly a lost bit comes back (1/s).
 top:74,rise:7,back:.8,most:13,
 // A finger that comes back within this time never left (s).
 gap:.35,coast:1.3,
 // Creeping on spinning wheels until the launch, and the share of that wait the launch wins back.
 creep:4,creepPush:2.6,credit:.5,
 // Metres a grade wins or loses, spread over about a second. Each perfect in a row adds a share.
 perfect:2.6,row:.15,early:-2.4,haste:2,late:-1,shove:.28,
 // A gear held at the end of the dial changes by itself after this long (s).
 stuck:1.6,
 // The last metres need no finger: the view has gone to the finish line. The race ends this long after the rival (s).
 view:36,wait:8,
});
export const FINISH_VIEW=RULE.view;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const speedAt=(t,power)=>RULE.top*power*(1-Math.exp(-t/RULE.rise));

// Where the needle stands after p seconds of pull in a gear.
export function dialAt(gear,p){
 const mid=GEARS[gear-1];
 return mid?Math.min(1,DIAL.from+(DIAL.mid-DIAL.from)*p/mid):Math.min(.78,DIAL.from+.16*p);
}
// Seconds of pull at which the needle reaches a place on the dial.
const pullTo=(gear,at)=>GEARS[gear-1]*(at-DIAL.from)/(DIAL.mid-DIAL.from);
export const zoneOf=(gear,half)=>[dialAt(gear,GEARS[gear-1]-half),dialAt(gear,GEARS[gear-1]+half)];
export function gradeOf(error){
 const off=Math.abs(error);
 // A hair of rounding must not turn the edge of a zone into a miss.
 return off<=ZONE.perfect+1e-9?PERFECT:off<=ZONE.good+1e-9?GOOD:error<0?EARLY:LATE;
}

const NUMBERS=['d','v','push1','push2','run','gear','p','stuck','row','shifts','launched','launch','gas','lift','changed','done','power'];
const newCar=power=>({d:0,v:0,push1:0,push2:0,run:0,gear:1,p:0,stuck:0,row:0,shifts:0,launched:0,launch:NONE,gas:0,lift:-9,changed:0,done:0,power,
 marks:new Uint8Array(GEARS.length),errors:new Float64Array(GEARS.length)});
const newState=power=>({n:0,e:0,lit:Infinity,green:Infinity,pending:0,held:0,me:newCar(power),rival:newCar(1)});
function copyCar(to,from){
 for(let i=0;i<NUMBERS.length;i++)to[NUMBERS[i]]=from[NUMBERS[i]];
 for(let i=0;i<GEARS.length;i++){to.marks[i]=from.marks[i];to.errors[i]=from.errors[i];}
}
function copyState(to,from){
 to.n=from.n;to.e=from.e;to.lit=from.lit;to.green=from.green;to.pending=from.pending;to.held=from.held;
 copyCar(to.me,from.me);copyCar(to.rival,from.rival);
}
// Speed on the road: the clean run plus the shove of the last change.
export const speedOf=c=>c.v+c.push2/RULE.shove;

function reward(c,grade){
 c.row=grade===PERFECT?c.row+1:0;
 c.push1+=grade===PERFECT?RULE.perfect*(1+RULE.row*(c.row-1)):grade===EARLY?RULE.early:grade===LATE?RULE.late:0;
}
function launch(c,t,green){
 const wait=Math.max(0,t-green);
 c.launched=1;c.gear=1;c.p=0;c.changed=t;c.lift=t;c.run=RULE.credit*Math.min(wait,LIGHTS.spin);
 c.launch=wait<=LIGHTS.perfect?PERFECT:wait<=LIGHTS.good?GOOD:LATE;
 // Waiting at the light already costs metres, so a slow launch gets no second punishment.
 if(c.launch===PERFECT)reward(c,PERFECT);
}
function change(c,t){
 const i=c.gear-1,error=c.p-GEARS[i],grade=gradeOf(error);
 c.marks[i]=grade;c.errors[i]=error;c.gear++;c.shifts++;c.p=0;c.stuck=0;c.changed=t;
 reward(c,grade);
 // The further ahead of the zone, the dearer: drumming on the glass must not beat watching the dial.
 if(grade===EARLY)c.push1+=RULE.early*RULE.haste*(-ZONE.good-error);
}
const canChange=c=>c.gear<=GEARS.length&&c.p>=pullTo(c.gear,DIAL.lift);

// Moves one car by dt; t is the time at the end of it.
function run(c,t,dt,spinning){
 if(c.launched&&!c.done){
  const on=c.gas||t-c.lift<=RULE.gap||c.d>LENGTH-RULE.view;
  let push=on?1:0;
  if(on)c.p+=dt;else c.p=Math.max(0,c.p-dt*.6);
  if(c.gear<=GEARS.length){
   const fade=GEARS[c.gear-1]+ZONE.good,end=pullTo(c.gear,1);
   // Past the green zone the pull fades, and at the end of the dial the speed stands still.
   if(c.p>fade)push*=clamp((end-c.p)/(end-fade),0,1);
   if(c.p>=end){c.p=end;c.stuck+=dt;if(c.stuck>RULE.stuck)change(c,t);}
  }
  c.run+=dt;
  const clean=speedAt(c.run,c.power),gain=RULE.top*c.power/RULE.rise*Math.exp(-c.run/RULE.rise);
  c.v=Math.max(0,c.v+dt*(push*Math.min(RULE.most,gain+RULE.back*(clean-c.v))-(on?0:RULE.coast)));
 }else if(spinning)c.v=Math.min(RULE.creep,c.v+RULE.creepPush*dt);
 const move=c.push2/RULE.shove*dt;
 c.push2+=(c.push1-c.push2)/RULE.shove*dt;c.push1-=c.push1/RULE.shove*dt;
 const before=c.d;
 // A shove backwards may slow the car, never roll it back.
 c.d+=Math.max(0,c.v*dt+move);
 if(!c.done&&c.d>=LENGTH)c.done=t-dt*(c.d-LENGTH)/Math.max(1e-6,c.d-before);
}

function press(s,mode,t){
 const c=s.me;s.held=1;
 if(c.launched){
  if(mode==='hold')c.gas=1;
  else if(canChange(c)&&!c.done)change(c,t);
  return;
 }
 if(mode==='hold'){if(s.lit===Infinity){s.lit=t;s.green=t+2*LIGHTS.beat;}s.pending=0;}
 // The first early tap settles it, so drumming at the lights cannot catch the green one.
 else if(s.pending)return;
 else if(t>=s.green)go(s,mode,t);
 else s.pending=t>=s.green-LIGHTS.early?s.green:s.green+LIGHTS.hasty;
}
function release(s,mode,t,cancelled){
 const c=s.me;s.held=0;
 if(mode!=='hold')return;
 if(!c.launched){
  if(t>=s.green)go(s,mode,t);
  // Just before green counts as green. Any earlier only puts the lights out: press again and they start over.
  else if(!cancelled&&t>=s.green-LIGHTS.early)s.pending=s.green;
  else{s.lit=s.green=Infinity;s.pending=0;}
  return;
 }
 if(!c.gas)return;
 c.gas=0;c.lift=t;
 if(!cancelled&&!c.done&&canChange(c))change(c,t);
}
function go(s,mode,t){s.pending=0;launch(s.me,t,s.green);s.me.gas=mode==='tap'||s.held?1:0;}

// One fixed step, cut at the exact moment of every press, light and change of the rival.
function step(s,mode,plan,events){
 const end=(s.n+1)*STEP;
 let t=s.n*STEP;
 for(;;){
  const {rival}=s,own=events[s.e],i=rival.gear-1;
  const input=own&&own.t<end?own.t:Infinity;
  const mine=s.me.launched?Infinity:s.pending||s.green+LIGHTS.spin;
  const theirs=rival.done||s.green===Infinity?Infinity:!rival.launched?s.green+plan.react:i<GEARS.length?rival.changed+GEARS[i]+plan.errors[i]:Infinity;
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
  if(next>=input&&input<=Math.min(mine,theirs)){
   s.e++;
   if(own.kind==='press')press(s,mode,t);else release(s,mode,t,own.kind==='cancel');
  }else if(mine<=theirs)go(s,mode,t);
  else if(!rival.launched){launch(rival,t,s.green);rival.gas=1;}
  else change(rival,t);
 }
 s.n++;
}

// Presses arrive a little after the frame they belong to, and frames are 8 to 100 ms long. So a second copy of the
// race waits a quarter of a second behind; a late press goes back to it and the time since then is worked out again.
const BEHIND=.25;
export function createRace({mode='hold',plan,power=1}){
 const base=newState(power),live=newState(power),events=[];
 if(mode==='tap')for(const s of [base,live]){s.lit=LIGHTS.wait;s.green=s.lit+2*LIGHTS.beat;}
 let stale=false;
 const runTo=(s,time)=>{while((s.n+1)*STEP<=time+1e-9)step(s,mode,plan,events);};
 return {
  mode,plan,state:live,me:live.me,rival:live.rival,
  // kind: press, release, or cancel (the phone took the finger away: the pull ends, nothing is judged).
  input(kind,time){
   const t=Math.max(time,base.n*STEP);
   let at=events.length;while(at>base.e&&events[at-1].t>t)at--;
   events.splice(at,0,{kind,t});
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

// Rivals follow the very same rules. They differ only in how quickly and how evenly they press.
export const RIVALS=Object.freeze([
 {react:.55,reactSpread:.1,spread:.25},
 {react:.45,reactSpread:.1,spread:.18},
 {react:.39,reactSpread:.05,spread:.12},
]);
export function seeded(seed){let n=seed>>>0||1;return()=>{n=(n+0x6d2b79f5)>>>0;let t=Math.imul(n^n>>>15,1|n);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
// A child who loses twice in a row meets the same rival a little slower off the line and less even, until it is beaten.
export const easier=(rival,losses)=>{const e=Math.min(.6,.15*Math.max(0,losses-1));return e?{...rival,react:rival.react+e,spread:rival.spread+e*.35}:rival;};
export function makePlan({react,reactSpread,spread},random=Math.random){
 const bell=()=>Math.sqrt(-2*Math.log(1-random()))*Math.cos(2*Math.PI*random());
 return {react:clamp(react+reactSpread*bell(),.16,1.2),errors:GEARS.map(()=>clamp(spread*bell(),-.35,.5))};
}
// Better parts help a little: an engine is worth about half a car length, the best car with it a little over one.
export const powerOf=({force=1,maxSpeed=1}={})=>1+.03*(force-1)+.01*(maxSpeed-1);
