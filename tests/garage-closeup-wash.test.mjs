import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from '../dist/vendor/three.module.js';
import {saveWashedWear} from '../dist/car-service.mjs';
import {createMainGarage} from '../dist/new-garage-main-state.mjs';
import {closeupPose, easeView, measureFocus, safeCameraDistance, shortTurn, showroomYaw} from '../dist/studies/garage-mech/garage-focus.mjs';
import {createWashBrush, exposedWashCells, washRemaining, WASH_FINISH} from '../dist/studies/garage-mech/garage-wash.mjs';
import {fitGarageViewport, garagePixels} from '../dist/studies/garage-mech/garage-viewport.mjs';

const near = (actual, expected, margin=.00001) => assert.ok(Math.abs(actual-expected)<margin, `${actual} != ${expected}`);

test('partial wash reduces only the washed car’s saved dirt and retries without increasing it', () => {
  const damage = {front:.55,rear:.42,left:.71,right:0}, lost = ['mirrorL'];
  let save = {car:'car-b',coins:41,conditions:{'car-a':{wear:.8,damage,lost,due:61},'car-b':{wear:.3}}};
  const before = save, remaining = washRemaining(.8,.40);
  let allow = false, commits = 0;
  const app = createMainGarage({getSave:()=>save,commit:(next,service)=>{
    assert.equal(service,true);
    if (!allow)return false;
    commits++; save=next; return true;
  }});
  assert.deepEqual(app.saveWash('car-a',remaining),{ok:false,reason:'storage'});
  assert.equal(save,before);
  allow=true;
  assert.ok(app.saveWash('car-a',remaining).ok);
  near(save.conditions['car-a'].wear,.48);
  assert.deepEqual(save.conditions['car-a'],{wear:remaining,damage,lost,due:61});
  assert.equal(save.conditions['car-b'],before.conditions['car-b']);
  assert.equal(save.coins,before.coins);
  assert.ok(app.saveWash('car-a',.75).ok);
  assert.equal(commits,1);
  assert.equal(saveWashedWear(save,'unknown',0,()=>{}).reason,'invalid');
  assert.equal(saveWashedWear(save,'car-a',NaN,()=>{}).reason,'invalid');
});

test('the wash finish clears all dirt at 85 percent', () => {
  assert.equal(washRemaining(.82,0),.82);
  assert.ok(washRemaining(.82,WASH_FINISH-.001)>0);
  assert.equal(washRemaining(.82,WASH_FINISH),0);
});

test('wash progress counts exposed cells, does not count beneath the car, and cannot double-count a stroke', () => {
  const occupied = new Uint8Array(27).fill(1);
  const exposed = exposedWashCells([3,3,3],occupied);
  assert.equal(exposed[10],0); // Bottom centre.
  assert.equal(exposed[13],0); // Interior.
  assert.equal(exposed[16],1); // Top centre.
  assert.equal(exposed.reduce((a,b)=>a+b),25);
  const car = new T.Mesh(new T.BoxGeometry(2,1,4),new T.MeshBasicMaterial());
  car.position.y=.5;
  car.updateMatrixWorld(true);
  const brush=createWashBrush();
  brush.fit(car,new T.Box3().setFromObject(car));
  assert.equal(brush.progress,0);
  brush.stamp(new T.Vector3(-1,.6,0));
  const first=brush.progress;
  assert.ok(first>0&&first<.4);
  brush.stamp(new T.Vector3(-1,.6,0));
  assert.equal(brush.progress,first);
  brush.stroke(new T.Vector3(1,.6,-.3),new T.Vector3(1,.6,.6));
  assert.ok(brush.progress>first&&brush.progress<1);
  brush.finish();
  assert.ok(brush.uniforms.washMap.value.image.data.every(value=>value===255));
  brush.dispose(); car.geometry.dispose(); car.material.dispose();
});

