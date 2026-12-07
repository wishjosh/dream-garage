import {clamp, mod, trackFrame} from '../../race-core.mjs';

export const EFFECTS = Object.freeze({
  fov: '시야 넓어짐', camera: '카메라', edges: '가장자리 효과', markers: '도로변 표식', sound: '주행음',
});
export const PRESETS = ['지금', '약', '강'];

export const SCENES = Object.freeze({
  start: {label: '출발', metres: 0, lane: -2.3, speed: 0, hint: '출발선에서 정지'},
  straight: {label: '긴 직선', metres: 1280, lane: 0, speed: 29, hint: '약 104 km/h로 진입'},
  exit: {label: '코너 탈출', metres: 184, lane: 0, speed: 12, hint: '첫 우회전 끝에서 약 43 km/h'},
});

export const LEVELS = Object.freeze([
  {fov: 0, pulse: 0, closer: 0, lower: 0, lag: 0, hoodPitch: 0, shake: 0, lines: 0, opacity: 0, postHeight: 0, rate: 1, wind: 0, pass: 0},
  {fov: 3.5, pulse: 1.6, closer: .46, lower: .22, lag: .32, hoodPitch: .65, shake: .045, lines: 7, opacity: .23, postHeight: .34, rate: 1.23, wind: .045, pass: .12},
  {fov: 7, pulse: 3.2, closer: .88, lower: .40, lag: .58, hoodPitch: 1.25, shake: .09, lines: 12, opacity: .37, postHeight: .58, rate: 1.49, wind: .084, pass: .22},
]);

export const EDGE_WIDTH = .18;

export function presetLevels(level) {
  return Object.fromEntries(Object.keys(EFFECTS).map(effect => [effect, level]));
}

export function presetOf(levels) {
  return PRESETS.findIndex((_, level) => Object.keys(EFFECTS).every(effect => levels[effect] === level));
}

// Keep the transient independent of throttle buttons and sample simulated time.
export function createMotionCue() {
  let previousSpeed = 0;
  let acceleration = 0;
  let pulse = 0;
  let time = 0;
  return {
    reset(speed) { previousSpeed = speed; acceleration = pulse = time = 0; },
    step(speed, dt) {
      if (dt <= 0) return;
      time += dt;
      const old = Math.max(0, acceleration);
      const sample = clamp((speed - previousSpeed) / dt, -10, 9);
      acceleration += (sample - acceleration) * -Math.expm1(-dt / .11);
      pulse = pulse * Math.exp(-dt / .40) + Math.max(0, Math.max(0, acceleration) - old) / 5.5;
      previousSpeed = speed;
    },
    get current() { return {acceleration: clamp(acceleration / 5.8, -1, 1), pulse: clamp(pulse, 0, 1), time}; },
  };
}

export function speedPresentation(levels, {speed, view, acceleration, pulse, time, reducedMotion}) {
  const field = LEVELS[levels.fov], camera = LEVELS[levels.camera], edges = LEVELS[levels.edges];
  const ratio = clamp(speed / 42, 0, 1);
  const high = clamp((speed - 22) / 21, 0, 1);
  return {
    extraFov: (field.fov * ratio * ratio + field.pulse * pulse) * (view === 'cockpit' ? .60 : 1),
    forward: view === 'chase' ? camera.closer - camera.lag * acceleration : 0,
    vertical: view === 'chase' ? -camera.lower : 0,
    pitch: view === 'hood' ? camera.hoodPitch * acceleration : 0,
    shake: reducedMotion ? 0 : edges.shake * high * Math.sin(time * 41),
    edgeStrength: edges.opacity * high,
    lines: edges.lines,
  };
}

export function roadsideStations(track) {
  const count = Math.ceil(track.length / 8.4), gap = track.length / count;
  const stations = Array.from({length: count}, (_, index) => trackFrame(track, (index + .5) * gap));
  return {gap, stations};
}

export function markerPass(previousS, player, trackLength, spacing, phase = spacing / 2) {
  const travelled = mod(player.s - previousS + trackLength / 2, trackLength) - trackLength / 2;
  if (travelled <= 0 || travelled > 8) return 0;
  const first = Math.floor((previousS - phase) / spacing);
  const last = Math.floor((previousS + travelled - phase) / spacing);
  return last !== first ? .45 : 0;
}

export function passingCar(player, rival, wasAhead) {
  const dx = rival.x - player.x, dz = rival.z - player.z;
  const fx = Math.sin(player.heading), fz = Math.cos(player.heading);
  const forward = dx * fx + dz * fz, lateral = dx * fz - dz * fx;
  const ahead = forward >= 0;
  const passed = wasAhead !== undefined && ahead !== wasAhead && Math.abs(forward) < 5
    && Math.abs(lateral) < 5.5 && Math.abs(player.speed - rival.speed) > 2.5;
  return {ahead, strength: passed ? 1 : 0};
}
