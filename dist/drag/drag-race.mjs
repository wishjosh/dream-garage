// The drag trial: two cars, one button, 400 m of the marina straight at night. Opened by ?course=marina&drag=hold|tap only.
// It draws the race that drag-rules.mjs works out and never touches the save, the prizes or the wear of the car.
import * as T from '../vendor/three.module.js';
import {loadRaceCoupes} from '../race-coupes/fleet.mjs?v=garage-paint-1';
import {carSize} from '../race-coupes/catalog.mjs?v=garage-paint-1';
import {roadRig} from '../race-coupes/rig.mjs?v=garage-coupes-1';
import {prepareRaceVisual} from '../race-rendering.mjs?v=traffic-1';
import {createDriftEffects} from '../drift-boost-visuals.mjs?v=garage-paint-1';
import {createFrameClock} from '../frame-smoothing.mjs?v=car-weight-1';
import {installRaceTouchGuard} from '../race-touch-guard.mjs?v=garage-paint-1';
import {SOUND_GESTURES} from '../phone-audio.mjs?v=phone-sound-1';
import {endingFanfare} from '../cup-ending-sound.mjs?v=garage-paint-1';
import {createRace,makePlan,easier,powerOf,speedOf,dialAt,seeded,RIVALS,GEARS,ZONE,DIAL,LENGTH,FINISH_VIEW,PERFECT,GOOD} from './drag-rules.mjs?v=drag-1';
import {buildStrip,START,LANE,NOSE} from './drag-strip.mjs?v=drag-1';
import {createDragScreen} from './drag-screen.mjs?v=drag-1';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),deg=Math.PI/180;
// The three rivals look faster one by one. The second name stands in when the player drives the first.
const CARS=[['hatch-b','hatch-r'],['coupe-g','coupe-r'],['coupe-d','coupe-s']];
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

