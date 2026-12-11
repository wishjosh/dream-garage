import {test} from 'node:test';
import assert from 'node:assert/strict';
import {OPPONENT_DETAIL, opponentDetail} from '../dist/opponent-detail.mjs';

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
