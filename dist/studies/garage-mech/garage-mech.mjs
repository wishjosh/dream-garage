import {CARS, CATALOG, CATEGORIES, itemById, tuning} from '../../garage-core.mjs?v=master-cup-1';
import {CUPS, cupOpen, nextCupRound} from '../../race-cups.mjs?v=master-cup-1';
import {MEDAL_LEVELS, MEDAL_TARGETS, medalCount, medalTime} from '../../course-medals.mjs?v=medals-1';
import {LEVELS} from '../../opponent-difficulty.mjs?v=master-level-1';
import {RACE_COURSES} from '../../race-courses.mjs';
import {courseDiagram} from '../../race-hud.mjs?v=new-garage-default-2';
import {icon} from './garage-icons.mjs?v=garage-c-1';
import {CAR_NAMES, presentItem, stockColor} from '../../vehicle-presentation.mjs?v=cups-1';
import {createPreviewSession} from '../../garage-preview-core.mjs?v=master-cup-1';
import {bindDragRotation} from '../garage-preview/drag-rotation.mjs';
import {createGarageStudy, REVIEW_BALANCES} from './garage-mech-state.mjs?v=master-level-1';

const kinds = {tavaculo: '스포츠카', f2002: '오픈휠', porsche: '쿠페', 'rally-hatch': '해치백', 'muscle-coupe': '머슬카'};
const screens = {home: '차고', cars: '내 차', tuning: '튜닝', setup: '경주 설정', cups: '컵 대회', records: '기록'};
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
    ? go('cars', `<small>내 차 · ${CARS.indexOf(save.car)+1} / ${CARS.length}</small><strong class="car-name">${CAR_NAMES[save.car]}</strong>`, 'name-link', `aria-label="차량 목록, ${CAR_NAMES[save.car]}" data-car="${save.car}"`)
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
  return `<div class="home-grid"><section class="showroom"><div data-stage-slot></div><div class="cycle">${cycle('prev','이전')}${cycle('next','다음')}</div></section>
    <div class="overview">${go('setup', `<span class="map">${race.diagram}</span><span><small>다음 경주</small><strong>${race.shortName}</strong><em>${LEVELS[difficulty].name}</em></span>${icon('next')}`, 'card next-race')}
    ${studyMode ? '' : go('cups', `${icon('trophy',true)}<span><small>컵</small><strong>${cup.name}</strong>${bar(n,cup.courses.length)}</span><small>${n} / ${cup.courses.length}</small>`, 'card progress-card')}
    ${go('records', `${icon('medal',true)}<span><strong>메달</strong>${bar(medals,15)}</span><small>${medals} / 15</small>`, 'card progress-card')}</div>
    <nav class="tabs" aria-label="차고 메뉴">${tabs.map(([page,symbol,label])=>go(page,icon(symbol)+label,'',page==='home'?'aria-current="page"':'')).join('')}</nav>${startButton()}</div>
    ${studyMode ? `<aside class="review" aria-label="시안 검토">${REVIEW_BALANCES.map(n=>`<button data-action="balance" data-value="${n}">${cash(n)}</button>`).join('')}<button data-action="reset">시안 초기화</button></aside>` : ''}`;
}
export function vehiclePicker(save, directory = './assets/') {
  return `<section class="car-grid" aria-label="차량 목록">${CARS.map(car => `<button class="vehicle-card panel" data-action="car" data-value="${car}" ${pressed(car === save.car)}>
    <img src="${directory}${car}.webp" alt="" width="360" height="200"><strong>${CAR_NAMES[car]}</strong><small>${kinds[car]}</small>${car === save.car ? badge('check') : ''}</button>`).join('')}</section>`;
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
    header.innerHTML = topbar(screen, save, onSettings);
    if (screen === 'home') main.innerHTML = home(state.state, studyMode);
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
      case 'cycle': {
        const current = CARS.indexOf(state.state.save.car);
        const car = CARS[(current + (value === 'next' ? 1 : -1) + CARS.length) % CARS.length];
        state.selectCar(car);
        render();
        announce(CAR_NAMES[car] + ' 선택');
        break;
      }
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
