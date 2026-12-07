import {BACKUP_KEY, SAVE_KEY, createTransfer, parseTransfer} from '/save-transfer.mjs';

const frame = document.getElementById('game');
const output = document.getElementById('report');
const w = () => frame.contentWindow;
const doc = () => frame.contentDocument;
const game = selector => doc().querySelector(selector);
const host = () => game('#new-garage');
const garage = selector => host().shadowRoot.querySelector(selector);
const snapshot = () => w().__raceQA.snapshot();
const store = () => window.__dreamGarageReviewMemory;
const read = () => JSON.parse(store().get(SAVE_KEY));
const equals = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const checks = [];
const earlierErrors = [];
let beforeRace, lastPrize;

function check(label, passed, detail) {
  checks.push({label, passed, detail});
  output.textContent = checks.filter(result => result.passed).length + '건 통과 / ' + checks.length + '건';
  if (!passed) throw new Error(label + (detail ? ' · ' + JSON.stringify(detail) : ''));
}

function waitFor(predicate) {
  const deadline = performance.now() + 35000;
  return new Promise((resolve, reject) => {
    function wait() {
      const value = predicate();
      if (value) resolve(value);
      else if (performance.now() >= deadline) reject(new Error('검토 화면이 준비되지 않았어요. ' + (game('#fatal-message')?.textContent || '')));
      else setTimeout(wait, 35);
    }
    wait();
  });
}

async function ready() {
  await waitFor(() => w().__raceQA && game('#enter-garage') && !game('#enter-garage').disabled);
  if (!w().__cockpitReviewStorageIsolated) throw new Error('메모리 저장 격리가 필요해요.');
  w().__cockpitReviewSetFrozen(true);
}

function nextLoad(action) {
  earlierErrors.push(...(w().__cockpitReviewErrors || []));
  const loaded = new Promise(resolve => frame.addEventListener('load', resolve, {once: true}));
  action();
  return loaded.then(ready);
}

function load(isNew = true) {
  const url = new URL('/', location.href);
  url.search = 'qa=1&review=1&review-persist=1&handling-save=1';
  if (isNew) url.searchParams.set('garage', 'new');
  return nextLoad(() => { frame.src = url.href; });
}

function activate(element) {
  if (!element || element.disabled) throw new Error('활성화된 검사 버튼을 찾지 못했어요.');
  element.scrollIntoView({block: 'nearest', inline: 'nearest'});
  element.click();
}
const click = selector => activate(game(selector));
function action(name, value) {
  const selector = '[data-action=' + name + ']' + (value === undefined ? '' : '[data-value=' + value + ']');
  activate(garage(selector));
}
const screen = () => garage('#garage-study').dataset.screen;
const stage = () => garage('.stage');
const isNew = () => new URL(w().location.href).searchParams.get('garage') === 'new';
const mode = () => snapshot().mode;

function mainGarage(label, expected = 'home') {
  check(label, isNew() && !host().hidden && game('#menu').hidden && screen() === expected);
}

async function open() {
  await initial;
  check('오프닝에서 차고 열기', !game('#welcome').hidden && host().hidden);
  click('#enter-garage');
  mainGarage('표시가 있을 때 새 차고');
  const save = read();
  check('기존 키로 4,321 C·완주 12회·장착 설정 복원',
    save.version === 1 && save.coins === 4321 && save.races === 12 && save.garage.tavaculo.paint === 'paint-mint' &&
    save.garage.tavaculo.wheels === 'wheels-gold' && save.view === 'cockpit');
  check('구형 코스 기록 초기화는 본게임의 기존 기준 적용',
    w().__citySaveFixture.best.tavaculo === 29.5 && Object.keys(save.best).length === 0);
  check('시안 전용 도구와 저장 키 없음', !garage('.review') && [...store().keys()].every(key => !key.includes('garage-mech')));
  await waitFor(() => stage().dataset.angle || stage().querySelector('canvas').dataset.angle);
  const canvas = stage().querySelector('canvas');
  const beforeAngle = canvas.dataset.angle;
  stage().dispatchEvent(new (w().KeyboardEvent)('keydown', {key: 'ArrowLeft', bubbles: true}));
  const color = canvas.getContext('2d').getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data;
  check('회전판과 차량 3D 표시 및 회전', canvas.dataset.angle !== beforeAngle && color[3] > 0);
}

function buy() {
  action('screen', 'cars');
  check('차량 선택 화면에 다섯 대', garage('.car-grid').children.length === 5);
  action('car', 'porsche');
  check('차량 선택은 기존 car 필드 사용', read().car === 'porsche');
  action('car', 'tavaculo');
  action('screen', 'tuning');
  action('part', 'paint-sunset');
  action('buy');
  const save = read();
  check('구매만 하고 기존 도색·휠·엔진 유지',
    save.owned.includes('paint-sunset') && save.coins === 4071 && save.garage.tavaculo.paint === 'paint-mint' &&
    save.garage.tavaculo.wheels === 'wheels-gold' && save.garage.tavaculo.engine === 'engine-sprint');
  check('구매의 버전·완주 횟수·백업 유지', save.version === 1 && save.races === 12 && !store().has(BACKUP_KEY));
}

