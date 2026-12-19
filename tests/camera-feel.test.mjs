import {createMotionCue} from '../dist/speed-feel-effects.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../dist/vendor/three.module.js';
import {
  CAMERA_FEEL,
  ZERO_CAMERA_FEEL,
  applyCameraFeel,
  bendAimOffset,
  createCameraFeel,
  rollTiltAngle,
  slideAngleOffset,
  trackBendAhead,
} from '../dist/camera-feel.mjs';
import {createCameraRig} from '../dist/studies/coastal-motion/motion.mjs';
import {readPreference, rememberPreference} from '../dist/drive-preferences.mjs';
import {raceCourse} from '../dist/race-courses.mjs';
import {angleDelta} from '../dist/race-core.mjs';

function makeStraightTrack(length = 400) {
  const count = 80;
  return {
    length,
    frames: Array.from({length: count}, (_, i) => ({
      x: 0,
      z: (i / count) * length,
      tx: 0,
      tz: 1,
      rx: 1,
      rz: 0,
      s: (i / count) * length,
    })),
  };
}

// sign = +1 turns driver-left (heading increases); sign = -1 turns driver-right (heading decreases).
function makeCircleTrack(sign, radius = 65) {
  const length = 2 * Math.PI * radius, count = 180;
  return {
    length,
    frames: Array.from({length: count}, (_, i) => {
      const a = (i / count) * 2 * Math.PI;
      const h = sign * a;
      const tx = Math.sin(h), tz = Math.cos(h);
      return {
        x: -sign * radius * Math.cos(a),
        z: radius * Math.sin(a),
        tx,
        tz,
        rx: tz,
        rz: -tx,
        s: (i / count) * length,
      };
    }),
  };
}

test('bend look-ahead aims left for a left bend, right for a right bend, and zero on a straight', () => {
  const straight = makeStraightTrack();
  const leftTrack = makeCircleTrack(1);
  const rightTrack = makeCircleTrack(-1);

  assert.equal(trackBendAhead(straight, 50), 0);
  assert.equal(bendAimOffset(straight, {s: 50, heading: 0, forwardSpeed: 28, steeringAngle: 0}), 0);

  const leftBend = trackBendAhead(leftTrack, 0);
  const rightBend = trackBendAhead(rightTrack, 0);
  assert.ok(leftBend > .2, `expected positive left bend, got ${leftBend}`);
  assert.ok(rightBend < -.2, `expected negative right bend, got ${rightBend}`);
  assert.ok(Math.abs(leftBend + rightBend) < 1e-12);

  const leftAim = bendAimOffset(leftTrack, {s: 0, heading: 0, forwardSpeed: 28, steeringAngle: 0});
  const rightAim = bendAimOffset(rightTrack, {s: 0, heading: 0, forwardSpeed: 28, steeringAngle: 0});
  assert.ok(leftAim > .4, `expected left aim > 0.4 m, got ${leftAim}`);
  assert.ok(rightAim < -.4, `expected right aim < -0.4 m, got ${rightAim}`);
  assert.ok(Math.abs(leftAim + rightAim) < 1e-12);

  // Also verify on the real Club Circuit: straight at start, right first bend, left third bend.
  const tour = raceCourse('tour').create();
  assert.equal(trackBendAhead(tour, 20), 0);
  assert.ok(trackBendAhead(tour, 185) < 0, 'looks into right bend 1 before corner entry');
  assert.ok(trackBendAhead(tour, 250) < -.2, 'looks through right bend 1');
  assert.ok(trackBendAhead(tour, 690) > .2, 'looks through left bend 3');
});

