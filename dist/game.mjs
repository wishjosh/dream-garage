import {rememberCity,regionFor} from './studies/garage-mech/world-lobby.mjs?v=songdo-garden-1';
import {prepareCrash} from './crash-review.mjs?v=marina-cups-1';
import {ASSET_VERSION,carSize,VEHICLES} from './race-coupes/catalog.mjs?v=songdo-garden-1';
import {crashView,airbornePose} from './crash-view.mjs?v=marina-cups-1';
import {raceGrid,teams,raceEntry} from './race-coupes/teams.mjs?v=songdo-garden-1';
import {singleRaceCars,readRaceSetting,rememberRaceSetting,createChaseDistance,nearbyTraffic} from './race-lab.mjs?v=cleanup-six-1';
import {opponentDetail} from './opponent-detail.mjs?v=cleanup-six-1';
import {createQuality,topRatio} from './render-quality.mjs?v=course-tour-1';
import {prepareRaceVisual} from './race-rendering.mjs?v=traffic-1';
import {loadCourseRuntime} from './course-runtime.mjs?v=songdo-garden-1';
import {createArcade,BOOST,DRIFT} from './drift-boost.mjs?v=songdo-garden-1';
import {createDriftEffects} from './drift-boost-visuals.mjs?v=canyon-impact-1';
import {LEVELS,readDifficulty,rememberDifficulty} from './opponent-difficulty.mjs?v=pro-spread-1';
import {cupGridOrder,qualifyingField,gridSlot,canEnterCup,cupById, nextCupRound, cupGridSize, cityCupToken, cupRaceOrder, CUP_POINTS} from './race-cups.mjs?v=songdo-garden-1';
import {MEDAL_LEVELS,medalsFor} from './course-medals.mjs?v=songdo-garden-1';
import {createRaceSettlement} from './race-settlement.mjs?v=songdo-garden-1';
import {firstEnding} from './cup-ending-rules.mjs?v=songdo-garden-1';
import {installCupEnding} from './cup-ending.mjs?v=songdo-garden-1';
import {createFinishAudio} from './finish-audio.mjs?v=finish-line-1';
import {installFinish} from './finish-party.mjs?v=marina-cups-1';
import {SOUND_GESTURES,soundReport} from './phone-audio.mjs?v=phone-sound-1';
import {createDrivingSound} from './driving-sound.mjs?v=marina-cups-1';
import {tyreSlip} from './tyre-feel.mjs?v=english-1';
import {createSkidMarks} from './skid-marks.mjs?v=canyon-impact-1';
import {createSpeedFeel} from './speed-feel.mjs?v=songdo-garden-1';
import {presetLevels} from './speed-feel-effects.mjs?v=marina-cups-1';
import {readSpeedFeel,rememberSpeedFeel,SPEED_FEEL_CHOICES} from './speed-feel-preference.mjs?v=perf-speed-1';
import {createFrameMeasure} from './studies/circuit-elevation/performance.mjs?v=songdo-garden-1';
import {installRaceTouchGuard} from './race-touch-guard.mjs?v=english-1';
import {installTapAssist} from './tap-assist.mjs?v=english-1';
import {recoveryVisual} from './course-recovery.mjs?v=race-safety-1';
import {installDriveConsole} from './drive-console.mjs?v=race-hud-1';
import {createCircuitMap,drivingReadout,nearbyCar} from './race-hud.mjs?v=marina-cups-1';
import {createHoodMirrors} from './hood-mirrors.mjs?v=hood-mirrors-1';
import {ADVICE,raceCue,createBrakeLight} from './race-advice.mjs?v=pedal-lamp-1';
import {createEscape,reverseAnswers} from './race-escape.mjs?v=race-hud-1';
import {createCityCourse,COURSE_ID,COURSE_NAME,SECTORS,COURSE_META} from './selected-course.mjs?v=songdo-garden-1';
import {resetRetiredRecords} from './race-course-ids.mjs?v=songdo-garden-1';
import {createImpactSound} from './collision-feel.mjs?v=phone-sound-1';
import {installCitySteering} from './city-steering.mjs?v=race-hud-1';
import {installSaveTransfer} from './save-transfer-ui.mjs?v=songdo-garden-1';
import {installSaveReset} from './save-reset-ui.mjs?v=songdo-garden-1';
import {SAVE_KEY,readSnapshot,writeLiveSave} from './save-transfer.mjs?v=songdo-garden-1';
import {createMainGarage,newGarageCourseURL} from './new-garage-main-state.mjs?v=songdo-garden-1';
import {createFineMotion} from './fine-motion.mjs?v=marina-cups-1';
import {createCameraFeel,applyCameraFeel} from './camera-feel.mjs?v=marina-cups-1';
import {createFrameClock} from './frame-smoothing.mjs?v=marina-cups-1';
import {createCameraRig,guardChase} from './studies/coastal-motion/motion.mjs?v=marina-cups-1';
import {nextRaceView,normalizeRaceView,viewNames} from './race-views.mjs?v=exterior-views-1';
import * as T from './vendor/three.module.js';
import {CAR_NAMES} from './vehicle-presentation.mjs?v=songdo-garden-1';
import {clamp,trackFrame,makeRacer,rankOf,finishRacer,raceDistance} from './race-core.mjs?v=marina-cups-1';
import {FIXED_DT} from './studies/mixed-city/physics.mjs?v=songdo-garden-1';
import {loadRaceCoupes,retainCars} from './race-coupes/fleet.mjs?v=songdo-garden-1';
import {COUPES} from './race-coupes/customization.mjs?v=songdo-garden-1';
import {readCoupeGarage, packCoupeGarage} from './race-coupes/save.mjs?v=songdo-garden-1';
import {dragOptions,setDragOptions} from './drag/drag-options.mjs?v=songdo-garden-1';
import {winStraight} from './drag/straight-prizes.mjs?v=songdo-garden-1';
import {roadRig} from './race-coupes/rig.mjs?v=garage-coupes-1';
import {damageLevel,damageLabel,readCondition,fitWing,fitSplitter} from './car-service.mjs?v=canyon-impact-1';
import {createCarWear,readWearQuery,soilOf} from './car-wear.mjs?v=canyon-impact-1';
import {createCourseLight} from './race-coupes/car-light.mjs?v=marina-cups-1';
import {HDRLoader} from './studies/vehicle-compare/HDRLoader.js';
import {itemById,normalizeSave,tuning} from './garage-core.mjs?v=songdo-garden-1';
import {installPageActivity} from './studies/mixed-city/activity.mjs?v=mixed-city-3';

import {bindPress, createProgress, onTap} from './tap-feedback.mjs?v=pedal-lamp-1';
import {installSegments} from './settings-ui.mjs?v=settings-1';
import {readPreference, rememberPreference} from './drive-preferences.mjs?v=english-1';
import {PRACTICE,raceCourse,offersStyle,recordIdOf,tourLine,pageURL} from './race-courses.mjs?v=songdo-garden-1';

const $=id=>document.getElementById(id),canvas=$('world');
const entry=pageURL(location.href);
if(entry.href!==location.href)history.replaceState(null,'',entry);
$('credits-content').href=pageURL($('credits-content').href).href;
const params=new URLSearchParams(location.search),wearStart=readWearQuery(params);
const coastalCourse=COURSE_META.key==='braking';
// The two drag strips share a garage entry and the same first-win prizes. It writes nothing but its prizes to the save.
// drag=hold was the other way to play at first; its address now opens the same race.
const drag=COURSE_META.key==='marina'&&['hold','tap','runway'].includes(params.get('drag'));
const runway=drag&&params.get('drag')==='runway';
// On any other course the word must not travel along in the address.
if(!drag&&params.has('drag')){const url=new URL(location.href);url.searchParams.delete('drag');history.replaceState(history.state,'',url);}
const crashDemo=params.get('qa')==='1'&&['roll','launch','pair'].includes(params.get('crash'))?params.get('crash'):null;
let difficulty,save,saveRaw,storageOK=true,saveWriteBlocked=false,saveConflict=false;
let openGarageOnReady=false;
let refreshTransferredSave=()=>{openGarageOnReady=true;};
let renderer;

const progress = createProgress($('tap-progress'), () => fail('불러오지 못했어요. 연결을 확인하고 다시 열어 주세요.'));
bindPress(document, '#welcome button, dialog button, #result button, #pause-menu button, #course-map button, #pause');
const STRAIGHT_LOADING = '직선 경주 불러오는 중';
const courseLoading = key => (PRACTICE[key]?.name??raceCourse(key).shortName) + ' 불러오는 중 · ' + tourLine(raceCourse(key).key);
if (document.documentElement.hasAttribute('data-course-entry')) $('tap-progress').querySelector('span').textContent = drag ? STRAIGHT_LOADING : courseLoading(COURSE_META.key);
function finishEntry() {
 document.documentElement.removeAttribute('data-course-entry');
 progress.clear();
}

function persist(prize=false){
 // A review preset must never replace the player's real car or repair bill.
 if(wearStart||crashDemo||drag&&!prize)return true;
 if(saveWriteBlocked)return false;
 try{saveRaw=writeLiveSave(localStorage,saveRaw,packCoupeGarage(save));return true;}
 catch(error){
  storageOK=false;
  if(error.code==='save_changed'){saveConflict=true;saveWriteBlocked=true;}
  return false;
 }
}
const LOST_VIEW='화면 연결이 잠시 끊겼어요. 다시 열면 저장한 상금은 유지돼요.';
function fail(message){
 finishEntry();
 $('welcome').hidden=true;
 const garage=$('new-garage');if(garage)garage.hidden=true;
 $('fatal-message').textContent=message;$('fatal').hidden=false;
}

function startGame(){
 difficulty=readDifficulty();
 save=readCoupeGarage(normalizeSave(null));
 try{
  const current=readSnapshot(localStorage);
  saveRaw=current.raw;
  if(current.invalid){storageOK=false;saveWriteBlocked=true;}
  else save=readCoupeGarage(resetRetiredRecords(current.save));
 }catch{storageOK=false;saveWriteBlocked=true;}
 persist();
 // Save transfer is available while the 3D assets are loading.
 const adoptSave=next=>{
  saveRaw=localStorage.getItem(SAVE_KEY);
  save=readCoupeGarage(resetRetiredRecords(next));storageOK=true;saveWriteBlocked=false;saveConflict=false;
  persist();refreshTransferredSave();
 };
 const transfer = installSaveTransfer({getSave:()=>save,onSaveChanged:adoptSave});
 installSaveReset({onSaveChanged:adoptSave});
 for (const button of document.querySelectorAll('#welcome [data-save-transfer-open], #new-garage-settings [data-save-transfer-open]')) {
  button.addEventListener('click', event => {
   event.stopImmediatePropagation();
   progress.run('기록 불러오는 중', () => transfer.open({currentTarget:button}), {button});
  }, true);
 }
 try{
  const attributes={antialias:true,alpha:false,powerPreference:'high-performance'};
  // Three.js requests a context with alpha when it creates the context itself.
  const context=canvas.getContext('webgl2',attributes);
  if(!context)throw Error('WebGL2 is unavailable');
  renderer=new T.WebGLRenderer({canvas,context,...attributes});
 }
 catch{fail('Safari 또는 Chrome 최신 버전에서 다시 열어 주세요.');return;}
 boot().catch(error=>{console.error(error);fail('차량이나 코스를 불러오지 못했어요. 인터넷 연결을 확인한 뒤 다시 열어 주세요.');});
}

