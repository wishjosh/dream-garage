import * as T from '../../vendor/three.module.js';
import {createSimpleOpponent, opponentDetail} from '../../opponent-detail.mjs?v=perf-speed-1';
import {loadVehicles, dressCar, steerExterior, vehicleAppearance} from '../../main-vehicles.mjs?v=cup-cabin-1';
import {loadCourseRuntime} from '../../course-runtime.mjs?v=cup-cabin-1';
import {createOriginalCockpit} from '../ferrari-city/cockpit.mjs?v=racing-pedals-1';
import {createRearView} from '../../rear-view.mjs?v=traffic-1';
import {prepareRaceVisual, createMirrorSchedule} from '../../race-rendering.mjs?v=traffic-1';
import {splitWheelVisuals, syncWheelVisuals} from '../../wheel-visual.mjs?v=wheels-1';
import {angleDelta, clamp, makeRacer, trackFrame} from '../../race-core.mjs';
import {GRID_MS} from './measurement.mjs?v=opponent-detail-1';

const PLAYER = 'tavaculo';
const STOCK = {paint: 'paint-stock', wheels: 'wheels-stock'};
const PACK = [
  [PLAYER, -5, 0, '#c91f1f'],
  ['porsche', 2, -2.95, '#ece9dc'],
  ['rally-hatch', 2, 2.95, '#eac350'],
  ['muscle-coupe', 10, -.15, '#6999dd'],
  [PLAYER, 15, -2.6, '#c91f1f'],
  ['porsche', 15, 2.6, '#ece9dc'],
];
const TURN_SPEED = 10;
const headingOf = ({tx, tz}) => Math.atan2(tx, tz);

// The Marina route labels its turn explicitly. For the other routes, find the
// first sustained change in the heading of the shipped centerline.
export function firstCorner(track) {
  if (track.turns?.length) return track.turns[0].s;
  for (let s = 30; s < track.length / 2; s += 5) {
    const change = Math.abs(angleDelta(headingOf(trackFrame(track, s + 25)), headingOf(trackFrame(track, s))));
    if (change >= .15) return s + 20;
  }
  throw Error('First corner not found');
}

export function replayPose(track, corner, elapsed, index) {
  const [, offset, lane] = PACK[index];
  const moving = elapsed >= GRID_MS;
  const travelled = moving ? (elapsed - GRID_MS) / 1000 * TURN_SPEED : 0;
  // The pack stretches out into the turn so the distance setting exercises both tiers.
  const spread = [0, 0, 1, 4, 13, 17][index] * Math.min(1, travelled / 34);
  const s = (moving ? corner - 25 + travelled : 0) + offset + spread;
  const f = trackFrame(track, s);
  const heading = headingOf(f);
  const turn = angleDelta(headingOf(trackFrame(track, s + 2)), headingOf(trackFrame(track, s - 2))) / 4;
  return {x: f.x + f.rx * lane, z: f.z + f.rz * lane, heading, s,
    u: moving ? TURN_SPEED : 0, steer: moving ? Math.atan(2.65 * turn) : 0, wheelAngle: travelled / .33};
}

function contactMaterial() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(32, 32, 6, 32, 32, 32);
  gradient.addColorStop(0, '#000b');
  gradient.addColorStop(1, '#0000');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  return new T.MeshBasicMaterial({map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false});
}

function simpleOpponent(color, rig, parts) {
  const material = new T.MeshStandardMaterial({color, roughness: .62});
  const body = new T.Group();
  const shell = new T.Mesh(parts.shell, material);
  shell.position.y = .56;
  const glass = new T.Mesh(parts.glass, parts.dark);
  glass.position.set(0, 1.04, -.22);
  body.add(shell, glass);
  const tyres = rig.wheels.map(() => new T.Mesh(parts.tyre, parts.dark));
  tyres.forEach(wheel => wheel.scale.set(1, rig.radius, rig.radius));
  return {body, tyres, root: new T.Group().add(body, ...tyres)};
}

