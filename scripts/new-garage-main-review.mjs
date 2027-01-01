import {ACTIVE_CARS,DEFAULT_CAR,VEHICLES} from '/race-coupes/catalog.mjs';
import {garageControls} from '/__qa__/garage-review-controls.mjs';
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
const {settled} = garageControls(frame);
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
  w().__cockpitReviewSetFrozen(!new URLSearchParams(location.search).has('play'));
}

async function nextLoad(action) {
  earlierErrors.push(...(w().__cockpitReviewErrors || []));
  const loaded = new Promise(resolve => frame.addEventListener('load', resolve, {once: true}));
  await action();
  return loaded.then(ready);
}

function load(marked = false) {
  const url = new URL('/', location.href);
  url.search = 'qa=1&review=1&review-persist=1&handling-save=1';
  if (marked) url.searchParams.set('garage', 'new');
  return nextLoad(() => { frame.src = url.href; });
}

async function activate(element) {
  if (!element || element.disabled) throw new Error('활성화된 검사 버튼을 찾지 못했어요.');
  element.scrollIntoView({block: 'nearest', inline: 'nearest'});
  const action = element.dataset.action;
  const probe = ['start','launch-cup','qualify','skip','course'].includes(action) && element.getAttribute('aria-pressed') !== 'true';
  let calls = 0;
  const count = () => { calls++; };
  if (probe) element.addEventListener('click', count);
  element.click();
  if (probe) {
    const layer = game('#tap-progress');
    check('누른 즉시 진행 표시 · ' + action, !layer.hidden && element.getAttribute('aria-busy') === 'true');
    element.click();
    const other = garage('[data-action=settings]');
    other?.click();
    check('진행 중 중복·다른 버튼 차단 · ' + action, calls === 1 && !game('#new-garage-settings').open);
    element.removeEventListener('click', count);
  }
  await settled();
  if (probe && element.ownerDocument === doc()) check('동작 후 진행 표시 해제 · ' + action, game('#tap-progress').hidden);
}
const click = selector => activate(game(selector));
function action(name, value) {
  const selector = '[data-action=' + name + ']' + (value === undefined ? '' : '[data-value=' + value + ']');
  return activate(garage(selector));
}
const screen = () => garage('#garage-study').dataset.screen;
const stage = () => garage('.stage');
const garageCanvas = () => garage('.garage-canvas');
const marked = () => new URL(w().location.href).searchParams.get('garage') === 'new';
const mode = () => snapshot().mode;

function mainGarage(label, expected = 'home') {
  check(label, !host().hidden && !game('#menu') && screen() === expected);
}

async function open() {
  await initial;
  check('오프닝에서 차고 열기', !game('#welcome').hidden && host().hidden);
  await click('#enter-garage');
  check('기본 주소에 차고 표시 없음', !marked());
  mainGarage('표시가 없어도 새 차고');
  const save = read();
  check('기존 키로 4,321 C·완주 12회·장착 설정 복원',
    save.version === 1 && save.coins === 4321 && save.races === 12 && save.garage.tavaculo.paint === 'paint-mint' &&
    save.garage.tavaculo.wheels === 'wheels-gold' && save.view === 'chase');
  check('구형 코스 기록 초기화는 본게임의 기존 기준 적용',
    w().__citySaveFixture.best.tavaculo === 29.5 && Object.keys(save.best).length === 0);
  check('시안 전용 도구와 저장 키 없음', !garage('.review') && [...store().keys()].every(key => !key.includes('garage-mech')));
  const canvas = garageCanvas();
  await waitFor(() => canvas.dataset.angle);
  const beforeAngle = canvas.dataset.angle;
  stage().dispatchEvent(new (w().KeyboardEvent)('keydown', {key: 'ArrowLeft', bubbles: true}));
  const color = canvas.getContext('2d').getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data;
  check('회전판과 차량 3D 표시 및 회전', canvas.dataset.angle !== beforeAngle && color[3] > 0);
}

