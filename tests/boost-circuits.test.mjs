import {cityCourses} from '../dist/cities/plan.mjs?v=songdo-garden-1';
import test from 'node:test';
import assert from 'node:assert/strict';
import {BOOST_COURSES, RACE_COURSES, RACE_STYLES, courseURL, offersStyle, raceCourse, recordIdOf} from '../dist/race-courses.mjs';
import {ACTIVE_COURSE_IDS, BOOST_RECORD_IDS} from '../dist/race-course-ids.mjs';
import {RacePhysics} from '../dist/course-race-physics.mjs';
import {CUPS} from '../dist/race-cups.mjs';
import {MEDAL_TARGETS} from '../dist/course-medals.mjs';
import {createMainGarage} from '../dist/new-garage-main-state.mjs';
import {createRaceSettlement} from '../dist/race-settlement.mjs';
import {angleDelta, finishRacer, makeRacer} from '../dist/race-core.mjs';
import {normalizeSave} from '../dist/garage-core.mjs';
import {packCoupeGarage, readCoupeGarage} from '../dist/race-coupes/save.mjs';
import {roadRig} from '../dist/race-coupes/rig.mjs';
import {applyImport, createTransfer, prepareImport, readSnapshot, SAVE_KEY} from '../dist/save-transfer.mjs';

const park = raceCourse('park').create();

test('the three practice tracks and world cities support drift while original links stay valid', () => {
  assert.deepEqual(BOOST_COURSES.map(c => c.key), ['tour', 'rhythm', 'park']);
  assert.deepEqual(RACE_STYLES.normal.courses, [...RACE_COURSES, raceCourse('songdo'), raceCourse('queenstown'), ...cityCourses]);
  assert.equal(offersStyle('queenstown','boost'),true);
  assert.ok(CUPS.some(cup => cup.courses.includes('queenstown')));
  assert.equal(offersStyle('songdo','boost'),false);
  assert.ok(CUPS.every(cup => !cup.courses.includes('songdo')));
  assert.equal(RACE_COURSES.length, 5);
  assert.deepEqual(BOOST_COURSES.map(c => recordIdOf(c, 'boost')), [...BOOST_RECORD_IDS]);
  assert.deepEqual(RACE_COURSES.map(c => recordIdOf(c, 'normal')), [...ACTIVE_COURSE_IDS]);
  assert.equal(offersStyle('park', 'normal'), false);
  assert.equal(offersStyle('marina', 'boost'), false);
  assert.equal(new URL(courseURL('https://example.test/', 'park')).searchParams.get('course'), 'park');
  assert.ok(CUPS.every(cup => !cup.courses.includes('park')));
});

test('Drift Park is one smooth closed road that never comes near itself', () => {
  assert.equal(raceCourse('park').create().id, raceCourse('park').id);
  const {frames, length} = park;
  assert.ok(length > 2100 && length < 2140);
  for (const [i, a] of frames.entries()) {
    const b = frames[(i + 1) % frames.length];
    assert.ok(Math.abs(Math.hypot(b.x - a.x, b.z - a.z) - length / frames.length) < .02, String(i));
    assert.ok(Math.abs(angleDelta(Math.atan2(b.tx, b.tz), Math.atan2(a.tx, a.tz))) < .04, String(i));
  }
  for (let i = 0; i < frames.length; i += 4) for (let j = i + 4; j < frames.length; j += 4) {
    const gap = Math.min(j - i, frames.length - j + i) * length / frames.length;
    if (gap > 130) assert.ok(Math.hypot(frames[i].x - frames[j].x, frames[i].z - frames[j].z) > 44);
  }
});

test('choosing a way to race moves to a circuit that offers it and remembers nothing invalid', () => {
  let course = 'marina', difficulty = 'club', style = 'normal';
  const garage = createMainGarage({getSave: () => null, commit() {}, getNotice: () => '', getStorageOK: () => true,
    getCourse: () => course, getDifficulty: () => difficulty, getStyle: () => style,
    applySetup: (...next) => { [course, difficulty, style] = next; }});
  garage.applySetup('marina', 'club', 'boost');
  assert.deepEqual([course, style], ['tour', 'boost']);
  garage.applySetup('park', 'pro');
  assert.deepEqual([course, difficulty, style], ['park', 'pro', 'boost']);
  garage.applySetup('park', 'pro', 'normal');
  assert.deepEqual([course, style], ['tour', 'normal']);
  garage.applySetup('tour', 'pro', 'other');
  assert.equal(style, 'normal');
});

test('boost times and medals are kept apart and survive the saved record and a transfer', () => {
  const save = readCoupeGarage(normalizeSave(null)), [tour] = BOOST_COURSES, id = recordIdOf(tour, 'boost');
  const player = {car: 'coupe-c', finished: true, distance: 100};
  createRaceSettlement(tour.id, {medals: true, difficulty: 'club'}).finish(save, player, [player], 70);
  const result = createRaceSettlement(id, {medals: true, difficulty: 'club'}).finish(save, player, [player], MEDAL_TARGETS[id][0]);
  assert.equal(result.basePrize, 500);
  assert.equal(result.medal.level, 1);
  const data = new Map([[SAVE_KEY, JSON.stringify(normalizeSave(packCoupeGarage(save)))]]);
  data.set(SAVE_KEY, JSON.stringify(packCoupeGarage(save)));
  const storage = {getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key)};
  const stored = readSnapshot(storage);
  assert.equal(stored.invalid, false);
  const again = readCoupeGarage(stored.save);
  assert.equal(again.courseBest[tour.id]['coupe-c'], 70);
  assert.equal(again.courseBest[id]['coupe-c'], MEDAL_TARGETS[id][0]);
  assert.equal(again.medals[id], 1);
  // The top-level record keeps only the ids an older page accepts.
  assert.ok(!(id in (JSON.parse(data.get(SAVE_KEY)).courseBest ?? {})));
  const other = {...storage, getItem: key => copy.get(key) ?? null, setItem: (key, value) => copy.set(key, value), removeItem: key => copy.delete(key)}, copy = new Map();
  applyImport(other, prepareImport(other, createTransfer(stored.save)));
  assert.equal(readCoupeGarage(readSnapshot(other).save).courseBest[id]['coupe-c'], MEDAL_TARGETS[id][0]);
});

test('boost-race rivals are quicker than the ordinary ones and all finish Drift Park', () => {
  const lap = style => {
    const cars = [makeRacer(park, {car: 'coupe-c', lane: -7}), ...[0, 1].map(i => makeRacer(park, {id: 'bot' + i, car: 'coupe-c', s: 7 + i * 7, lane: i ? -2.3 : 2.3}))];
    const p = new RacePhysics(park, cars, {'coupe-c': roadRig}, {raceRecovery: true, finishDriveThrough: true, difficulty: 'pro', style});
    let t = 0;
    for (; t < 120 && !cars.slice(1).every(r => r.finished); t += 1 / 60) { p.step(1 / 60, {brake: 1}, true); cars.slice(1).forEach(r => finishRacer(r, park, t)); }
    assert.ok(cars.slice(1).every(r => r.finished));
    assert.equal(p.aiRecoveryCount, 0);
    return Math.min(...cars.slice(1).map(r => r.finishTime));
  };
  const ordinary = lap('normal'), boost = lap('boost');
  assert.ok(boost < ordinary * .98 && boost > ordinary * .93, ordinary + ' ' + boost);
});
