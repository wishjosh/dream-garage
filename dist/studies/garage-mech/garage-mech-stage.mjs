import * as T from '../../vendor/three.module.js';
import {GLTFLoader} from '../../vendor/GLTFLoader.js';
import {loadVehicles, dressCar, disposeDress} from '../../main-vehicles.mjs?v=master-cup-1';
import {parkCar} from '../coastal-motion/car-contact.mjs';

import {wheelThumbnails} from '../../garage-wheel-thumbnails.mjs';
import {CATALOG} from '../../garage-core.mjs?v=master-cup-1';

const localAsset = path => new URL('../../assets/' + path, import.meta.url).href;
const stockModels = async () => {
  const [fleet, f2002, rigs] = await Promise.all([
    loadVehicles(),
    new GLTFLoader().loadAsync(localAsset('f2002-rigged.glb')),
    fetch(localAsset('vehicle-rigs.json')).then(response => {
      if (!response.ok) throw new Error('Missing wheel rig');
      return response.json();
    }),
  ]);
  const racer = f2002.scene;
  const bounds = new T.Box3().setFromObject(racer);
  const size = bounds.getSize(new T.Vector3());
  racer.scale.multiplyScalar(5.2 / Math.max(size.x, size.z));
  const scaled = bounds.setFromObject(racer);
  const center = scaled.getCenter(new T.Vector3());
  racer.position.sub(new T.Vector3(center.x, scaled.min.y, center.z));
  const exterior = new T.Group();
  exterior.add(racer);
  return {...fleet, tavaculo: fleet, f2002: {exterior, rig: rigs.f2002}};
};

export function createTurntable() {
  const turntable = new T.Group();
  const deck = new T.MeshStandardMaterial({color: '#555f69', metalness: .48, roughness: .6});
  const trim = new T.MeshStandardMaterial({color: '#bec9d1', metalness: .52, roughness: .32});
  const groove = new T.MeshStandardMaterial({color: '#242c34', metalness: .45, roughness: .64});
  const radius = 3.05;
  const body = new T.Mesh(new T.CylinderGeometry(radius, radius - .07, .16, 96), deck);
  body.position.y = -.08;
  turntable.add(body);

  for (const [width, y, thickness, material] of [
    [radius - .02, -.049, .024, trim],
    [radius - .15, .001, .012, groove],
    [radius - .31, .002, .008, trim],
  ]) {
    const ring = new T.Mesh(new T.TorusGeometry(width, thickness, 8, 96), material);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = y;
    turntable.add(ring);
  }
  // Moving index marks make the rotation of the circular deck visible.
  const inlay = new T.BoxGeometry(.05, .009, .43);
  for (const x of [-.33, -.22, -.11, 0, .11, .22, .33]) {
    const mark = new T.Mesh(inlay, trim);
    mark.position.set(x, .004, 2.52);
    turntable.add(mark);
  }
  const notch = new T.Mesh(new T.BoxGeometry(.42, .009, .09), trim);
  notch.position.set(0, .004, -2.53);
  turntable.add(notch);

  const vehicleMount = new T.Group();
  turntable.add(vehicleMount);
  return {turntable, vehicleMount};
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
  const {turntable, vehicleMount} = createTurntable();
  scene.add(turntable, new T.HemisphereLight('#edf3fa', '#6d747d', 1.4));
  const keyLight = new T.DirectionalLight('#f4f8ff', 2.15);
  keyLight.position.set(-4, 5, 3);
  const fill = new T.DirectionalLight('#d5e5ff', 1.22);
  fill.position.set(5, 3, -2);
  scene.add(keyLight, fill);

  fleet ??= await stockModels();
  scene.environment = fleet.assets.environment;
  scene.environmentIntensity = 1.05;
  let current, model;
  const wheels = new Map();

  function draw() {
    const {clientWidth: width, clientHeight: height} = canvas;
    if (!width || !height || !current) return;
    const {raised} = current;
    camera.aspect = width / height;
    const distance = Math.max(7.4, 8.5 * camera.aspect / 1.55);
    const eye = new T.Vector3(-.76, .43, .65).normalize().multiplyScalar(distance);
    const target = raised ? .53 : .35;
    camera.position.set(eye.x, eye.y + target, eye.z);
    camera.lookAt(0, target, 0);
    const vertical = Math.max(4.15, 6.85 / camera.aspect);
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(vertical / (2 * distance)));
    camera.updateProjectionMatrix();
    canvas.dataset.angle = String(turntable.rotation.y);
    renderFrame(scene, camera, width, height);
  }

  new ResizeObserver(draw).observe(canvas);

  function releaseCar() {
    if (!model) return;
    model.removeFromParent();
    disposeDress(model);
    model = undefined;
  }

  return {
    wheelImages(car, loadout) {
      if (!wheels.has(car)) {
        const {exterior, rig} = fleet[car];
        wheels.set(car, wheelThumbnails({
          items: CATALOG.filter(item => item.category === 'wheels'), rig, environment: scene.environment,
          makeModel: item => dressCar(exterior.clone(true), car, {...loadout, wheels:item.id}, rig),
          disposeModel: disposeDress,
        }));
      }
      return wheels.get(car);
    },
    show(car, loadout, raised) {
      const finish = loadout.paint + '/' + loadout.wheels;
      if (current?.car !== car || current.finish !== finish) {
        releaseCar();
        const {exterior, rig} = fleet[car];
        model = dressCar(exterior.clone(true), car, loadout, rig);
        parkCar(model, fleet.assets.shadow);
        vehicleMount.add(model);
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