async function reload() {
  await nextLoad(() => w().location.reload());
  if (isNew()) click('#enter-garage');
}

async function equip() {
  await reload();
  mainGarage('다시 열면 새 차고');
  action('screen', 'tuning');
  action('part', 'paint-sunset');
  check('재접속 시 보유와 장착이 구분됨',
    garage('[data-action=buy]').disabled && !garage('[data-action=equip]').disabled && read().garage.tavaculo.paint === 'paint-mint');
  action('equip');
  check('무료 장착 후 장착값만 변경', read().garage.tavaculo.paint === 'paint-sunset' && read().coins === 4071);
}

function settings() {
  action('settings');
  check('설정·기록에 8개 옵션 제공', game('#new-garage-settings').open &&
    ['steering-mode', 'view-select', 'assist', 'auto-throttle', 'gaze-follow', 'body-motion', 'impact-audio', 'best'].every(id => game('#new-garage-settings #' + id)));
  click('#new-garage-settings [data-save-transfer-open]');
  check('같은 기록의 이동 화면', game('#save-transfer').open && game('#transfer-current').textContent.includes('4,071 C'));
  click('#transfer-close');
  click('#help-open');
  check('조작 방법 접근', game('#help').open);
  click('[data-close=help]');
  click('#credits-open');
  check('만든 자료 접근', game('#credits').open);
  click('[data-close=credits]');
  game('#new-garage-settings').close();
  action('screen', 'home');
  action('screen', 'setup');
  action('difficulty', 'rookie');
  action('apply');
  check('기존 난이도 키로 선택 기억', store().get('dream-garage:opponent-difficulty:v1') === 'rookie');
}

function start() {
  beforeRace = read();
  const canvas = stage().querySelector('canvas');
  action('start');
  const state = snapshot();
  check('새 차고 출전, 같은 차량·장착·난이도·시점으로 실제 경주 시작',
    state.mode === 'countdown' && state.car === beforeRace.car && state.difficulty === 'rookie' &&
    state.view === beforeRace.view && equals(state.loadout, beforeRace.garage[state.car]));
  check('출전 시 회전판 정지 및 이미지 버퍼 해제', host().hidden && canvas.width === 0 && canvas.height === 0);
  w().__raceQA.advance(3.6, {});
  const pedal = game('[data-control=throttle]');
  // Synthetic pointer ids cannot be captured by Chromium.
  pedal.setPointerCapture = () => {};
  try {
    pedal.dispatchEvent(new (w().PointerEvent)('pointerdown', {pointerType: 'touch', pointerId: 401, isPrimary: true, button: 0, bubbles: true}));
    w().__raceQA.advance(1.2, null);
    check('합성 터치 페달로 실제 가속', snapshot().input.throttle && snapshot().player.speed > 1);
  } finally {
    pedal.dispatchEvent(new (w().PointerEvent)('pointerup', {pointerType: 'touch', pointerId: 401, isPrimary: true, bubbles: true}));
    delete pedal.setPointerCapture;
  }
  w().__raceQA.advance(.1, null);
  check('손을 떼면 가속 입력 해제', !snapshot().input.throttle);
}

