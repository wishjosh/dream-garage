import {VEHICLES} from './catalog.mjs?v=tournaments-1';
import {COLORS,PATTERNS,STICKERS,STOCK,WINGS,cosmeticPrice,hasCosmetic} from './customization.mjs?v=tournaments-1';
import {drawing,patternPaths,stickerPaths} from './graphics.mjs?v=garage-coupes-1';
import {CATALOG} from '../garage-core.mjs?v=tournaments-1';
import {CUPS} from '../race-cups.mjs?v=tournaments-1';
import {icon} from '../studies/garage-mech/garage-icons.mjs?v=looks-performance-1';

// Everything that changes how the car looks, in one room. Paint and wheels are catalogue parts.
export const LOOKS={paint:'색',pattern:'무늬',accent:'무늬 색',wheels:'휠',wing:'날개',number:'번호',sticker:'스티커'};
const lookIcons={paint:'paint',pattern:'pattern',accent:'palette',wheels:'wheel',wing:'wing',number:'number',sticker:'sticker'};
export const isPart=group=>group==='paint'||group==='wheels';
// Front silhouettes show the blade height above a common rear-deck line.
const wingIcons={
  none:'M3 19H21 M9 12L15 6',
  stock:'M3 6L12 8L21 6 M3 4V8 M21 4V8 M8 8L10 18 M16 8L14 18 M3 19H21',
  low:'M3 12H21 M3 10V13 M21 10V13 M8 13L9 18 M16 13L15 18 M3 19H21',
  high:'M2 5H22 M2 3V7 M22 3V7 M7 6L9 18 M17 6L15 18 M3 19H21',
  lip:'M4 16Q12 19 20 16 M6 17L7 19 M18 17L17 19 M3 19H21',
};
function wingOption(id){
  return `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${wingIcons[id]}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
const cash=value=>value.toLocaleString('ko-KR')+' C';
const cupName=id=>CUPS.find(cup=>cup.id===id)?.name;

// The marks of both rooms: nothing on what you own, a price on what you can buy, a lock and the
// cup's name on a cup reward, and a check on what the car wears now.
export function optionMark({owned,worn,price,cup}){
  if(worn)return `<span class="badge">${icon('check')}</span>`;
  if(owned)return '';
  return `<small class="tag">${cup?icon('lock')+cupName(cup):cash(price)}</small>`;
}
export function optionName({name,owned,worn,price,cup}){
  return name+(worn?' · 사용 중':owned?'':cup?` · ${cupName(cup)} 우승 보상`:` · ${cash(price)}`);
}
export function orderButton({owned,worn,price=0,cup},coins,actions){
  const missing=price-coins,blocked=!owned&&(cup||missing>0);
  const label=worn?`${icon('check')} ${actions.worn}`:owned?actions.wear:
    cup?`${icon('lock')} ${cupName(cup)} 우승 보상`:missing>0?`${icon('lock')} ${cash(missing)} 부족`:`${cash(price)} · 구매`;
  return `<button class="primary order-action" data-action="${owned?actions.wearAction:actions.buyAction}"${worn||blocked?' disabled':''}>${label}</button>`;
}
export function categoryTabs(label,action,entries,icons,current){
  return `<nav class="category-strip" aria-label="${label}">${Object.entries(entries).map(([key,name])=>
    `<button data-action="${action}" data-value="${key}" aria-pressed="${key===current}">${icon(icons[key])}${name}</button>`).join('')}</nav>`;
}

export function wornLook(save,group){
  return isPart(group)?save.garage[save.car][group]:save.livery[save.car][group];
}
export function lookOptions(save,group){
  const worn=wornLook(save,group);
  if(isPart(group))return CATALOG.filter(part=>part.category===group&&(!part.earnedOnly||save.owned.includes(part.id)))
    .map(({id,name,price,cup,color})=>({id,name,price,cup,color,owned:save.owned.includes(id),worn:id===worn}));
  const names={pattern:PATTERNS,accent:COLORS,sticker:STICKERS,wing:WINGS[save.car]}[group]??{};
  return Object.entries(names).map(([id,name])=>({id,name,price:cosmeticPrice(group,id),owned:hasCosmetic(save,group,id),worn:id===worn}));
}
const swatch=color=>`<i class="swatch" style="--sample:${color}"></i>`;
function sample(save,group,{id,color},wheelImages){
  const car=save.car;
  if(group==='paint')return swatch(color??STOCK[car]);
  if(group==='accent')return swatch(id);
  if(group==='wheels')return wheelImages?.[id]?`<img class="wheel" alt="" src="${wheelImages[id]}">`:icon('wheel',true);
  if(group==='wing')return wingOption(id);
  if(group==='sticker')return drawing(stickerPaths[id]);
  const base=CATALOG.find(part=>part.id===save.garage[car].paint)?.color??STOCK[car];
  return drawing(patternPaths[id],base,save.livery[car].accent);
}
// trying: the id of a look that is not owned yet, shown on the car before it is bought.
export function exteriorRoom(save,group,trying=null,notice='',wheelImages=null){
  let heading,body,footer='';
  if(group==='number'){
    const {number}=save.livery[save.car];
    heading='<h2>번호</h2><small>0–99</small>';
    body=`<div class="look-number"><button data-action="adjust" data-value="-1" aria-label="번호 줄이기">−</button><input type="text" inputmode="numeric" pattern="[0-9]{1,2}" maxlength="2" aria-label="차 번호" placeholder="없음" value="${number??''}"><button data-action="adjust" data-value="1" aria-label="번호 늘리기">＋</button></div>`;
    if(VEHICLES[save.car].plain)footer='<button data-action="clear-number">번호 없애기</button>';
  }else{
    const options=lookOptions(save,group);
    const shown=options.find(option=>option.id===trying)??options.find(option=>option.worn)??options[0];
    heading=`<h2>${shown.name}</h2>${shown.worn?'':'<small>미리 보는 중</small>'}`;
    body=`<div class="look-options" aria-label="${LOOKS[group]} 고르기">${options.map(option=>
      `<button class="look" data-action="look" data-value="${option.id}" aria-label="${optionName(option)}" aria-pressed="${option===shown}" title="${option.name}">${sample(save,group,option,wheelImages)}${optionMark(option)}</button>`).join('')}</div>`;
    footer=orderButton(shown,save.coins,{worn:'사용 중',wear:'사용',wearAction:'look',buyAction:'buy-look'});
  }
  return `<div class="tuning-grid"><div class="tuning-vehicle"><div data-stage-slot></div>${categoryTabs('외관 항목','look-group',LOOKS,lookIcons,group)}</div>
    <section class="parts panel look-panel" data-group="${group}"><div class="look-heading">${heading}</div>${body}
    <div class="order-footer">${notice?`<small class="notice">${notice}</small>`:''}${footer}</div></section></div>`;
}
