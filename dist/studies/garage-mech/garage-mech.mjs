import {courseArt,dragVenue,runwaySelected,rememberStrip,atlas,lobby,cityPage,regions,regionFor,toggleStar,recentCity} from './world-lobby.mjs?v=songdo-garden-1';
import {damagedPlaces,PLACES} from '../../car-service.mjs?v=canyon-impact-1';
import {ASSET_VERSION,VEHICLES,TOURNAMENTS,tournamentOf} from '../../race-coupes/catalog.mjs?v=songdo-garden-1';
import {bindPress} from '../../tap-feedback.mjs?v=pedal-lamp-1';
import {CAR_TRAITS, CATALOG, CATEGORIES, itemById} from '../../garage-core.mjs?v=songdo-garden-1';
import {DRIFT_PROFILES} from '../../drift-profiles.mjs?v=marina-cups-1';
import {ALL_CUPS as CUPS,calendarFor,cupGridOrder,qualifyingField, nextCupRound,canEnterCup} from '../../race-cups.mjs?v=songdo-garden-1';
import {MEDAL_LEVELS, MEDAL_TARGETS, medalTargets,medalsFor,medalLevel} from '../../course-medals.mjs?v=songdo-garden-1';
import {LEVELS} from '../../opponent-difficulty.mjs?v=pro-spread-1';
import {colors,dragOptions,optionKeys} from '../../drag/drag-options.mjs?v=songdo-garden-1';
import {STRAIGHT_PRIZES,DRAG_LEVELS,dragLabel} from '../../drag/straight-prizes.mjs?v=songdo-garden-1';
import {PRACTICE,offersStyle, raceCourse, RACE_STYLES, recordIdOf, WORLD_TOUR} from '../../race-courses.mjs?v=songdo-garden-1';
import {courseDiagram} from '../../race-hud.mjs?v=marina-cups-1';
import {partDrawing} from './part-drawings.mjs?v=marina-cups-1';
import {icon} from './garage-icons.mjs?v=marina-cups-1';
import {CAR_NAMES} from '../../vehicle-presentation.mjs?v=songdo-garden-1';
import {createPreviewSession} from '../../garage-preview-core.mjs?v=songdo-garden-1';
import {bindPinch,STEP} from './garage-zoom.mjs?v=english-1';
import {bindDragRotation} from '../garage-preview/drag-rotation.mjs';
import {washRemaining, WASH_FINISH} from './garage-wash.mjs?v=canyon-impact-1';

import {CAR_PRICES, COUPES, STOCK, SWATCH, hasCar, hasCosmetic} from '../../race-coupes/customization.mjs?v=songdo-garden-1';
import {placePrize} from '../../race-core.mjs?v=marina-cups-1';
import {markFit, markName, marksForLook, setMark} from '../../race-coupes/mark-spots.mjs?v=english-1';
import {categoryTabs, exteriorRoom, firstLook, fittedLook, isPart, optionMark, optionName, orderButton} from '../../race-coupes/garage-controls.mjs?v=songdo-garden-1';

const traitNames = {maxSpeed:'속도', force:'가속', grip:'접지',brake:'제동'};
const screens = {lobby:'메인 메뉴',atlas:'세계 서킷',region:'세계 서킷',city:'경주 설정',home: '차고', cars: '차 고르기', 'car-detail': '차 보기', exterior: '외관', performance: '성능', setup: '경주 설정', cups: '컵 대회', records: '기록', repair: '수리', wash: '손 세차'};
const cash = value => value.toLocaleString('ko-KR') + ' C';
const pressed = active => `aria-pressed="${active}"`;
const badge = name => `<span class="badge">${icon(name)}</span>`;
const go = (screen, content, style = '', extra = '') => `<button type="button" class="${style}" data-action="screen" data-value="${screen}" ${extra}>${content}</button>`;
const startButton = () => `<button type="button" class="primary start" data-action="start">출전 ${icon('arrow', true)}</button>`;
const bar = (n, total) => `<span class="bar" aria-hidden="true"><i style="width:${100 * n / total}%"></i></span>`;
const drawnCourses = new Map();
function drawn(course) {
  if (!drawnCourses.has(course.key)) {
    const track = course.create();
    drawnCourses.set(course.key, {diagram: courseDiagram(track), km: (track.length / 1000).toFixed(2)});
  }
  return drawnCourses.get(course.key);
}
const courseCard = (course,style) => ({...course, ...drawn(course), record: recordIdOf(course, style),
  shortName:PRACTICE[course.key]?.name??course.shortName});
const courses = style => RACE_STYLES[style].courses.map(course => courseCard(course,style));
// Archive old times and medals on Records. The home progress bar counts reachable targets.
const activeMedals=Object.entries(RACE_STYLES).flatMap(([style,series])=>series.courses
 .filter(c=>PRACTICE[c.key]).map(c=>recordIdOf(c,style))).filter(id=>Object.hasOwn(MEDAL_TARGETS,id));
const medalsInAll = MEDAL_LEVELS.length * activeMedals.length;
function cupProgress(save, cup) {
  return save.cups.runs[cup.id]?.rounds.length ?? (save.cups.won.includes(cup.id) ? cup.courses.length : 0);
}
export function serviceControls(save){
  const c=save.conditions?.[save.car];
  if(!c)return '';
  const places=damagedPlaces(c);
  if(!c.wear&&!places.length)return '';
  const wash=c.wear?`<button data-action="wash"><small>먼지 ${Math.ceil(c.wear*100)}%</small>무료 세차</button>`:'<span>깨끗해요</span>';
  const repair=places.length?go('repair',`<small>${places.map(place=>place.name).join('·')} 손상</small>보고 고치기`):'<span>손상 없음</span>';
  return `<div class="service" role="group" aria-label="내 차 상태">${wash}${repair}</div>`;
}
// How badly a place is hit, in the same three steps as its label.
const grade = level => level>=.65 ? 'heavy' : level>=.25 ? 'dent' : 'scratch';
export function repairRoom(save, chosen = null, notice = '') {
  const c=save.conditions[save.car], places=damagedPlaces(c), missing=c.due-save.coins;
  const wash=c.wear?`<button data-action="wash"><small>먼지 ${Math.ceil(c.wear*100)}%</small> 무료 세차</button>`:'';
  const rows=places.map((place,i)=>`<div class="damage-row" data-grade="${grade(place.level)}">
      <button class="damage-place" data-action="place" data-value="${place.side}" ${pressed(place.side===chosen)}>
        <i class="pin-mark" aria-hidden="true">${i+1}</i><span><strong>${place.name}</strong><small>${place.label}</small></span></button>
      <button data-action="repair" data-value="${place.side}" ${place.price>save.coins?'disabled':''} aria-label="${place.name} 고치기 ${cash(place.price)}"><small>고치기</small>${cash(place.price)}</button></div>`).join('');
  return `<div class="tuning-grid repair-grid"><div class="tuning-vehicle"><div data-stage-slot></div>
    <div class="repair-foot">${wash}<small>${places.length?'망가진 곳을 누르면 차가 그쪽으로 돌아요':'원래 빠르기로 달릴 수 있어요'}</small></div></div>
    <section class="parts panel" aria-label="망가진 곳">${places.length?rows:`<div class="mended">${icon('check',true)}<strong>망가진 곳이 없어요</strong></div>`}
    <div class="order-footer">${notice?`<small class="notice">${notice}</small>`:places.length?'<small>고치면 원래 빠르기로 돌아와요</small>':''}
    ${places.length?`<button class="primary" data-action="repair" ${missing>0?'disabled':''}>모두 고치기 ${cash(c.due)}${missing>0?` · ${cash(missing)} 부족`:''}</button>`:go('home','차고로','primary')}</div></section></div>`;
}
function washRoom() {
  return `<div class="wash-grid"><div data-stage-slot></div><section class="panel wash-panel" aria-label="세차">
    <div class="wash-reading"><strong>닦은 만큼</strong><span class="wash-percent">0%</span></div>
    <progress class="wash-progress" max="100" value="0" aria-label="닦은 만큼"></progress>
    <p class="wash-instruction" role="status">흙 자국을 쓱 닦아요</p>
    <div class="wash-turn" aria-label="차 돌리기">
      <button data-action="wash-turn" data-value="-1">${icon('prev')} 왼쪽</button>
      <button data-action="wash-turn" data-value="1">오른쪽 ${icon('next')}</button>
    </div>
    <button class="wash-skip" data-action="wash-all">한 번에 씻기</button>
  </section></div>`;
}

