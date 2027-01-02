import * as T from '../../vendor/three.module.js';
import {garageRoom} from './garage-mech-stage.mjs?v=songdo-garden-1';
import {garageGlow} from '../../deep-look.mjs?v=deep-color-1';
import {makePartModel} from './part-models.mjs?v=marina-cups-1';

const ANGLE = .68;

export function createPartViewer() {
  const scene = new T.Scene();
  scene.environment = garageRoom();
  scene.environmentIntensity = 1.17;
  const key = new T.DirectionalLight('#fff4e9',1.93);
  key.position.set(-4,5,1);
  const fill = new T.DirectionalLight('#ffffff',.8);
  fill.position.set(5,3,-2);
  scene.add(new T.HemisphereLight('#f4f8ff','#a5afbe',1.18),key,fill);
  const rim = new T.DirectionalLight('#deecff',2.08);
  rim.position.set(4,1,-3);
  scene.add(rim);

  const renderer = new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden','true');
  const camera = new T.OrthographicCamera(-1,1,1,-1,.01,50);
  const mount = new T.Group();
  scene.add(mount);
  let active, frame = 0, observer, cleanup;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const thumbs = new Map();

  function reset() {
    cancelAnimationFrame(frame);
    observer?.disconnect();
    cleanup?.();
    cleanup=observer=undefined;
    canvas.remove();
    if (!active) return;
    mount.remove(active.model.root);
    active.model.dispose();
    active=undefined;
  }

  function draw(model, width, height, angle, large) {
    if (!width || !height) return;
    const scale=large?Math.min(Math.max(1.5,devicePixelRatio),2):1;
    const w=Math.round(width*scale), h=Math.round(height*scale);
    if(canvas.width!==w || canvas.height!==h) renderer.setSize(w,h,false);
    const {root}=model;
    if(!model.bounds) {
      mount.rotation.y=0;
      mount.updateMatrixWorld(true);
      model.bounds=new T.Box3().setFromObject(root);
      root.position.sub(model.bounds.getCenter(new T.Vector3()));
    }
    mount.rotation.y=angle;
    const size=model.bounds.getSize(new T.Vector3());
    const aspect=width/height;
    // Fit both grades of each axle part in the same frame so width and diameter still compare.
    if(model.category==='brakes')size.max(new T.Vector3(1.69,1.44,.47));
    if(model.category==='tires')size.max(new T.Vector3(1.46,1.46,.80));
    const axle=model.category!=='engine';
    const across=axle?Math.hypot(size.x,size.z*.88):Math.hypot(size.x,size.z);
    const raised=axle?.24:.408;
    const tall=size.y*Math.sqrt(1-raised**2)+Math.hypot(size.z,size.x)*raised;
    const half=Math.max(tall*(axle?.445:.429),across/aspect*(axle?.52:.50));
    camera.left=-half*aspect;camera.right=half*aspect;
    camera.top=half;camera.bottom=-half;
    camera.position.set(0,5*raised,5*Math.sqrt(1-raised**2));
    camera.updateProjectionMatrix();
    camera.lookAt(0,0,0);
    renderer.render(scene,camera);
  }

  function snapshot(id,color,width=400,height=280) {
    fill.color.set(garageGlow(color).ring);
    const model={...makePartModel(id,color),category:id.split('-')[0]};
    mount.add(model.root);
    try {
      draw(model,width,height,ANGLE,false);
      return canvas.toDataURL('image/png');
    } finally {
      mount.remove(model.root);
      model.dispose();
    }
  }

  function show(host, id, color, images) {
    reset();
    for(const img of images) {
      const key=img.dataset.partImage+color;
      if(!thumbs.has(key)) thumbs.set(key,snapshot(img.dataset.partImage,color,132,88));
      img.src=thumbs.get(key);
    }
    // A garage can visit any of the nine cars and can preview more than nine paint colours.
    while(thumbs.size>48) thumbs.delete(thumbs.keys().next().value);
    fill.color.set(garageGlow(color).ring);
    const model={...makePartModel(id,color),category:id.split('-')[0]};
    mount.add(model.root);
    host.append(canvas);
    let angle=ANGLE, pointer=null, lastX=0, lastTime;
    const repaint=()=>draw(model,host.clientWidth,host.clientHeight,angle,true);
    const start=event=>{
      if(pointer!==null || event.button!==0) return;
      pointer=event.pointerId;
      lastX=event.clientX;
      host.setPointerCapture(pointer);
    };
    const move=event=>{
      if(event.pointerId!==pointer)return;
      angle+=(event.clientX-lastX)*.017;
      lastX=event.clientX;
      repaint();
    };
    const stop=event=>{if(event.pointerId===pointer)pointer=null;};
    const keyboard=event=>{
      if(!['ArrowLeft','ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      angle+=event.key==='ArrowLeft'?-.24:.24;
      repaint();
    };
    const events={pointerdown:start,pointermove:move,pointerup:stop,pointercancel:stop,lostpointercapture:stop,keydown:keyboard};
    for(const [name,fn] of Object.entries(events)) host.addEventListener(name,fn);
    cleanup=()=>{
      reduced.removeEventListener('change',motionChanged);
      for(const [name,fn] of Object.entries(events)) host.removeEventListener(name,fn);
      if(pointer!==null && host.hasPointerCapture(pointer))host.releasePointerCapture(pointer);
    };
    observer=new ResizeObserver(repaint);
    observer.observe(host);
    active={model};
    function turn(now) {
      if(!host.isConnected)return;
      if(!reduced.matches && pointer===null && !document.hidden && now-(lastTime??0)>=42) {
        angle+=.00029*Math.min(65,now-(lastTime??now));
        lastTime=now;
        repaint();
      }
      frame=requestAnimationFrame(turn);
    }
    function motionChanged(){
      cancelAnimationFrame(frame);
      lastTime=undefined;
      if(!reduced.matches)frame=requestAnimationFrame(turn);
    }
    reduced.addEventListener('change',motionChanged);
    repaint();
    motionChanged();
  }

  return {show, snapshot, clear:reset, dispose(){
    reset();
    thumbs.clear();
    scene.environment.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }};
}
