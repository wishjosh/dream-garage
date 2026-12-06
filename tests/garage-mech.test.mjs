import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {CARS, itemById, tuning} from '../dist/garage-core.mjs';
import {createGarageStudy, STUDY_KEY} from '../dist/studies/garage-mech/garage-mech-state.mjs';
import {nextGoal, vehiclePicker, workOrder} from '../dist/studies/garage-mech/garage-mech.mjs';
import {createTurntable} from '../dist/studies/garage-mech/garage-mech-stage.mjs';

function storageProbe() {
  const calls = [];
  let value;
  return {
    calls,
    getItem(key) {
      calls.push(['get', key]);
      return value;
    },
    setItem(key, next) {
      calls.push(['set', key]);
      value = next;
    },
  };
}

test('mechanical garage study uses only its isolated session key', async () => {
  const storage = storageProbe();
  const app = createGarageStudy(storage);
  assert.equal(app.state.save.coins, 500);
  app.selectCar('f2002');
  app.buy('paint-mint');
  app.equip('paint-mint');
  app.applySetup('marina', 'pro');
  assert.equal(createGarageStudy(storage).state.save.car, 'f2002');
  app.reset();
  assert.equal(createGarageStudy(storage).state.save.coins, 500);
  assert.deepEqual(new Set(storage.calls.map(([, key]) => key)), new Set([STUDY_KEY]));

  const sources = await Promise.all(['index.html', 'garage-mech.mjs', 'garage-mech-state.mjs', 'garage-mech-stage.mjs']
    .map(file => readFile(new URL('../dist/studies/garage-mech/' + file, import.meta.url), 'utf8')));
  assert.match(sources[1], /window\.sessionStorage/);
  for (const source of sources) assert.doesNotMatch(source, /localStorage|hojin-city-gp|save-transfer|['"]\.\.\/\.\.\/game\.mjs/);
});

test('buying a catalog item charges it once and keeps the previously equipped item', () => {
  const storage = storageProbe();
  const app = createGarageStudy(storage);
  const id = 'paint-mint';
  assert.deepEqual(app.equip(id), {ok: false, reason: 'unowned'});
  assert.equal(app.buy(id).ok, true);
  assert.equal(app.state.save.coins, 500 - itemById(id).price);
  assert.equal(app.state.save.garage.tavaculo.paint, 'paint-stock');
  assert.equal(app.buy(id).ok, false);
  assert.equal(app.equip(id).ok, true);
  const persisted = createGarageStudy(storage).state.save;
  assert.equal(persisted.garage.tavaculo.paint, id);
  assert.equal(persisted.garage.f2002.paint, 'paint-stock');
  assert.equal(persisted.coins, 350);
});

test('funds failure preserves state and reports the shortage with all race prizes', () => {
  const app = createGarageStudy();
  const before = app.state;
  assert.deepEqual(app.buy('engine-sprint'), {ok: false, reason: 'funds', missing: 150});
  assert.equal(app.state, before);
  const sheet = workOrder(app.state.save, itemById('engine-sprint'));
  assert.match(sheet, /150 C 부족/);
  for (const prize of ['1,000', '650', '400', '150']) assert.match(sheet, new RegExp('<b>' + prize + ' C</b>'));
  assert.match(sheet, /data-action="buy" disabled>잔액 부족 · 구매 불가/);
  assert.match(sheet, /data-action="equip" disabled>장착 · 구매 후/);
});

test('the work order shows separately when an engine is owned and fitted', () => {
  const app = createGarageStudy();
  app.setReviewBalance(1200);
  const item = itemById('engine-sprint');
  assert.match(workOrder(app.state.save, item), /data-action="buy">구매 · 650 C/);
  assert.equal(app.buy(item.id).ok, true);
  assert.match(workOrder(app.state.save, item), /data-action="equip">장착</);
  assert.equal(tuning(app.state.save, 'tavaculo').force, 1);
  assert.equal(app.equip(item.id).ok, true);
  assert.match(workOrder(app.state.save, item), /data-action="equip" disabled>✓ 장착 중/);
  assert.equal(tuning(app.state.save, 'tavaculo').force, item.force);
});

test('the next-goal dial shows the remaining price, availability and goal completion', () => {
  const app = createGarageStudy();
  const markup = nextGoal(app.state.save);
  assert.match(markup, /스프린트 엔진/);
  assert.match(markup, />150 C<\/span> 더 필요/);
  assert.doesNotMatch(markup, /보유 상금|500 C/);
  app.setReviewBalance(1200);
  assert.match(nextGoal(app.state.save), /스프린트 엔진[\s\S]*구매 가능/);
  app.buy('engine-sprint');
  assert.match(nextGoal(app.state.save), /GT 엔진[\s\S]*550 C/);
  app.setReviewBalance(1200);
  app.buy('engine-gt');
  assert.match(nextGoal(app.state.save), /엔진 목표 달성/);
});

test('the turntable carries the vehicle and deck in the same local coordinates', () => {
  const {turntable, vehicleMount} = createTurntable();
  const deck = turntable.children.find(child => child.geometry?.type === 'CylinderGeometry');
  assert.ok(deck);
  assert.equal(vehicleMount.parent, turntable);
  turntable.rotation.y = Math.PI / 3;
  turntable.position.y = .3;
  turntable.updateMatrixWorld();
  const forward = (object, x) => object.matrixWorld.elements.slice(x, x + 3);
  assert.deepEqual(forward(vehicleMount, 8), forward(deck, 8));
  assert.equal(vehicleMount.matrixWorld.elements[13], .3);
  assert.equal(deck.matrixWorld.elements[13], .3 - .08);
});

test('the study stage uses a gradient and has no workshop backdrop or lift posts', async () => {
  const [css, ui, stage, notice] = await Promise.all(['garage-mech.css', 'garage-mech.mjs', 'garage-mech-stage.mjs', 'NOTICE.txt']
    .map(file => readFile(new URL('../dist/studies/garage-mech/' + file, import.meta.url), 'utf8')));
  const backdrop = css.match(/\.stage \{([^}]+)\}/)?.[1];
  assert.match(backdrop, /background: radial-gradient/);
  assert.doesNotMatch(backdrop, /url\(/);
  for (const source of [css, ui, stage, notice]) assert.doesNotMatch(source, /service-bay|lift-post|해안 정비소/);
});

test('vehicle selection shows five car renders and selection states without performance bars', () => {
  const app = createGarageStudy();
  app.selectCar('porsche');
  const markup = vehiclePicker(app.state.save);
  for (const car of CARS) assert.match(markup, new RegExp('src="\\./assets/' + car + '\\.webp"'));
  assert.match(markup, /data-value="porsche" aria-pressed="true"/);
  assert.equal((markup.match(/aria-pressed="true"/g) || []).length, 1);
  assert.doesNotMatch(markup, /<(progress|meter)|progressbar|class="[^"]*(meter|stat|performance|gauge)[- "]/i);
});

test('selected course and difficulty persist together, and reset returns to default', () => {
  const storage = storageProbe();
  const app = createGarageStudy(storage);
  app.applySetup('marina', 'pro');
  app.selectCar('porsche');
  app.applySetup('unknown', 'rookie');
  const restored = createGarageStudy(storage);
  assert.deepEqual([restored.state.course, restored.state.difficulty], ['marina', 'pro']);
  restored.reset();
  assert.deepEqual([restored.state.course, restored.state.difficulty], ['tour', 'club']);
});