export async function installDrag({mode,renderer,scene,camera,track,courseScene,carLight,quality,drivingSound,warmScene,car,look,tuning,calm,leave,testing=false}){
 const strip=buildStrip(scene,track),power=powerOf(tuning),level={now:0,best:0,lost:0},cars=CARS.map(pair=>pair.find(id=>id!==car));
 const sin=Math.sin(strip.heading),cos=Math.cos(strip.heading),yaw=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),strip.heading);
 const tilt=new T.Quaternion(),turn=new T.Quaternion(),angles=new T.Euler(),axle=new T.Vector3(1,0,0),aim=new T.Vector3();
 const player=createRacer('player',car,1),rival=createRacer('bot0',cars[0],-1),racers=[player,rival],visuals=[],effects=[createDriftEffects(scene),createDriftEffects(scene)];
 let race=null,stage='ready',time=0,shown=0,lastShown=0,frames=0,avgFrame=16,crossed=0,cut=false,stageAt=0,clock=createFrameClock(),wall=0;
 let build,seed=(Date.now()^0x5bd1e995)>>>0,pull=0,wide=0,near=0,lampWas=0,first={hold:true,tap:true},coached=false,idle=0,fanfare=null;
 const pointers=new Set();let held=false;
 // Handed to the shared drawing and sound code every frame, so nothing new is made while driving.
 const flatGround=()=>0,fire=racers.map(racer=>({racer,body:null,pipes:null,exits:null,ground:flatGround,height:400,haze:0,throttle:true,dark:true}));
 const night={dt:0,camera,racers,player,driving:false,front:false},noise={player,active:false,throttle:false,view:'chase',speedEffects:{rateScale:1,wind:0,crossing:0}};

 function dressCar(i,id,index){
  const old=visuals[i];if(old){scene.remove(old.root);old.coupe.dispose();old.rendering.dispose();}
  const racer=racers[i];racer.car=id;
  const coupe=build(id,index,look,roadRig,false),{full,body,wheels,calipers,lamps}=coupe,root=new T.Group(),shadow=carLight.shadow();
  shadow.scale.fromArray(carSize(id));racer.tyreOffsets=coupe.tyreOffsets;
  const rendering=prepareRaceVisual({body,wheels,calipers,opponent:false});rendering.setOptimized(true);
  root.add(full,shadow);scene.add(root);
  visuals[i]={root,full,body,wheels,shadow,rendering,lamps,coupe};
  effects[i].reset();effects[i].warm(body);
 }
 async function load(next){
  build=await loadRaceCoupes({cars:[car,cars[next]],course:'marina',light:carLight});
  if(!visuals[0])dressCar(0,car,0);
  dressCar(1,cars[next],next+1);level.now=next;
  screen.car(visuals[0].coupe.color);
  reset();chase(0,true);draw(0);warmScene();rehearse();chase(0,true);draw(0);
 }
 // Fire, smoke and the view at the line are drawn once before the lights, so the first launch does not wait for them.
 function rehearse(){
  for(let i=0;i<2;i++){racers[i].boosting=true;fire[i].haze=1;for(let n=0;n<3;n++)effects[i].step(.05,fire[i]);racers[i].boosting=false;}
  renderer.render(scene,camera);finishView();renderer.render(scene,camera);
  effects[0].reset();effects[1].reset();
 }

 // Puts a racer d metres down the road and turns its wheels and body to match.
 function place(r,d,v,dt,shift=0){
  const across=-r.side*LANE;
  r.x=strip.x+strip.tx*d+strip.tz*across;r.z=strip.z+strip.tz*d-strip.tx*across;r.heading=strip.heading;
  r.distance=d;r.s=(START+d+strip.length)%strip.length;r.speed=r.forwardSpeed=v;r.velocity[0]=sin*v;r.velocity[2]=cos*v;
  const quiet=calm(),gain=dt>0?clamp((v-r.last)/dt,-30,40):0;r.last=v;r.push+=(gain-r.push)*(1-Math.exp(-dt*26));
  // The tail sits down under the push and comes up for a moment while the gear changes.
  const want=-clamp(r.push*.17,-1.2,3.7)*deg*(shift>0?.25:1);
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
  r.spin=spinning?16:c.launched&&!c.shifts?Math.max(0,11-since*16):0;
  const lit=race.state.lit,filling=!c.launched&&(race.mode==='tap'||r===rival?time>lit:held);
  const want=c.launched?dialAt(c.gear,c.p+(c.gas?lead:0)):spinning?.9:filling?DIAL.ready:DIAL.idle;
  // The needle drops quickly at a change and otherwise stands exactly where the rules have it.
  r.dial=c.launched&&(since>.13||r.dial<=want)?want:r.dial+(want-r.dial)*(1-Math.exp(-dt*(c.launched?30:filling?3.4:7)));
  r.spun=c.launched?0:clamp((r.dial-DIAL.idle)/(DIAL.ready-DIAL.idle),0,1.4);
  const news=c.shifts+c.launched;
  if(news!==r.seen){
   if(news>r.seen){const grade=c.shifts?c.marks[c.shifts-1]:c.launch;if(grade===PERFECT)r.flame=.34+.05*Math.min(4,c.row);if(r===player)judged(grade,c);}
   r.seen=news;
  }
  r.flame=Math.max(0,r.flame-dt);r.boosting=r.flame>0;
  const box=r.gearbox;box.gear=c.gear;box.rpm=900+6750*r.dial;box.shifting=c.shifts>0&&since<.09;box.pull=box.shifting?.35:1;
  box.surge=r.boosting?1:box.surge*Math.exp(-dt*4);
  place(r,c.d+v*lead,v,dt,c.launched&&c.shifts?.1-since:0);
 }
 function judged(grade,c){
  screen.grade(grade,c.row,c.shifts);
  if(grade===PERFECT&&!calm())navigator.vibrate?.(18);
 }

 // Behind both cars, never turning: only the distance changes. s runs to the right of the driver.
 function lookFrom(d,s,up,toD,toS,toUp,fov){
  camera.near=.12;camera.up.set(0,1,0);camera.fov=fov;
  camera.position.set(strip.x+strip.tx*d-strip.tz*s,up,strip.z+strip.tz*d+strip.tx*s);
  camera.lookAt(aim.set(strip.x+strip.tx*toD-strip.tz*toS,toUp,strip.z+strip.tz*toD+strip.tx*toS));camera.updateProjectionMatrix();
 }
 function chase(dt,snap){
  const upright=clamp((1.25-camera.aspect)/.7,0,1),quiet=calm(),jump=quiet?0:Math.max(0,race.me.push2)/.28;
  const ease=rate=>snap?1:1-Math.exp(-dt*rate);
  // A shove runs away from the view for a moment, and the view steps back when the rival drops behind.
  pull+=(jump*.42+(quiet?0:player.speed*.012)-pull)*ease(9);wide+=(jump*1.15-wide)*ease(7);
  near+=(clamp(player.distance-rival.distance-1.5,0,5.5)*.8-near)*ease(1.8);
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
  for(const r of racers){r.motion.pitch=r.pitchSpeed=r.push=r.last=0;r.spun=0;r.boosting=false;r.flame=0;}
  place(player,end+13,0,0);place(rival,end+(won?4.5:21),0,0);
  const upright=clamp((1.25-camera.aspect)/.7,0,1);
  lookFrom(end+13+10-.2*upright,1.7+LANE*.6+.9*(1-upright),1.35+.35*upright,end+13,LANE-.1-(.1+clamp((2.15-camera.aspect)*1.3,0,.5))*(1-upright),.72-.5*upright,34+16*upright);
 }

 const screen=createDragScreen({mode,levels:RIVALS.length,onStart:()=>{sound(true);begin();},onAgain:()=>begin(),onNext:()=>choose((level.now+1)%RIVALS.length),onLeave:()=>{drivingSound.stop();leave();},
  onMode:next=>{if(next===mode)return;mode=next;const url=new URL(location.href);url.searchParams.set('drag',mode);history.replaceState(null,'',url);screen.mode(mode);if(stage!=='ready')begin();}});
 async function choose(next){
  level.lost=0;  screen.busy(true);
  try{await load(next);screen.busy(false);begin();}
  catch{screen.busy(false);screen.note('차를 불러오지 못했어요');}
 }
 // Fingers still drumming from the race must not press what appears under them: the buttons wait for a short rest.
 let guarded=false,touched=-9,stale=false;
 function setStage(next){stage=next;stageAt=wall;if(next==='result'){guarded=true;screen.ready(false);}screen.stage(next);}
 addEventListener('pointerdown',()=>{touched=wall;},{capture:true,passive:true});
 function reset(){
  race=createRace({mode,plan:makePlan(easier(RIVALS[level.now],level.lost),seeded(seed++)),power});
  time=0;cut=false;crossed=0;pull=wide=near=0;lampWas=0;idle=0;held=false;pointers.clear();
  for(const r of racers){r.turned=r.spun=r.pitchSpeed=r.last=r.push=r.flame=r.seen=r.spin=0;r.boosting=false;r.motion.pitch=0;r.dial=DIAL.idle;r.gearbox.surge=0;for(const w of r.wheels)w.rotation=0;place(r,0,0,0);}
  effects[0].reset();effects[1].reset();
 }
 // The end of a race only fades the engine; it is put away here so the next race starts it afresh.
 function begin(){fanfare?.();fanfare=null;drivingSound.stop();reset();coached=first[mode];screen.race(level.now,coached);setStage('line');}
 function finish(){
  const won=race.rank()===1,{me}=race;first[mode]=me.marks.filter(m=>m>=GOOD).length<2;
  if(won)level.best=Math.max(level.best,level.now+1);
  level.lost=won?0:level.lost+1;
  drivingSound.fadeOut();effects[0].reset();effects[1].reset();park(won);cut=true;courseScene.mood?.dry();
  screen.result({won,time:me.done?me.done-race.state.green:0,gap:me.done&&race.rival.done?race.rival.done-me.done:0,marks:me.marks,launch:me.launch,level:level.now,last:level.now===RIVALS.length-1,calm:calm()});
  if(won)fanfare=endingFanfare(drivingSound)??null;
  setStage('flash');
 }

 // The moment of the press itself, on the clock of the race. What the eye saw then was a picture about one and a half
 // frames old, so that much is taken off: a phone drawing 30 pictures a second judges like one drawing 120.
 function moment(event){
  const now=performance.now(),at=Math.abs(event.timeStamp-now)<400?event.timeStamp:now;
  return time+(at-lastShown)/1000-clamp(avgFrame*.0015,.012,.05);
 }
 function down(event){
  sound(false);
  if(stage==='flash'){if(crossed&&wall-crossed>.8)setStage('result');return;}
  if(stage!=='line'&&stage!=='lights'&&stage!=='run')return;
  if(!held||mode==='tap')race.input('press',moment(event));
  held=true;screen.pressed(true);
 }
 function up(event,cancelled=false){
  if(!held)return;held=false;screen.pressed(false);
  if(stage==='line'||stage==='lights'||stage==='run')race.input(cancelled?'cancel':'release',moment(event));
 }
 const layer=screen.pad;
 layer.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button)return;pointers.add(e.pointerId);down(e);});
 addEventListener('pointerup',e=>{if(pointers.delete(e.pointerId)&&!pointers.size)up(e);});
 addEventListener('pointercancel',e=>{if(pointers.delete(e.pointerId)&&!pointers.size)up(e,true);});
 const KEYS=['Space','Enter','ArrowUp'];
 addEventListener('keydown',e=>{if(!KEYS.includes(e.code)||e.repeat||stage==='ready'||stage==='result'||stage==='paused')return;e.preventDefault();down(e);});
 addEventListener('keyup',e=>{if(KEYS.includes(e.code))up(e);});
 // A phone opens the sound when a finger lifts, so the start button is the press that does it.
 function sound(lift){drivingSound.unlock(lift?{}:{gesture:false});}
 for(const type of SOUND_GESTURES)addEventListener(type,e=>{if(e.isTrusted&&stage!=='result')drivingSound.unlock();},{passive:true,capture:true});
 installRaceTouchGuard({isPlaying:()=>true});
 // Away from the page the race stands still. A race of ten seconds is started afresh, not picked up halfway.
 function away(){
  drivingSound.stop();pointers.clear();if(held){held=false;screen.pressed(false);}
  if(stage==='line'||stage==='lights'||stage==='run'||stage==='finish')setStage('paused');
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)away();else clock=createFrameClock();});addEventListener('pagehide',away);
 addEventListener('blur',()=>{if(held){held=false;pointers.clear();screen.pressed(false);if(race)race.input('cancel',time);}});
 addEventListener('resize',()=>{stale=true;screen.resize();if(stage==='flash'||stage==='result')park(race.rank()===1);});

 function guide(dt){
  const {me}=race,lamp=race.lamp(time),on=mode==='hold'?held:false;
  // After the first race the finger only comes back when nothing happens for a while.
  idle=stage==='run'&&mode==='hold'&&me.launched&&!me.done&&!held?idle+dt:0;
  const lost=idle>.7||mode==='tap'&&lamp===3&&!me.launched&&time-race.state.green>1.1||me.stuck>.4;
  let show='';
  if(stage==='line')show=mode==='hold'?'press':'';
  else if(coached||lost){
   const open=me.launched&&me.gear<=GEARS.length&&me.p>=GEARS[me.gear-1]-ZONE.good;
   if(!me.launched)show=lamp===3?(mode==='hold'?'lift':'tap'):mode==='hold'?'hold':'ready';
   else if(me.gear>GEARS.length)show=mode==='hold'?'hold':'';
   else if(mode==='hold')show=open?'lift':on?'hold':'press';
   else show=open?'tap':'ready';
  }
  screen.coach(show);
 }
 function play(dt){
  time+=dt*(cut?SLOW:1);race.advance(time);
  const {me,rival:other}=race,lead=race.lead(time);
  follow(player,me,dt*(cut?SLOW:1),lead);follow(rival,other,dt*(cut?SLOW:1),lead);
  const lamp=race.lamp(time);
  if(lamp!==lampWas){lampWas=lamp;screen.lamp(lamp);if(stage==='line'&&lamp)setStage('lights');else if(stage==='lights'&&!lamp)setStage('line');}
  if(stage==='lights'&&lamp===3)setStage('run');
  if(stage==='run'){
   const ahead=Math.max(me.d,other.d),line=LENGTH-FINISH_VIEW;
   // Both cars in one picture when they are close, otherwise wait for the player's own arrival.
   if((ahead>=line&&ahead-me.d<26)||me.d>=line){cut=true;setStage('finish');}
  }
  if(me.done&&!crossed)crossed=wall;
  if(race.over||me.done&&(other.done?time>Math.max(me.done,other.done)+AFTER*.5:time>me.done+AFTER))return finish();
  if(cut)finishView();else chase(dt,false);
  guide(dt);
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
  // The sharpness only changes between races: a new canvas size in the middle of one would cost a frame or two.
  if(stage!=='run'&&stage!=='finish'&&stage!=='lights'&&renderer.getPixelRatio()!==quality.ratio)renderer.setPixelRatio(quality.ratio);
  renderer.render(scene,camera);
 }
 function frame(now){
  requestAnimationFrame(frame);
  if(document.hidden||renderer.getContext().isContextLost())return;
  const step=clamp(clock(now),0,.25);wall+=step;lastShown=now;frames++;
  if(stage==='line'||stage==='lights'||stage==='run'||stage==='finish')play(step);
  else if(stage==='ready'){place(player,0,0,step);place(rival,0,0,step);chase(step,frames<3);}
  else if(stage==='flash'&&wall-stageAt>1.15)setStage('result');
  if(guarded&&stage==='result'&&(wall-stageAt>.6&&wall-touched>.4||wall-stageAt>2)){guarded=false;screen.ready(true);}
  // A paused race is drawn again only when the phone was turned.
  if(stage==='paused'&&!stale)return;
  stale=false;
  draw(Math.min(step,.05)*(cut&&stage==='finish'?SLOW:1));
  screen.draw(player.dial,race.me,race.rival,player.speed,race.lamp(time)===3,time);
  if(stage!=='flash'&&stage!=='result'&&stage!=='paused'){
   noise.active=stage!=='ready';noise.throttle=race.me.launched?race.me.gas>0:player.dial>.2;noise.speedEffects.wind=player.speed*.0007+(player.boosting?.03:0);
   drivingSound.update(noise);
  }
  avgFrame+=(step*1000-avgFrame)*.03;quality.sample(avgFrame,stage==='run',now);
 }
 await load(0);
 // The cars take a while to come, and the phone may have been turned meanwhile.
 renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;screen.resize();
 if(testing)window.__drag={get race(){return race;},get stage(){return stage;},get time(){return time;},get mode(){return mode;},racers,visuals,camera,renderer,scene,level,moment,finish:()=>finish(),frames:()=>frames,info:()=>({calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,frameMs:avgFrame,ratio:renderer.getPixelRatio(),sound:drivingSound.stats()})};
 screen.stage('ready');requestAnimationFrame(frame);
}
