import {createCondition,SIDES} from './car-condition.mjs?v=rollover-1';

export function readCondition(raw){
 const car=createCondition(raw);
 const due=Number.isSafeInteger(raw?.due)?Math.min(1e9,Math.max(0,raw.due)):0;
 return {...car,due:damageLevel(car)?due:0};
}
// A newly fitted wing stands where the torn one was. The bill for the crash stays as it is.
export function fitWing(c){
 return c?.lost.includes('wing')?{...c,lost:c.lost.filter(id=>id!=='wing')}:c;
}
export function damageLevel(c){
 return c.lost.length?1:Math.max(...SIDES.map(side=>c.damage[side]));
}
export function damageLabel(level){
 return level>=.65?'큰 손상':level>=.25?'작은 찌그러짐':level>0?'긁힘':'손상 없음';
}

// A whole panel costs 100 C, an additional loose part 20 C. Round the
// cumulative estimate before subtracting so repeated tiny contacts stay tiny.
function estimate(c){
 return Math.ceil(SIDES.reduce((total,key)=>total+c.damage[key]*100,0))+20*c.lost.length;
}
export function settleCondition(save,car,after,basePrize){
 const before=save.conditions[car],next=readCondition(after);
 const added=Math.max(0,estimate(next)-estimate(before));
 const fee=Math.min(Math.floor(basePrize*3/10),added);
 next.due=Math.min(1e9,before.due+fee);
 save.conditions[car]=next;
 const change=Math.max(...SIDES.map(key=>next.damage[key]-before.damage[key]));
 return {fee,damage:next.lost.length>before.lost.length?1:change};
}

// Update the balance and the selected car in a single draft. A repeated
// command cannot charge for a car already repaired.
export function serviceCar(save,action,commit){
 const car=save.car,c=save.conditions?.[car];
 if(!c||!['wash','repair'].includes(action))return {ok:false,reason:'invalid'};
 const wash=action==='wash',price=wash?0:c.due;
 if(!(wash?c.wear:damageLevel(c)))return {ok:false,reason:'clean'};
 if(price>save.coins)return {ok:false,reason:'funds',missing:price-save.coins};
 const next=wash?{...c,wear:0}:readCondition({wear:c.wear});
 const draft={...save,coins:save.coins-price,conditions:{...save.conditions,[car]:next}};
 if(commit(draft)===false)return {ok:false,reason:'storage'};
 return {ok:true,price};
}
