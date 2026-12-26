export {buildCircuit,firstTurnCue} from './circuit.mjs?v=garage-closeup-1';
export {attachRoadShade,lightOnGround,createCameraRig,moveShell,prepareCar} from './motion.mjs?v=garage-closeup-1';

const newAsset=file=>new URL(file,import.meta.url).href;
export function installCoastalRaceUI(){
  document.body.classList.add('coastal-review');
  const css=document.createElement('link');css.rel='stylesheet';css.href=newAsset('pit.css?v=race-hud-1');document.head.append(css);
}
