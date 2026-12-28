import {serviceCar, fitWing, fitSplitter, saveWashedWear} from './car-service.mjs?v=speed-ring-verge-1';
import {VEHICLES,tournamentOf} from './race-coupes/catalog.mjs?v=speed-ring-verge-1';
import {COUPES, PATTERNS, STICKERS, WINGS, cosmeticPrice, hasCar, hasCosmetic, normalizeLivery, unlockKey} from './race-coupes/customization.mjs?v=speed-ring-verge-1';
import {markFit,setMark} from './race-coupes/mark-spots.mjs?v=speed-ring-verge-1';
import {CARS, itemById, transact} from './garage-core.mjs?v=speed-ring-verge-1';
import {LEVELS} from './opponent-difficulty.mjs?v=pro-spread-1';
import {courseURL, offersStyle, RACE_STYLES} from './race-courses.mjs?v=speed-ring-verge-1';
import {hasStyle, styleNames} from './race-coupes/style-options.mjs?v=speed-ring-verge-1';

export function newGarageCourseURL(href, course, screen = 'garage') {
  const url = new URL(courseURL(href, course, {garage: false}));
  url.searchParams.set('screen', screen);
  return url.href;
}

function withCar(save,car){
  if(!save.legacy)return {...save,car};
  return {...save,car,lastCars:{...save.lastCars,[tournamentOf(car).id]:car}};
}

// The livery of the current car, with a torn wing replaced when another one is chosen.
function withLook(save,change,unlocked=save.unlocked){
  const car=save.car, before=save.livery[car], next=normalizeLivery({...before,...change},car,unlocked);
  const draft={...save,unlocked,livery:{...save.livery,[car]:next}};
  let condition=save.conditions?.[car];
  if(condition && next.wing!==before?.wing)condition=fitWing(condition);
  if(condition && (next.splitter??'stock')!==(before?.splitter??'stock'))condition=fitSplitter(condition);
  if(condition!==save.conditions?.[car])draft.conditions={...save.conditions,[car]:condition};
  return draft;
}

export function createMainGarage({getSave, commit, getCourse, getDifficulty, getStyle = () => 'normal', applySetup, getNotice, getStorageOK}) {
  function partAction(id, buy) {
    const save = getSave();
    const item = itemById(id);
    if (!item) return {ok: false, reason: 'invalid'};
    const owned = save.owned.includes(id);
    if (owned === buy) return {ok: false, reason: owned ? 'owned' : 'unowned'};

    const draft = structuredClone(save);
    const result = transact(draft, save.car, id);
    // Buying a part also fits it: the player has just previewed it on this car.
    if (result.ok) commit(draft);
    return result;
  }

  return {
    get state() {
      return {save: getSave(), course: getCourse(), difficulty: getDifficulty(), style: getStyle(), notice: getNotice(), storageOK: getStorageOK()};
    },
    selectCar(car) {
      const save=getSave();
      if ((save.legacy ? COUPES : CARS).includes(car) && (!save.legacy || hasCar(save,car))) commit(withCar(save,car));
    },
    customize(change) {
      const save=getSave();
      if (Object.entries(change).some(([group,id])=>!hasCosmetic(save,group,id)||styleNames(group)&&!hasStyle(save.car))) return;
      commit(withLook(save,change));
    },
    // Buying a look also puts it on the current car: the player has just previewed it there.
    buyCosmetic(group, id, spot) {
      const save=getSave(), car=save.car, price=cosmeticPrice(group,id);
      const options={pattern:PATTERNS,sticker:STICKERS,wing:WINGS[car]}[group]??(hasStyle(car)?styleNames(group):undefined);
      if (!price || !options || !Object.hasOwn(options,id) ||
        (spot !== undefined && (group !== 'sticker' || !markFit(car,spot)))) return {ok:false,reason:'invalid'};
      if (hasCosmetic(save,group,id)) return {ok:false,reason:'owned'};
      if (save.coins<price) return {ok:false,reason:'funds',missing:price-save.coins};
      const unlocked=[...save.unlocked,unlockKey(group,id)];
      const change = spot === undefined ? {[group]:id} : {marks:setMark(save.livery[car],car,spot,id)};
      commit({...withLook(save,change,unlocked),coins:save.coins-price});
      return {ok:true,price};
    },
    buyCar(car) {
      return purchaseCar(getSave(),VEHICLES[car],commit);
    },
    applySetup(course, difficulty, style = getStyle()) {
      // A course that is not raced this way gives its place to the first one that is.
      const next = offersStyle(course, style) ? course : RACE_STYLES[style]?.courses[0].key;
      const known = Object.keys(RACE_STYLES).some(key => offersStyle(course, key));
      if (known && next && Object.hasOwn(LEVELS, difficulty)) applySetup(next, difficulty, style);
    },
    service: (action,side)=>serviceCar(getSave(),action,draft=>commit(draft,true),side),
    saveWash: (car,remaining)=>saveWashedWear(getSave(),car,remaining,draft=>commit(draft,true)),
    buy: id => partAction(id, true),
    equip: id => partAction(id, false),
  };
}

// Selection and withdrawal are one commit. Only the catalogue-facing action resolves the price.
export function purchaseCar(save,row,commit){
  if(!row?.ready)return {ok:false,reason:'invalid'};
  const {id:car,price}=row;
  if(!price || !Object.hasOwn(save.garage,car))return {ok:false,reason:'invalid'};
  const key=unlockKey('car',car);
  if(save.unlocked.includes(key))return {ok:false,reason:'owned'};
  if(save.coins<price)return {ok:false,reason:'funds',missing:price-save.coins};
  commit(withCar({...save,coins:save.coins-price,unlocked:[...save.unlocked,key]},car));
  return {ok:true,price};
}