async function finish() {
  for (let seconds = 0; seconds < 220 && mode() === 'race'; seconds += 4) {
    w().__raceQA.advanceDriver(4);
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  const after = read();
  const state = snapshot();
  lastPrize = after.coins - beforeRace.coins;
  check('실제 물리 완주와 이번 경기 상금 1회', state.mode === 'result' && after.races === beforeRace.races + 1 &&
    [1000, 650, 400, 150].includes(lastPrize) && Number.isFinite(after.courseBest[state.courseId]?.[state.car]),
    {before: beforeRace.coins, after: after.coins, lastPrize, mode: state.mode, elapsed: state.elapsed, course: state.courseId});
  w().__raceQA.advanceDriver(5);
  check('결과에서 추가 주행 시 중복 지급 없음', equals(read(), after));
  return {elapsed: state.elapsed, prize: lastPrize, coins: after.coins, races: after.races, course: state.courseId};
}

async function returnHome() {
  const after = read();
  click('#result-menu');
  mainGarage('결과의 차고에서 꾸미기는 새 차고 홈');
  check('차고에서 수령한 상금과 다음 목표 즉시 반영',
    garage('.race-notice').textContent.includes(lastPrize.toLocaleString('ko-KR') + ' C') &&
    garage('.head-balance').textContent.includes(after.coins.toLocaleString('ko-KR')) && !!garage('.goal'));
  await reload();
  check('재접속 후 장착·상금·기록 유지', equals(read(), after));
  const file = createTransfer(after);
  check('격리 기록 파일 왕복', equals(parseTransfer(file).save, after));
}

function pauseReturn() {
  const before = read();
  action('start');
  click('#pause');
  check('실제 일시정지 화면', mode() === 'paused');
  click('#back-menu');
  mainGarage('일시정지에서 새 차고 복귀');
  check('미완주 복귀 시 잔액·기록 그대로', equals(read(), before));
}

async function switchCourse(key = 'rhythm') {
  const before = read();
  const difficulty = snapshot().difficulty;
  if (screen() !== 'setup') action('screen', 'setup');
  action('course', key);
  await nextLoad(() => action('apply'));
  mainGarage('다른 코스를 적용해도 새 차고 유지');
  check('코스와 기존 난이도 및 기록 유지', snapshot().courseId === 'geometry-' + key + '-1' &&
    snapshot().difficulty === difficulty && equals(read(), before));
}

async function coastalView() {
  await switchCourse('braking');
  action('settings');
  const view = game('#view-select');
  view.value = 'chase';
  view.dispatchEvent(new (w().Event)('change', {bubbles: true}));
  game('#new-garage-settings').close();
  action('start');
  click('#camera');
  check('해안 코스 보닛 시점에서도 v1에는 마지막 저장 시점 유지', snapshot().view === 'hood' && read().view === 'chase');
  click('#pause');
  click('#back-menu');
  action('start');
  check('보닛 시점으로 재출전해도 기록 형식 유지', mode() === 'countdown' && snapshot().view === 'hood' && read().view === 'chase');
  const before = read();
  await reload();
  check('보닛 시점으로 달린 뒤 기록을 다시 읽을 수 있음', equals(read(), before) && snapshot().view === 'chase');
}

function retry() {
  beforeRace = read();
  click('#again');
  check('결과에서 재도전하면 상금 중복 없이 그대로 출전',
    mode() === 'countdown' && host().hidden && isNew() && equals(read(), beforeRace));
  w().__raceQA.advance(3.6, {});
}

function chooseFromResult() {
  const after = read();
  click('#result-course');
  mainGarage('결과의 다른 코스 고르기는 새 차고의 경주 설정', 'setup');
  check('경주 설정으로 돌아오면 상금·기록 유지', equals(read(), after));
}

async function legacy() {
  const previous = read();
  await load(false);
  check('표시가 없으면 기존 차고', !host() && !game('#menu').hidden && !isNew() && equals(read(), previous));
  click('#start');
  check('기존 차고에서 실제 경주 출전', mode() === 'countdown');
  w().__raceQA.advance(4, {throttle: true});
  check('기존 차고의 경주가 주행으로 진행', mode() === 'race' && snapshot().player.speed > 0);
  click('#pause');
  click('#back-menu');
  check('일시정지에서 기존 차고 복귀', !game('#menu').hidden && !host() && equals(read(), previous));
  w().__cockpitReviewSetFrozen(false);
  await new Promise(resolve => w().requestAnimationFrame(resolve));
  w().__cockpitReviewSetFrozen(true);
}

async function shortage() {
  const saved = store().get(SAVE_KEY);
  try {
    store().set(SAVE_KEY, JSON.stringify({...read(), coins: 100}));
    await load();
    click('#enter-garage');
    action('screen', 'tuning');
    action('category', 'engine');
    action('part', 'engine-gt');
    const order = garage('.work-order');
    check('1,000 C 부족액과 순위별 4개 상금, 두 버튼 비활성',
      order.querySelector('.shortage').textContent.includes('1,000 C 부족') && order.querySelectorAll('.shortage li').length === 4 &&
      order.querySelector('[data-action=buy]').disabled && order.querySelector('[data-action=equip]').disabled && read().coins === 100);
  } finally {
    store().set(SAVE_KEY, saved);
  }
}

function summary() {
  return {
    viewport: [w().innerWidth, w().innerHeight],
    coarse: w().matchMedia('(pointer: coarse)').matches,
    passed: checks.filter(result => result.passed).length,
    checks,
    errors: [...earlierErrors, ...(w().__cockpitReviewErrors || [])],
    stored: read(),
  };
}

async function run() {
  await initial;
  checks.length = earlierErrors.length = 0;
  store().clear();
  await load();
  await open();
  buy();
  await equip();
  settings();
  start();
  await finish();
  await returnHome();
  pauseReturn();
  await switchCourse();
  await coastalView();
  await legacy();
  await shortage();
  check('모든 화면에서 콘솔 오류 0건', summary().errors.length === 0, summary().errors);
  return summary();
}

const initial = load(!new URLSearchParams(location.search).has('legacy'));
window.newGarageReview = {open, buy, equip, settings, start, finish, returnHome, pauseReturn, switchCourse,
  retry, chooseFromResult, coastalView, legacy, shortage, summary, run};
document.querySelector('header').classList.toggle('tools', new URLSearchParams(location.search).has('controls'));
document.getElementById('reload').onclick = () => reload().catch(error => { output.textContent = error.message; });
document.getElementById('switch').onclick = () => load(!isNew()).catch(error => { output.textContent = error.message; });
document.getElementById('run').onclick = () => run().catch(error => { output.textContent = error.message; });
initial.then(() => { output.textContent = '메모리 저장 · 준비 완료'; }).catch(error => { output.textContent = error.message; });
