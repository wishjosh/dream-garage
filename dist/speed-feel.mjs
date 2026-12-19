import * as T from './vendor/three.module.js';
import {createMotionCue, LEVELS, markerPass, passingCar, presetLevels, speedPresentation} from './speed-feel-effects.mjs?v=shift-steer-1';
import {createEdgeStreaks, createRoadsideMarkers} from './speed-feel-visuals.mjs?v=shift-steer-1';

export function createSpeedFeel({scene, track, groundHeight, reducedMotion, level = 0}) {
  const motion = createMotionCue();
  const localX = new T.Vector3(1, 0, 0), localZ = new T.Vector3(0, 0, 1);
  let levels = presetLevels(0), enabled = false, markers, streaks, presentation;
  let previousS = 0, pass = 0, passAt = -Infinity;
  const previousAhead = new Map();

  function reset(player) {
    motion.reset(player?.forwardSpeed || 0);
    previousS = player?.s ?? 0;
    previousAhead.clear();
    pass = 0;
    passAt = -Infinity;
  }

  function setLevels(next, player) {
    levels = next;
    enabled = Object.values(levels).some(Boolean);
    presentation = undefined;
    if (levels.markers) markers ??= createRoadsideMarkers(scene, track, groundHeight);
    markers?.setLevel(levels.markers);
    if (levels.edges) streaks ??= createEdgeStreaks(document);
    if (streaks) streaks.draw({lines: 0, edgeStrength: 0}, 0, false);
    reset(player);
  }

  function step(player, racers, dt) {
    if (!enabled) return;
    const box = player.gearbox;
    motion.step(player.forwardSpeed, dt, Boolean(box && !player.braking && (box.pull < .97 || box.surge > .05)));
    if (!levels.sound) return;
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
    if (!enabled) return;
    presentation = speedPresentation(levels, {speed: Math.max(0, player.forwardSpeed || 0), view,
      ...motion.current, reducedMotion: reducedMotion.matches});
    camera.fov += presentation.extraFov;
    camera.position.addScaledVector(direction, presentation.forward);
    camera.position.y += presentation.vertical;
    if (presentation.pitch) camera.rotateOnAxis(localX, presentation.pitch * Math.PI / 180);
    if (presentation.shake) camera.rotateOnAxis(localZ, presentation.shake * Math.PI / 180);
  }

  function paint(mode) {
    if (presentation && streaks && levels.edges) {
      streaks.draw(presentation, motion.current.time, mode === 'race' && !document.hidden);
    }
  }

  function sound(player) {
    if (!levels.sound) return;
    const audio = LEVELS[levels.sound], speed = Math.max(0, player.forwardSpeed || 0);
    const crossing = pass * audio.pass;
    pass = 0;
    return {speedEffects: {rateScale: audio.rate, wind: audio.wind * Math.min(1, (speed / 43) ** 2), crossing}};
  }

  if (level) setLevels(presetLevels(level));
  return {
    setLevels, reset, step, applyCamera, paint, sound,
    snapshot: () => ({levels: {...levels}, presentation: {...presentation}, markers: markers?.marker.count ?? 0,
      streakBounds: streaks?.bounds() ?? [], motion: motion.current}),
  };
}
