import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=file=>readFileSync(new URL('../dist/'+file,import.meta.url),'utf8');

test('the pause menu lists the same things in the same order on every circuit',()=>{
 const page=read('index.html'),order=['resume','restart','back-menu','pause-steering-mode','pause-body-motion','pause-impact-audio','mood-weather','drift-guide-open'].map(id=>page.indexOf(`id="${id}"`));
 assert.ok(order.every((at,i)=>at>0&&(!i||at>order[i-1])),order.join());
 assert.ok(page.indexOf('id="pause-extra"')<page.indexOf('id="mood-group"'),'what only one circuit has comes last');
 assert.doesNotMatch(read('studies/coastal-motion/race.mjs'),/resume|back-menu|pause-course-name/,'Brake Loop must not rearrange the menu');
});

test('every circuit follows the car with the same camera',()=>{
 const game=read('game.mjs'),from=game.indexOf('const testing='),camera=game.slice(from,game.indexOf('baseCameraPosition.copy(camera.position);',from));
 assert.ok(camera.length>200);assert.doesNotMatch(camera,/\bcoast\b/);
});
