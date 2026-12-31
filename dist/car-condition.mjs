// What a car has been through: one plain object that can be saved as it is.
// `wear` grows with the distance driven, `damage` holds each side of the car from
// 0 (untouched) to 1, and `lost` names the pieces that have come off.
export const SIDES=Object.freeze(['front','rear','left','right']);
export const PIECES=Object.freeze({mirrorL:'left',mirrorR:'right',splitter:'front',wing:'rear'});
// Metres driven until the car looks fully used. A lap is 2.1-2.8 km, so nine races reach about half.
export const FULL_WEAR=43000;
// A piece hangs at the first level and comes off at the second.
export const LOOSE=Object.freeze({mirrorL:[.38,.62],mirrorR:[.38,.62],splitter:[.45,.82],wing:[.50,.86]});
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const share=value=>Number.isFinite(value)?clamp(value):0;

export function createCondition(raw){
 return {wear:share(raw?.wear),
  damage:Object.fromEntries(SIDES.map(side=>[side,share(raw?.damage?.[side])])),
  lost:Object.keys(PIECES).filter(id=>Array.isArray(raw?.lost)&&raw.lost.includes(id))};
}
export const isNew=c=>!c.wear&&!c.lost.length&&SIDES.every(side=>!c.damage[side]);

export function addDistance(c,metres){
 if(metres>0)c.wear=clamp(c.wear+metres/FULL_WEAR);
 return c;
}

// How bad one side can get from knocks of this strength, however often they happen (closing speed in m/s).
// Rubbing along a barrier only ever scratches. It takes a real crash to loosen anything.
const worst=closing=>clamp(closing<2.5?.10+.055*closing:.2375+(closing-2.5)*.095);
// The part of the way to that limit which a single knock covers.
const bite=closing=>closing<2.5?.035:closing<8?.17:.33;

// The push the car got points away from the side that was struck. Left is +x in car space.
export function struckSides(hit,heading){
 const side=hit.deltaX*Math.cos(heading)-hit.deltaZ*Math.sin(heading);
 const forward=hit.deltaX*Math.sin(heading)+hit.deltaZ*Math.cos(heading);
 const size=Math.hypot(side,forward);
 if(!(size>1e-6))return {front:0,rear:0,left:0,right:0};
 return {front:Math.max(0,-forward)/size,rear:Math.max(0,forward)/size,left:Math.max(0,-side)/size,right:Math.max(0,side)/size};
}
// Returns the pieces that this knock tore off.
export function addHit(c,hit,heading){
 const struck=hit.struck??struckSides(hit,heading),torn=[];
 if(hit.struck){
  // A hard landing can crush a panel in one impact. Wheel landings
  // transmit only a little of that load through the suspension.
  const amount=clamp((hit.closing/8)**1.5);
  for(const [side,weight] of Object.entries(struck))c.damage[side]+=(1-c.damage[side])*amount*weight;
 }else for(const side of SIDES){
  const closing=(Number(hit.closing)||0)*struck[side];
  if(closing<.35)continue;
  const limit=worst(closing);
  if(hit.crash&&struck[side]>.55)c.damage[side]=Math.max(c.damage[side],.7);
  const dent=hit.rock&&closing>=8?.33+.30*clamp((closing-8)/16):bite(closing);
  if(limit>c.damage[side])c.damage[side]+=(limit-c.damage[side])*dent;
 }
 for(const [id,side] of Object.entries(PIECES))if(struck[side]>.3&&c.damage[side]>=LOOSE[id][1]&&!c.lost.includes(id)){c.lost.push(id);torn.push(id);}
 return torn;
}

// A battered car is a little slower, evenly and in a straight line. The steering, the grip and the
// brakes never change, so it stays as easy to drive.
export const PACE=Object.freeze({force:.17,maxSpeed:.055});
export function pace(c){
 const {front,rear,left,right}=c.damage,harm=.4*front+.24*rear+.18*left+.18*right;
 return {force:1-PACE.force*harm,maxSpeed:1-PACE.maxSpeed*harm};
}
