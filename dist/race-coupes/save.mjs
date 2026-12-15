import {ACTIVE_COURSE_IDS, BOOST_RECORD_IDS} from '../race-course-ids.mjs?v=boost-circuits-1';
import {CARS, CATEGORIES, DEFAULT_LOADOUT, itemById} from '../garage-core.mjs?v=boost-circuits-1';
import {COUPES, hasCar, normalizeLivery, normalizeUnlocked} from './customization.mjs?v=economy-2';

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
  const garage={}, livery={}, courseBest={}, unlocked=normalizeUnlocked(ext?.unlocked);
  for(const car of COUPES){
    garage[car]=loadout(ext?.garage?.[car],save.garage[save.car]??DEFAULT_LOADOUT,save.owned);
    livery[car]=normalizeLivery(ext?.livery?.[car],car,unlocked);
  }
  const courses=new Set(Object.keys(save.courseBest??{}));
  for(const course of [...ACTIVE_COURSE_IDS,...BOOST_RECORD_IDS])if(ext?.courseBest?.[course])courses.add(course);
  for(const course of courses){
    const times=save.courseBest?.[course]??{};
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
    car:COUPES.includes(ext?.car)&&hasCar({unlocked},ext.car)?ext.car:COUPES[0],garage,livery,unlocked,courseBest,best:{},cups};
}
export function packCoupeGarage(save) {
  const {legacy,livery,unlocked,...current}=save;
  if(!legacy) return save;
  return {...current,...legacy,cups:{...current.cups,garageCoupes:{
    car:current.car,garage:current.garage,livery,unlocked,courseBest:current.courseBest,
  }}};
}
export function normalizedExtension(save, raw) {
  if(!raw?.cups?.garageCoupes) return save;
  save.cups.garageCoupes=raw.cups.garageCoupes;
  return packCoupeGarage(readCoupeGarage(save));
}
