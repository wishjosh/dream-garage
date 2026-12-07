import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASELINE, CASES, ROUND_MS, createMeasurement, frameStatistics} from '../dist/studies/traffic-six/measurement.mjs';
import {RACE_COURSES} from '../dist/race-courses.mjs';
import {firstCorner, replayPose} from '../dist/studies/traffic-six/replay.mjs';

test('traffic measurement changes one setting at a time in a fixed sequence', () => {
  assert.equal(ROUND_MS, 15_000);
  assert.deepEqual(CASES.map(item => item.id), ['baseline', 'mirrors', 'shadows', 'detail', 'lod', 'ratio', 'count']);
  const variants = [{}, {mirrors: false}, {shadows: false}, {detail: 'simple'}, {detail: 'lod'}, {ratio: 'one'}, {count: 4}];
  CASES.forEach((item, index) => assert.deepEqual(item.options, {...BASELINE, ...variants[index]}));
});

test('average FPS uses total time and the 1% low averages the slowest frame times', () => {
  const samples = [...Array(198).fill(10), 40, 60];
  assert.deepEqual(frameStatistics(samples), {frames: 200, fps: 200_000 / 2080, lowFps: 20, worstMs: 60});
  assert.deepEqual(frameStatistics([0, -1, NaN, Infinity, 25]), {frames: 1, fps: 40, lowFps: 40, worstMs: 25});
  assert.equal(frameStatistics([]), null);
  assert.equal(samples[0], 10);
});

test('each case warms up before timing and completes once with isolated samples', () => {
  const run = createMeasurement({roundMs: 40, warmupMs: 20});
  for (const [index, item] of CASES.entries()) {
    const at = index * 100;
    assert.equal(run.current, item);
    assert.equal(run.started, false);
    const tick = offset => run.tick(at + offset, at + offset);
    assert.deepEqual(tick(0), {elapsed: 0, warming: true});
    assert.deepEqual(tick(14), {elapsed: 0, warming: true});
    assert.deepEqual(tick(21), {elapsed: 0, warming: false});
    assert.deepEqual(tick(41), {elapsed: 20, warming: false});
    assert.equal(tick(61), null);
    assert.deepEqual(run.rows[index].stats, {frames: 2, fps: 50, lowFps: 50, worstMs: 20});
  }
  assert.equal(run.current, null);
  assert.equal(run.tick(1000, 1000), null);
  run.invalidate('화면 잠금 또는 탭 전환');
  assert.equal(run.rows.length, CASES.length);
});

test('hidden rounds lose partial samples and later cases can finish normally', () => {
  const run = createMeasurement({roundMs: 40, warmupMs: 0});
  run.tick(0, 0);
  run.tick(20, 20);
  run.invalidate('화면 잠금 또는 탭 전환');
  assert.deepEqual(run.rows[0], {id: 'baseline', label: '기본', stats: null, reason: '화면 잠금 또는 탭 전환'});
  assert.equal(run.current.id, 'mirrors');
  run.tick(10_000, 10_000);
  run.tick(10_040, 10_040);
  assert.deepEqual(run.rows[1].stats, {frames: 1, fps: 25, lowFps: 25, worstMs: 40});
});

test('monotonic and wall clock gaps catch interrupted playback even without visibility events', () => {
  const run = createMeasurement({roundMs: 40, warmupMs: 20});
  run.tick(0, 0);
  assert.equal(run.tick(2000, 2000), null);
  assert.equal(run.rows[0].stats, null);
  run.tick(2010, 2010);
  assert.equal(run.tick(2030, 4010), null);
  assert.match(run.rows[1].reason, /재생 중단/);
});

test('all five courses replay a repeatable six-car grid and enter the first corner', () => {
  assert.equal(RACE_COURSES.length, 5);
  for (const course of RACE_COURSES) {
    const track = course.create();
    const turn = firstCorner(track);
    const grid = Array.from({length: 6}, (_, i) => replayPose(track, turn, 0, i));
    assert.equal(new Set(grid.map(({x,z}) => x + '/' + z)).size, 6);
    assert.deepEqual(grid, grid.map((_, i) => replayPose(track, turn, 3900, i)));
    const beforeTurn = replayPose(track, turn, 4000, 0);
    const afterTurn = replayPose(track, turn, 10_000, 0);
    assert.ok(beforeTurn.s < turn && afterTurn.s > turn);
    assert.ok(afterTurn.u > 0 && afterTurn.wheelAngle > 0);
    assert.notEqual(afterTurn.heading, beforeTurn.heading);
  }
});


test('the results include averaged draw calls and triangles from measured frames in the selected view', () => {
  const run = createMeasurement({roundMs: 20, warmupMs: 10, view: 'hood'});
  assert.ok(run.current.options.view === 'hood');
  run.tick(0, 0);
  run.recordRendering({calls: 999, triangles: 999});
  run.tick(10, 10);
  run.recordRendering({calls: 100, triangles: 300});
  run.tick(20, 20);
  run.recordRendering({calls: 150, triangles: 400});
  run.tick(30, 30);
  assert.equal(run.rows[0].stats.calls, 125);
  assert.equal(run.rows[0].stats.triangles, 350);
  assert.equal(run.current.options.view, 'hood');
});
