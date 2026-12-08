import {CARS, CATALOG, CATEGORIES, itemById, tuning} from '../../garage-core.mjs?v=master-cup-1';
import {CUPS, cupOpen, nextCupRound} from '../../race-cups.mjs?v=master-cup-1';
import {MEDAL_LEVELS, MEDAL_TARGETS, medalCount, medalTime} from '../../course-medals.mjs?v=medals-1';
import {LEVELS} from '../../opponent-difficulty.mjs?v=master-level-1';
import {RACE_COURSES} from '../../race-courses.mjs';
import {courseDiagram} from '../../race-hud.mjs?v=new-garage-default-2';
import {PRIZES} from '../../race-core.mjs';
import {CAR_NAMES, presentItem, stockColor} from '../../vehicle-presentation.mjs?v=cups-1';
import {createPreviewSession} from '../../garage-preview-core.mjs?v=master-cup-1';
import {bindDragRotation} from '../garage-preview/drag-rotation.mjs';
import {createGarageStudy, REVIEW_BALANCES} from './garage-mech-state.mjs?v=master-level-1';

const vehicleCopy = {
  tavaculo: ['미드십 스포츠카', '낮게 깔린 차체와 뒤쪽 엔진'],
  f2002: ['오픈휠 경주차', '노출된 바퀴와 큼직한 날개'],
  porsche: ['리어 엔진 스포츠카', '둥근 헤드램프와 완만한 루프'],
  'rally-hatch': ['랠리 스타일 해치백', '짧은 차체와 높은 루프'],
  'muscle-coupe': ['클래식 머슬카', '긴 보닛과 넓은 차체'],
};
const statNames = {force: '엔진 힘', maxSpeed: '속도 한계', grip: '접지력', brake: '제동력'};
const screens = {home: '차고', cars: '차량 선택', tuning: '튜닝실', setup: '경주 설정', cups: '컵 대회'};
const cash = value => value.toLocaleString('ko-KR') + ' C';
const pressed = active => 'aria-pressed="' + active + '"';
const carImage = (car, directory) => `<img src="${directory}${car}.webp" alt="" width="360" height="200">`;
const partState = (save, item) => {
  if (save.garage[save.car][item.category] === item.id) return '✓ 보유 · 장착 중';
  return save.owned.includes(item.id) ? '✓ 보유' : item.cup ? '잠김 · 컵 보상' : '미보유';
};

function dial(value, candidate) {
  return `<span class="dial" aria-hidden="true">
    <i class="dial-ticks"></i>
    <i class="needle current" style="--angle:${value}deg"></i>
    ${candidate === undefined ? '' : `<i class="needle candidate" style="--angle:${candidate}deg"></i>`}
    <i class="dial-pin"></i>
  </span>`;
}

export function nextGoal(save) {
  const target = ['engine-sprint', 'engine-gt'].find(id => !save.owned.includes(id));
  const item = itemById(target);
  const ratio = item ? Math.min(save.coins / item.price, 1) : 1;
  const remaining = item ? Math.max(0, item.price - save.coins) : 0;
  return `<section class="goal panel riveted" aria-label="다음 목표">
    ${dial(-78 + 156 * ratio)}
    <div><span class="caption">다음 목표</span><strong>${item?.name ?? '엔진 목표 달성'}</strong></div>
    ${item ? `<strong class="goal-status">${remaining ? `<span class="number">${cash(remaining)}</span> 더 필요` : '구매 가능'}</strong>` : ''}
  </section>`;
}

