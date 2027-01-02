import {icon} from './garage-icons.mjs?v=marina-cups-1';
import {raceCourse} from '../../race-courses.mjs?v=songdo-garden-1';
import {CAR_NAMES} from '../../vehicle-presentation.mjs?v=songdo-garden-1';
import {LEVELS} from '../../opponent-difficulty.mjs?v=pro-spread-1';

// Label anchors keep touch targets separate from the location dots.
export const regions=[
 ['asia','아시아',102,42,['songdoBay',126.64,37.39],['singapore',103.86,1.29]],
 ['europe','유럽',14,60,['utrecht',5.12,52.09],['innsbruck',11.4,47.26]],
 ['north','북미',-111,53,['vegas',-115.17,36.12],['vancouver',-123.12,49.28]],
 ['south','남미',-72,-15,['rio',-43.18,-22.9],['valparaiso',-71.62,-33.05]],
 ['africa','아프리카',14,5,['capeTown',18.42,-33.92],['marrakech',-8,31.63]],
 ['pacific','오세아니아',135,-19,['sydney',151.21,-33.86],['queenstown',168.66,-45.03]]
];
export const regionFor=key=>regions.find(r=>r[4][0]===key||r[5][0]===key);
export const courseArt=(dir,key)=>dir+key+'.webp?v=course-art-1';
const photo=(dir,k)=>courseArt(dir,'circuits/'+k);
export const dragVenue=long=>long
 ? {art:'runway',name:'공항 활주로',distance:'1 km',details:'노을 · 1 km · 8단'}
 : {art:'straight',name:'항구 도시',distance:'475 m',details:'비 오는 밤 · 475 m · 6단'};
const button=(a,v,body,cls='',attrs='')=>`<button type="button" class="${cls}" data-action="${a}" data-value="${v}" ${attrs}>${body}</button>`;
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('dream-garage:world:'+key))??fallback}catch{return fallback}};
const write=(key,value)=>{try{localStorage.setItem('dream-garage:world:'+key,JSON.stringify(value));return true}catch{return false}};
export function runwaySelected(strip){
 if(strip==='harbor'||strip==='runway')return strip==='runway';
 return read('strip','harbor')==='runway';
}
export function rememberStrip(long){write('strip',long?'runway':'harbor')}
export function favorites(){
 const keys=read('stars',[]);
 return Array.isArray(keys)?[...new Set(keys.filter(k=>regionFor(k)))]:[];
}
export function toggleStar(key){
 const keys=favorites();
 return !!regionFor(key)&&write('stars',keys.includes(key)?keys.filter(k=>k!==key):[key,...keys]);
}
export function rememberCity(key,style){
 if(regionFor(key))write('last',{key,style});
}
export function recentCity(){
 const last=read('last',{});
 return regionFor(last.key)?{key:last.key,style:last.style==='boost'?'boost':'normal'}:null;
}
const title=k=>k==='songdoBay'?'송도':raceCourse(k).shortName;
const statCache=new Map();
// On a resampled lap count sustained changes of heading. Merge adjacent pieces of the same bend.
export function cityStats(key){
 if(statCache.has(key))return statCache.get(key);
 const t=raceCourse(key).create(),f=t.frames,n=f.length,step=t.length/n;
 const ys=f.map(p=>p.y),low=Math.min(...ys),high=Math.max(...ys),rise=high-low;
 const profile=Array.from({length:121},(_,i)=>{
  const y=ys[Math.floor(i*n/120)%n];return i+','+(31-28*(y-low)/Math.max(1,rise)).toFixed(2);
 }).join(' ');
 const w=Math.max(1,Math.round(14/step)),heading=i=>Math.atan2(f[(i+2*n)%n].tx,f[(i+2*n)%n].tz);
 const change=i=>{const a=heading(i+w)-heading(i-w);return Math.atan2(Math.sin(a),Math.cos(a))};
 let turns=0,prev=0,space=1e3;
 for(let i=-n;i<n;i++){
  const a=change(i);
  if(Math.abs(a)<.34){space+=step;continue}
  if(i>=0&&(space>28||Math.sign(a)!==prev))turns++;
  prev=Math.sign(a);space=0;
 }
 const result={profile,rise:rise.toFixed(1),turns,km:(t.length/1000).toFixed(2)};
 statCache.set(key,result);return result;
}

