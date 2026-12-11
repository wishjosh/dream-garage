export const COUPES = ['coupe-c', 'coupe-d'];
export const PATTERNS = {twins:'쌍줄', slash:'사선 분할', twoTone:'상하 투톤', sash:'측면 띠', checker:'체커보드', solid:'단색', chevron:'갈매기', offset:'한쪽 세로 띠'};
export const COLORS = {'#ed752e':'주황', '#edf1f4':'흰색', '#172937':'남색', '#e43656':'빨강', '#facd49':'노랑', '#75e7ce':'민트', '#479fe8':'파랑', '#a781d6':'보라', '#366f47':'초록'};
export const STICKERS = {none:'없음', star:'별', bolt:'번개', flame:'불꽃', crown:'왕관', rocket:'로켓', flag:'체커 깃발', moon:'달', mountain:'산'};
export const WINGS = {
  'coupe-c':{none:'없음',stock:'원래 날개',low:'낮음',lip:'작은 꼬리'},
  'coupe-d':{none:'없음',low:'낮음',high:'높음',lip:'작은 꼬리'},
};
export function normalizeWing(value,car){
  if(typeof value==='string' && Object.hasOwn(WINGS[car],value))return value;
  return car==='coupe-c'?'stock':'high';
}
export const STOCK = {'coupe-c':'#eceeed', 'coupe-d':'#657b8d'};
export function normalizeLivery(raw, car) {
  return {
    wing:normalizeWing(raw?.wing,car),
    pattern:typeof raw?.pattern==='string' && Object.hasOwn(PATTERNS,raw.pattern) ? raw.pattern : 'solid',
    accent:typeof raw?.accent==='string' && Object.hasOwn(COLORS,raw.accent) ? raw.accent : car==='coupe-c'?'#ed752e':'#edf1f4',
    number:Number.isInteger(raw?.number) && raw.number>=0 && raw.number<=99 ? raw.number : 7,
    sticker:typeof raw?.sticker==='string' && Object.hasOwn(STICKERS,raw.sticker) ? raw.sticker : 'none',
  };
}
