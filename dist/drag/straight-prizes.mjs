// The drag race pays once for each rival, the first time it is beaten. It takes twelve seconds,
// so a prize for every win would buy the whole garage in an evening.
export const STRAIGHT_PRIZES=Object.freeze([200,300,500]);

// The rivals beaten so far, by number. Anything else in a file is left out.
export const normalizeStraight=raw=>STRAIGHT_PRIZES.map((_,rival)=>rival).filter(rival=>Array.isArray(raw)&&raw.includes(rival));

export function winStraight(save,rival){
 const prize=STRAIGHT_PRIZES[rival]??0,beaten=save.straight??[];
 if(!prize||beaten.includes(rival))return {save,prize:0};
 return {save:{...save,coins:Math.min(1e9,save.coins+prize),straight:normalizeStraight([...beaten,rival])},prize};
}
