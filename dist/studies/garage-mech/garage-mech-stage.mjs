import {carSize} from '../../race-coupes/catalog.mjs?v=songdo-garden-1';
import * as T from '../../vendor/three.module.js';
import {disposeDress} from '../../garage-visual.mjs?v=cleanup-six-1';
import {garageGlow} from '../../deep-look.mjs?v=deep-color-1';
import {parkCar} from '../coastal-motion/car-contact.mjs?v=english-1';

import {STOCK, WINGS} from '../../race-coupes/customization.mjs?v=songdo-garden-1';
import {wheelThumbnails, wingThumbnails, styleThumbnails} from '../../garage-wheel-thumbnails.mjs?v=marina-cups-1';
import {CATALOG, itemById} from '../../garage-core.mjs?v=songdo-garden-1';
import {hasStyle,styleNames} from '../../race-coupes/style-options.mjs?v=marina-cups-1';
import {closeupPose, easeView, measureFocus, safeCameraDistance, shortTurn, showroomYaw} from './garage-focus.mjs?v=marina-cups-1';
import {createWashBrush} from './garage-wash.mjs?v=canyon-impact-1';
import {fitGarageViewport, garagePixels, garageViewport} from './garage-viewport.mjs?v=english-1';
import {heldZoom, LET_GO, pinchedZoom, REST, zoomLimit} from './garage-zoom.mjs?v=english-1';

// What the car mirrors in the garage: a wide soft lamp in the ceiling, walls that fade upwards and a dark floor.
// It is drawn as numbers once, small enough to cost nothing, and takes the place of an outdoor photograph.
const ROOM = {lamp: 3.2, lampWide: .80, lampLong: 2.0, soft: .60, far: 2.3, wall: .10, floor: .012, tint: [.97, 1, 1.05]};
export function garageRoom(width = 256, height = 128) {
  const half = T.DataUtils.toHalfFloat, data = new Uint16Array(width * height * 4);
  for (let j = 0; j < height; j++) {
    const up = Math.sin(((j + .5) / height - .5) * Math.PI), flat = Math.sqrt(1 - up * up);
    for (let i = 0; i < width; i++) {
      const turn = ((i + .5) / width - .5) * 2 * Math.PI, x = Math.cos(turn) * flat, z = Math.sin(turn) * flat;
      const rise = Math.max(up, .0001);
      const edge = T.MathUtils.smoothstep(up, -.03, .05);
      // The walls are lit from below the ceiling, so they are brightest a little above the horizon.
      const wall = ROOM.wall * edge * Math.exp(-(((up - .16) / .26) ** 2)) * (.75 - .25 * x);
      const edgeOf = (v, half) => 1 - T.MathUtils.smoothstep(Math.abs(v), half * (1 - ROOM.soft), half * (1 + ROOM.soft));
      const panel = up <= 0 ? 0 : edgeOf(x / rise + .55, ROOM.lampWide) * edgeOf(z / rise - .2, ROOM.lampLong);
      // The wall across from the child glows softly. The bonnet and the shoulders mirror it, and it ends in the dark.
      const across = (x * .76 - z * .65) / flat;
      const far = ROOM.far * T.MathUtils.smoothstep(across, .10, .95) * T.MathUtils.smoothstep(up, .02, .20) * (1 - T.MathUtils.smoothstep(up, .26, .50));
      const lamp = ROOM.lamp * panel + far;
      const light = ROOM.floor + wall + lamp + .05 * edge;
      data.set([...ROOM.tint.map(c => half(light * c)), half(1)], (j * width + i) * 4);
    }
  }
  const room = new T.DataTexture(data, width, height, T.RGBAFormat, T.HalfFloatType);
  room.mapping = T.EquirectangularReflectionMapping;
  room.minFilter = room.magFilter = T.LinearFilter;
  room.needsUpdate = true;
  return room;
}

