import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../dist/vendor/three.module.js';
import {RACE_COURSES, raceCourse} from '../dist/race-courses.mjs';
import {angleDelta, nearestTrack, trackFrame} from '../dist/race-core.mjs';
import {drivingSoundState, speedSoundState} from '../dist/driving-sound.mjs';
import {
  createMotionCue, EDGE_WIDTH, EFFECTS, markerPass, passingCar, presetLevels, presetOf,
  speedPresentation,
} from '../dist/speed-feel-effects.mjs';
import {SCENES} from '../dist/studies/speed-feel/scenes.mjs';
import {createRoadsideMarkers} from '../dist/speed-feel-visuals.mjs';

import {SPEED_FEEL_KEY, readSpeedFeel, rememberSpeedFeel} from '../dist/speed-feel-preference.mjs';
import {normalizeSave} from '../dist/garage-core.mjs';
import {SAVE_KEY} from '../dist/save-transfer.mjs';

const cue = {speed: 42, view: 'chase', acceleration: .7, pulse: .9, time: .03, reducedMotion: false};

test('the now preset has zero camera and screen changes in both views', () => {
  for (const view of ['chase', 'hood']) {
    assert.ok(Object.values(speedPresentation(presetLevels(0), {...cue, view})).every(value => value === 0));
  }
});

test('individual levels activate only their presentation, and strong is stronger', () => {
  const levels = presetLevels(0);
  for (const [effect, fields] of Object.entries({
    fov: ['extraFov'], camera: ['forward', 'vertical'], edges: ['shake', 'edgeStrength', 'lines'],
    markers: [], sound: [],
  })) {
    const weak = speedPresentation({...levels, [effect]: 1}, cue);
    const strong = speedPresentation({...levels, [effect]: 2}, cue);
    for (const field of Object.keys(strong)) {
      if (fields.includes(field)) assert.ok(Math.abs(strong[field]) > Math.abs(weak[field]));
      else assert.ok(strong[field] === 0, effect + ' changed ' + field);
    }
  }
  assert.equal(presetOf({...levels, fov: 1}), -1);
  assert.equal(presetOf(presetLevels(2)), 2);
  assert.equal(Object.keys(levels).length, Object.keys(EFFECTS).length);
});

test('reduced motion keeps edge streaks and turns off camera shake', () => {
  const normal = speedPresentation(presetLevels(2), cue);
  const reduced = speedPresentation(presetLevels(2), {...cue, reducedMotion: true});
  assert.ok(normal.shake > 0);
  assert.equal(reduced.shake, 0);
  assert.equal(reduced.edgeStrength, normal.edgeStrength);
  assert.ok(1 - 2 * EDGE_WIDTH >= .64 - Number.EPSILON);
});

test('acceleration produces a transient and braking moves the chase camera forward', () => {
  const motion = createMotionCue();
  motion.reset(10);
  for (let i = 1; i <= 20; i++) motion.step(10 + i * .10, 1 / 60);
  const early = motion.current.pulse;
  for (let i = 21; i <= 150; i++) motion.step(10 + i * .10, 1 / 60);
  assert.ok(early > .45);
  assert.ok(motion.current.pulse < .05);
  const strong = presetLevels(2);
  const accelerating = speedPresentation(strong, cue);
  assert.ok(speedPresentation(strong, {...cue, acceleration: -.7}).forward > accelerating.forward);
  assert.ok(speedPresentation(strong, {...cue, view: 'hood'}).pitch > 0);
  assert.equal(speedPresentation(strong, cue).pitch, 0);
});

test('roadside markers stay in one rendering mesh and never modify course geometry', () => {
  for (const course of RACE_COURSES) {
    const track = course.create();
    const before = JSON.stringify(track);
    const scene = new T.Scene();
    const {marker, setLevel} = createRoadsideMarkers(scene, track, () => 0);
    assert.equal(marker.count, 0);
    setLevel(1);
    const weak = marker.count;
    setLevel(2);
    assert.ok(marker.count > weak);
    assert.equal(scene.children.length, 1);
    assert.equal(marker.isInstancedMesh, true);
    const matrix = new T.Matrix4(), point = new T.Vector3();
    const sampleEvery = Math.round(marker.count / 18);
    for (let i = 0; i < marker.count; i += sampleEvery) {
      marker.getMatrixAt(i, matrix);
      point.setFromMatrixPosition(matrix);
      assert.ok(nearestTrack(track, point.x, point.z).distance > 7.5);
    }
    setLevel(0);
    assert.equal(marker.count, 0);
    assert.equal(marker.visible, false);
    assert.equal(JSON.stringify(track), before);
  }
});

test('study scenes use the start line, a long straight and the exit of the first turn', () => {
  const track = raceCourse('braking').create();
  const heading = s => { const frame = trackFrame(track, s); return Math.atan2(frame.tx, frame.tz); };
  assert.equal(SCENES.start.metres, 0);
  assert.equal(SCENES.start.speed, 0);
  assert.ok(Math.abs(angleDelta(heading(SCENES.straight.metres), heading(SCENES.straight.metres + 350))) < .06);
  assert.ok(Math.abs(angleDelta(heading(75), heading(SCENES.exit.metres))) > 1.4);
  assert.ok(Math.abs(angleDelta(heading(SCENES.exit.metres), heading(210))) < .02);
});

test('the sound profile expands pitch and activates wind and short passing cues independently', () => {
  const baseline = drivingSoundState({player: {speed: 42, forwardSpeed: 42}, throttle: true, active: true});
  assert.ok(Math.abs(baseline.rate - speedSoundState(baseline).rate) < 1e-12);
  const enhanced = speedSoundState(baseline, {rateScale: 1.49, wind: .08, crossing: .12});
  assert.ok(enhanced.rate > baseline.rate);
  assert.equal(enhanced.wind, .08);
  assert.equal(enhanced.crossing, .12);
  assert.equal(speedSoundState(drivingSoundState(), {wind: .1}).wind, 0);
  assert.equal(markerPass(2, {s: 5}, 100, 8, 4), .45);
  assert.equal(markerPass(5, {s: 2}, 100, 8, 4), 0);
  const player = {x: 0, z: 0, heading: 0, speed: 30};
  assert.equal(passingCar(player, {x: 3, z: -1, speed: 20}, true).strength, 1);
  assert.equal(passingCar(player, {x: 7, z: -1, speed: 20}, true).strength, 0);
});


test('the game defaults to weak and remembers off and strong using a separate key', () => {
  const save = JSON.stringify(normalizeSave(null));
  const storage = new Map([[SAVE_KEY, save]]);
  Object.defineProperty(globalThis, 'localStorage', {configurable: true, value: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  }});
  try {
    assert.equal(readSpeedFeel(), 'weak');
    for (const level of ['off', 'weak', 'strong']) {
      rememberSpeedFeel(level);
      assert.equal(readSpeedFeel(), level);
      assert.equal(storage.get(SPEED_FEEL_KEY), level);
      assert.equal(storage.get(SAVE_KEY), save);
    }
    rememberSpeedFeel('invalid');
    assert.equal(readSpeedFeel(), 'strong');
    storage.set(SPEED_FEEL_KEY, 'invalid');
    assert.equal(readSpeedFeel(), 'weak');
    assert.equal(storage.size, 2);
  } finally {
    delete globalThis.localStorage;
  }
});