function topbar(screen, save, settings, washReturn, pickerReturn, recordGroup, area, parent) {
  const detail=screen==='cups' ? tournamentOf(save.car).name : screen==='records' ? recordGroup.name : '';
  const home = screen === 'home';
  const title = home
    ? go('cars', `<strong class="car-name">${CAR_NAMES[save.car]}</strong><small>${tournamentOf(save.car).name}</small>`, 'name-link', `aria-label="차량 목록, ${CAR_NAMES[save.car]}" data-car="${save.car}"`)
    : screen==='lobby'?'<img class="wordmark" src="./assets/ui/dream-garage-skid.svg" alt="Dream Garage">'
    : screen==='region'?area[1]:screens[screen] + (detail ? `<small class="screen-detail">${detail}</small>` : '');
  const back = {home:'lobby',atlas:'lobby',region:'atlas',city:'region',setup:'lobby',records:parent,wash:washReturn,cups:parent,cars:pickerReturn,'car-detail':'cars'}[screen] ?? 'home';
  return `${screen==='lobby' ? '' : go(back, icon('prev'), 'round', 'aria-label="뒤로 가기"')}
    <h1 tabindex="-1">${title}</h1>${home?serviceControls(save):''}<span class="head-balance" aria-label="잔액 ${cash(save.coins)}">${icon('coin')}<strong>${cash(save.coins)}</strong></span>
    ${settings ? `<button class="round" data-action="settings" aria-haspopup="dialog" aria-label="설정">${icon('menu',true)}</button>` : ''}`;
}
function home({save, course, difficulty, style}) {
  const race = courses(style).find(c => c.key === course);
  const available=CUPS.filter(c=>canEnterCup(c,save.car));
  const cup = available.find(c => save.cups.runs[c.id]) ?? available.find(c => (c.style??'normal')===style&&!save.cups.won.includes(c.id)&&nextCupRound(save.cups,c.id)) ?? available.filter(c=>(c.style??'normal')===style).at(-1);
  const n = cupProgress(save, cup);
  const medals = activeMedals.reduce((n,id)=>n+(medalsFor(save)[id]??0),0);
  const cycle = (direction, label) => `<button class="round ${direction}" data-action="cycle" data-value="${direction}" aria-label="${label} 차량">${icon(direction)}</button>`;
  const tabs = [['home','home','차고'],['cars','car','차'],['exterior','paint','외관'],['performance','tune','성능'],['setup','flag','경주'],['records','chart','기록']];
  return `<div class="home-grid"><section class="showroom"><div data-stage-slot></div><div class="cycle">${COUPES.filter(car=>hasCar(save,car)).length>1 ? cycle('prev','이전')+cycle('next','다음') : ''}</div></section>
    <div class="overview">${go('setup', `<span class="map">${race.diagram}</span><span><small>다음 경주</small><strong>${race.shortName}</strong>${style === 'boost' ? `<em>${RACE_STYLES.boost.name}</em> ` : ''}<em>${LEVELS[difficulty].name}</em></span>${icon('next')}`, 'card next-race')}
    ${go('cups', `${icon('trophy',true)}<span><small>컵</small><strong>${cup.name}</strong>${bar(n,cup.courses.length)}</span><small>${n} / ${cup.courses.length}</small>`, 'card progress-card',`data-series="${cup.style??'normal'}"`)}
    ${go('records', `${icon('medal',true)}<span><strong>메달</strong>${bar(medals,medalsInAll)}</span><small>${medals} / ${medalsInAll}</small>`, 'card progress-card')}</div>
    <nav class="tabs" aria-label="차고 메뉴">${tabs.map(([page,symbol,label])=>go(page,icon(symbol)+label,'',page==='home'?'aria-current="page"':'')).join('')}</nav>${startButton()}</div>`;
}
// Compare stock specifications on the same scale across all tournaments.
// Top speed is distance per second on the race clock. The other bars show
// engine force, tyre grip and brake force before any parts are fitted.
function traitValue(car,key) {
  const value=CAR_TRAITS[car][key];
  return key==='maxSpeed' ? value/tournamentOf(car).lapFactor : value;
}
const traitRanges=Object.fromEntries(Object.keys(traitNames).map(key=>{
  const values=COUPES.map(id=>traitValue(id,key));
  return [key,[Math.min(...values),Math.max(...values)]];
}));
function carTraits(car) {
  const group=tournamentOf(car),rank=group.cars.indexOf(car)+1;
  return `<span class="car-stats"><span class="car-pace"><small>빠르기</small><b role="img" aria-label="${group.cars.length}단계 중 ${rank}">${'●'.repeat(rank)}${'○'.repeat(group.cars.length-rank)}</b></span>${Object.entries(traitNames).map(([key,name])=>{
    const [low,high]=traitRanges[key];
    const ratio=high===low ? .5 : (traitValue(car,key)-low)/(high-low);
    return `<span class="car-stat"><small>${name}</small>${bar(18+76*ratio,100)}</span>`;
  }).join('')}</span>`;
}
function vehicleImage(car) {
  return VEHICLES[car].thumbnail+'?v='+ASSET_VERSION;
}
const groupHints = {hatch:'작고 날쌘 차',gt:'균형 잡힌 스포츠카',hyper:'가장 빠른 차'};
function paintColor(save, car) {
  return itemById(save.garage[car]?.paint)?.color ?? SWATCH[car];
}
export function vehicleLineup(save, directory='./assets/') {
  return `<div class="car-lineup">${TOURNAMENTS.map(group=>`<section class="car-series"><div class="series-label">
    <h2>${group.name}</h2><small>${groupHints[group.id]}</small></div>${group.cars.filter(id=>COUPES.includes(id)).map(id=>{
      const owned=hasCar(save,id), current=id===save.car;
      return `<button class="vehicle-card" data-action="car" data-value="${id}" data-owned="${owned}" ${current ? 'aria-current="true"' : ''}>
        <img src="${directory}${vehicleImage(id)}" alt="">
        <span class="car-caption"><strong>${CAR_NAMES[id]}</strong><small>
          ${owned ? `<i class="paint-dot" aria-hidden="true" style="--sample:${paintColor(save,id)}"></i>${current ? '타는 중' : '내 차'}` : cash(CAR_PRICES[id])}</small></span>
      </button>`;
    }).join('')}</section>`).join('')}</div>`;
}
export function vehiclePicker(save,notice='',car=save.car,paint=null,confirm=false) {
  const price=CAR_PRICES[car],missing=price-save.coins,owned=hasCar(save,car);
  const colors=CATALOG.filter(item=>item.category==='paint' && (!item.cup || save.owned.includes(item.id)));
  const look=paint??save.garage[car].paint;
  const swatches=colors.map(item=>`<button data-action="try-color" data-value="${item.id}" aria-label="${item.name} 미리 보기"
    aria-current="${look===item.id}" style="--sample:${item.color??SWATCH[car]}"></button>`).join('');
  const action=owned?`<button class="primary" data-action="choose-car" data-value="${car}">이 차 타기</button>`:
    `<span class="car-price">${cash(price)}</span><button class="primary" data-action="buy-car" data-value="${car}" ${missing>0?'disabled':''}>${missing>0?cash(missing)+' 부족':'구매'}</button>`;
  return `<div class="picker"><div data-stage-slot></div>
    <section class="car-info"><h2>${CAR_NAMES[car]}</h2><p class="car-entry">${tournamentOf(car).name}에서 달려요</p><small>${paint?'색 미리 보기':VEHICLES[car].description}</small>${carTraits(car)}
      <div class="samples" aria-label="색 미리 보기">${swatches}</div>
      <div class="car-order">${action}</div></section>
    ${notice?`<p role="status" class="car-message">${notice}</p>`:''}
    ${confirm?`<dialog class="car-confirm"><h2>${CAR_NAMES[car]} 구매</h2><p>${cash(price)}로 살까요?</p>
      <p>구매 후 잔액 ${cash(-missing)}</p>
      <div><button data-action="cancel-car" autofocus>취소</button><button class="primary" data-action="confirm-car" data-value="${car}">구매 확정</button></div></dialog>`:''}</div>`;
}

