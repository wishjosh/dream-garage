import {STOCK} from './race-coupes/customization.mjs?v=coupes-r2';
export const CAR_NAMES={'coupe-c':'스프린트 쿠페','coupe-d':'그랜드 투어러'};
export function stockColor(car){return STOCK[car]??STOCK['coupe-c'];}
