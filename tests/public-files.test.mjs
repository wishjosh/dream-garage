import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readdirSync, readFileSync, statSync} from 'node:fs';
import {dirname, join, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
function files(dir) {
  return readdirSync(dir, {withFileTypes:true}).flatMap(entry => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? files(path) : [path];
  });
}
const deployed = files(root);

function references(path, source) {
  const refs = [];
  const matches = pattern => [...source.matchAll(pattern)].map(match => match[1]);
  if (path.endsWith('.html')) {
    refs.push(...matches(/\b(?:href|src)="([^"]+)"/g));
    for (const set of matches(/\bsrcset="([^"]+)"/g)) {
      refs.push(...set.split(',').map(item => item.trim().split(/\s+/)[0]));
    }
  }
  if (/\.(?:m?js|html)$/.test(path)) {
    refs.push(...matches(/\b(?:from\s*|import\s*(?:\(\s*)?)['"](\.{1,2}\/[^'"]+)['"]/g));
    refs.push(...matches(/\bnew URL\(\s*['"]([^'"]+)['"]\s*,\s*import\.meta\.url/g));
  }
  if (path.endsWith('.css')) refs.push(...matches(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g));
  if (path.endsWith('.webmanifest')) refs.push(...JSON.parse(source).icons.map(icon=>icon.src));
  if (path.endsWith('.gltf')) {
    const {buffers, images=[]} = JSON.parse(source);
    refs.push(...[...buffers, ...images].map(item=>item.uri).filter(Boolean));
  }
  return refs.filter(ref => !/^(?:[a-z]+:|\/\/|#|\?)/i.test(ref));
}

test('the public entry points, imported modules, styles and model resources resolve', () => {
  assert.deepEqual(deployed.filter(f=>f.endsWith('.html')).map(f=>relative(root,f)).sort(), ['credits-en.html','credits.html','index.html']);
  for (const file of deployed.filter(f => /\.(?:html|m?js|css|webmanifest|gltf)$/.test(f))) {
    const source = readFileSync(file,'utf8');
    if (file.endsWith('.mjs')) {
      // Asset literals passed to document loaders resolve from the entry page.
      for (const [,ref] of source.matchAll(/['"](\.{1,2}\/[^'"<>\s$?#]+\.(?:css|m?js|jpg|png|gltf|glb|hdr|svg|wav|webp))(?:\?[^'"]*)?['"]/g)) {
        assert.ok(existsSync(resolve(dirname(file),ref)) || existsSync(resolve(root,ref)),relative(root,file)+' → '+ref);
      }
    }
    for (const ref of references(file,source)) {
      const name = ref.split(/[?#]/)[0];
      const target = name.startsWith('/') ? join(root,name) : resolve(dirname(file),name);
      assert.ok(existsSync(target), relative(root,file)+' → '+ref);
      if (!name.endsWith('/')) assert.ok(statSync(target).isFile(),ref);
    }
  }
  const assets = ['studies/coastal-motion/pit.css','assets/tree_palmDetailedTall.glb','assets/marina-city/facade/facade.gltf',
    'studies/garage-mech/assets/straight.webp','assets/marina-city/foliage/leaves.jpg','assets/marina-city/foliage/alpha.png'];
  for (const car of ['c','d']) {
    assets.push('studies/garage-mech/assets/coupe-'+car+'.webp');
    for (const lod of ['near','far']) assets.push('assets/race-coupes/'+car+'-'+lod+'.glb');
  }
  for (const res of ['4k','8k']) assets.push('studies/coastal-motion/coast-horizon-'+res+'.webp');
  for (const map of ['color','normal','roughness']) assets.push('assets/materials/asphalt-'+map+'.jpg');
  for (const name of assets) assert.ok(existsSync(join(root,name)), name);
});

test('public copy and accessibility labels use the game’s own car names', () => {
  const brands = /페라리|포르쉐|람보르기니|가야르도|우라칸|\b(?:ferrari|porsche|lamborghini|gallardo|hurac[aá]n|f2002)\b/i;
  for (const file of deployed.filter(f => /\.(?:html|m?js|css|txt|webmanifest)$/.test(f))) {
    let source = readFileSync(file,'utf8');
    // These two case-sensitive identifiers are retained in v1 saves and physics configurations.
    if (file.endsWith('.mjs')) source = source.replace(/(['"])(?:porsche|f2002)\1|\b(?:porsche|f2002)\s*:/g,'');
    assert.doesNotMatch(source,brands,relative(root,file));
  }
});
