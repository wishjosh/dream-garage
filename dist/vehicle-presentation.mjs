import {byCar,VEHICLES,DEFAULT_CAR} from './race-coupes/catalog.mjs?v=garage-parts-1';
export const CAR_NAMES=byCar(row=>row.name);
export function stockColor(car){return VEHICLES[car]?.paint??VEHICLES[DEFAULT_CAR].paint;}
