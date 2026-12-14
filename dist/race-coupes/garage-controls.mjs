import {COLORS,PATTERNS,STICKERS,STOCK,WINGS,cosmeticPrice,hasCosmetic} from './customization.mjs?v=economy-2';
import {drawing,patternPaths,stickerPaths} from './graphics.mjs?v=garage-coupes-1';
import {CATALOG} from '../garage-core.mjs?v=real-speed-1';
import {icon} from '../studies/garage-mech/garage-icons.mjs?v=garage-c-1';

const groups={paint:'바탕색',pattern:'무늬',accent:'무늬 색',number:'번호',sticker:'스티커',wing:'날개'};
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
function option(action,value,label,sample,active,locked=false){
  return `<button data-action="${action}" data-value="${value}" aria-label="${label}${locked?' · 잠김':''}" aria-pressed="${active}" title="${label}">${sample}${locked?`<span class="badge">${icon('lock')}</span>`:''}</button>`;
}
function footer(save,group,trying,label,notice){
  const note=notice?`<small class="notice">${notice}</small>`:'';
  if(!trying)return `<div class="order-footer"><small>${label}</small>${note}</div>`;
  const price=cosmeticPrice(group,trying),missing=price-save.coins;
  return `<div class="order-footer"><small>${label} · 미리 보는 중</small>${note}<button class="primary order-action" data-action="buy-decal"${missing>0?' disabled':''}>${missing>0?icon('lock')+' '+cash(missing)+' 부족':cash(price)+' · 구매'}</button></div>`;
}
const swatch=color=>`<i class="swatch" style="--sample:${color}"></i>`;
// preview: a paid option being tried on before it is bought, {group, value}.
export function customRoom(save,group,preview=null,notice=''){
  const car=save.car,paint=save.garage[car].paint;
  const trying=preview?.group===group?preview.value:null;
  const look=trying?{...save.livery[car],[group]:trying}:save.livery[car];
  const locked=id=>!hasCosmetic(save,group,id);
  const base=CATALOG.find(p=>p.id===paint)?.color??STOCK[car];
  let choices,label;
  if(group==='number'){
    choices=`<div class="decal-number"><button data-action="adjust" data-value="-1" aria-label="번호 줄이기">−</button><input type="text" inputmode="numeric" pattern="[0-9]{1,2}" maxlength="2" aria-label="차 번호" value="${look.number}"><button data-action="adjust" data-value="1" aria-label="번호 늘리기">＋</button></div>`;
    label='0–99';
  }else if(group==='wing'){
    const wings=WINGS[car];
    choices=Object.entries(wings).map(([id,name])=>option('decal',id,name,wingOption(id),look.wing===id,locked(id))).join('');
    label=wings[look.wing];
  }else if(group==='paint'){
    const paints=CATALOG.filter(p=>p.category==='paint'&&save.owned.includes(p.id));
    choices=paints.map(p=>option('base',p.id,p.name,swatch(p.color??STOCK[car]),p.id===paint)).join('')+
      '<button data-action="screen" data-value="tuning">도색 상점</button>';
    label=paints.find(p=>p.id===paint)?.name;
  }else{
    const options=group==='pattern'?PATTERNS:group==='accent'?COLORS:STICKERS;
    choices=Object.entries(options).map(([id,name])=>{
      const sample=group==='pattern'?drawing(patternPaths[id],base,look.accent):group==='accent'?swatch(id):drawing(stickerPaths[id]);
      return option('decal',id,name,sample,look[group]===id,locked(id));
    }).join('');
    label=options[look[group]];
  }
  return `<div class="tuning-grid custom-grid"><div class="tuning-vehicle"><div data-stage-slot></div><nav class="decal-tabs" aria-label="꾸밈 항목">${Object.entries(groups).map(([id,name])=>option('decal-group',id,name,name,id===group)).join('')}</nav></div>
    <section class="parts panel"><h2>${groups[group]}</h2><div class="decal-options">${choices}</div>${footer(save,group,trying,label,notice)}</section></div>`;
}
