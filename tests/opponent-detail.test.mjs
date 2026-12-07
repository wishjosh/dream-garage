import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSimpleOpponent, OPPONENT_DETAIL, opponentDetail} from '../dist/opponent-detail.mjs';

test('opponents switch at separate horizontal distance thresholds and the player keeps full detail', () => {
  const player = {x: 0, z: 0};
  const rival = {x: 0, z: OPPONENT_DETAIL.far};
  assert.equal(opponentDetail('full', player, rival), 'simple');
  rival.z -= .5;
  assert.equal(opponentDetail('full', player, rival), 'full');
  assert.equal(opponentDetail('simple', player, rival), 'simple');
  rival.z = OPPONENT_DETAIL.near;
  assert.equal(opponentDetail('simple', player, rival), 'full');
  assert.equal(opponentDetail('simple', player, player), 'full');
});

test('legacy rigs without collision extents still have a painted shell and four posed wheels', () => {
  const rigs = JSON.parse(readFileSync(new URL('../dist/assets/vehicle-rigs.json', import.meta.url)));
  for (const [kind, rig] of Object.entries(rigs)) {
    const visual = createSimpleOpponent(kind, rig, 'bf2438');
    const [body, ...wheels] = visual.root.children;
    assert.equal(body.children[0].material.color.getHexString(), 'bf2438');
    assert.equal(wheels.length, 4);
    visual.sync({x: 10, y: 2, z: 30, quaternion: [0, 0, 0, 1],
      wheels: rig.wheels.map(wheel => ({...wheel, visualQuaternion: [0, 0, 0, 1]}))});
    assert.deepEqual(body.position.toArray(), [10, 2, 30]);
    for (const [i, wheel] of wheels.entries()) assert.deepEqual(wheel.position.toArray(), rig.wheels[i].position);
    assert.ok(body.children[0].geometry.attributes.position.array.every(Number.isFinite));
    visual.dispose();
  }
});