// Parts that change how the car drives. Paint and wheels belong to the exterior room.
const PERFORMANCE = Object.fromEntries(['engine','tires','brakes'].map(key => [key, CATEGORIES[key]]));
const categoryIcons = {engine:'engine', tires:'tire', brakes:'brake'};
function partState(save, item) {
  return {...item, owned:save.owned.includes(item.id), worn:save.garage[save.car][item.category] === item.id};
}
export function workOrder(save, item) {
  return orderButton(partState(save,item), save.coins, {worn:'장착 중', wear:'장착', wearAction:'equip', buyAction:'buy'});
}
export function performanceRoom(save, group, item, preview, notice = '') {
  const parts = CATALOG.filter(part => part.category === group && (!part.earnedOnly || save.owned.includes(part.id)));
  return `<div class="tuning-grid"><div class="tuning-vehicle"><div data-stage-slot></div>
    ${categoryTabs('성능 항목','category',PERFORMANCE,categoryIcons,group)}</div>
    <section class="parts panel work-order" data-group="${group}">
    <div class="part-heading"><h2>${item.name}</h2><small>${preview.pending ? '미리 보는 중' : '장착 중'}</small></div>
    <div class="part-well">
      <div class="part-picture" tabindex="0" role="img" aria-label="${item.name} · 좌우로 끌거나 화살표 키로 회전">${partDrawing(item.id)}</div>
      <div class="part-demo" role="img" aria-label="장착 부품과 선택 부품의 주행 비교"></div>
    </div>
    <div class="part-grid" aria-label="${CATEGORIES[group]} 고르기">${parts.map(part => {
      const option = partState(save,part);
      return `<button class="part" data-action="part" data-value="${part.id}" ${pressed(item.id===part.id)} aria-label="${optionName(option)}">
        <img class="part-thumb" data-part-image="${part.id}" alt=""><span>${part.name.replace(/ (엔진|타이어|브레이크)$/, '')}</span>${optionMark(option)}</button>`;
    }).join('')}</div>
    <div class="order-footer">${notice ? `<small class="notice" role="status">${notice}</small>` : ''}
    <button class="part-info" data-action="part-details" aria-haspopup="dialog" disabled>자세히</button>${workOrder(save,item)}</div>
    <dialog class="part-detail" aria-labelledby="part-detail-name"><header><h2 id="part-detail-name">${item.name}</h2>
      <form method="dialog"><button aria-label="자세히 닫기" autofocus>닫기</button></form></header>
      <div class="part-detail-body"></div>
    </dialog></section></div>`;
}

