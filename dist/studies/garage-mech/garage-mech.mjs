import {bindPress} from '../../tap-feedback.mjs?v=tap-1';
import {CARS, CATALOG, CATEGORIES, itemById, tuning} from '../../garage-core.mjs?v=race-lab-1';
import {CUPS, nextCupRound} from '../../race-cups.mjs?v=race-lab-1';
import {MEDAL_LEVELS, MEDAL_TARGETS, medalCount} from '../../course-medals.mjs?v=medals-1';
import {LEVELS} from '../../opponent-difficulty.mjs?v=master-level-1';
import {RACE_COURSES} from '../../race-courses.mjs';
import {courseDiagram} from '../../race-hud.mjs?v=new-garage-default-2';
import {partDrawing} from './part-drawings.mjs?v=tuning-side-1';
import {icon} from './garage-icons.mjs?v=garage-c-1';
import {CAR_NAMES, presentItem, stockColor} from '../../vehicle-presentation.mjs?v=cups-1';
import {createPreviewSession} from '../../garage-preview-core.mjs?v=master-cup-1';
import {bindDragRotation} from '../garage-preview/drag-rotation.mjs';
import {createGarageStudy, REVIEW_BALANCES} from './garage-mech-state.mjs?v=master-level-1';

import {COUPES} from '../../race-coupes/customization.mjs?v=garage-coupes-1';
import {customRoom} from '../../race-coupes/garage-controls.mjs?v=garage-coupes-1';
const carsFor=save=>save.legacy?COUPES:CARS;
const kinds = {'coupe-c':'쿠페 C','coupe-d':'쿠페 D',tavaculo: '스포츠카', f2002: '오픈휠', porsche: '쿠페', 'rally-hatch': '해치백', 'muscle-coupe': '머슬카'};
const screens = {home: '차고', cars: '내 차', tuning: '튜닝', custom:'꾸밈', setup: '경주 설정', cups: '컵 대회', records: '기록'};
const cash = value => value.toLocaleString('ko-KR') + ' C';
const pressed = active => `aria-pressed="${active}"`;
const badge = name => `<span class="badge">${icon(name)}</span>`;
const go = (screen, content, style = '', extra = '') => `<button type="button" class="${style}" data-action="screen" data-value="${screen}" ${extra}>${content}</button>`;
const startButton = () => `<button type="button" class="primary start" data-action="start">출전 ${icon('arrow', true)}</button>`;
const bar = (n, total) => `<span class="bar" aria-hidden="true"><i style="width:${100 * n / total}%"></i></span>`;
let courseOptions;
function courses() {
  return courseOptions ??= RACE_COURSES.map(course => {
    const track = course.create();
    return {...course, diagram: courseDiagram(track), km: (track.length / 1000).toFixed(2)};
  });
}
function cupProgress(save, cup) {
  return save.cups.runs[cup.id]?.rounds.length ?? (save.cups.won.includes(cup.id) ? cup.courses.length : 0);
}
function topbar(screen, save, settings) {
  const home = screen === 'home';
  const title = home
    ? go('cars', `<small>내 차 · ${carsFor(save).indexOf(save.car)+1} / ${carsFor(save).length}</small><strong class="car-name">${CAR_NAMES[save.car]}</strong>`, 'name-link', `aria-label="차량 목록, ${CAR_NAMES[save.car]}" data-car="${save.car}"`)
    : screens[screen];
  return `${home ? '' : go(screen === 'cups' ? 'setup' : 'home', icon('prev'), 'round', 'aria-label="뒤로 가기"')}
    <h1 tabindex="-1">${title}</h1><span class="head-balance" aria-label="잔액 ${cash(save.coins)}">${icon('coin')}<strong>${cash(save.coins)}</strong></span>
    ${settings ? `<button class="round" data-action="settings" aria-haspopup="dialog" aria-label="설정">${icon('menu',true)}</button>` : ''}`;
}
function home({save, course, difficulty}, studyMode) {
  const race = courses().find(c => c.key === course);
  const cup = CUPS.find(c => save.cups.runs[c.id]) ?? CUPS.find(c => !save.cups.won.includes(c.id)) ?? CUPS.at(-1);
  const n = cupProgress(save, cup);
  const medals = medalCount(save.medals);
  const cycle = (direction, label) => `<button class="round ${direction}" data-action="cycle" data-value="${direction}" aria-label="${label} 차량">${icon(direction)}</button>`;
  const tabs = [['home','home','차고'],['tuning','tune','튜닝'],['setup','flag','경주'],['records','chart','기록']];
  if(save.legacy)tabs.splice(1,0,['custom','paint','꾸밈']);
  return `<div class="home-grid"><section class="showroom"><div data-stage-slot></div><div class="cycle">${cycle('prev','이전')}${cycle('next','다음')}</div></section>
    <div class="overview">${go('setup', `<span class="map">${race.diagram}</span><span><small>다음 경주</small><strong>${race.shortName}</strong><em>${LEVELS[difficulty].name}</em></span>${icon('next')}`, 'card next-race')}
    ${studyMode ? '' : go('cups', `${icon('trophy',true)}<span><small>컵</small><strong>${cup.name}</strong>${bar(n,cup.courses.length)}</span><small>${n} / ${cup.courses.length}</small>`, 'card progress-card')}
    ${go('records', `${icon('medal',true)}<span><strong>메달</strong>${bar(medals,15)}</span><small>${medals} / 15</small>`, 'card progress-card')}</div>
    <nav class="tabs" aria-label="차고 메뉴">${tabs.map(([page,symbol,label])=>go(page,icon(symbol)+label,'',page==='home'?'aria-current="page"':'')).join('')}</nav>${startButton()}</div>
    ${studyMode ? `<aside class="review" aria-label="시안 검토">${REVIEW_BALANCES.map(n=>`<button data-action="balance" data-value="${n}">${cash(n)}</button>`).join('')}<button data-action="reset">시안 초기화</button></aside>` : ''}`;
}
export function vehiclePicker(save, directory = './assets/') {
  return `<section class="car-grid" aria-label="차량 목록">${carsFor(save).map(car => `<button class="vehicle-card panel" data-action="car" data-value="${car}" ${pressed(car === save.car)}>
    <img src="${directory}${car}.webp" alt="" width="360" height="200"><strong>${CAR_NAMES[car]}</strong><small>${kinds[car]}</small>${car === save.car ? badge('check') : ''}</button>`).join('')}</section>`;
}

