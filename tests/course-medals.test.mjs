import test from 'node:test';
import assert from 'node:assert/strict';
import {MEDAL_TARGETS, medalCount, medalLevel} from '../dist/course-medals.mjs';
import {ACTIVE_COURSE_IDS, BOOST_RECORD_IDS, CUP_ONLY_BOOST_IDS} from '../dist/race-course-ids.mjs';
import {normalizeSave} from '../dist/garage-core.mjs';
import {createRaceSettlement} from '../dist/race-settlement.mjs';
import {SAVE_KEY, BACKUP_KEY, createTransfer, parseTransfer, prepareImport, applyImport, prepareRestore, applyRestore, readSnapshot} from '../dist/save-transfer.mjs';

const course = ACTIVE_COURSE_IDS[0];
function race(save, seconds, rank = 1, car = 'tavaculo') {
  const player = {car, finished: true, distance: 100};
  const rivals = Array.from({length: 3}, (_, i) => ({finished: i < rank - 1, distance: 80}));
  const settlement = createRaceSettlement(course, {medals: true});
  const result = settlement.finish(save, player, [player, ...rivals], seconds);
  assert.equal(settlement.finish(save, player, [player, ...rivals], seconds), null);
  return result;
}

test('every course and boost race has descending, inclusive bronze, silver and gold goals', () => {
  // The world tour decides the course order; the medal table only has to cover every course.
  assert.deepEqual(Object.keys(MEDAL_TARGETS).sort(), [...ACTIVE_COURSE_IDS, ...BOOST_RECORD_IDS, ...CUP_ONLY_BOOST_IDS].sort());
  for (const [id, goals] of Object.entries(MEDAL_TARGETS)) {
    for (const [index, goal] of goals.entries()) {
      assert.equal(medalLevel(id, goal), index + 1);
      assert.equal(medalLevel(id, goal + .001), index + 1);
      assert.equal(medalLevel(id, goal + .01), index);
    }
  }
  for (const invalid of [0, -1, Infinity, NaN, '35']) assert.equal(medalLevel(course, invalid), 0);
  assert.equal(medalLevel('legacy', 1), 0);
});

test('first silver pays bronze and silver even in fourth place; each medal pays once across cars', () => {
  const save = normalizeSave(null);
  const [, silver, gold] = MEDAL_TARGETS[course];
  const first = race(save, silver, 4);
  assert.deepEqual(first.medal, {level: 2, bonus: 300, next: silver - gold});
  assert.equal(first.prize, 420);
  assert.equal(race(save, silver, 1, 'f2002').medal.bonus, 0);
  assert.deepEqual(race(save, gold).medal, {level: 3, bonus: 400, next: null});
  assert.equal(race(save, gold - 1).medal.bonus, 0);
  assert.equal(save.coins, 2020);
  assert.equal(save.races, 4);
  assert.equal(medalCount(save.medals), 3);
});

test('older v1 lap times grant medals without crediting coins, retired course times stay intact', () => {
  const raw = {version: 1, coins: 80, courseBest: {[course]: {porsche: MEDAL_TARGETS[course][0]}, 'geometry-speed-1': {f2002: 20}}};
  const save = normalizeSave(raw);
  assert.equal(save.coins, 80);
  assert.deepEqual(save.courseBest, raw.courseBest);
  assert.deepEqual(save.medals, {[course]: 1});
  assert.equal(race(save, MEDAL_TARGETS[course][2]).medal.bonus, 600);
});

test('medals round-trip, change equality, normalize unknown values and restore exact v1 backup', () => {
  const original = JSON.stringify(normalizeSave({version: 1, coins: 42}), null, 2);
  const data = new Map([[SAVE_KEY, original]]);
  const storage = {getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key)};
  const save = {...readSnapshot(storage).save, medals: {[course]: 2, 'geometry-rhythm-1': 9, unknown: 3}};
  const text = createTransfer(save);
  assert.deepEqual(parseTransfer(text).save.medals, {[course]: 2});
  assert.equal(applyImport(storage, prepareImport(storage, text)).unchanged, false);
  assert.equal(applyImport(storage, prepareImport(storage, text)).unchanged, true);
  assert.equal(JSON.parse(data.get(BACKUP_KEY)).raw, original);
  assert.deepEqual(applyRestore(storage, prepareRestore(storage)).save.medals, {});
  assert.equal(data.get(SAVE_KEY), original);
  const oldFile = JSON.parse(text);
  delete oldFile.save.medals;
  assert.deepEqual(parseTransfer(JSON.stringify(oldFile)).save.medals, {});
});
