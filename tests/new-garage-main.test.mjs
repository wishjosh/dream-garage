import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DEFAULT_LOADOUT, normalizeSave, tuning} from '../dist/garage-core.mjs';
import {createMainGarage, newGarageCourseURL, garageStudyPreviewURL} from '../dist/new-garage-main-state.mjs';
import {createRaceSettlement} from '../dist/race-settlement.mjs';
import {SAVE_KEY, BACKUP_KEY, readSnapshot, createTransfer, parseTransfer, prepareImport, applyImport, prepareRestore, applyRestore} from '../dist/save-transfer.mjs';

const legacy = {
  version: 1, coins: 4321, races: 12, best: {tavaculo: 29.5}, car: 'tavaculo', view: 'cockpit',
  assist: false, auto: true, owned: ['paint-mint', 'wheels-gold', 'engine-sprint'],
  garage: {tavaculo: {paint: 'paint-mint', wheels: 'wheels-gold', engine: 'engine-sprint'}},
};

function memory(initial = {}) {
  const records = new Map(Object.entries(initial));
  return {
    getItem: key => records.get(key) ?? null,
    setItem: (key, value) => records.set(key, value),
    removeItem: key => records.delete(key),
    keys: () => [...records.keys()],
  };
}

function connect(storage) {
  let {save} = readSnapshot(storage);
  let course = 'tour', difficulty = 'club';
  const commit = next => {
    save = next;
    storage.setItem(SAVE_KEY, JSON.stringify(save));
  };
  return {
    commit,
    garage: createMainGarage({
      getSave: () => save, commit,
      getCourse: () => course, getDifficulty: () => difficulty,
      applySetup: (key, level) => { course = key; difficulty = level; },
      getStorageOK: () => true, getNotice: () => '',
    }),
  };
}

test('the main game defaults to the new garage and keeps existing links valid', () => {
  for (const marker of ['', '&garage=new']) {
    const next = new URL(newGarageCourseURL('https://example.com/game/?qa=1&review=1' + marker, 'circuit'));
    assert.equal(next.pathname, '/game/');
    assert.equal(next.searchParams.get('course'), 'circuit');
    assert.equal(next.searchParams.get('screen'), 'garage');
    assert.equal(next.searchParams.get('review'), '1');
    assert.equal(next.searchParams.get('garage'), marker ? 'new' : null);
    assert.equal(garageStudyPreviewURL(next.href), null);
  }
});

test('previous garage study URLs stay isolated in the preview entry', () => {
  const base = 'https://example.com/game/';
  for (const study of ['garage-flow', 'garage-art', 'coastal-motion']) {
    const query = '?study=' + study + '&garage=1&course=braking&look=before';
    const preview = new URL(garageStudyPreviewURL(base + query));
    assert.equal(preview.pathname, '/game/previews/hood-view/');
    assert.equal(preview.search, query);
  }
  assert.equal(new URL(garageStudyPreviewURL(base + '?study=controls-hud')).pathname, '/game/previews/hood-view/');
});

test('a purchase survives reload as owned, then equipment is saved separately without another charge', () => {
  const storage = memory({[SAVE_KEY]: JSON.stringify(legacy), [BACKUP_KEY]: 'previous backup'});
  const {garage} = connect(storage);
  assert.equal(garage.buy('paint-sunset').ok, true);
  assert.equal(garage.buy('paint-sunset').ok, false);
  const save = JSON.parse(storage.getItem(SAVE_KEY));
  assert.equal(SAVE_KEY, 'hojin-city-gp:save:v1');
  assert.equal(save.version, 1);
  assert.deepEqual(Object.keys(save).sort(), Object.keys(normalizeSave(null)).sort());
  assert.equal(save.coins, 4071);
  assert.deepEqual(save.best, legacy.best);
  assert.equal(save.races, legacy.races);
  assert.equal(save.assist, legacy.assist);
  assert.equal(save.view, 'chase');
  assert.deepEqual(save.garage.tavaculo, {...DEFAULT_LOADOUT, ...legacy.garage.tavaculo});
  const reopened = connect(storage).garage;
  assert.ok(reopened.state.save.owned.includes('paint-sunset'));
  assert.equal(reopened.equip('paint-sunset').ok, true);
  assert.equal(reopened.state.save.coins, 4071);
  reopened.selectCar('porsche');
  assert.equal(reopened.equip('paint-sunset').ok, true);
  assert.equal(connect(storage).garage.state.save.car, 'porsche');
  assert.equal(connect(storage).garage.state.save.garage.porsche.paint, 'paint-sunset');
  assert.deepEqual(storage.keys(), [SAVE_KEY, BACKUP_KEY]);
  assert.equal(storage.getItem(BACKUP_KEY), 'previous backup');
});