async function buy() {
  await action('cycle','prev');
  check('화살표로 무료 차를 바로 선택',read().cups.garageCoupes.car === ACTIVE_CARS.filter(id=>!VEHICLES[id].price).at(-1));
  await action('screen','cars');
  check('차량 목록과 무료 차',garage('.car-lineup').querySelectorAll('.vehicle-card').length === ACTIVE_CARS.length && !garage('[data-action=buy-car]'));
  await action('car', DEFAULT_CAR);
  await action('choose-car', DEFAULT_CAR);
  check('차량 선택 뒤 이전 차 선택도 보존', read().cups.garageCoupes.car === DEFAULT_CAR && read().car === 'tavaculo');
  await action('screen', 'exterior');
  await action('look', 'paint-sunset');
  check('미리보기는 장착을 저장하지 않음', garage('.look-heading').textContent.includes('미리 보는 중') && read().cups.garageCoupes.garage[DEFAULT_CAR].paint === 'paint-mint');
  await action('buy-look');
  const save = read();
  check('산 색은 바로 사용하고 이전 차의 색·휠·엔진은 유지',
    save.owned.includes('paint-sunset') && save.coins === 3921 && save.cups.garageCoupes.garage[DEFAULT_CAR].paint === 'paint-sunset' && save.garage.tavaculo.paint === 'paint-mint' &&
    save.garage.tavaculo.wheels === 'wheels-gold' && save.garage.tavaculo.engine === 'engine-sprint');
  check('구매의 버전·완주 횟수·백업 유지', save.version === 1 && save.races === 12 && !store().has(BACKUP_KEY));
}

async function shortTuningStage() {
  const originalStyle = frame.style.cssText;
  try {
    frame.style.cssText = 'flex:none;width:740px;height:360px';
    await action('look', 'paint-mint');
    await action('screen', 'home');
    await action('screen', 'performance');
    await action('category','engine');
    await action('part','engine-gt');
    const canvas = garageCanvas();
    const details = garage('.work-order');
    await waitFor(() => canvas.width > 0 && stage().getBoundingClientRect().right <= details.getBoundingClientRect().left);
    const chooser = garage('.category-strip').getBoundingClientRect();
    const stageRect = stage().getBoundingClientRect();
    check('성능은 차 아래 분류 세 칸과 오른쪽 부품 판', chooser.top >= stageRect.bottom &&
      garage('.category-strip').children.length === 3 && garage('.category-strip .badge') === null);
    check('GT 엔진 선 그림과 바뀐 성능 두 항목', !!garage('.part-picture svg') &&
      garage('.stat-row').children.length === 2 && garage('.stat-track').children.length === 2);
    check('미보유 상품은 가격, 보유 상품은 표시 없음', !!garage('[data-value=engine-gt] .tag') &&
      !garage('[data-value=engine-stock] .tag'));
    const area = canvas.getBoundingClientRect();
    const sx = canvas.width / area.width, sy = canvas.height / area.height;
    const pixels = canvas.getContext('2d').getImageData((stageRect.left-area.left)*sx,(stageRect.top-area.top)*sy,
      stageRect.width*sx,stageRect.height*sy).data;
    // The mint fixture has a bright body against the dark stage. A clipped car left only its mirror.
    let bright = 0;
    for (let i=0;i<pixels.length;i+=4) {
      if (pixels[i+1] > 120 && pixels[i+2] > 110) bright++;
    }
    const coverage = bright / (pixels.length/4);
    check('740×360 성능 비교 중 차량 본체 렌더',coverage > .025,{coverage});
  } finally {
    frame.style.cssText = originalStyle;
  }
}

async function reload() {
  await nextLoad(() => w().location.reload());
  await click('#enter-garage');
}

async function equip() {
  await reload();
  mainGarage('다시 열면 새 차고');
  await action('screen', 'exterior');
  check('재접속 시 보유와 사용이 구분됨',
    !garage('[data-value=paint-sunset] .tag') && !garage('[data-value=paint-sunset] .badge') && read().cups.garageCoupes.garage[DEFAULT_CAR].paint === 'paint-mint');
  await action('look', 'paint-sunset');
  check('무료 장착 후 장착값만 변경', read().cups.garageCoupes.garage[DEFAULT_CAR].paint === 'paint-sunset' && read().coins === 3921);
}