const categoryIcons = {paint:'paint', wheels:'wheel', engine:'engine', tires:'tire', brakes:'brake'};
const statNames = {force:'엔진 힘', maxSpeed:'속도 한계', grip:'접지력', brake:'제동력'};
function comparison(save, preview, item) {
  const current = tuning(save, save.car);
  const selected = tuning({...save, garage:{...save.garage, [save.car]:preview.loadout(save,save.car)}}, save.car);
  return Object.entries(statNames).filter(([key]) => key in item && current[key] !== selected[key]).map(([key, name]) => {
    const from = Math.round(current[key]*100), to = Math.round(selected[key]*100);
    return `<div class="stat"><span>${name}</span><span class="stat-track" aria-hidden="true">
      <i class="installed" style="width:${from/1.25}%;z-index:${from < to ? 1 : 0}"></i>
      <i class="candidate" style="width:${to/1.25}%;z-index:${to < from ? 1 : 0}"></i></span>
      <b aria-label="현재 ${from}, 선택 ${to}">${from} ${icon('arrow')} ${to}</b></div>`;
  }).join('');
}
export function workOrder(save, item) {
  const owned = save.owned.includes(item.id);
  const equipped = save.garage[save.car][item.category] === item.id;
  const cup = CUPS.find(c => c.id === item.cup);
  const missing = item.price - save.coins;
  let label = cash(item.price ?? 0) + ' · 구매';
  if (equipped) label = `${icon('check')} 장착 중`;
  else if (owned) label = '장착';
  else if (cup || missing > 0) label = `${icon('lock')} ${cup?.name ?? cash(missing)+' 부족'}`;
  return `<button class="primary order-action" data-action="${owned ? 'equip' : 'buy'}"${equipped || (!owned && (cup || missing > 0)) ? ' disabled' : ''}>${label}</button>`;
}
function tuningRoom(save, group, item, preview, notice, studyMode, wheelImages) {
  const appearance = group === 'paint' || group === 'wheels';
  const parts = CATALOG.filter(part => part.category === group && (!studyMode || !part.cup) && (!part.earnedOnly || save.owned.includes(part.id)));
  const status = item.cup && !save.owned.includes(item.id) ? '컵 보상 · 미리 보는 중' : preview.pending ? '미리 보는 중' : '장착 중';
  const picture = group === 'wheels' && wheelImages?.[item.id]
    ? `<img src="${wheelImages[item.id]}" alt="">`
    : partDrawing(item.id);
  return `<div class="tuning-grid"><div class="tuning-vehicle"><div data-stage-slot></div>
    <nav class="category-strip" aria-label="튜닝 분류">${Object.entries(CATEGORIES).map(([key,label]) =>
      `<button data-action="category" data-value="${key}" ${pressed(key===group)}>${icon(categoryIcons[key])}${label}</button>`).join('')}</nav></div>
    <section class="parts panel work-order" data-group="${group}">
    <div class="part-heading">${picture ? `<div class="part-picture">${picture}</div>` : ''}<div><h2>${item.name}</h2><small>${status}</small></div></div>
    <div class="stat-row">${comparison(save,preview,item)}</div>
    <div class="part-grid" aria-label="${CATEGORIES[group]} 상품">${parts.map(source => {
      const option = presentItem(source,save.car);
      const owned = save.owned.includes(option.id);
      const selected = item.id===option.id;
      let sample = option.name.replace(/ (엔진|타이어|브레이크)$/, '');
      if (group==='paint') sample = `<i class="swatch" style="--sample:${option.color || stockColor(save.car)}"></i>`;
      if (group==='wheels') sample = wheelImages?.[option.id] ? `<img class="wheel" alt="" src="${wheelImages[option.id]}">` : icon('wheel',true);
      return `<button class="part ${appearance?'visual-part':''}" data-action="part" data-value="${option.id}" ${pressed(selected)} aria-label="${option.name}${owned?' · 보유':option.cup?' · 잠김':''}">
        ${sample}${owned || option.cup ? badge(owned?'check':'lock') : ''}</button>`;
    }).join('')}</div>
    <div class="order-footer">${notice ? `<small class="notice">${notice}</small>` : ''}${workOrder(save,item)}</div></section></div>`;
}