test('insufficient funds and unequippable items leave the entire saved record alone', () => {
  const original = JSON.stringify({...legacy, coins: 100});
  const storage = memory({[SAVE_KEY]: original});
  const {garage} = connect(storage);
  assert.deepEqual(garage.buy('engine-gt'), {ok: false, reason: 'funds', missing: 1000});
  assert.deepEqual(garage.equip('engine-gt'), {ok: false, reason: 'unowned'});
  assert.deepEqual(garage.buy('missing'), {ok: false, reason: 'invalid'});
  assert.equal(storage.getItem(SAVE_KEY), original);
});

test('v1 garage changes preserve the bonnet view when the record is reopened', () => {
  const storage = memory({[SAVE_KEY]: JSON.stringify({...legacy, view: 'hood'})});
  const {garage} = connect(storage);
  assert.equal(garage.buy('paint-sunset').ok, true);
  const reopened = connect(storage).garage.state.save;
  assert.equal(reopened.view, 'hood');
  assert.equal(reopened.version, 1);
  assert.equal(reopened.coins, legacy.coins - 250);
  assert.deepEqual(reopened.best, legacy.best);
  assert.equal(reopened.races, legacy.races);
});

test('the race uses the mounted engine and settles into the same garage record once', () => {
  const storage = memory({[SAVE_KEY]: JSON.stringify(legacy)});
  const {garage, commit} = connect(storage);
  assert.equal(garage.buy('engine-gt').ok, true);
  assert.equal(tuning(garage.state.save, 'tavaculo').force, 1.18);
  assert.equal(garage.equip('engine-gt').ok, true);
  assert.equal(tuning(garage.state.save, 'tavaculo').maxSpeed, 1.08);
  garage.applySetup('circuit', 'pro');
  garage.applySetup('unknown', 'rookie');
  assert.equal(garage.state.course, 'circuit');
  assert.equal(garage.state.difficulty, 'pro');

  const settlement = createRaceSettlement('speed-ring-circuit-1');
  const player = {id: 'player', car: 'tavaculo', finished: true, finishTime: 83};
  const {save} = garage.state;
  const result = settlement.finish(save, player, [player], 83);
  assert.equal(result.prize, 1000);
  commit(save);
  assert.equal(settlement.finish(save, player, [player], 83), null);
  const returned = connect(storage).garage.state.save;
  assert.equal(returned.coins, 4221);
  assert.equal(returned.races, 13);
  assert.equal(returned.courseBest['speed-ring-circuit-1'].tavaculo, 83);
  assert.equal(returned.garage.tavaculo.engine, 'engine-gt');
});

test('an old record and backup round trip through the regular transfer file with an unequipped purchase', () => {
  const source = memory({[SAVE_KEY]: JSON.stringify(legacy)});
  connect(source).garage.buy('paint-sunset');
  const purchased = readSnapshot(source).save;
  const file = createTransfer(purchased);
  assert.deepEqual(parseTransfer(file).save, purchased);
  const legacyFile = JSON.parse(file);
  delete legacyFile.save.courseBest;
  for (const car of ['porsche', 'rally-hatch', 'muscle-coupe']) delete legacyFile.save.garage[car];
  assert.deepEqual(parseTransfer(JSON.stringify(legacyFile)).save.garage.porsche, DEFAULT_LOADOUT);

  const original = JSON.stringify({...legacy, coins: 150});
  const storage = memory({[SAVE_KEY]: original});
  const result = applyImport(storage, prepareImport(storage, file));
  assert.equal(result.unchanged, false);
  assert.equal(BACKUP_KEY, 'hojin-city-gp:save:before-import:v1');
  assert.equal(JSON.parse(storage.getItem(BACKUP_KEY)).raw, original);
  assert.equal(connect(storage).garage.state.save.garage.tavaculo.paint, 'paint-mint');
  assert.ok(connect(storage).garage.state.save.owned.includes('paint-sunset'));
  applyRestore(storage, prepareRestore(storage));
  assert.equal(storage.getItem(SAVE_KEY), original);
});
