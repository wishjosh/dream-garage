import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {itemById, normalizeSave, tuning} from '../dist/garage-core.mjs';
import {createMainGarage} from '../dist/new-garage-main-state.mjs';
import {readCoupeGarage} from '../dist/race-coupes/save.mjs';
import {vehiclePicker, workOrder} from '../dist/studies/garage-mech/garage-mech.mjs';
import {customRoom} from '../dist/race-coupes/garage-controls.mjs';
import {createTurntable} from '../dist/studies/garage-mech/garage-mech-stage.mjs';

function garage(coins=500) {
  let save=readCoupeGarage(normalizeSave({version:1,coins}));
  return createMainGarage({getSave:()=>save,commit:next=>{save=next},getDifficulty:()=> 'club',getCourse:()=> 'tour',getNotice:()=>'',getStorageOK:()=>true});
}

test('funds failure preserves state and reports the shortage with a single inactive action', () => {
  const app = garage();
  const before = app.state.save;
  assert.deepEqual(app.buy('engine-sprint'), {ok: false, reason: 'funds', missing: 300});
  assert.equal(app.state.save, before);
  const sheet = workOrder(app.state.save, itemById('engine-sprint'));
  assert.match(sheet, /300 C 부족/);
  assert.equal((sheet.match(/<button/g) || []).length, 1);
  assert.match(sheet, /data-action="buy" disabled/);
});

test('the work order shows separately when an engine is owned and fitted', () => {
  const app = garage(1200);
  const item = itemById('engine-sprint');
  assert.match(workOrder(app.state.save, item), /data-action="buy">800 C · 구매/);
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

test('the second coupe is for sale in the car list and can be chosen once bought', () => {
  const app = garage(3200);
  app.selectCar('coupe-d');
  assert.equal(app.state.save.car, 'coupe-c');
  let markup = vehiclePicker(app.state.save);
  for (const car of ['coupe-c','coupe-d']) assert.match(markup, new RegExp('src="\\./assets/' + car + '\\.webp"'));
  assert.match(markup, /data-value="coupe-c" aria-pressed="true"/);
  assert.match(markup, /data-action="buy-car" data-value="coupe-d">3,000 C · 구매/);
  assert.equal((markup.match(/class="car-stat"/g) || []).length, 6);
  assert.match(vehiclePicker({...app.state.save, coins: 2400}), /data-action="buy-car" data-value="coupe-d" disabled>[\s\S]*600 C 부족/);
  assert.deepEqual(garage(2999).buyCar('coupe-d'), {ok: false, reason: 'funds', missing: 1});
  assert.deepEqual(app.buyCar('coupe-d'), {ok: true, price: 3000});
  assert.equal(app.state.save.coins, 200);
  assert.equal(app.state.save.car, 'coupe-d');
  assert.equal(app.buyCar('coupe-d').reason, 'owned');
  markup = vehiclePicker(app.state.save);
  assert.match(markup, /data-value="coupe-d" aria-pressed="true"/);
  assert.equal((markup.match(/aria-pressed="true"/g) || []).length, 1);
  assert.doesNotMatch(markup, /buy-car/);
  app.selectCar('coupe-c');
  assert.equal(app.state.save.car, 'coupe-c');
});

test('paid looks are previewed, bought once and then free to wear on either car', () => {
  const app = garage(700);
  const stock = app.state.save.livery['coupe-c'];
  app.customize({pattern: 'checker'});
  assert.deepEqual(app.state.save.livery['coupe-c'], stock);
  app.customize({pattern: 'twins', sticker: 'star', accent: '#479fe8', number: 12});
  assert.deepEqual(app.state.save.livery['coupe-c'], {...stock, pattern: 'twins', sticker: 'star', accent: '#479fe8', number: 12});
  const before = app.state.save;
  let room = customRoom(before, 'pattern', {group: 'pattern', value: 'checker'});
  assert.match(room, /data-value="checker" aria-label="체커보드 · 잠김" aria-pressed="true"/);
  assert.match(room, /data-action="buy-decal">300 C · 구매/);
  assert.equal((room.match(/잠김/g) || []).length, 6);
  assert.deepEqual(app.buyCosmetic('pattern', 'checker'), {ok: true, price: 300});
  assert.equal(app.state.save.coins, 400);
  assert.equal(app.state.save.livery['coupe-c'].pattern, 'checker');
  assert.equal(app.buyCosmetic('pattern', 'checker').reason, 'owned');
  assert.equal(app.buyCosmetic('pattern', 'solid').reason, 'invalid');
  assert.equal(app.buyCosmetic('wing', 'high').reason, 'invalid');
  assert.deepEqual(app.buyCosmetic('wing', 'low'), {ok: true, price: 400});
  assert.deepEqual(app.buyCosmetic('sticker', 'bolt'), {ok: false, reason: 'funds', missing: 200});
  room = customRoom(app.state.save, 'sticker', {group: 'sticker', value: 'bolt'});
  assert.match(room, /data-action="buy-decal" disabled>[\s\S]*200 C 부족/);
  room = customRoom(app.state.save, 'pattern');
  assert.equal((room.match(/잠김/g) || []).length, 5);
  assert.doesNotMatch(room, /buy-decal/);
  app.customize({pattern: 'solid'});
  app.customize({pattern: 'checker'});
  assert.equal(app.state.save.livery['coupe-c'].pattern, 'checker');
  assert.deepEqual(app.state.save.unlocked, ['pattern:checker', 'wing:low']);
});
