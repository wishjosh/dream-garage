import {RACE_COURSES, raceCourse} from '../../race-courses.mjs?v=course-guide-1';
import {CASES, GRID_MS, ROUND_MS, createMeasurement, frameStatistics} from './measurement.mjs?v=opponent-detail-1';
import {createReplay} from './replay.mjs?v=opponent-detail-1';

const byId = id => document.getElementById(id);
const canvas = byId('world');
const fields = [...byId('options').querySelectorAll('select')];
const params = new URLSearchParams(location.search);
const course = raceCourse(params.get('course') ?? 'tour');
const labelFor = item => item.key === 'tour' ? item.name + ' (시티 투어)' : item.name;
const courseName = labelFor(course);
for (const item of RACE_COURSES) {
  byId('course').append(new Option(labelFor(item), item.key));
}
byId('course').value = course.key;
for (const field of fields.slice(1)) {
  const value = params.get(field.id);
  if ([...field.options].some(option => option.value === value)) field.value = value;
}

const readOptions = () => ({
  count: Number(byId('count').value),
  mirrors: byId('mirrors').value === 'on',
  shadows: byId('shadows').value === 'on',
  detail: byId('detail').value,
  ratio: byId('ratio').value,
  view: byId('view').value,
});

let replay, run, measuredView, configured, replayStart, previous, raf, viewport;
let manual = readOptions();
let playing = true, suspended = false;
let liveStart, liveSamples = [];
let latest = null;

function status(message) {
  if (byId('status').textContent !== message) byId('status').textContent = message;
}

function setBusy(busy) {
  byId('options').disabled = busy;
  byId('measure').disabled = busy;
  byId('measure').textContent = busy ? '자동 측정 중' : '자동 측정';
  byId('replay').disabled = busy;
  byId('settings').hidden = busy;
  if (busy) byId('settings').open = false;
}

function paintResults() {
  byId('results').hidden = run.rows.length === 0;
  byId('result-course').textContent = courseName + ' · ' + measuredView + ' · 조건별 15초';
  byId('result-rows').replaceChildren(...run.rows.map(({label, stats, reason}) => {
    const row = document.createElement('tr');
    const name = document.createElement('th');
    name.scope = 'row';
    name.textContent = label;
    row.append(name);
    if (reason) {
      const invalid = row.insertCell();
      invalid.colSpan = 5;
      invalid.textContent = '무효 · ' + reason;
    } else {
      for (const value of [stats.fps, stats.lowFps, stats.worstMs]) row.insertCell().textContent = value.toFixed(1);
      for (const value of [stats.calls, stats.triangles]) row.insertCell().textContent = value?.toLocaleString('ko-KR') ?? '—';
    }
    return row;
  }));
  if (!run.current) {
    playing = false;
    setBusy(false);
    const invalid = run.rows.filter(row => row.reason).length;
    status(invalid ? '측정 완료 · 무효 ' + invalid + '회 · 결과를 캡처하세요' : '측정 완료 · 결과를 캡처하세요');
  }
}

function publishLive(stats, render) {
  byId('fps').textContent = stats?.fps.toFixed(1) ?? '—';
  byId('low').textContent = stats?.lowFps.toFixed(1) ?? '—';
  byId('worst').textContent = stats?.worstMs.toFixed(1) ?? '—';
  byId('calls').textContent = render?.calls.toLocaleString('ko-KR') ?? '—';
  byId('triangles').textContent = render?.triangles.toLocaleString('ko-KR') ?? '—';
  byId('current-ratio').textContent = render?.ratio.toFixed(2) ?? '—';
}

function resetLive(now) {
  liveSamples = [];
  liveStart = now;
  previous = now;
}

function startReplay(now, options) {
  replay.reset(options);
  configured = options;
  replayStart = now;
  resetLive(now);
}

function queueFrame() {
  if (!raf && replay && !document.hidden) raf = requestAnimationFrame(frame);
}

function frame(now) {
  raf = 0;
  if (document.hidden) return;

  let elapsed = 0;
  if (run?.current) {
    const {label, options} = run.current;
    if (configured !== options) startReplay(now, options);
    const tick = run.tick(now, Date.now());
    if (!tick) {
      paintResults();
      queueFrame();
      return;
    }
    ({elapsed} = tick);
    const position = (run.rows.length + 1) + '/' + CASES.length + ' · ' + label;
    status(position + (tick.warming ? ' · 준비' : ' · ' + Math.ceil((ROUND_MS - elapsed) / 1000) + '초 남음'));
  } else {
    if (configured !== manual || (playing && now - replayStart >= ROUND_MS)) startReplay(now, manual);
    elapsed = playing ? now - replayStart : 0;
  }

  const dt = previous === undefined ? 0 : now - previous;
  previous = now;
  const rendering = replay.render(now, elapsed, dt);
  latest = rendering;
  run?.recordRendering(rendering);
  const phase = elapsed < GRID_MS ? '출발선' : '첫 코너';
  const sceneName = courseName + ' · ' + phase + ' · ' + configured.count + '대';
  if (byId('scene-name').textContent !== sceneName) byId('scene-name').textContent = sceneName;
  if (dt > 0) liveSamples.push(dt);
  if (!playing || now - liveStart >= 1000) {
    publishLive(frameStatistics(liveSamples), rendering);
    liveSamples = [];
    liveStart = now;
  }
  if (playing) queueFrame();
}

function manualReplay() {
  playing = true;
  configured = null;
  publishLive(null, null);
  status('출발선과 첫 코너를 반복 재생합니다');
  queueFrame();
}

function invalidate(reason) {
  if (!run?.started) return;
  run.invalidate(reason);
  configured = null;
  paintResults();
}

function background() {
  if (suspended) return;
  suspended = true;
  previous = undefined;
  invalidate('화면 잠금 또는 탭 전환');
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) background();
  else {
    suspended = false;
    if (!run?.current && playing) configured = null;
    queueFrame();
  }
});
addEventListener('pagehide', background);
addEventListener('pageshow', () => {
  if (!document.hidden) {
    suspended = false;
    queueFrame();
  }
});
addEventListener('resize', () => {
  if (!replay || (viewport[0] === innerWidth && viewport[1] === innerHeight)) return;
  viewport = [innerWidth, innerHeight];
  invalidate('화면 크기가 바뀜');
  replay.resize();
  configured = null;
  queueFrame();
});

byId('options').addEventListener('change', event => {
  if (event.target.id === 'course') {
    const url = new URL(location.href);
    for (const field of fields) url.searchParams.set(field.id, field.value);
    location.assign(url.href);
    return;
  }
  manual = readOptions();
  manualReplay();
});
byId('measure').addEventListener('click', () => {
  measuredView = byId('view').selectedOptions[0].textContent;
  run = createMeasurement({view: manual.view});
  configured = null;
  playing = true;
  paintResults();
  publishLive(null, null);
  setBusy(true);
  queueFrame();
});
byId('replay').addEventListener('click', manualReplay);

try {
  replay = await createReplay(canvas, course);
  viewport = [innerWidth, innerHeight];
  if (params.get('qa') === '1') {
    window.__trafficSix = () => ({...replay.snapshot(), rendering: latest, rows: run?.rows ?? []});
  }
  setBusy(false);
  manualReplay();
} catch (error) {
  status('차량이나 코스를 불러오지 못했습니다. 새로고침해 주세요.');
  console.error(error);
}
