import * as T from './vendor/three.module.js';
import {mountMechanicalGarage} from './studies/garage-mech/garage-mech.mjs?v=songdo-garden-1';
import {createGarageStage} from './studies/garage-mech/garage-mech-stage.mjs?v=songdo-garden-1';
import {garagePixels} from './studies/garage-mech/garage-viewport.mjs?v=english-1';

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
  // The canvas spans the same area as the garage gradient.
  const image = document.createElement('canvas');
  image.width = image.height = 256;
  const context = image.getContext('2d');
  const texture = new T.CanvasTexture(image);
  texture.colorSpace = T.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = T.LinearFilter;
  let lastGradient;
  return () => {
    const css = getComputedStyle(canvas.parentElement);
    const shares = ['w','h','x','y'].map(name=>parseFloat(css.getPropertyValue('--glow-'+name))/100);
    const tones = ['light','mid','deep'].map(name=>css.getPropertyValue('--garage-'+name).trim());
    const key = [...shares,...tones].join('/');
    if (key === lastGradient) return texture;
    lastGradient = key;
    const [width,height,x,y] = shares;
    context.setTransform(width*image.width,0,0,height*image.height,x*image.width,y*image.height);
    const gradient = context.createRadialGradient(0,0,0,0,0,1);
    [0,.38,1].forEach((stop,i)=>gradient.addColorStop(stop,tones[i]));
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

  const draw = (scene, camera, area) => {
    const ratio = renderer.getPixelRatio();
    renderer.getDrawingBufferSize(size);
    const {width:w,height:h} = garagePixels(area,ratio,size.x,size.y);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;

    renderer.getViewport(viewport);
    renderer.getScissor(scissor);
    const scissorTest = renderer.getScissorTest();
    const exposure = renderer.toneMappingExposure;
    try {
      // Draw the garage and its backdrop in a corner of the single opaque drawing buffer.
      const top = (size.y - h) / ratio;
      renderer.setViewport(0,top,w/ratio,h/ratio);
      renderer.setScissor(0,top,w/ratio,h/ratio);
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
  draw.compile = (object, scene, camera) => renderer.compileAsync(object, camera, scene);
  return draw;
}

export async function installNewGarage({renderer, fleet, state, start, quickRace, straightRace, launchCup, replayCup, cupLabel, progress, onTitle, onDriftGuide, refreshSettings = () => {}}) {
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
    start,quickRace,straightRace,prepareCar:fleet.prepareCar,
    launchCup, replayCup, cupLabel, progress, onDriftGuide,
    onSettings: () => {
      refreshSettings();
      settings.showModal();
      settings.querySelector('.set-body').scrollTop = 0;
    },
    loadStage: (canvas, frame) => createGarageStage(canvas, {frame, fleet, renderFrame: sharedStageRenderer(renderer, canvas)}),
  });
  await Promise.all([
    stylesheet('./new-garage-main.css?v=deep-color-1', document.head),
    stylesheet('./studies/garage-mech/garage-mech.css?v=songdo-garden-1', shadow),
    stylesheet('./studies/garage-mech/world-lobby.css?v=songdo-garden-1', shadow),
    stylesheet('./studies/garage-mech/garage-type.css?v=songdo-garden-1', shadow),
  ]);

  return {
    open(screen = 'home', notice = '', cupStyle) {
      host.hidden = false;
      ui.open(screen, notice, undefined, cupStyle);
    },
    hide() {
      host.hidden = true;
      ui.suspend();
    },
  };
}
