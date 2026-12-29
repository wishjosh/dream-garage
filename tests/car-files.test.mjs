import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readdirSync,readFileSync} from 'node:fs';

// Phones keep the car files between updates, so a changed file needs a new CAR_FILES mark in fleet.mjs.
// When this fails: give CAR_FILES a new name there, then write the new name and digest here.
const MARK='drag-2',DIGEST='d65413fd57474ff2';
test('the mark on the car files changes with the files',()=>{
 const folder=new URL('../dist/assets/race-coupes/',import.meta.url),hash=createHash('sha256');
 for(const name of readdirSync(folder).filter(n=>n.endsWith('.glb')).sort())hash.update(readFileSync(new URL(name,folder)));
 assert.equal(hash.digest('hex').slice(0,16),DIGEST);
 assert.match(readFileSync(new URL('../dist/race-coupes/fleet.mjs',import.meta.url),'utf8'),new RegExp("CAR_FILES='"+MARK+"'"));
});
