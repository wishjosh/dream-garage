import {readRaceSetting,rememberRaceSetting,loadTrialFleet,createChaseDistance,nearbyTraffic} from './race-lab.mjs?v=coupes-1';
import {createSimpleOpponent,opponentDetail} from './opponent-detail.mjs?v=perf-speed-1';
import {prepareRaceVisual} from './race-rendering.mjs?v=traffic-1';
import {loadCourseRuntime} from './course-runtime.mjs?v=coupes-1';
import {DEFAULT_LEVEL,readDifficulty,rememberDifficulty} from './opponent-difficulty.mjs?v=master-level-1';
import {cupById, nextCupRound, cupGridSize, cupToken, cupRaceOrder} from './race-cups.mjs?v=race-lab-1';
import {MEDAL_LEVELS} from './course-medals.mjs?v=medals-1';
import {createRaceSettlement} from './race-settlement.mjs?v=race-lab-1';
import {createDrivingSound} from './driving-sound.mjs?v=perf-speed-1';
import {createSpeedFeel} from './speed-feel.mjs?v=perf-speed-1';
import {presetLevels} from './speed-feel-effects.mjs?v=perf-speed-1';
import {readSpeedFeel,rememberSpeedFeel,SPEED_FEEL_CHOICES} from './speed-feel-preference.mjs?v=perf-speed-1';
import {createFrameMeasure} from './studies/circuit-elevation/performance.mjs';
import {installRaceTouchGuard} from './race-touch-guard.mjs?v=race-safety-1';
import {recoveryVisual} from './course-recovery.mjs?v=race-safety-1';
import {installDriveConsole} from './drive-console.mjs?v=coastal-motion-1';
import {createCircuitMap,drivingReadout,nearbyCar} from './race-hud.mjs?v=new-garage-default-2';
import {createCityCourse,COURSE_ID,COURSE_NAME,SECTORS,COURSE_META} from './selected-course.mjs?v=speed-feel-1';
import {resetRetiredRecords} from './race-course-ids.mjs?v=circuit-lineup-1';
import {createImpactSound} from './collision-feel.mjs?v=city-tour-1';
import {installCitySteering} from './city-steering.mjs?v=steer-release-1';
import {installSaveTransfer} from './save-transfer-ui.mjs?v=race-lab-1';
import {SAVE_KEY,readSnapshot,writeLiveSave} from './save-transfer.mjs?v=race-lab-1';
import {createMainGarage,newGarageCourseURL,garageStudyPreviewURL} from './new-garage-main-state.mjs?v=race-lab-1';
import {createCameraRig} from './studies/coastal-motion/motion.mjs?v=coupes-1';
import {nextRaceView,normalizeRaceView,viewNames} from './race-views.mjs?v=exterior-views-1';
import {splitWheelVisuals,syncWheelVisuals} from './wheel-visual.mjs?v=wheels-1';
import * as T from './vendor/three.module.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {CAR_NAMES} from './vehicle-presentation.mjs?v=cups-1';
import {clamp,trackFrame,makeRacer,rankOf,finishRacer} from './race-core.mjs?v=race-lab-1';
import {FIXED_DT} from './studies/mixed-city/physics.mjs?v=cup-cabin-1';
import {CARS,itemById,normalizeSave,tuning} from './garage-core.mjs?v=race-lab-1';
import {loadVehicles,dressCar,disposeDress,steerExterior,opponentCars,vehicleAppearance} from './main-vehicles.mjs?v=race-lab-1';
import {installPageActivity} from './studies/mixed-city/activity.mjs?v=mixed-city-3';

import {bindPress, createProgress} from './tap-feedback.mjs?v=tap-1';
import {raceCourse} from './race-courses.mjs';

const $=id=>document.getElementById(id),canvas=$('world');
const params=new URLSearchParams(location.search);
const speedStudy=params.get('study')==='speed-feel';
const coastalCourse=COURSE_META.key==='braking';
let difficulty,save,saveRaw,storageOK=true,saveWriteBlocked=false,saveConflict=false;
let openGarageOnReady=false;
let refreshTransferredSave=()=>{openGarageOnReady=true;};
let renderer;

const progress = createProgress($('tap-progress'), () => fail('불러오지 못했어요. 연결을 확인하고 다시 열어 주세요.'));
bindPress(document, '#welcome button, dialog button, #result button, #pause-menu button, #course-map button, #pause');
const courseLoading = key => '코스 불러오는 중 · ' + raceCourse(key).shortName;
if (document.documentElement.hasAttribute('data-course-entry')) $('tap-progress').querySelector('span').textContent = courseLoading(COURSE_META.key);
function finishEntry() {
 document.documentElement.removeAttribute('data-course-entry');
 progress.clear();
}

function persist(){
 if(speedStudy)return true;
 if(saveWriteBlocked)return false;
 try{saveRaw=writeLiveSave(localStorage,saveRaw,save);return true;}
 catch(error){
  storageOK=false;
  if(error.code==='save_changed'){saveConflict=true;saveWriteBlocked=true;}
  return false;
 }
}
function fail(message){
 finishEntry();
 $('welcome').hidden=true;
 const garage=$('new-garage');if(garage)garage.hidden=true;
 $('fatal-message').textContent=message;$('fatal').hidden=false;
}

