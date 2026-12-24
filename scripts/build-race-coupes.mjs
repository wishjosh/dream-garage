// PowerShell build (dependencies live outside the game):
// npm install --prefix "$env:TEMP/dg-coupe-tools" @gltf-transform/core@4.3.0
// node scripts/build-race-coupes.mjs "$env:TEMP/dg-coupe-tools"
import {buildCar} from './build-green-coupe.mjs';
import {CATALOGUE} from '../dist/race-coupes/catalog.mjs';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const tools = createRequire(path.resolve(process.argv[2] ?? '.', 'package.json'));
const {NodeIO, Document, getBounds} = tools('@gltf-transform/core');
const base = fileURLToPath(new URL('../', import.meta.url));
const dest = path.join(base, 'dist/assets/race-coupes');
await mkdir(dest, {recursive:true});
const io = new NodeIO();
// An explicit ID also builds an unreleased car for review before setting ready:true.
const selected=CATALOGUE.filter(row=>process.argv[3]?row.id===process.argv[3]:row.ready);
if(!selected.length)throw Error('Unknown car ID');
for(const row of selected)await buildCar({io,Document,getBounds,base,dest,row});
