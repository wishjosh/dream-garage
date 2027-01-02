import test from 'node:test';
import assert from 'node:assert/strict';
import {CITY_COURSES,offersStyle} from '../dist/race-courses.mjs';
import {readFileSync} from 'node:fs';
import {regions,courseArt,dragVenue,runwaySelected,rememberStrip,lobby,regionFor,cityStats,favorites,toggleStar,rememberCity,recentCity,atlas} from '../dist/studies/garage-mech/world-lobby.mjs';

test('six regions give every world circuit exactly one entry and two race styles',()=>{
 const cities=regions.flatMap(r=>r.slice(4).map(([key])=>key));
 assert.equal(new Set(regions.map(r=>r[0])).size,6);
 assert.ok(regions.every(r=>r.length===6));
 assert.deepEqual(cities.sort(),CITY_COURSES.map(c=>c.key).sort());
 for(const course of CITY_COURSES){
  assert.ok(regionFor(course.key));
  for(const style of ['normal','boost'])assert.ok(offersStyle(course.key,style));
  const {km,rise,turns,profile}=cityStats(course.key),track=course.create(),heights=track.frames.map(f=>f.y);
  assert.equal(km,(track.length/1000).toFixed(2));
  assert.equal(rise,(Math.max(...heights)-Math.min(...heights)).toFixed(1));
  assert.ok(turns>0&&Number.isInteger(turns));
  assert.equal(profile.split(' ').length,121);
  assert.doesNotMatch(profile,/NaN|Infinity/);
 }
});

test('recent city and race style survive practice, and a favorite shortcut is not duplicated',t=>{
 const store=new Map([['dream-garage:world:stars','["vegas","vegas","park"]']]);
 const initial=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 t.after(()=>{if(initial)Object.defineProperty(globalThis,'localStorage',initial);else delete globalThis.localStorage});
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>store.get(key),setItem:(k,v)=>store.set(k,v)}});
 assert.equal(runwaySelected(null),false);
 rememberStrip(true);assert.equal(runwaySelected(null),true);
 assert.equal(runwaySelected('harbor'),false);
 rememberStrip(false);assert.equal(runwaySelected(null),false);
 assert.equal(runwaySelected('runway'),true);
 assert.deepEqual(favorites(),['vegas']);
 assert.equal(toggleStar('park'),false);
 toggleStar('queenstown');rememberCity('queenstown','boost');rememberCity('park','normal');
 assert.deepEqual(recentCity(),{key:'queenstown',style:'boost'});
 assert.equal(atlas('').match(/data-value="queenstown"/g).length,1);
 toggleStar('vegas');assert.deepEqual(favorites(),['queenstown']);
 store.set('dream-garage:world:stars','[');assert.deepEqual(favorites(),[]);
 Object.defineProperty(globalThis,'localStorage',{get(){throw Error('unavailable')}});
 assert.equal(runwaySelected(null),false);assert.equal(toggleStar('vegas'),false);assert.equal(recentCity(),null);
});

test('the lobby and drag setup use the same strip artwork and distance',t=>{
 const initial=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 t.after(()=>{if(initial)Object.defineProperty(globalThis,'localStorage',initial);else delete globalThis.localStorage});
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>null}});
 for(const long of [true,false]){
  const {art,distance}=dragVenue(long);
  const tile=lobby({save:{car:'coupe'}},'/assets/',long).split('destination d-drag')[1].split('</button>')[0];
  assert.ok(tile.includes(courseArt('/assets/',art))&&tile.includes(distance));
  assert.equal(art,long?'runway':'straight');
  assert.equal(distance,long?'1 km':'475 m');
 }
});

test('each city, practice circuit and drag strip has a distinct local WebP',()=>{
 const keys=[...CITY_COURSES.map(c=>c.key),'park','tour','rhythm'].map(k=>'circuits/'+k);
 keys.push('straight','runway');
 const files=keys.map(key=>readFileSync(new URL(courseArt('../dist/studies/garage-mech/assets/',key),import.meta.url)));
 for(const [i,file] of files.entries()){
  assert.equal(file.toString('ascii',8,12),'WEBP',keys[i]);
  assert.ok(!files.slice(0,i).some(other=>file.equals(other)),keys[i]);
 }
});