test('chase camera keeps up without heading lag, shows slide angle, and tilts gently with roll', () => {
  const straight = makeStraightTrack();
  const racer = {
    x: 0, y: .045, z: 40, s: 40,
    heading: 0, forwardSpeed: 30, speed: 30, steeringAngle: 0, beta: 0,
    motion: {enabled: true, roll: 0, pitch: 0},
  };
  const camOff = new T.PerspectiveCamera(50, 844 / 390, .12, 700);
  const camOn = new T.PerspectiveCamera(50, 844 / 390, .12, 700);
  const rigOff = createCameraRig({tunedHood: true});
  const rigOn = createCameraRig({tunedHood: true});
  const feel = createCameraFeel({enabled: true});

  rigOff({camera: camOff, racer, view: 'chase', dt: 1 / 60, snap: true, reduce: false, near: true});
  rigOn({camera: camOn, racer, view: 'chase', dt: 1 / 60, snap: true, reduce: false, near: true,
    response: feel.evaluate({track: straight, racer, view: 'chase', snap: true})});

  // Turn 12 degrees in one step: lagging camera falls behind, responsive camera keeps up.
  const turned = {...racer, heading: -.21, steeringAngle: -.08, motion: {enabled: true, roll: -.08, pitch: 0}};
  feel.step(turned, 1 / 60);
  const response = feel.evaluate({track: straight, racer: turned, view: 'chase'});
  rigOff({camera: camOff, racer: turned, view: 'chase', dt: 1 / 60, snap: false, reduce: false, near: true});
  rigOn({camera: camOn, racer: turned, view: 'chase', dt: 1 / 60, snap: false, reduce: false, near: true, response});
  applyCameraFeel(camOn, response);

  const yawOf = cam => {
    const dir = cam.getWorldDirection(new T.Vector3());
    return Math.atan2(dir.x, dir.z);
  };
  const lagOff = Math.abs(angleDelta(turned.heading, yawOf(camOff)));
  const leadOn = angleDelta(yawOf(camOn), turned.heading);
  assert.ok(lagOff > .1, `off camera should lag behind heading, got ${lagOff}`);
  assert.ok(leadOn <= 0, `on camera should already aim with or into the right turn, got ${leadOn}`);

  // Roll tilt stays gentle (under 1.5 deg) in chase view and zero in bonnet view.
  const tiltDeg = Math.abs(response.rollTilt) * 180 / Math.PI;
  assert.ok(tiltDeg > .5 && tiltDeg <= 1.5, `roll tilt ${tiltDeg} deg`);
  assert.equal(rollTiltAngle(turned, 'hood'), 0);

  // Slide angle offset is zero on a straight and exposes part of a real slide.
  assert.equal(slideAngleOffset({...racer, beta: .005}), 0);
  const slide = slideAngleOffset({...racer, beta: .22});
  assert.ok(slide > .04 && slide <= CAMERA_FEEL.slideCap);
});

test('impact shake scales by hit level, is smaller on the bonnet, and decays to exact zero', () => {
  const straight = makeStraightTrack();
  const racer = {x: 0, z: 20, s: 20, heading: 0, forwardSpeed: 24, motion: {enabled: true, roll: 0, pitch: 0}};

  const peakFor = (level, view = 'chase') => {
    const feel = createCameraFeel({enabled: true});
    feel.hit({level});
    let peak = 0;
    for (let t = 0; t < .2; t += 1 / 120) {
      const sample = feel.evaluate({track: straight, racer, view});
      peak = Math.max(peak, Math.hypot(sample.shakeSide, sample.shakeUp));
      feel.step(racer, 1 / 120);
    }
    return peak;
  };

  const light = peakFor('light');
  const medium = peakFor('medium');
  const heavy = peakFor('heavy');
  const hoodHeavy = peakFor('heavy', 'hood');
  assert.ok(light > 0 && light < medium && medium < heavy, `${light} < ${medium} < ${heavy}`);
  assert.ok(hoodHeavy > 0 && hoodHeavy < heavy * .55, `bonnet shake ${hoodHeavy} vs chase ${heavy}`);

  // Decays strictly to zero within 0.5 s.
  const feel = createCameraFeel({enabled: true});
  feel.hit({level: 'heavy'});
  for (let i = 0; i < 65; i++) feel.step(racer, 1 / 120);
  const settled = feel.evaluate({track: straight, racer, view: 'chase'});
  assert.equal(settled.shakeSide, 0);
  assert.equal(settled.shakeUp, 0);
  assert.equal(settled.shakeRoll, 0);
  assert.equal(settled.shakePitch, 0);
});

test('in an upshift the camera never drops back; the view widens as the push returns and settles', () => {
  const straight = makeStraightTrack();
  const base = {x: 0, z: 20, s: 20, heading: 0, forwardSpeed: 25, motion: {enabled: true, roll: 0, pitch: 0}};
  const racer = (pull, surge) => ({...base, gearbox: {gear: 2, rpm: 5100, shifting: pull < 1, shifts: 1, downs: 0, pull, surge}});
  const feel = createCameraFeel({enabled: true});

  // While the push fades the camera stays put.
  for (let i = 0; i < 9; i++) feel.step(racer(.2, 0), 1 / 60);
  const fading = feel.evaluate({track: straight, racer: racer(.2, 0), view: 'chase'});
  assert.equal(fading.surgeFov, 0);
  assert.equal(fading.surgeForward, 0);

  for (let i = 0; i < 8; i++) feel.step(racer(1.6, 1), 1 / 60);
  const chase = {...feel.evaluate({track: straight, racer: racer(1.6, 1), view: 'chase'})};
  const hood = {...feel.evaluate({track: straight, racer: racer(1.6, 1), view: 'hood'})};
  assert.ok(chase.surgeFov > 1 && chase.surgeFov < 2);
  assert.ok(hood.surgeFov > 0 && hood.surgeFov < chase.surgeFov && hood.surgeForward === 0);

  // Applied, the camera moves with the car, and the car keeps its size on screen.
  const camera = new T.PerspectiveCamera(69), away = 6.9;
  const size = () => 1 / ((away + camera.position.z) * Math.tan(camera.fov * Math.PI / 360));
  const before = size();
  applyCameraFeel(camera, chase);
  assert.ok(camera.position.z < -.1 && camera.position.y === 0 && camera.fov > 70);
  assert.ok(Math.abs(size() / before - 1) < .006, `car size ${size() / before}`);

  for (let i = 0; i < 180; i++) feel.step(racer(1, 0), 1 / 60);
  const after = feel.evaluate({track: straight, racer: racer(1, 0), view: 'chase'});
  assert.equal(after.surgeFov, 0);
  assert.equal(after.surgeForward, 0);
});

