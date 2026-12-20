import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readPreference} from '../dist/drive-preferences.mjs';

const read=name=>readFileSync(new URL('../dist/'+name,import.meta.url),'utf8');
const page=read('index.html');

test('every button on the race screen takes presses, although the screen itself lets them through',()=>{
 const style=read('style.css'),hud=read('studies/controls-hud/gt-hud.css');
 assert.match(style,/#hud\{[^}]*pointer-events:none/);
 // A button that is only drawn looks fine and does nothing, like the reverse button once did.
 assert.match(hud,/#reverse\{[^}]*pointer-events:auto/);
 assert.match(style,/\.top-actions button,#rescue\{pointer-events:auto/);
 assert.match(style,/#controls button\{pointer-events:auto/);
 assert.match(read('race-hud.css'),/#map-open\{[^}]*pointer-events:auto/);
});

test('the race screen has no drift button, and no key drifts on its own',()=>{
 assert.deepEqual([...page.matchAll(/data-drive-target="(\w+)"/g)].map(m=>m[1]).sort(),['brake','reverse','throttle']);
 assert.doesNotMatch(read('game.mjs'),/input\.drift/);
});

test('the drift guide shows its four steps in order and starts unseen',()=>{
 const guide=page.slice(page.indexOf('<dialog id="drift-guide"'),page.indexOf('<dialog id="help"'));
 const steps=[...guide.matchAll(/<li>.*?<\/li>/g)].map(m=>[...m[0].matchAll(/<b data-(?:on|tap)>(.+?)<\/b>/g)].map(k=>k[1]).join('+'));
 assert.deepEqual(steps,['→+가속','→+브레이크','→+가속','부스터+가속']);
 assert.equal(readPreference('guide'),'new');
 assert.match(page,/id="drift-guide-open"/);
 assert.match(read('studies/garage-mech/garage-mech.mjs'),/data-action="drift-guide"/);
});