function medals(save, id) {
  const level = save.medals[id] ?? 0;
  return `<span class="medals">${MEDAL_LEVELS.map(({mark,name}, i) =>
    `<span class="${level>i?'earned':''}" role="img" aria-label="${name}메달 ${level>i?'획득':'미획득'}">${mark}</span>`).join('')}</span>`;
}
function best(save, id) {
  const times = Object.values(save.courseBest[id] ?? {});
  return times.length ? Math.min(...times) : null;
}
function clock(seconds) {
  const ticks = Math.round(seconds*100);
  return `${Math.floor(ticks/6000)}:${(ticks%6000/100).toFixed(2).padStart(5,'0')}`;
}
function targetLine(save, id) {
  const time = best(save,id), level = save.medals[id] ?? 0;
  const next = MEDAL_LEVELS[level], target = MEDAL_TARGETS[id][level];
  const record = time === null ? '' : `내 기록 ${clock(time)}`;
  if (!next) return record || '금메달 획득';
  if (time === null) return `${next.name}메달 ${clock(target)}`;
  return `${record} · ${next.name}메달까지 ${Math.max(0,time-target).toFixed(2).replace(/0$/,'')}초`;
}
function setupPage({save, course, difficulty}, studyMode) {
  const selected = courses().find(c => c.key === course);
  return `<div class="setup-grid"><section class="courses" aria-label="경주 코스">${courses().map(c =>
    `<button class="course panel" data-action="course" data-value="${c.key}" ${pressed(c.key===course)}>
      <span class="map">${c.diagram}</span><strong>${c.shortName}</strong><span class="course-meta"><small>${c.km} km</small>${medals(save,c.id)}</span>${c.key===course?badge('check'):''}</button>`).join('')}</section>
    <p class="target">${icon('medal')}${targetLine(save,selected.id)}</p>
    <div class="race-actions"><div class="level-strip" role="group" aria-label="상대차 난이도">${Object.entries(LEVELS).map(([key,level])=>
      `<button data-action="difficulty" data-value="${key}" ${pressed(key===difficulty)}>${key===difficulty?icon('check'):''}${level.name}</button>`).join('')}</div>
    ${studyMode?'':go('cups',icon('trophy')+'컵 대회','cup-link')}${startButton()}</div></div>`;
}
function cupPage(save, storageOK) {
  return `<section class="cup-cards" aria-label="대회 선택">${CUPS.map((cup,i) => {
    const next = nextCupRound(save.cups,cup.id), won = save.cups.won.includes(cup.id);
    const n = cupProgress(save,cup), total = cup.courses.length;
    const label = !next ? `${icon('lock')} ${CUPS[i-1].name} 우승` : next.token ? '이어 달리기' : won ? '다시 도전' : '컵 시작';
    return `<article class="cup-card panel"><div class="cup-title">${icon('trophy',true)}<em>${LEVELS[cup.difficulty].name}</em></div>
      <h2>${cup.name}${won ? `<span aria-label="우승">${icon('check')}</span>` : ''}</h2><small>${n} / ${total}경기</small>${bar(n,total)}
      <small class="reward">보상 <strong>${itemById(cup.reward).name}</strong></small>
      <button data-action="launch-cup" data-value="${cup.id}" ${next && storageOK ? '' : 'disabled'}>${label}</button></article>`;
  }).join('')}</section><p class="target">1위 10 · 2위 6 · 3위 4 · 4위 2</p>`;
}
function recordsPage(save) {
  return `<section class="records panel" aria-label="코스 최고 기록">${courses().map(c => {
    const time = best(save,c.id);
    return `<div class="record-row"><strong>${c.shortName}</strong><span>${time === null ? '기록 없음' : clock(time)}</span>${medals(save,c.id)}</div>`;
  }).join('')}</section><section class="honours" aria-label="컵 우승">${CUPS.map(c => `<span class="panel">${icon(save.cups.won.includes(c.id)?'check':'trophy')}${c.name}<small>${save.cups.won.includes(c.id)?'우승':'미우승'}</small></span>`).join('')}</section>`;
}

