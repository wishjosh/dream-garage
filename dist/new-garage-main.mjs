import * as T from './vendor/three.module.js';
import {mountMechanicalGarage} from './studies/garage-mech/garage-mech.mjs?v=new-garage-main-1';
import {createGarageStage} from './studies/garage-mech/garage-mech-stage.mjs?v=new-garage-main-1';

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

function sharedStageRenderer(renderer, canvas) {
  const context = canvas.getContext('2d');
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
    const alpha = renderer.getClearAlpha(), exposure = renderer.toneMappingExposure;
    try {
      // Use the top-left of the existing drawing buffer, then copy just that part.
      renderer.setViewport(0, top - height, width, height);
      renderer.setScissor(0, top - height, width, height);
      renderer.setScissorTest(true);
      renderer.setClearAlpha(0);
      renderer.toneMappingExposure = .94;
      renderer.render(scene, camera);
      context.clearRect(0, 0, w, h);
      context.drawImage(renderer.domElement, 0, 0, w, h, 0, 0, w, h);
    } finally {
      renderer.setViewport(viewport);
      renderer.setScissor(scissor);
      renderer.setScissorTest(scissorTest);
      renderer.setClearAlpha(alpha);
      renderer.toneMappingExposure = exposure;
    }
  };
}

export async function installNewGarage({renderer, fleet, state, start, onTitle}) {
  const host = document.createElement('div');
  host.id = 'new-garage';
  host.hidden = true;
  const shadow = host.attachShadow({mode: 'open'});
  document.body.append(host);

  const settings = document.createElement('dialog');
  settings.id = 'new-garage-settings';
  settings.setAttribute('aria-labelledby', 'new-garage-settings-title');
  settings.innerHTML = `<h2 id="new-garage-settings-title">주행 설정·기록</h2>
    <div class="new-garage-settings-actions">
      <button type="button" id="new-garage-title-back">시작 화면</button>
      <form method="dialog"><button class="primary" autofocus>닫기</button></form>
    </div>`;
  const options = document.querySelector('.garage-settings');
  options.open = true;
  options.querySelector('summary').hidden = true;
  settings.insertBefore(options, settings.lastElementChild);
  settings.querySelector('#new-garage-title-back').onclick = () => {
    settings.close();
    onTitle();
  };
  document.body.append(settings);

  const root = document.createElement('div');
  root.id = 'garage-study';
  shadow.append(root);
  const ui = mountMechanicalGarage(root, state, {
    assetDirectory: new URL('./studies/garage-mech/assets/', import.meta.url).href,
    start,
    onSettings: () => {
      settings.showModal();
      settings.scrollTop = 0;
    },
    loadStage: canvas => createGarageStage(canvas, {fleet, renderFrame: sharedStageRenderer(renderer, canvas)}),
  });
  await Promise.all([
    stylesheet('./new-garage-main.css?v=new-garage-main-1', document.head),
    stylesheet('./studies/garage-mech/garage-mech.css?v=new-garage-main-1', shadow),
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