export function lobby({save,course},dir,long=false){
 const venue=dragVenue(long);
 const last=recentCity(),key=last?.key??(regionFor(course)?course:'queenstown');
 const tile=(value,name,symbol,src='',extra='')=>button('screen',value,
  (src?`<img src="${courseArt(dir,src)}" alt="">`:'')+`<span>${icon(symbol,true)}<strong>${name}</strong></span>${extra}`,'destination d-'+value);
 const utility=(key,label)=>button('screen',key,
  `<span><img src="${dir}lobby-${key}.webp" alt=""><strong>${label}</strong></span>`,'destination utility d-'+key);
 const cycle=dir=>button('cycle',dir,icon(dir),'round','aria-label="'+(dir==='prev'?'이전 차량':'다음 차량')+'"');
 return `<div class="lobby-layout">
 <section class="lobby-car">
  <div class="car-plinth"><div data-stage-slot></div></div>
  <div class="car-choice">${cycle('prev')}${button('screen','cars',CAR_NAMES[save.car],'pick-car')}${cycle('next')}</div>
 </section>
 <nav class="destinations">
  ${tile('atlas','세계 서킷','flag','circuits/queenstown','<small>6개 대륙 · 12개 도시</small>')}
  ${tile('cups','컵 대회','trophy','circuits/singapore')}
  ${tile('drag','직선 경주','next',venue.art,`<small>${venue.distance}</small>`)}
  ${utility('practice','연습장')}
  ${utility('home','내 차고')}
  ${utility('records','기록실')}
 </nav>
 <div class="quick-drive"><div><small>${last?'최근 서킷':'추천 서킷'}</small><strong>${title(key)}</strong></div>
 ${button('quick',key,'<span>바로 출전</span> '+icon('arrow',true),'primary')}</div></div>`;
}
const point=(lon,lat)=>[(lon+180)/360*100,(84-lat)/146*100];
const pos=(x,y)=>`style="left:${x}%;top:${y}%"`;
const marks=(r)=>r.slice(4).map(([,x,y])=>`<i class="city-dot" ${pos(...point(x,y))}></i>`).join('');
function chart(dir,selected){
 const [x,y]=selected?point((selected[4][1]+selected[5][1])/2,(selected[4][2]+selected[5][2])/2):[50,50];
 const zoom=selected?Math.min(10,98/(Math.abs(selected[4][2]-selected[5][2])+8),200/(Math.abs(selected[4][1]-selected[5][1])+8)):1;
 return `<div class="chart-window"><div class="land" style="--scale:${zoom};--panX:${(50-x)*zoom}%;--panY:${(50-y)*zoom}%">
 <img alt="" src="${dir}continents.svg">${(selected?[selected]:regions).map(marks).join('')}</div>
 ${selected?selected.slice(4).map(([k,lon,lat],i)=>{
 const [u,v]=point(lon,lat);
 return button('course',k,String(i+1),'city-number',pos(50+(u-x)*zoom,50+(v-y)*zoom)+' aria-label="'+title(k)+'"')
 }).join(''):regions.map(([id,label,lon,lat])=>button('region',id,label,'map-label',pos(...point(lon,lat)))).join('')}
 </div>`;
}
const star=(key,keys)=>button('favorite',key,keys.includes(key)?'★':'☆','star-toggle',`aria-pressed="${keys.includes(key)}" aria-label="즐겨찾기"`);
export function atlas(dir,selected,card){
 const keys=favorites(),last=recentCity();
 if(selected)return `<div class="area-view"><div class="area-map">${chart(dir,selected)}</div>
 <div class="city-choices">${selected.slice(4).map(([k],i)=>{
  const c=card(raceCourse(k),'normal');
  return `<div class="city-option">${button('course',k,`<img src="${photo(dir,k)}" alt=""><span class="map">${c.diagram}</span><span class="city-text"><b>${i+1}</b><strong>${title(k)}</strong><small>${c.km} km</small></span>`,'place-card')}${star(k,keys)}</div>`;
 }).join('')}</div></div>`;
 const quick=(k,lead)=>button('course',k,`<em>${lead}</em> <span>${title(k)}</span>`,'shortcut');
 return `<div class="atlas-layout">
 <div class="world-chart">${chart(dir)}</div>
 <div class="region-list">${regions.map(([id,label,,,a,b])=>button('region',id,`<strong>${label}</strong><small><span>${title(a[0])}</span> · <span>${title(b[0])}</span></small>`)).join('')}</div>
 <nav class="shortcuts">${last?quick(last.key,keys.includes(last.key)?'★ <span>최근</span>':'최근'):''}${keys.length?keys.filter(k=>k!==last?.key).map(k=>quick(k,'★')).join(''):'<small>☆ 도시를 즐겨찾기에 추가해 보세요</small>'}</nav>
 </div>`;
}
export function cityPage({save,course,difficulty,style},dir,card,record){
 const c=card(raceCourse(course),style),data=cityStats(course);
 const row=(act,items,current)=>`<div class="level-strip">${Object.entries(items).map(([key,label])=>button(act,key,label,'','aria-pressed="'+(key===current)+'"')).join('')}</div>`;
 return `<div class="city-layout">
 <div class="city-photo"><img src="${photo(dir,course)}" alt="">${star(course,favorites())}
 <span class="map">${c.diagram}</span><div><h2>${c.shortName}</h2><span>${c.focus}</span></div></div>
 <section class="track-info"><div class="track-numbers">
 <div><small>거리</small><strong>${data.km} km</strong></div>
 <div><small>주요 코너</small><strong>${data.turns}</strong></div>
 <div><small>고저차</small><strong>${data.rise} m</strong></div></div>
 <svg class="profile" viewBox="0 0 120 35" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,35 ${data.profile} 120,35"/><polyline points="${data.profile}"/></svg>
 <div class="record-time">${icon('chart')}<span>${record(c.record)}</span></div>
 ${button('screen','cars',`<span>${CAR_NAMES[save.car]}</span>${icon('next')}`,'city-car')}</section>
 <div class="city-controls">${row('style',{normal:'일반',boost:'드리프트'},style)}
 ${row('difficulty',Object.fromEntries(Object.entries(LEVELS).map(([k,v])=>[k,v.name])),difficulty)}
 ${button('start','', '출전 '+icon('arrow',true),'primary')}</div></div>`;
}