function createStage() {
  const section = document.createElement('section');
  section.className = 'stage';
  section.innerHTML = `<img class="stage-fallback" alt="">
    <canvas aria-hidden="true"></canvas>
    <div class="stage-loading tap-pill" role="status">차량 불러오는 중</div>
    <p class="stage-error" hidden>이 브라우저에서 3D 차량을 불러오지 못했어요.</p>`;
  section.setAttribute('aria-busy','true');
  section.tabIndex = 0;
  return section;
}

export function mountGarageStudy(root, storage) {
  return mountMechanicalGarage(root, createGarageStudy(storage));
}

export function mountMechanicalGarage(root, state, {
  assetDirectory = './assets/',
  start,
  launchCup,
  onSettings,
  progress, cupLabel,
  loadStage = canvas => import('./garage-mech-stage.mjs?v=tuning-side-1').then(module => module.createGarageStage(canvas)),
} = {}) {
  const studyMode = !start;
  bindPress(root, 'button');
  const wheelReady = new Set();
  const preview = createPreviewSession({categories: Object.keys(CATEGORIES)});
  const stage = createStage();
  const canvas = stage.querySelector('canvas');
  let screen = 'home', group = 'paint', itemId, view, notice = '';
  let decalGroup='paint';
  let suspended = false;
  root.innerHTML = `<header class="topbar"></header><main id="study-body"></main>
    <p class="announcement visually-hidden" role="status"></p>
    ${studyMode ? `<dialog class="start-dialog panel" aria-labelledby="start-title">
      <h2 id="start-title">출전 준비 완료</h2><p>시안에서는 출전하지 않아요.</p>
      <form method="dialog"><button type="submit" class="primary">차고로 돌아가기</button></form>
    </dialog>` : ''}`;
  const header = root.querySelector('header');
  const main = root.querySelector('main');
  const launchDialog = root.querySelector('dialog');
  const announce = message => { root.querySelector('.announcement').textContent = message; };
  const drag = bindDragRotation(stage, delta => view.rotate(delta), {enabled: () => Boolean(view)});
  stage.addEventListener('keydown', event => {
    if (!view || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    view.rotate(event.key === 'ArrowLeft' ? .22 : -.22);
  });

  function refreshStage() {
    const {save} = state.state;
    const slot = main.querySelector('[data-stage-slot]');
    if (!slot) return;
    const loadout = {...preview.loadout(save,save.car),...save.livery?.[save.car]};
    const raised = screen === 'tuning' || screen==='custom';
    stage.dataset.raised = String(raised);
    stage.setAttribute('aria-label', CAR_NAMES[save.car] + ' · 좌우로 끌거나 화살표 키로 회전');
    stage.querySelector('.stage-fallback').src = assetDirectory + save.car + '.webp';
    slot.append(stage);
    if (!suspended) view?.show(save.car, loadout, raised);
  }

  function render() {
    const active = root.getRootNode().activeElement;
    const focus = active?.dataset.action && root.contains(active) ? {...active.dataset} : null;
    const {save} = state.state;
    root.dataset.screen = screen;
    header.innerHTML = topbar(screen, save, onSettings);
    if (screen === 'home') main.innerHTML = home(state.state, studyMode);
    if (screen === 'custom') main.innerHTML=customRoom(save,decalGroup);
    if (screen === 'cars') main.innerHTML = vehiclePicker(save, assetDirectory);
    if (screen === 'setup') main.innerHTML = setupPage(state.state, studyMode);
    if (screen === 'records') main.innerHTML = recordsPage(save);
    if (screen === 'cups') main.innerHTML = cupPage(save, state.state.storageOK);
    if (screen === 'tuning') {
      const wheels = group === 'wheels' && view?.wheelImages(save.car, {...save.garage[save.car],...save.livery?.[save.car]});
      if (wheels) wheelReady.add(save.car);
      main.innerHTML = tuningRoom(save, group, presentItem(itemById(itemId), save.car), preview, notice, studyMode, wheels);
    }
    const messages = [state.state.storageOK === false && '기록 저장 실패', screen === 'home' && state.state.notice].filter(Boolean);
    if (messages.length) {
      const alert = document.createElement('p');
      alert.className = 'race-notice';
      alert.setAttribute('role','status');
      alert.innerHTML = icon('alert');
      alert.append(messages.join(' · '));
      main.prepend(alert);
    }
    refreshStage();
    if (focus) {
      Array.from(root.querySelectorAll('button')).find(button => !button.disabled &&
        button.dataset.action === focus.action && button.dataset.value === focus.value)?.focus({preventScroll: true});
    }
  }

  function open(next) {
    suspended = false;
    screen = next;
    notice = '';
    preview.cancel();
    drag.cancel();
    if (next === 'tuning') {
      group = 'paint';
      itemId = state.state.save.garage[state.state.save.car].paint;
    }
    render();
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
      notice = action === 'buy' ? '구매했어요.' : '장착했어요.';
      if (action === 'equip') preview.cancel();
    } else if (result.reason === 'funds') {
      notice = cash(result.missing) + ' 부족해요.';
    }
    render();
    if (result.ok && keyboardFocus) {
      const selector = action === 'buy' ? '[data-action=equip]' : '[data-action=part][aria-pressed=true]';
      main.querySelector(selector)?.focus({preventScroll: true});
    }
    announce(notice);
  }

  function activate(button) {
    const {action, value} = button.dataset;
    switch (action) {
      case 'screen': open(value); break;
      case 'start': if (start) return start(); launchDialog.showModal(); break;
      case 'settings': onSettings(); break;
      case 'launch-cup': return launchCup(value);
      case 'decal-group': decalGroup=value;render();break;
      case 'base': state.equip(value);render();break;
      case 'decal': state.customize({[decalGroup]:value});render();break;
      case 'adjust': {
        const {save}=state.state;
        state.customize({number:(save.livery[save.car].number+Number(value)+100)%100});
        render();break;
      }
      case 'cycle': {
        const cars=carsFor(state.state.save);
        const current = cars.indexOf(state.state.save.car);
        const car = cars[(current + (value === 'next' ? 1 : -1) + cars.length) % cars.length];
        state.selectCar(car);
        render();
        announce(CAR_NAMES[car] + ' 선택');
        break;
      }
      case 'car':
        state.selectCar(value);
        if (screen === 'custom') main.innerHTML=customRoom(save,decalGroup);
    if (screen === 'cars') open('home');
        else render();
        announce(CAR_NAMES[value] + ' 선택');
        break;
      case 'category':
        group = value;
        choosePart(state.state.save.garage[state.state.save.car][group]);
        break;
      case 'part': choosePart(value); break;
      case 'buy':
      case 'equip': fitPart(action); break;
      case 'course':
      case 'difficulty': {
        const course = action === 'course' ? value : state.state.course;
        const difficulty = action === 'difficulty' ? value : state.state.difficulty;
        if (course !== state.state.course || difficulty !== state.state.difficulty) {
          state.applySetup(course, difficulty);
          if (course === state.state.course) render();
          announce('경주 설정을 적용했어요.');
        }
        break;
      }
      case 'balance':
        state.setReviewBalance(Number(value));
        render();
        announce('검토 잔액 ' + cash(state.state.save.coins));
        break;
      case 'reset':
        state.reset();
        open('home');
        announce('시안을 초기화했어요.');
        break;
    }
  }
  root.addEventListener('input',event=>{
    if(!event.target.matches('.decal-number input'))return;
    const value=event.target.value.replace(/[^0-9]/g,'').slice(0,2);
    event.target.value=value;
    if(value!==''){state.customize({number:Number(value)});refreshStage();}
  });
  root.addEventListener('focusout',event=>{
    if(event.target.matches('.decal-number input'))event.target.value=state.state.save.livery[state.state.save.car].number;
  });
  root.addEventListener('click', event => {
    const button = event.target.closest('button[data-action]');
    if (!button || button.disabled) return;
    const {action, value} = button.dataset;
    const {save, course} = state.state;
    const options = {button};
    let label;
    if (action === 'course' && value !== course) label = '코스 불러오는 중 · ' + RACE_COURSES.find(c => c.key === value).shortName;
    else if (action === 'launch-cup') label = cupLabel?.(value);
    else if (action === 'start') label = '출발 준비 중';
    else if (action === 'category' && value === 'wheels' && !wheelReady.has(save.car)) {
      label = '휠 불러오는 중';
      options.region = main.querySelector('.parts');
    } else if (action === 'car' || action === 'cycle' || action === 'screen' && ['home','tuning'].includes(value) ||
      screen === 'tuning' && ['part','equip','category'].includes(action) && (['paint','wheels'].includes(group) || ['paint','wheels'].includes(value))) {
      label = '차량 불러오는 중';
      options.region = main.contains(stage) ? stage : button;
    }
    if (label && progress) progress.run(label, () => activate(button), options);
    else activate(button);
  });
  render();
  loadStage(canvas)
    .then(scene => {
      view = scene;
      stage.dataset.ready = 'true';
      stage.removeAttribute('aria-busy');
      stage.querySelector('.stage-loading').remove();
      if (screen === 'tuning' && group === 'wheels') render();
      else refreshStage();
    })
    .catch(() => {
      stage.removeAttribute('aria-busy');
      stage.querySelector('.stage-loading')?.remove();
      stage.querySelector('.stage-error').hidden = false;

    });
  return {open, suspend() {
    suspended = true;
    drag.cancel();
    view?.suspend();
  }};
}

const root = globalThis.document?.getElementById('garage-study');
if (root) {
  let storage;
  try {
    storage = window.sessionStorage;
  } catch {
    // Private or restricted browsing may deny access.
  }
  mountGarageStudy(root, storage);
}
