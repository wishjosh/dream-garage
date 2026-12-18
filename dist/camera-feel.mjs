// Direct race camera response: bend look-ahead, zero-lag car follow with slide angle,
// gentle roll tilt in corners, decaying impact shake and upshift nod.
import {angleDelta, clamp, mod} from './race-core.mjs?v=economy-2';

const deg = Math.PI / 180;
const LOOK_STEPS = Object.freeze([12, 22, 34]);
const LOOK_WEIGHTS = Object.freeze([.3, .4, .3]);

export const CAMERA_FEEL = Object.freeze({
  lookNear: 5,
  lookSteps: LOOK_STEPS,
  lookWeights: LOOK_WEIGHTS,
  bendScale: 2.2,
  bendAim: 1.25,
  turnGain: .38,
  turnCap: .45,
  turnAim: .68,
  portraitAimScale: .72,
  cameraCounter: .22,
  cameraSideCap: .36,
  slideDeadzone: .015,
  slideGain: .45,
  slideCap: 10 * deg,
  slideRate: 12,
  rollGain: .24,
  rollCap: 1.4 * deg,
  impacts: Object.freeze({
    light: Object.freeze({strength: .34, duration: .22}),
    medium: Object.freeze({strength: .66, duration: .35}),
    heavy: Object.freeze({strength: 1, duration: .48}),
  }),
  shakeSide: .09,
  shakeUp: .065,
  shakeRoll: .85 * deg,
  shakePitch: .6 * deg,
  hoodShakeScale: .45,
  nodDuration: .17,
  nodPitch: .48 * deg,
  nodDrop: .014,
  hoodNodScale: .48,
});

export const ZERO_CAMERA_FEEL = Object.freeze({
  active: false,
  bend: 0,
  aimSide: 0,
  cameraSide: 0,
  slideOffset: 0,
  rollTilt: 0,
  shakeSide: 0,
  shakeUp: 0,
  shakeRoll: 0,
  shakePitch: 0,
  nodPitch: 0,
  nodDrop: 0,
});

function tangentHeadingAt(track, s) {
  const frames = track.frames, n = frames.length;
  const f = mod(s, track.length) / track.length * n;
  const i = Math.floor(f), t = f - i;
  const a = frames[i], b = frames[(i + 1) % n];
  return Math.atan2(a.tx + (b.tx - a.tx) * t, a.tz + (b.tz - a.tz) * t);
}

function roadAlignmentFactor(track, racer) {
  if (!track?.frames?.length || !Number.isFinite(racer?.s)) return 0;
  const frames = track.frames, n = frames.length;
  const f = mod(racer.s, track.length) / track.length * n;
  const i = Math.floor(f), t = f - i;
  const a = frames[i], b = frames[(i + 1) % n];
  const roadHeading = Math.atan2(a.tx + (b.tx - a.tx) * t, a.tz + (b.tz - a.tz) * t);
  const align = Number.isFinite(racer.heading) ? Math.cos(angleDelta(racer.heading, roadHeading)) : 1;
  if (align <= .15) return 0;
  let factor = clamp((align - .15) / .55, 0, 1);
  if (Number.isFinite(racer.x) && Number.isFinite(racer.z)) {
    const rx = a.x + (b.x - a.x) * t, rz = a.z + (b.z - a.z) * t;
    const off = Math.hypot(racer.x - rx, racer.z - rz);
    if (off > 10) factor *= clamp(1 - (off - 10) / 10, 0, 1);
  }
  if (Number.isFinite(racer.forwardSpeed)) {
    factor *= clamp((racer.forwardSpeed + .5) / 4.5, 0, 1);
  }
  return factor;
}

// Weighted turn angle of the road 5 to 34 metres ahead. Positive is a left bend, negative is right.
export function trackBendAhead(track, s) {
  if (!track?.frames?.length || !(track.length > 0) || !Number.isFinite(s)) return 0;
  const base = tangentHeadingAt(track, s + CAMERA_FEEL.lookNear);
  let bend = 0;
  for (let i = 0; i < LOOK_STEPS.length; i++) {
    bend += angleDelta(tangentHeadingAt(track, s + LOOK_STEPS[i]), base) * LOOK_WEIGHTS[i];
  }
  return Math.abs(bend) < 1e-6 ? 0 : bend;
}