// The car once more, upside down below the polished deck, which lets only a trace of it through.
const POLISH = .08;
export function floorMirror(car) {
  const mirror = car.clone(true);
  mirror.scale.y *= -1;
  // Groups keep their own order, or the car would be drawn before the sheet that hides it around the deck.
  mirror.traverse(part => { if (!part.isGroup) part.renderOrder = -1; });
  mirror.name = 'FloorMirror';
  return mirror;
}

export function createTurntable() {
  const turntable = new T.Group();
  const deck = new T.MeshStandardMaterial({color: '#06070b', metalness: .08, roughness: 1, transparent: true, opacity: 1 - POLISH});
  const radius = 2.85;
  const body = new T.Mesh(new T.CylinderGeometry(radius, radius, .025, 96), deck);
  body.position.y = -.0125;
  turntable.add(body);
  // Around the deck there is nothing to mirror the car, so an unseen sheet hides it there.
  const rim = new T.Mesh(new T.RingGeometry(radius, 30, 96), new T.MeshBasicMaterial({colorWrite: false}));
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = -.013;
  rim.renderOrder = -2;
  turntable.add(rim);
  const ring = new T.Mesh(new T.TorusGeometry(radius, .011, 8, 96),
    new T.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: .95}));
  ring.rotation.x = -Math.PI / 2;
  turntable.add(ring);

  const vehicleMount = new T.Group();
  turntable.add(vehicleMount);
  return {turntable, vehicleMount, ring};
}