function medals(save, id, car=save.car) {
  if(!Object.hasOwn(MEDAL_TARGETS,id))return '';
  const level = medalsFor(save, car)[id] ?? 0;
  return `<span class="medals">${MEDAL_LEVELS.map(({mark,name}, i) =>
    `<span class="${level>i?'earned':''}" role="img" aria-label="${name}메달 ${level>i?'획득':'미획득'}">${mark}</span>`).join('')}</span>`;
}
function best(save, id, group=tournamentOf(save.car)) {
  const times = group.cars.map(car=>save.courseBest[id]?.[car]).filter(Number.isFinite);
  return times.length ? Math.min(...times) : null;
}
function clock(seconds) {
  const ticks = Math.round(seconds*100);
  return `${Math.floor(ticks/6000)}:${(ticks%6000/100).toFixed(2).padStart(5,'0')}`;
}
// The previous release kept the time, but credited the medal to GT.
function earlierBest(save,id,time,car=save.car){
  return medalLevel(id,time,car)>(medalsFor(save,car)[id]??0);
}
export function targetLine(save, id) {
  const time = best(save,id), level = medalsFor(save)[id] ?? 0;
  if(!Object.hasOwn(MEDAL_TARGETS,id))return time===null?'단판 · 긴 직선 끝에서 감속해요':'내 기록 '+clock(time);
  const next = MEDAL_LEVELS[level], target = medalTargets(id,save.car)[level];
  const record = time === null ? '' : `내 기록 ${clock(time)}`;
  if (!next) return record || '금메달 획득';
  if (time === null) return `${next.name}메달 ${clock(target)}`;
  if (earlierBest(save,id,time)) return `이전 기록 ${clock(time)} · 다시 달려 메달에 도전해요`;
  return `${record} · ${next.name}메달까지 ${Math.max(0,time-target).toFixed(2).replace(/0$/,'')}초`;
}
function switchRow(action,values,active){
 return `<div class="level-strip drag-choice">${values.map((label,i)=>`<button data-action="${action}" data-value="${i}" ${pressed(i===active)}>${label}</button>`).join('')}</div>`;
}
function laneCard(directory,options,i){
 const id=options.cars[i];
 return `<div class="lane-card panel">
  <button data-action="lane-car" data-value="${i}"><b>${i+1}P</b><img alt="" src="${directory}${vehicleImage(id)}">
   <strong>‹ <span>${CAR_NAMES[id]}</span> ›</strong></button>
  <div class="duel-paints">${colors.map((paint,n)=>`<button data-action="lane-paint" data-value="${i}-${n}" aria-label="${itemById(paint).name}" ${pressed(options.paint[i]===paint)}><i style="background:${itemById(paint).color??SWATCH[id]}"></i></button>`).join('')}</div>
 </div>`;
}
function straightPage(directory,save,long,options){
 const {duel,level,target,free}=options;
 const key=DRAG_LEVELS[level].key,won=save.straight?.includes(key);
 const {art,name,details}=dragVenue(long);
 const image=courseArt(directory,art);
 const solo=`<section class="courses straight${long?' runway':''}" aria-label="직선 경주">
  <button class="course panel" data-action="straight-race"><img src="${image}" alt="">
   <span class="straight-words"><strong>${name}</strong><small class="place">${details}</small>
   <span class="steps">${icon(won?'check':'coin')}<span>${won?'첫 승 보상 받음':'첫 승 보상'}</span> ${cash(STRAIGHT_PRIZES[key])}</span></span>
  </button></section>`;
 const pair=duel?`<div class="lane-cards">${[0,1].map(i=>laneCard(directory,options,i)).join('')}</div>
 <div class="duel-rules">${switchRow('drag-power',['같은 성능','차량 성능'],Number(free))}${switchRow('drag-wins',['단판','2선승'],target-1)}</div>`:'';
 return `${duel?pair:solo}${duel?'':`<div class="drag-driver"><span>${CAR_NAMES[save.car]}</span>${go('cars','차 바꾸기','change-car')}</div>`}<div class="race-actions drag-actions">
 ${duel?'<small>각자 화면을 반씩 나눠 눌러요</small>':switchRow('drag-level',DRAG_LEVELS.map(dragLabel),level)}
 <button type="button" class="primary start" data-action="straight-race">출전 ${icon('arrow',true)}</button></div></div>`;
}
const cityCircuit = c => Boolean(c.city || c.key === 'queenstown');
function courseGroups(options, group) {
  return `<div class="level-strip collections" role="group" aria-label="코스 종류">${[['cities','세계 도시'],['practice','연습장']].map(([key,label])=>{
    const count=options.filter(c=>cityCircuit(c)===(key==='cities')).length;
    return `<button data-action="collection" data-value="${key}" ${pressed(group===key)}>${label}<b>${count}</b></button>`;
  }).join('')}</div>`;
}
function courseGrid(options, course, group, save, directory, style) {
  const cities = group==='cities';
  const list=options.filter(c=>!group || cityCircuit(c)===cities);
  if(group==='practice')return `<section class="courses" data-group="practice" data-style="${style}" aria-label="연습장">${list.map(c=>
    `<button class="course panel" data-action="course" data-value="${c.key}" ${pressed(c.key===course)}>
      <img alt="" src="${courseArt(directory,'circuits/'+c.key)}">
      <span class="map">${c.diagram}</span><span class="lesson"><strong>${c.shortName}</strong>
      <small>${PRACTICE[c.key].focus}</small><small>${c.km} km ${medals(save,c.record)}</small></span>
      ${c.key===course?badge('check'):''}</button>`).join('')}</section>`;
  return `<section class="courses" data-style="${style}" data-group="${group||'boost'}" aria-label="경주 코스">${list.map(c=>{
    const active=c.key===course;
    const words=cities
      ? `<img alt="" src="${courseArt(directory,'circuits/'+c.key)}"><span class="map">${c.diagram}</span>
        <strong>${c.key==='songdoBay'?'송도':c.key==='rio'?`<span class="full-name">${c.shortName}</span><span class="compact-name">리우</span>`:c.shortName}</strong><small>${c.km} km</small>`
      : `<span class="map">${c.diagram}</span><strong>${c.shortName}</strong><small class="place">${WORLD_TOUR[c.key].place} · ${WORLD_TOUR[c.key].time}</small><span class="course-meta"><small>${c.km} km</small>${medals(save,c.record)}</span>`;
    return `<button class="course panel" data-action="course" data-value="${c.key}" ${pressed(active)}>${words}${active?badge('check'):''}</button>`;
  }).join('')}</section>`;
}
function courseStatus(save,selected,difficulty,group) {
  const city=cityCircuit(selected);
  const label=city && best(save,selected.record)===null ? selected.focus : targetLine(save,selected.record);
  return `<p class="target">${group?`<strong class="picked">${icon('flag')}${selected.shortName}</strong>`:icon('medal')}<span class="goal">${label}</span><span class="prize-hint">${icon('coin')}1위 상금 ${cash(placePrize(1,difficulty))}</span></p>`;
}
function setupPage({save, course, difficulty, style}, directory, straight, collection, long, dragSetup) {
  const options = courses(style), selected = options.find(c => c.key === course);
  const group=straight?null:collection??(PRACTICE[course]?'practice':'cities');
  const picked=group==='practice'?Boolean(PRACTICE[course]):cityCircuit(selected);
  const available=options.filter(c=>cityCircuit(c)||PRACTICE[c.key]);
  // Drift Park always opens with drift controls, even from the normal tab.
  if(style==='normal')available.push(courseCard(raceCourse('park'),'boost'));
  return `<div class="setup-grid${group?' browse':straight?' drag-setup':''}"><div class="race-style">
    ${straight?switchRow('drag-mode',['혼자','2인 대결'],Number(dragSetup.duel)):`<div class="entry-car panel"><img src="${directory}${vehicleImage(save.car)}" alt="">
      <div><strong>${tournamentOf(save.car).name}</strong><small>${CAR_NAMES[save.car]}로 나가요</small></div>
      ${go('cars','차 바꾸기','change-car')}</div>`}
    <div class="level-strip" role="group" aria-label="경주 방식">${Object.entries(RACE_STYLES).map(([key,{name}])=>
      `<button data-action="style" data-value="${key}" ${pressed(!straight && key===style)}>${!straight && key===style?icon('check'):''}${name}</button>`).join('')}${straight === undefined ? '' :
      `<button data-action="straight" ${pressed(straight)}>${straight?icon('check'):''}직선</button>`}</div>
      ${straight ? `<div class="level-strip collections" role="group" aria-label="거리">
        <button data-action="distance" data-value="harbor" ${pressed(!long)}>475 m</button>
        <button data-action="distance" data-value="runway" ${pressed(long)}>1 km</button></div>` : group ? courseGroups(available,group) : ''}
      ${style === 'boost' && !straight ? '<button class="guide-link" data-action="drift-guide">드리프트 방법</button>' : ''}</div>
    ${straight ? straightPage(directory,save,long,dragSetup) : `    ${courseGrid(available,course,group,save,directory,style)}
    ${picked?courseStatus(save,selected,difficulty,group):'<p class="target pick-hint">달릴 코스를 골라요.</p>'}
    <div class="race-actions"><div class="level-strip" role="group" aria-label="상대차 난이도">${Object.entries(LEVELS).map(([key,level])=>
      `<button data-action="difficulty" data-value="${key}" ${pressed(key===difficulty)}>${key===difficulty?icon('check'):''}${level.name}</button>`).join('')}</div>
    ${go('cups',icon('trophy')+'컵 대회','cup-link')}${group==='practice'&&PRACTICE[course]?'<button class="solo" data-action="solo">혼자 연습</button>':''}${picked?startButton():'<button class="primary start" disabled>출전</button>'}</div></div>`}`;
}
function itinerary(cup,run){
  const order=calendarFor(cup,run);
  return `<ol class="itinerary">${order.map((key,i)=>`<li ${run&&i===run.rounds.length?'aria-current="step"':''}>${raceCourse(key).shortName}</li>`).join('')}</ol>`;
}
function cupPage(save,storageOK,style,choice){
  const series=CUPS.filter(c=>(c.style??'normal')===style);
  const cups=series.filter(c=>canEnterCup(c,save.car));
  const profile=DRIFT_PROFILES[save.car];
  const cup=cups.find(c=>c.id===choice);
  if(cup){
    const run=save.cups.runs[cup.id]??{car:save.car,token:'grid6-cities-preview'};
    const pole=qualifyingField(cup,run)[0];
    return `<section class="qualify panel">
      <h2>${icon('trophy',true)} ${cup.name}</h2>
      ${itinerary(cup,save.cups.runs[cup.id])}
      <div class="qualify-options">
        <button data-action="qualify" data-value="${cup.id}">${icon('flag',true)}<strong>예선 한 바퀴</strong>
          <span>혼자 달린 기록으로 출발 순서를 정해요.</span><b>1위 목표 ${clock(pole.time)}</b></button>
        <button data-action="skip" data-value="${cup.id}">${icon('arrow',true)}<strong>맨 뒤 출발</strong>
          <span>예선을 건너뛰고 바로 경주해요.</span></button>
      </div>
      <small>두 번째 경기부터는 도착 순서대로 출발해요.</small>
      <button data-action="cup-list">대회 다시 고르기</button>
    </section>`;
  }
  return `<div class="cup-toolbar"><div class="level-strip" role="group" aria-label="컵 대회">
    ${Object.entries(RACE_STYLES).map(([key,{name}])=>`<button data-action="cup-style" data-value="${key}" ${pressed(style===key)}>${style===key?icon('check'):''}${name}</button>`).join('')}
    </div><small>${style==='boost'?`<b>${CAR_NAMES[save.car]} · ${profile.drive}</b> ${profile.feel}`:'첫 경기 예선은 선택이에요.'}</small></div>
    <section class="cup-cards" aria-label="대회 선택">${cups.map(cup => {
    const next=nextCupRound(save.cups,cup.id), won=save.cups.won.includes(cup.id), run=save.cups.runs[cup.id];
    const n=cupProgress(save,cup),total=cup.courses.length;
    const label=!next ? `${icon('lock')} ${series[series.indexOf(cup)-1].name.replace('드리프트 ','')} 우승` : run?.qualifying?'예선':run?'이어 달리기':won?'다시 도전':'컵 시작';
    const resume=run&&!run.qualifying;
    return `<article class="cup-card panel" ${resume?'data-running':''}>
      <div class="cup-title"><h2>${cup.name.replace('드리프트 ','')}${won?`<span aria-label="우승">${icon('check')}</span>`:''}</h2><em>${LEVELS[cup.difficulty].name}</em></div>
      ${itinerary(cup,run)}
      <small>${n} / ${total}경기</small>${bar(n,total)}
      <small class="reward">${resume?`${raceCourse(next.course).shortName}<strong>${cupGridOrder(cup,run).indexOf('player')+1}위 출발</strong>`:`첫 우승 <strong>${cup.reward?itemById(cup.reward).name+' + ':''}${cash(cup.bonus)}</strong>`}</small>
      <button data-action="${resume?'launch-cup':'cup-entry'}" data-value="${cup.id}" ${next&&storageOK?'':'disabled'}>${label}</button></article>`;
  }).join('')}</section><p class="target">1위 10 · 2위 6 · 3위 4 · 4위 2 · 5위 1</p>`;
}
function recordCourses(style){
 const list=courses(style);
 if(style==='boost')for(const c of RACE_STYLES.normal.courses){
  if(c.city||c.key==='songdo'||c.key==='queenstown')continue;
   if(!offersStyle(c.key,style))list.push({...c,record:recordIdOf(c,style)});
 }
 return list;
}
export function recordsPage(save, group=tournamentOf(save.car), replay=false) {
  const car=group.cars[0];
  return `<div class="level-strip record-tournaments" role="group" aria-label="기록 대회">${TOURNAMENTS.map(row=>
    `<button data-action="record-tournament" data-value="${row.id}" ${pressed(row.id===group.id)}>${row.name}</button>`).join('')}</div>
    <div class="record-groups">${Object.entries(RACE_STYLES).map(([style,{name}]) => `<section class="records panel" aria-label="${name} 경주 최고 기록"><h2>${name}</h2>${recordCourses(style).map(c => {
    const time = best(save,c.record,group),prefix=earlierBest(save,c.record,time,car)?'이전 ':'';
    return `<div class="record-row"><strong>${c.shortName}</strong><span>${time === null ? '기록 없음' : prefix+clock(time)}</span>${medals(save,c.record,car)}</div>`;
  }).join('')}</section>`).join('')}</div><section class="honours" aria-label="컵 우승">${CUPS.filter(cup=>canEnterCup(cup,car)).map(cup => {
    const won = save.cups.won.includes(cup.id);
    const label = `${icon(won?'check':'trophy')}${cup.name}<small>${won?'우승':'미우승'}</small>`;
    return won && replay
      ? `<button type="button" class="panel" data-action="replay-cup" data-value="${cup.id}" aria-label="${cup.name} 우승 장면 다시 보기">${label}</button>`
      : `<span class="panel">${label}</span>`;
  }).join('')}</section>`;
}