// Sideways aim shift in metres at the chase look-at point (4.5 m ahead). Positive aims left.
export function bendAimOffset(track, racer, {portrait = false} = {}) {
  if (!racer) return 0;
  const bend = trackBendAhead(track, racer.s);
  const roadScale = roadAlignmentFactor(track, racer);
  const roadAim = bend ? Math.tanh(bend * CAMERA_FEEL.bendScale) * CAMERA_FEEL.bendAim * roadScale : 0;
  const speed = Math.max(0, racer.forwardSpeed || 0);
  const steer = racer.steeringAngle || 0;
  const turnRate = clamp(speed * steer * CAMERA_FEEL.turnGain, -CAMERA_FEEL.turnCap, CAMERA_FEEL.turnCap);
  const turnAim = (turnRate / CAMERA_FEEL.turnCap) * CAMERA_FEEL.turnAim;
  const raw = roadAim + turnAim;
  const total = portrait ? raw * CAMERA_FEEL.portraitAimScale : raw;
  return Math.abs(total) < 1e-6 ? 0 : total;
}

// Bearing offset toward the velocity vector so a sliding car shows part of its slip angle on screen.
export function slideAngleOffset(racer, {driftView = false} = {}) {
  if (driftView || !racer) return 0;
  const speed = racer.forwardSpeed || 0;
  if (speed <= 2) return 0;
  const beta = racer.beta || 0;
  const absBeta = Math.abs(beta);
  if (absBeta <= CAMERA_FEEL.slideDeadzone) return 0;
  const excess = (absBeta - CAMERA_FEEL.slideDeadzone) * Math.sign(beta);
  const weight = clamp((speed - 2) / 6, 0, 1);
  return clamp(excess * CAMERA_FEEL.slideGain, -CAMERA_FEEL.slideCap, CAMERA_FEEL.slideCap) * weight;
}

// Gentle horizon tilt with the car's body roll, in chase views only.
export function rollTiltAngle(racer, view = 'chase') {
  if (view !== 'chase' || !racer?.motion?.enabled) return 0;
  const roll = racer.motion.roll || 0;
  if (Math.abs(roll) < 1e-6) return 0;
  return clamp(roll * CAMERA_FEEL.rollGain, -CAMERA_FEEL.rollCap, CAMERA_FEEL.rollCap);
}

export function impactProfile(hit) {
  const level = hit?.level || (Number.isFinite(hit?.closing)
    ? (hit.closing < 2.5 ? 'light' : hit.closing < 8 ? 'medium' : 'heavy')
    : 'light');
  return CAMERA_FEEL.impacts[level] || CAMERA_FEEL.impacts.light;
}

export function impactShakeSample(state, view = 'chase', out = {side: 0, up: 0, roll: 0, pitch: 0}) {
  if (!state || !(state.strength > 0) || !(state.duration > 0) || state.elapsed < 0 || state.elapsed >= state.duration) {
    out.side = out.up = out.roll = out.pitch = 0;
    return out;
  }
  const u = state.elapsed / state.duration;
  const remain = 1 - u;
  const scale = view === 'hood' ? CAMERA_FEEL.hoodShakeScale : 1;
  const envelope = remain * remain * Math.exp(-3.2 * u) * state.strength * scale;
  const p = state.phase || 0;
  const wx = .64 * Math.sin(p * 67 + .35) + .36 * Math.sin(p * 151 + 1.1);
  const wy = .58 * Math.cos(p * 83) + .42 * Math.sin(p * 173 + .7);
  out.side = CAMERA_FEEL.shakeSide * envelope * wx;
  out.up = CAMERA_FEEL.shakeUp * envelope * wy;
  out.roll = CAMERA_FEEL.shakeRoll * envelope * wx;
  out.pitch = CAMERA_FEEL.shakePitch * envelope * wy;
  return out;
}

export function shiftNodSample(elapsed, view = 'chase', out = {pitch: 0, drop: 0}) {
  if (!(elapsed > 0) || elapsed >= CAMERA_FEEL.nodDuration) {
    out.pitch = out.drop = 0;
    return out;
  }
  const scale = view === 'hood' ? CAMERA_FEEL.hoodNodScale : 1;
  const wave = Math.sin(Math.PI * (elapsed / CAMERA_FEEL.nodDuration)) * scale;
  out.pitch = CAMERA_FEEL.nodPitch * wave;
  out.drop = CAMERA_FEEL.nodDrop * wave;
  return out;
}

