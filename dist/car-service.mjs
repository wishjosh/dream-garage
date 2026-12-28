import {createCondition,SIDES,PIECES} from './car-condition.mjs?v=speed-ring-verge-1';

export function readCondition(raw){
 const car=createCondition(raw);
 const due=Number.isSafeInteger(raw?.due)?Math.min(1e9,Math.max(0,raw.due)):0;
 return {...car,due:damageLevel(car)?due:0};
}
// A newly fitted wing stands where the torn one was. The bill for the crash stays as it is.
const fitPiece=(c,piece)=>c?.lost.includes(piece)?{...c,lost:c.lost.filter(id=>id!==piece)}:c;
export const fitWing=c=>fitPiece(c,'wing');
export const fitSplitter=c=>fitPiece(c,'splitter');
export function damageLevel(c){
 return c.lost.length?1:Math.max(...SIDES.map(side=>c.damage[side]));
}
export function damageLabel(level){
 return level>=.65?'큰 손상':level>=.25?'작은 찌그러짐':level>0?'긁힘':'손상 없음';
}

// What there is to mend, side by side, each with its part of the bill. The parts always add up to the bill.
export const PLACES=Object.freeze({front:'앞',rear:'뒤',left:'왼쪽',right:'오른쪽'});
const PIECE_NAMES={mirrorL:'거울',mirrorR:'거울',splitter:'아래판',wing:'뒷날개'};
export function damagedPlaces(c){
 const places=SIDES.map(side=>{
  const lost=c.lost.filter(id=>PIECES[id]===side),level=c.damage[side];
  return {side,name:PLACES[side],lost,level:lost.length?1:level,cost:level*100+20*lost.length,
   label:lost.length?lost.map(id=>PIECE_NAMES[id]).join('·')+' 떨어짐':damageLabel(level)};
 }).filter(place=>place.level>0);
 const whole=places.reduce((sum,place)=>sum+place.cost,0);
 let sum=0,billed=0;
 return places.map(({cost,...place})=>{
  sum+=cost;
  const upTo=Math.round(c.due*Math.min(1,sum/whole)),price=upTo-billed;
  billed=upTo;
  return {...place,price};
 });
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
// With a side, only that side is mended and only its part of the bill is paid.
export function serviceCar(save,action,commit,side=null){
 const car=save.car,c=save.conditions?.[car];
 if(!c||!['wash','repair'].includes(action))return {ok:false,reason:'invalid'};
 const wash=action==='wash',place=side===null?null:damagedPlaces(c).find(row=>row.side===side);
 if(side!==null&&!place||!(wash?c.wear:damageLevel(c)))return {ok:false,reason:'clean'};
 const price=wash?0:place?place.price:c.due;
 if(price>save.coins)return {ok:false,reason:'funds',missing:price-save.coins};
 const next=wash?{...c,wear:0}:!place?readCondition({wear:c.wear}):
  readCondition({...c,damage:{...c.damage,[side]:0},lost:c.lost.filter(id=>PIECES[id]!==side),due:c.due-price});
 const draft={...save,coins:save.coins-price,conditions:{...save.conditions,[car]:next}};
 if(commit(draft)===false)return {ok:false,reason:'storage'};
 return {ok:true,price};
}

// Washing saves an absolute amount of remaining dirt. Repeated saves cannot add dirt
// or charge the player. Use the car on which the session started even if selection changed.
export function saveWashedWear(save, car, remaining, commit){
 const condition=save.conditions?.[car];
 if(!condition || !Number.isFinite(remaining) || remaining<0 || remaining>1)return {ok:false,reason:'invalid'};
 if(remaining>=condition.wear)return {ok:true};
 const draft={...save,conditions:{...save.conditions,[car]:{...condition,wear:remaining}}};
 return commit(draft)===false ? {ok:false,reason:'storage'} : {ok:true};
}
