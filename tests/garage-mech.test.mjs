import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {itemById, normalizeSave, tuning} from '../dist/garage-core.mjs';
import {createMainGarage} from '../dist/new-garage-main-state.mjs';
import {ASSET_VERSION, TOURNAMENTS} from '../dist/race-coupes/catalog.mjs';
import {readCoupeGarage} from '../dist/race-coupes/save.mjs';
import {performanceRoom, recordsPage, vehicleLineup, vehiclePicker, workOrder} from '../dist/studies/garage-mech/garage-mech.mjs';
import {LOOKS, exteriorRoom, lookOptions} from '../dist/race-coupes/garage-controls.mjs';
import {createPreviewSession} from '../dist/garage-preview-core.mjs';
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

test('buying a part fits it, and an owned part can be swapped back for free', () => {
  const app = garage(1200);
  const item = itemById('engine-sprint'), stock = itemById('engine-stock');
  assert.match(workOrder(app.state.save, item), /data-action="buy">800 C · 구매/);
  assert.equal(app.buy(item.id).ok, true);
  assert.match(workOrder(app.state.save, item), /data-action="equip" disabled>[\s\S]*장착 중/);
  assert.equal(tuning(app.state.save, 'coupe-c').force, item.force);
  assert.match(workOrder(app.state.save, stock), /data-action="equip">장착</);
  assert.equal(app.equip(stock.id).ok, true);
  assert.equal(tuning(app.state.save, 'coupe-c').force, 1);
  assert.equal(app.state.save.coins, 400);
  assert.equal(app.buy(item.id).reason, 'owned');
});

