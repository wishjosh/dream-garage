import {carSize} from '../../race-coupes/catalog.mjs?v=rollover-1';
import * as T from '../../vendor/three.module.js';
import {disposeDress} from '../../garage-visual.mjs?v=cleanup-six-1';
import {garageGlow} from '../../deep-look.mjs?v=deep-color-1';
import {parkCar} from '../coastal-motion/car-contact.mjs?v=garage-coupes-1';

import {STOCK} from '../../race-coupes/customization.mjs?v=rollover-1';
import {wheelThumbnails} from '../../garage-wheel-thumbnails.mjs';
import {CATALOG, itemById} from '../../garage-core.mjs?v=rollover-1';

export function createTurntable() {
  const turntable = new T.Group();
  const deck = new T.MeshStandardMaterial({color: '#0b0c10', metalness: .08, roughness: 1});
  const radius = 2.85;
  const body = new T.Mesh(new T.CylinderGeometry(radius, radius, .025, 96), deck);
  body.position.y = -.0125;
  turntable.add(body);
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

  scene.environment = fleet.assets.environment;
  scene.environmentIntensity = .8;
  let current, model;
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
          items: CATALOG.filter(item => item.category === 'wheels'), rig, environment: scene.environment,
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
        parkCar(model, fleet.assets.shadow,carSize(car));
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
    rotate(delta) {
      if (!model) return;
      turntable.rotation.y += delta;
      draw();
    },
    suspend() {
      current = undefined;
      releaseCar();
      canvas.width = canvas.height = 0;
    },
  };
}
