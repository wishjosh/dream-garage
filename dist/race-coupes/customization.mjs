import {byCar,VEHICLES,ACTIVE_CARS} from './catalog.mjs?v=canyon-impact-1';
import {normalizeMarks} from './mark-spots.mjs?v=english-1';
import {normalizeStyle,STYLE_PRICES} from './style-options.mjs?v=canyon-impact-1';
export const COUPES=ACTIVE_CARS;
export const PATTERNS = {twins:'쌍줄', slash:'사선 분할', twoTone:'상하 투톤', sash:'측면 띠', checker:'체커보드', solid:'단색', chevron:'갈매기', offset:'한쪽 세로 띠'};
export const COLORS = {'#ed752e':'주황', '#edf1f4':'흰색', '#172937':'남색', '#e43656':'빨강', '#facd49':'노랑', '#75e7ce':'민트', '#479fe8':'파랑', '#a781d6':'보라', '#366f47':'초록'};
export const STICKERS = {none:'없음', star:'별', bolt:'번개', flame:'불꽃', crown:'왕관', rocket:'로켓', flag:'체커 깃발', moon:'달', mountain:'산',fennec:'사막여우',tracks:'모래 발자국'};
export const WINGS=byCar(row=>row.wings);
export function normalizeWing(value,car){
  // 'high' is the former name of the fitted wing, still used by the racing teams.
  if(value==='high' && WINGS[car]?.stock)return 'stock';
  return typeof value==='string' && Object.hasOwn(WINGS[car]??{},value) ? value : 'none';
}
export const STOCK=byCar(row=>row.paint);
// The colour of the button for that paint: deep pigments look lighter on the car than they are written.
export const SWATCH=byCar(row=>row.swatch??row.paint);
// Prices in C. Options and cars that are not listed are free from the start.
export const COSMETIC_PRICES = {
  pattern:{slash:300, twoTone:300, sash:300, checker:300, chevron:300, offset:300},
  sticker:{bolt:200, flame:200, crown:200, rocket:200, flag:200, moon:200, mountain:200,fennec:250},
  wing:{low:400, lip:400},
  ...STYLE_PRICES,
};
export const CAR_PRICES = byCar(row=>row.price);
export const cosmeticPrice = (group,id) => Object.hasOwn(COSMETIC_PRICES,group)&&Object.hasOwn(COSMETIC_PRICES[group],id) ? COSMETIC_PRICES[group][id] : 0;
export const unlockKey = (group,id) => group+':'+id;
export const TRACKS_KEY='sticker:tracks';
export const RING_ID='speed-ring-circuit-1';
export const hasCosmetic = (save,group,id) => {
  const key=unlockKey(group,id);
  return (key!==TRACKS_KEY && !cosmeticPrice(group,id)) || Boolean(save.unlocked?.includes(key));
};
export const hasCar = (save,car) => COUPES.includes(car) && (!CAR_PRICES[car] || Boolean(save.unlocked?.includes(unlockKey('car',car))));
export function normalizeUnlocked(raw) {
  const known=[TRACKS_KEY,...Object.keys(CAR_PRICES).map(car=>unlockKey('car',car)),
    ...Object.entries(COSMETIC_PRICES).flatMap(([group,prices])=>Object.keys(prices).map(id=>unlockKey(group,id)))];
  return Array.isArray(raw) ? known.filter(key=>raw.includes(key)) : [];
}
// With an unlocked list, paid options that were never bought fall back to the free default.
export function normalizeLivery(raw, car, unlocked) {
  const allowed=(group,id)=>!unlocked || hasCosmetic({unlocked},group,id);
  const number=Number.isInteger(raw?.number) && raw.number>=0 && raw.number<=99 ? raw.number : null;
  const stickerAllowed=id=>typeof id==='string' && id!=='none' && Object.hasOwn(STICKERS,id) && allowed('sticker',id);
  return {
    wing:normalizeWing(allowed('wing',raw?.wing)?raw?.wing:null,car),
    pattern:typeof raw?.pattern==='string' && Object.hasOwn(PATTERNS,raw.pattern) && allowed('pattern',raw.pattern) ? raw.pattern : 'solid',
    accent:typeof raw?.accent==='string' && Object.hasOwn(COLORS,raw.accent) ? raw.accent : VEHICLES[car]?.accent??'#edf1f4',
    number,
    sticker:stickerAllowed(raw?.sticker) ? raw.sticker : 'none',
    ...normalizeStyle(raw,allowed),
    ...(raw && Object.hasOwn(raw,'marks') ? {marks:normalizeMarks(raw.marks,car,number,stickerAllowed)} : {}),
  };
}
