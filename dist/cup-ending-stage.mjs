import * as T from './vendor/three.module.js';
import {carSize} from './race-coupes/catalog.mjs?v=songdo-garden-1';
import {disposeDress} from './garage-visual.mjs?v=cleanup-six-1';
import {parkCar} from './studies/coastal-motion/car-contact.mjs?v=english-1';
import {createTurntable, floorMirror, garageRoom} from './studies/garage-mech/garage-mech-stage.mjs?v=songdo-garden-1';
import {showroomYaw} from './studies/garage-mech/garage-focus.mjs?v=marina-cups-1';
import {ENDING_DURATION} from './cup-ending-rules.mjs?v=songdo-garden-1';

const fade = T.MathUtils.smoothstep;
const rad = T.MathUtils.degToRad;
const metals = {
  rookie: ['#d28e58', .94, 0], club: ['#9cc4d8', 1.05, 0],
  'grand-prix': ['#f0c460', 1, 0], master: ['#ffcd61', 1.02, .07],
  hatch: ['#9bc68e', 1.1, -.04], gt: ['#cd8e8b', .91, .03], hyper: ['#b8a3eb', .94, .06],
};

function makeCup(id, featured) {
  // The garage trophy pictogram in profile: a bowl, two handles, a stem and a foot.
  const drift=id.startsWith('drift-');
  const [tone, width, rise] = metals[id.replace(/^drift-/,'')];
  const color=drift?'#ffc96a':tone;
  const group = new T.Group();
  const gold = new T.MeshStandardMaterial({
    color, roughness: .25, metalness: .58, emissive: color, emissiveIntensity: featured ? .16 : .06,
  });
  const base = new T.MeshStandardMaterial({color: '#221d26', roughness: .36, metalness: .25});
  const metal = points => new T.Mesh(new T.LatheGeometry(points.map(point => new T.Vector2(...point)), featured ? 48 : 24), gold);
  group.add(metal([
    [0,.07],[.24,.07],[.24,.11],[.18,.14],[.09,.19],[.055,.23],[.057,.4],
    [.095,.44],[.15,.48],[.23*width,.56],[.29*width,.68+rise],
    [.31*width,.79+rise],[.30*width,.81+rise],[.27*width,.81+rise],
    [.25*width,.70+rise],[.19,.60],[.12,.53],[.04,.49],[0,.49],
  ]));
  if(drift){
    group.children[0].material=new T.MeshStandardMaterial({color:'#20202c',roughness:.22,metalness:.7});
    for(const [radius,y] of [[.24,.1],[.06,.34],[.299*width,.81+rise]]){
      const band=new T.Mesh(new T.TorusGeometry(radius,.014,6,36),gold);
      band.rotation.x=Math.PI/2;band.position.y=y;group.add(band);
    }
  }
  for (const sign of [-1,1]) {
    const curve = new T.CubicBezierCurve3(
      new T.Vector3(sign*.28*width,.73+rise,0), new T.Vector3(sign*.62,.83+rise,0),
      new T.Vector3(sign*.47,.44,0), new T.Vector3(sign*.16,.51,0),
    );
    group.add(new T.Mesh(new T.TubeGeometry(curve, featured ? 20 : 13, featured ? .026 : .022, 6), gold));
  }
  const foot = new T.Mesh(new T.CylinderGeometry(.256,.29,.081,8,1), base);
  foot.position.y = .041;
  group.add(foot);
  return group;
}

function paintBeam(ctx, w, h, top, foot, spread, strength, color) {
  const glow = ctx.createLinearGradient(0,0,0,h);
  glow.addColorStop(0,`rgba(${color},${strength*.85})`);
  glow.addColorStop(.30,`rgba(${color},${strength*.48})`);
  glow.addColorStop(.78,`rgba(${color},0)`);
  ctx.fillStyle = glow;
  for (const edge of [1,.70]) {
    ctx.beginPath();
    ctx.moveTo(w*(top-.012*edge),0);
    ctx.lineTo(w*(top+.012*edge),0);
    ctx.lineTo(w*(foot+spread*edge),h*.78);
    ctx.lineTo(w*(foot-spread*edge),h*.78);
    ctx.fill();
  }
}