export async function createGarageStage(canvas, {frame = canvas, fleet, renderFrame} = {}) {
  if (!renderFrame) {
    const renderer = new T.WebGLRenderer({canvas, alpha: true, antialias: true});
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = .94;
    renderFrame = (scene, camera, area) => {
      const {width,height} = garagePixels(area,Math.min(devicePixelRatio,1.5),Infinity,Infinity);
      if (canvas.width !== width || canvas.height !== height) renderer.setSize(width,height,false);
      renderer.render(scene, camera);
    };
    renderFrame.compile = (object, scene, camera) => renderer.compileAsync(object, camera, scene);
  }
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(38, 1, .1, 30);
  const {turntable, vehicleMount, ring} = createTurntable();
  scene.add(turntable, new T.HemisphereLight('#edf3fa', '#6d747d', .42));
  const keyLight = new T.DirectionalLight('#fffaf2', 1.6);
  keyLight.position.set(-2.4, 6, 1.6);
  const fill = new T.DirectionalLight('#ffffff', .35);
  fill.position.set(5, 3, -2);
  scene.add(keyLight, fill);

  scene.environment = garageRoom();
  scene.environmentIntensity = .8;
  let waiting, asked = 0;
  let current, model, measurements, wash, pose, area, washAnimation = 0;
  // Marks on the damaged sides: where each side is on the car, and who wants to know where that is on screen.
  const spots = {}, watched = {sides: [], tell: null};
  let turning = 0;
  // The magnification, where the view is heading while it moves, and who wants to know what the child sees.
  let zoom = REST, target = null, pinchFrom = null, tellView = null, told = '';
  const place = new T.Vector3(), outward = new T.Vector3();
  function measure({min, max}) {
    const height = max.y - min.y;
    const spot = (x, y, z, nx, nz) => ({at: new T.Vector3(x, min.y + height * y, z), out: new T.Vector3(nx, 0, nz)});
    Object.assign(spots, {front: spot(0, .42, max.z * .94, 0, 1), rear: spot(0, .55, min.z * .94, 0, -1),
      left: spot(max.x * .88, .48, 0, 1, 0), right: spot(min.x * .88, .48, 0, -1, 0),
      leftMirror: spot(max.x * .84, .70, max.z * .24, 1, 0), rightMirror: spot(min.x * .84, .70, max.z * .24, -1, 0)});
  }
  function tellSpots() {
    if (!watched.tell || !area) return;
    turntable.updateMatrixWorld();
    watched.tell(watched.sides.map(side => {
      const {at, out} = spots[side];
      turntable.localToWorld(place.copy(at));
      outward.copy(out).applyQuaternion(turntable.quaternion);
      const near = outward.dot(camera.position.clone().sub(place).setY(0).normalize()) > .12;
      place.project(camera);
      return {x: (place.x + 1) / 2 * area.width - area.x, y: (1 - place.y) / 2 * area.height - area.y, near};
    }));
  }
  const wheels = new Map(), wings = new Map(), styles = new Map();
  const Y = new T.Vector3(0, 1, 0), aim = new T.Vector3(), eye = new T.Vector3(), localEye = new T.Vector3();
  const clearance = new T.Box3();
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const normalPose = raised => ({at: new T.Vector3(0, raised ? .23 : .35, 0), pitch: Math.atan2(.31, Math.hypot(.76,.65)),
    height: raised ? 2.8 : 3.2, width: raised ? 6.05 : 6.8, detail: 0});

  function draw() {
    if (!current || canvas.hidden) return;
    area = garageViewport(canvas,frame);
    const {frameWidth,frameHeight} = area;
    if (!area.width || !area.height || !frameWidth || !frameHeight) return;
    const aspect = frameWidth / frameHeight;
    // A bumper gets closer to the eye than a door as the longer axis turns toward the camera.
    // Make room for it so children can still reach the low part of the panel.
    const endOn = Math.abs(Math.cos(showroomYaw - turntable.rotation.y));
    const headroom = wash ? 1 + .20 * T.MathUtils.smoothstep(endOn,.66,1) : 1;
    const vertical = Math.max(pose.height * headroom, pose.width / aspect);
    const close = T.MathUtils.lerp(Math.max(1,vertical * 1.82),pose.distance ?? 0,pose.distanceMix ?? 0);
    const fitted = T.MathUtils.lerp(Math.max(7.4, 8.5 * aspect / 1.55), close, pose.detail);
    const horizontal = Math.cos(pose.pitch);
    eye.set(Math.sin(showroomYaw) * horizontal, Math.sin(pose.pitch), Math.cos(showroomYaw) * horizontal);
    const distance = pose.detail ? safeCameraDistance(clearance,pose.at,localEye.copy(eye).applyAxisAngle(Y,-turntable.rotation.y),fitted) : fitted;
    aim.copy(pose.at).applyAxisAngle(Y, turntable.rotation.y).add(turntable.position);
    camera.position.copy(aim).addScaledVector(eye,distance);
    camera.lookAt(aim);
    camera.far = distance + 10;
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(vertical / (2 * distance)));
    fitGarageViewport(camera,area,zoom);
    camera.updateMatrixWorld();
    if (wash) {
      turntable.updateMatrixWorld(true);
      wash.uniforms.washFrame.value.copy(model.matrixWorld).invert();
    }
    canvas.dataset.angle = String(turntable.rotation.y);
    renderFrame(scene, camera, area);
    tellSpots();
    const whole = !pose.detail && zoom.s < 1.01 && Math.abs(shortTurn(0,turntable.rotation.y)) < .03;
    const seen = {whole, nearest: zoom.s >= zoomLimit(pose.detail) - .01, farthest: !pose.detail && zoom.s < 1.01};
    if (tellView && told !== (told = JSON.stringify(seen))) tellView(seen);
  }

  const resize = new ResizeObserver(() => {
    const next = garageViewport(canvas,frame);
    if (!area || Object.keys(next).some(key=>next[key]!==area[key])) draw();
  });
  resize.observe(canvas);
  if (frame !== canvas) resize.observe(frame);

  function makeModel(car,loadout,washUniforms){
    return fleet.makeModel(car,loadout,washUniforms);
  }
  function release(model){
    model.dispatchEvent({type:'release'});
    disposeDress(model);
  }
  function takeAway() {
    cancelAnimationFrame(washAnimation);
    wash?.dispose();
    wash = null;
    const old = model;
    old?.removeFromParent();
    model = undefined;
    return old;
  }
  function releaseCar() {
    const old = takeAway();
    if (old) release(old);
  }

  function moveView(goal, duration = 480, goalZoom = REST) {
    cancelAnimationFrame(turning);
    const from = turntable.rotation.y, turn = shortTurn(from, goal.angle ?? 0);
    const startZoom = zoom;
    target = {pose: goal, angle: from + turn, zoom: goalZoom};
    const start = pose, startAt = start.at.clone().applyAxisAngle(Y, from);
    const endAt = goal.at.clone().applyAxisAngle(Y, from + turn);
    const began = performance.now(), time = reducedMotion() ? 0 : duration;
    const lerp = T.MathUtils.lerp;
    const step = now => {
      const part = time ? Math.min(1, Math.max(0,(now - began) / time)) : 1, t = easeView(part);
      const angle = from + turn * t;
      pose = part === 1 ? goal : {
        at: new T.Vector3().lerpVectors(startAt, endAt, t).applyAxisAngle(Y, -angle),
        pitch: lerp(start.pitch, goal.pitch, t), height: lerp(start.height, goal.height, t),
        width: lerp(start.width, goal.width, t), detail: lerp(start.detail, goal.detail, t),
        distance: lerp(start.distance ?? goal.distance ?? 0,goal.distance ?? start.distance ?? 0,t),
        distanceMix: lerp(start.distanceMix ?? 0,goal.distanceMix ?? 0,t),
      };
      zoom = part === 1 ? goalZoom : {s: lerp(startZoom.s, goalZoom.s, t), x: lerp(startZoom.x, goalZoom.x, t), y: lerp(startZoom.y, goalZoom.y, t)};
      turntable.rotation.y = angle;
      draw();
      if (part < 1) turning = requestAnimationFrame(step);
      else target = null;
    };
    step(began);
  }
  const settled = () => target ?? {pose, angle: turntable.rotation.y, zoom};
  function wholeView() { moveView(normalPose(current.raised), 420); }
  function zoomTo(next, duration) {
    const {pose: held, angle} = settled();
    if (held.detail && next.s < LET_GO) return wholeView();
    moveView({...held, angle}, duration, !held.detail && next.s < 1.02 ? REST : heldZoom(next, area, held.detail));
  }

  return {
    wheelImages(car, loadout) {
      const key=car+':'+(loadout.wheelShape??'stock');
      if (!wheels.has(key)) {
        const rig = fleet.rig;
        wheels.set(key, wheelThumbnails({
          items: CATALOG.filter(item => item.category === 'wheels'), rig, environment: scene.environment,
          makeModel: item => makeModel(car,{...loadout,wheels:item.id}),
          disposeModel: release,
        }));
      }
      return wheels.get(key);
    },
    wingImages(car, loadout) {
      const key = car+':'+loadout.paint;
      if (!wings.has(key)) {
        const images = wingThumbnails({
          items: Object.keys(WINGS[car]).map(id=>({id})), environment: scene.environment,
          makeModel: item=>makeModel(car,{...loadout,wing:item.id}), disposeModel: release,
        });
        wings.set(key,images);
        if (wings.size>12) wings.delete(wings.keys().next().value);
      }
      return wings.get(key);
    },
    styleImages(car,loadout,group) {
      const names=styleNames(group);
      if(!hasStyle(car)||!names)return null;
      const outfit={...loadout};
      delete outfit[group];
      const key=JSON.stringify([car,group,outfit]);
      if(!styles.has(key)){
        styles.set(key,styleThumbnails(group,{
          items:Object.keys(names).map(id=>({id})),rig:fleet.rig,environment:scene.environment,
          makeModel:item=>makeModel(car,{...outfit,[group]:item.id}),disposeModel:release,
        }));
        if(styles.size>18)styles.delete(styles.keys().next().value);
      }
      return styles.get(key);
    },
    // Drawing a car for the first time makes the phone stand still while its shader programs are built. Built here
    // first, beside the picture on screen, they are ready when the car is shown and every tap is still heard.
    async ready(car, loadout) {
      const finish = JSON.stringify(loadout), mine = ++asked;
      if (!renderFrame.compile || current?.car === car || waiting?.car === car && waiting.finish === finish) return;
      const next = makeModel(car,loadout);
      // A phone that never says it is done must not keep the child waiting.
      try { await Promise.race([renderFrame.compile(next,scene,camera), new Promise(done => setTimeout(done,6000))]); }
      catch { release(next); return; }
      if (mine !== asked) { release(next); return; }
      if (waiting) release(waiting.model);
      waiting = {car, finish, model: next};
    },
    // The same for a look the child is likely to try next, without waiting for it.
    async warm(car, loadout) {
      if (!renderFrame.compile) return;
      const next = makeModel(car,loadout);
      try { await renderFrame.compile(next,scene,camera); } catch { /* It is then built when it is chosen. */ }
      release(next);
    },
    show(car, loadout, raised, focus = null) {
      const finish = JSON.stringify(loadout);
      asked++;
      const sameCar = current?.car === car, washing = focus === 'wash';
      let old;
      if (!sameCar || current.finish !== finish || Boolean(wash) !== washing) {
        const brush = washing ? createWashBrush() : null;
        const made = !washing && waiting?.car === car && waiting.finish === finish ? waiting.model : null;
        if (made) waiting = undefined;
        const next = made ?? makeModel(car,loadout,brush?.uniforms);
        old = takeAway();
        model = next;
        measurements = measureFocus(model, fleet.rig.wheels.map(wheel => wheel.name));
        clearance.copy(measurements.box).expandByScalar(.15);
        measure(new T.Box3().setFromObject(model));
        brush?.fit(model, measurements.box);
        wash = brush;
        const mirror = floorMirror(model);
        parkCar(model, fleet.assets.shadow,carSize(car));
        model.add(mirror);
        // The contact shade was mixed for a lighter floor. On this one only black still darkens.
        for (const shade of model.userData.dreamOwned.materials) if (shade.blending === T.NormalBlending) shade.color.set('#000000');
        vehicleMount.add(model);
        // The light in the garage, and behind the result page, is the colour of the car on show.
        const glow = garageGlow(itemById(loadout.paint)?.color ?? STOCK[car]);
        ring.material.color.set(glow.ring); fill.color.set(glow.ring);
        document.documentElement.style.setProperty('--car-light', glow.light);
        document.documentElement.style.setProperty('--car-mid', glow.mid);
      }
      const previous = current;
      if (!sameCar || (!focus && previous.focus)) {
        cancelAnimationFrame(turning);
        target = null; zoom = REST;
        turntable.rotation.y = 0;
        pose = normalPose(raised);
      } else if (!previous.focus && !focus && previous.raised !== raised) {
        cancelAnimationFrame(turning);
        target = null; zoom = REST;
        turntable.rotation.y = 0;
        pose = normalPose(raised);
      }
      turntable.position.y = raised ? .3 : 0;
      current = {car, finish, raised, focus};
      canvas.dataset.focus = focus ?? '';
      if (focus && (!sameCar || previous.focus !== focus)) {
        // The wash surface starts ready to touch. Tuning moves smoothly between details.
        moveView(closeupPose(measurements, focus, turntable.rotation.y), washing ? 0 : 480);
      } else draw();
      // The paint shaders live as long as a car uses them, so the last car goes only after the new one was drawn.
      if (old) release(old);
      if (waiting) { release(waiting.model); waiting = undefined; }
    },
    // Tell whether the whole car is in view, so that the way back shows only when it is needed.
    watchView(tell) { tellView = tell; told = ''; if (model) draw(); },
    whole() { if (model) wholeView(); },
    closeup() { if (model && current.focus) moveView(closeupPose(measurements, current.focus, turntable.rotation.y)); },
    zoomBy(factor) {
      if (!model || !area || wash) return;
      const {zoom: held} = settled();
      zoomTo({s: held.s * factor, x: held.x * factor, y: held.y * factor}, 200);
    },
    zoomAt(factor, spot) {
      if (!model || !area || wash) return;
      const {pose: held, zoom: from} = settled();
      zoomTo(pinchedZoom(from, factor, spot, spot, area, held.detail), 90);
    },
    pinchStart() {
      cancelAnimationFrame(turning);
      target = null;
      pinchFrom = zoom;
    },
    pinch(ratio, from, to) {
      if (!model || !area || !pinchFrom) return;
      zoom = pinchedZoom(pinchFrom, ratio, from, to, area, pose.detail);
      draw();
    },
    pinchEnd() {
      if (!model || !area || !pinchFrom) return;
      pinchFrom = null;
      if (zoom.s < 1.02) zoomTo(zoom, 180);
    },
    // Report where these sides are on screen, now and whenever the car turns.
    follow(sides, tell) {
      watched.sides = sides; watched.tell = sides.length ? tell : null;
      if (model && !canvas.hidden) tellSpots();
    },
    // Turn the car until this side looks at the viewer, a little askew so its shape shows.
    face(side) {
      if (!model || !spots[side]) return;
      cancelAnimationFrame(turning);
      const {out} = spots[side], askew = out.z ? .42 * out.z : 0;
      const from = turntable.rotation.y, goal = Math.atan2(camera.position.x, camera.position.z) - Math.atan2(out.x, out.z) + askew;
      const way = Math.atan2(Math.sin(goal - from), Math.cos(goal - from)), startZoom = zoom;
      target = null;
      const time = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 420, began = performance.now();
      const step = now => {
        const part = time ? Math.min(1, Math.max(0, now - began) / time) : 1;
        const t = 1 - (1 - part) ** 3;
        turntable.rotation.y = from + way * t;
        zoom = part === 1 ? REST : {s: startZoom.s + (1 - startZoom.s) * t, x: startZoom.x * (1 - t), y: startZoom.y * (1 - t)};
        draw();
        if (part < 1) turning = requestAnimationFrame(step);
      };
      step(began);
    },
    rotate(delta) {
      if (!model) return;
      cancelAnimationFrame(turning);
      target = null;
      turntable.rotation.y += delta;
      draw();
    },
    turnWash(delta) {
      if (wash) moveView({...pose, angle: turntable.rotation.y + delta}, 280);
    },
    revealWashSpot() {
      const side = wash?.remainingSide;
      if (!side || Math.sin(showroomYaw - turntable.rotation.y) * side > .55) return false;
      moveView({...pose, angle: showroomYaw - side * 1.16}, reducedMotion() ? 0 : 435);
      return true;
    },
    stopTurn() { cancelAnimationFrame(turning); },
    washHit(x, y) {
      return wash && area ? wash.hit(2*(x+area.x)/area.width-1,1-2*(y+area.y)/area.height,camera) : null;
    },
    washStrokes(strokes) {
      if (!wash) return 0;
      for (const {previous,point} of strokes) wash.stroke(previous, point);
      draw();
      return wash.progress;
    },
    finishWash() {
      if (!wash) return;
      wash.finish();
      const began = performance.now();
      const sweep = now => {
        const t = reducedMotion() ? 1 : Math.min(1, (now - began) / 690);
        wash.uniforms.washSweep.value = -0.18 + 1.36 * t;
        draw();
        if (t < 1) washAnimation = requestAnimationFrame(sweep);
      };
      sweep(began);
    },
    suspend() {
      cancelAnimationFrame(turning);
      current = undefined;
      asked++;
      if (waiting) { release(waiting.model); waiting = undefined; }
      releaseCar();
      canvas.width = canvas.height = 0;
    },
  };
}