test('cup rewards show their cup requirement before ownership', () => {
  const sheet = workOrder(garage().state.save, itemById('wheels-club-cup'));
  assert.match(sheet, /data-action="buy" disabled/);
  assert.match(sheet, /클럽 컵 우승 보상/);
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

test('the lineup distinguishes three free cars, current selection, paint and paid prices', () => {
  const app = garage(0);
  app.state.save.garage['coupe-c'].paint = 'paint-mint';
  const markup = vehicleLineup(app.state.save);
  assert.equal((markup.match(/data-owned="true"/g) || []).length, 3);
  assert.match(markup, /하이퍼카[\s\S]*?4,800 C/);
  assert.match(markup, new RegExp('--sample:'+itemById('paint-mint').color));
  assert.doesNotMatch(markup, /buy-car|잠김|부족/);
  for(const car of ['coupe-p','coupe-c','hatch-r']){
    assert.ok(markup.includes('./assets/'+car+'.webp?v='+ASSET_VERSION));
    app.selectCar(car);
    assert.equal(app.state.save.car,car);
    assert.equal(app.state.save.coins,0);
    assert.deepEqual(app.state.save.unlocked,[]);
    const selected=vehicleLineup(app.state.save);
    assert.ok(selected.includes('data-value="'+car+'" data-owned="true" aria-current="true"'));
    assert.equal((selected.match(/aria-current="true"/g) || []).length,1);
    assert.match(vehiclePicker(app.state.save), /이 차 타기/);
  }
  assert.match(vehiclePicker(app.state.save,'','coupe-d'), /disabled>4,800 C 부족/);
});

test('browsing other tournament records includes its medals without changing the save', () => {
  const {save}=garage().state;
  const course='city-geometry-1';
  save.courseBest[course]={'coupe-c':62.11,'hatch-r':59.22,'coupe-d':56.33};
  save.medals[course]=2;
  save.tourMedals.hatch={[course]:1};
  save.tourMedals.hyper={[course]:3};
  const before=structuredClone(save);
  for (const [group,time,level] of [[TOURNAMENTS[0],'0:59.22',1],[TOURNAMENTS[1],'1:02.11',2],[TOURNAMENTS[2],'0:56.33',3]]) {
    const markup=recordsPage(save,group);
    assert.ok(markup.includes('data-value="'+group.id+'" aria-pressed="true"'));
    assert.ok(markup.includes(time));
    assert.equal((markup.match(/class="earned"/g) || []).length,level);
  }
  assert.deepEqual(save,before);
});

test('paid looks are previewed, bought once and then free to wear on either car', () => {
  const app = garage(700);
  const stock = app.state.save.livery['coupe-c'];
  app.customize({pattern: 'checker'});
  assert.deepEqual(app.state.save.livery['coupe-c'], stock);
  app.customize({pattern: 'twins', sticker: 'star', accent: '#479fe8', number: 12});
  assert.deepEqual(app.state.save.livery['coupe-c'], {...stock, pattern: 'twins', sticker: 'star', accent: '#479fe8', number: 12});
  const before = app.state.save;
  let room = exteriorRoom(before, 'pattern', 'checker');
  assert.match(room, /data-value="checker" aria-label="체커보드 · 300 C" aria-pressed="true"/);
  assert.match(room, /data-action="buy-look">300 C · 구매/);
  assert.equal((room.match(/class="tag"/g) || []).length, 6);
  assert.deepEqual(app.buyCosmetic('pattern', 'checker'), {ok: true, price: 300});
  assert.equal(app.state.save.coins, 400);
  assert.equal(app.state.save.livery['coupe-c'].pattern, 'checker');
  assert.equal(app.buyCosmetic('pattern', 'checker').reason, 'owned');
  assert.equal(app.buyCosmetic('pattern', 'solid').reason, 'invalid');
  assert.equal(app.buyCosmetic('wing', 'high').reason, 'invalid');
  assert.deepEqual(app.buyCosmetic('wing', 'low'), {ok: true, price: 400});
  assert.deepEqual(app.buyCosmetic('sticker', 'bolt'), {ok: false, reason: 'funds', missing: 200});
  room = exteriorRoom(app.state.save, 'sticker', 'bolt', '', null, 'hood');
  assert.match(room, /data-action="buy-look" disabled>[\s\S]*200 C 부족/);
  room = exteriorRoom(app.state.save, 'pattern');
  assert.equal((room.match(/class="tag"/g) || []).length, 5);
  assert.doesNotMatch(room, /buy-look/);
  app.customize({pattern: 'solid'});
  app.customize({pattern: 'checker'});
  assert.equal(app.state.save.livery['coupe-c'].pattern, 'checker');
  assert.deepEqual(app.state.save.unlocked, ['pattern:checker', 'wing:low']);
});

test('every look is in the exterior room and only driving parts are in the performance room', () => {
  const app = garage();
  assert.deepEqual(Object.keys(LOOKS), ['paint','pattern','accent','wheels','wheelShape','wing','number','sticker','splitter','exhaust','height','glass']);
  const categories=group=>[...exteriorRoom(app.state.save,group).matchAll(/data-action="look-group" data-value="(\w+)"/g)].map(match=>match[1]);
  assert.deepEqual(categories('paint'),['paint','pattern','accent','glass']);
  assert.deepEqual(categories('number'),['number','sticker']);
  assert.deepEqual(categories('wheelShape'),['wheelShape','wing','splitter','exhaust','height']);
  const preview = createPreviewSession({categories: ['engine','tires','brakes']});
  const room = performanceRoom(app.state.save, 'engine', itemById('engine-stock'), preview);
  assert.deepEqual([...room.matchAll(/data-action="category" data-value="(\w+)"/g)].map(m => m[1]), ['engine','tires','brakes']);
  for (const text of [room, ...Object.keys(LOOKS).map(group => exteriorRoom(app.state.save, group))]) {
    assert.doesNotMatch(text, /도색 상점|꾸밈|튜닝|undefined/);
  }
});

test('both rooms mark choices the same way: price, cup name or nothing, and a check on the worn one', () => {
  const app = garage(1000);
  const tile = (room, id) => room.match(new RegExp('<button[^>]*data-value="' + id + '"[\\s\\S]*?</button>'))[0];
  let room = exteriorRoom(app.state.save, 'paint');
  assert.match(tile(room, 'paint-stock'), /class="badge"/);
  assert.match(tile(room, 'paint-mint'), /class="tag">300 C/);
  assert.match(tile(room, 'paint-rookie-cup'), /class="tag">[\s\S]*루키 컵/);
  assert.equal(lookOptions(app.state.save, 'paint').some(option => option.id === 'paint-master-cup'), false);
  // A cup reward can be tried on but not bought.
  assert.match(exteriorRoom(app.state.save, 'wheels', 'wheels-club-cup'), /data-action="buy-look" disabled>[\s\S]*클럽 컵 우승 보상/);
  assert.equal(app.buy('paint-mint').ok, true);
  assert.equal(app.state.save.garage['coupe-c'].paint, 'paint-mint');
  room = exteriorRoom(app.state.save, 'paint');
  assert.match(tile(room, 'paint-mint'), /class="badge"/);
  assert.doesNotMatch(tile(room, 'paint-stock'), /class="(badge|tag)"/);
  const preview = createPreviewSession({categories: ['engine','tires','brakes']});
  room = performanceRoom(app.state.save, 'brakes', itemById('brakes-stock'), preview);
  assert.match(tile(room, 'brakes-sport'), /class="tag">900 C/);
  assert.match(tile(room, 'brakes-stock'), /class="badge"/);
});
