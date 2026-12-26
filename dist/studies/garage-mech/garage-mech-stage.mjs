import {carSize} from '../../race-coupes/catalog.mjs?v=no-select-1';
import * as T from '../../vendor/three.module.js';
import {disposeDress} from '../../garage-visual.mjs?v=cleanup-six-1';
import {garageGlow} from '../../deep-look.mjs?v=deep-color-1';
import {parkCar} from '../coastal-motion/car-contact.mjs?v=no-select-1';

import {STOCK} from '../../race-coupes/customization.mjs?v=no-select-1';
import {wheelThumbnails} from '../../garage-wheel-thumbnails.mjs';
import {CATALOG, itemById} from '../../garage-core.mjs?v=no-select-1';

// What the car mirrors in the garage: a wide soft lamp in the ceiling, walls that fade upwards and a dark floor.
// It is drawn as numbers once, small enough to cost nothing, and takes the place of an outdoor photograph.
const ROOM = {lamp: 1.7, lampWide: .85, lampLong: 1.5, back: .9, wall: .50, floor: .03, tint: [.80, 1, 1.5]};
export function garageRoom(width = 256, height = 128) {
  const half = T.DataUtils.toHalfFloat, data = new Uint16Array(width * height * 4);
  for (let j = 0; j < height; j++) {
    const up = Math.sin(((j + .5) / height - .5) * Math.PI), flat = Math.sqrt(1 - up * up);
    for (let i = 0; i < width; i++) {
      const turn = ((i + .5) / width - .5) * 2 * Math.PI, x = Math.cos(turn) * flat, z = Math.sin(turn) * flat;
      const rise = Math.max(up, .0001), glow = (cx, cz, w, l) => up <= 0 ? 0 : Math.exp(-(((x / rise - cx) / w) ** 2 + ((z / rise - cz) / l) ** 2));
      const edge = T.MathUtils.smoothstep(up, -.03, .05);
      // The walls are lit from below the ceiling, so they are brightest a little above the horizon.
      const wall = ROOM.wall * edge * Math.exp(-(((up - .16) / .26) ** 2)) * (.75 - .25 * x);
      const lamp = ROOM.lamp * glow(-.35, .25, ROOM.lampWide, ROOM.lampLong) + ROOM.back * glow(2.6, -1.2, 1.1, 1.6);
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

export async function createGarageStage(canvas, {fleet, renderFrame} = {}) {
  if (!renderFrame) {
    const renderer = new T.WebGLRenderer({canvas, alpha: true, antialias: true});
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = .94;
    renderFrame = (scene, camera, width, height) => {
      renderer.setSize(width, height, false);
      renderer.render(scene, camera);
    };
  }
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(38, 1, .1, 30);
  const {turntable, vehicleMount, ring} = createTurntable();
  scene.add(turntable, new T.HemisphereLight('#edf3fa', '#6d747d', 1.4));
  const keyLight = new T.DirectionalLight('#f4f8ff', 2.3);
  keyLight.position.set(-4, 5, 3);
  const fill = new T.DirectionalLight('#ffffff', .8);
  fill.position.set(5, 3, -2);
  scene.add(keyLight, fill);

  scene.environment = garageRoom();
  scene.environmentIntensity = .8;
  let current, model;
  // Marks on the damaged sides: where each side is on the car, and who wants to know where that is on screen.
  const spots = {}, watched = {sides: [], tell: null};
  let turning = 0;
  const place = new T.Vector3(), outward = new T.Vector3();
  function measure(car) {
    const {min, max} = new T.Box3().setFromObject(car), height = max.y - min.y;
    const spot = (x, y, z, nx, nz) => ({at: new T.Vector3(x, min.y + height * y, z), out: new T.Vector3(nx, 0, nz)});
    Object.assign(spots, {front: spot(0, .42, max.z * .94, 0, 1), rear: spot(0, .55, min.z * .94, 0, -1),
      left: spot(max.x * .88, .48, 0, 1, 0), right: spot(min.x * .88, .48, 0, -1, 0),
      leftMirror: spot(max.x * .84, .70, max.z * .24, 1, 0), rightMirror: spot(min.x * .84, .70, max.z * .24, -1, 0)});
  }
  function tellSpots(width, height) {
    if (!watched.tell) return;
    turntable.updateMatrixWorld();
    watched.tell(watched.sides.map(side => {
      const {at, out} = spots[side];
      turntable.localToWorld(place.copy(at));
      outward.copy(out).applyQuaternion(turntable.quaternion);
      const near = outward.dot(camera.position.clone().sub(place).setY(0).normalize()) > .12;
      place.project(camera);
      return {x: (place.x + 1) / 2 * width, y: (1 - place.y) / 2 * height, near};
    }));
  }
  const wheels = new Map();

  function draw() {
    const {clientWidth: width, clientHeight: height} = canvas;
    if (!width || !height || !current) return;
    const {raised} = current;
    camera.aspect = width / height;
    const distance = Math.max(7.4, 8.5 * camera.aspect / 1.55);
    const eye = new T.Vector3(-.76, .31, .65).normalize().multiplyScalar(distance);
    const target = raised ? .53 : .35;
    camera.position.set(eye.x, eye.y + target, eye.z);
    camera.lookAt(0, target, 0);
    const vertical = Math.max(raised ? 2.8 : 3.2, (raised ? 6.05 : 6.8) / camera.aspect);
    // Wide, shallow tuning views move the eye farther away to preserve framing.
    camera.far = distance + 10;
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(vertical / (2 * distance)));
    camera.updateProjectionMatrix();
    canvas.dataset.angle = String(turntable.rotation.y);
    renderFrame(scene, camera, width, height);
    tellSpots(width, height);
  }

  new ResizeObserver(draw).observe(canvas);

  function makeModel(car,loadout){
    return fleet.makeModel(car,loadout);
  }
  function release(model){
    model.dispatchEvent({type:'release'});
    disposeDress(model);
  }
  function releaseCar() {
    if (!model) return;
    model.removeFromParent();
    release(model);
    model = undefined;
  }

  return {
    wheelImages(car, loadout) {
      if (!wheels.has(car)) {
        const rig = fleet.rig;
        wheels.set(car, wheelThumbnails({
          items: CATALOG.filter(item => item.category === 'wheels'), rig, environment: fleet.assets.environment,
          makeModel: item => makeModel(car,{...loadout,wheels:item.id}),
          disposeModel: release,
        }));
      }
      return wheels.get(car);
    },
    show(car, loadout, raised) {
      const finish = JSON.stringify(loadout);
      if (current?.car !== car || current.finish !== finish) {
        const next = makeModel(car,loadout);
        releaseCar();
        model = next;
        measure(model);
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
      if (current?.car !== car || current.raised !== raised) turntable.rotation.y = 0;
      turntable.position.y = raised ? .3 : 0;
      current = {car, finish, raised};
      draw();
    },
    // Report where these sides are on screen, now and whenever the car turns.
    follow(sides, tell) {
      watched.sides = sides; watched.tell = sides.length ? tell : null;
      if (model && canvas.clientWidth) tellSpots(canvas.clientWidth, canvas.clientHeight);
    },
    // Turn the car until this side looks at the viewer, a little askew so its shape shows.
    face(side) {
      if (!model || !spots[side]) return;
      cancelAnimationFrame(turning);
      const {out} = spots[side], askew = out.z ? .42 * out.z : 0;
      const from = turntable.rotation.y, goal = Math.atan2(camera.position.x, camera.position.z) - Math.atan2(out.x, out.z) + askew;
      const way = Math.atan2(Math.sin(goal - from), Math.cos(goal - from));
      const time = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 420, began = performance.now();
      const step = now => {
        const part = time ? Math.min(1, Math.max(0, now - began) / time) : 1;
        turntable.rotation.y = from + way * (1 - (1 - part) ** 3);
        draw();
        if (part < 1) turning = requestAnimationFrame(step);
      };
      step(began);
    },
    rotate(delta) {
      if (!model) return;
      cancelAnimationFrame(turning);
      turntable.rotation.y += delta;
      draw();
    },
    suspend() {
      cancelAnimationFrame(turning);
      current = undefined;
      releaseCar();
      canvas.width = canvas.height = 0;
    },
  };
}
