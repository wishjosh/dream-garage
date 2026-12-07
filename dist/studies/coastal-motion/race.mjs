export {buildCircuit,firstTurnCue} from './circuit.mjs?v=brake-kerb-b1';
export {attachRoadShade,lightOnGround,createCameraRig,moveShell,prepareCar} from './motion.mjs?v=exterior-views-1';

const newAsset=file=>new URL(file,import.meta.url).href;
export function installCoastalRaceUI(){
  document.body.classList.add('coastal-review');
  const css=document.createElement('link');css.rel='stylesheet';css.href=newAsset('pit.css?v=exterior-views-1');document.head.append(css);
  const byId=id=>document.getElementById(id);
  byId('pause-course-name').after(byId('resume'),byId('back-menu'));
}