async function settings() {
  await action('settings');
  check('설정·기록에 8개 옵션 제공', game('#new-garage-settings').open &&
    ['steering-mode', 'view-select', 'assist', 'auto-throttle', 'body-motion', 'impact-audio', 'best'].every(id => game('#new-garage-settings #' + id)));
  await click('#new-garage-settings [data-save-transfer-open]');
  check('같은 기록의 이동 화면', game('#save-transfer').open && game('#transfer-current').textContent.includes('3,921 C'));
  await click('#transfer-close');
  await click('#help-open');
  check('조작 방법 접근', game('#help').open);
  await click('[data-close=help]');
  await click('#credits-open');
  check('만든 자료 접근', game('#credits').open);
  await click('[data-close=credits]');
  game('#new-garage-settings').close();
  await action('screen', 'home');
  await action('screen', 'setup');
  await action('difficulty', 'rookie');
  check('선택 후 경주 설정에서 바로 출전 가능', screen()==='setup' && !garage('[data-action=start]').disabled);
  check('기존 난이도 키로 선택 기억', store().get('dream-garage:opponent-difficulty:v1') === 'rookie');
}

async function start(testTouch = true) {
  beforeRace = read();
  const canvas = garageCanvas();
  await action('start');
  const state = snapshot();
  check('새 차고 출전, 같은 차량·장착·난이도·시점으로 실제 경주 시작',
    state.mode === 'countdown' && state.car === beforeRace.cups.garageCoupes.car && state.difficulty === 'rookie' &&
    state.view === beforeRace.view && equals(state.loadout, beforeRace.cups.garageCoupes.garage[state.car]));
  check('출전 시 회전판 정지 및 이미지 버퍼 해제', host().hidden && canvas?.width === 0 && canvas.height === 0);
  w().__raceQA.advance(3.6, {});
  if (!testTouch) return;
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
  const models=w().performance.getEntriesByType('resource').map(r=>new URL(r.name).pathname)
    .filter(path=>/\.glb(?:\.gz)?$/i.test(path));
  check('쿠페 네 모델을 받고 이전 차체는 요청하지 않음',
    ['c-near','d-near','c-far','d-far'].every(id=>models.some(p=>p.endsWith('/race-coupes/'+id+'.glb'))) &&
    !models.some(p=>/f2002|tavaculo|porsche|ferrari|rally-hatch|muscle-coupe/i.test(p)),models);
  lastPrize = after.coins - beforeRace.coins;
  check('실제 물리 완주와 이번 경기 상금 1회', state.mode === 'result' && after.races === beforeRace.races + 1 &&
    [400, 280, 200, 120, 80, 40].includes(lastPrize - state.medalBonus) && Number.isFinite(after.cups.garageCoupes.courseBest[state.courseId]?.[state.car]),
    {before: beforeRace.coins, after: after.coins, lastPrize, mode: state.mode, elapsed: state.elapsed, course: state.courseId});
  w().__raceQA.advanceDriver(5);
  check('결과에서 추가 주행 시 중복 지급 없음', equals(read(), after));
  return {elapsed: state.elapsed, prize: lastPrize, coins: after.coins, races: after.races, course: state.courseId};
}

function checkResultLayout() {
  const originalStyle = frame.style.cssText;
  const panel = game('#result .compact');
  const selectors = ['#result-title', '#result-rank', '#result-course-name', '#result-time',
    '#prize', '#total-prize', '#record-note', '#medal-note', '#again', '#result-course', '#result-menu'];
  try {
    for (const [width, height] of [[852, 393], [740, 360], [393, 852]]) {
      frame.style.cssText = 'flex:none;width:' + width + 'px;height:' + height + 'px';
      const bounds = panel.getBoundingClientRect();
      const obscured = selectors.filter(selector => {
        const element = game(selector);
        const rect = element.getBoundingClientRect();
        const target = doc().elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
        return rect.top < bounds.top || rect.bottom > bounds.bottom || !element.contains(target)
          || (element.tagName === 'BUTTON' && rect.height < 44);
      });
      check('결과 화면 정보와 버튼이 스크롤 없이 표시됨 · ' + width + '×' + height,
        w().innerWidth === width && w().innerHeight === height && panel.scrollHeight === panel.clientHeight
          && obscured.length === 0, {obscured, height: panel.clientHeight, content: panel.scrollHeight});
    }
  } finally {
    frame.style.cssText = originalStyle;
  }
}

