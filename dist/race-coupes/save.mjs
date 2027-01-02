import {readCondition} from '../car-service.mjs?v=canyon-impact-1';
import {normalizeMedals} from '../course-medals.mjs?v=songdo-garden-1';
import {normalizeStraight} from '../drag/straight-prizes.mjs?v=songdo-garden-1';
import {VEHICLES,DEFAULT_CAR,TOURNAMENTS,tournamentOf} from './catalog.mjs?v=songdo-garden-1';
import {ACTIVE_COURSE_IDS, SINGLE_RACE_IDS, BOOST_RECORD_IDS, CUP_ONLY_BOOST_IDS, CITY_BOOST_IDS} from '../race-course-ids.mjs?v=songdo-garden-1';
import {CARS, CATEGORIES, DEFAULT_LOADOUT, itemById} from '../garage-core.mjs?v=songdo-garden-1';
import {RING_ID, TRACKS_KEY, hasCar, normalizeLivery, normalizeUnlocked} from './customization.mjs?v=songdo-garden-1';

// Keep registered slots across builds even if their assets are temporarily disabled.
const slots=Object.keys(VEHICLES);
const compatible = CARS.filter(car=>car!=='f2002');
// Old releases preserve known car keys but strip new fields. The Sprint Coupe
// has always been free and never had a purchase, so its key marks the change.
export const HYPER_ORDER_KEY='car:coupe-c';
export const SUPERCAR_KEY='car:coupe-p';
export const HYPERCAR_KEY='car:coupe-d';
function loadout(raw, fallback, owned) {
  const parts = {...fallback};
  for (const category of Object.keys(CATEGORIES)) {
    const id=raw?.[category];
    if (owned.includes(id) && itemById(id)?.category===category) parts[category]=id;
  }
  return parts;
}
// Before lookVersion 1 the first two cars wore stripes and 07, and every
// car with an original wing had it fitted. Compare each car independently.
export function readOutfit(ext,car,parts,unlocked){
  const raw=ext?.livery?.[car]??{};
  if(!ext || ext.lookVersion===1 || Object.hasOwn(raw,'marks'))return normalizeLivery(raw,car,unlocked);
  const striped=car==='coupe-c' || car==='coupe-d';
  const previous={wing:VEHICLES[car].wings.stock?'stock':'none',pattern:striped?'twins':'solid',
    accent:VEHICLES[car].accent,number:striped?7:null,sticker:'none'};
  const unchanged=parts.paint===DEFAULT_LOADOUT.paint && parts.wheels===DEFAULT_LOADOUT.wheels &&
    Object.keys(previous).every(key=>!Object.hasOwn(raw,key)||raw[key]===previous[key]);
  return normalizeLivery(unchanged?null:{...previous,...raw},car,unlocked);
}

export function readCoupeGarage(save) {
  const ext=save.cups?.garageCoupes;
  const garage={}, livery={}, conditions={}, courseBest={}, unlocked=normalizeUnlocked(ext?.unlocked);
  // Consume the original receipt. Re-reading or transferring the converted
  // save cannot issue another refund, even after an older release rewrites it.
  const receipt=unlocked.indexOf('car:hatch-r');
  if(receipt>=0)unlocked.splice(receipt,1);
  const oldHyper=ext && !unlocked.includes(HYPER_ORDER_KEY);
  const supercarRefund=oldHyper && unlocked.includes(SUPERCAR_KEY) ? 4800 : 0;
  if(oldHyper && !unlocked.includes(HYPERCAR_KEY))unlocked.push(HYPERCAR_KEY);
  const ownedKeys=normalizeUnlocked(unlocked.filter(key=>key!==HYPER_ORDER_KEY && key!==SUPERCAR_KEY));
  const coins=Math.min(1e9,save.coins+(receipt>=0?800:0)+supercarRefund);
  const hyperRefundPending=supercarRefund>0 || ext?.hyperRefundPending===true;
  const car=hasCar({unlocked:ownedKeys},ext?.car)?ext.car:DEFAULT_CAR;
  const lastCars={},tourMedals={};
  for(const group of TOURNAMENTS){
    const previous=ext?.lastCars?.[group.id];
    lastCars[group.id]=group.cars.includes(previous)&&hasCar({unlocked:ownedKeys},previous)?previous:group.cars[0];
    if(group.id!=='gt')tourMedals[group.id]=normalizeMedals(ext?.tourMedals?.[group.id]);
  }
  lastCars[tournamentOf(car).id]=car;
  for(const car of slots){
    conditions[car]=readCondition(ext?.conditions?.[car]);
    garage[car]=loadout(ext?.garage?.[car],(!ext && (!VEHICLES[car].price || car==='coupe-d') ? save.garage[save.car] : null)??DEFAULT_LOADOUT,save.owned);
    livery[car]=readOutfit(ext,car,garage[car],ownedKeys);
  }
  const courses=new Set(Object.keys(save.courseBest??{}));
  for(const course of [...ACTIVE_COURSE_IDS,...SINGLE_RACE_IDS,...BOOST_RECORD_IDS,...CUP_ONLY_BOOST_IDS,...CITY_BOOST_IDS])if(ext?.courseBest?.[course])courses.add(course);
  for(const course of courses){
    const times=save.courseBest?.[course]??{};
    const previous=compatible.map(id=>times[id]).filter(Number.isFinite);
    const best={};
    for(const car of slots){
      const t=ext?.courseBest?.[course]?.[car];
      if(Number.isFinite(t)&&t>=0) best[car]=t;
      else if(!ext && ['coupe-c','coupe-d'].includes(car) && previous.length) best[car]=Math.min(...previous);
    }
    courseBest[course]=best;
  }
  // Older finishes earn the same decal. Restore it before validating an attached mark.
  if(!ownedKeys.includes(TRACKS_KEY) && [RING_ID,'boost:'+RING_ID,'vegas-city-1','boost:vegas-city-1'].some(id=>Object.values(courseBest[id]??{}).some(time=>time>0))){
    ownedKeys.push(TRACKS_KEY);
    for(const car of slots)livery[car]=readOutfit(ext,car,garage[car],ownedKeys);
  }
  // b46703a rejects unknown top-level fields, but accepts and skips optional fields in cups.
  const {garageCoupes,...cups}=save.cups,straight=normalizeStraight(ext?.straight);
  return {...save,legacy:{car:save.car,garage:save.garage,best:save.best,courseBest:save.courseBest??{}},
    car,lastCars,tourMedals,conditions,coins,garage,livery,unlocked:ownedKeys,courseBest,best:{},cups,
    ...(hyperRefundPending?{hyperRefundPending}:{}),...(straight.length?{straight}:{}),
  };
}
export function packCoupeGarage(save) {
  const {legacy,livery,unlocked,lastCars,tourMedals,conditions,hyperRefundPending,straight,...current}=save;
  if(!legacy) return save;
  return {...current,...legacy,cups:{...current.cups,garageCoupes:{
    lookVersion:1,car:current.car,lastCars,tourMedals,conditions,garage:current.garage,livery,
    // The older nine-car build can also select the now-free Supercar.
    unlocked:normalizeUnlocked([...unlocked,HYPER_ORDER_KEY,SUPERCAR_KEY]),courseBest:current.courseBest,
    ...(hyperRefundPending?{hyperRefundPending}:{}),...(straight?.length?{straight}:{}),
  }}};
}
export function normalizedExtension(save, raw) {
  if(!raw?.cups?.garageCoupes) return save;
  save.cups.garageCoupes=raw.cups.garageCoupes;
  return packCoupeGarage(readCoupeGarage(save));
}
