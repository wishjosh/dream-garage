import {test} from 'node:test';import assert from 'node:assert/strict';
import {driveTarget,steeringGrip} from '../dist/drive-console.mjs';
test('a finger slides between the pedals and drift, but reverse needs its own press',()=>{
 assert.equal(driveTarget('throttle','brake'),'brake');assert.equal(driveTarget('brake','drift'),'drift');
 assert.equal(driveTarget('throttle','reverse'),null);assert.equal(driveTarget('reverse','reverse'),'reverse');
 assert.equal(driveTarget('throttle',null),null);
});
test('curved steering display preserves driving sign and symmetric return',()=>{const left=steeringGrip(1),right=steeringGrip(-1),center=steeringGrip(0);assert.ok(left.left<center.left&&right.left>center.left);assert.equal(left.top,right.top);assert.ok(left.top>center.top);assert.deepEqual(center,{left:50,top:17});assert.deepEqual(steeringGrip(3),left);});