test('model measurements drive each closeup and scale with the car', () => {
  const model = new T.Group(), material = new T.MeshBasicMaterial();
  const add=(name,x,y,z,dx,dy,dz)=>{
    const mesh=new T.Mesh(new T.BoxGeometry(dx,dy,dz),material);
    mesh.name=name; mesh.position.set(x,y,z); model.add(mesh); return mesh;
  };
  add('body',0,.64,0,2.02,1,4.3);
  add('fl',1,.35,1.32,.22,.7,.7);
  add('fr',-1,.35,1.32,.22,.7,.7);
  add('Wing_stock',0,1.38,-1.79,1.8,.22,.42);
  const hidden = add('StockWing',0,4,-2,1.9,.2,.3);
  hidden.visible=false;
  material.userData.garageDecals={door:new T.Vector3(0,0,.20),sticker:new T.Vector3(0,0,.50)};
  // The decal anchors belong to the body paint material only.
  for(const mesh of model.children.slice(1))mesh.material=new T.MeshBasicMaterial();
  const m=measureFocus(model,['fl','fr']);
  const poses = Object.fromEntries(['paint','pattern','accent','wheels','tires','brakes','wing','number','sticker','engine','wash']
    .map(group=>[group,closeupPose(m,group,0)]));
  for(const pose of Object.values(poses))assert.ok([...pose.at,pose.pitch,pose.angle,pose.height,pose.width].every(Number.isFinite));
  near(poses.wheels.at.z,1.32);
  near(poses.wheels.at.x,-1.11);
  near(poses.wheels.height,.7*1.51);
  assert.deepEqual(poses.tires,poses.wheels);
  assert.ok(poses.brakes.height<poses.wheels.height);
  assert.ok(poses.wing.pitch>poses.engine.pitch);
  assert.ok(poses.wing.at.z<0&&poses.engine.at.z<0);
  assert.ok(poses.wing.at.y<1.5);
  near(poses.number.at.z,.20);
  near(poses.sticker.at.z,.50);
  near(poses.number.angle,showroomYaw+Math.PI/2);
  assert.ok(poses.paint.width>poses.number.width);
  assert.ok(poses.pattern.pitch>poses.paint.pitch);
  model.scale.multiplyScalar(1.22);
  const grown=closeupPose(measureFocus(model,['fl','fr']),'wheels',0);
  near(grown.height,poses.wheels.height*1.22);
  near(grown.at.z,poses.wheels.at.z*1.22);
});

test('camera rotation uses the nearer direction and eases both ends', () => {
  near(shortTurn(Math.PI-.1,-Math.PI+.1),.2);
  near(shortTurn(-Math.PI+.1,Math.PI-.1),-.2);
  assert.equal(easeView(0),0);
  assert.equal(easeView(.5),.5);
  assert.equal(easeView(1),1);
  assert.ok(easeView(.1)<.1&&easeView(.9)>.9);
  const box=new T.Box3(new T.Vector3(-1,0,-2),new T.Vector3(1,1.5,2));
  const at=new T.Vector3(0,.8,0), direction=new T.Vector3(0,0,1);
  near(safeCameraDistance(box,at,direction,1.5),2.06);
  assert.equal(safeCameraDistance(box,at,direction,2.5),2.5);
});

test('the whole garage projects onto the same points as the smaller vehicle slot', () => {
  for(const area of [
    {width:844,height:390,frameWidth:462,frameHeight:250,x:16,y:68},
    {width:667,height:375,frameWidth:361,frameHeight:240,x:16,y:64},
    {width:390,height:844,frameWidth:366,frameHeight:480,x:12,y:65},
  ]) {
    const camera = new T.PerspectiveCamera(32,area.frameWidth/area.frameHeight,.1,30);
    camera.position.set(-4,3,4);
    camera.lookAt(0,.5,0);
    camera.updateMatrixWorld();
    const points = [new T.Vector3(0,.5,0),new T.Vector3(1,.3,1.7),new T.Vector3(-.8,1.33,-1.5)];
    const local = points.map(point=>point.clone().project(camera));
    fitGarageViewport(camera,area);
    points.forEach((point,i)=>{
      const screen=point.clone().project(camera);
      near((screen.x+1)*area.width/2-area.x,(local[i].x+1)*area.frameWidth/2);
      near((1-screen.y)*area.height/2-area.y,(1-local[i].y)*area.frameHeight/2);
    });
    const small=garagePixels(area,1.5,area.width,area.height);
    assert.ok(small.width<=area.width&&small.height<=area.height,'never larger than the shared drawing buffer');
    for (const ratio of [1,1.25,1.5]) {
      const pixels=garagePixels(area,ratio,Math.floor(area.width*ratio),Math.floor(area.height*ratio));
      assert.ok(Math.abs(pixels.width-area.width*ratio)<3&&Math.abs(pixels.height-area.height*ratio)<3);
    }
  }
});
