import {COLORS,PATTERNS,STICKERS,STOCK} from './customization.mjs?v=garage-coupes-1';
import {drawing,patternPaths,stickerPaths} from './graphics.mjs?v=garage-coupes-1';
import {CATALOG} from '../garage-core.mjs?v=garage-coupes-1';

const groups={paint:'바탕색',pattern:'무늬',accent:'무늬 색',number:'번호',sticker:'스티커'};
function option(action,value,label,sample,active){
  return `<button data-action="${action}" data-value="${value}" aria-label="${label}" aria-pressed="${active}" title="${label}">${sample}</button>`;
}
const swatch=color=>`<i class="swatch" style="--sample:${color}"></i>`;
export function customRoom(save,group){
  const car=save.car,look=save.livery[car],paint=save.garage[car].paint;
  const base=CATALOG.find(p=>p.id===paint)?.color??STOCK[car];
  let choices,label;
  if(group==='number'){
    choices=`<div class="decal-number"><button data-action="adjust" data-value="-1" aria-label="번호 줄이기">−</button><input type="text" inputmode="numeric" pattern="[0-9]{1,2}" maxlength="2" aria-label="차 번호" value="${look.number}"><button data-action="adjust" data-value="1" aria-label="번호 늘리기">＋</button></div>`;
    label='0–99';
  }else if(group==='paint'){
    const paints=CATALOG.filter(p=>p.category==='paint'&&save.owned.includes(p.id));
    choices=paints.map(p=>option('base',p.id,p.name,swatch(p.color??STOCK[car]),p.id===paint)).join('')+
      '<button data-action="screen" data-value="tuning">도색 상점</button>';
    label=paints.find(p=>p.id===paint)?.name;
  }else{
    const options=group==='pattern'?PATTERNS:group==='accent'?COLORS:STICKERS;
    choices=Object.entries(options).map(([id,name])=>{
      const sample=group==='pattern'?drawing(patternPaths[id],base,look.accent):group==='accent'?swatch(id):drawing(stickerPaths[id]);
      return option('decal',id,name,sample,look[group]===id);
    }).join('');
    label=options[look[group]];
  }
  return `<div class="tuning-grid custom-grid"><div class="tuning-vehicle"><div data-stage-slot></div><nav class="decal-tabs" aria-label="꾸밈 항목">${Object.entries(groups).map(([id,name])=>option('decal-group',id,name,name,id===group)).join('')}</nav></div>
    <section class="parts panel"><h2>${groups[group]}</h2><div class="decal-options">${choices}</div><small>${label}</small></section></div>`;
}
