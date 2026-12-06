import * as T from '../../vendor/three.module.js';
import {GLTFLoader} from '../../vendor/GLTFLoader.js';
import {loadVehicles, dressCar, disposeDress} from '../../main-vehicles.mjs';
import {LIFT_HEIGHT} from '../../tuning-room.mjs';
import {parkCar} from '../coastal-motion/pit.mjs';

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

function makeLift() {
  const lift = new T.Group();
  const metal = new T.MeshStandardMaterial({color: '#483c34', roughness: .63, metalness: .3});
  const oxide = new T.MeshStandardMaterial({color: '#a74828', roughness: .58, metalness: .24});
  const yellow = new T.MeshStandardMaterial({color: '#e7ad56', roughness: .76});
  const box = (material, w, h, d, x, y, z) => {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    lift.add(mesh);
    return mesh;
  };
  for (const x of [-.91, .91]) {
    box(metal, 1.04, .17, 5.7, x, LIFT_HEIGHT - .085, 0);
    box(oxide, .96, .22, 4.3, x, .13, 0);
    for (const z of [-2.7, 2.7]) box(yellow, 1.04, .028, .18, x, LIFT_HEIGHT + .001, z);
  }
  for (const z of [-2.31, 2.31]) {
    box(oxide, 3.35, .17, .24, 0, LIFT_HEIGHT - .16, z);
    for (let x = -1.5; x <= 1.5; x += .24) {
      box(yellow, .1, .12, .015, x, LIFT_HEIGHT - .15, z + Math.sign(z) * .126).rotation.z = -.4;
    }
  }
  return lift;
}

export async function createGarageStage(canvas) {
  const renderer = new T.WebGLRenderer({canvas, alpha: true, antialias: true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .94;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(38, 1, .1, 30);
  const lift = makeLift();
  scene.add(lift, new T.HemisphereLight('#ffedda', '#767675', 1.25));
  const door = new T.DirectionalLight('#ffdbb4', 2.15);
  door.position.set(-4, 5, 3);
  const fill = new T.DirectionalLight('#d5e5ff', 1.22);
  fill.position.set(5, 3, -2);
  scene.add(door, fill);

  const fleet = await stockModels();
  scene.environment = fleet.assets.environment;
  scene.environmentIntensity = 1.05;
  let current, model, angle = 0;

  function draw() {
    const {clientWidth: width, clientHeight: height} = canvas;
    if (!width || !height || !current) return;
    const {raised} = current;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const distance = Math.max(7.4, 8.5 * camera.aspect / 1.55);
    const eye = new T.Vector3(-.76, raised ? .34 : .31, .65).normalize().multiplyScalar(distance);
    const target = raised ? .94 : .88;
    camera.position.set(eye.x, eye.y + target, eye.z);
    camera.lookAt(0, target, 0);
    const span = current.car === 'f2002' ? 6.1 : raised ? 5.95 : 5.55;
    const vertical = Math.max(2.9, span / camera.aspect);
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(vertical / (2 * distance)));
    const framing = raised ? -.015 : camera.aspect > 1.8 ? .035 : -.09;
    camera.setViewOffset(width, height, 0, height * framing, width, height);
    renderer.render(scene, camera);
  }

  new ResizeObserver(draw).observe(canvas);

  return {
    show(car, loadout, raised) {
      const finish = loadout.paint + '/' + loadout.wheels;
      if (current?.car !== car || current.finish !== finish) {
        if (model) {
          model.removeFromParent();
          disposeDress(model);
        }
        const {exterior, rig} = fleet[car];
        model = dressCar(exterior.clone(true), car, loadout, rig);
        parkCar(model, fleet.assets.shadow);
        scene.add(model);
      }
      if (current?.car !== car || current.raised !== raised) angle = 0;
      model.rotation.y = angle;
      model.position.y = raised ? LIFT_HEIGHT : 0;
      lift.visible = raised;
      current = {car, finish, raised};
      canvas.dataset.angle = String(angle);
      draw();
    },
    rotate(delta) {
      if (!model) return;
      angle += delta;
      model.rotation.y = angle;
      canvas.dataset.angle = String(angle);
      draw();
    },
  };
}
