// The drag race: two cars, one button, a rainy harbor or a sunset runway. Opened from the race page of the garage.
// It draws the race that drag-rules.mjs works out and leaves the records and the wear of the car alone. `win` pays for a rival beaten.
import * as T from '../vendor/three.module.js';
import {loadRaceCoupes} from '../race-coupes/fleet.mjs?v=songdo-garden-1';
import {carSize} from '../race-coupes/catalog.mjs?v=songdo-garden-1';
import {roadRig} from '../race-coupes/rig.mjs?v=garage-coupes-1';
import {prepareRaceVisual} from '../race-rendering.mjs?v=traffic-1';
import {createDriftEffects} from '../drift-boost-visuals.mjs?v=canyon-impact-1';
import {createFrameClock} from '../frame-smoothing.mjs?v=marina-cups-1';
import {installRaceTouchGuard} from '../race-touch-guard.mjs?v=english-1';
import {SOUND_GESTURES} from '../phone-audio.mjs?v=phone-sound-1';
import {endingFanfare} from '../cup-ending-sound.mjs?v=english-1';
import {DRAG_LEVELS,dragLabel} from './straight-prizes.mjs?v=songdo-garden-1';
import {duelResult,createRace,makePlan,easier,powerOf,speedOf,shiftFeel,seeded,RIVALS,HARBOR,RUNWAY,ZONE,DIAL,FINISH_VIEW,PERFECT,GOOD} from './drag-rules.mjs?v=songdo-garden-1';
import {buildStrip,START,LANE,NOSE} from './drag-strip.mjs?v=songdo-garden-1';
import {createDragScreen} from './drag-screen.mjs?v=songdo-garden-1';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),deg=Math.PI/180;
// The five rivals look faster one by one. The second name stands in when the player drives the first.
const CARS=[['hatch-w','hatch-b'],['hatch-b','hatch-r'],['coupe-g','coupe-r'],['coupe-s','coupe-g'],['coupe-d','coupe-s']];
// Slow motion while the cars cross the line, and how long that view stays after the line (s of race time).
const SLOW=.5,AFTER=.34;

// Everything the shared drawing code reads from a racer, made once and then only written to.
function createRacer(id,car,side){
 return {id,car,side,x:0,y:.045,z:0,heading:0,s:0,distance:0,speed:0,forwardSpeed:0,steer:0,steeringAngle:0,grounded:4,tyreUse:0,driftLevel:0,
  braking:false,boosting:false,driveMode:'forward',velocity:[0,0,0],quaternion:[0,0,0,1],motion:{enabled:true,pitch:0,roll:0},
  gearbox:{gear:1,rpm:1700,shifting:false,shifts:0,downs:0,pull:1,surge:0},
  wheels:roadRig.wheels.map(()=>({position:[0,0,0],quaternion:[0,0,0,1],visualQuaternion:[0,0,0,1],rotation:0,contact:true})),
  // Drawing only: turn of the wheels, sway of the body and what was last seen of the rules.
  turned:0,spun:0,pitchSpeed:0,last:0,push:0,flame:0,seen:0,dial:DIAL.idle};
}

