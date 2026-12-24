import * as T from './vendor/three.module.js';
import {mountMechanicalGarage} from './studies/garage-mech/garage-mech.mjs?v=tournaments-1';
import {createGarageStage} from './studies/garage-mech/garage-mech-stage.mjs?v=tournaments-1';

function stylesheet(path, parent) {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = new URL(path, import.meta.url).href;
  const ready = new Promise((resolve, reject) => {
    link.onload = resolve;
    link.onerror = () => reject(new Error('Missing garage stylesheet: ' + path));
  });
  parent.append(link);
  return ready;
}

function stageBackdrop(canvas) {
  // Sample the garage gradient at this canvas's actual coordinates in the page.
  const image = document.createElement('canvas');
  image.width = image.height = 256;
  const context = image.getContext('2d');
  const texture = new T.CanvasTexture(image);
  texture.colorSpace = T.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = T.LinearFilter;
  let lastGeometry;
  return () => {
    const root = canvas.closest('#garage-study');
    const area = root.getBoundingClientRect(), box = canvas.getBoundingClientRect();
    const geometry = [area.width, area.height, box.width, box.height, box.x-area.x, box.y-area.y, getComputedStyle(root).getPropertyValue('--garage-light')].join('/');
    if (geometry === lastGeometry) return texture;
    lastGeometry = geometry;
    const css = getComputedStyle(root), share = name => parseFloat(css.getPropertyValue('--glow-'+name))/100;
    const x = (area.x-box.x+area.width*share('x'))*image.width/box.width;
    const y = (area.y-box.y+area.height*share('y'))*image.height/box.height;
    context.setTransform(area.width*share('w')*image.width/box.width, 0, 0,
      area.height*share('h')*image.height/box.height, x, y);
    const gradient = context.createRadialGradient(0,0,0,0,0,1);
    for (const [stop, tone] of [[0,'light'],[.38,'mid'],[1,'deep']]) {
      gradient.addColorStop(stop, css.getPropertyValue('--garage-'+tone).trim());
    }
    context.fillStyle = gradient;
    context.fillRect(-3,-3,6,6);
    texture.needsUpdate = true;
    return texture;
  };
}

function sharedStageRenderer(renderer, canvas) {
  const context = canvas.getContext('2d');
  const backdrop = stageBackdrop(canvas);
  const size = new T.Vector2();
  const viewport = new T.Vector4();
  const scissor = new T.Vector4();

  return (scene, camera, width, height) => {
    const ratio = renderer.getPixelRatio();
    const top = renderer.getSize(size).y;
    const w = Math.floor(width * ratio), h = Math.floor(height * ratio);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;

    renderer.getViewport(viewport);
    renderer.getScissor(scissor);
    const scissorTest = renderer.getScissorTest();
    const exposure = renderer.toneMappingExposure;
    try {
      // Draw the garage and its backdrop in a corner of the single opaque drawing buffer.
      renderer.setViewport(0, top - height, width, height);
      renderer.setScissor(0, top - height, width, height);
      renderer.setScissorTest(true);
      scene.background = backdrop();
      renderer.toneMappingExposure = .94;
      renderer.render(scene, camera);
      context.drawImage(renderer.domElement, 0, 0, w, h, 0, 0, w, h);
    } finally {
      renderer.setViewport(viewport);
      renderer.setScissor(scissor);
      renderer.setScissorTest(scissorTest);
      renderer.toneMappingExposure = exposure;
    }
  };
}

export async function installNewGarage({renderer, fleet, state, start, launchCup, cupLabel, progress, onTitle, onDriftGuide, refreshSettings = () => {}}) {
  const host = document.createElement('div');
  host.id = 'new-garage';
  host.hidden = true;
  const shadow = host.attachShadow({mode: 'open'});
  document.body.append(host);

  const settings = document.getElementById('new-garage-settings');
  settings.querySelector('#new-garage-title-back').onclick = () => {
    settings.close();
    onTitle();
  };

  // A tap outside the panel closes it, like the close button.
  settings.addEventListener('click', event => {
    if (event.target === settings) settings.close();
  });

  const root = document.createElement('div');
  root.id = 'garage-study';
  shadow.append(root);
  const ui = mountMechanicalGarage(root, state, {
    assetDirectory: new URL('./studies/garage-mech/assets/', import.meta.url).href,
    start,prepareCar:fleet.prepareCar,
    launchCup, cupLabel, progress, onDriftGuide,
    onSettings: () => {
      refreshSettings();
      settings.showModal();
      settings.querySelector('.set-body').scrollTop = 0;
    },
    loadStage: canvas => createGarageStage(canvas, {fleet, renderFrame: sharedStageRenderer(renderer, canvas)}),
  });
  await Promise.all([
    stylesheet('./new-garage-main.css?v=deep-color-1', document.head),
    stylesheet('./studies/garage-mech/garage-mech.css?v=tournaments-1', shadow),
  ]);

  return {
    open(screen = 'home') {
      host.hidden = false;
      ui.open(screen);
    },
    hide() {
      host.hidden = true;
      ui.suspend();
    },
  };
}