startGame();

async function boot(){
 const chaseSetting=$('lab-chase');
 const chaseDistance=createChaseDistance();
 chaseSetting.value=readRaceSetting('chase',params);
 chaseSetting.onchange=()=>{
  rememberRaceSetting('chase',chaseSetting.value);
  const url=new URL(location.href);
  url.searchParams.delete('chase');
  if(url.href!==location.href)history.replaceState(null,'',url);
  if(player&&mode!=='menu'){
   if(chaseSetting.value==='adaptive')chaseDistance.reset(nearbyTraffic(player,racers,length));
   updateCamera(true);
  }
 };
 const trafficOptimized=params.get('traffic')!=='original';
 const opponentLod=trafficOptimized;
 const reducedRecoveryMotion=matchMedia('(prefers-reduced-motion: reduce)');
 // Keep one drawing buffer through drag finishes and retries. WebKit can lose the image on a DPR change.
 const ratio=topRatio(devicePixelRatio,innerWidth,innerHeight);
 const quality=createQuality(drag?Math.min(1.25,ratio):ratio);
 renderer.setPixelRatio(quality.ratio);renderer.setSize(innerWidth,innerHeight);
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.85;
 const scene=new T.Scene();scene.background=new T.Color('#101e34');scene.fog=new T.FogExp2('#1b2e47',.003);
 const crashCamera=crashView();
 const camera=new T.PerspectiveCamera(65,innerWidth/innerHeight,.12,COURSE_META.city?20500:COURSE_META.key==='queenstown'?8000:COURSE_META.key==='songdo'?1500:['tour','rhythm','park'].includes(COURSE_META.key)?2100:700);
 let parked,buildParked;
 async function prepareCar(car){
   if(parked===car)return;
   buildParked=await loadRaceCoupes({cars:[car],keepParked:save.car});
   parked=car;
 }
 const [environment]=await Promise.all([
   new HDRLoader().loadAsync('./assets/vehicle-compare/environment/venice_sunset_1k.hdr'),prepareCar(save.car),
 ]);
 environment.mapping=T.EquirectangularReflectionMapping;
 scene.environment=environment;
 scene.environmentIntensity=1;


 const unit=new T.BoxGeometry(1,1,1);
 const track=createCityCourse(),{length}=track;
 const courseRuntime=await loadCourseRuntime(COURSE_META);
 const coast=coastalCourse?await import('./studies/coastal-motion/race.mjs?v=songdo-1'):null;
 const raceCamera=createCameraRig({tunedHood:true}),cameraFeel=createCameraFeel();
 const courseScene=runway?await (await import('./drag/runway.mjs?v=songdo-garden-1')).buildRunway(scene,track,renderer)
  :coast?await coast.buildCircuit(scene,track,renderer):await courseRuntime.buildScene(scene,track,{renderer,sectors:SECTORS,night:drag||readPreference('mood')==='night'});
 const groundHeight=courseScene.groundHeight,breakables=courseScene.roadside?.breakables;
 const canyonChase=COURSE_META.key==='circuit'&&courseScene.roadside?.group
  ? (await import('./studies/circuit-elevation/canyon-chase.mjs?v=marina-cups-1')).createCanyonChase({
   track,groundHeight,rockGroup:courseScene.roadside.group,
  }) : null;
 const canyonGuide=$('canyon-return-guide');
 let canyonPreview=true;
 const carLight=createCourseLight({renderer,scene,track,course:COURSE_META.key,groundHeight,lamps:courseScene.mood?.lamps,night:()=>courseScene.mood?.on});
 const fineMotion=createFineMotion({track,kerbAt:courseScene.kerbAt}),fineTilt=new T.Quaternion(),fineAngles=new T.Euler();
 const rigs=Object.fromEntries(COUPES.map(id=>[id,roadRig]));
 let wheelInspection=false;
 let selected=save.car,view=save.view,mode='menu',count=0,elapsed=0,player,racers=[],visuals=[],toastTime=0,pausedFrom='race',physics=null;
 if(wearStart)for(const car of COUPES)save.conditions[car]=readCondition(wearStart.start);
 const carWear=createCarWear({read:car=>save.conditions[car],rate:wearStart?.rate});
 const drivingSound=createDrivingSound(),impactSound=createImpactSound(()=>drivingSound.context);
 const finishAudio=createFinishAudio(drivingSound);
 const line=installFinish($('finish-line'),{audio:finishAudio,sound:drivingSound,camera,track,groundHeight,done:showResult});
 let settlement,lastRace=null,racingCup=null,solo=false,practiceLap=1;
 // The boost race: steering buttons, drift and boost, with its own records and medals.
 let boostRace=false,arcade=null,driftEffects=null,boostView=0;
 // The regular tyre slip is also used for the drift effects.
 let tyreLevel=0;
 // How the next race is run. A course that is raced one way only decides for itself, without changing the choice.
 let raceStyle=['normal','boost'].reduce((chosen,style)=>offersStyle(COURSE_META.key,chosen)?chosen:style,readPreference('race'));
 let returnCourse=params.get('cup-return');
 const driveMeasure=createFrameMeasure();
 // The garage is silent: there only the launch buttons wake the race audio. In a race every lift of a
 // finger does, because a cup race starts on a fresh page and calls and app switches stop the sound.
 addEventListener('pointerdown',()=>{if(mode!=='menu')drivingSound.unlock({gesture:false});},{passive:true});
 for(const type of SOUND_GESTURES)addEventListener(type,event=>{
  if(event.isTrusted && (mode!=='menu' || type==='keydown' || event.composedPath().some(el=>
   el.dataset?.action==='start' || el.dataset?.action==='solo' || el.dataset?.action==='launch-cup'))){
   drivingSound.unlock();
   if(mode==='countdown'||mode==='race')finishAudio.preload();
  }
 },{passive:true,capture:true});
 $('sound-check').onclick=async()=>{$('sound-check-text').textContent='소리를 내고 있어요…';$('sound-check-text').textContent=soundReport(await drivingSound.tryOut());$('sound-check-text').scrollIntoView({block:'nearest'});};
 for(const id of ['impact-audio','pause-impact-audio'])$(id).onchange=e=>{setSound(e.target.checked);rememberPreference('sound',e.target.checked?'on':'off');if(e.target.checked)drivingSound.unlock();};
 function setSound(on){if(!on)finishAudio.fade();impactSound.enabled=drivingSound.enabled=on;for(const name of ['impact-audio','pause-impact-audio'])$(name).checked=on;}
 setSound(readPreference('sound')==='on');
 let steeringControl=null,pedalConsole=null,recentImpact=null,raceHud=null;
 const input={left:false,right:false,throttle:false,brake:false,reverse:false};const held=new Map(),pointerZones=new Map(),keys=new Set();
 let speedFeelChoice=readSpeedFeel();
 const speedFeelInput=$('speed-feel-select');
 const speedFeelContext={scene,track,groundHeight,reducedMotion:reducedRecoveryMotion};
 let newGarage,speedFeel=createSpeedFeel({...speedFeelContext,level:SPEED_FEEL_CHOICES[speedFeelChoice]}),bodyMotion=readPreference('body')==='on';
 speedFeelInput.value=speedFeelChoice;
 speedFeelInput.onchange=()=>{
  const choice=speedFeelInput.value;
  if(!Object.hasOwn(SPEED_FEEL_CHOICES,choice))return;
  speedFeelChoice=choice;
  rememberSpeedFeel(choice);
  speedFeel.setLevels(presetLevels(SPEED_FEEL_CHOICES[choice]),player);
  updateCamera(true);
 };
 function paintRecovery(){
  const state=physics?.recoveryStats(),playing=['race','countdown'].includes(mode),fx=recoveryVisual(playing?(state?.remaining||0):0,reducedRecoveryMotion.matches);
  $('recovery-effect').hidden=!fx.active;$('recovery-effect').style.setProperty('--recovery-opacity',String(fx.pulse));
  if(visuals[0])visuals[0].root.visible=fx.carVisible;
 }
 const hoodMirrors=createHoodMirrors({renderer,scene,frames:{left:$('mirror-left'),right:$('mirror-right')}});
 let sceneCost={calls:0,triangles:0};
 function renderScene(){
  if(mode==='menu')return;
  if(renderer.getPixelRatio()!==quality.ratio)renderer.setPixelRatio(quality.ratio);
  paintRecovery();
  const hood=view==='hood'&&!crashCamera.outside&&!wheelInspection,mirrored=hood;
  for(let i=0;i<visuals.length;i++){
    const v=visuals[i],pose=v.detail==='simple'?v.simple.poseDriver:v.coupe.poseDriver;
    pose?.((line.picture??racers)[i],mode==='paused'?0:lastDt,i===0&&hood,reducedRecoveryMotion.matches||!bodyMotion);
  }
  hoodMirrors.refresh({show:mirrored,paused:mode==='paused',racer:player,mount:visuals[0]?.coupe?.hood,hide:visuals[0]?[visuals[0].root]:[],now:performance.now(),frameMs:avgFrame});
  renderer.render(scene,camera);
  sceneCost={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
  hoodMirrors.paint(mirrored);
  speedFeel?.paint(mode);
 }
 const cameraTarget=new T.Vector3(),carDirection=new T.Vector3(),cameraRight=new T.Vector3(),baseCameraPosition=camera.position.clone();
 function syncOptions(){
  $('view-select').value=view;$('assist').checked=!!save.assist;$('auto-throttle').checked=!!save.auto;
  const best=save.courseBest?.[COURSE_ID]?.[selected];
  $('best').textContent=Number.isFinite(best)?COURSE_NAME+' 최고 '+formatTime(best):COURSE_NAME+' 첫 기록에 도전해요';
  const t=tuning(save,selected);
  $('tuning-stats').innerHTML=[['엔진 힘',t.force],['최고속도',t.maxSpeed],['접지',t.grip],['제동',t.brake]].map(([name,value])=>'<span>'+name+' '+(value>1?'+'+Math.round((value-1)*100)+'%':'기본')+'</span>').join('');
  $('garage-story').textContent=storageOK?(save.races?'지금까지 '+save.races+'번 완주! 우리 차를 꾸미고 다음 경주에 도전해요.':'첫 번째 완주가 꿈의 시작! 경주에서 상금을 모아 봐요.'):'저장이 제한된 브라우저예요. 이 창을 닫으면 상금과 꾸미기가 사라질 수 있어요.';
 }
 function updateCamera(snap=false){
  if(mode==='menu'||mode==='ending'){canyonGuide.hidden=true;return;}
  camera.near=.12;
  if(player.crash){
   canyonGuide.hidden=true;
   crashCamera.follow(camera,player,view==='hood',reducedRecoveryMotion.matches||!bodyMotion);
   if(player.crash.rock&&canyonPreview)canyonChase?.follow(camera,player,{dt:lastDt,snap,showGuide:false});
   else canyonChase?.reset();
   baseCameraPosition.copy(camera.position);
   return;
  }
  camera.position.copy(baseCameraPosition);
  // In a drift the nose points into the bend; the view stays with the way the car is going.
  const course=view==='chase'&&!wheelInspection?arcade?.course():null;
  const seen=course==null?player:{...player,heading:player.heading-arcade.state.slide*.7};
  const direction=carDirection.set(Math.sin(seen.heading),0,Math.cos(seen.heading));
  if(wheelInspection){canyonGuide.hidden=true;const right=cameraRight.set(direction.z,0,-direction.x);camera.up.set(0,1,0);camera.position.set(player.x,(player.y||0)+1.55,player.z).addScaledVector(direction,2.4).addScaledVector(right,3.7);const target=cameraTarget.set(player.x,(player.y||0)+.48,player.z).addScaledVector(direction,.45);camera.lookAt(target);camera.fov=46;camera.updateProjectionMatrix();baseCameraPosition.copy(camera.position);return;}

  document.body.dataset.view=view;document.body.dataset.car=selected;
  const reduce=reducedRecoveryMotion.matches||!bodyMotion;
  const feel=cameraFeel.evaluate({track,racer:seen,view,portrait:camera.aspect<1,reduce,driftView:course!=null,snap});
  const testing=view==='chase' && chaseSetting && chaseSetting.value!=='current';
  document.body.toggleAttribute('data-near-chase',testing);
  // Preserve the road above the roof, while keeping the small cars visibly smaller.
  const [,sy,sz]=carSize(player.car);
  const extra=Math.max(0,(sz-1)*2.14+(sy-1)*.65),lift=Math.max(0,sy-1)*1.48;
  if(testing){
   const adaptive=chaseSetting.value==='adaptive';
   const pull=adaptive?chaseDistance.update(nearbyTraffic(player,racers,length),cameraDt,reducedRecoveryMotion.matches):0;
   raceCamera({camera,racer:seen,view,dt:snap?1/60:lastDt,snap,reduce,near:true,pull,response:feel});
   camera.position.addScaledVector(direction,-extra);camera.position.y+=lift;
  }else if(view==='hood'){
   raceCamera({camera,racer:seen,view,dt:snap?1/60:lastDt,snap,reduce,hoodMount:visuals[0]?.coupe?.hood,response:feel});
  }else{
   // Low, centred pursuit. A fixed rear offset avoids zooming in when a rival passes.
   const portrait=camera.aspect<1,pace=reduce?0:Math.min(1,player.speed/56);
   const back=(portrait?8.7:7.82)+extra+pace*.18;
   const crest=track.city?Math.max(0,Math.min(1,(player.y-track.low-6)/Math.max(10,track.peak-track.low-10)))*Math.min(1,(track.peak-track.low)/28):COURSE_META.key==='queenstown' ? Math.min(1,Math.max(0,((player.y||0)-29)/12)) : 0;
   const height=(player.y||0)+(portrait?2.65:2.11)+lift+crest*.92;
   const heading=seen.heading+(feel.active?feel.slideOffset*.55:0);
   const fx=Math.sin(heading),fz=Math.cos(heading),side=feel.active?feel.cameraSide*.45:0;
   const lead=feel.active?feel.aimSide*.58:0;
   camera.up.set(0,1,0);
   camera.fov=(portrait?64:45)+pace*3;
   camera.position.set(player.x-fx*back+fz*side,height,player.z-fz*back-fx*side);
   cameraTarget.set(player.x+fx*7+fz*lead,(player.y||0)+(portrait?1.67:.63)+lift*.32-crest*.44,player.z+fz*7-fx*lead);
   camera.lookAt(cameraTarget);
  }
  // The chase rig interpolates from its previous position. Keep effects out of that state.
  baseCameraPosition.copy(camera.position);
  speedFeel?.applyCamera(camera,player,direction,view);
  const canyonView=view==='chase'&&canyonPreview&&canyonChase;
  if(view==='chase')guardChase(camera,player,track,groundHeight,!canyonView);
  if(view!=='chase')canyonChase?.reset();
  if(arcade){
   boostView+=((player.boosting?1:0)-boostView)*(snap?1:1-Math.exp(-lastDt*(player.boosting?7:2.5)));
   camera.fov+=boostView*(reducedRecoveryMotion.matches?2:11);
  }
  if(view==='hood')shakeHood();
  applyCameraFeel(camera,feel);
  crashCamera.blend(camera,player,physics.time,view==='hood');
  if(canyonView)canyonChase.follow(camera,player,{dt:lastDt,snap});
  const showCanyonGuide=Boolean(canyonView&&canyonChase.guide!==null);
  if(canyonGuide.hidden===showCanyonGuide)canyonGuide.hidden=!showCanyonGuide;
  if(showCanyonGuide)canyonGuide.style.setProperty('--return-angle',canyonChase.guide+'rad');
  camera.updateProjectionMatrix();const label=viewNames[nextRaceView(view)];$('camera').setAttribute('aria-label',label+' 시점으로 전환');
 }
 const skidMarks=createSkidMarks({groundHeight});scene.add(skidMarks.mesh);
 function clearInput(){steeringControl?.clear();pedalConsole?.clear();held.clear();pointerZones.clear();keys.clear();Object.keys(input).forEach(k=>input[k]=false);document.querySelectorAll('[data-control]').forEach(b=>{b.classList.remove('pressed');b.setAttribute('aria-pressed','false');});pedalConsole?.paint(input);}
 function readInput(){for(const k of Object.keys(input))input[k]=[...held.values()].includes(k);input.left ||= keys.has('ArrowLeft')||keys.has('KeyA');input.right ||=keys.has('ArrowRight')||keys.has('KeyD');input.throttle ||=keys.has('ArrowUp')||keys.has('KeyW');input.brake ||=keys.has('ArrowDown')||keys.has('KeyS')||keys.has('Space');input.reverse=(input.reverse||keys.has('KeyX'))&&reverseAnswers(player);pedalConsole?.paint(input);}
 function showToast(message){$('toast').textContent=message;$('toast').classList.add('visible');toastTime=2.5;}
 let mapOpen=false;
 let eventNumber;
 async function resetRace(){
  const cup=racingCup&&cupById(racingCup.id);
  const run=cup&&save.cups.runs[cup.id],qualifying=racingCup?.qualifying;
  practiceLap=1;
  const cars=qualifying||solo?1:cup?cupGridSize(racingCup.token):singleRaceCars(params);
  // Keep the entrant index (and its team, number and pace) independent of its grid slot.
  const seed=cup?racingCup.token+'-0':[COURSE_META.key,difficulty,raceStyle,eventNumber].join('/');
  const grid=raceGrid(run?.car??selected,cars,seed);
  grid[0]=selected;
  const order=cup&&!qualifying?cupGridOrder(cup,run):null;
  const pole=qualifying?qualifyingField(cup,run)[0].time:null;
  let buildCoupe;
  try{
   buildCoupe=await loadRaceCoupes({cars:grid,distant:opponentLod,course:COURSE_META.key,light:carLight,groundHeight});
  }catch{
   if(mode==='menu'&&$('new-garage').hidden)toMenu();
   const alert=document.createElement('p');
   alert.className='tap-pill';alert.setAttribute('role','alert');
   alert.style.cssText='position:fixed;left:50%;top:20%;transform:translateX(-50%);z-index:100;width:max-content;max-width:90%';
   alert.textContent='차를 불러오지 못했어요. 다시 눌러 주세요.';
   document.body.append(alert);setTimeout(()=>alert.remove(),3200);
   return;
  }
  if(!cup&&!solo&&regionFor(COURSE_META.key)&&params.get('qa')!=='1')rememberCity(COURSE_META.key,raceStyle);
  newGarage?.hide();lastRace=null;
  const context=solo?COURSE_NAME+' · 혼자 연습':qualifying?cup.name+' · 예선':cup?cup.name+' · '+(racingCup.index+1)+'/'+cup.courses.length+'경기':COURSE_NAME+' · 한 바퀴';
  $('pause-course-name').textContent=(cup?context+' · '+COURSE_NAME:context)+(cars>4?' · '+cars+'대':'');
  $('countdown').dataset.grid=qualifying?'예선 · 1위 목표 '+formatTime(pole):order?(order.indexOf('player')+1)+'위 출발 · '+cars+'대':cars>4?cars+'대 출발':'';
  mapOpen=false;$('course-map').hidden=true;
  physics?.dispose();skidMarks.reset();crashCamera.reset();canyonChase?.reset();
  disposeVisuals();
  const start=cup?null:speedFeel?.startScene;
  carWear.end();
  const look=carWear.dress(selected,{...save.garage[selected],...save.livery[selected]},COURSE_META.key);
  player=makeRacer(track,{car:selected,...(order?gridSlot(order,'player'):{s:start?.metres??0,lane:start?.lane??-2.3})});
  racers=[player,...Array.from({length:cars-1},(_,i)=>makeRacer(track,{id:'bot'+i,car:grid[i+1],...(order?gridSlot(order,'bot'+i):{s:7+i*7,lane:i%2?-2.3:2.3})}))];
  for(const [index,r] of racers.entries()){
   const coupe=buildCoupe(r.car,index,index&&run?.number!=null?{...look,number:run.number}:look,rigs[r.car],opponentLod&&r!==player);
   const {full,body,wheels,calipers,lamps,simple}=coupe;
   const root=new T.Group();
   const shadow=carLight.shadow();
   shadow.scale.fromArray(carSize(r.car));
   r.tyreOffsets=coupe.tyreOffsets;
   const rendering=prepareRaceVisual({body,wheels,calipers,opponent:false});rendering.setOptimized(trafficOptimized);
   if(renderer.shadowMap.enabled)full.traverse(o=>{if(o.isMesh)o.receiveShadow=true;});
   root.add(full,shadow);scene.add(root);
   visuals.push({root,full,body,wheels,hubs:wheels.map(w=>w.position.clone()),radius:rigs[r.car].radius,calipers,shadow,rendering,lamps,simple,coupe,detail:'full'});
  }
  physics=courseRuntime.createPhysics(track,racers,rigs,{autoRecovery:true,playerTuning:tuning(save,selected),style:boostRace?'boost':'normal',difficulty:cup?.difficulty??difficulty});physics.presentationEnabled=bodyMotion;tyreLevel=0;
  carWear.begin(selected,physics.entries[0],visuals[0].coupe.wear,look.wing!=='none');
  if(start){
   const entry=physics.entries[0];entry.s.u=start.speed;physics.placeBody(entry);physics.sync(entry,false);
  }
  if(crashDemo)prepareCrash(physics,crashDemo);
  arcade=boostRace?createArcade(physics):null;boostView=0;driftEffects?.reset();breakables?.reset();
  driftEffects??=createDriftEffects(scene);driftEffects.warm(visuals[0].body);
  applyBoostRace();
  chaseDistance.reset(nearbyTraffic(player,racers,length));
  speedFeel?.reset(player);fineMotion.reset();cameraFeel.reset();
  elapsed=0;settlement=createRaceSettlement(recordIdOf(COURSE_META,boostRace?'boost':'normal'),{medals:true,cupRound:racingCup,courseKey:COURSE_META.key,difficulty:cup?.difficulty??difficulty});drivingSound.stop();if(COURSE_META.key==='circuit')renderer.shadowMap.needsUpdate=true;count=3.3;clearInput();mode='countdown';$('welcome').hidden=true;$('pause-menu').hidden=$('result').hidden=true;$('hud').hidden=false;$('countdown').hidden=false;syncVisuals();updateCamera(true);warmScene();persist();
  finishAudio.preload(true);
  // The first boost race waits on the grid while its one new move is explained.
  if(boostRace&&!crashDemo&&readPreference('guide')==='new'){pausedFrom=mode;mode='paused';$('countdown').hidden=true;showDriftGuide('알겠어요, 출발!',resume);}
 }
 // Everything the race can show is made ready on the grid: shader programs for every material (also the
 // far-away stand-in cars and anything hidden until later), and every picture sent to the graphics chip.
 // Otherwise the first time a thing comes into view the phone stops for a moment to prepare it.
 function warmScene(){
  const hidden=[],simple=[];
  scene.traverse(o=>{if(!o.visible){hidden.push(o);o.visible=true;}});
  for(const v of visuals)if(v.simple&&v.detail!=='simple'){v.root.add(v.simple.root);simple.push(v);}
  try{
   renderer.compile(scene,camera);
   const pictures=new Set();
   const take=value=>{if(value?.isTexture&&!pictures.has(value)){pictures.add(value);renderer.initTexture(value);}};
   scene.traverse(o=>{for(const m of [o.material].flat()){if(!m)continue;for(const key in m)take(m[key]);if(m.uniforms)for(const u of Object.values(m.uniforms))take(u?.value);}});
  }finally{
   for(const o of hidden)o.visible=false;
   for(const v of simple)v.root.remove(v.simple.root);
  }
 }
 function disposeVisuals(){
  for(const v of visuals){scene.remove(v.root);v.simple?.dispose?.();v.coupe?.dispose();v.rendering.dispose();}
  visuals=[];
 }
 // Only a course that lets the car leave the road says what lies beside it.
 const onEarth=(x,z)=>{const under=physics?.surface?.({s:{x,z}});return under==='grass'||under==='runoff';};
 function moveFinely(v,r){
  const {heave,pitch,roll,lift}=fineMotion.pose(r.id);
  v.body.position.y+=heave;
  v.body.quaternion.multiply(fineTilt.setFromEuler(fineAngles.set(pitch,0,roll,'XYZ')));
  v.coupe.wheels.forEach((wheel,i)=>{wheel.position.y+=lift[i];});
 }
 // Behind the car only the car shakes. On the bonnet the lens rides on the body, turning less than it.
 function shakeHood(){
  const {heave,pitch,roll,lens}=fineMotion.pose(player.id);
  camera.position.y+=heave-pitch*(visuals[0]?.coupe?.hood?.forward??.9);
  camera.rotateX(-pitch*.5*lens);camera.rotateZ(-roll*.5*lens);
 }
 function syncVisuals(){
  const visible=line.picture??racers;
  visible.forEach((r,i)=>{
   const v=visuals[i],detail=v.simple&&!r.crash?opponentDetail(v.detail,mode==='finish'?camera.position:player,r):'full';
   if(detail!==v.detail){
    v.root.remove(v.detail==='simple'?v.simple.root:v.full);
    v.root.add(detail==='simple'?v.simple.root:v.full);
    v.detail=detail;
   }
   if(r.crash)airbornePose(v,r);
   else if(detail==='simple')v.simple.sync(r);
   else{
    v.body.position.set(r.x,r.y??.045,r.z);
    v.body.quaternion.fromArray(r.quaternion||[0,0,0,1]);
    if(coast)coast.moveShell(v.body,v.lamps,r,reducedRecoveryMotion.matches);
    v.coupe.syncWheels(r);
    moveFinely(v,r);
    v.coupe.fitShell?.(r);
   }
   if(r.crash){
    const [x,,z]=r.crash.center;
    v.shadow.position.set(x,r.crash.floor+.017,z);
   }else v.shadow.position.set(r.x,groundHeight(r.x,r.z)+.062,r.z);
   v.shadow.rotation.set(r.terrainPitch||0,r.heading,r.terrainRoll||0);
  });
  carLight.follow(visuals,visible);
 }
 function toMenu(screen='lobby'){
  solo=false;carWear.end();
  if(returnCourse){
   const url=new URL(newGarageCourseURL(location.href,returnCourse,screen==='home'?'garage':'lobby'));
   url.searchParams.delete('cup-return');
   url.searchParams.delete('launch-cup');
   if(screen==='cups'){
    url.searchParams.set('screen','cups');
    url.searchParams.set('cup-style',boostRace?'boost':'normal');
   }
   returnCourse=null;
   if(url.searchParams.get('course')!==COURSE_META.key&&!renderer.getContext().isContextLost()){progress.navigate(url,courseLoading(url.searchParams.get('course')));return true;}
   url.searchParams.set('course',COURSE_META.key);
   url.searchParams.delete('screen');url.searchParams.delete('launch-cup');url.searchParams.delete('cup-style');history.replaceState(null,'',url);
  }
  const cupStyle=racingCup?(boostRace?'boost':'normal'):params.get('cup-style');
  racingCup=null;boostRace=false;arcade=null;driftEffects?.reset();applyBoostRace();
  mapOpen=false;$('course-map').hidden=true;clearInput();mode='menu';drivingSound.stop();
  physics?.dispose();physics=null;
  $('hud').hidden=$('result').hidden=$('pause-menu').hidden=$('countdown').hidden=$('welcome').hidden=true;
  disposeVisuals();
  retainCars([selected]);
  let refundNotice='';
  if(save.hyperRefundPending && !wearStart && !crashDemo){
   delete save.hyperRefundPending;
   if(persist())refundNotice='슈퍼카가 기본 차가 되어 4,800 C를 돌려받았어요';
   else save.hyperRefundPending=true;
  }
  syncOptions();newGarage.open(screen,refundNotice,cupStyle);carLight.warm();
 }
 function setPause(feedback = false){
  if(!['race','countdown'].includes(mode))return;
  pausedFrom=mode;mode='paused';driftEffects?.clearScrapes();drivingSound.stop();clearInput();
  function showPause(){
   updateCamera(true);speedFeel?.interrupt?.();speedFeel?.updateBoard?.();
   refreshSettings();$('pause-menu').hidden=false;$('pause-menu').querySelector('.compact').scrollTop=0;$('countdown').hidden=true;
  }
  if(feedback === true) progress.run('일시정지 중',showPause,{button:$('pause')});
  else showPause();
 }
 // The drift guide opens by itself once, and from the race setup and the pause menu whenever it is wanted.
 function showDriftGuide(label='알겠어요',then=()=>{}){
  const guide=$('drift-guide');$('drift-guide-go').textContent=label;
  guide.onclose=()=>{rememberPreference('guide','seen');then();};
  guide.showModal();guide.scrollTop=0;$('drift-guide-title').focus({preventScroll:true});
 }
 onTap($('drift-guide-go'),()=>$('drift-guide').close());onTap($('drift-guide-open'),()=>showDriftGuide());
 function resume(){mapOpen=false;$('course-map').hidden=true;mode=pausedFrom;$('pause-menu').hidden=true;$('countdown').hidden=mode!=='countdown';}
 function switchView(){save.view=view=nextRaceView(view);persist();updateCamera(true);speedFeel?.interrupt?.();speedFeel?.updateBoard?.();}
 // What the boost race changes on screen and in the controls. The player's own choices come back after it.
 function applyBoostRace(){
  document.body.toggleAttribute('data-boost-race',boostRace);
  $('pause-extra').hidden=!courseScene.mood&&!boostRace;
  $('drift-guide-open').hidden=!boostRace;
  $('boost').hidden=!boostRace;
  steeringControl?.use(boostRace?'buttons':readPreference('steering'));
  fineMotion.drift(boostRace);
  paintBoost();
 }
 function paintBoost(){
  if(!arcade)return;
  const {gauge,stock,boost,mode:driving}=arcade.state,button=$('boost');
  button.style.setProperty('--fill',String(boost?boost/BOOST.seconds:stock>=BOOST.stock?1:gauge));
  button.toggleAttribute('data-charging',driving==='drift'&&!boost&&stock<BOOST.stock);
  // A ring jumps out of the button when a flame lights up.
  if(stock>Number(button.dataset.stock||0)&&!reducedRecoveryMotion.matches)button.querySelector('.boost-ring').animate([{opacity:1,transform:'skewX(-10deg) scale(1)'},{opacity:0,transform:'skewX(-10deg) scale(1.35,1.7)'}],{duration:520,easing:'ease-out'});
  button.dataset.state=boost?'on':stock?'ready':'empty';button.dataset.stock=stock;
  button.setAttribute('aria-label','부스터 '+stock+'개'+(boost?' · 사용 중':''));
 }
 function fireBoost(){if(mode==='race'&&arcade?.boost())paintBoost();}
 function finishQualifying(){
  const {id,token}=racingCup,cup=cupById(id),run=save.cups.runs[id];
  if(!run?.qualifying||run.token!==token||run.rounds.length)return toMenu('cups');
  run.qualifyingTime=elapsed;
  delete run.qualifying;
  const order=cupGridOrder(cup,run),place=order.indexOf('player')+1;
  const field=qualifyingField(cup,run);
  const saved=persist();
  if(!saved){delete run.qualifyingTime;run.qualifying=true;}
  clearInput();drivingSound.stop();carWear.end();
  $('hud').hidden=$('course-map').hidden=true;
  $('medal-note').hidden=$('cup-reward').hidden=$('result-service').hidden=$('order-toggle').hidden=true;
  $('result-title').textContent='예선 완료';
  $('result-course-name').textContent=cup.name+' · '+COURSE_NAME;
  $('result-rank').textContent=place+'위';
  $('result-time').innerHTML='<small>예선 기록</small>'+formatTime(elapsed);
  $('record-note').textContent=saved?'이 순서로 첫 경기를 시작해요.':'저장하지 못했어요';
  $('order-title').textContent='첫 경기 출발 순서';
  showOrder(order.map(id=>({id,time:id==='player'?elapsed:field.find(row=>row.id===id).time})));
  $('prize-parts').textContent='첫 경기';
  $('prize').textContent=place+'위 출발';
  $('total-prize').textContent='다음부터는 도착 순서대로 출발해요.';
  $('again').parentElement.removeAttribute('data-ending');
  $('again').textContent='본선 출발';$('again').disabled=!saved;
  $('result-course').textContent='컵 대회';
  $('result-course').hidden=$('result-menu').hidden=false;
  showResult();
 }
 function finish(){
  if(racingCup?.qualifying)return finishQualifying();
  const draft=racingCup?structuredClone(save):save;
  const result=settlement.finish(draft,player,racers,elapsed,carWear.of(selected));
  if(!result){if(racingCup)toMenu('cups');return;}
  mode='finish';clearInput();
  const previousSave=save;save=draft;
  const saved=persist();
  if(!saved&&racingCup)save=previousSave;
  lastRace={...result,car:selected,ending:firstEnding(result.cup,saved)};
  const {rank,prize,medal,cup,record,previousBest}=result;
  $('medal-note').hidden=!medal;
  if(medal){
   const earned=MEDAL_LEVELS[medal.level-1],next=MEDAL_LEVELS[medal.level];
   const target=next?next.name+'메달까지 '+(Math.ceil(medal.next*10)/10).toFixed(1)+'초':'';
   $('medal-note').textContent=[earned&&earned.mark+' '+earned.name+'메달'+(medal.bonus?' 획득!':' 보유'),target].filter(Boolean).join(' · ');
  }
  $('result-title').textContent=rank===1?'우승했어요!':'멋지게 완주했어요!';$('result-rank').textContent=rank+'위';$('result-course-name').textContent=COURSE_NAME+(boostRace?' · 드리프트 · ':' · 한 바퀴 · ')+LEVELS[racingCup?cupById(racingCup.id).difficulty:difficulty].name;$('result-time').innerHTML='<small>완주 기록</small>'+formatTime(elapsed);$('flash-rank').textContent=rank+'위';$('flash-time').textContent=formatTime(elapsed);
  $('prize').textContent='+'+prize.toLocaleString()+' C';$('prize-parts').textContent=prizeParts(result);$('total-prize').textContent='모은 상금 '+save.coins.toLocaleString()+' C';
  $('record-note').textContent=(storageOK?(Number.isFinite(previousBest)?record?'이 차의 최고 기록보다 '+(previousBest-elapsed).toFixed(2)+'초 빨랐어요.':'이 차의 최고 기록까지 '+Math.max(0,elapsed-previousBest).toFixed(2)+'초 남았어요.':'이 코스에서 이 차의 첫 기록을 남겼어요.'):(saveConflict?'다른 탭에서 기록이 바뀌었어요. 이 탭을 다시 열어 주세요.':'이 브라우저에서는 기록을 저장할 수 없어요.'))+(boostRace?' 드리프트 '+arcade.state.drifts+'번 · 부스터 '+arcade.state.boosts+'번':'');
  if(result.tracks&&saved)$('record-note').textContent='모래 발자국 획득! 외관에서 붙여 보세요.';
  const order=cupRaceOrder(player,racers,rank);
  lastRace.order=order.map((id,i)=>({id,points:cup?CUP_POINTS[i]:undefined}));
  showCupResult(cup);showRaceOrder(Boolean(cup?.complete));showRepair();
  $('hud').hidden=$('course-map').hidden=true;
  toastTime=0;$('toast').classList.remove('visible');fineMotion.reset();driftEffects?.reset();speedFeel?.interrupt?.();
  line.begin({physics,order,elapsed,place:rank,chase:true,onLive:result=>{
   const seconds=result.steps*FIXED_DT;
   if(seconds)fineMotion.step(racers.filter((r,i)=>visuals[i]?.detail!=='simple'),seconds);
  },team:id=>visuals[resultIndex(id)].coupe,reduced:reducedRecoveryMotion.matches});
 }
 function showRepair(){
  const c=save.conditions[selected],{fee,damage}=lastRace.service;
  const row=$('result-service'),button=$('result-repair');
  button.hidden=false;
  row.hidden=!damageLevel(c);
  if(row.hidden)return;
  const missing=c.due-save.coins;
  const all=c.due.toLocaleString()+' C',now=fee.toLocaleString()+' C';
  $('result-damage').textContent=!(damage>0)?'남은 수리비'+(missing>0?' '+all:''):c.due===fee?damageLabel(damage)+' · 이번 수리비 '+now:
   '이번 수리비 '+now+(missing>0?' · 모두 '+all:'');
  button.disabled=missing>0||!storageOK;
  button.textContent=missing>0?missing.toLocaleString()+' C 부족':(c.due>fee?'모두 고치기 ':'고치기 ')+all;
 }
 onTap($('result-repair'),()=>{
  if(mode!=='result'||!storageOK||!lastRace||lastRace.car!==save.car)return;
  const done=state.service('repair');
  if(!done.ok){
   if(done.reason==='storage')$('result-damage').textContent='저장하지 못했어요';
   return;
  }
  carWear.end();
  $('total-prize').textContent='모은 상금 '+save.coins.toLocaleString()+' C';
  $('result-repair').hidden=true;
  $('result-damage').textContent='다 고쳤어요 · '+done.price.toLocaleString()+' C 사용';
 });
 // What the prize is made of: the total already holds the medal and cup money.
 function prizeParts({basePrize,medal,cup}){
  const parts=[['경주',basePrize],['메달',medal?.bonus],['컵 우승',cup?.bonus]].filter(([name,amount])=>amount||name==='경주');
  return parts.length>1?parts.map(([name,amount])=>name+' '+amount.toLocaleString()).join(' + '):'이번 상금';
 }
 // One list for both: the order of this race, or the cup standings with their points.
 function showOrder(entries){
  $('race-order').replaceChildren(...entries.map(({id,points,time},index)=>{
   const row=document.createElement('li'),dot=document.createElement('i');
   row.dataset.player=String(id==='player');
   dot.style.setProperty('--car',visuals[resultIndex(id)]?.coupe?.color??teams[resultIndex(id)]?.base??'#999');
   const cell=(text,name='')=>{const span=document.createElement('span');span.textContent=text;span.className=name;return span;};
   row.append(cell((index+1)+'위'),dot,cell(resultName(id),'who'),cell(time?formatTime(time):points===undefined?'':points+'점'));
   return row;
  }));
 }
 function showRaceOrder(overall){
  const button=$('order-toggle');
  // After the last race only the final standings matter, so the big place and the list both show those.
  button.hidden=!lastRace.cup||lastRace.cup.complete;
  button.textContent=overall?'이번 경기 보기':'종합 순위 보기';
  button.dataset.overall=String(overall);
  $('order-title').textContent=overall?lastRace.cupTitle:lastRace.cup?'이번 경기 순위':'경주 순위';
  showOrder(overall?lastRace.cup.standings:lastRace.order);
 }
 onTap($('order-toggle'),()=>showRaceOrder($('order-toggle').dataset.overall!=='true'));
 function showResult(){
  mode='result';
  const box=$('result'),panel=box.querySelector('.result-panel');box.hidden=false;box.scrollTop=0;
  // A second quick tap on the skip button, or another finger, must not press what appears under it.
  panel.inert=true;
  setTimeout(()=>{panel.inert=false;if(mode==='result')$('again').focus({preventScroll:true});},500);
 }
 const resultIndex=id=>id==='player'?0:Number(id.slice(-1))+1;
 function resultName(id){
  const index=resultIndex(id);
  const team=visuals[index]?.coupe??raceEntry('',index,{number:save.cups.runs[racingCup.id].number}).team;
  return team?(id==='player'?'내 차 · ':'')+(team.number?team.number+'번 · ':'')+team.name:(id==='player'?'내 차':'상대 '+index);
 }
 function showCupResult(result){
  $('again').disabled=Boolean(result&&!storageOK);
  $('again').parentElement.toggleAttribute('data-ending',Boolean(lastRace.ending));
  $('result-course').hidden=$('result-menu').hidden=Boolean(lastRace.ending);
  $('again').textContent=lastRace.ending?'우승 장면 보기':result?(result.complete?'대회 다시 고르기':'다음 경기'):'한 번 더 달리기';
  $('result-course').textContent=result?'컵 대회':'다른 코스';
  $('cup-reward').hidden=true;
  if(!result)return;
  const {cup,place,complete,firstWin,unlocked}=result;
  if(!complete&&storageOK)$('again').textContent='다음 경기 · '+lastRace.rank+'위 출발';
  if(complete)$('result-rank').innerHTML='<small>최종</small>'+place+'위';
  if(complete)$('result-title').textContent=place===1?'컵 우승했어요!':place<=3?'시상대에 올랐어요!':'컵을 완주했어요!';
  lastRace.cupTitle=cup.name+' · '+(complete?'최종 '+place+'위':(racingCup.index+1)+'/'+cup.courses.length+'경기 종합 순위');
  $('cup-reward').hidden=!(firstWin&&storageOK);
  if(firstWin)$('cup-reward').textContent=[cup.reward?itemById(cup.reward).name+' 획득':cup.name+' 첫 우승!',unlocked?.name&&unlocked.name+' 열림'].filter(Boolean).join(' · ');
 }
 function step(dt,forcedInput=null){
  if(mode==='finish')return line.step(dt);
  if(mode==='countdown'){count-=dt;$('countdown').textContent=count>.3?Math.ceil(count-.3):'GO!';if(count<=0){mode='race';$('countdown').hidden=true;if(boostRace&&!Object.keys(save.courseBest).some(id=>id.startsWith('boost:'))){showToast('방향을 누른 채 브레이크를 톡! 드리프트로 부스터를 채워요');toastTime=6;}}return;}
  if(mode!=='race')return;
  readInput();const drive=crashDemo&&elapsed<.65?{}:forcedInput||{...input,...(steeringControl?.mode==='slide'&&!input.left&&!input.right?{steer:steeringControl.value}:{}),throttle:input.throttle||(save.auto&&!input.reverse&&!input.brake&&(player.forwardSpeed||0)>-.2)};const result=physics.step(dt,drive,boostRace||save.assist);tyreLevel=tyreSlip({...player,driftLevel:0});if(result.recoveries.length){fineMotion.reset();cameraFeel.reset();clearInput();skidMarks.lift(player.id);toastTime=0;$('toast').classList.remove('visible');speedFeel?.reset(player);syncVisuals();updateCamera(true);}skidMarks.step(result.steps*FIXED_DT,racers);elapsed+=result.raceSeconds;
  if(result.steps>0){const simDt=result.steps*FIXED_DT;speedFeel?.step(player,racers,simDt);fineMotion.step(racers.filter((r,i)=>visuals[i]?.detail!=='simple'),simDt);cameraFeel.step(player,simDt,{driftView:Boolean(arcade?.course()),reduce:reducedRecoveryMotion.matches||!bodyMotion});}
  if(!solo)carWear.step(result.steps*FIXED_DT,player,result.hits);
  for(const hit of result.hits){
   if(hit.scrape)driftEffects?.scrape(hit.scrape,soilOf(COURSE_META.key),reducedRecoveryMotion.matches||!bodyMotion);
   if(hit.id!==player.id||hit.kind==='ground'||hit.kind==='scrape')continue;
   recentImpact={...hit};impactSound.play(hit);
   if(hit.crash){cameraFeel.reset();fineMotion.reset();skidMarks.lift(player.id);}
   else cameraFeel.hit(hit);}
  racers.slice(1).forEach(r=>finishRacer(r,track,elapsed));
  driftEffects?.step(dt,{racer:player,body:visuals[0].body,pipes:visuals[0].coupe.pipes,exits:visuals[0].coupe.exits,ground:groundHeight,height:innerHeight*renderer.getPixelRatio(),haze:tyreLevel*.8,throttle:!!drive.throttle,dark:!!courseScene.mood?.on,earth:onEarth,soil:soilOf(COURSE_META.key)});
  for(const hit of breakables?.step(result.steps*FIXED_DT,racers)??[]){const entry=physics.entries.find(e=>e.r.id===hit.id);if(entry&&!entry.flight)entry.s.u*=hit.keep;}
  // Solo is a rolling lap timer. Keep the car moving and bypass prize and wear settlement.
  if(solo){
   if(player.distance>=track.length&&player.gate===4){
    showToast(practiceLap+' · '+formatTime(elapsed));
    practiceLap++;elapsed=0;player.distance-=track.length;player.gate=0;
   }
  }else if(finishRacer(player,track,elapsed))finish();
 }
 const compactMap=createCircuitMap($('map'),track),fullMap=createCircuitMap($('full-map'),track,{path:'#b9bec8',mine:'#c8f52a'});
 function openMap(){
  if(!['race','countdown'].includes(mode))return;
  setPause();mapOpen=true;$('pause-menu').hidden=true;$('course-map').hidden=false;
  $('course-map').querySelector('.course-panel').scrollTop=0;fullMap.draw(player,racers);$('map-resume').focus({preventScroll:true});
 }
 const brakeLight=createBrakeLight(),escapeState=createEscape();
 function updateHUD(){
  if(!player||mode==='finish'||mode==='result')return;
  const readout=drivingReadout(player,physics.lapFactor);$('speed').textContent=readout.kmh;$('gear').textContent=readout.gear;
  $('gear-mode').textContent=readout.mode;$('rpm-fill').style.width=readout.ratio*100+'%';
  const cue=raceCue({player,racing:mode==='race',reversing:readout.gear==='R',cornerCue:coast?coast.firstTurnCue(track,player):'',advice:physics?.advice(player)});
  const escape=escapeState({player,racing:mode==='race',wrongWay:physics?.advice(player)===ADVICE.wrongWay,time:elapsed});
  $('reverse').dataset.state=escape.reverse;$('rescue').dataset.state=escape.rescue;
  $('drive-state').textContent=cue.text;$('drive-console').classList.toggle('brake-light',brakeLight(cue,elapsed));
  $('rank').innerHTML=solo?'LAP '+practiceLap:rankOf(player,racers)+'<span>/ '+racers.length+'</span>';
  $('progress').innerHTML=Math.floor(clamp(raceDistance(player)/length*100,0,100))+'<span>%</span>';
  $('time').textContent=formatTime(elapsed);compactMap.draw(player,racers);if(mapOpen)fullMap.draw(player,racers);
  const telemetry={readout,elapsed,soloLap:solo?practiceLap:0,qualifying:racingCup?.qualifying,rank:rankOf(player,racers),player,racers,track,course:COURSE_NAME};
  raceHud?.update(telemetry);paintBoost();
  $('race-progress').style.width=clamp(raceDistance(player)/length*100,0,100)+'%';
  const near=nearbyCar(player,racers),indicator=$('near-car');indicator.hidden=!near;
  if(near){indicator.dataset.side=near.side;indicator.textContent=near.side==='left'?'◀ 옆 차':'옆 차 ▶';}
 }
 $('map-open').onclick=openMap;$('map-resume').onclick=()=>{resume();$('map-open').focus({preventScroll:true});};
 function syncBodyOptions(){
  for(const id of ['body-motion','pause-body-motion'])$(id).checked=bodyMotion;
  fineMotion.enabled=bodyMotion&&!reducedRecoveryMotion.matches;
  cameraFeel.enabled=bodyMotion;
 }
 // Marina City can be raced on a rainy night, for now as an experiment. The choice stays on this device.
 $('mood-group').hidden=!courseScene.mood;
 if(courseScene.mood){
  const choice=$('mood-weather');
  choice.value=courseScene.mood.on?'night':'day';
  let revision=0;
  choice.onchange=async()=>{
   const then=++revision,wanted=choice.value;
   const applied=await courseScene.mood.set(wanted==='night');
   if(then!==revision)return;
   if(applied){
    rememberPreference('mood',wanted);
    carLight.renew(visuals.map(v=>v.root));
   }
   else{choice.value=courseScene.mood.on?'night':'day';refreshSettings();}
   renderScene();
  };
 }
 for(const id of ['body-motion','pause-body-motion'])$(id).onchange=e=>{bodyMotion=e.target.checked;rememberPreference('body',bodyMotion?'on':'off');syncBodyOptions();if(physics){physics.presentationEnabled=bodyMotion;physics.entries.forEach(entry=>physics.sync(entry,false));syncVisuals();}updateCamera(true);};
 syncBodyOptions();
 function startRace(alone=false){
  solo=alone===true&&Boolean(PRACTICE[COURSE_META.key]);
  eventNumber=save.races;
  racingCup=null;boostRace=raceStyle==='boost';
  save.assist=$('assist').checked;save.auto=$('auto-throttle').checked;
  save.car=selected;save.view=view;return resetRace();
 }
 function launchCup(id,choice){
  const round=nextCupRound(save.cups,id);
  if(!round||!canEnterCup(round.cup,selected)||!storageOK)return;
  if(!round.token){
   const random=Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('');
   round.token=cityCupToken(random,6);
   save.cups.runs[id]={token:round.token,rounds:[],car:selected,number:String(save.livery[selected]?.number??''),...(choice==='qualify'?{qualifying:true}:{})};
   if(!persist()){delete save.cups.runs[id];toMenu('cups');return;}
  }
  const run=save.cups.runs[id];
  // Older saves had no fixed field. Keep the current lineup from here on.
  run.car??=selected;
  run.number??=String(save.livery[selected]?.number??'');
  if(choice==='skip'&&run.qualifying){
   delete run.qualifying;
   if(!persist()){run.qualifying=true;toMenu('cups');return;}
  }
  if(round.course!==COURSE_META.key){
   const url=new URL(newGarageCourseURL(location.href,round.course));
   url.searchParams.set('cup-return',returnCourse??COURSE_META.key);
   url.searchParams.set('launch-cup',id);
   progress.navigate(url,courseLoading(round.course));
   return;
  }
  solo=false;boostRace=round.cup.style==='boost';racingCup={id,index:round.index,token:round.token,qualifying:!!run.qualifying};
  return resetRace();
 }
 const menuLabel = () => returnCourse && returnCourse!==COURSE_META.key ? courseLoading(returnCourse) : '메뉴 준비 중';
 const cupLabel = id => {
  const round = nextCupRound(save.cups,id);
  return round && round.course!==COURSE_META.key ? courseLoading(round.course) : '출발 준비 중';
 };
 // Beside a garage button there is only the car to turn, so a near miss still counts. While washing, a stroke may pass close by.
 // It comes before every button below, so a tap it turns away reaches none of them.
 const tapAssist=installTapAssist({near:()=>{const garage=$('new-garage');return garage&&!garage.hidden&&!garage.shadowRoot?.querySelector('[data-screen=wash]')?10:0;}});
 const onPress = (id, label, work) => { onTap($(id), () => progress.run(label(), work, {button:$(id)})); };
 onPress('enter-garage',menuLabel,()=>toMenu());
 function showTitle(){progress.run('차량 불러오는 중',async()=>{await prepareCar(selected);newGarage.hide();$('welcome').hidden=false;});}
 $('assist').onchange=e=>{save.assist=e.target.checked;persist();};$('auto-throttle').onchange=e=>{save.auto=e.target.checked;persist();};$('view-select').onchange=e=>{save.view=view=normalizeRaceView(e.target.value);persist();};$('camera').onclick=switchView;$('pause').onclick=()=>setPause(true);onTap($('resume'),resume);
 onPress('restart',()=>'출발 준비 중',resetRace);
 onTap($('again'),()=>{
  if(lastRace?.ending){openCupEnding(lastRace.ending,true);return;}
  if(lastRace?.cup?.complete){toMenu('cups');return;}
  progress.run(racingCup?cupLabel(racingCup.id):'출발 준비 중',()=>racingCup?launchCup(racingCup.id):resetRace(),{button:$('again')});
 });
 for(const id of ['back-menu','result-menu'])onPress(id,menuLabel,()=>toMenu());
 $('rescue').onclick=()=>{if(mode==='race'){const recovered=physics.recover(player);clearInput();speedFeel?.reset(player);cameraFeel.reset();syncVisuals();updateCamera(true);if(!recovered)showToast('다른 차가 지나가면 다시 눌러요');}};
 installRaceTouchGuard({isPlaying:()=>['race','countdown','finish'].includes(mode)});
 document.body.classList.add('rail-controls');
 steeringControl=installCitySteering({canDrive:()=>['race','countdown'].includes(mode),onChange:clearInput,followRail:true,saved:readPreference('steering'),onMode:mode=>{if(!boostRace)rememberPreference('steering',mode);}});
 let brakeDownAt=null;
 function watchBrakeTap(){
  const down=[...held.values()].includes('brake'),now=performance.now();
  if(down)brakeDownAt??=now;
  else if(brakeDownAt!==null){if(now-brakeDownAt<DRIFT.tap*1000)arcade?.tap();brakeDownAt=null;}
 }
 $('boost').onpointerdown=e=>{e.preventDefault();fireBoost();};$('boost').onclick=e=>{if(e.detail===0)fireBoost();};$('boost').oncontextmenu=e=>e.preventDefault();
 const controlButtons=[...document.querySelectorAll('[data-control]')];
 function paintControls(){for(const b of controlButtons){const on=[...held.values()].includes(b.dataset.control);b.classList.toggle('pressed',on);b.setAttribute('aria-pressed',String(on));}}
 for(const b of controlButtons.filter(b=>!b.dataset.driveTarget)){
  b.onpointerdown=e=>{if(!['race','countdown'].includes(mode)||(e.pointerType==='mouse'&&e.button!==0))return;e.preventDefault();held.set(e.pointerId,b.dataset.control);pointerZones.set(e.pointerId,b.closest('.steering')?'steering':'pedals');b.setPointerCapture(e.pointerId);paintControls();};
  b.onpointermove=e=>{if(!pointerZones.has(e.pointerId))return;e.preventDefault();const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-control]');const zone=hit?(hit.closest('.steering')?'steering':'pedals'):null;held.set(e.pointerId,zone===pointerZones.get(e.pointerId)?hit.dataset.control:null);paintControls();};
  const release=e=>{held.delete(e.pointerId);pointerZones.delete(e.pointerId);paintControls();};b.onpointerup=release;b.onpointercancel=release;b.onlostpointercapture=release;b.oncontextmenu=e=>e.preventDefault();
 }
 pedalConsole=installDriveConsole({canDrive:()=>['race','countdown'].includes(mode),onPointer:(id,key,active)=>{if(active)held.set(id,key);else held.delete(id);watchBrakeTap();paintControls();}});
 addEventListener('keydown',e=>{if(e.target.matches('input,select,textarea')||document.querySelector('dialog[open]'))return;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','KeyW','KeyA','KeyS','KeyD','KeyX','ShiftLeft','ShiftRight'].includes(e.code)){if(['race','countdown'].includes(mode)){e.preventDefault();keys.add(e.code);}}if(e.repeat)return;if(boostRace&&(e.code==='ShiftLeft'||e.code==='ShiftRight'))fireBoost();if(e.code==='KeyC' && ['race','countdown','paused'].includes(mode))switchView();if(['KeyP','Escape'].includes(e.code)){if(mode==='paused')resume();else setPause();}if(e.code==='KeyR' && mode==='race')$('rescue').click();});
 addEventListener('pagehide',()=>drivingSound.stop());addEventListener('visibilitychange',()=>{if(document.hidden)drivingSound.stop();});
 addEventListener('keyup',e=>keys.delete(e.code));
 // With every finger off the glass no touch control can still be held, whatever events were lost.
 for(const type of ['touchend','touchcancel'])addEventListener(type,e=>{if(e.touches.length)return;const stuck=held.size||pedalConsole?.activeCount||(steeringControl?.active&&steeringControl.touch);if(!stuck)return;steeringControl?.clear();pedalConsole?.clear();held.clear();pointerZones.clear();paintControls();},{capture:true,passive:true});installPageActivity({onRelease:clearInput,onSuspend:setPause});
 canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();
  // The ending shows its own still picture and reports the loss when it closes.
  if(mode==='ending')return;
  if(mode==='finish')line.end();
  setPause();fail(LOST_VIEW);
 });
 for(const name of ['help','credits']){onPress(name+'-open',()=>'불러오는 중',async()=>{
  const link=name==='credits'&&$('credits-content');
  if(link)try{
   const response=await fetch(link.href);
   if(response.ok){
    const main=new DOMParser().parseFromString(await response.text(),'text/html').querySelector('main');
    if(main)link.replaceWith(...main.children);
   }
  }catch{}
  const dialog=$(name);dialog.showModal();dialog.scrollTop=0;dialog.querySelector('h2').focus({preventScroll:true});});document.querySelector('[data-close="'+name+'"]').onclick=()=>$(name).close();}
 // iPhone browsers have no full screen for pages, so the button would only explain itself.
 // The installed Android game already fills the screen when it opens.
 $('fullscreen').hidden=!document.documentElement.requestFullscreen||matchMedia('(display-mode: fullscreen)').matches;
 const language=$('language-select');
 // A page kept from before the English edition has no such row.
 if(language)language.value=document.documentElement.lang==='en'?'en':'ko';
 if(language)language.onchange=()=>{
  const url=new URL(newGarageCourseURL(location.href,returnCourse??COURSE_META.key,'lobby'));
  // The address says it as well, for browsers that keep nothing.
  let kept=false;
  try{localStorage.setItem('dream-garage:language',language.value);kept=true;}catch{}
  if(language.value==='en'||!kept)url.searchParams.set('lang',language.value);else url.searchParams.delete('lang');
  persist();$('new-garage-settings').close();
  progress.navigate(url,language.value==='en'?'Opening the main menu':'메뉴 준비 중');
 };
 const refreshSettings=installSegments();
 $('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{$('fullscreen-status').hidden=false;}};
 addEventListener('resize',()=>{quality.setTop(topRatio(devicePixelRatio,innerWidth,innerHeight));renderer.setPixelRatio(quality.ratio);renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;clearInput();updateCamera(true);camera.updateProjectionMatrix();speedFeel?.interrupt?.();speedFeel?.updateBoard?.();});
 syncOptions();
 if(coast)coast.installCoastalRaceUI();
  if(drag){
   const {installDrag}=await import('./drag/drag-race.mjs?v=songdo-garden-1');
   const look=carWear.dress(selected,{...save.garage[selected],...save.livery[selected]},COURSE_META.key);
   // Back to the garage on the course the player came from.
   const options=dragOptions(save,params);
   const drivers=options.duel?options.cars.map((id,i)=>({
    id,power:tuning(save,id),look:{...save.garage[id],...save.livery[id],paint:options.paint[i],number:i+1}
   })):null;
   const leave=()=>{const url=new URL(newGarageCourseURL(location.href,params.get('from')??'queenstown','setup'));
    setDragOptions(url.searchParams,options);url.searchParams.set('strip',runway?'runway':'harbor');url.searchParams.delete('drag');url.searchParams.delete('from');progress.navigate(url,'차고 불러오는 중');};
   // A prize that could not be kept is not shown, and can be won again.
   const win=rival=>{const before=save,paid=winStraight(save,rival);if(!paid.prize)return 0;save=paid.save;if(persist(true))return paid.prize;save=before;return 0;};
   await installDrag({runway,options,drivers,renderer,scene,camera,track,courseScene,carLight,drivingSound,warmScene,car:selected,look,tuning:tuning(save,selected),calm:()=>reducedRecoveryMotion.matches||!bodyMotion,leave,win,testing:params.get('qa')==='1'});
   $('welcome').hidden=true;finishEntry();return;
  }
  const {installNewGarage}=await import('./new-garage-main.mjs?v=songdo-garden-1');
  const state=createMainGarage({
  getSave:()=>save,
  commit:(next,service=false)=>{
   const previous=save;
   save=next;
   if(!persist()&&service){save=previous;return false;}
   selected=save.car;syncOptions();return true;
  },
  getCourse:()=>COURSE_META.key,getDifficulty:()=>difficulty,getStyle:()=>raceStyle,getStorageOK:()=>storageOK,
  getNotice:()=>lastRace?COURSE_NAME+'에서 '+lastRace.prize.toLocaleString()+' C를 받았어요.':'',
  applySetup:(course,level,style)=>{
   difficulty=level;raceStyle=style;
   rememberDifficulty(level);rememberPreference('race',style);
   if(course!==COURSE_META.key){persist();progress.navigate(newGarageCourseURL(location.href,course,'setup'),courseLoading(course));}
  },
  });
  await prepareCar(save.car);
  const stageFleet={prepareCar,assets:{environment},rig:roadRig,makeModel(car,look,wash,{clean=false}={}){
    const dressed=clean?look:carWear.dress(car,look);
    if(!clean){
      if(wash)dressed.wash=wash;
      // Show another wing on the car while it is being chosen, also where the last one was torn off.
      if(look.wing!==save.livery[car]?.wing)dressed.condition=fitWing(dressed.condition);
      if((look.splitter??'stock')!==(save.livery[car]?.splitter??'stock'))dressed.condition=fitSplitter(dressed.condition);
    }
    const coupe=buildParked(car,0,dressed,rigs[car],false);
    coupe.full.userData.dreamOwned={geometry:[],materials:[]};
    coupe.full.addEventListener('release',()=>coupe.dispose());
    return coupe.full;
  }};
  const cupEnding=installCupEnding($('cup-ending'),{
    renderer,rigAssets:stageFleet.assets,
    makeModel:async(car,look)=>{await prepareCar(car);return ()=>stageFleet.makeModel(car,look,null,{clean:true});},
    fanfare:()=>finishAudio.play('winBright'),
    returnToGarage:()=>{
      if(renderer.getContext().isContextLost())return fail(LOST_VIEW);
      if(endingCar===save.car)return toMenu('home');
      // Another car took the stage, so the garage car may have left memory.
      progress.run('차량 불러오는 중',async()=>{await prepareCar(save.car);toMenu('home');});
    },
  });
  let endingCar=null;
  function quickRace(key,style){
   if(!regionFor(key))return;
   raceStyle=style;rememberPreference('race',style);
   if(key===COURSE_META.key)return startRace();
   persist();progress.navigate(newGarageCourseURL(location.href,key,'quick'),courseLoading(key));
  }
  function straightRace(long,options){
   persist();
   const url=new URL(newGarageCourseURL(location.href,'marina'));
   url.searchParams.delete('screen');setDragOptions(url.searchParams,options);url.searchParams.set('drag',long?'runway':'tap');url.searchParams.set('from',COURSE_META.key);
   progress.navigate(url,STRAIGHT_LOADING);
  }
  function openCupEnding(featured,firstWin=false){
    if(firstWin ? mode!=='result' : mode!=='menu')return;
    const cup=cupById(featured);
    const car=firstWin?lastRace.car:canEnterCup(cup,save.car)?save.car:save.lastCars[cup.tournament];
    const image='./studies/garage-mech/assets/'+VEHICLES[car].thumbnail+'?v='+ASSET_VERSION;
    if(!cupEnding.open({car,carName:CAR_NAMES[car],look:{...save.garage[car],...save.livery[car]},featured,won:save.cups.won,image,firstWin}))return;
    endingCar=car;
    carLight.pauseWarm();
    clearInput();mode='ending';
    $('hud').hidden=$('result').hidden=true;
    newGarage.hide();
  }
  newGarage=await installNewGarage({renderer,fleet:stageFleet,state,start:startRace,quickRace,straightRace,launchCup,replayCup:openCupEnding,cupLabel,progress,onTitle:showTitle,onDriftGuide:()=>showDriftGuide(),refreshSettings});
  tapAssist.watch($('new-garage').shadowRoot);
 refreshTransferredSave=()=>{
  selected=save.car;view=save.view;lastRace=null;
  $('new-garage-settings').close();
  progress.run('차량 불러오는 중',async()=>{await prepareCar(selected);toMenu();});
 };
 function boostSound(sound){
  if(!player?.boosting)return sound;
  const effects=sound?.speedEffects;
  return {speedEffects:{rateScale:(effects?.rateScale??1)*1.18,wind:(effects?.wind??0)+.09,crossing:effects?.crossing??0}};
 }
 let lastDt=1/60,cameraDt=1/60,frameCount=0,avgFrame=16;
 const frameClock=createFrameClock();
 function frame(now){const frameDt=frameClock(now);cameraDt=clamp(frameDt,0,.25);lastDt=clamp(cameraDt,0,.05);
  if(mode==='menu'||mode==='ending'){requestAnimationFrame(frame);return;}
  step(mode==='finish'?frameDt:lastDt);physics?.present?.();syncVisuals();carWear.show(mode==='paused'?0:lastDt);if(frameCount%3===0)updateHUD();updateCamera();courseScene.tick(lastDt);if(mode==='finish'||mode==='result')breakables?.step(lastDt);courseScene.mood?.frame({dt:lastDt*(mode==='finish'?line.pace:1),camera,racers:line.picture??racers,player:line.picture?.[0]??player,driving:mode==='race'||mode==='finish',front:false});courseScene.update(physics?.merge,player);if(toastTime>0){toastTime-=lastDt;if(toastTime<=0)$('toast').classList.remove('visible');}renderScene();frameCount++;if(mode!=='finish')drivingSound.update({player,active:(mode==='race'||mode==='countdown')&&!document.hidden,throttle:mode==='race'&&(input.throttle||(save.auto&&!input.brake&&!input.reverse)),view,tyres:true,...boostSound(speedFeel?.sound(player))});driveMeasure.tick(now,{active:mode==='race',visible:!document.hidden,focused:document.hasFocus(),car:selected,view,width:innerWidth,height:innerHeight,ratio:renderer.getPixelRatio(),speed:player?.speed||0});
  speedFeel?.measure?.(now,mode,player,renderer.getPixelRatio());
  avgFrame=avgFrame*.98+lastDt*1000*.02;
  quality.sample(avgFrame,mode==='race',now);
  requestAnimationFrame(frame);
 }
 if(params.get('qa')==='1')window.__raceQA={wear:carWear,roadside:()=>courseScene.roadside?.group,snapshot:()=>({style:raceStyle,skidMarks:skidMarks.stats(),boostRace:arcade&&{...arcade.state,...driftEffects.stats()},exhaust:driftEffects?.stats(),spray:courseScene.mood?.spray(),breakables:breakables?.stats(),difficulty:racingCup?cupById(racingCup.id).difficulty:difficulty,cupRound:racingCup,gridPace:physics?.opponentLevel?.gridPace,cups:structuredClone(save.cups),courseScene:courseScene.stats(),fineMotion:player?{...fineMotion.pose(player.id),amount:{...fineMotion.amount}}:null,...(coast&&visuals[0]?{coastalPose:{quaternion:visuals[0].body.quaternion.toArray(),position:visuals[0].body.position.toArray(),lamp:visuals[0].lamps[0]?.emissiveIntensity}}:{}),trafficRendering:{optimized:trafficOptimized,vehicles:visuals.map(v=>({...v.rendering.stats(),detail:v.detail,...(v.coupe?{family:v.coupe.family,number:v.coupe.number}:{} )}))},audio:drivingSound.stats(),performance:driveMeasure.report(),vehicleName:CAR_NAMES[selected],recentImpact,mode,input:{...input},touches:held.size+(steeringControl?.active?1:0),steeringControl:steeringControl?.snapshot(),driveConsole:pedalConsole?.snapshot(),recovery:physics?.recoveryStats(),recoveryCarVisible:visuals[0]?.root.visible,skidCount:skidMarks.stats().strips,driveFeel:{gears:!!physics?.entries[0]?.config.gearbox,tyres:true,camera:cameraFeel.enabled,tyreLevel},cameraFeel:cameraFeel.snapshot(),cameraRoll:Math.asin(clamp(new T.Vector3(1,0,0).applyQuaternion(camera.quaternion).y,-1,1)),screen:mode==='menu'?($('welcome').hidden?'garage':'welcome'):mode,livery:{...save.livery[selected]},loadout:{...save.garage[selected]},owned:[...save.owned],tuning:tuning(save,selected),physicalTuning:physics?.entries[0]?.config,car:selected,view,engine:courseRuntime.description,elapsed,coins:save.coins,races:save.races,best:{...save.best},courseBest:structuredClone(save.courseBest||{}),medals:{...medalsFor(save)},medalBonus:lastRace?.medal?.bonus??0,courseId:COURSE_ID,length,player:player?{...player}:null,racers:racers.map(r=>({...r})),camera:camera.position.toArray(),cameraDirection:camera.getWorldDirection(new T.Vector3()).toArray(),cameraFov:camera.fov,cameraAspect:camera.aspect,cameraNear:camera.near,cameraFar:camera.far,frameMs:avgFrame,pixelRatio:renderer.getPixelRatio(),carVisible:visuals[0]?.body.visible,wheelCount:visuals[0]?.wheels.length,caliperCounts:visuals[0]?.calipers.map(c=>c.children.length),wheelVisuals:visuals[0]?.wheels.map(w=>({position:w.position.toArray(),quaternion:w.quaternion.toArray()})),caliperVisuals:visuals[0]?.calipers.map(w=>({position:w.position.toArray(),quaternion:w.quaternion.toArray(),visible:w.visible})),drawCalls:sceneCost.calls,triangles:sceneCost.triangles,mirrors:hoodMirrors.stats(),storageOK}),advance:(seconds,drive={throttle:true})=>{for(let t=0;t<seconds;t+=1/60)step(1/60,drive);syncVisuals();updateCamera(true);updateHUD();renderScene();},advanceDriver:seconds=>{for(let t=0;t<seconds;t+=1/60){const guide=physics?.route(physics.entries[0]);step(1/60,guide?{...guide,wheelCommand:true}:{brake:1});}syncVisuals();updateCamera(true);updateHUD();renderScene();},placeOffCourse:({s=length*.04,lateral=20,turn=0}={})=>{if(!window.__cockpitReviewStorageIsolated)throw Error('Local isolated review only');clearInput();const e=physics.entries[0],f=trackFrame(track,s);e.recovery.anchorS=f.s;Object.assign(e.s,{x:f.x+f.rx*lateral,z:f.z+f.rz*lateral,heading:Math.atan2(f.tx,f.tz)+turn,u:0,v:0,yawRate:0});physics.placeBody(e);physics.sync(e,false);syncVisuals();updateCamera(true);renderScene();},setWheelInspection:value=>{wheelInspection=!!value;updateCamera(true);},setAssist:value=>{save.assist=value;},track:()=>track,reviewScene:({progress=.34,closing=null,side=false,traffic=null,lateral=0,firstGap=5}={})=>{
   if(!window.__cockpitReviewStorageIsolated)throw Error('Local isolated review only');
   recentImpact=null;clearInput();
   const base=trackFrame(track,progress*length),heading=Math.atan2(base.tx,base.tz);
   physics.entries.forEach((e,i)=>{const impact=closing!==null&&i<2,offset=i===0?0:traffic==='clear'?60+i*12:traffic==='grid'?i*7:i===1?(side?1:firstGap):60+i*12;
    const f=impact?base:trackFrame(track,progress*length+offset),lane=i===0&&traffic?lateral:traffic==='grid'?(i%2?2.3:-2.3):impact&&i===0&&side?-2.3:0;
    Object.assign(e.s,{x:f.x+f.rx*lane+(impact?base.tx*offset:0),z:f.z+f.rz*lane+(impact?base.tz*offset:0),heading:impact?heading:Math.atan2(f.tx,f.tz),u:closing===null?0:side?15:i===0?20:20-closing,v:side&&i===0?closing:0,yawRate:0,steer:0,powerSlip:0,ax:0,ay:0});
    Object.assign(e.r,{distance:progress*length+offset,s:progress*length+offset,finished:false,gate:Math.floor(progress*4)});e.motion.roll=e.motion.pitch=e.motion.rollVelocity=e.motion.pitchVelocity=e.motion.squat=0;e.impactRecovery=0;e.collisionAt=-10;physics.sync(e,false);
   });
   if(traffic)chaseDistance.reset(nearbyTraffic(player,racers,length));
   if(closing!==null){physics.route=()=>({steer:0});for(let i=0;i<100&&!recentImpact;i++)step(1/120,{steer:0});for(let i=0;i<7;i++)step(1/120,{steer:0});}
   syncVisuals();updateCamera(true);updateHUD();renderScene();return recentImpact;
  }};
 if(window.__raceQA&&canyonChase)window.__raceQA.canyonCamera=(preview)=>{
  if(!window.__cockpitReviewStorageIsolated)throw Error('Local isolated review only');
  if(preview!==undefined){canyonPreview=preview;canyonChase.reset();updateCamera(true);renderScene();}
  return {preview:canyonPreview,road:canyonChase.routeVisible,arrow:!canyonGuide.hidden};
 };
 const {installRaceHud}=await import('./race-interface.mjs?v=songdo-garden-1');
 raceHud=installRaceHud({exteriorOnly:true});
 // Asset loading can span a phone rotation before the resize listener exists.
 renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;
 updateCamera(true);
 // Keep the opening on screen until the first frame and its controls are ready.
 requestAnimationFrame(frame);
 await new Promise(resolve=>requestAnimationFrame(resolve));
 $('welcome').classList.add('entry-ready');
 $('enter-garage').disabled=false;
 $('course-title').textContent=COURSE_NAME;
 $('pause-course-name').textContent=COURSE_NAME+' · 한 바퀴';
 $('race-course-info').textContent=tourLine(COURSE_META.key)+' · '+(PRACTICE[COURSE_META.key]?.focus??COURSE_META.focus);
 onPress('result-course',menuLabel,()=>toMenu(racingCup?'cups':'setup'));
 const linkedGarage=params.get('garage')==='1';
 const screen=params.get('screen');
 const linkedScreen=['garage','cups','setup','lobby','atlas','quick'].includes(screen);
 const linkedCup=params.get('launch-cup');
 if(linkedGarage||linkedScreen||linkedCup){
  const url=new URL(location.href);
  if(linkedGarage)url.searchParams.delete('garage');
  url.searchParams.delete('screen');url.searchParams.delete('launch-cup');url.searchParams.delete('cup-style');history.replaceState(null,'',url);
 }
 if(crashDemo){raceStyle=COURSE_META.key==='park'?'boost':'normal';await startRace();}
 else if(screen==='quick'&&regionFor(COURSE_META.key))await startRace();
 else if(openGarageOnReady)refreshTransferredSave();
 else if(linkedCup&&canEnterCup(cupById(linkedCup),selected)&&nextCupRound(save.cups,linkedCup)?.course===COURSE_META.key&&storageOK)await launchCup(linkedCup);
 else if(returnCourse||linkedGarage||linkedScreen||params.get('launch')==='garage'){
  if(toMenu(returnCourse?'cups':screen==='garage'||linkedGarage?'home':['cups','setup','atlas'].includes(screen)?screen:'lobby'))return;
 }
 finishEntry();
}
function formatTime(seconds){const ticks=Math.round(seconds*100);return Math.floor(ticks/6000)+':'+(ticks%6000/100).toFixed(2).padStart(5,'0');}
