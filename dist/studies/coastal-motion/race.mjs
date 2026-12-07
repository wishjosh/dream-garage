export {buildCircuit,firstTurnCue} from './circuit.mjs?v=brake-kerb-b1';
export {attachRoadShade,lightOnGround,createCameraRig,moveShell,nextView,prepareCar,viewNames} from './motion.mjs?v=cup-cabin-1';

const newAsset=file=>new URL(file,import.meta.url).href;
export function installCoastalRaceUI(){
  document.body.classList.add('coastal-review');
  const css=document.createElement('link');css.rel='stylesheet';css.href=newAsset('pit.css?v=brake-loop-portrait-1');document.head.append(css);
  const byId=id=>document.getElementById(id);
  byId('pause-course-name').after(byId('resume'),byId('back-menu'));
}
