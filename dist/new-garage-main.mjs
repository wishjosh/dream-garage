import * as T from './vendor/three.module.js';
import {mountMechanicalGarage} from './studies/garage-mech/garage-mech.mjs?v=master-cup-1';
import {createGarageStage} from './studies/garage-mech/garage-mech-stage.mjs?v=master-cup-1';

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

function stageBackdrop() {
  // Match the stage's CSS gradient in normalized coordinates, independent of aspect ratio.
  const image = document.createElement('canvas');
  image.width = image.height = 256;
  const context = image.getContext('2d');
  const centerY = .58;
  const radius = Math.SQRT2;
  context.setTransform(image.width * .5 * radius, 0, 0, image.height * centerY * radius,
    image.width / 2, image.height * centerY);
  const gradient = context.createRadialGradient(0, 0, 0, 0, 0, 1);
  gradient.addColorStop(0, '#414a53');
  gradient.addColorStop(.74, '#20272e');
  gradient.addColorStop(1, '#1a2026');
  context.fillStyle = gradient;
  context.fillRect(-1, -1, 2, 2);
  const texture = new T.CanvasTexture(image);
  texture.colorSpace = T.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = T.LinearFilter;
  return texture;
}

function sharedStageRenderer(renderer, canvas) {
  const context = canvas.getContext('2d');
  const backdrop = stageBackdrop();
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
      scene.background = backdrop;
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

export async function installNewGarage({renderer, fleet, state, start, launchCup, onTitle}) {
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

  const root = document.createElement('div');
  root.id = 'garage-study';
  shadow.append(root);
  const ui = mountMechanicalGarage(root, state, {
    assetDirectory: new URL('./studies/garage-mech/assets/', import.meta.url).href,
    start,
    launchCup,
    onSettings: () => {
      settings.showModal();
      settings.scrollTop = 0;
    },
    loadStage: canvas => createGarageStage(canvas, {fleet, renderFrame: sharedStageRenderer(renderer, canvas)}),
  });
  await Promise.all([
    stylesheet('./new-garage-main.css?v=new-garage-default-2', document.head),
    stylesheet('./studies/garage-mech/garage-mech.css?v=master-level-1', shadow),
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
