import * as T from '../../vendor/three.module.js';
import {viewNames} from '../../race-views.mjs?v=exterior-views-1';
import {CAR_NAMES} from '../../vehicle-presentation.mjs';
import {frameStatistics, ROUND_MS} from '../traffic-six/measurement.mjs';
import {createMotionCue, EFFECTS, LEVELS, markerPass, passingCar, PRESETS, presetLevels, presetOf, SCENES, speedPresentation} from './effects.mjs?v=exterior-views-1';
import {createEdgeStreaks, createRoadsideMarkers} from './visuals.mjs';

const $ = id => document.getElementById(id);

export function installSpeedFeel({scene, track, groundHeight, start, restart, getView, getCar, reducedMotion}) {
  const motion = createMotionCue(), markers = createRoadsideMarkers(scene, track, groundHeight);
  const streaks = createEdgeStreaks(document);
  const localX = new T.Vector3(1, 0, 0), localZ = new T.Vector3(0, 0, 1);

  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = new URL('./style.css', import.meta.url).href;
  document.head.append(stylesheet);
  document.body.classList.add('speed-feel-study');

  let levels = presetLevels(0), sceneName = 'start', presentation = null;
  let previousS = 0, previousAhead = new Map(), pass = 0, passAt = -Infinity;
  let samples = null;
  const results = new Map();
  const pause = $('pause-menu').querySelector('.compact'), board = document.createElement('section');
  board.className = 'speed-feel-board';
  board.setAttribute('aria-labelledby', 'speed-feel-heading');
  board.innerHTML = `
    <header><h2 id="speed-feel-heading">속도감 비교</h2><div class="speed-feel-actions"></div></header>
    <div class="speed-feel-grid">
      <div class="speed-feel-run">
        <fieldset><legend>장면</legend><div class="speed-feel-buttons">${Object.entries(SCENES).map(([key, scene]) => `<button type="button" data-speed-scene="${key}">${scene.label}</button>`).join('')}</div></fieldset>
        <p id="speed-feel-scene-note"></p>
        <label class="speed-feel-car">차량 <select id="speed-feel-car">${Object.entries(CAR_NAMES).map(([key, name]) => `<option value="${key}">${name}</option>`).join('')}</select></label>
        <table aria-label="같은 장면과 시점에서 기록한 프레임 성능">
          <thead><tr><th scope="col">15초</th><th scope="col">FPS</th><th scope="col">1% low</th><th scope="col">최대 ms</th></tr></thead>
          <tbody>${PRESETS.map((name, idx) => `<tr><th scope="row">${name}</th><td id="speed-feel-stats-${idx}" colspan="3">—</td></tr>`).join('')}</tbody>
        </table>
        <p id="speed-feel-context"></p>
        <button id="speed-feel-remeasure" type="button">측정 다시 시작</button>
      </div>
      <div class="speed-feel-effects">
        <fieldset><legend>효과 묶음</legend><div class="speed-feel-buttons">${PRESETS.map((name, idx) => `<button type="button" data-speed-preset="${idx}">${name}</button>`).join('')}</div></fieldset>
        <div class="speed-feel-settings">
          ${Object.entries(EFFECTS).map(([key, name]) => `<label>${name}<select data-speed-effect="${key}"><option value="0">끔</option><option value="1">약</option><option value="2">강</option></select></label>`).join('')}
        </div>
      </div>
    </div>`;
  for (const item of pause.children) item.hidden = true;
  pause.append(board);
  board.querySelector('.speed-feel-actions').append($('resume'), $('restart'));
  $('resume').hidden = $('restart').hidden = false;
  $('restart').textContent = '이 장면 다시';
  $('restart').onclick = restart;
  const mute = $('pause-impact-audio').closest('label');
  mute.hidden = false;
  board.querySelector('.speed-feel-effects').append(mute);
  $('pause').textContent = '비교';
  $('pause').setAttribute('aria-label', '일시정지 및 속도감 비교');
  const summary = document.createElement('output');
  summary.className = 'speed-feel-summary';
  $('hud').append(summary);

  function contextKey() {
    return [sceneName, getCar(), getView(), innerWidth, innerHeight].join('/');
  }
  function records() { return results.get(contextKey()); }
  function updateBoard() {
    const preset = presetOf(levels);
    for (const button of board.querySelectorAll('[data-speed-preset]')) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.speedPreset) === preset));
    }
    for (const button of board.querySelectorAll('[data-speed-scene]')) {
      button.setAttribute('aria-pressed', String(button.dataset.speedScene === sceneName));
    }
    for (const select of board.querySelectorAll('[data-speed-effect]')) select.value = levels[select.dataset.speedEffect];
    $('speed-feel-car').value = getCar();
    $('speed-feel-scene-note').textContent = '브레이크 루프 · ' + SCENES[sceneName].hint;
    const ratios = [...new Set((records() || []).filter(Boolean).map(row => row.pixelRatio))];
    $('speed-feel-context').textContent = viewNames[getView()] + ' · ' + innerWidth + ' × ' + innerHeight
      + (ratios.length ? ' · 렌더 배율 ' + ratios.join(' / ') : ' · 주행 시 자동 측정');
    for (let i = 0; i < PRESETS.length; i++) {
      const stats = records()?.[i], cell = $('speed-feel-stats-' + i);
      cell.parentElement.querySelectorAll('td:not(:first-of-type)').forEach(extra => extra.remove());
      cell.colSpan = stats ? 1 : 3;
      cell.textContent = stats ? stats.fps.toFixed(1) : '—';
      if (stats) {
        for (const metric of [stats.lowFps, stats.worstMs]) {
          cell.parentElement.insertCell().textContent = metric.toFixed(1);
        }
      }
    }
    const stats = records()?.[preset];
    summary.textContent = SCENES[sceneName].label + ' · ' + (PRESETS[preset] ?? '개별')
      + (stats ? ' · ' + stats.fps.toFixed(0) + ' FPS' : '');
  }

  for (const button of board.querySelectorAll('[data-speed-preset]')) button.onclick = () => {
    levels = presetLevels(Number(button.dataset.speedPreset));
    changeEffects();
  };
  for (const select of board.querySelectorAll('[data-speed-effect]')) select.onchange = () => {
    levels[select.dataset.speedEffect] = Number(select.value);
    changeEffects();
  };
  for (const button of board.querySelectorAll('[data-speed-scene]')) button.onclick = () => {
    sceneName = button.dataset.speedScene;
    start();
  };
  $('speed-feel-car').onchange = event => start(event.target.value);
  $('speed-feel-remeasure').onclick = () => {
    results.delete(contextKey());
    samples = null;
    updateBoard();
  };

  function changeEffects() {
    samples = null;
    pass = 0;
    previousAhead.clear();
    markers.setLevel(levels.markers);
    updateBoard();
  }

  function reset(player) {
    motion.reset(player.forwardSpeed);
    previousS = player.s;
    previousAhead.clear();
    pass = 0;
    passAt = -Infinity;
    samples = null;
    updateBoard();
  }
  function step(player, racers, dt) {
    motion.step(player.forwardSpeed, dt);
    if (!levels.sound) {
      previousS = player.s;
      return;
    }
    const {time} = motion.current;
    let strength = levels.markers && player.forwardSpeed > 14
      ? markerPass(previousS, player, track.length, markers.spacing(levels.markers), markers.gap / 2) : 0;
    previousS = player.s;
    for (let i = 1; i < racers.length; i++) {
      const rival = racers[i], crossing = passingCar(player, rival, previousAhead.get(rival.id));
      previousAhead.set(rival.id, crossing.ahead);
      strength = Math.max(strength, crossing.strength);
    }
    if (strength && time - passAt > .19) {
      pass = strength;
      passAt = time;
    }
  }
  function applyCamera(camera, player, direction, view) {
    presentation = speedPresentation(levels, {speed: Math.max(0, player.forwardSpeed), view,
      ...motion.current, reducedMotion: reducedMotion.matches});
    camera.fov += presentation.extraFov;
    camera.position.addScaledVector(direction, presentation.forward);
    camera.position.y += presentation.vertical;
    if (presentation.pitch) camera.rotateOnAxis(localX, presentation.pitch * Math.PI / 180);
    if (presentation.shake) camera.rotateOnAxis(localZ, presentation.shake * Math.PI / 180);
  }
  function paint(mode) {
    if (presentation) streaks.draw(presentation, motion.current.time, mode === 'race' && !document.hidden);
  }
  function sound(player) {
    const audio = LEVELS[levels.sound], speed = Math.max(0, player.forwardSpeed);
    const crossing = pass * audio.pass;
    pass = 0;
    return {speedEffects: {rateScale: audio.rate, wind: audio.wind * Math.min(1, (speed / 43) ** 2), crossing}};
  }
  function measure(now, mode, player, pixelRatio) {
    const preset = presetOf(levels), context = contextKey();
    if (mode !== 'race' || document.hidden || preset < 0 || records()?.[preset]) { samples = null; return; }
    if (!samples && player.forwardSpeed < 2) return;
    if (samples?.context !== context || samples?.pixelRatio !== pixelRatio) {
      samples = {context, pixelRatio, started: now, previous: now, values: []};
      return;
    }
    const dt = now - samples.previous;
    samples.previous = now;
    if (dt >= 2000 || dt <= 0) { samples = null; return; }
    if (now - samples.started > 1500) samples.values.push(dt);
    if (now - samples.started >= ROUND_MS + 1500) {
      const rows = records() || [];
      rows[preset] = {...frameStatistics(samples.values), pixelRatio};
      results.set(context, rows);
      samples = null;
      updateBoard();
    }
  }

  updateBoard();
  return {
    get startScene() { return SCENES[sceneName]; },
    reset, step, applyCamera, paint, sound, measure, updateBoard,
    interrupt() { samples = null; },
    snapshot: () => ({
      scene: sceneName, levels: {...levels}, preset: presetOf(levels), presentation: {...presentation},
      markers: markers.marker.count, streakBounds: streaks.bounds(), motion: motion.current,
      frames: records() || [], measuring: !!samples,
    }),
  };
}
