export const STYLE_CAR = 'coupe-c';

export const STYLE_OPTIONS = {
  wheelShape: {stock:['기본',0], deep:['깊은 림',500], race:['촘촘한 살',600], disc:['원반',700]},
  splitter: {stock:['기본',0], blade:['넓은 앞판',450], track:['경주 앞판',650]},
  exhaust: {stock:['기본',0], center:['가운데 하나',450], dual:['둥근 둘',550], quad:['사각 넷',750]},
  height: {stock:['보통',0], low:['낮게',350], dropped:['아주 낮게',550]},
  glass: {stock:['기본',0], smoke:['검정',300], blue:['푸른빛',350], gold:['금빛',400]},
};

const names=Object.fromEntries(Object.entries(STYLE_OPTIONS).map(([group,options])=>
  [group,Object.fromEntries(Object.entries(options).map(([id,[name]])=>[id,name]))]));
export const styleNames = group => Object.hasOwn(names,group) ? names[group] : undefined;
export const STYLE_PRICES = Object.fromEntries(Object.entries(STYLE_OPTIONS).map(([group,options])=>
  [group,Object.fromEntries(Object.entries(options).filter(([,option])=>option[1]).map(([id,[,price]])=>[id,price]))]));
export const styleDepth = {stock:0,low:.022,dropped:.043};

export function styleChoice(group,value) {
  return typeof value === 'string' && Object.hasOwn(STYLE_OPTIONS[group],value) ? value : 'stock';
}

export function normalizeStyle(raw,allowed) {
  return Object.fromEntries(Object.keys(STYLE_OPTIONS).filter(group=>raw&&Object.hasOwn(raw,group)).map(group=>{
    const id=styleChoice(group,raw?.[group]);
    return [group,allowed(group,id)?id:'stock'];
  }));
}
