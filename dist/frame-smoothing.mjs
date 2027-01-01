// Even motion on screen. The driving is worked out in fixed steps of 1/120 s, but a screen frame
// rarely holds a whole number of them, and phones report frame times rounded to a millisecond.
// Drawn as is, a car at a steady speed advances unevenly and the whole view seems to stutter.
import {angleDelta} from './race-core.mjs?v=marina-cups-1';

// Turns frame timestamps into even time steps that never drift away from the real clock.
export function createFrameClock() {
  let last = null, shown = 0, period = 0, misses = 0;
  return now => {
    if (last === null) { last = shown = now; return 0; }
    const raw = Math.max(0, now - last), before = shown;
    last = now;
    const guess = shown + period, error = now - guess;
    if (!period || Math.abs(error) > 4) {
      // A dropped frame or another refresh rate: show the real time at once.
      shown = Math.max(shown, now);
      if (!period || ++misses > 2) { period = Math.min(raw, 50); misses = 0; }
    } else {
      misses = 0;
      shown = guess + error * .08;
      period += (raw - period) * .02;
    }
    return (shown - before) / 1000;
  };
}

// What a drawn car needs. Every step makes new arrays, so keeping the references is enough.
export const poseOf = r => ({x: r.x, y: r.y, z: r.z, heading: r.heading, steeringAngle: r.steeringAngle,
  quaternion: r.quaternion, motion: r.motion, wheels: r.wheels});

const mix = (a, b, t) => a + (b - a) * t;
function turn(a, b, t) {
  let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const side = dot < 0 ? -1 : 1;
  dot = Math.min(1, dot * side);
  let from = 1 - t, to = t * side;
  if (dot < .9995) {
    const angle = Math.acos(dot), sin = Math.sin(angle);
    from = Math.sin((1 - t) * angle) / sin;
    to = Math.sin(t * angle) / sin * side;
  }
  const out = a.map((value, i) => value * from + b[i] * to), size = Math.hypot(...out);
  return out.map(value => value / size);
}

// The pose a fraction t of the way from one step to the next.
export function poseBetween(a, b, t) {
  // Put back on the road, a car is simply in the new place.
  if (Math.hypot(b.x - a.x, b.z - a.z) > 3 || a.wheels.length !== b.wheels.length) return b;
  return {
    x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, t),
    heading: b.heading - angleDelta(b.heading, a.heading) * (1 - t),
    steeringAngle: mix(a.steeringAngle, b.steeringAngle, t),
    quaternion: turn(a.quaternion, b.quaternion, t),
    motion: {...b.motion, roll: mix(a.motion.roll, b.motion.roll, t), pitch: mix(a.motion.pitch, b.motion.pitch, t)},
    wheels: b.wheels.map((wheel, i) => {
      const old = a.wheels[i], visual = turn(old.visualQuaternion, wheel.visualQuaternion, t);
      return {...wheel, position: wheel.position.map((value, k) => mix(old.position[k], value, t)),
        visualQuaternion: visual, quaternion: visual, rotation: mix(old.rotation, wheel.rotation, t)};
    }),
  };
}
