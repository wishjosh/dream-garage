import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {preferenceKey,readPreference,rememberPreference} from '../dist/drive-preferences.mjs';

const page=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');

test('steering, body movement and sound are remembered on this device',()=>{
 const saved=new Map();
 globalThis.localStorage={getItem:key=>saved.get(key)??null,setItem:(key,value)=>saved.set(key,value)};
 assert.equal(readPreference('steering'),'slide');
 assert.equal(readPreference('body'),'on');
 assert.equal(readPreference('sound'),'on');
 rememberPreference('steering','buttons');rememberPreference('sound','off');
 assert.equal(readPreference('steering'),'buttons');
 assert.equal(readPreference('sound'),'off');
 assert.equal(readPreference('body'),'on');
 // An unknown value is neither stored nor used.
 rememberPreference('steering','wheel');
 assert.equal(readPreference('steering'),'buttons');
 saved.set(preferenceKey('body'),'maybe');
 assert.equal(readPreference('body'),'on');
 delete globalThis.localStorage;
 assert.equal(readPreference('steering'),'slide');
 assert.doesNotThrow(()=>rememberPreference('steering','buttons'));
});

test('settings and the pause menu show every choice as named buttons or switches',()=>{
 const part=(from,to)=>page.slice(page.indexOf(from),page.indexOf(to));
 const settings=part('<dialog id="new-garage-settings"','<div id="pause-menu"'),pause=part('<div id="pause-menu"','<div id="course-map"');
 for(const [html,selects,switches] of [
  [settings,['steering-mode','view-select','lab-chase','speed-feel-select'],['assist','auto-throttle','body-motion','impact-audio']],
  [pause,['pause-steering-mode','mood-weather'],['pause-body-motion','pause-impact-audio']]]){
  for(const id of selects){
   const name=html.match(new RegExp('<select id="'+id+'" data-segments aria-labelledby="([^"]+)"'))?.[1];
   assert.ok(name&&html.includes('id="'+name+'"'),id);
  }
  for(const id of switches)assert.match(html,new RegExp('<input type="checkbox" role="switch" class="switch" id="'+id+'"'));
 }
 // On and off is always a switch; a strip of choices always starts with 끔 when it has one.
 for(const select of page.match(/<select[^>]*data-segments[^>]*>.*?<\/select>/gs)){
  const labels=[...select.matchAll(/>([^<]+)<\/option>/g)].map(m=>m[1]);
  assert.notDeepEqual(labels,['켬','끔'],select.slice(0,40));
  if(labels.includes('끔'))assert.equal(labels[0],'끔',select.slice(0,40));
 }
 assert.doesNotMatch(pause,/잔움직임 · 시험 중|운전 질감 · 시험 중|feel-gears|feel-tyres|feel-camera|fine-road|fine-kerb|fine-sway/);
 // Going on comes before the choices, so it is on screen without scrolling.
 assert.ok(pause.indexOf('id="resume"')<pause.indexOf('pause-steering-mode'));
 // The close button sits in the fixed header, above the part that scrolls.
 assert.ok(settings.indexOf('set-close')<settings.indexOf('set-body'));
});