function paintBackdrop(ctx, w, h, portrait, lights, finale) {
  // A low sunset at the end of the track, the same warm edge as the garage's floor ring.
  const [first,second,last] = lights;
  const light = .34*first + .43*second + .23*last;
  const x = w*.51, y = h*(portrait ? .52 : .63);
  ctx.fillStyle = '#0a0a11';
  ctx.fillRect(0,0,w,h);
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(w*.63,h*(portrait ? .47 : .59));
  const glow = ctx.createRadialGradient(0,0,0,0,0,1);
  glow.addColorStop(0, `rgba(153,67,41,${.18 + .63*light})`);
  glow.addColorStop(.37, `rgba(105,46,56,${.10 + .40*light})`);
  glow.addColorStop(.76, 'rgba(43,28,49,.24)');
  glow.addColorStop(1, 'rgba(29,22,42,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-2,-2,4,4);
  ctx.restore();

  const ground = ctx.createLinearGradient(0,y,0,h);
  ground.addColorStop(0,'rgba(16,14,21,.15)');
  ground.addColorStop(.55,'rgba(12,12,19,.72)');
  ground.addColorStop(1,'#0a0a11');
  ctx.fillStyle = ground;
  ctx.fillRect(0,y,w,h-y);
  ctx.fillStyle = `rgba(255,142,77,${.07 + .34*light})`;
  const edge = ctx.createLinearGradient(0,0,w,0);
  edge.addColorStop(0,'transparent');
  edge.addColorStop(.38,ctx.fillStyle);
  edge.addColorStop(1,'transparent');
  ctx.fillStyle = edge;
  ctx.fillRect(0,y,w,Math.max(1,h*.002));
  const beamWidth = portrait ? 1.40 : 1;
  paintBeam(ctx,w,h,portrait ? .15 : .25,.46,.21*beamWidth,first*.29,'247,166,105');
  paintBeam(ctx,w,h,portrait ? .79 : .80,.73,.15*beamWidth,second*.31,'255,191,104');
  paintBeam(ctx,w,h,.54,.46,.12*beamWidth,last*(finale ? .27 : .16),'166,179,228');
}

const colors = ['#ffce6b','#f28a62','#f7e4b5','#93bad6','#e592a2','#cba2de'];
const scatter = (index,step) => ((index+1)*step%101)/101;
const confetti = colors.map((color,group)=>({
  color,
  pieces:Array.from({length:12},(_,index)=>{
    const key = index*colors.length+group;
    return {x:scatter(key,43),y:scatter(key,67),angle:scatter(key,91)*Math.PI*2,
      delay:scatter(key,23)*.21,drift:(scatter(key,61)-.5)*.14,scale:.68+scatter(key,17)*.35,
      keep:index===1||index===6};
  }),
}));
function addConfetti(ctx,w,h,elapsed,portrait) {
  const progress = (elapsed-2340)/2500;
  if (progress<=0) return;
  const unit = Math.min(w,h);
  ctx.globalAlpha = .87;
  for (const {color,pieces} of confetti) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const piece of pieces) {
      const fall = (progress-piece.delay)/.79;
      if (fall<0 || (fall>=1&&!piece.keep)) continue;
      const p = Math.min(1,fall);
      const floor = h*((portrait ? .84 : .89)+.07*piece.y);
      const x = w*(.055+.89*piece.x+piece.drift*p) + unit*.020*Math.sin(piece.angle+8*p)*(1-p);
      const y = T.MathUtils.lerp(-h*(.05+.40*piece.y),floor,p);
      const a = piece.angle+5*p;
      const dx = Math.cos(a)*unit*.008*piece.scale, dy = Math.sin(a)*unit*.008*piece.scale;
      const side = p===1 ? 1 : Math.sin(9*p+piece.angle)*unit*.013*piece.scale;
      const sx = p===1 ? unit*.010 : -side*Math.sin(a), sy = p===1 ? side : side*Math.cos(a);
      const rise = p===1 ? dy*.16 : dy;
      ctx.moveTo(x-dx-sx,y-rise-sy);
      ctx.lineTo(x+dx-sx,y+rise-sy);
      ctx.lineTo(x+dx+sx,y+rise+sy);
      ctx.lineTo(x-dx+sx,y-rise+sy);
      ctx.closePath();
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function trophyPlinth(material, radius, depth) {
  const foot = new T.Mesh(new T.CylinderGeometry(radius*.96,radius,depth,32),material);
  foot.position.y = -depth/2;
  return foot;
}

function rearStep(material) {
  const shape = new T.Shape(), start = rad(20), end = rad(160);
  shape.absarc(0,0,3.53,start,end,false);
  shape.absarc(0,0,2.68,end,start,true);
  shape.closePath();
  const step = new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.11,bevelEnabled:false,curveSegments:24}),material);
  const trim = new T.Mesh(new T.RingGeometry(3.515,3.53,48,1,start,end-start),
    new T.MeshBasicMaterial({color:'#78503c',toneMapped:false}));
  trim.position.z = .112;
  step.add(trim);
  step.rotation.x = -Math.PI/2;
  return step;
}

