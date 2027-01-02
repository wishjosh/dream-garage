// The drag race pays once for each rival, the first time it is beaten. It takes twelve seconds,
// so a prize for every win would buy the whole garage in an evening.
export const STRAIGHT_PRIZES=Object.freeze([200,300,500,100,800]);
// Prize keys 0, 1 and 2 already exist in garages. Display order is independent.
export const DRAG_LEVELS=Object.freeze([
 {name:'입문',en:'Beginner',key:3},{name:'루키',en:'Rookie',key:0},{name:'클럽',en:'Club',key:1},{name:'프로',en:'Pro',key:2},{name:'마스터',en:'Master',key:4}
]);

// The rivals beaten so far, by number. Anything else in a file is left out.
export const normalizeStraight=raw=>STRAIGHT_PRIZES.map((_,rival)=>rival).filter(rival=>Array.isArray(raw)&&raw.includes(rival));

export function winStraight(save,rival){
 const prize=STRAIGHT_PRIZES[rival]??0,beaten=save.straight??[];
 if(!prize||beaten.includes(rival))return {save,prize:0};
 return {save:{...save,coins:Math.min(1e9,save.coins+prize),straight:normalizeStraight([...beaten,rival])},prize};
}

export const dragLabel=row=>document.documentElement.lang==='en'?row.en:row.name;