test('the speed effect keeps the camera steady through an upshift and still answers the brakes', () => {
  const cue = createMotionCue();
  let speed = 20;
  cue.reset(speed);
  for (let i = 0; i < 60; i++) cue.step(speed += 6 / 60, 1 / 60);
  const pulling = cue.current.acceleration;
  for (let i = 0; i < 9; i++) cue.step(speed, 1 / 60, true);
  assert.equal(cue.current.acceleration, pulling);
  for (let i = 0; i < 20; i++) cue.step(speed -= 9 / 60, 1 / 60);
  assert.ok(cue.current.acceleration < 0);
});

test('everything is zero when switched off or when reduced motion is active, matching today camera', () => {
  const leftTrack = makeCircleTrack(1);
  const racer = {
    x: 0, y: .045, z: 10, s: 10,
    heading: .25, forwardSpeed: 32, speed: 32, steeringAngle: .12, beta: .18,
    gearbox: {gear: 2, rpm: 6000, shifting: false, shifts: 1, downs: 0, pull: 1.3, surge: 1},
    motion: {enabled: true, roll: .08, pitch: .02},
  };

  for (const mode of ['off', 'reduced']) {
    const feel = createCameraFeel({enabled: mode !== 'off'});
    feel.step({...racer, gearbox: {...racer.gearbox, shifts: 0}}, 1 / 60, {reduce: mode === 'reduced'});
    feel.hit({level: 'heavy'});
    feel.step(racer, 1 / 60, {reduce: mode === 'reduced'});
    const out = feel.evaluate({track: leftTrack, racer, view: 'chase', reduce: mode === 'reduced'});
    assert.deepEqual(out, ZERO_CAMERA_FEEL);
  }

  // Switched off produces bit-for-bit identical camera state to the unmodified rig.
  const camToday = new T.PerspectiveCamera(50, 844 / 390, .12, 700);
  const camSwitchedOff = new T.PerspectiveCamera(50, 844 / 390, .12, 700);
  const rigA = createCameraRig({tunedHood: true});
  const rigB = createCameraRig({tunedHood: true});
  const feelOff = createCameraFeel({enabled: false});
  for (const [i, h] of [0, .12, .25].entries()) {
    const stepRacer = {...racer, heading: h};
    feelOff.hit({level: 'heavy'});
    feelOff.step(stepRacer, 1 / 60);
    const response = feelOff.evaluate({track: leftTrack, racer: stepRacer, view: 'chase', snap: i === 0});
    rigA({camera: camToday, racer: stepRacer, view: 'chase', dt: 1 / 60, snap: i === 0, reduce: false, near: true});
    rigB({camera: camSwitchedOff, racer: stepRacer, view: 'chase', dt: 1 / 60, snap: i === 0, reduce: false, near: true, response});
    applyCameraFeel(camSwitchedOff, response);
    assert.deepEqual(camSwitchedOff.position.toArray(), camToday.position.toArray());
    assert.deepEqual(camSwitchedOff.quaternion.toArray(), camToday.quaternion.toArray());
    assert.equal(camSwitchedOff.fov, camToday.fov);
  }
});

test('pause menu exposes feel-camera in drive-feel and remembers on/off preference', () => {
  const saved = new Map();
  const prev = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v)},
  });
  try {
    assert.equal(readPreference('camera'), 'on');
    rememberPreference('camera', 'off');
    assert.equal(readPreference('camera'), 'off');
    rememberPreference('camera', 'invalid');
    assert.equal(readPreference('camera'), 'off');
    rememberPreference('camera', 'on');
    assert.equal(readPreference('camera'), 'on');
  } finally {
    if (prev) Object.defineProperty(globalThis, 'localStorage', prev);
    else delete globalThis.localStorage;
  }

  const html = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
  const groupStart = html.indexOf('id="drive-feel"');
  const groupEnd = html.indexOf('</div>\n      </div>\n    </section>');
  const group = html.slice(groupStart, groupEnd);
  assert.match(group, /<label class="set-row"><span class="set-name">카메라 반응<\/span><input type="checkbox" role="switch" class="switch" id="feel-camera" checked><\/label>/);
});