function home(state, assetDirectory, studyMode) {
  const {save, course, difficulty} = state;
  const currentCourse = RACE_COURSES.find(option => option.key === course);
  return `<div class="home-grid">
    <div class="home-vehicle">
      <div data-stage-slot></div>
      <section class="nameplate metal riveted" aria-label="현재 차량">
        <div class="name-row">
          <div><span class="caption">현재 차량</span><h2 class="car-name">${CAR_NAMES[save.car]}</h2></div>
          <button type="button" class="metal" data-action="screen" data-value="cars">차량 바꾸기 <span aria-hidden="true">›</span></button>
        </div>
        <div class="thumb-strip" aria-label="차량 바로 선택">${CARS.map(car => `
          <button type="button" class="thumbnail" data-action="car" data-value="${car}" aria-label="${CAR_NAMES[car]}" ${pressed(car === save.car)}>
            ${carImage(car, assetDirectory)}${car === save.car ? '<span class="check" aria-hidden="true">✓</span>' : ''}
          </button>`).join('')}</div>
      </section>
    </div>
    <div class="home-controls">
      ${state.notice ? `<p class="race-notice panel" role="status">${state.notice}</p>` : ''}
      ${state.storageOK === false ? '<p class="race-notice panel" role="status">기록을 저장할 수 없어요. 저장 기록 옮기기에서 기존 기록을 확인해 주세요.</p>' : ''}
      ${nextGoal(save)}
      <button type="button" class="setup-link panel riveted" data-action="screen" data-value="setup">
        <span class="mini-dial" aria-hidden="true"></span>
        <span><span class="caption">경주 설정</span><strong>${currentCourse.shortName} · 난이도 ${LEVELS[difficulty].name}</strong></span>
        <span class="change">변경</span>
      </button>
      <button type="button" class="tune-link metal" data-action="screen" data-value="tuning"><span class="spanner" aria-hidden="true"></span>튜닝실<span class="end" aria-hidden="true">↗</span></button>
      <button type="button" class="start primary" data-action="start"><span class="checkered" aria-hidden="true"></span>출전<span class="end" aria-hidden="true">→</span></button>
      ${studyMode ? `<aside class="review" aria-label="시안 검토 도구">
        <span>시안 검토</span>
        ${REVIEW_BALANCES.map(balance => `<button type="button" data-action="balance" data-value="${balance}" aria-label="검토 잔액 ${cash(balance)}">${cash(balance)}</button>`).join('')}
        <button type="button" data-action="reset">시안 초기화</button>
      </aside>` : ''}
    </div>
  </div>`;
}

export function vehiclePicker(save, assetDirectory = './assets/') {
  return `<section class="car-grid" aria-label="차량 5대">${CARS.map(car => {
    const [kind, description] = vehicleCopy[car];
    const selected = car === save.car;
    return `<button type="button" class="vehicle-card panel riveted" data-action="car" data-value="${car}" ${pressed(selected)}>
      <span class="vehicle-art">${carImage(car, assetDirectory)}</span>
      <span class="vehicle-copy"><strong class="car-name">${CAR_NAMES[car]}</strong><span class="vehicle-kind">${kind}</span><span>${description}</span>
      <span class="part-status">${selected ? '✓ 현재 선택' : '선택 가능'}</span></span>
    </button>`;
  }).join('')}</section>`;
}

function comparison(save, preview, item) {
  const {car} = save;
  if (item.category === 'paint' || item.category === 'wheels') {
    const fitted = presentItem(itemById(save.garage[car][item.category]), car);
    return `<div class="appearance" aria-label="외관 비교">
      <div><span class="caption">현재 장착</span><strong>${fitted.name}</strong></div>
      <span aria-hidden="true">→</span>
      <div><span class="caption">선택한 상품</span><strong>${item.name}</strong></div>
    </div>`;
  }
  const current = tuning(save, car);
  const candidate = tuning({...save, garage: {...save.garage, [car]: preview.loadout(save, car)}}, car);
  return `<div class="instruments" aria-label="현재 장착 부품과 성능 비교">${Object.entries(statNames)
    .filter(([key]) => key in item)
    .map(([key, title]) => {
      const fitted = Math.round(current[key] * 100), selected = Math.round(candidate[key] * 100);
      return `<div class="instrument"><strong>${title}</strong>${dial(-57 + (fitted - 100) * 5, -57 + (selected - 100) * 5)}
        <div class="readings"><span>현재 <b>${fitted}</b></span><span>선택 <b>${selected}</b></span></div></div>`;
    }).join('')}</div>`;
}

