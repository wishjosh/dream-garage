import {COLORS,PATTERNS,STICKERS,SWATCH,WINGS,cosmeticPrice,hasCosmetic} from './customization.mjs?v=songdo-garden-1';
import {drawing,patternPaths} from './graphics.mjs?v=marina-cups-1';
import {CATALOG} from '../garage-core.mjs?v=songdo-garden-1';
import {ALL_CUPS as CUPS} from '../race-cups.mjs?v=songdo-garden-1';
import {markPanel} from '../studies/garage-mech/garage-marks.mjs?v=songdo-garden-1';
import {icon} from '../studies/garage-mech/garage-icons.mjs?v=marina-cups-1';
import {hasStyle, styleChoice, styleNames} from './style-options.mjs?v=marina-cups-1';

// Everything that changes how the car looks, in one room. Paint and wheels are catalogue parts.
export const LOOKS={paint:'색',pattern:'무늬',accent:'무늬 색',wheels:'휠',wheelShape:'휠',wing:'날개',number:'번호',sticker:'스티커',splitter:'앞',exhaust:'뒤쪽',height:'높이',glass:'유리'};
const lookIcons={paint:'paint',pattern:'pattern',accent:'palette',wheels:'wheel',wheelShape:'wheel',wing:'wing',number:'number',sticker:'sticker',
  splitter:'splitter',exhaust:'exhaust',diffuser:'diffuser',stopLamp:'stopLamp',height:'height',glass:'glass'};
const sections={paint:'색칠',marks:'붙이기',parts:'부품'};
const sectionIcons={paint:'palette',marks:'sticker',parts:'tune'};
const groups={paint:['paint','pattern','accent','glass'],marks:['number','sticker'],parts:['wheelShape','wing','splitter','exhaust','height']};
const rear={exhaust:'배기구',diffuser:'디퓨저',stopLamp:'제동등'};
const sectionOf=group=>Object.hasOwn(rear,group)?'parts':Object.keys(groups).find(section=>groups[section].includes(group==='wheels'?'wheelShape':group));
export const firstLook=(section,car)=>section==='parts'&&!hasStyle(car)?'wheels':groups[section]?.[0];
export const fittedLook=group=>group==='wheels'||group==='wing'||Boolean(styleNames(group));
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
  if(styleNames(group))return styleChoice(group,save.livery[save.car][group]);
  return isPart(group)?save.garage[save.car][group]:save.livery[save.car][group];
}
export function lookOptions(save,group){
  const worn=wornLook(save,group);
  if(isPart(group))return CATALOG.filter(part=>part.category===group&&(!part.earnedOnly||save.owned.includes(part.id)))
    .map(({id,name,price,cup,color})=>({id,name,price,cup,color,owned:save.owned.includes(id),worn:id===worn}));
  const names={pattern:PATTERNS,accent:COLORS,sticker:STICKERS,wing:WINGS[save.car]}[group]??(hasStyle(save.car)?styleNames(group):undefined)??{};
  return Object.entries(names).map(([id,name])=>({id,name,price:cosmeticPrice(group,id),owned:hasCosmetic(save,group,id),worn:id===worn}));
}
const swatch=color=>`<i class="swatch" style="--sample:${color}"></i>`;
function sample(save,group,{id,color},partImages){
  const car=save.car;
  if(group==='paint')return swatch(color??SWATCH[car]);
  if(group==='accent')return swatch(id);
  if(fittedLook(group)) {
    const image=partImages?.[id];
    return image?`<img class="fitted-part" alt="" src="${image}">`:'';
  }
  const base=CATALOG.find(part=>part.id===save.garage[car].paint)?.color??SWATCH[car];
  return drawing(patternPaths[id],base,save.livery[car].accent);
}
// trying: the id of a look that is not owned yet, shown on the car before it is bought.
export function exteriorRoom(save,group,trying=null,notice='',partImages=null,spot=null){
  const section=sectionOf(group)??'paint';
  const keys=hasStyle(save.car)?groups[section]:groups[section].filter(key=>!styleNames(key)||key==='wheelShape')
    .map(key=>key==='wheelShape'?'wheels':key);
  const entries=Object.fromEntries(keys.map(key=>[key,LOOKS[key]]));
  const vehicle=`<div class="tuning-vehicle"><div data-stage-slot></div><div class="look-navigation">
    ${categoryTabs('외관 묶음','look-section',sections,sectionIcons,section)}
    ${categoryTabs('외관 항목','look-group',entries,lookIcons,group==='wheels'&&hasStyle(save.car)?'wheelShape':Object.hasOwn(rear,group)?'exhaust':group)}
    </div></div>`;
  if(group==='number' || group==='sticker'){
    return `<div class="tuning-grid">${vehicle}${markPanel(save,group,spot,trying,notice,orderButton)}</div>`;
  }
  const options=lookOptions(save,group);
  const shown=options.find(option=>option.id===trying)??options.find(option=>option.worn)??options[0];
  const heading=`<h2>${shown.name}</h2>${shown.worn?'':'<small>미리 보는 중</small>'}`;
  const wheelTabs=(group==='wheelShape'||group==='wheels')&&hasStyle(save.car)
    ? categoryTabs('휠 모양과 색','wheel-view',{wheelShape:'모양',wheels:'색'},lookIcons,group) : '';
  const rearTabs=Object.hasOwn(rear,group)?categoryTabs('뒤쪽 부품','look-group',rear,lookIcons,group):'';
  const body=`<div class="look-options" aria-label="${rear[group]??LOOKS[group]} 고르기">${options.map(option=>
    `<button class="look" data-action="look" data-value="${option.id}" aria-label="${optionName(option)}" aria-pressed="${option===shown}" title="${option.name}">${sample(save,group,option,partImages)}${fittedLook(group)?`<span class="fitted-name">${option.name.replace(/ 휠$/,'')}</span>`:''}${optionMark(option)}</button>`).join('')}</div>`;
  const footer=orderButton(shown,save.coins,{worn:'사용 중',wear:'사용',wearAction:'look',buyAction:'buy-look'});
  return `<div class="tuning-grid">${vehicle}
    <section class="parts panel look-panel" data-group="${group}"${fittedLook(group)?' data-fitted':''}>${wheelTabs}${rearTabs}<div class="look-heading">${heading}</div>${body}
    <div class="order-footer">${notice?`<small class="notice">${notice}</small>`:''}${footer}</div></section></div>`;
}