function createStage() {
  const section = document.createElement('section');
  section.className = 'stage';
  section.innerHTML = `<img class="stage-fallback" alt="">
    <div class="pins" aria-hidden="true"></div><i class="wash-suds" aria-hidden="true"></i>
    <div class="view-tools" role="group" aria-label="차 보기">
      <button data-action="view-whole" aria-label="차 전체 보기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8V4h4M17 4h4v4M21 16v4h-4M7 20H3v-4"/><path d="M6 14v-2l2-.6L9.600 9h4.800l1.800 2.400 1.800.600v2z"/></svg><span>전체 보기</span></button>
      <button data-action="view-zoom" data-value="out" aria-label="작게 보기">−</button>
      <button data-action="view-zoom" data-value="in" aria-label="크게 보기">＋</button>
    </div>
    <div class="stage-loading tap-pill" role="status">차량 불러오는 중</div>
    <p class="stage-error" hidden>이 브라우저에서 3D 차량을 불러오지 못했어요.</p>`;
  section.setAttribute('aria-busy','true');
  section.tabIndex = 0;
  return section;
}

export function mountMechanicalGarage(root, state, {
  assetDirectory = './assets/',
  start, quickRace, straightRace, prepareCar=async()=>{},
  launchCup, replayCup,
  onDriftGuide = () => {},
  onSettings,
  progress, cupLabel,
  loadStage = (canvas, frame) => import('./garage-mech-stage.mjs?v=songdo-garden-1').then(module => module.createGarageStage(canvas, {frame})),
} = {}) {
  bindPress(root, 'button');
  const fittedReady = new Set();
  let partViewer, partImport, comparisonImport, stopComparison, partRequest = 0;
  const fittedKey = (save,look) => JSON.stringify([look,save.car,save.garage[save.car],save.livery[save.car]]);
  const preview = createPreviewSession({categories: Object.keys(PERFORMANCE)});
  const stage = createStage();
  let cupStyle='normal',cupChoice=null,collection,area=regionFor(state.state.course)??regions[0],parent='lobby';
  let screen = 'home', group = 'engine', itemId, view, notice = '';
  let lookGroup = 'paint', trying = null, chosen = null, markSpot = null;
  let suspended = false, inspection, sample, confirming=false, washing;
  const address=new URL(location.href),query=address.searchParams;
  const dragSetup=dragOptions(state.state.save,query);
  const direct=['harbor','runway'].includes(query.get('strip'));
  let long=runwaySelected(query.get('strip')), pickerReturn='home', recordGroup=tournamentOf(state.state.save.car), carRequest=0, straight=straightRace ? direct : undefined;
  if(direct){for(const key of optionKeys)query.delete(key);history.replaceState(history.state,'',address);}
  root.innerHTML = `<canvas class="garage-canvas" aria-hidden="true" hidden></canvas><header class="topbar"></header><main id="study-body"></main>
    <p class="announcement visually-hidden" role="status"></p>`;
  const canvas = root.querySelector('.garage-canvas');
  const header = root.querySelector('header');
  const main = root.querySelector('main');
  const announce = message => { root.querySelector('.announcement').textContent = message; };
  const drag = bindDragRotation(stage, delta => view.rotate(delta), {enabled: () => Boolean(view) && screen !== 'wash'});
  const looking = () => Boolean(view?.zoomBy) && screen !== 'wash';
  const pinch = bindPinch(stage, {enabled: looking, begin() { drag.cancel(); view.pinchStart(); },
    change: (...fingers) => view.pinch(...fingers), end: () => view.pinchEnd(), wheel: (factor,spot) => view.zoomAt(factor,spot)});
  stage.addEventListener('keydown', event => {
    if (looking() && ['+','=','-','0'].includes(event.key)) {
      event.preventDefault();
      if (event.key === '0') view.whole(); else view.zoomBy(event.key === '-' ? 1/STEP : STEP);
      return;
    }
    if (!view || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const delta = event.key === 'ArrowLeft' ? .22 : -.22;
    if (screen === 'wash' && !gesture) view.turnWash(delta * 3);
    else if (screen !== 'wash') view.rotate(delta);
  });

  const suds = stage.querySelector('.wash-suds'), scope = stage.ownerDocument.defaultView;
  let gesture, brushFrame = 0;
  function hitAt(event) {
    const box = stage.getBoundingClientRect();
    const x = event.clientX - box.left, y = event.clientY - box.top;
    const hit = view.washHit(x,y);
    return {onCar:Boolean(hit), point:hit?.painted ? hit.point : null, x, y};
  }
  function washStatus(message) {
    const status = main.querySelector('.wash-instruction');
    if (status && status.textContent !== message) status.textContent = message;
  }
  function washReading() {
    const clean = washing.done ? 100 : Math.min(99, Math.round(100 * washing.clean));
    main.querySelector('.wash-percent').textContent = `${clean}%`;
    main.querySelector('.wash-progress').value = clean;
    main.querySelector('[data-action=wash-all]').disabled = washing.done;
  }
  function persistWash() {
    if (!washing?.clean || washing.done) return true;
    const result = state.saveWash(washing.car, washRemaining(washing.initial.wear, washing.clean));
    if (!result.ok) washStatus('저장이 안 됐어요');
    return result.ok;
  }
  function finishWash() {
    if (washing.done) return;
    if (!persistWash()) return;
    washing.done = true;
    stage.removeAttribute('data-scrubbing');
    washReading();
    washStatus('깨끗해졌어요');
    view?.finishWash();
  }
  function scrub(strokes) {
    const last = strokes.at(-1);
    if (!last || washing.done) return;
    const clean = view.washStrokes(strokes);
    stage.toggleAttribute('data-scrubbing', clean > washing.clean);
    if (clean <= washing.clean) return;
    suds.style.translate = `${last.x}px ${last.y}px`;
    washing.clean = clean;
    if (clean >= WASH_FINISH) finishWash();
    else washReading();
  }
  function sampleGesture() {
    brushFrame = 0;
    if (!gesture) return;
    const strokes = [];
    for (const [id, finger] of gesture.fingers) {
      const event = finger.pending;
      finger.pending = null;
      if (!event) continue;
      if (finger.wipe) {
        const hit = hitAt(event);
        if (hit.point) strokes.push({...hit, previous:finger.previous});
        finger.previous = hit.point;
      } else if (!gesture.wipe && gesture.owner === id) {
        view.rotate(-(event.clientX - finger.x) * Math.PI / Math.max(240, stage.clientWidth));
        finger.x = event.clientX;
      }
    }
    if (gesture.wipe) scrub(strokes);
  }
  function stopWashGesture(id = null) {
    if (!gesture) return;
    cancelAnimationFrame(brushFrame);
    sampleGesture();
    const selected = id === null ? [...gesture.fingers.keys()] : [id];
    for (const pointer of selected) {
      gesture.fingers.delete(pointer);
      if (stage.hasPointerCapture(pointer)) stage.releasePointerCapture(pointer);
    }
    if (!gesture.fingers.size) {
      if (gesture.wipe) {
        if (washing.clean >= WASH_FINISH) finishWash();
        else persistWash();
        if (!washing.done && washing.clean > gesture.initialClean && view.revealWashSpot()) {
          washStatus('반대쪽도 닦아요');
        }
      }
      gesture = null;
      stage.removeAttribute('data-scrubbing');
    }
  }
  stage.addEventListener('pointerdown', event => {
    if (screen !== 'wash' || !view || event.button !== 0 || event.target.closest('button')) return;
    const hit = hitAt(event), wipe = hit.onCar && !washing.done;
    try { stage.setPointerCapture(event.pointerId); } catch { return; }
    if (!gesture) gesture = {owner:event.pointerId, wipe:false, fingers:new Map(), initialClean:washing.clean};
    const finger = {x:event.clientX, wipe, previous:hit.point, pending:null};
    gesture.fingers.set(event.pointerId,finger);
    if (wipe) {
      gesture.wipe = true;
      view.stopTurn();
    }
    event.preventDefault();
  });
  stage.addEventListener('pointermove', event => {
    const finger = gesture?.fingers.get(event.pointerId);
    if (!finger) return;
    if (event.pointerType === 'mouse' && !(event.buttons & 1)) { stopWashGesture(event.pointerId); return; }
    finger.pending = event;
    if (!brushFrame) brushFrame = requestAnimationFrame(sampleGesture);
    event.preventDefault();
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    stage.addEventListener(type, event => { if (gesture?.fingers.has(event.pointerId)) stopWashGesture(event.pointerId); });
  }
  scope.addEventListener('blur', () => stopWashGesture());
  scope.addEventListener('resize', () => stopWashGesture());
  scope.addEventListener('pagehide', () => { stopWashGesture(); persistWash(); });

  function dressed(car) {
    const {save} = state.state, loadout = {...preview.loadout(save,car),...save.livery?.[car]};
    if(save.conditions)loadout.condition=screen === 'wash' ? washing.initial : save.conditions[car];
    return loadout;
  }
  function refreshStage() {
    const {save} = state.state;
    const slot = main.querySelector('[data-stage-slot]');
    canvas.hidden = !slot || !view || suspended;
    if (!slot) return;
    const car=screen==='car-detail'?inspection:save.car;
    const loadout = dressed(car);
    if(screen==='car-detail' && sample)loadout.paint=sample;
    if (screen === 'exterior' && trying) {
      if (lookGroup === 'sticker') loadout.marks = setMark(loadout,car,markSpot,trying);
      else loadout[lookGroup] = trying;
    }
    const oldSpot = markSpot && marksForLook(loadout,car)[markSpot]?.legacy;
    const focus = screen === 'exterior' ? (markSpot ? (oldSpot ? 'mark-old-' : 'mark-')+markSpot : lookGroup) : screen === 'performance' ? group : screen === 'wash' ? 'wash' : null;
    const raised = Boolean(focus) || screen === 'repair';
    stage.dataset.raised = String(raised);
    stage.setAttribute('aria-label', CAR_NAMES[car] + (screen === 'wash' ? ' · 차 위를 문질러 닦기 · 바깥을 끌어 돌리기' : ' · 좌우로 끌거나 화살표 키로 회전'));
    stage.querySelector('.stage-fallback').src = assetDirectory + vehicleImage(car);
    slot.append(stage);
    if (!suspended) view?.show(car, loadout, raised, focus);
    placePins(screen==='repair' ? damagedPlaces(save.conditions[car]) : []);
  }

  // Numbered marks on the car, one for every row of the list beside it.
  function placePins(places) {
    const box = stage.querySelector('.pins');
    box.innerHTML = places.map((place,i) => `<button type="button" tabindex="-1" class="pin" data-action="place" data-value="${place.side}"
      data-grade="${grade(place.level)}" ${pressed(place.side===chosen)}><i class="pin-mark">${i+1}</i></button>`).join('');
    const pins = [...box.children];
    view?.follow?.(places.map(({side,lost}) => lost.some(id => id.startsWith('mirror')) ? side+'Mirror' : side), spots => spots.forEach(({x,y,near},i) => {
      pins[i].style.translate = `${x}px ${y}px`;
      pins[i].toggleAttribute('data-far', !near);
    }));
  }

  async function fillPartView(save) {
    const count = ++partRequest;
    const host = main.querySelector('.part-picture');
    if (!host) return;
    const color = itemById(save.garage[save.car].paint)?.color ?? STOCK[save.car];
    const item = itemById(itemId);
    const current = () => count === partRequest && !suspended && host.isConnected;
    partImport ??= import('./part-viewer.mjs?v=songdo-garden-1');
    comparisonImport ??= import('./part-comparison.mjs?v=songdo-garden-1');
    await Promise.all([
      partImport.then(module=>{
        if (!current()) return;
        partViewer ??= module.createPartViewer();
        partViewer.show(host,item.id,color,main.querySelectorAll('[data-part-image]'));
        host.dataset.rendered = 'true';
      }).catch(()=>{
        if (current()) host.dataset.unavailable = 'true';
      }),
      comparisonImport.then(module=>{
        if (!current()) return;
        stopComparison=module.fillPartComparison(main.querySelector('.part-demo'),main.querySelector('.part-detail'),
          save,item,color,course=>drawn(course).diagram);
        main.querySelector('.part-info').disabled = false;
      }).catch(()=>{
        if (current()) main.querySelector('.part-demo').textContent = '주행 비교를 불러오지 못했어요.';
      }),
    ]);
  }

  function render() {
    partRequest++;
    partViewer?.clear();
    stopComparison?.();
    stopComparison = undefined;
    const active = root.getRootNode().activeElement;
    const focus = active?.dataset.action && root.contains(active) ? {...active.dataset} : null;
    const {save} = state.state;
    root.dataset.screen = screen;
    header.innerHTML = topbar(screen, save, onSettings, washing?.from, pickerReturn, recordGroup,area,parent);
    if(screen==='lobby')main.innerHTML=lobby(state.state,assetDirectory,long);
    if(screen==='atlas'||screen==='region')main.innerHTML=atlas(assetDirectory,screen==='region'?area:null,courseCard);
    if(screen==='city')main.innerHTML=cityPage(state.state,assetDirectory,courseCard,id=>{
      const t=best(save,id);return t===null?'첫 기록에 도전하세요':'내 기록 '+clock(t);
    });
    if (screen === 'home') main.innerHTML = home(state.state);
    if (screen === 'exterior') {
      const loadout = {...save.garage[save.car],...save.livery?.[save.car]};
      const images = lookGroup === 'wheels' ? view?.wheelImages(save.car,loadout)
        : lookGroup === 'wing' ? view?.wingImages?.(save.car,loadout) : view?.styleImages?.(save.car,loadout,lookGroup);
      if (images) fittedReady.add(fittedKey(save,lookGroup));
      main.innerHTML = exteriorRoom(save, lookGroup, trying, notice, images, markSpot);
    }
    if (screen === 'cars') main.innerHTML=vehicleLineup(save,assetDirectory);
    if (screen === 'car-detail') {
      main.innerHTML=vehiclePicker(save,notice,inspection,sample,confirming);
      const dialog=main.querySelector('dialog');
      if(dialog){
        dialog.addEventListener('cancel',event=>{event.preventDefault();confirming=false;render();});
        dialog.showModal();
      }
    }
    if (screen === 'setup') main.innerHTML = setupPage(state.state, assetDirectory, straight, collection, long, dragSetup);
    if (screen === 'records') main.innerHTML = recordsPage(save, recordGroup, Boolean(replayCup));
    if (screen === 'cups') main.innerHTML = cupPage(save,state.state.storageOK,cupStyle,cupChoice);
    if (screen === 'repair') main.innerHTML = repairRoom(save, chosen, notice);
    if (screen === 'wash') { main.innerHTML = washRoom(); washReading(); }
    if (screen === 'performance') main.innerHTML = performanceRoom(save, group, itemById(itemId), preview, notice);
    const messages = [state.state.storageOK === false && '기록 저장 실패', ['home','lobby'].includes(screen) && state.state.notice].filter(Boolean);
    if (messages.length) {
      const alert = document.createElement('p');
      alert.className = 'race-notice';
      alert.setAttribute('role','status');
      alert.innerHTML = icon('alert');
      alert.append(messages.join(' · '));
      main.prepend(alert);
    }
    refreshStage();
    if (screen === 'performance') void fillPartView(save);
    if (focus) {
      Array.from(root.querySelectorAll('button')).find(button => !button.disabled &&
        button.dataset.action === focus.action && button.dataset.value === focus.value)?.focus({preventScroll: true});
    }
  }

  function open(next, announcement='', car=state.state.save.car, series) {
    cupChoice=null;
    if(next==='lobby'||next==='home'||next==='atlas'){
      if(straight)straight=false;
      collection=undefined;
    }
    if(next==='practice'||next==='drag'){
      straight=next==='drag';collection=straight?undefined:'practice';next='setup';
    }
    if(next==='setup'&&!straight&&collection!=='practice'&&regionFor(state.state.course)){
      area=regionFor(state.state.course);next='city';
    }
    if(next==='cups'||next==='records')parent=['setup','city','home'].includes(screen)?screen:'lobby';
    if(next==='cups')cupStyle=series||state.state.style||'normal';
    carRequest++;
    if (next === 'cars' && screen !== 'car-detail') pickerReturn=['city','setup','lobby'].includes(screen)?screen:'home';
    if (next === 'home' && straight) straight = false;
    if (next === 'records') recordGroup=tournamentOf(state.state.save.car);
    if (screen === 'wash') {
      stopWashGesture();
      persistWash();
      washing = undefined;
    }
    suspended = false;
    screen = next;
    inspection=car;sample=null;confirming=false;
    notice = '';
    trying = null;
    preview.cancel();
    drag.cancel();
    if (next === 'exterior') { lookGroup = 'paint'; markSpot = null; }
    chosen = null;
    if (next === 'performance') {
      group = 'engine';
      itemId = state.state.save.garage[state.state.save.car].engine;
    }
    render();
    // The first number or sticker on a car needs a paint of its own.
    if (next === 'exterior') {
      const look = dressed(car);
      if (!look.marks) view?.warm?.(car,{...look,marks:marksForLook(look,car)});
    }
    if(announcement){
      const alert=document.createElement('p');
      alert.className='race-notice';
      alert.setAttribute('role','status');
      alert.textContent=announcement;
      main.prepend(alert);
      setTimeout(()=>alert.remove(),7000);
    }
    (root.getRootNode().host || window).scrollTo(0, 0);
    header.querySelector('h1').focus({preventScroll: true});
  }

  function choosePart(id) {
    itemId = id;
    notice = '';
    const {save} = state.state;
    preview.begin(save, save.car, itemId);
    render();
  }

  function fitPart(action) {
    const keyboardFocus = root.getRootNode().activeElement?.matches('[data-action="' + action + '"]:focus-visible');
    const result = state[action](itemId);
    if (result.ok) {
      notice = action === 'buy' ? '구매해서 장착했어요.' : '장착했어요.';
      preview.cancel();
    } else if (result.reason === 'funds') {
      notice = cash(result.missing) + ' 부족해요.';
    }
    render();
    if (result.ok && keyboardFocus) {
      main.querySelector('[data-action=part][aria-pressed=true]')?.focus({preventScroll: true});
    }
    announce(notice);
  }

  function chooseLook(id) {
    const {save} = state.state;
    notice = '';
    // Looks that are not owned are tried on first; the car keeps its saved look until they are bought.
    const owned = isPart(lookGroup) ? save.owned.includes(id) : hasCosmetic(save,lookGroup,id);
    trying = owned ? null : id;
    if (owned && isPart(lookGroup)) state.equip(id);
    else if (owned && lookGroup === 'sticker' && markSpot) {
      const car=save.car;
      if(id!=='none' && !markFit(car,markSpot)) return;
      state.customize({marks:setMark(save.livery[car],car,markSpot,id)});
      if (!markFit(car,markSpot)) markSpot = null;
    } else if (owned) state.customize({[lookGroup]: id});
    render();
  }

  function buyLook() {
    if (!trying) return;
    const result = isPart(lookGroup) ? state.buy(trying) : state.buyCosmetic(lookGroup, trying, markSpot ?? undefined);
    if (result.ok) {
      trying = null;
      notice = '구매했어요.';
    } else if (result.reason === 'funds') notice = cash(result.missing) + ' 부족해요.';
    render();
    main.querySelector('[data-action=look][aria-pressed=true]')?.focus({preventScroll: true});
    announce(notice);
  }

  async function prepare(id){
    try{
      await prepareCar(id);
      if(!suspended)await view?.ready?.(id,dressed(id));
      return true;
    }
    catch{
      const message='차를 불러오지 못했어요. 다시 눌러 주세요.';
      const alert=document.createElement('p');
      alert.className='car-message';alert.textContent=message;alert.setAttribute('role','alert');
      main.querySelector('.car-message')?.remove();main.append(alert);
      setTimeout(()=>alert.remove(),3200);
      return false;
    }
  }
  function changeNumber(number) {
    const {save} = state.state, look = save.livery[save.car];
    state.customize({number, marks:marksForLook(look,save.car)});
  }

  function changeMark(action,value) {
    const {save} = state.state, car=save.car, look=save.livery[car];
    if (action === 'mark-spot') {
      if (!markFit(car,value) && !marksForLook(look,car)[value]?.legacy) return;
      if (markSpot === value) view?.closeup?.();
      markSpot=value; trying=null; notice='';
      announce(markName(car,value));
    } else {
      if (!markSpot) return;
      const mark = marksForLook(look,car)[markSpot];
      if (action === 'mark-number') {
        state.customize({number:look.number ?? 7,
          marks:setMark(look,car,markSpot,mark?.kind==='number' ? null : 'number')});
      } else if (mark && markFit(car,markSpot)?.[5]) {
        state.customize({marks:setMark(look,car,markSpot,mark.kind,value)});
      }
    }
    render();
  }

  async function activate(button) {
    const {action, value} = button.dataset;
    switch (action) {
      case 'replay-cup':
        replayCup?.(value); break;
      case 'screen': {
        if (value==='home'||value==='lobby') {
          const request=++carRequest;
          if (!(await prepare(state.state.save.car)) || request!==carRequest) return;
        }
        const fromDetail=screen==='car-detail' && value==='cars';
        const car=inspection;
        if(screen==='home'&&value==='setup')return open('atlas');
        open(value, '', undefined,button.dataset.series);
        if(fromDetail) main.querySelector(`[data-action=car][data-value=${car}]`)?.focus({preventScroll:true});
        break;
      }
      case 'record-tournament': {
        const group=TOURNAMENTS.find(row=>row.id===value);
        if (screen==='records' && group) { recordGroup=group; render(); }
        break;
      }
      case 'wash':
        if (screen !== 'home' && screen !== 'repair') break;
        {
          const {save} = state.state;
          const initial = save.conditions[save.car];
          if (!initial.wear) break;
          washing = {from:screen, car:save.car, initial, clean:0, done:false};
          open('wash');
        }
        break;
      case 'wash-all':
        if (screen === 'wash' && !gesture) { washing.clean = 1; finishWash(); }
        break;
      case 'wash-turn':
        if (screen === 'wash' && !gesture) view?.turnWash(Number(value) * Math.PI / 3);
        break;
      case 'repair': {
        if(screen!=='home' && screen!=='repair')break;
        const result=state.service(action,value??null);
        if(result.ok){
          notice=value?PLACES[value]+(value==='rear'?'를':'을')+' 고쳤어요':'다 고쳤어요';
          if(!value || value===chosen)chosen=null;
        }
        render();
        if(result.ok)announce(notice);
        if(screen==='home')notice='';
        break;
      }
      case 'place':
        chosen=value;notice='';render();view?.face(value);
        announce(PLACES[value]);
        break;
      case 'region':
        area=regions.find(row=>row[0]===value)??regions[0];open('region');break;
      case 'favorite':
        if(toggleStar(value)){
          const active=button.getAttribute('aria-pressed')!=='true';
          button.setAttribute('aria-pressed',String(active));
          button.textContent=active?'★':'☆';
        }else announce('즐겨찾기를 저장할 수 없어요');
        break;
      case 'quick': {
        const last=recentCity();
        return quickRace(value,last?.style??'normal');
      }
      case 'solo': return start(true);
      case 'start': return start();
      case 'collection':
        if(value==='cities')return open('atlas');
        collection=value;render();break;
      case 'straight': straight = true; render(); announce('직선 경주'); break;
      case 'distance': long=value==='runway'; rememberStrip(long); render(); break;
      case 'drag-mode': dragSetup.duel=value==='1';render();break;
      case 'drag-level': dragSetup.level=Number(value);render();break;
      case 'drag-power': dragSetup.free=value==='1';render();break;
      case 'drag-wins': dragSetup.target=Number(value)+1;render();break;
      case 'lane-car': {
        const list=COUPES.filter(id=>hasCar(state.state.save,id));
        dragSetup.cars[value]=list[(list.indexOf(dragSetup.cars[value])+1)%list.length];render();break;
      }
      case 'lane-paint': {
        const [i,n]=value.split('-');dragSetup.paint[i]=colors[n];render();break;
      }
      case 'straight-race': return straightRace(long,dragSetup);
      case 'settings': onSettings(); break;
      case 'cup-style': cupStyle=value;cupChoice=null;render();break;
      case 'cup-entry': cupChoice=value;render();break;
      case 'cup-list': cupChoice=null;render();break;
      case 'qualify': case 'skip': case 'launch-cup': return launchCup(value,action);
      case 'drift-guide': onDriftGuide(); break;
      case 'view-whole': view?.whole?.(); break;
      case 'view-zoom': view?.zoomBy?.(value === 'in' ? STEP : 1/STEP); break;
      case 'look-section':
      case 'wheel-view':
      case 'look-group': {
        const next = action==='look-section'?firstLook(value,state.state.save.car):value;
        const again = lookGroup === next;
        lookGroup = next; markSpot = null; trying = null; notice = ''; render();
        if (again) view?.closeup?.(); // the same tab once more steps up to that part again
        break;
      }
      case 'mark-spot':
      case 'mark-number':
      case 'mark-size': changeMark(action,value); break;
      case 'look': chooseLook(value); break;
      case 'buy-look': buyLook(); break;
      case 'try-color': sample=value;render();break;
      case 'buy-car': confirming=true;render();break;
      case 'cancel-car': confirming=false;render();break;
      case 'confirm-car': {
        if(!confirming||value!==inspection)return;
        confirming=false;
        const result=state.buyCar(value);
        if(result.ok){open(pickerReturn);announce(CAR_NAMES[value]+' 구매');}
        else{if(result.reason==='funds')notice=cash(result.missing)+' 부족해요.';render();announce(notice);}
        break;
      }
      case 'adjust': {
        const {save}=state.state;
        changeNumber(((save.livery[save.car].number ?? 7)+Number(value)+100)%100);
        render();break;
      }
      case 'cycle': {
        const cars=COUPES.filter(car=>hasCar(state.state.save,car));
        if(cars.length<2)return;
        const current = cars.indexOf(state.state.save.car);
        const car = cars[(current + (value === 'next' ? 1 : -1) + cars.length) % cars.length];
        if(!(await prepare(car)))return;
        state.selectCar(car);
        render();
        announce(CAR_NAMES[car] + ' 선택');
        break;
      }
      case 'car': {
        const request=++carRequest;
        if(!(await prepare(value)) || request!==carRequest)return;
        open('car-detail','',value);
        break;
      }
      case 'choose-car':
        if (screen !== 'car-detail' || value!==inspection || !hasCar(state.state.save,value)) return;
        state.selectCar(value);
        open(pickerReturn);
        announce(CAR_NAMES[value] + ' 선택');
        break;
      case 'category':
        {
          const again = group === value;
          group = value;
          choosePart(state.state.save.garage[state.state.save.car][group]);
          if (again) view?.closeup?.();
        }
        break;
      case 'part': choosePart(value); break;
      case 'part-details': main.querySelector('.part-detail').showModal(); break;
      case 'buy':
      case 'equip': fitPart(action); break;
      case 'course':
      case 'style':
      case 'difficulty': {
        const wasStraight = straight;
        if (straight) straight = false;
        const before = state.state;
        if(action==='course'&&regionFor(value)&&value===before.course){
          area=regionFor(value);open('city');break;
        }
        if(wasStraight&&action==='style'&&collection!=='practice'&&regionFor(before.course)){
          state.applySetup(before.course,before.difficulty,value);
          return open('atlas');
        }
        const next = {course: before.course, difficulty: before.difficulty, style: before.style, [action]: value};
        if(action==='course'&&value==='park')next.style='boost';
        if (next[action] !== before[action]) {
          state.applySetup(next.course, next.difficulty, next.style);
          // Another course loads a new page, which draws the new choice itself.
          if (action !== 'course' && offersStyle(before.course, next.style)) render();
          announce('경주 설정을 적용했어요.');
        } else if (wasStraight) render();
        break;
      }

    }
  }
  root.addEventListener('input',event=>{
    if(!event.target.matches('.look-number input'))return;
    const value=event.target.value.replace(/[^0-9]/g,'').slice(0,2);
    event.target.value=value;
    if(value!==''){
      changeNumber(Number(value));
      const digits = value.padStart(2,'0');
      for(const badge of main.querySelectorAll('.mark-attached[data-number]')) badge.textContent=digits;
      refreshStage();
    }
  });
  root.addEventListener('focusout',event=>{
    if(event.target.matches('.look-number input')){
      const number=state.state.save.livery[state.state.save.car].number;
      event.target.value=number==null?'':String(number).padStart(2,'0');
    }
  });
  root.addEventListener('click', event => {
    const button = event.target.closest('button[data-action]');
    if (!button || button.disabled) return;
    if (screen === 'wash' && gesture) {
      // A palm resting on the car must not lock the way out, but it may not skip the washing either.
      if (button.dataset.action === 'wash-all') return;
      stopWashGesture();
    }
    const {action, value} = button.dataset;
    const {save, course} = state.state;
    const options = {button};
    let label;
    const nextCourse = action === 'course' ? value : action === 'style' && !offersStyle(course, value) ? RACE_STYLES[value].courses[0].key : course;
    if (nextCourse !== course) label = '코스 불러오는 중 · ' + raceCourse(nextCourse).shortName;
    else if (['qualify','skip','launch-cup'].includes(action)) label = cupLabel?.(value);
    else if (action === 'start'||action === 'solo'||action==='quick') label = '출발 준비 중';
    else if (action === 'straight-race') label = '직선 경주 불러오는 중';
    const nextLook=action==='look-section'?firstLook(value,save.car):action==='look-group'||action==='wheel-view'?value:null;
    if (!label && nextLook && fittedLook(nextLook) && !fittedReady.has(fittedKey(save,nextLook))) {
      label = nextLook === 'wheels' || nextLook === 'wheelShape' ? '휠 불러오는 중' : '꾸밈 부품 불러오는 중';
      options.region = main.querySelector('.parts');
    } else if (action === 'car' || action === 'cycle' ||
      action === 'screen' && ['home','lobby','exterior','performance'].includes(value) || action === 'look' && isPart(lookGroup)) {
      label = '차량 불러오는 중';
      options.region = main.contains(stage) ? stage : button;
    }
    if (label && progress) progress.run(label, () => activate(button), options);
    else activate(button);
  });
  render();
  loadStage(canvas, stage)
    .then(scene => {
      view = scene;
      view.watchView?.(({whole,nearest,farthest}) => {
        const [all,out,near] = stage.querySelectorAll('.view-tools button');
        all.hidden = whole; out.disabled = farthest; near.disabled = nearest;
      });
      stage.dataset.ready = 'true';
      stage.removeAttribute('aria-busy');
      stage.querySelector('.stage-loading').remove();
      if (screen === 'exterior' && fittedLook(lookGroup)) render();
      else refreshStage();
    })
    .catch(() => {
      stage.removeAttribute('aria-busy');
      stage.querySelector('.stage-loading')?.remove();
      stage.querySelector('.stage-error').hidden = false;

    });
  return {open, suspend() {
    suspended = true;
    partRequest++;
    partViewer?.dispose();
    partViewer = undefined;
    stopComparison?.();
    stopComparison = undefined;
    drag.cancel();
    pinch.cancel();
    stopWashGesture();
    persistWash();
    view?.suspend();
  }};
}