export function workOrder(save, item, notice = '') {
  const owned = save.owned.includes(item.id);
  const equipped = save.garage[save.car][item.category] === item.id;
  const missing = owned || item.cup ? 0 : Math.max(0, item.price - save.coins);
  const buyLabel = owned ? '보유 중' : item.cup ? '컵 우승 보상' : missing ? '잔액 부족 · 구매 불가' : '구매 · ' + cash(item.price);
  return `<section class="work-order panel clipped" aria-label="구매와 장착">
    <div class="order-heading"><h2>${item.name}</h2><strong>${partState(save, item)}</strong></div>
    <p>${item.description}</p>
    ${missing ? `<div class="shortage"><strong>${cash(missing)} 부족</strong><span>경주에서 상금을 모아 보세요.</span>
      <ul aria-label="순위별 상금">${PRIZES.map((prize, index) => `<li>${index + 1}위 <b>${cash(prize)}</b></li>`).join('')}</ul></div>` : ''}
    <div class="part-actions">
      <button type="button" class="metal" data-action="buy"${owned || item.cup || missing ? ' disabled' : ''}>${buyLabel}</button>
      <button type="button" class="primary" data-action="equip"${!owned || equipped ? ' disabled' : ''}>${equipped ? '✓ 장착 중' : owned ? '장착' : item.cup ? '장착 · 우승 후' : '장착 · 구매 후'}</button>
    </div>
    ${notice ? `<p class="notice">${notice}</p>` : ''}
  </section>`;
}

function tuningRoom(save, group, item, preview, notice, studyMode) {
  return `<div class="tuning-grid">
    <div class="tuning-vehicle"><div data-stage-slot></div>
      <section class="compare panel riveted">${comparison(save, preview, item)}</section>
    </div>
    <div class="parts">
      <nav class="category-strip" aria-label="튜닝 분류">${Object.entries(CATEGORIES).map(([key, label]) => `
        <button type="button" class="metal" data-action="category" data-value="${key}" ${pressed(key === group)}><i aria-hidden="true"></i>${label}</button>`).join('')}</nav>
      <section class="parts-inventory" aria-label="${CATEGORIES[group]} 상품">
        <div class="part-grid">${CATALOG.filter(part => part.category === group && (!studyMode || !part.cup) &&
          (!part.earnedOnly || save.owned.includes(part.id))).map(source => {
          const option = presentItem(source, save.car);
          const design = group === 'paint' ? option.color || stockColor(save.car) : option.color || '#727c86';
          return `<button type="button" class="part panel" data-action="part" data-value="${option.id}" ${pressed(item.id === option.id)}>
            <i class="sample" data-part="${group}" style="--sample:${design}" aria-hidden="true"></i>
            <span class="part-summary"><strong>${option.name}</strong><span class="part-status">${partState(save, option)}</span></span>
            <span class="number">${option.cup ? '컵 보상' : cash(option.price)}</span>
          </button>`;
        }).join('')}</div>
      </section>
      ${workOrder(save, item, notice)}
    </div>
  </div>`;
}

let courseOptions;
function courseMedals(course, medals) {
  return `<span class="course-medals">${MEDAL_TARGETS[course].map((target, index) => {
    const {name, mark} = MEDAL_LEVELS[index];
    const earned = (medals?.[course] ?? 0) > index;
    return `<span class="medal-target" data-earned="${earned}"><span aria-hidden="true">${earned ? '✓ ' : ''}${mark}</span> ${name} ${medalTime(target)}<span class="visually-hidden">${earned ? ' 획득' : ' 목표'}</span></span>`;
  }).join('')}</span>`;
}