export function createCameraFeel({enabled = true} = {}) {
  let on = Boolean(enabled), slide = 0, lastShifts = null, nodElapsed = -1;
  const hitState = {strength: 0, duration: 0, elapsed: 0, phase: 0};
  const shakeOut = {side: 0, up: 0, roll: 0, pitch: 0};
  const nodOut = {pitch: 0, drop: 0};
  const out = {...ZERO_CAMERA_FEEL};

  function clearOut() {
    out.active = false;
    out.bend = out.aimSide = out.cameraSide = out.slideOffset = out.rollTilt = 0;
    out.shakeSide = out.shakeUp = out.shakeRoll = out.shakePitch = out.nodPitch = out.nodDrop = 0;
  }

  function reset() {
    slide = 0;
    lastShifts = null;
    nodElapsed = -1;
    hitState.strength = hitState.duration = hitState.elapsed = hitState.phase = 0;
    clearOut();
  }

  function currentEnvelope() {
    if (!(hitState.strength > 0) || !(hitState.duration > 0) || hitState.elapsed >= hitState.duration) return 0;
    const u = hitState.elapsed / hitState.duration;
    return (1 - u) * (1 - u) * Math.exp(-3.2 * u) * hitState.strength;
  }

  function hit(event) {
    if (!on || !event) return;
    const profile = impactProfile(event);
    if (profile.strength >= currentEnvelope()) {
      hitState.strength = profile.strength;
      hitState.duration = profile.duration;
      hitState.elapsed = 0;
    }
  }

  function step(racer, dt, {driftView = false, reduce = false} = {}) {
    if (!on || reduce) {
      slide = 0;
      nodElapsed = -1;
      hitState.strength = 0;
      lastShifts = racer?.gearbox ? racer.gearbox.shifts : null;
      return;
    }
    if (!(dt > 0)) return;
    const targetSlide = slideAngleOffset(racer, {driftView});
    slide += (targetSlide - slide) * -Math.expm1(-dt * CAMERA_FEEL.slideRate);
    if (Math.abs(slide) < 1e-6) slide = 0;

    if (hitState.strength > 0) {
      hitState.elapsed += dt;
      hitState.phase += dt;
      if (hitState.elapsed >= hitState.duration) {
        hitState.strength = hitState.duration = hitState.elapsed = 0;
      }
    }

    const box = racer?.gearbox;
    if (!box) {
      lastShifts = null;
      nodElapsed = -1;
    } else {
      if (lastShifts === null || box.shifts < lastShifts) {
        lastShifts = box.shifts;
      } else if (box.shifts > lastShifts) {
        lastShifts = box.shifts;
        nodElapsed = 0;
      }
      if (nodElapsed >= 0) {
        nodElapsed += dt;
        if (nodElapsed >= CAMERA_FEEL.nodDuration) nodElapsed = -1;
      }
    }
  }

  function evaluate({track = null, racer = null, view = 'chase', portrait = false, reduce = false, driftView = false, snap = false} = {}) {
    if (!on || reduce || !racer) {
      clearOut();
      return ZERO_CAMERA_FEEL;
    }
    if (snap) slide = slideAngleOffset(racer, {driftView});
    const chase = view === 'chase';
    const bend = chase ? trackBendAhead(track, racer.s) : 0;
    const aimSide = chase ? bendAimOffset(track, racer, {portrait}) : 0;
    const cameraSide = chase && aimSide
      ? clamp(-aimSide * CAMERA_FEEL.cameraCounter, -CAMERA_FEEL.cameraSideCap, CAMERA_FEEL.cameraSideCap)
      : 0;
    const slideOffset = chase && !driftView ? slide : 0;
    const rollTilt = chase ? rollTiltAngle(racer, view) : 0;
    impactShakeSample(hitState, view, shakeOut);
    shiftNodSample(nodElapsed, view, nodOut);

    out.active = true;
    out.bend = bend;
    out.aimSide = aimSide;
    out.cameraSide = cameraSide;
    out.slideOffset = slideOffset;
    out.rollTilt = rollTilt;
    out.shakeSide = shakeOut.side;
    out.shakeUp = shakeOut.up;
    out.shakeRoll = shakeOut.roll;
    out.shakePitch = shakeOut.pitch;
    out.nodPitch = nodOut.pitch;
    out.nodDrop = nodOut.drop;
    return out;
  }

  return {
    get enabled() { return on; },
    set enabled(value) {
      on = Boolean(value);
      if (!on) reset();
    },
    reset,
    hit,
    step,
    evaluate,
    snapshot: () => ({enabled: on, ...(on ? out : ZERO_CAMERA_FEEL)}),
  };
}

export function applyCameraFeel(camera, feel) {
  if (!feel?.active) return;
  if (feel.shakeSide) camera.translateX(feel.shakeSide);
  const dy = feel.shakeUp - feel.nodDrop;
  if (dy) camera.translateY(dy);
  const rx = feel.shakePitch - feel.nodPitch;
  if (rx) camera.rotateX(rx);
  const rz = feel.rollTilt + feel.shakeRoll;
  if (rz) camera.rotateZ(rz);
}
