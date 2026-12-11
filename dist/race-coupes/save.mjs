import {CARS, CATEGORIES, DEFAULT_LOADOUT, normalizeSave, itemById} from '../garage-core.mjs?v=garage-coupes-1';
import {COUPES, normalizeLivery} from './customization.mjs?v=garage-coupes-1';

const compatible = CARS.filter(car=>car!=='f2002');
function loadout(raw, fallback, owned) {
  const parts = {...fallback};
  for (const category of Object.keys(CATEGORIES)) {
    const id=raw?.[category];
    if (owned.includes(id) && itemById(id)?.category===category) parts[category]=id;
  }
  return parts;
}
export function readCoupeGarage(save) {
  const ext=save.cups?.garageCoupes;
  const garage={}, livery={}, courseBest={};
  for(const car of COUPES){
    garage[car]=loadout(ext?.garage?.[car],save.garage[save.car]??DEFAULT_LOADOUT,save.owned);
    livery[car]=normalizeLivery(ext?.livery?.[car],car);
  }
  for(const [course,times] of Object.entries(save.courseBest??{})){
    const previous=compatible.map(id=>times[id]).filter(Number.isFinite);
    const best={};
    for(const car of COUPES){
      const t=ext?.courseBest?.[course]?.[car];
      if(Number.isFinite(t)&&t>=0) best[car]=t;
      else if(previous.length) best[car]=Math.min(...previous);
    }
    courseBest[course]=best;
  }
  // b46703a rejects unknown top-level fields, but accepts and skips optional fields in cups.
  const {garageCoupes,...cups}=save.cups;
  return {...save,legacy:{car:save.car,garage:save.garage,best:save.best,courseBest:save.courseBest??{}},
    car:COUPES.includes(ext?.car)?ext.car:COUPES[0],garage,livery,courseBest,best:{},cups};
}
export function packCoupeGarage(save) {
  const {legacy,livery,...current}=save;
  if(!legacy) return save;
  const courseBest={...legacy.courseBest};
  for(const course of Object.keys(current.courseBest)) courseBest[course]??={};
  return {...current,...legacy,courseBest,cups:{...current.cups,garageCoupes:{
    car:current.car,garage:current.garage,livery,courseBest:current.courseBest,
  }}};
}
export function normalizedExtension(save, raw) {
  if(!raw?.cups?.garageCoupes) return save;
  save.cups.garageCoupes=raw.cups.garageCoupes;
  return packCoupeGarage(readCoupeGarage(save));
}
