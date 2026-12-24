export const COUPES = ['coupe-c', 'coupe-d'];
export const PATTERNS = {twins:'쌍줄', slash:'사선 분할', twoTone:'상하 투톤', sash:'측면 띠', checker:'체커보드', solid:'단색', chevron:'갈매기', offset:'한쪽 세로 띠'};
export const COLORS = {'#ed752e':'주황', '#edf1f4':'흰색', '#172937':'남색', '#e43656':'빨강', '#facd49':'노랑', '#75e7ce':'민트', '#479fe8':'파랑', '#a781d6':'보라', '#366f47':'초록'};
export const STICKERS = {none:'없음', star:'별', bolt:'번개', flame:'불꽃', crown:'왕관', rocket:'로켓', flag:'체커 깃발', moon:'달', mountain:'산'};
export const WINGS = {
  'coupe-c':{none:'없음',stock:'원래 날개',low:'낮음',lip:'작은 꼬리'},
  'coupe-d':{none:'없음',stock:'원래 날개',low:'낮음',lip:'작은 꼬리'},
};
export const defaultWing = ()=> 'stock';
export function normalizeWing(value,car){
  if(car==='coupe-d' && value==='high')return 'stock'; // Legacy factory wing.
  if(typeof value==='string' && Object.hasOwn(WINGS[car],value))return value;
  return defaultWing(car);
}
export const STOCK = {'coupe-c':'#ef6419', 'coupe-d':'#78A405'};
// Prices in C. Options and cars that are not listed are free from the start.
export const COSMETIC_PRICES = {
  pattern:{slash:300, twoTone:300, sash:300, checker:300, chevron:300, offset:300},
  sticker:{bolt:200, flame:200, crown:200, rocket:200, flag:200, moon:200, mountain:200},
  wing:{low:400, lip:400},
};
export const CAR_PRICES = {'coupe-d':0};
export const cosmeticPrice = (group,id) => COSMETIC_PRICES[group]?.[id] ?? 0;
export const unlockKey = (group,id) => group+':'+id;
export const hasCosmetic = (save,group,id) => !cosmeticPrice(group,id) || Boolean(save.unlocked?.includes(unlockKey(group,id)));
export const hasCar = (save,car) => !CAR_PRICES[car] || Boolean(save.unlocked?.includes(unlockKey('car',car)));
export function normalizeUnlocked(raw) {
  const known=[...Object.keys(CAR_PRICES).map(car=>unlockKey('car',car)),
    ...Object.entries(COSMETIC_PRICES).flatMap(([group,prices])=>Object.keys(prices).map(id=>unlockKey(group,id)))];
  return Array.isArray(raw) ? known.filter(key=>raw.includes(key)) : [];
}
// With an unlocked list, paid options that were never bought fall back to the free default.
export function normalizeLivery(raw, car, unlocked) {
  const allowed=(group,id)=>!unlocked || hasCosmetic({unlocked},group,id);
  return {
    wing:normalizeWing(allowed('wing',raw?.wing)?raw?.wing:null,car),
    pattern:typeof raw?.pattern==='string' && Object.hasOwn(PATTERNS,raw.pattern) && allowed('pattern',raw.pattern) ? raw.pattern : 'twins',
    accent:typeof raw?.accent==='string' && Object.hasOwn(COLORS,raw.accent) ? raw.accent : car==='coupe-c'?'#172937':'#edf1f4',
    number:Number.isInteger(raw?.number) && raw.number>=0 && raw.number<=99 ? raw.number : 7,
    sticker:typeof raw?.sticker==='string' && Object.hasOwn(STICKERS,raw.sticker) && allowed('sticker',raw.sticker) ? raw.sticker : 'none',
  };
}
