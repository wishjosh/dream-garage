import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {itemById, normalizeSave, tuning} from '../dist/garage-core.mjs';
import {createMainGarage} from '../dist/new-garage-main-state.mjs';
import {readCoupeGarage} from '../dist/race-coupes/save.mjs';
import {vehiclePicker, workOrder} from '../dist/studies/garage-mech/garage-mech.mjs';
import {createTurntable} from '../dist/studies/garage-mech/garage-mech-stage.mjs';

function garage(coins=500) {
  let save=readCoupeGarage(normalizeSave({version:1,coins}));
  return createMainGarage({getSave:()=>save,commit:next=>{save=next},getDifficulty:()=> 'club',getCourse:()=> 'tour',getNotice:()=>'',getStorageOK:()=>true});
}

test('funds failure preserves state and reports the shortage with a single inactive action', () => {
  const app = garage();
  const before = app.state.save;
  assert.deepEqual(app.buy('engine-sprint'), {ok: false, reason: 'funds', missing: 150});
  assert.equal(app.state.save, before);
  const sheet = workOrder(app.state.save, itemById('engine-sprint'));
  assert.match(sheet, /150 C 부족/);
  assert.equal((sheet.match(/<button/g) || []).length, 1);
  assert.match(sheet, /data-action="buy" disabled/);
});

test('the work order shows separately when an engine is owned and fitted', () => {
  const app = garage(1200);
  const item = itemById('engine-sprint');
  assert.match(workOrder(app.state.save, item), /data-action="buy">650 C · 구매/);
  assert.equal(app.buy(item.id).ok, true);
  assert.match(workOrder(app.state.save, item), /data-action="equip">장착</);
  assert.equal(tuning(app.state.save, 'coupe-c').force, 1);
  assert.equal(app.equip(item.id).ok, true);
  assert.match(workOrder(app.state.save, item), /data-action="equip" disabled>[\s\S]*장착 중/);
  assert.equal(tuning(app.state.save, 'coupe-c').force, item.force);
});

test('cup rewards show their cup requirement before ownership', () => {
  const sheet = workOrder(garage().state.save, itemById('wheels-club-cup'));
  assert.match(sheet, /data-action="buy" disabled/);
  assert.match(sheet, /클럽 컵/);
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
  assert.equal(deck.matrixWorld.elements[13], .3 - .0125);
});

test('the study stage uses a gradient and has no workshop backdrop or lift posts', async () => {
  const [css, ui, stage] = await Promise.all(['garage-mech.css', 'garage-mech.mjs', 'garage-mech-stage.mjs']
    .map(file => readFile(new URL('../dist/studies/garage-mech/' + file, import.meta.url), 'utf8')));
  assert.match(css, /background: var\(--garage-sky\)/);
  for (const source of [css, ui, stage]) assert.doesNotMatch(source, /service-bay|lift-post|해안 정비소/);
});

test('vehicle selection shows two coupe renders and selection states without performance bars', () => {
  const app = garage();
  app.selectCar('coupe-d');
  const markup = vehiclePicker(app.state.save);
  for (const car of ['coupe-c','coupe-d']) assert.match(markup, new RegExp('src="\\./assets/' + car + '\\.webp"'));
  assert.match(markup, /data-value="coupe-d" aria-pressed="true"/);
  assert.equal((markup.match(/aria-pressed="true"/g) || []).length, 1);
  assert.doesNotMatch(markup, /<(progress|meter)|progressbar|class="[^"]*(meter|stat|performance|gauge)[- "]/i);
});