function setupPage(draft, medals, studyMode) {
  courseOptions ??= RACE_COURSES.map(course => {
    const track = course.create();
    return {...course, diagram: courseDiagram(track), km: (track.length / 1000).toFixed(2)};
  });
  return `<div class="setup-grid">
    <section class="courses" aria-label="경주 코스">
    ${studyMode ? '' : `<h2 class="medal-count">코스 메달 ${medalCount(medals)}/${courseOptions.length * MEDAL_LEVELS.length}개</h2>`}
    ${courseOptions.map(course => {
      const selected = draft.course === course.key;
      return `<button type="button" class="course panel riveted" data-action="course" data-value="${course.key}" ${pressed(selected)}>
        <span class="course-map">${course.diagram}</span><span class="course-copy">
        <strong>${course.shortName}<span class="track-length"> · ${course.km} km</span></strong><span>${course.description}</span>${studyMode ? '' : courseMedals(course.id, medals)}</span>
        <span class="course-mark" aria-hidden="true">${selected ? '✓' : ''}</span>
      </button>`;
    }).join('')}</section>
    <div class="setup-controls">
      <fieldset class="panel clipped"><legend>상대차 난이도</legend><div class="level-strip">${Object.entries(LEVELS).map(([key, level]) => `
        <button type="button" class="metal" data-action="difficulty" data-value="${key}" ${pressed(draft.difficulty === key)}>${draft.difficulty === key ? '✓ ' : ''}${level.name}</button>`).join('')}</div></fieldset>
      <button class="primary apply" type="button" data-action="apply">경주 설정 적용 <span aria-hidden="true">→</span></button>
      ${studyMode ? '' : '<button type="button" class="metal" data-action="screen" data-value="cups">컵 대회 <span aria-hidden="true">→</span></button>'}
    </div>
  </div>`;
}

function cupPage(save, storageOK) {
  return `<p class="cup-help">${storageOK ? '완주한 경기부터 저장돼요. 잠깐 나가도 이어 달릴 수 있어요.' : '기록을 저장할 수 없어요. 다시 열고 기록을 확인해 주세요.'}</p>
    <section class="cup-cards" aria-label="대회 선택">${CUPS.map((cup, index) => {
      const open = cupOpen(save.cups, cup.id);
      const won = save.cups.won.includes(cup.id);
      const next = nextCupRound(save.cups, cup.id);
      const nextCourse = RACE_COURSES.find(course => course.key === next?.course)?.shortName;
      const reward = itemById(cup.reward);
      const action = !open ? '잠김' : next.token ? '이어 달리기' : won ? '다시 도전' : '컵 시작';
      const courseList = cup.courses.map(key => RACE_COURSES.find(course => course.key === key).shortName);
      return `<article class="cup-card panel riveted">
        <h2>${cup.name} ${won ? '<span>✓ 우승</span>' : ''}</h2>
        <p>${LEVELS[cup.difficulty].name} · ${cup.courses.length}경기</p>
        <p>${courseList.join(' → ')}</p>
        <p>${won ? '받은 보상' : '첫 우승 보상'} · ${reward.name}${cup.bonus ? ' + '+cash(cup.bonus) : ''}</p>
        ${open ? `<p class="cup-next">${next.index+1}/${cup.courses.length}경기 · ${nextCourse}</p>` : `<p>${CUPS[index-1].name}에서 우승하면 열려요.</p>`}
        <button type="button" class="${open ? 'primary' : 'metal'}" data-action="launch-cup" data-value="${cup.id}" ${open && storageOK ? '' : 'disabled'} aria-label="${cup.name} ${action}">${action}</button>
      </article>`;
    }).join('')}</section>
    <p class="cup-help">1위 10점 · 2위 6점 · 3위 4점 · 4위 2점. 점수가 같으면 방금 경기에서 앞선 차가 먼저예요.</p>`;
}

