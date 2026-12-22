import test from 'node:test';
import assert from 'node:assert/strict';
import {createEscape,reverseAnswers} from '../dist/race-escape.mjs';

const car=(speed,extra={})=>({speed:Math.abs(speed),forwardSpeed:speed,...extra});

test('reverse and return light up only when the car needs a way out',()=>{
 const escape=createEscape(),at=(time,player,more={})=>escape({player,racing:true,time,...more});
 assert.deepEqual(at(3,car(0)),{reverse:'ready',rescue:'ready'},'waiting on the grid');
 assert.deepEqual(at(6,car(30)),{reverse:'off',rescue:'ready'},'driving');
 assert.deepEqual(at(10,car(.2)),{reverse:'ready',rescue:'ready'},'just stopped');
 assert.deepEqual(at(10.9,car(.2)),{reverse:'call',rescue:'call'},'held by a wall');
 assert.deepEqual(at(12,car(-3)),{reverse:'call',rescue:'ready'},'backing out');
 assert.deepEqual(at(14,car(3),{wrongWay:true}),{reverse:'call',rescue:'call'},'facing back');
 assert.deepEqual(at(16,car(20,{missedRoute:true})),{reverse:'off',rescue:'call'},'missed a part of the course');
 assert.deepEqual(at(0,car(0)),{reverse:'ready',rescue:'ready'},'a new race starts quiet');
 assert.deepEqual(at(2,car(0)),{reverse:'ready',rescue:'ready'});
});

test('a press on reverse at speed neither brakes nor reverses',()=>{
 assert.equal(reverseAnswers(car(40)),false);
 for(const speed of [5,0,-3])assert.equal(reverseAnswers(car(speed)),true);
});
