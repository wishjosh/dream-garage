import test from 'node:test';
import assert from 'node:assert/strict';
import {createFrameClock} from '../dist/frame-smoothing.mjs';
import {RacePhysics} from '../dist/course-race-physics.mjs';
import {raceCourse} from '../dist/race-courses.mjs';
import {makeRacer} from '../dist/race-core.mjs';
import {roadRig} from '../dist/race-coupes/rig.mjs';
import {createBodyMotion, stepBodyMotion} from '../dist/body-motion.mjs';

const rigs = {'coupe-c': roadRig};
function setup(course = 'tour') {
  const track = raceCourse(course).create(), r = makeRacer(track, {car: 'coupe-c', lane: 0});
  return {r, p: new RacePhysics(track, [r], rigs, {})};
}
// Whole-millisecond stamps, as an iPhone reports them.
const stamps = (hz, count) => Array.from({length: count}, (_, i) => Math.round(i * 1000 / hz));

test('the frame clock evens out rounded stamps, keeps real time, and follows a dropped frame', () => {
  for (const hz of [60, 120]) {
    const clock = createFrameClock(), times = stamps(hz, 600), steps = times.map(clock);
    for (const dt of steps.slice(200)) assert.ok(Math.abs(dt * hz - 1) < .025, `${hz} Hz ${dt}`);
    assert.ok(Math.abs(steps.reduce((a, b) => a + b, 0) * 1000 - times.at(-1)) < 2);
  }
  const clock = createFrameClock();
  let now = 0, shown = 0;
  for (let i = 0; i < 200; i++) shown += clock(now += 1000 / 60);
  shown += clock(now += 1000 / 60 * 3);
  assert.ok(Math.abs(shown * 1000 - (now - 1000 / 60)) < 1, 'caught up at once');
  for (let i = 0; i < 20; i++) clock(now += 1000 / 30);
  assert.ok(Math.abs(clock(now += 1000 / 30) - 1 / 30) < 1e-4, 'settles on another refresh rate');
  assert.ok(clock(now - 5) >= 0);
});

test('a car drawn between steps moves the same distance in every frame', () => {
  for (const hz of [60, 90, 144]) {
    const {r, p} = setup(), clock = createFrameClock();
    let worst = 0;
    stamps(hz, hz * 4).forEach((now, i) => {
      const x = r.x, z = r.z, dt = clock(now);
      p.step(dt, {throttle: 1}, true);
      p.present();
      if (i > hz * 2.5) worst = Math.max(worst, Math.abs(Math.hypot(r.x - x, r.z - z) / (r.speed / hz) - 1));
    });
    assert.ok(worst < .04, `${hz} Hz: ${worst}`);
    p.dispose();
  }
});

test('drawing between steps never changes the drive', () => {
  for (const course of ['tour', 'circuit']) {
    const a = setup(course), b = setup(course);
    for (let i = 0; i < 300; i++) {
      const input = {throttle: 1, steer: i > 150 ? .3 : 0};
      a.p.step(.0137, input, true);
      a.p.present();
      a.p.present();
      b.p.step(.0137, input, true);
    }
    assert.deepEqual(a.p.entries[0].s, b.p.entries[0].s);
    assert.equal(a.r.distance, b.r.distance);
    // Back on the road after a reset the car is simply there.
    a.p.recover(a.r, {atS: 300});
    const {x, z} = a.r;
    a.p.present();
    assert.deepEqual([a.r.x, a.r.z], [x, z]);
    a.p.step(1 / 60, {}, true);
    a.p.present();
    assert.ok(Math.hypot(a.r.x - x, a.r.z - z) < .1);
    a.p.dispose();
    b.p.dispose();
  }
});

test('the tail sits down under power, eases up gently while the gears change, and sits again', () => {
  const deg = 180 / Math.PI, s = createBodyMotion();
  let fastest = 0;
  const hold = (ax, seconds) => {
    fastest = 0;
    for (let i = 0; i < seconds * 120; i++) {
      const before = s.pitch;
      stepBodyMotion(s, {ax, speed: 25}, 'coupe-c', 1 / 120);
      fastest = Math.max(fastest, (s.pitch - before) * 120 * deg);
    }
    return s.pitch * deg;
  };
  const driving = hold(6.5, 1);
  assert.ok(driving < -2.1 && driving > -2.3);
  const shifting = hold(0, .2);
  assert.ok(shifting > driving + .5 && shifting < -1, 'still sitting back when the push returns');
  assert.ok(fastest < 8, 'the nose comes down slowly, not like braking');
  const again = hold(8.3, .25);
  assert.ok(again < driving - .2 && again > -2.9);
  assert.ok(Math.abs(hold(0, 2)) < .01);
});

test('braking dips the nose at once, even straight from full power', () => {
  const deg = 180 / Math.PI, s = createBodyMotion();
  const hold = (ax, seconds) => { for (let i = 0; i < seconds * 120; i++) stepBodyMotion(s, {ax, speed: 25}, 'coupe-c', 1 / 120); return s.pitch * deg; };
  hold(6.5, 1);
  assert.ok(hold(-12, .15) > 2);
  assert.ok(hold(-16, 1) > 2 && s.pitch * deg < 3.2);
});