function createStage() {
  const section = document.createElement('section');
  section.className = 'stage';
  section.innerHTML = `<img class="stage-fallback" alt="">
    <canvas aria-hidden="true"></canvas>
    <div class="stage-tag"></div><span class="drag-label"><b aria-hidden="true">↔</b> 끌어서 차 돌리기</span>
    <p class="stage-error" hidden>이 브라우저에서 3D 차량을 불러오지 못했어요.</p>`;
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
  loadStage = canvas => import('./garage-mech-stage.mjs').then(module => module.createGarageStage(canvas)),
} = {}) {
  const studyMode = !start;
  const preview = createPreviewSession({categories: Object.keys(CATEGORIES)});
  const stage = createStage();
  const canvas = stage.querySelector('canvas');
  let screen = 'home', group = 'paint', itemId, draft, view, notice = '';
  let suspended = false;
  root.innerHTML = `<header class="topbar"></header><main id="study-body"></main>
    <p class="announcement visually-hidden" role="status"></p>
    ${studyMode ? `<dialog class="start-dialog panel clipped" aria-labelledby="start-title">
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
    const loadout = preview.loadout(save, save.car);
    const raised = screen === 'tuning';
    const visualDraft = raised && ['paint', 'wheels'].includes(group) && preview.pending;
    stage.dataset.raised = String(raised);
    stage.setAttribute('aria-label', CAR_NAMES[save.car] + ' · 좌우로 끌거나 화살표 키로 회전');
    stage.querySelector('.stage-fallback').src = assetDirectory + save.car + '.webp';
    const stageTag = stage.querySelector('.stage-tag');
    stageTag.hidden = !visualDraft;
    stageTag.textContent = visualDraft ? '미리보기 · ' + presentItem(itemById(itemId), save.car).name : '';
    slot.append(stage);
    if (!suspended) view?.show(save.car, loadout, raised);
  }

  function render() {
    const active = root.getRootNode().activeElement;
    const focus = active?.dataset.action && root.contains(active) ? {...active.dataset} : null;
    const {save} = state.state;
    root.dataset.screen = screen;
    header.innerHTML = `${screen === 'home' ? '<span class="brand-stripes" aria-hidden="true"></span>' :
      screen === 'cups' ? '<button type="button" class="back" data-action="screen" data-value="setup">‹ 경주 설정</button>' : '<button type="button" class="back" data-action="screen" data-value="home" aria-label="차고로 돌아가기">‹ 차고</button>'}
      <div class="title"><span lang="en">DREAM GARAGE</span><h1 tabindex="-1">${screens[screen]}</h1></div>
      <div class="head-balance riveted"><span>잔액</span><strong class="number">${cash(save.coins)}</strong></div>
      ${onSettings ? '<button type="button" class="metal settings" data-action="settings" aria-haspopup="dialog">설정·기록</button>' : ''}`;
    if (screen === 'home') main.innerHTML = home(state.state, assetDirectory, studyMode);
    if (screen === 'cars') main.innerHTML = vehiclePicker(save, assetDirectory);
    if (screen === 'setup') main.innerHTML = setupPage(draft, save.medals, studyMode);
    if (screen === 'cups') main.innerHTML = cupPage(save, state.state.storageOK);
    if (screen === 'tuning') main.innerHTML = tuningRoom(save, group, presentItem(itemById(itemId), save.car), preview, notice, studyMode);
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
    if (next === 'setup') draft = {course: state.state.course, difficulty: state.state.difficulty};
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
      notice = action === 'buy' ? '구매했어요. 장착 버튼을 눌러 바꿀 수 있어요.' : '장착했어요.';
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

  root.addEventListener('click', event => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const {action, value} = button.dataset;
    switch (action) {
      case 'screen': open(value); break;
      case 'start': if (start) start(); else launchDialog.showModal(); break;
      case 'settings': onSettings(); break;
      case 'launch-cup': launchCup(value); break;
      case 'car':
        state.selectCar(value);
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
      case 'difficulty':
        draft[action] = value;
        render();
        break;
      case 'apply':
        state.applySetup(draft.course, draft.difficulty);
        open('home');
        announce('경주 설정을 적용했어요.');
        break;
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
  });
  render();
  loadStage(canvas)
    .then(scene => {
      view = scene;
      stage.dataset.ready = 'true';
      refreshStage();
    })
    .catch(() => {
      stage.querySelector('.stage-error').hidden = false;
      stage.querySelector('.drag-label').hidden = true;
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