export async function createReplay(canvas, course) {
  const renderer = new T.WebGLRenderer({canvas, antialias: true, alpha: false, powerPreference: 'high-performance'});
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .85;
  // Keep the main view and any mirror/shadow work in one frame's counters.
  renderer.info.autoReset = false;
  const scene = new T.Scene();
  scene.background = new T.Color('#101e34');
  scene.fog = new T.FogExp2('#1b2e47', .003);
  const camera = new T.PerspectiveCamera(65, 1, .12, 700);
  scene.add(camera);

  const track = course.create();
  const corner = firstCorner(track);
  const [fleet, runtime, coast] = await Promise.all([
    loadVehicles(), loadCourseRuntime(course),
    import('../coastal-motion/motion.mjs?v=exterior-views-1'),
  ]);
  const coastal = course.key === 'braking';
  scene.environment = fleet.assets.environment;
  scene.environmentIntensity = 1;
  const [courseScene, cabin] = await Promise.all([
    coastal
      ? import('../coastal-motion/circuit.mjs?v=brake-kerb-b1').then(({buildCircuit}) => buildCircuit(scene, track, renderer))
      : runtime.buildScene(scene, track, {renderer, sectors: course.sectors, look: 'before'}),
    createOriginalCockpit({scene, camera}),
  ]);

  const shadowMapInRace = renderer.shadowMap.enabled;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const shadowGeometry = new T.PlaneGeometry(3.6, 6.0);
  const shadowMaterial = contactMaterial();
  const parts = {
    shell: new T.BoxGeometry(1.88, .55, 4.4),
    glass: new T.BoxGeometry(1.49, .42, 1.82),
    dark: new T.MeshStandardMaterial({color: '#252b32', roughness: .85}),
    tyre: new T.CylinderGeometry(1, 1, .24, 8).rotateZ(Math.PI / 2),
  };
  const rigs = {};
  const actors = PACK.map(([kind, offset, lane, color], index) => {
    const asset = kind === PLAYER ? fleet : fleet[kind];
    const rig = rigs[kind] = asset.rig;
    const body = asset.exterior.clone(true);
    if (coastal || !index || kind === 'porsche') dressCar(body, kind, STOCK, rig);
    const lamps = coastal ? coast.prepareCar(body, kind, {player: index === 0, ...(!index ? STOCK : {})}) : null;
    const {wheels, calipers} = splitWheelVisuals(body, rig);
    prepareRaceVisual({body, wheels, calipers, opponent: index > 0});
    const root = new T.Group().add(body, ...wheels, ...calipers);
    const shadow = new T.Mesh(shadowGeometry, shadowMaterial);
    shadow.rotation.x = -Math.PI / 2;
    if (coastal) coast.attachRoadShade(shadow);
    scene.add(root, shadow);
    const simple = index ? simpleOpponent(color, rig, parts) : null;
    const lod = index ? createSimpleOpponent(kind, rig, vehicleAppearance(body).paint) : null;
    if (simple) scene.add(simple.root, lod.root);
    return {
      kind, body, lamps, wheels, calipers, root, shadow, simple, lod, detail: 'full',
      racer: makeRacer(track, {id: index ? 'bot' + index : 'player', car: kind, s: offset, lane}),
    };
  });

  const player = actors[0].racer;
  const forward = new T.Vector3(), look = new T.Vector3(), target = new T.Vector3(), desired = new T.Vector3();
  const coastalCamera = coast.createCameraRig();
  let options, physics, mirrors = [], schedule, elapsed = 0, sceneTime = 0;
  let avgFrame, poorFrames, clearFrames, ratioLimit, width, height, cameraSnap;

  const screenRatio = () => coastal
    ? Math.min(devicePixelRatio, 2, Math.max(1, 2880 / Math.max(width, height)))
    : Math.min(devicePixelRatio, 1.5);

  function setRatio() {
    const ratio = options?.ratio === 'one' ? 1 : Math.min(screenRatio(), ratioLimit ?? Infinity);
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
  }

  function resize() {
    width = innerWidth;
    height = innerHeight;
    setRatio();
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    cameraSnap = true;
  }

  function reset(next) {
    options = next;
    elapsed = 0;
    for (const actor of actors) actor.detail = 'full';
    courseScene.tick(-sceneTime);
    sceneTime = 0;
    avgFrame = 16;
    poorFrames = clearFrames = 0;
    ratioLimit = Infinity;
    cameraSnap = true;
    setRatio();
    renderer.shadowMap.enabled = shadowMapInRace && options.shadows;
    renderer.shadowMap.needsUpdate = renderer.shadowMap.enabled;
    physics?.dispose();
    physics = runtime.createPhysics(track, actors.slice(0, options.count).map(actor => actor.racer), rigs);
    mirrors.forEach(mirror => mirror.dispose());
    const args = {renderer, scene, camera, cockpit: cabin.group};
    mirrors = [
      createRearView({...args, surface: cabin.mirrorSurface}),
      ...cabin.sideMirrors.map(({id, surface, origin, aspect, yaw}) => createRearView({
        ...args, surface, options: {name: PLAYER + '-' + id, origin, aspect, yaw, width: 192, height: 96,
          hz: 10, economyWidth: 128, economyHeight: 64, economyHz: 6, fov: 36, allowOverlay: false, cullOffscreen: true},
      })),
    ];
    schedule = createMirrorSchedule();
  }

  function syncActors(time) {
    const playerPose = replayPose(track, corner, time, 0);
    actors.forEach((actor, index) => {
      const {body, lamps, wheels, calipers, root, shadow, simple, lod, racer, kind} = actor;
      const pose = index ? replayPose(track, corner, time, index) : playerPose;
      const active = index < options.count;
      const useSimple = active && index > 0 && options.detail === 'simple';
      const useLod = active && index > 0 && options.detail === 'lod'
        && (actor.detail = opponentDetail(actor.detail, playerPose, pose)) === 'simple';
      root.visible = active && !useSimple && !useLod && (index > 0 || options.view !== 'cockpit');
      if (lod) lod.root.visible = useLod;
      if (simple) simple.root.visible = useSimple;
      shadow.visible = active && options.shadows;
      if (!active) return;

      const entry = physics.entries[index];
      Object.assign(entry.s, pose);
      racer.s = pose.s;
      physics.sync(entry, false);
      if (useLod) lod.sync(racer);
      if (useSimple) {
        simple.body.position.set(racer.x, racer.y, racer.z);
        simple.body.quaternion.fromArray(racer.quaternion);
        simple.tyres.forEach((wheel, i) => {
          wheel.position.fromArray(racer.wheels[i].position);
          wheel.quaternion.fromArray(racer.wheels[i].visualQuaternion);
        });
      } else if (!useLod) {
        body.position.set(racer.x, racer.y, racer.z);
        body.quaternion.fromArray(racer.quaternion);
        if (coastal) coast.moveShell(body, lamps, racer, reducedMotion.matches);
        steerExterior(body, kind, clamp(-racer.steeringAngle / .46, -1, 1), fleet.porsche.template.axis);
        syncWheelVisuals(wheels, calipers, racer.wheels);
      }
      if (shadow.visible) {
        shadow.position.set(racer.x, courseScene.groundHeight(racer.x, racer.z) + .062, racer.z);
        shadow.rotation.z = -racer.heading;
        if (coastal) coast.lightOnGround(shadow, racer.heading);
      }
    });
  }

  function positionCamera(now, dt, cut) {
    const inCabin = options.view === 'cockpit';
    cabin.group.visible = inCabin;
    cabin.mirrorMount.visible = options.mirrors && width >= height;
    cabin.sideMirrors.forEach(({surface}) => { surface.visible = options.mirrors; });
    cabin.update({player, compactInstruments: true, steeringAmount: clamp(-player.steeringAngle / .46, -1, 1), now});
    camera.near = .12;
    forward.set(Math.sin(player.heading), 0, Math.cos(player.heading));
    if (inCabin) {
      cabin.applyCamera();
      camera.position.addScaledVector(forward, .16);
      camera.fov = width < height ? 66 : 52;
    } else if (coastal || options.view === 'hood') {
      coastalCamera({camera, racer: player, view: options.view, dt, snap: cut, reduce: reducedMotion.matches});
    } else {
      camera.up.set(0, 1, 0);
      camera.fov = 62 + Math.min(player.speed / 38 * 7, 7);
      desired.set(player.x - forward.x * (6.5 + player.speed * .018), 2.9 + player.y,
        player.z - forward.z * (6.5 + player.speed * .018));
      camera.position.lerp(desired, cut ? 1 : 1 - Math.exp(-dt * 6));
      target.set(player.x + forward.x * 6, player.y + .85, player.z + forward.z * 6);
      look.lerp(target, cut ? 1 : 1 - Math.exp(-dt * 9));
      camera.lookAt(look.x, look.y - .9, look.z);
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  }

  function updateRatio(dt) {
    avgFrame = avgFrame * .98 + dt * 1000 * .02;
    if (options.ratio === 'one') return;
    const racing = elapsed >= GRID_MS;
    poorFrames = racing && avgFrame > 34 ? poorFrames + 1 : Math.max(0, poorFrames - 1);
    if (poorFrames > (coastal ? 90 : 200) && renderer.getPixelRatio() > 1) {
      ratioLimit = coastal ? Math.max(1, renderer.getPixelRatio() - .5) : 1;
      poorFrames = 0;
    }
    if (coastal) {
      clearFrames = racing && avgFrame < 19 && Number.isFinite(ratioLimit) ? clearFrames + 1 : 0;
      if (clearFrames >= 300) {
        ratioLimit += .25;
        if (ratioLimit >= screenRatio()) ratioLimit = Infinity;
        clearFrames = 0;
      }
    }
    setRatio();
  }

  function render(now, time, frameMs) {
    const dt = clamp(frameMs / 1000, 0, .05);
    const cut = cameraSnap || (time >= GRID_MS && elapsed < GRID_MS);
    courseScene.tick((time - sceneTime) / 1000);
    sceneTime = time;
    elapsed = time;
    syncActors(time);
    positionCamera(now, dt, cut);
    cameraSnap = false;
    courseScene.update(physics.merge, player);
    renderer.info.reset();
    schedule.run(mirrors, {
      player, enabled: options.mirrors && options.view === 'cockpit', now, frameMs: avgFrame,
      portrait: height > width, overlayY: 142, viewportWidth: width, viewportHeight: height, hide: [actors[0].root],
    });
    renderer.render(scene, camera);
    const {calls, triangles} = renderer.info.render;
    const ratio = renderer.getPixelRatio();
    updateRatio(dt);
    return {calls, triangles, ratio};
  }

  function snapshot() {
    const projected = new T.Vector3();
    return {
      options: {...options}, elapsed, course: courseScene.stats(), corner,
      size: [width, height], shadowMap: renderer.shadowMap.enabled,
      mirrors: mirrors.map(mirror => {
        const {active, frames, quality} = mirror.stats();
        return {active, frames, quality};
      }),
      actors: actors.filter(actor => actor.root.visible || actor.simple?.root.visible || actor.lod?.root.visible).map(actor => {
        projected.set(actor.racer.x, actor.racer.y + .75, actor.racer.z).project(camera);
        return {car: actor.kind, x: projected.x, y: projected.y, z: projected.z};
      }),
    };
  }

  resize();
  return {resize, reset, render, snapshot};
}
