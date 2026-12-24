import {byCar,VEHICLES,DEFAULT_CAR} from './race-coupes/catalog.mjs?v=nine-cars-2';
export const CAR_NAMES=byCar(row=>row.name);
export function stockColor(car){return VEHICLES[car]?.paint??VEHICLES[DEFAULT_CAR].paint;}
