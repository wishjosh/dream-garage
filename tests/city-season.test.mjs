import test from 'node:test';
import assert from 'node:assert/strict';
import {ALL_CUPS,cityCupToken,cupGridSize,nextCupRound,calendarFor,qualifyingField,settleCupRace} from '../dist/race-cups.mjs';
import {CITY_COURSES,PRACTICE} from '../dist/race-courses.mjs';
import {normalizeSave} from '../dist/garage-core.mjs';
import {createTransfer,parseTransfer} from '../dist/save-transfer.mjs';
const ids=new Set(CITY_COURSES.map(c=>c.key));
const win=['player','bot1','bot0','bot2','bot3','bot4'];
test('three practice grounds never appear in new city championships',()=>{
 assert.deepEqual(Object.keys(PRACTICE),['tour','rhythm','park']);
 assert.equal(ids.size,12);
 for(const c of ALL_CUPS)assert.ok(c.courses.every(k=>ids.has(k)&&!PRACTICE[k]));
});
test('old grids finish the old season, new tokens follow cities after a transfer',()=>{
 for(const token of ['grid6-previous',cityCupToken('fresh')]){
  const old=token==='grid6-previous';
  assert.equal(cupGridSize(token),6);
  let save=normalizeSave({version:1,cups:{runs:{rookie:{token,rounds:[win]}}}});
  save=parseTransfer(createTransfer(save)).save;
  const next=nextCupRound(save.cups,'rookie');
  assert.equal(next.course,old?'rhythm':'singapore');
  assert.equal(settleCupRace(save,{...next,id:'rookie'},old?'singapore':'rhythm',win),null);
  for(const key of old?['rhythm','braking']:['singapore','sydney']){
   const r=nextCupRound(save.cups,'rookie');
   assert.ok(settleCupRace(save,{...r,id:'rookie'},key,win));
  }
  assert.equal(nextCupRound(save.cups,'rookie').course,'songdoBay');
  assert.ok(save.cups.won.includes('rookie'));
 }
});
test('the preview, actual pole and restored qualifying grid use the same opener',()=>{
 for(const cup of ALL_CUPS){
  const run={token:cityCupToken('trial'),rounds:[],car:'coupe-c'};
  assert.equal(calendarFor(cup,run)[0],cup.courses[0]);
  assert.ok(qualifyingField(cup,run)[0].time>75);
  assert.equal(calendarFor(cup,{token:'grid6-old'})[0],'tour');
 }
});