function startGame(){
 if(speedStudy){
  difficulty=DEFAULT_LEVEL;
  save=normalizeSave(null);
  document.querySelectorAll('[data-save-transfer-open]').forEach(button=>button.hidden=true);
 }else{
  difficulty=readDifficulty();
  save=normalizeSave(null);
  try{
   const current=readSnapshot(localStorage);
   saveRaw=current.raw;
   if(current.invalid){storageOK=false;saveWriteBlocked=true;}
   else save=resetRetiredRecords(current.save);
  }catch{storageOK=false;saveWriteBlocked=true;}
  persist();
  // Save transfer is available while the 3D assets are loading.
  const transfer = installSaveTransfer({getSave:()=>save,onSaveChanged:next=>{
   saveRaw=localStorage.getItem(SAVE_KEY);
   save=resetRetiredRecords(next);storageOK=true;saveWriteBlocked=false;saveConflict=false;
   persist();refreshTransferredSave();
  }});
  for (const button of document.querySelectorAll('#welcome [data-save-transfer-open], #new-garage-settings [data-save-transfer-open]')) {
   button.addEventListener('click', event => {
    event.stopImmediatePropagation();
    progress.run('기록 불러오는 중', () => transfer.open({currentTarget:button}), {button});
   }, true);
  }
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

const studyPreview=garageStudyPreviewURL(location.href);
if(studyPreview)location.replace(studyPreview);
else startGame();

async function boot(){
 const carSetting=$('lab-cars'), chaseSetting=$('lab-chase'), fleetSetting=$('lab-fleet');
 const chaseDistance=createChaseDistance();
 for(const [name,field] of [['cars',carSetting],['chase',chaseSetting],['fleet',fleetSetting]]){
  if(!field)continue;
  field.value=readRaceSetting(name,params);
  field.onchange=()=>{
   rememberRaceSetting(name,field.value);
   const url=new URL(location.href);
   url.searchParams.delete(name);
   if(url.href!==location.href)history.replaceState(null,'',url);
   if(name==='chase'&&player&&mode!=='menu'){
    if(field.value==='adaptive')chaseDistance.reset(nearbyTraffic(player,racers,length));
    updateCamera(true);
   }
  };
 }
 const trafficOptimized=params.get('traffic')!=='original';
 const opponentLod=trafficOptimized&&!speedStudy;
 const reducedRecoveryMotion=matchMedia('(prefers-reduced-motion: reduce)');
 const coastalScreenRatio=()=>Math.min(devicePixelRatio,2,Math.max(1,2880/Math.max(innerWidth,innerHeight)));
 let coastalRaceLimit=Infinity;
 renderer.setPixelRatio(coastalCourse?coastalScreenRatio():Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.85;
 const scene=new T.Scene();scene.background=new T.Color('#101e34');scene.fog=new T.FogExp2('#1b2e47',.003);
 const camera=new T.PerspectiveCamera(65,innerWidth/innerHeight,.12,700);
 const fleet=await loadVehicles({includeCockpitBonnet:false});scene.environment=fleet.assets.environment;
 scene.environmentIntensity=1;


 const unit=new T.BoxGeometry(1,1,1);
 const track=createCityCourse(),{length}=track;
 const courseRuntime=await loadCourseRuntime(COURSE_META);
 const coast=coastalCourse?await import('./studies/coastal-motion/race.mjs?v=coupes-1'):null;
 const raceCamera=createCameraRig({tunedHood:true});
 const courseScene=coast?await coast.buildCircuit(scene,track,renderer):await courseRuntime.buildScene(scene,track,{renderer,sectors:SECTORS});
 const groundHeight=courseScene.groundHeight;
 const gltf=new GLTFLoader(),models={};
 const items=CARS;
 function normalize(ob,target){ob.updateMatrixWorld(true);let b=new T.Box3().setFromObject(ob);const size=b.getSize(new T.Vector3());if(target){ob.scale.multiplyScalar(target/Math.max(size.x,size.z));ob.updateMatrixWorld(true);b=new T.Box3().setFromObject(ob);}const center=b.getCenter(new T.Vector3());const group=new T.Group();group.add(ob);ob.position.x-=center.x;ob.position.z-=center.z;ob.position.y-=b.min.y;return group;}
 const rigs=await fetch('./assets/vehicle-rigs.json').then(r=>{if(!r.ok)throw Error('Missing wheel rig');return r.json();});
 await Promise.all(items.map(async name=>{
  if(name==='tavaculo'){models[name]=fleet.exterior;rigs[name]=fleet.rig;}
  else if(fleet[name]){models[name]=fleet[name].exterior;rigs[name]=fleet[name].rig;}
  else{const vehicle=name==='f2002';const asset=await gltf.loadAsync('./assets/'+name+(vehicle?'-rigged':'')+'.glb');models[name]=normalize(asset.scene,vehicle?5.2:null);}
 }));
 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=64;const sx=shadowCanvas.getContext('2d'),grad=sx.createRadialGradient(32,32,6,32,32,32);grad.addColorStop(0,'#000b');grad.addColorStop(1,'#0000');sx.fillStyle=grad;sx.fillRect(0,0,64,64);const shadowMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false});
 const shadowGeometry=new T.PlaneGeometry(3.6,6.0);
 let wheelInspection=false;
 let selected=save.car,view=save.view,mode='menu',count=0,elapsed=0,player,racers=[],visuals=[],toastTime=0,pausedFrom='race',physics=null;
 const impactSound=createImpactSound(),drivingSound=createDrivingSound();
 let settlement,lastRace=null,racingCup=null;
 let returnCourse=params.get('cup-return');
 const driveMeasure=createFrameMeasure();
 const unlockAudio = () => { impactSound.unlock();drivingSound.unlock(); };
 // The garage is silent. Unlock race audio on the trusted launch click, after contact feedback.
 addEventListener('pointerdown',()=>{if(mode!=='menu')unlockAudio();},{passive:true});
 addEventListener('click',event=>{
  if(mode==='menu' && event.isTrusted && event.composedPath().some(el=>
   el.dataset?.action==='start' || el.dataset?.action==='launch-cup' || (speedStudy && el.id==='enter-garage')))unlockAudio();
 },{passive:true});
 addEventListener('keydown',unlockAudio,{passive:true});
 for(const id of ['impact-audio','pause-impact-audio'])$(id).onchange=e=>{impactSound.enabled=e.target.checked;drivingSound.enabled=e.target.checked;if(e.target.checked)drivingSound.unlock();for(const name of ['impact-audio','pause-impact-audio'])$(name).checked=e.target.checked;};
 let steeringControl=null,pedalConsole=null,recentImpact=null,raceHud=null;
 const input={left:false,right:false,throttle:false,brake:false,reverse:false,drift:false};const held=new Map(),pointerZones=new Map(),keys=new Set();
 let speedFeelChoice=speedStudy?'off':readSpeedFeel();
 const speedFeelInput=$('speed-feel-select');
 const speedFeelContext={scene,track,groundHeight,reducedMotion:reducedRecoveryMotion};
 let newGarage,speedFeel=speedStudy?null:createSpeedFeel({...speedFeelContext,level:SPEED_FEEL_CHOICES[speedFeelChoice]}),bodyMotion=true;
 speedFeelInput.value=speedFeelChoice;
 if(!speedStudy)speedFeelInput.onchange=()=>{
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
 function renderScene(){
  if(mode==='menu')return;
  if(coast){
   const ratio=Math.min(coastalScreenRatio(),coastalRaceLimit);
   if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
  }
  paintRecovery();
  renderer.render(scene,camera);
  speedFeel?.paint(mode);
 }
 const cameraTarget=new T.Vector3(),lookTarget=new T.Vector3(),desired=new T.Vector3(),baseCameraPosition=camera.position.clone();
 function syncOptions(){
  $('view-select').value=view;$('assist').checked=!!save.assist;$('auto-throttle').checked=!!save.auto;
  const best=save.courseBest?.[COURSE_ID]?.[selected];
  $('best').textContent=Number.isFinite(best)?COURSE_NAME+' 최고 '+formatTime(best):COURSE_NAME+' 첫 기록에 도전해요';
  const t=tuning(save,selected);
  $('tuning-stats').innerHTML=[['엔진 힘',t.force],['최고속도',t.maxSpeed],['접지',t.grip],['제동',t.brake]].map(([name,value])=>'<span>'+name+' '+(value>1?'+'+Math.round((value-1)*100)+'%':'기본')+'</span>').join('');
  $('garage-story').textContent=storageOK?(save.races?'지금까지 '+save.races+'번 완주! 우리 차를 꾸미고 다음 경주에 도전해요.':'첫 번째 완주가 꿈의 시작! 경주에서 상금을 모아 봐요.'):'저장이 제한된 브라우저예요. 이 창을 닫으면 상금과 꾸미기가 사라질 수 있어요.';
 }
 function updateCamera(snap=false){
  if(mode==='menu')return;
  camera.near=.12;
  camera.position.copy(baseCameraPosition);
  const direction=new T.Vector3(Math.sin(player.heading),0,Math.cos(player.heading));
  if(wheelInspection){const right=new T.Vector3(direction.z,0,-direction.x);camera.up.set(0,1,0);camera.position.set(player.x,(player.y||0)+1.55,player.z).addScaledVector(direction,2.4).addScaledVector(right,3.7);const target=new T.Vector3(player.x,(player.y||0)+.48,player.z).addScaledVector(direction,.45);camera.lookAt(target);camera.fov=46;camera.updateProjectionMatrix();baseCameraPosition.copy(camera.position);return;}

  document.body.dataset.view=view;document.body.dataset.car=selected;
  const testing=view==='chase' && ['race','countdown'].includes(mode) && chaseSetting && chaseSetting.value!=='current';
  document.body.toggleAttribute('data-near-chase',Boolean(testing&&!coast));
  if(testing){
   const adaptive=chaseSetting.value==='adaptive';
   const pull=adaptive?chaseDistance.update(nearbyTraffic(player,racers,length),cameraDt,reducedRecoveryMotion.matches):0;
   raceCamera({camera,racer:player,view,dt:snap?1/60:lastDt,snap,reduce:reducedRecoveryMotion.matches||!bodyMotion,near:!coast,pull});
   if(!coast || pull>0){
    // Keep the lens within the road corridor, including when the car points into a wall.
    const frame=trackFrame(track,player.s);
    const back=(camera.position.x-player.x)*frame.tx+(camera.position.z-player.z)*frame.tz;
    const road=trackFrame(track,player.s+back);
    const lateral=(camera.position.x-road.x)*road.rx+(camera.position.z-road.z)*road.rz;
    const correction=clamp(lateral,-6.6,6.6)-lateral;
    camera.position.x+=road.rx*correction;
    camera.position.z+=road.rz*correction;
   }
  }else if(view==='hood'||(coast&&view==='chase')){
   raceCamera({camera,racer:player,view,dt:snap?1/60:lastDt,snap,reduce:reducedRecoveryMotion.matches||!bodyMotion,hoodMount:visuals[0]?.coupe?.hood});
  }else{
   camera.up.set(0,1,0);camera.fov=62+Math.min(player.speed/38*7,7);desired.set(player.x-direction.x*(6.5+player.speed*.018),2.9+(player.y||0),player.z-direction.z*(6.5+player.speed*.018));
   camera.position.lerp(desired,snap?1:1-Math.exp(-lastDt*6));cameraTarget.set(player.x+direction.x*6,(player.y||0)+.85,player.z+direction.z*6);lookTarget.lerp(cameraTarget,snap?1:1-Math.exp(-lastDt*9));camera.lookAt(lookTarget);if(document.body.dataset.controlsDesign==='gt')camera.lookAt(lookTarget.x,lookTarget.y-.9,lookTarget.z);
  }
  // The chase rig interpolates from its previous position. Keep effects out of that state.
  baseCameraPosition.copy(camera.position);
  speedFeel?.applyCamera(camera,player,direction,view);
  camera.updateProjectionMatrix();const label=viewNames[nextRaceView(view)];$('camera').textContent=label;$('camera').setAttribute('aria-label',label+' 시점으로 전환');
 }
 const skidMesh=new T.InstancedMesh(unit,new T.MeshBasicMaterial({color:'#10202b',transparent:true,opacity:.52,depthWrite:false}),180);skidMesh.count=0;skidMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);skidMesh.frustumCulled=false;scene.add(skidMesh);let skidIndex=0,skidTime=0,previousSkids=null;const skidObject=new T.Object3D();
 function resetSkids(){skidMesh.count=0;skidIndex=0;skidTime=0;previousSkids=null;}
 function updateSkids(dt){if(!player?.drifting){previousSkids=null;return;}skidTime+=dt;if(skidTime<.06)return;skidTime=0;const rear=player.wheels.slice(2).map(w=>({x:w.position[0],z:w.position[2]}));if(previousSkids)rear.forEach((p,i)=>{const old=previousSkids[i],dx=p.x-old.x,dz=p.z-old.z,len=Math.hypot(dx,dz);if(len<.02||len>6)return;skidObject.position.set((p.x+old.x)/2,groundHeight((p.x+old.x)/2,(p.z+old.z)/2)+.075,(p.z+old.z)/2);skidObject.rotation.set(0,Math.atan2(dx,dz),0);skidObject.scale.set(.18,.009,len+.03);skidObject.updateMatrix();skidMesh.setMatrixAt(skidIndex,skidObject.matrix);skidIndex=(skidIndex+1)%180;skidMesh.count=Math.min(180,skidMesh.count+1);});previousSkids=rear;skidMesh.instanceMatrix.needsUpdate=true;}
 function clearInput(){steeringControl?.clear();pedalConsole?.clear();held.clear();pointerZones.clear();keys.clear();Object.keys(input).forEach(k=>input[k]=false);document.querySelectorAll('[data-control]').forEach(b=>{b.classList.remove('pressed');b.setAttribute('aria-pressed','false');});pedalConsole?.paint(input);}
 function readInput(){for(const k of Object.keys(input))input[k]=[...held.values()].includes(k);input.left ||= keys.has('ArrowLeft')||keys.has('KeyA');input.right ||=keys.has('ArrowRight')||keys.has('KeyD');input.throttle ||=keys.has('ArrowUp')||keys.has('KeyW');input.brake ||=keys.has('ArrowDown')||keys.has('KeyS')||keys.has('Space');input.reverse ||=keys.has('KeyX');input.drift ||=keys.has('ShiftLeft')||keys.has('ShiftRight');raceHud?.input(input,input.left?1:input.right?-1:(steeringControl?.value||0));pedalConsole?.paint(input);}
 function showToast(message){$('toast').textContent=message;$('toast').classList.add('visible');toastTime=2.5;}
 let mapOpen=false;
 async function resetRace(){
  let buildCoupe;
  const choice=fleetSetting?.value||'current';
  if(choice!=='current'){
   buildCoupe=await loadTrialFleet(async()=>{
    const {loadRaceCoupes}=await import('./race-coupes/fleet.mjs?v=coupes-1');
    return loadRaceCoupes();
   },showToast);
  }
  newGarage?.hide();lastRace=null;
  const cup=racingCup&&cupById(racingCup.id);
  const cars=cup?cupGridSize(racingCup.token):Number(carSetting?.value||4);
  const context=cup?cup.name+' · '+(racingCup.index+1)+'/'+cup.courses.length+'경기':COURSE_NAME+' · 한 바퀴';
  $('pause-course-name').textContent=(cup?context+' · '+COURSE_NAME:context)+(cars>4?' · '+cars+'대':'');
  $('countdown').dataset.grid=cars>4?cars+'대 출발':'';
  mapOpen=false;$('course-map').hidden=true;
  physics?.dispose();resetSkids();
  disposeVisuals();
  const start=speedFeel?.startScene;
  const usedPaints=new Map();
  const paints=['paint-stock','paint-mint','paint-sunset','paint-violet','paint-blue','paint-grand-prix','paint-master-cup'];
  player=makeRacer(track,{car:selected,s:start?.metres??0,lane:start?.lane??-2.3});racers=[player,...opponentCars(selected,cars).map((car,i)=>makeRacer(track,{id:'bot'+i,car,s:7+i*7,lane:i%2?-2.3:2.3}))];
  for(const [index,r] of racers.entries()){
   const rig=rigs[r.car],useSimple=opponentLod&&r!==player;
   const color=r===player?itemById(save.garage[selected].paint)?.color:null;
   const coupe=buildCoupe?.(choice,index,color,rig,useSimple);
   const root=new T.Group(),full=coupe?.full??new T.Group(),body=coupe?.body??models[r.car].clone(true);
   const used=usedPaints.get(r.car)??new Set();
   const paint=cars>4?(paints.find(choice=>!used.has(choice))??'paint-stock'):'paint-stock';
   const loadout=r===player?save.garage[selected]:{paint,wheels:'wheels-stock'};
   used.add(loadout.paint);
   usedPaints.set(r.car,used);
   if(!coupe&&(coast||r===player||r.car==='porsche'||paint!=='paint-stock'))dressCar(body,r.car,loadout,rig);
   const lamps=coupe?.lamps??coast?.prepareCar(body,r.car,{player:r===player,...loadout});
   const {wheels,calipers}=coupe??splitWheelVisuals(body,rig);
   if(!coupe)full.add(body,...wheels,...calipers);
   const shadow=new T.Mesh(shadowGeometry,shadowMat);shadow.rotation.x=-Math.PI/2;shadow.position.y=.06;
   if(coast)coast.attachRoadShade(shadow);
   const rendering=prepareRaceVisual({body,wheels,calipers,opponent:!coupe&&r!==player});rendering.setOptimized(trafficOptimized);
   const simple=coupe?coupe.simple:useSimple?createSimpleOpponent(r.car,rig,vehicleAppearance(body).paint):null;
   root.add(full,shadow);scene.add(root);
   visuals.push({root,full,body,wheels,calipers,shadow,rendering,lamps,simple,coupe,detail:'full'});
  }
  physics=courseRuntime.createPhysics(track,racers,rigs,{autoRecovery:true,playerTuning:tuning(save,selected),difficulty:cup?.difficulty??difficulty});physics.presentationEnabled=bodyMotion;
  if(start){
   const entry=physics.entries[0];entry.s.u=start.speed;physics.placeBody(entry);physics.sync(entry,false);
  }
  chaseDistance.reset(nearbyTraffic(player,racers,length));
  speedFeel?.reset(player);
  elapsed=0;settlement=createRaceSettlement(COURSE_ID,{medals:!speedStudy,cupRound:racingCup,courseKey:COURSE_META.key});drivingSound.stop();if(COURSE_META.key==='circuit')renderer.shadowMap.needsUpdate=true;count=3.3;clearInput();mode='countdown';$('welcome').hidden=true;$('pause-menu').hidden=$('result').hidden=true;$('hud').hidden=false;$('countdown').hidden=false;syncVisuals();updateCamera(true);persist();
 }
 function disposeVisuals(){
  for(const v of visuals){scene.remove(v.root);v.simple?.dispose?.();v.coupe?.dispose();v.rendering.dispose();disposeDress(v.body);}
  visuals=[];
 }
 function syncVisuals(){
  racers.forEach((r,i)=>{
   const v=visuals[i],detail=v.simple?opponentDetail(v.detail,player,r):'full';
   if(detail!==v.detail){
    v.root.remove(v.detail==='simple'?v.simple.root:v.full);
    v.root.add(detail==='simple'?v.simple.root:v.full);
    v.detail=detail;
   }
   if(detail==='simple')v.simple.sync(r);
   else{
    v.body.position.set(r.x,r.y??.045,r.z);
    v.body.quaternion.fromArray(r.quaternion||[0,0,0,1]);
    if(coast)coast.moveShell(v.body,v.lamps,r,reducedRecoveryMotion.matches);
    if(v.coupe)v.coupe.syncWheels(r);
    else{
     steerExterior(v.body,r.car,clamp(-(r.steeringAngle||0)/.46,-1,1),fleet.porsche.template.axis);
     syncWheelVisuals(v.wheels,v.calipers,r.wheels);
    }
   }
   v.shadow.position.set(r.x,groundHeight(r.x,r.z)+.062,r.z);v.shadow.rotation.z=-r.heading;
   if(coast)coast.lightOnGround(v.shadow,r.heading);
  });
 }
 function toMenu(screen='home'){
  if(speedStudy){resetRace();return;}
  if(returnCourse){
   const url=new URL(newGarageCourseURL(location.href,returnCourse));
   url.searchParams.delete('cup-return');
   url.searchParams.delete('launch-cup');
   if(screen==='cups')url.searchParams.set('screen','cups');
   returnCourse=null;
   if(url.searchParams.get('course')!==COURSE_META.key){progress.navigate(url,courseLoading(url.searchParams.get('course')));return true;}
   url.searchParams.delete('screen');url.searchParams.delete('launch-cup');history.replaceState(null,'',url);
  }
  racingCup=null;
  mapOpen=false;$('course-map').hidden=true;clearInput();mode='menu';drivingSound.stop();
  physics?.dispose();physics=null;
  $('hud').hidden=$('result').hidden=$('pause-menu').hidden=$('countdown').hidden=$('welcome').hidden=true;
  disposeVisuals();
  syncOptions();newGarage.open(screen);
 }
 function setPause(feedback = false){
  if(!['race','countdown'].includes(mode))return;
  pausedFrom=mode;mode='paused';drivingSound.stop();clearInput();
  function showPause(){
   updateCamera(true);speedFeel?.interrupt?.();speedFeel?.updateBoard?.();
   $('pause-menu').hidden=false;$('pause-menu').querySelector('.compact').scrollTop=0;$('countdown').hidden=true;
  }
  if(feedback === true) progress.run('일시정지 중',showPause,{button:$('pause')});
  else showPause();
 }
 function resume(){mapOpen=false;$('course-map').hidden=true;mode=pausedFrom;$('pause-menu').hidden=true;$('countdown').hidden=mode!=='countdown';last=performance.now();}
 function switchView(){save.view=view=nextRaceView(view);persist();updateCamera(true);speedFeel?.interrupt?.();speedFeel?.updateBoard?.();}
 function finish(){
  const draft=racingCup?normalizeSave(save):save;
  const result=settlement.finish(draft,player,racers,elapsed);
  if(!result){if(racingCup)toMenu('cups');return;}
  mode='result';drivingSound.stop();clearInput();
  const previousSave=save;save=draft;
  if(!persist()&&racingCup)save=previousSave;
  lastRace={...result,car:selected};
  const {rank,prize,medal,cup,record,previousBest}=result;
  $('medal-note').hidden=!medal;
  if(medal){
   const earned=MEDAL_LEVELS[medal.level-1],next=MEDAL_LEVELS[medal.level];
   const target=next?next.name+'까지 '+(Math.ceil(medal.next*10)/10).toFixed(1)+'초':'';
   $('medal-note').textContent=[earned&&earned.mark+' '+earned.name+'메달'+(medal.bonus?' 획득!':' 보유'),target,medal.bonus?'메달 상금 +'+medal.bonus.toLocaleString()+' C':''].filter(Boolean).join(' · ');
  }
  $('result-title').textContent=rank===1?'우승했어요!':'멋지게 완주했어요!';$('result-rank').textContent=rank+'위';$('result-course-name').textContent=COURSE_NAME+' · 한 바퀴';$('result-time').textContent='완주 기록 '+formatTime(elapsed);
  $('prize').textContent='+'+prize.toLocaleString()+' C';$('total-prize').textContent='모은 상금 '+save.coins.toLocaleString()+' C';
  $('record-note').textContent=storageOK?(Number.isFinite(previousBest)?record?'이 차의 최고 기록보다 '+(previousBest-elapsed).toFixed(2)+'초 빨랐어요.':'이 차의 최고 기록까지 '+Math.max(0,elapsed-previousBest).toFixed(2)+'초 남았어요.':'이 코스에서 이 차의 첫 기록을 남겼어요.'):(saveConflict?'다른 탭에서 기록이 바뀌었어요. 이 탭을 다시 열어 주세요.':'이 브라우저에서는 기록을 저장할 수 없어요.');
  const orderList=$('race-order');
  orderList.hidden=Boolean(cup)||racers.length===4;
  orderList.replaceChildren();
  if(!orderList.hidden){
   for(const [index,id] of cupRaceOrder(player,racers,rank).entries()){
    const row=document.createElement('li');
    row.dataset.player=String(id==='player');
    row.textContent=(index+1)+'위  '+resultName(id);
    orderList.append(row);
   }
  }
  $('result').classList.toggle('large-grid',racers.length>4);
  showCupResult(cup);
  $('result').hidden=false;$('result').querySelector('.compact').scrollTop=0;$('again').focus({preventScroll:true});
 }
 function resultName(id){
  const index=id==='player'?0:Number(id.slice(-1))+1;
  const team=visuals[index]?.coupe;
  return team?(id==='player'?'내 차 · ':'')+team.number+'번 · '+team.name:(id==='player'?'내 차':'상대 '+index);
 }
 function showCupResult(result){
  $('cup-result').hidden=!result;
  $('result').classList.toggle('cup-race-result',Boolean(result));
  $('again').disabled=Boolean(result&&!storageOK);
  $('again').textContent=result?(result.complete?'컵 다시 달리기':'다음 경기'):'한 번 더 달리기';
  $('result-course').textContent=result?'컵 대회 보기':'다른 코스 고르기';
  if(!result)return;
  const {cup,standings,place,complete,firstWin,unlocked,bonus}=result;
  if(complete)$('result-title').textContent=place===1?'컵 우승했어요!':place<=3?'시상대에 올랐어요!':'컵을 완주했어요!';
  $('cup-result-title').textContent=cup.name+' · '+(complete?'최종 '+place+'위':(racingCup.index+1)+'/'+cup.courses.length+'경기 종합 순위');
  const marks=complete?['★','◆','▲']:[];
  $('cup-standings').replaceChildren(...standings.map(({id,points},index)=>{
   const row=document.createElement('li');
   row.dataset.player=String(id==='player');
   const name=resultName(id);
   for(const text of [(marks[index]?marks[index]+' ':'')+(index+1)+'위',name,points+'점']){
    const cell=document.createElement('span');cell.textContent=text;row.append(cell);
   }
   return row;
  }));
  $('cup-reward').hidden=!(firstWin&&storageOK);
  if(firstWin)$('cup-reward').textContent=[itemById(cup.reward).name+' 획득',bonus&&'우승 상금 +'+bonus.toLocaleString()+' C',unlocked?.name&&unlocked.name+' 열림'].filter(Boolean).join(' · ');
 }
 function step(dt,forcedInput=null){
  if(mode==='countdown'){count-=dt;$('countdown').textContent=count>.3?Math.ceil(count-.3):'GO!';if(count<=0){mode='race';$('countdown').hidden=true;}return;}
  if(mode!=='race')return;
  readInput();const drive=forcedInput||{...input,...(steeringControl?.mode==='slide'&&!input.left&&!input.right?{steer:steeringControl.value}:{}),throttle:input.throttle||(save.auto&&!input.reverse&&!input.brake&&(player.forwardSpeed||0)>-.2)};const wasBlocked=player.reverseBlocked;const result=physics.step(dt,drive,save.assist);if(result.recoveries.length){clearInput();resetSkids();toastTime=0;$('toast').classList.remove('visible');speedFeel?.reset(player);syncVisuals();updateCamera(true);}if(player.reverseBlocked&&!wasBlocked)showToast('멈춘 뒤 후진을 떼었다 다시 눌러요');updateSkids(result.steps*FIXED_DT);elapsed+=result.steps*FIXED_DT;
  if(result.steps>0)speedFeel?.step(player,racers,result.steps*FIXED_DT);
  for(const hit of result.hits)if(hit.id===player.id){recentImpact={...hit};impactSound.play(hit);if(hit.level!=='light')showToast(hit.level==='heavy'?'큰 충돌 · 속도를 줄이고 자세를 잡아요':hit.kind==='car'?'접촉 · 방향을 다시 맞춰요':'벽에 닿았어요 · 속도를 줄여요');}
  racers.slice(1).forEach(r=>finishRacer(r,track,elapsed));
  if(finishRacer(player,track,elapsed))finish();
 }
 const compactMap=createCircuitMap($('map'),track),fullMap=createCircuitMap($('full-map'),track);
 function openMap(){
  if(!['race','countdown'].includes(mode))return;
  setPause();mapOpen=true;$('pause-menu').hidden=true;$('course-map').hidden=false;
  $('course-map').querySelector('.course-panel').scrollTop=0;fullMap.draw(player,racers);$('map-resume').focus({preventScroll:true});
 }
 function updateHUD(){
  if(!player)return;
  const readout=drivingReadout(player);$('speed').textContent=readout.kmh;$('gear').textContent=readout.gear;
  $('gear-mode').textContent=readout.mode;$('rpm-fill').style.width=readout.ratio*100+'%';
  const cornerCue=coast && mode==='race' ? coast.firstTurnCue(track,player) : '';
  const brakeCue=cornerCue==='brake' && !player.missedRoute && !player.reverseBlocked;
  const state=player.missedRoute?'지나친 구간이 있어요 · 도로로 복귀를 눌러 이어가세요':player.reverseBlocked?'멈춘 뒤 후진을 다시 눌러요':brakeCue?'▼ 제동':player.drifting?'드리프트 · 가속 유지':readout.gear==='R'?'후진 · R':player.braking?'브레이크':cornerCue==='kerb'?'':physics?.advice(player)||'';
  const driveState=$('drive-state');
  if(brakeCue)driveState.dataset.cue='brake';else if(driveState.hasAttribute('data-cue'))delete driveState.dataset.cue;
  driveState.textContent=state;$('drive-state').classList.toggle('drifting',!!player.drifting);
  $('rank').innerHTML=rankOf(player,racers)+'<span>/ '+racers.length+'</span>';
  $('progress').innerHTML=Math.floor(clamp(player.distance/length*100,0,100))+'<span>%</span>';
  $('time').textContent=formatTime(elapsed);compactMap.draw(player,racers);if(mapOpen)fullMap.draw(player,racers);
  const telemetry={readout,elapsed,rank:rankOf(player,racers),player,racers,track,course:COURSE_NAME};
  raceHud?.update(telemetry);
  $('race-progress').style.width=clamp(player.distance/length*100,0,100)+'%';
  const near=nearbyCar(player,racers),indicator=$('near-car');indicator.hidden=!near;
  if(near){indicator.dataset.side=near.side;indicator.textContent=near.side==='left'?'◀ 옆 차':'옆 차 ▶';}
 }
 $('map-open').onclick=openMap;$('map-resume').onclick=()=>{resume();$('map-open').focus({preventScroll:true});};
 function syncBodyOptions(){for(const id of ['body-motion','pause-body-motion'])$(id).checked=bodyMotion;}
 for(const id of ['body-motion','pause-body-motion'])$(id).onchange=e=>{bodyMotion=e.target.checked;syncBodyOptions();if(physics){physics.presentationEnabled=bodyMotion;physics.entries.forEach(entry=>physics.sync(entry,false));syncVisuals();}updateCamera(true);};
 syncBodyOptions();
 function startRace(){
  racingCup=null;
  save.assist=$('assist').checked;save.auto=$('auto-throttle').checked;
  save.car=selected;save.view=view;return resetRace();
 }
 function launchCup(id){
  const round=nextCupRound(save.cups,id);
  if(!round||!storageOK)return;
  if(!round.token){
   const random=Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('');
   round.token=cupToken(random, Number(carSetting.value));
   save.cups.runs[id]={token:round.token,rounds:[]};
   if(!persist()){delete save.cups.runs[id];toMenu('cups');return;}
  }
  if(round.course!==COURSE_META.key){
   const url=new URL(newGarageCourseURL(location.href,round.course));
   url.searchParams.set('cup-return',returnCourse??COURSE_META.key);
   url.searchParams.set('launch-cup',id);
   progress.navigate(url,courseLoading(round.course));
   return;
  }
  racingCup={id,index:round.index,token:round.token};
  return resetRace();
 }
 const menuLabel = () => returnCourse && returnCourse!==COURSE_META.key ? courseLoading(returnCourse) : '차고 불러오는 중';
 const cupLabel = id => {
  const round = nextCupRound(save.cups,id);
  return round && round.course!==COURSE_META.key ? courseLoading(round.course) : '출발 준비 중';
 };
 const onPress = (id, label, work) => { $(id).onclick = () => progress.run(label(), work, {button:$(id)}); };
 onPress('enter-garage',menuLabel,()=>toMenu());
 function showTitle(){newGarage.hide();$('welcome').hidden=false;}
 $('assist').onchange=e=>{save.assist=e.target.checked;persist();};$('auto-throttle').onchange=e=>{save.auto=e.target.checked;persist();};$('view-select').onchange=e=>{save.view=view=normalizeRaceView(e.target.value);persist();};$('camera').onclick=switchView;$('pause').onclick=()=>setPause(true);$('resume').onclick=resume;
 onPress('restart',()=>'출발 준비 중',resetRace);
 onPress('again',()=>racingCup?cupLabel(racingCup.id):'출발 준비 중',()=>racingCup?launchCup(racingCup.id):resetRace());
 for(const id of ['back-menu','result-menu'])onPress(id,menuLabel,()=>toMenu());
 $('rescue').onclick=()=>{if(mode==='race'){const recovered=physics.recover(player);clearInput();speedFeel?.reset(player);syncVisuals();updateCamera(true);showToast(recovered?'도로에서 다시 출발해요':'다른 차가 지나가면 다시 눌러요');}};
 installRaceTouchGuard({isPlaying:()=>['race','countdown'].includes(mode)});
 document.body.classList.add('rail-controls');
 steeringControl=installCitySteering({canDrive:()=>['race','countdown'].includes(mode),onChange:clearInput,followRail:true});
 const controlButtons=[...document.querySelectorAll('[data-control]')];
 function paintControls(){for(const b of controlButtons){const on=[...held.values()].includes(b.dataset.control);b.classList.toggle('pressed',on);b.setAttribute('aria-pressed',String(on));}}
 for(const b of controlButtons.filter(b=>!b.dataset.driveTarget)){
  b.onpointerdown=e=>{if(!['race','countdown'].includes(mode)||(e.pointerType==='mouse'&&e.button!==0))return;e.preventDefault();held.set(e.pointerId,b.dataset.control);pointerZones.set(e.pointerId,b.closest('.steering')?'steering':'pedals');b.setPointerCapture(e.pointerId);paintControls();};
  b.onpointermove=e=>{if(!pointerZones.has(e.pointerId))return;e.preventDefault();const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-control]');const zone=hit?(hit.closest('.steering')?'steering':'pedals'):null;held.set(e.pointerId,zone===pointerZones.get(e.pointerId)?hit.dataset.control:null);paintControls();};
  const release=e=>{held.delete(e.pointerId);pointerZones.delete(e.pointerId);paintControls();};b.onpointerup=release;b.onpointercancel=release;b.onlostpointercapture=release;b.oncontextmenu=e=>e.preventDefault();
 }
 pedalConsole=installDriveConsole({canDrive:()=>['race','countdown'].includes(mode),followRail:true,onPointer:(id,key,active)=>{if(active)held.set(id,key);else held.delete(id);paintControls();}});
 addEventListener('keydown',e=>{if(e.target.matches('input,select,textarea')||document.querySelector('dialog[open]'))return;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','KeyW','KeyA','KeyS','KeyD','KeyX','ShiftLeft','ShiftRight'].includes(e.code)){if(['race','countdown'].includes(mode)){e.preventDefault();keys.add(e.code);}}if(e.repeat)return;if(e.code==='KeyC' && ['race','countdown','paused'].includes(mode))switchView();if(['KeyP','Escape'].includes(e.code)){if(mode==='paused')resume();else setPause();}if(e.code==='KeyR' && mode==='race')$('rescue').click();});
 addEventListener('pagehide',()=>drivingSound.stop());addEventListener('visibilitychange',()=>{if(document.hidden)drivingSound.stop();});
 addEventListener('keyup',e=>keys.delete(e.code));
 // With every finger off the glass no touch control can still be held, whatever events were lost.
 for(const type of ['touchend','touchcancel'])addEventListener(type,e=>{if(e.touches.length)return;const stuck=held.size||pedalConsole?.activeCount||(steeringControl?.active&&steeringControl.touch);if(!stuck)return;steeringControl?.clear();pedalConsole?.clear();held.clear();pointerZones.clear();paintControls();},{capture:true,passive:true});installPageActivity({onRelease:clearInput,onSuspend:setPause});
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();setPause();fail('화면 연결이 잠시 끊겼어요. 다시 열면 저장한 상금은 유지돼요.');});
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
 $('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{$('fullscreen-status').hidden=false;}};
 addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;clearInput();updateCamera(true);camera.updateProjectionMatrix();speedFeel?.interrupt?.();speedFeel?.updateBoard?.();});
 syncOptions();
 if(coast)coast.installCoastalRaceUI();
 if(!speedStudy){
  const {installNewGarage}=await import('./new-garage-main.mjs?v=coupes-1');
  const state=createMainGarage({
  getSave:()=>save,
  commit:next=>{save=next;selected=save.car;persist();syncOptions();},
  getCourse:()=>COURSE_META.key,getDifficulty:()=>difficulty,getStorageOK:()=>storageOK,
  getNotice:()=>lastRace?COURSE_NAME+'에서 '+lastRace.prize.toLocaleString()+' C를 받았어요.':'',
  applySetup:(course,level)=>{
   difficulty=level;
   rememberDifficulty(level);
   if(course!==COURSE_META.key){persist();progress.navigate(newGarageCourseURL(location.href,course,'setup'),courseLoading(course));}
  },
  });
  const stageFleet=Object.fromEntries(CARS.map(car=>[car,{exterior:models[car],rig:rigs[car]}]));
  newGarage=await installNewGarage({renderer,fleet:{...stageFleet,assets:fleet.assets},state,start:startRace,launchCup,cupLabel,progress,onTitle:showTitle});
 }
 refreshTransferredSave=()=>{
  selected=save.car;view=save.view;lastRace=null;
  $('new-garage-settings').close();toMenu();
 };
 let last=performance.now(),lastDt=1/60,cameraDt=1/60,frameCount=0,avgFrame=16,poorFrames=0,clearFrames=0;
 function frame(now){cameraDt=clamp((now-last)/1000,0,.25);lastDt=clamp(cameraDt,0,.05);last=now;
  if(mode==='menu'){requestAnimationFrame(frame);return;}
  step(lastDt);syncVisuals();if(frameCount%3===0)updateHUD();updateCamera();courseScene.tick(lastDt);courseScene.update(physics?.merge,player);if(toastTime>0){toastTime-=lastDt;if(toastTime<=0)$('toast').classList.remove('visible');}renderScene();frameCount++;drivingSound.update({player,active:(mode==='race'||mode==='countdown')&&!document.hidden,throttle:mode==='race'&&(input.throttle||(save.auto&&!input.brake&&!input.reverse)),view,...speedFeel?.sound(player)});driveMeasure.tick(now,{active:mode==='race',visible:!document.hidden,focused:document.hasFocus(),car:selected,view,width:innerWidth,height:innerHeight,ratio:renderer.getPixelRatio(),speed:player?.speed||0});
  speedFeel?.measure?.(now,mode,player,renderer.getPixelRatio());
  avgFrame=avgFrame*.98+lastDt*1000*.02;
  if(mode==='race' && avgFrame>34)poorFrames++;else poorFrames=Math.max(0,poorFrames-1);
  if(poorFrames>(coast?90:200) && renderer.getPixelRatio()>1){
   if(coast)coastalRaceLimit=Math.max(1,renderer.getPixelRatio()-.5);
   else {renderer.setPixelRatio(1);renderer.setSize(innerWidth,innerHeight);}
   poorFrames=0;
  }
  if(coast){
   clearFrames=mode==='race' && avgFrame<19 && coastalRaceLimit<coastalScreenRatio()?clearFrames+1:0;
   if(clearFrames>=300){
    coastalRaceLimit+=.25;
    if(coastalRaceLimit>=coastalScreenRatio())coastalRaceLimit=Infinity;
    clearFrames=0;
   }
  }
  requestAnimationFrame(frame);
 }
 if(params.get('qa')==='1')window.__raceQA={snapshot:()=>({difficulty:racingCup?cupById(racingCup.id).difficulty:difficulty,cupRound:racingCup,gridPace:physics?.opponentLevel?.gridPace,cups:structuredClone(save.cups),courseScene:courseScene.stats(),...(coast&&visuals[0]?{coastalPose:{quaternion:visuals[0].body.quaternion.toArray(),position:visuals[0].body.position.toArray(),lamp:visuals[0].lamps[0]?.emissiveIntensity}}:{}),trafficRendering:{optimized:trafficOptimized,vehicles:visuals.map(v=>({...v.rendering.stats(),detail:v.detail,...(v.coupe?{family:v.coupe.family,number:v.coupe.number}:{} )}))},audio:drivingSound.stats(),performance:driveMeasure.report(),vehicleName:CAR_NAMES[selected],recentImpact,mode,input:{...input},touches:held.size+(steeringControl?.active?1:0),steeringControl:steeringControl?.snapshot(),driveConsole:pedalConsole?.snapshot(),recovery:physics?.recoveryStats(),recoveryCarVisible:visuals[0]?.root.visible,skidCount:skidMesh.count,screen:mode==='menu'?($('welcome').hidden?'garage':'welcome'):mode,loadout:{...save.garage[selected]},owned:[...save.owned],tuning:tuning(save,selected),physicalTuning:physics?.entries[0]?.config,car:selected,view,engine:courseRuntime.description,elapsed,coins:save.coins,races:save.races,best:{...save.best},courseBest:structuredClone(save.courseBest||{}),medals:{...save.medals},medalBonus:lastRace?.medal?.bonus??0,courseId:COURSE_ID,length,player:player?{...player}:null,racers:racers.map(r=>({...r})),camera:camera.position.toArray(),cameraDirection:camera.getWorldDirection(new T.Vector3()).toArray(),cameraFov:camera.fov,cameraAspect:camera.aspect,cameraNear:camera.near,cameraFar:camera.far,frameMs:avgFrame,pixelRatio:renderer.getPixelRatio(),carVisible:visuals[0]?.body.visible,wheelCount:visuals[0]?.wheels.length,caliperCounts:visuals[0]?.calipers.map(c=>c.children.length),wheelVisuals:visuals[0]?.wheels.map(w=>({position:w.position.toArray(),quaternion:w.quaternion.toArray()})),caliperVisuals:visuals[0]?.calipers.map(w=>({position:w.position.toArray(),quaternion:w.quaternion.toArray(),visible:w.visible})),drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,storageOK}),advance:(seconds,drive={throttle:true})=>{for(let t=0;t<seconds;t+=1/60)step(1/60,drive);syncVisuals();updateCamera(true);updateHUD();renderScene();},advanceDriver:seconds=>{for(let t=0;t<seconds;t+=1/60){const guide=physics?.route(physics.entries[0]);step(1/60,guide?{...guide,wheelCommand:true}:{brake:1});}syncVisuals();updateCamera(true);updateHUD();renderScene();},placeOffCourse:({s=length*.04,lateral=20}={})=>{if(!window.__cockpitReviewStorageIsolated)throw Error('Local isolated review only');clearInput();const e=physics.entries[0],f=trackFrame(track,s);e.recovery.anchorS=f.s;Object.assign(e.s,{x:f.x+f.rx*lateral,z:f.z+f.rz*lateral,heading:Math.atan2(f.tx,f.tz),u:0,v:0,yawRate:0});physics.placeBody(e);physics.sync(e,false);syncVisuals();updateCamera(true);renderScene();},setWheelInspection:value=>{wheelInspection=!!value;updateCamera(true);},setAssist:value=>{save.assist=value;},track:()=>track,reviewScene:({progress=.34,closing=null,side=false,traffic=null,lateral=0,firstGap=5}={})=>{
   if(!window.__cockpitReviewStorageIsolated)throw Error('Local isolated review only');
   recentImpact=null;clearInput();
   const base=trackFrame(track,progress*length),heading=Math.atan2(base.tx,base.tz);
   physics.entries.forEach((e,i)=>{const impact=closing!==null&&i<2,offset=i===0?0:traffic==='clear'?60+i*12:traffic==='grid'?i*7:i===1?(side?1:firstGap):60+i*12;
    const f=impact?base:trackFrame(track,progress*length+offset),lane=i===0&&traffic?lateral:traffic==='grid'?(i%2?2.3:-2.3):impact&&i===0&&side?-2.3:0;
    Object.assign(e.s,{x:f.x+f.rx*lane+(impact?base.tx*offset:0),z:f.z+f.rz*lane+(impact?base.tz*offset:0),heading:impact?heading:Math.atan2(f.tx,f.tz),u:closing===null?0:side?15:i===0?20:20-closing,v:side&&i===0?closing:0,yawRate:0,steer:0,powerSlip:0,ax:0,ay:0});
    Object.assign(e.r,{distance:progress*length+offset,s:progress*length+offset,finished:false,gate:Math.floor(progress*4)});e.motion.roll=e.motion.pitch=e.motion.rollVelocity=e.motion.pitchVelocity=0;e.impactRecovery=0;e.collisionAt=-10;physics.sync(e,false);
   });
   if(traffic)chaseDistance.reset(nearbyTraffic(player,racers,length));
   if(closing!==null){physics.route=()=>({steer:0});for(let i=0;i<100&&!recentImpact;i++)step(1/120,{steer:0});for(let i=0;i<7;i++)step(1/120,{steer:0});}
   syncVisuals();updateCamera(true);updateHUD();renderScene();return recentImpact;
  }};
 const {installRaceHud}=await import('./race-interface.mjs?v=exterior-views-1');
 raceHud=installRaceHud({exteriorOnly:true});
 if(speedStudy){
  const {installSpeedFeel}=await import('./studies/speed-feel/drive.mjs?v=perf-speed-1');
  speedFeel=installSpeedFeel({...speedFeelContext,
   getView:()=>view,getCar:()=>selected,restart:resetRace,
   start:car=>{if(car)save.car=selected=car;resetRace();},
  });
  $('enter-garage').textContent='속도감 비교 시작';
  $('enter-garage').onclick=resetRace;
 }
 if(window.__raceQA)window.__speedFeelQA=()=>({...speedFeel.snapshot(),choice:speedStudy?null:speedFeelChoice,collisionBodies:physics?.world.bodies.length});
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
 $('race-course-info').textContent=COURSE_NAME+' · '+COURSE_META.focus;
 onPress('result-course',menuLabel,()=>toMenu(racingCup?'cups':'setup'));
 if(speedStudy){
  $('result-menu').hidden=$('result-course').hidden=true;
  return;
 }
 const linkedGarage=params.get('garage')==='1';
 const screen=params.get('screen');
 const linkedScreen=screen==='garage'||screen==='cups'||screen==='setup';
 const linkedCup=params.get('launch-cup');
 if(linkedGarage||linkedScreen||linkedCup){
  const url=new URL(location.href);
  if(linkedGarage)url.searchParams.delete('garage');
  url.searchParams.delete('screen');url.searchParams.delete('launch-cup');history.replaceState(null,'',url);
 }
 if(openGarageOnReady)refreshTransferredSave();
 else if(linkedCup&&nextCupRound(save.cups,linkedCup)?.course===COURSE_META.key&&storageOK)await launchCup(linkedCup);
 else if(returnCourse||linkedGarage||linkedScreen||params.get('launch')==='garage'){
  if(toMenu(returnCourse||screen==='cups'?'cups':screen==='setup'?'setup':'home'))return;
 }
 finishEntry();
}
function formatTime(seconds){const minutes=Math.floor(seconds/60);return minutes+':'+(seconds%60).toFixed(2).padStart(5,'0');}