async function returnHome() {
  const after = read();
  await click('#result-menu');
  mainGarage('결과의 차고에서 꾸미기는 새 차고 홈');
  check('차고에서 수령한 상금과 메달 즉시 반영',
    garage('.race-notice').textContent.includes(lastPrize.toLocaleString('ko-KR') + ' C') &&
    garage('.head-balance').textContent.includes(after.coins.toLocaleString('ko-KR')) && garage('[data-value=records]').textContent.includes('/ 24'));
  await reload();
  check('재접속 후 장착·상금·기록 유지', equals(read(), after));
  const file = createTransfer(after);
  check('격리 기록 파일 왕복', equals(parseTransfer(file).save, after));
}

async function transferLegacySave() {
  const before = read();
  const legacy = {...before,cups:{...before.cups}, coins: 4321, races: 12, car: 'tavaculo', garage: {
    tavaculo: {...before.garage.tavaculo, paint: 'paint-mint'},
    f2002: before.garage.f2002,
  }};
  delete legacy.cups.garageCoupes;
  const file = JSON.parse(createTransfer(before));
  file.save = legacy;
  await action('settings');
  await click('#new-garage-settings [data-save-transfer-open]');
  const input = game('#transfer-file');
  const data = new (w().DataTransfer)();
  data.items.add(new (w().File)([JSON.stringify(file)], 'legacy-garage.json', {type: 'application/json'}));
  input.files = data.files;
  input.dispatchEvent(new (w().Event)('change', {bubbles: true}));
  await waitFor(() => !game('#transfer-apply').disabled);
  check('구형 기록 미리보기는 현재 기록을 바꾸지 않음', equals(read(), before));
  await click('#transfer-apply');
  await click('#transfer-close');
  mainGarage('구형 기록을 옮기고 닫으면 새 차고 홈');
  const imported = read();
  check('구형 v1 상금·완주·보유품·장착·기록 복원', imported.version === 1 && imported.coins === 4321 &&
    imported.races === 12 && imported.garage.tavaculo.paint === 'paint-mint' && imported.garage.tavaculo.wheels === 'wheels-gold' &&
    equals(imported.owned, before.owned) && equals(imported.courseBest, before.courseBest) && imported.garage.porsche.paint === 'paint-stock');
  check('이전 기록 백업과 가져온 화면 확인', JSON.parse(store().get(BACKUP_KEY)).raw === JSON.stringify(before) &&
    garage('.head-balance').textContent.includes('4,321') && !game('#new-garage-settings').open);
  await reload();
  check('옮긴 구형 기록도 다시 열면 유지', equals(read(), imported));
}

async function pauseReturn() {
  const before = read();
  await action('start');
  await click('#pause');
  check('실제 일시정지 화면', mode() === 'paused');
  await click('#back-menu');
  mainGarage('일시정지에서 새 차고 복귀');
  check('미완주 복귀 시 잔액·기록 그대로', equals(read(), before));
}

async function switchCourse(key = 'rhythm') {
  const before = read();
  const difficulty = snapshot().difficulty;
  if (screen() !== 'setup') await action('screen', 'setup');
  await nextLoad(() => action('course', key));
  mainGarage('다른 코스를 즉시 적용하고 경주 설정 유지','setup');
  check('코스와 기존 난이도 및 기록 유지', snapshot().courseId === 'geometry-' + key + '-1' &&
    snapshot().difficulty === difficulty && equals(read(), before));
}

async function coastalView() {
  await switchCourse('braking');
  await action('settings');
  const view = game('#view-select');
  view.value = 'chase';
  view.dispatchEvent(new (w().Event)('change', {bubbles: true}));
  game('#new-garage-settings').close();
  await action('start');
  await click('#camera');
  check('브레이크 루프에서 보닛 시점을 v1에 저장', snapshot().view === 'hood' && read().view === 'hood');
  await click('#pause');
  await click('#back-menu');
  await action('start');
  check('보닛 시점으로 재출전해도 기록 형식 유지', mode() === 'countdown' && snapshot().view === 'hood' && read().view === 'hood');
  const before = read();
  await reload();
  check('게임을 다시 열면 보닛 시점과 기록 복원', equals(read(), before) && snapshot().view === 'hood' && game('#view-select').value === 'hood');
}

