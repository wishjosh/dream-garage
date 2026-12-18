import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readPreference,rememberPreference} from '../dist/drive-preferences.mjs';
import {readRaceSetting} from '../dist/race-lab.mjs';

const read=path=>readFileSync(new URL('../dist/'+path,import.meta.url),'utf8');

test('the Marina City weather trial starts on the rainy night and remembers the daytime choice',()=>{
 const stored=new Map();
 globalThis.localStorage={getItem:key=>stored.get(key)??null,setItem:(key,value)=>stored.set(key,String(value))};
 try{
  assert.equal(readPreference('mood'),'night');
  rememberPreference('mood','day');
  assert.equal(readPreference('mood'),'day');
  rememberPreference('mood','snow');
  assert.equal(readPreference('mood'),'day');
  // The trial also starts a new device on the close view behind the car.
  assert.equal(readRaceSetting('chase',new URLSearchParams()),'near');
 }finally{delete globalThis.localStorage;}
});

test('the pause panel offers both kinds of weather, and only Marina City builds the night',()=>{
 const page=read('index.html'),choice=page.match(/<select id="mood-weather"[^>]*>(.*?)<\/select>/s)[1];
 assert.deepEqual([...choice.matchAll(/value="(\w+)"/g)].map(match=>match[1]),['night','day']);
 assert.match(page,/<div class="set-group" id="mood-group" hidden>/);
 assert.match(read('marina-city/scene.mjs'),/return\{mood,/);
 for(const other of ['flat-circuit-scene.mjs','drift-park.mjs'])assert.doesNotMatch(read(other),/night-rain/);
});

test('reflections are drawn after the ground and before whatever stands on it',()=>{
 const night=read('marina-city/night-rain.mjs');
 const ground=Number(night.match(/GROUND_ORDER=(-?\d+)/)[1]),image=Number(night.match(/IMAGE_ORDER=(-?\d+)/)[1]);
 assert.ok(ground<image&&image<0);
});