export async function installDrag({runway=false,options,drivers,renderer,scene,camera,track,courseScene,carLight,drivingSound,warmScene,car,look,tuning,calm,leave,win=()=>0,testing=false}){
 const {duel,target,free}=options;
 let match={points:[0,0],complete:false};
 if(duel)car=drivers[0].id;
 const route=runway?RUNWAY:HARBOR,{length:LENGTH,gears:GEARS}=route;
 const strip=buildStrip(scene,track,LENGTH),power=duel?(free?powerOf(drivers[0].power):1):powerOf(tuning),level={now:0,best:0,lost:0},cars=CARS.map(pair=>pair.find(id=>id!==car));
 const sin=Math.sin(strip.heading),cos=Math.cos(strip.heading),yaw=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),strip.heading);
 const tilt=new T.Quaternion(),turn=new T.Quaternion(),angles=new T.Euler(),axle=new T.Vector3(1,0,0),aim=new T.Vector3();
 const player=createRacer('player',car,duel?-1:1),rival=createRacer('bot0',cars[0],duel?1:-1),racers=[player,rival],visuals=[],effects=[createDriftEffects(scene),createDriftEffects(scene)];
 let race=null,stage='ready',time=0,shown=0,lastShown=0,frames=0,avgFrame=16,crossed=0,cut=false,stageAt=0,clock=createFrameClock(),wall=0;
 let build,seed=(Date.now()^0x5bd1e995)>>>0,pull=0,wide=0,near=0,lampWas=0,first=true,coached=false,fanfare=null;
 const pointers=new Map();
 // Handed to the shared drawing and sound code every frame, so nothing new is made while driving.
 const flatGround=()=>0,fire=racers.map(racer=>({racer,body:null,pipes:null,exits:null,ground:flatGround,height:400,haze:0,throttle:true,dark:true}));
 const night={dt:0,camera,racers,player,driving:false,front:false},noise={player,active:false,throttle:false,view:'chase',speedEffects:{rateScale:1,wind:0,crossing:0}};

 function dressCar(i,id,index){
  const old=visuals[i];if(old){scene.remove(old.root);old.coupe.dispose();old.rendering.dispose();}
  const racer=racers[i];racer.car=id;
  const coupe=build(id,duel?0:index,duel?drivers[i].look:look,roadRig,false),{full,body,wheels,calipers,lamps}=coupe,root=new T.Group(),shadow=carLight.shadow();
  shadow.scale.fromArray(carSize(id));racer.tyreOffsets=coupe.tyreOffsets;
  const rendering=prepareRaceVisual({body,wheels,calipers,opponent:false});rendering.setOptimized(true);
  root.add(full,shadow);scene.add(root);
  visuals[i]={root,full,body,wheels,shadow,rendering,lamps,coupe};
  effects[i].reset();effects[i].warm(body);
 }
 async function load(next){
  const other=duel?drivers[1].id:cars[next];
  build=await loadRaceCoupes({cars:[car,other],course:'marina',light:carLight});
  if(!visuals[0])dressCar(0,car,0);
  dressCar(1,other,next+1);level.now=next;
  screen.car(visuals[0].coupe.color);showStatus();
  reset();chase(0,true);draw(0);warmScene();rehearse();chase(0,true);draw(0);
 }
 // Fire, smoke and the view at the line are drawn once before the lights, so the first launch does not wait for them.
 function rehearse(){
  for(let i=0;i<2;i++){racers[i].boosting=true;fire[i].haze=1;for(let n=0;n<3;n++)effects[i].step(.05,fire[i]);racers[i].boosting=false;}
  renderer.render(scene,camera);finishView();renderer.render(scene,camera);
  effects[0].reset();effects[1].reset();
 }

 // Puts a racer d metres down the road and turns its wheels and body to match.
 function place(r,d,v,dt){
  const across=-r.side*LANE;
  r.x=strip.x+strip.tx*d+strip.tz*across;r.z=strip.z+strip.tz*d-strip.tx*across;r.heading=strip.heading;
  r.distance=d;r.s=(START+d+strip.length)%strip.length;r.speed=r.forwardSpeed=v;r.velocity[0]=sin*v;r.velocity[2]=cos*v;
  const quiet=calm(),gain=dt>0?clamp((v-r.last)/dt,-30,40):0;r.last=v;r.push+=(gain-r.push)*(1-Math.exp(-dt*26));
  // Pitch follows acceleration continuously, without a second kick on each tap.
  const want=-clamp(r.push*.17,-1.2,3.7)*deg;
  r.pitchSpeed+=(260*(want-r.motion.pitch)-17*r.pitchSpeed)*Math.min(dt,.033);r.motion.pitch+=r.pitchSpeed*Math.min(dt,.033);
  if(quiet)r.motion.pitch=r.pitchSpeed=0;
  r.motion.roll=quiet?0:Math.sin(wall*61+r.side)*.14*deg*r.spun;
  tilt.setFromEuler(angles.set(r.motion.pitch,0,r.motion.roll,'XYZ')).premultiply(yaw).toArray(r.quaternion);
  r.turned+=v*dt/roadRig.radius;
  for(let i=0;i<4;i++){
   const w=r.wheels[i],p=roadRig.wheels[i].position;if(i>1)w.rotation-=(v+r.spin)*dt/roadRig.radius;else w.rotation=-r.turned;
   turn.setFromAxisAngle(axle,-w.rotation).premultiply(yaw).toArray(w.visualQuaternion);
   for(let k=0;k<4;k++)w.quaternion[k]=w.visualQuaternion[k];
   w.position[0]=r.x+p[0]*cos+p[2]*sin;w.position[1]=p[1]+.045;w.position[2]=r.z-p[0]*sin+p[2]*cos;
  }
 }
 function showCar(i){
  const r=racers[i],v=visuals[i];
  v.body.position.set(r.x,r.y,r.z);v.body.quaternion.fromArray(r.quaternion);v.coupe.syncWheels(r);v.coupe.fitShell?.(r);
  v.shadow.position.set(r.x,.062,r.z);v.shadow.rotation.set(0,r.heading,0);
 }
 // Reads one car from the rules: where it is, how it revs, and whether it has just earned a flame.
 function follow(r,c,dt,lead){
  const v=speedOf(c),spinning=race.lamp(time)===3&&!c.launched,since=time-c.changed;
  if(duel&&c.done){
   visuals[r===player?0:1].root.visible=c.d<LENGTH+27;
  }
  r.spin=spinning?16:c.launched&&!c.shifts?Math.max(0,11-since*16):0;
  const filling=!c.launched&&time>race.state.lit;
  const feel=c.launched?shiftFeel(c,since,lead):null;
  const want=feel?feel.dial:spinning?.9:filling?DIAL.ready:DIAL.idle;
  r.dial=feel&&(c.shifts||since>.13||r.dial<=want)?want:r.dial+(want-r.dial)*(1-Math.exp(-dt*(feel?30:filling?3.4:7)));
  r.spun=c.launched?0:clamp((r.dial-DIAL.idle)/(DIAL.ready-DIAL.idle),0,1.4);
  const news=c.shifts+c.launched;
  if(news!==r.seen){
   if(news>r.seen){const grade=c.shifts?c.marks[c.shifts-1]:c.launch;if(grade===PERFECT)r.flame=.34+.05*Math.min(4,c.row);if(duel||r===player)judged(grade,c,r===player?0:1);}
   r.seen=news;
  }
  r.flame=Math.max(0,r.flame-dt);r.boosting=r.flame>0;
  const box=r.gearbox;box.gear=c.gear;box.rpm=c.shifts?feel.rpm:900+6750*r.dial;
  box.shifting=feel?.shifting??false;box.pull=feel?.pull??1;
  box.surge=r.boosting?1:box.surge*Math.exp(-dt*4);
  place(r,c.d+v*lead,v,dt);
 }
 function judged(grade,c,i){
  screen.grade(grade,c.row,c.shifts,i);
  if(!duel&&grade===PERFECT&&!calm())navigator.vibrate?.(18);
 }

 // Behind both cars, never turning: only the distance changes. s runs to the right of the driver.
 function lookFrom(d,s,up,toD,toS,toUp,fov){
  camera.near=.12;camera.up.set(0,1,0);camera.fov=fov;
  camera.position.set(strip.x+strip.tx*d-strip.tz*s,up,strip.z+strip.tz*d+strip.tx*s);
  camera.lookAt(aim.set(strip.x+strip.tx*toD-strip.tz*toS,toUp,strip.z+strip.tz*toD+strip.tx*toS));camera.updateProjectionMatrix();
 }
 function chase(dt,snap){
  const upright=clamp((1.25-camera.aspect)/.7,0,1),quiet=calm(),pace=quiet?0:player.speed/74;
  const ease=rate=>snap?1:1-Math.exp(-dt*rate);
  // Open the view with sustained speed, never with the shift impulse.
  pull+=(pace*.88-pull)*ease(3);wide+=(pace*2-wide)*ease(3);
  near+=(clamp(player.distance-rival.distance-1.5,0,5.5)*.8-near)*ease(1.8);
  if(duel){
   const tail=Math.min(player.distance,rival.distance),gap=Math.abs(player.distance-rival.distance);
   const back=9+4*upright+pull,up=2.8+1.25*upright+Math.min(3,gap*.095);
   lookFrom(tail-back,0,up,tail+11,0,up-(back+11)*(.148+.14*upright+Math.min(.05,gap*.003)),56+5*upright+wide);
   return;
  }
  const back=8.3+4*upright+pull+near,up=2.55+1.35*upright+near*.12,d=player.distance;
  // On its side the buttons and the dial stand at the right, so the cars keep to the left, more so on a short screen.
  const aside=(1-upright)*(.63+clamp((2.15-camera.aspect)*2.6,0,1));
  lookFrom(d-back,.35-.27*upright+aside,up,d+15,.12-.06*upright+aside,up-(back+15)*(.155+.125*upright),58+4*upright+wide);
 }
 const finishView=()=>{
  const upright=clamp((1.25-camera.aspect)/.7,0,1),end=LENGTH+NOSE;
  lookFrom(end+8.5+3*upright,5.6+.6*upright,1.75+.9*upright,end-14,-.6,.6+.2*upright,46+12*upright);
 };
 // The winner stands in front of the gate, the other car a little behind.
 function park(won){
  const end=LENGTH+NOSE;player.spin=rival.spin=0;
  for(const v of visuals)v.root.visible=true;
  for(const r of racers){r.motion.pitch=r.pitchSpeed=r.push=r.last=0;r.spun=0;r.boosting=false;r.flame=0;}
  if(duel){
   place(player,end+13,0,0);place(rival,end+13,0,0);
   lookFrom(end+23,0,2.35,end+13,0,.8,Math.max(35,2*Math.atan(3.6/(8*camera.aspect))/deg));
   return;
  }
  place(player,end+13,0,0);place(rival,end+(won?4.5:21),0,0);
  const upright=clamp((1.25-camera.aspect)/.7,0,1);
  lookFrom(end+13+10-.2*upright,1.7+LANE*.6+.9*(1-upright),1.35+.35*upright,end+13,LANE-.1-(.1+clamp((2.15-camera.aspect)*1.3,0,.5))*(1-upright),.72-.5*upright,34+16*upright);
 }

 function showStatus(){
  screen.status(duel?'1P   '+match.points[0]+'   –   '+match.points[1]+'   2P':dragLabel(DRAG_LEVELS[level.now]));
 }
 const screen=createDragScreen({duel,strip:route,levels:RIVALS.length,onStart:()=>{sound(true);begin();},onAgain:()=>begin(),onNext:()=>choose((level.now+1)%RIVALS.length),onLeave:()=>{drivingSound.stop();leave();}});
 async function choose(next){
  level.lost=0;screen.busy(true);
  try{await load(next);screen.busy(false);begin();}
  catch{screen.busy(false);screen.note('차를 불러오지 못했어요');}
 }
 // Fingers still drumming from the race must not press what appears under them: the buttons wait a moment.
 let guarded=false,stale=false;
 function setStage(next){stage=next;stageAt=wall;if(next==='result'){guarded=true;screen.ready(false);}screen.stage(next);}
 function reset(){
  if(duel&&match.complete)match={points:[0,0],complete:false};
  const plan=duel?null:makePlan(easier(RIVALS[level.now],level.lost),seeded(seed++),route);
  race=createRace({plan,strip:route,power,otherPower:duel&&free?powerOf(drivers[1].power):1});
  showStatus();
  time=0;cut=false;crossed=0;pull=wide=near=0;lampWas=0;pointers.clear();screen.pressed(false,0);if(duel)screen.pressed(false,1);
  for(const r of racers){r.turned=r.spun=r.pitchSpeed=r.last=r.push=r.flame=r.seen=r.spin=0;r.boosting=false;r.motion.pitch=0;r.dial=DIAL.idle;r.gearbox.surge=0;for(const w of r.wheels)w.rotation=0;place(r,0,0,0);}
  effects[0].reset();effects[1].reset();
 }
 // The end of a race only fades the engine; it is put away here so the next race starts it afresh.
 function begin(){fanfare?.();fanfare=null;drivingSound.stop();reset();coached=first;screen.race(level.now,coached);setStage('line');}
 function finish(){
  const won=race.rank()===1,{me}=race;first=me.marks.filter(m=>m>=GOOD).length<2;
  if(won)level.best=Math.max(level.best,level.now+1);
  level.lost=won?0:level.lost+1;
  drivingSound.fadeOut();effects[0].reset();effects[1].reset();park(won);cut=true;courseScene.mood?.dry();
  if(duel){
   match=duelResult(race,match.points,target);
   screen.versus(match,calm());
   if(match.winner)fanfare=endingFanfare(drivingSound)??null;
   setStage('flash');return;
  }
  screen.result({won,prize:won?win(DRAG_LEVELS[level.now].key):0,time:me.done?me.done-race.state.green:0,gap:me.done&&race.rival.done?race.rival.done-me.done:0,marks:me.marks,launch:me.launch,level:level.now,last:level.now===RIVALS.length-1,calm:calm()});
  if(won)fanfare=endingFanfare(drivingSound)??null;
  setStage('flash');
 }

 // The moment of the press itself, on the clock of the race. What the eye saw then was a picture about one and a half
 // frames old, so that much is taken off: a phone drawing 30 pictures a second judges like one drawing 120.
 function moment(event){
  const now=performance.now(),at=Math.abs(event.timeStamp-now)<400?event.timeStamp:now;
  return time+(at-lastShown)/1000-clamp(avgFrame*.0015,.012,.05);
 }
 function down(event,i,id){
  sound(false);
  if(stage==='flash'){if(crossed&&wall-crossed>.8)setStage('result');return;}
  if(stage!=='line'&&stage!=='lights'&&stage!=='run'&&!(duel&&stage==='finish'))return;
  if(pointers.has(id))return;
  pointers.set(id,i);
  race.tap(moment(event),i+1);screen.pressed(true,i);
 }
 function up(id){
  const i=pointers.get(id);if(i===undefined)return;
  pointers.delete(id);
  if(![...pointers.values()].includes(i))screen.pressed(false,i);
 }
 const layer=screen.pad;
 layer.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'&&e.button)return;
  down(e,duel&&e.clientX>=innerWidth/2?1:0,e.pointerId);
 });
 for(const type of ['pointerup','pointercancel'])addEventListener(type,e=>up(e.pointerId));
 const KEYS=['Space','Enter','ArrowUp','KeyA','KeyL'];
 addEventListener('keydown',e=>{
  if(!KEYS.includes(e.code)||e.repeat||['ready','result','paused'].includes(stage))return;
  e.preventDefault();down(e,duel&&['Enter','ArrowUp','KeyL'].includes(e.code)?1:0,e.code);
 });
 addEventListener('keyup',e=>up(e.code));
 // A phone opens the sound when a finger lifts, so the start button is the press that does it.
 function sound(lift){drivingSound.unlock(lift?{}:{gesture:false});}
 for(const type of SOUND_GESTURES)addEventListener(type,e=>{if(e.isTrusted&&stage!=='result')drivingSound.unlock();},{passive:true,capture:true});
 installRaceTouchGuard({isPlaying:()=>true});
 // Away from the page the race stands still. A race of ten seconds is started afresh, not picked up halfway.
 function away(){
  drivingSound.stop();pointers.clear();screen.pressed(false,0);if(duel)screen.pressed(false,1);
  if(stage==='line'||stage==='lights'||stage==='run'||stage==='finish')setStage('paused');
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)away();else clock=createFrameClock();});addEventListener('pagehide',away);
 addEventListener('blur',()=>{pointers.clear();screen.pressed(false,0);if(duel)screen.pressed(false,1);});
 addEventListener('resize',()=>{stale=true;screen.resize();if(stage==='flash'||stage==='result')park(race.rank()===1);});

 function guide(me,i){
  const green=race.lamp(time)===3;
  // After the first race the finger only comes back when nothing happens for a while.
  const lost=green&&!me.launched&&time-race.state.green>1.1||me.stuck>.4;
  let show='';
  if(stage!=='line'&&(coached||lost)&&me.gear<=GEARS.length)show=(me.launched?me.p>=GEARS[me.gear-1]-ZONE.good:green)?'tap':'ready';
  screen.coach(show,i);
 }
 function play(dt){
  // Both lanes keep their input clock, even if the leader reaches the line first.
  const rate=cut&&!(duel&&(race.me.done||race.rival.done))?SLOW:1;
  time+=dt*rate;race.advance(time);
  const {me,rival:other}=race,lead=race.lead(time);
  follow(player,me,dt*rate,lead);follow(rival,other,dt*rate,lead);
  const lamp=race.lamp(time);
  if(lamp!==lampWas){lampWas=lamp;screen.lamp(lamp);if(stage==='line'&&lamp)setStage('lights');else if(stage==='lights'&&!lamp)setStage('line');}
  if(stage==='lights'&&lamp===3)setStage('run');
  if(stage==='run'){
   const ahead=Math.max(me.d,other.d),line=LENGTH-FINISH_VIEW;
   // Both cars in one picture when they are close, otherwise wait for the player's own arrival.
   if(duel?ahead>=line:((ahead>=line&&ahead-me.d<26)||me.d>=line)){cut=true;setStage('finish');}
  }
  if(me.done&&!crossed)crossed=wall;
  if(duel){
   if(me.done&&other.done&&time>Math.max(me.done,other.done)+AFTER*.5)return finish();
  }else if(race.over||me.done&&(other.done?time>Math.max(me.done,other.done)+AFTER*.5:time>me.done+AFTER))return finish();
  if(cut)finishView();else chase(dt,false);
  guide(me,0);if(duel)guide(other,1);
 }
 function draw(dt){
  for(let i=0;i<2;i++){
   const r=racers[i],v=visuals[i];
   v.coupe.poseDriver?.(r,dt,false,calm());showCar(i);
   const f=fire[i];f.body=v.body;f.pipes=v.coupe.pipes;f.exits=v.coupe.exits;f.height=innerHeight*renderer.getPixelRatio();f.haze=r.spin>4&&stage==='run'?.34:0;
   effects[i].step(dt,f);
  }
  carLight.follow(visuals,racers);
  night.dt=dt;night.driving=stage==='run'||stage==='finish';night.front=cut;
  courseScene.tick(dt);courseScene.mood?.frame(night);
  courseScene.update(null,player);
  renderer.render(scene,camera);
 }
 function frame(now){
  requestAnimationFrame(frame);
  if(document.hidden||renderer.getContext().isContextLost())return;
  const step=clamp(clock(now),0,.25);wall+=step;lastShown=now;frames++;
  if(stage==='line'||stage==='lights'||stage==='run'||stage==='finish')play(step);
  else if(stage==='ready'){place(player,0,0,step);place(rival,0,0,step);chase(step,frames<3);}
  else if(stage==='flash'&&wall-stageAt>1.15)setStage('result');
  if(guarded&&stage==='result'&&wall-stageAt>.6){guarded=false;screen.ready(true);}
  // A paused race is drawn again only when the phone was turned.
  if(stage==='paused'&&!stale)return;
  stale=false;
  draw(Math.min(step,.05)*(cut&&stage==='finish'?SLOW:1));
  screen.draw(player,rival,race,race.lamp(time)===3,time);
  if(stage!=='flash'&&stage!=='result'&&stage!=='paused'){
   noise.active=stage!=='ready';noise.throttle=race.me.launched>0||player.dial>.2;noise.speedEffects.wind=player.speed*.0007+(player.boosting?.03:0);
   drivingSound.update(noise);
  }
  avgFrame+=(step*1000-avgFrame)*.03;
 }
 await load(duel?0:options.level);
 // The cars take a while to come, and the phone may have been turned meanwhile.
 renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;screen.resize();
 if(testing)window.__drag={get race(){return race;},get stage(){return stage;},get time(){return time;},racers,visuals,camera,renderer,scene,level,moment,finish:()=>finish(),frames:()=>frames,info:()=>({calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,frameMs:avgFrame,ratio:renderer.getPixelRatio(),sound:drivingSound.stats()})};
 screen.stage('ready');requestAnimationFrame(frame);
}