async function retry() {
  beforeRace = read();
  await click('#again');
  check('결과에서 재도전하면 상금 중복 없이 그대로 출전',
    mode() === 'countdown' && host().hidden && equals(read(), beforeRace));
  w().__raceQA.advance(3.6, {});
}

async function chooseFromResult() {
  const after = read();
  await click('#result-course');
  mainGarage('결과의 다른 코스 고르기는 새 차고의 경주 설정', 'setup');
  check('경주 설정으로 돌아오면 상금·기록 유지', equals(read(), after));
}

async function sharedLink() {
  const previous = read();
  await load(true);
  await click('#enter-garage');
  mainGarage('공유된 ?garage=new 주소에도 같은 차고');
  check('공유 주소에서도 같은 저장을 읽음', marked() && equals(read(), previous));
}

async function shortage() {
  const saved = store().get(SAVE_KEY);
  try {
    store().set(SAVE_KEY, JSON.stringify({...read(), coins: 100}));
    await load();
    await click('#enter-garage');
    await action('screen', 'performance');
    await action('category', 'engine');
    await action('part', 'engine-gt');
    const order = garage('.work-order');
    check('1,900 C 부족액과 구매 불가', order.querySelector('[data-action=buy]').disabled &&
      order.querySelector('[data-action=buy]').textContent.includes('1,900 C 부족') && !order.querySelector('[data-action=equip]') && read().coins === 100);
    await action('screen','home');
    await action('screen','exterior');
    await action('look-group','wheels');
    await action('look','wheels-club-cup');
    check('컵 보상 잠금',garage('[data-action=buy-look]').disabled && garage('[data-action=buy-look]').textContent.includes('클럽 컵'));
    await action('screen','home');
    await action('screen','records');
    check('코스 기록 열한 줄과 두 방식의 컵 열 개',garage('.record-groups').querySelectorAll('.record-row').length===11 && garage('.honours').children.length===10);
    await action('screen','home');
    await action('screen','cups');
    check('컵 다섯 개와 잠긴 컵',garage('.cup-cards').children.length===5 && garage('[data-value=club]').disabled);
    await action('cup-entry','rookie');
    await action('skip','rookie');
    const token = read().cups.runs.rookie.token;
    check('루키 컵 첫 경기 시작',mode()==='countdown' && snapshot().cupRound.token===token);
    await click('#pause');
    await click('#back-menu');
    if (screen()!=='cups') await action('screen','cups');
    check('컵 이어 달리기 버튼',garage('[data-value=rookie]').textContent.includes('이어 달리기'));
    await action('launch-cup','rookie');
    check('저장된 컵 경기 이어 달리기',snapshot().cupRound.token===token && read().cups.runs.rookie.rounds.length===0);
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

async function run({checkpoint = async () => {}} = {}) {
  await initial;
  checks.length = earlierErrors.length = 0;
  store().clear();
  await load();
  await open();
  await checkpoint('home');
  await buy();
  await shortTuningStage();
  await equip();
  await checkpoint('equipped');
  await settings();
  await start();
  const firstRace = await finish();
  checkResultLayout();
  await checkpoint('result');
  await returnHome();
  await checkpoint('reopened');
  await start(false);
  await finish();
  await retry();
  await finish();
  await chooseFromResult();
  await transferLegacySave();
  await pauseReturn();
  await switchCourse();
  await coastalView();
  await sharedLink();
  await shortage();
  check('모든 화면에서 콘솔 오류 0건', summary().errors.length === 0, summary().errors);
  return {...summary(), firstRace};
}

const initial = load(new URLSearchParams(location.search).has('marked'));
window.newGarageReview = {open, buy, equip, settings, start, finish, returnHome, pauseReturn, switchCourse,
  retry, chooseFromResult, coastalView, sharedLink, shortage, transferLegacySave, summary, run};
document.querySelector('header').classList.toggle('tools', new URLSearchParams(location.search).has('controls'));
document.getElementById('reload').onclick = () => reload().catch(error => { output.textContent = error.message; });
document.getElementById('switch').onclick = () => load(!marked()).catch(error => { output.textContent = error.message; });
document.getElementById('run').onclick = () => run().catch(error => { output.textContent = error.message; });
initial.then(() => { output.textContent = '메모리 저장 · 준비 완료'; }).catch(error => { output.textContent = error.message; });
