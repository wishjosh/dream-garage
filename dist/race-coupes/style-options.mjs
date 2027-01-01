import coupec from './style-fit/coupe-c.mjs?v=english-1';
import couped from './style-fit/coupe-d.mjs?v=english-1';
import coupeg from './style-fit/coupe-g.mjs?v=english-1';
import couper from './style-fit/coupe-r.mjs?v=english-1';
import coupes from './style-fit/coupe-s.mjs?v=english-1';
import coupep from './style-fit/coupe-p.mjs?v=english-1';
import hatchr from './style-fit/hatch-r.mjs?v=english-1';
import hatchb from './style-fit/hatch-b.mjs?v=english-1';
import hatchw from './style-fit/hatch-w.mjs?v=english-1';

const fits=new Map([
  ['coupe-c',coupec],
  ['coupe-d',couped],
  ['coupe-g',coupeg],
  ['coupe-r',couper],
  ['coupe-s',coupes],
  ['coupe-p',coupep],
  ['hatch-r',hatchr],
  ['hatch-b',hatchb],
  ['hatch-w',hatchw],
]);
export const styleFit=car=>fits.get(car)??null;
export const hasStyle=car=>Boolean(styleFit(car));

export const STYLE_OPTIONS = {
  wheelShape: {stock:['기본',0], deep:['깊은 림',500], race:['촘촘한 살',600], disc:['원반',700]},
  splitter: {stock:['기본',0], track:['경주 앞판',650]},
  exhaust: {stock:['기본',0], center:['가운데 하나',450], dual:['둥근 둘',550], quad:['사각 넷',750]},
  diffuser: {stock:['기본',0],fins:['리어 디퓨저',600]},
  stopLamp: {stock:['기본',0],led:['보조 브레이크등',450]},
  height: {stock:['보통',0], low:['낮게',350], dropped:['아주 낮게',550]},
  glass: {stock:['기본',0], smoke:['검정',300], blue:['푸른빛',350], gold:['금빛',400]},
};

const names=Object.fromEntries(Object.entries(STYLE_OPTIONS).map(([group,options])=>
  [group,Object.fromEntries(Object.entries(options).map(([id,[name]])=>[id,name]))]));
export const styleNames = group => Object.hasOwn(names,group) ? names[group] : undefined;
export const STYLE_PRICES = Object.fromEntries(Object.entries(STYLE_OPTIONS).map(([group,options])=>
  [group,Object.fromEntries(Object.entries(options).filter(([,option])=>option[1]).map(([id,[,price]])=>[id,price]))]));

export function styleChoice(group,value) {
  return typeof value === 'string' && Object.hasOwn(STYLE_OPTIONS[group],value) ? value : 'stock';
}

export function normalizeStyle(raw,allowed) {
  return Object.fromEntries(Object.keys(STYLE_OPTIONS).filter(group=>raw&&Object.hasOwn(raw,group)).map(group=>{
    const id=styleChoice(group,raw?.[group]);
    return [group,allowed(group,id)?id:'stock'];
  }));
}