export function createEndingStage(canvas, {renderer, model, rigAssets, car, cups, finale}) {
  const ctx = canvas.getContext('2d');
  if (!ctx || renderer.getContext().isContextLost()) throw Error('Ending frame unavailable');
  const host = canvas.parentElement, world = renderer.domElement;
  const worldParent = world.parentNode, worldNext = world.nextSibling;
  const worldLabel = world.getAttribute('aria-hidden');
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1,1,1,-1,.1,40);
  const {turntable, vehicleMount, ring} = createTurntable();
  const environment = garageRoom();
  scene.environment = environment;
  // The camera stands elsewhere than in the garage. The soft wall stays across from the child here too.
  scene.environmentRotation.y = -showroomYaw;
  const backdrop = document.createElement('canvas');
  backdrop.width = 256;
  backdrop.height = 192;
  const backdropContext = backdrop.getContext('2d');
  const background = new T.CanvasTexture(backdrop);
  background.colorSpace = T.SRGBColorSpace;
  scene.background = background;
  scene.backgroundIntensity = 1;
  parkCar(model,rigAssets.shadow,carSize(car));
  const mirror = floorMirror(model);
  vehicleMount.add(model,mirror);
  turntable.position.y = .01;
  ring.material.color.set('#ff7d38');
  ring.material.toneMapped = false;
  const rim = new T.Mesh(new T.CylinderGeometry(2.83,2.87,.105,96),
    new T.MeshStandardMaterial({color:'#26222a', roughness:.37, metalness:.4}));
  rim.position.y = -.069;
  turntable.add(rim);

  const sky = new T.HemisphereLight('#e2eafe','#64453d',.4);
  const key = new T.DirectionalLight('#fff7ec');
  const edge = new T.DirectionalLight('#ffb082');
  const fill = new T.DirectionalLight('#ccdfff');
  key.position.set(-3,6,5);
  edge.position.set(2,3,-5);
  fill.position.set(5,2,3);
  const stone = new T.MeshStandardMaterial({color:'#15111f', roughness:.8, metalness:.1});
  const trophies = cups.map(({id},index) => {
    const featured = index===0;
    const group = new T.Group();
    group.add(makeCup(id,featured),trophyPlinth(stone,featured ? .68 : .29,featured ? .18 : .12));
    return group;
  });
  const [featured,...earlier] = trophies;
  const deck = rearStep(stone);
  deck.visible = earlier.length>0;
  scene.add(turntable,deck,...trophies,sky,key,edge,fill);
  const size = new T.Vector2(), viewport = new T.Vector4(), scissor = new T.Vector4();
  const screenSize = new T.Vector2();
  const fullRatio = renderer.getPixelRatio();
  let motionRatio = Math.min(fullRatio,1);
  const screenOrientation = matchMedia('(orientation: portrait)');
  const rearAngles = [-65,-21,-1,18,33,46];
  let previousDraw = '';
  let lastAspect, lastOrientation;
  // Use the already active WebGL canvas as a layer. Copy its pixels only for the JPEG.
  world.setAttribute('aria-hidden','true');
  host.insertBefore(world,canvas);

  function layout(aspect,portrait) {
    if (lastAspect===aspect && lastOrientation===portrait) return;
    lastAspect = aspect;
    lastOrientation = portrait;
    const horizontal = portrait ? Math.max(5.25,7.0*aspect) : Math.max(7.65,2.82*aspect);
    const vertical = horizontal/aspect;
    camera.left = -horizontal/2;
    camera.right = horizontal/2;
    camera.top = vertical/2;
    camera.bottom = -vertical/2;
    const aim = portrait ? .72 : .59;
    camera.position.set(0,aim+(portrait ? 6.5 : 3.65),11);
    camera.lookAt(0,aim,0);
    camera.updateProjectionMatrix();
    turntable.position.x = portrait ? 0 : -.31;
    turntable.position.z = portrait ? -.34 : .18;
    featured.position.set(portrait ? .74 : 2.57,.205,portrait ? 4.75 : 1.48);
    featured.scale.setScalar(portrait ? 1.43 : 1.45);
    const radius = portrait ? 2.28 : 3.16;
    const centerX = portrait ? -.08 : -.31, centerZ = portrait ? -1.61 : -.59;
    const stepY = portrait ? .15 : .038;
    deck.position.set(centerX,stepY,centerZ);
    deck.scale.set(radius/3.16,radius/3.16,1);
    earlier.forEach((trophy,index) => {
      // The left gap in landscape gives the rear wing its own silhouette.
      const a = earlier.length>6 ? rad(-73+index*146/(earlier.length-1)) : rad(!portrait && earlier.length>=5 ? rearAngles[index] : (index-(earlier.length-1)/2)*21);
      trophy.scale.setScalar(earlier.length>6 ? .36 : portrait ? .65 : .57);
      trophy.position.set(centerX+Math.sin(a)*radius,stepY+.189,centerZ-Math.cos(a)*radius);
    });
  }

  function renderTo(target,elapsed,w,h) {
    if (renderer.getContext().isContextLost()) throw Error('Ending context lost');
    const live = target===canvas;
    const context = live ? ctx : target.getContext('2d');
    if (target.width!==w || target.height!==h) {
      target.width = w;
      target.height = h;
    }
    const portrait = screenOrientation.matches;
    layout(w/h,portrait);
    mirror.visible = elapsed>=ENDING_DURATION;
    const first = fade(elapsed,310,1500), second = fade(elapsed,1470,2630);
    const last = fade(elapsed,2670,3930), extra = finale ? fade(elapsed,3900,4400) : 0;
    key.intensity = .13 + 1.87*first;
    edge.intensity = .12 + 1.7*second + .5*extra;
    fill.intensity = .06 + .54*last + .35*extra;
    scene.environmentIntensity = .12 + .88*first;
    sky.intensity = .24 + .30*last;
    ring.material.opacity = .18 + first*.82;
    turntable.rotation.y = rad(43 + 18*fade(elapsed,1450,6100));
    // The background texture uploads only when one of the three fades crosses a visible step.
    const lights = [first,second,last].map(value=>Math.round(value*18)/18);
    const theme = portrait+':'+lights.join('/');
    if (theme !== previousDraw) {
      paintBackdrop(backdropContext,backdrop.width,backdrop.height,portrait,lights,finale);
      background.needsUpdate = true;
      previousDraw = theme;
    }
    renderer.getViewport(viewport);
    renderer.getScissor(scissor);
    const scissorTest = renderer.getScissorTest();
    const exposure = renderer.toneMappingExposure;
    const bufferRatio = renderer.getPixelRatio();
    renderer.getDrawingBufferSize(size);
    const top = (size.y-h)/bufferRatio;
    try {
      renderer.setViewport(0,top,w/bufferRatio,h/bufferRatio);
      renderer.setScissor(0,top,w/bufferRatio,h/bufferRatio);
      renderer.setScissorTest(true);
      renderer.toneMappingExposure = .97;
      renderer.render(scene,camera);
      if (!live) context.drawImage(world,0,0,w,h,0,0,w,h);
    } finally {
      renderer.setViewport(viewport);
      renderer.setScissor(scissor);
      renderer.setScissorTest(scissorTest);
      renderer.toneMappingExposure = exposure;
    }
    if (live) {
      context.clearRect(0,0,w,h);
      host.dataset.sceneReady = '';
    }
    addConfetti(context,w,h,elapsed,portrait);
    const stageEdge = context.createLinearGradient(0,h*.90,0,h);
    stageEdge.addColorStop(0,'rgba(10,10,17,0)');
    stageEdge.addColorStop(1,'#0a0a11');
    context.fillStyle = stageEdge;
    context.fillRect(0,h*.90,w,h*.10);
  }

  function draw(elapsed,frameGap=0) {
    const {clientWidth,clientHeight} = canvas;
    if (!clientWidth || !clientHeight) throw Error('Ending frame is hidden');
    // A slow renderer trades transient resolution for motion. The final still
    // restores the full game resolution, and the JPEG has its own render size.
    if (frameGap>50) motionRatio = Math.max(Math.min(fullRatio,.60),motionRatio*.78);
    const wantedRatio = elapsed>=ENDING_DURATION ? fullRatio : motionRatio;
    if (renderer.getPixelRatio()!==wantedRatio) {
      renderer.getSize(screenSize);
      renderer.setDrawingBufferSize(screenSize.x,screenSize.y,wantedRatio);
    }
    renderer.getDrawingBufferSize(size);
    const ratio = Math.min(renderer.getPixelRatio(),size.x/clientWidth,size.y/clientHeight);
    renderTo(canvas,elapsed,Math.floor(clientWidth*ratio),Math.floor(clientHeight*ratio));
  }

  function photo() {
    const {clientWidth,clientHeight} = canvas;
    const scale = 1728/Math.max(clientWidth,clientHeight);
    const w = Math.round(clientWidth*scale), h = Math.round(clientHeight*scale);
    const picture = document.createElement('canvas');
    const original = renderer.getSize(new T.Vector2());
    const ratio = renderer.getPixelRatio();
    const oldViewport = renderer.getViewport(new T.Vector4());
    const oldScissor = renderer.getScissor(new T.Vector4());
    try {
      renderer.setDrawingBufferSize(w,h,1);
      renderTo(picture,ENDING_DURATION,w,h);
      return picture;
    } finally {
      renderer.setDrawingBufferSize(original.x,original.y,ratio);
      renderer.setViewport(oldViewport);
      renderer.setScissor(oldScissor);
      draw(ENDING_DURATION);
    }
  }

  return {
    draw,photo,
    final() { draw(ENDING_DURATION); },
    dispose() {
      delete host.dataset.sceneReady;
      worldParent.insertBefore(world,worldNext);
      if (worldLabel===null) world.removeAttribute('aria-hidden');
      else world.setAttribute('aria-hidden',worldLabel);
      if (renderer.getPixelRatio()!==fullRatio) {
        renderer.getSize(screenSize);
        renderer.setDrawingBufferSize(screenSize.x,screenSize.y,fullRatio);
      }
      model.removeFromParent();
      // The mirror shares the fleet's meshes and materials. The fleet owns their lifetime.
      vehicleMount.clear();
      model.dispatchEvent({type:'release'});
      disposeDress(model);
      const geometry = new Set(), materials = new Set();
      scene.traverse(node => {
        if (node.geometry) geometry.add(node.geometry);
        if (node.material) materials.add(node.material);
      });
      geometry.forEach(asset=>asset.dispose());
      materials.forEach(asset=>asset.dispose());
      environment.dispose();
      background.dispose();
    },
  };
}
