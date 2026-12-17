import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read=name=>readFileSync(new URL('../dist/'+name,import.meta.url),'utf8');
const page=read('index.html');

test('the Android manifest only differs in opening full screen',()=>{
 const shared=JSON.parse(read('manifest.webmanifest')),android=JSON.parse(read('manifest-android.webmanifest'));
 assert.equal(shared.display,'browser');
 assert.deepEqual(android,{...shared,display:'fullscreen'});
});

test('only Android phones are pointed at the full-screen manifest',()=>{
 const script=[...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(s=>s.includes('manifest-android'));
 const chosen=userAgent=>{const link={href:'shared'};runInNewContext(script,{navigator:{userAgent},document:{querySelector:()=>link}});return link.href;};
 assert.match(chosen('Mozilla/5.0 (Linux; Android 16; K) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36'),/^\.\/manifest-android\.webmanifest/);
 assert.equal(chosen('Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 Version/26.1 Mobile/15E148 Safari/604.1'),'shared');
 assert.equal(chosen('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36'),'shared');
});
