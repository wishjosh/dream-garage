import {COLORS,PATTERNS,STICKERS,STOCK,WINGS,cosmeticPrice,hasCosmetic} from './customization.mjs?v=garage-closeup-1';
import {drawing,patternPaths,stickerPaths} from './graphics.mjs?v=garage-coupes-1';
import {CATALOG} from '../garage-core.mjs?v=garage-closeup-1';
import {CUPS} from '../race-cups.mjs?v=garage-closeup-1';
import {icon} from '../studies/garage-mech/garage-icons.mjs?v=looks-performance-1';

// Everything that changes how the car looks, in one room. Paint and wheels are catalogue parts.
export const LOOKS={paint:'색',pattern:'무늬',accent:'무늬 색',wheels:'휠',wing:'날개',number:'번호',sticker:'스티커'};
const lookIcons={paint:'paint',pattern:'pattern',accent:'palette',wheels:'wheel',wing:'wing',number:'number',sticker:'sticker'};
export const isPart=group=>group==='paint'||group==='wheels';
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
function sample(save,group,{id,color},partImages){
  const car=save.car;
  if(group==='paint')return swatch(color??STOCK[car]);
  if(group==='accent')return swatch(id);
  if(group==='wheels'||group==='wing') {
    const image=partImages?.[id];
    return image?`<img class="fitted-part" alt="" src="${image}">`:'';
  }
  if(group==='sticker')return drawing(stickerPaths[id]);
  const base=CATALOG.find(part=>part.id===save.garage[car].paint)?.color??STOCK[car];
  return drawing(patternPaths[id],base,save.livery[car].accent);
}
// trying: the id of a look that is not owned yet, shown on the car before it is bought.
export function exteriorRoom(save,group,trying=null,notice='',partImages=null){
  let heading,body,footer='';
  if(group==='number'){
    const {number}=save.livery[save.car];
    heading='<h2>번호</h2><small>0–99</small>';
    body=`<div class="look-number"><button data-action="adjust" data-value="-1" aria-label="번호 줄이기">−</button><input type="text" inputmode="numeric" pattern="[0-9]{1,2}" maxlength="2" aria-label="차 번호" placeholder="없음" value="${number??''}"><button data-action="adjust" data-value="1" aria-label="번호 늘리기">＋</button></div>`;
    footer='<button data-action="clear-number">번호 없애기</button>';
  }else{
    const options=lookOptions(save,group);
    const shown=options.find(option=>option.id===trying)??options.find(option=>option.worn)??options[0];
    heading=`<h2>${shown.name}</h2>${shown.worn?'':'<small>미리 보는 중</small>'}`;
    body=`<div class="look-options" aria-label="${LOOKS[group]} 고르기">${options.map(option=>
      `<button class="look" data-action="look" data-value="${option.id}" aria-label="${optionName(option)}" aria-pressed="${option===shown}" title="${option.name}">${sample(save,group,option,partImages)}${group==='wing'||group==='wheels'?`<span class="fitted-name">${option.name.replace(/ 휠$/,'')}</span>`:''}${optionMark(option)}</button>`).join('')}</div>`;
    footer=orderButton(shown,save.coins,{worn:'사용 중',wear:'사용',wearAction:'look',buyAction:'buy-look'});
  }
  return `<div class="tuning-grid"><div class="tuning-vehicle"><div data-stage-slot></div>${categoryTabs('외관 항목','look-group',LOOKS,lookIcons,group)}</div>
    <section class="parts panel look-panel" data-group="${group}"><div class="look-heading">${heading}</div>${body}
    <div class="order-footer">${notice?`<small class="notice">${notice}</small>`:''}${footer}</div></section></div>`;
}
