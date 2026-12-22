#!/usr/bin/env node
// Rebuilds the vendored Three.js files in site/vendor/ from the npm package. The site itself has no build step: these
// files are committed, and this script only runs when somebody updates Three.js.
//
//   mkdir /tmp/v && cd /tmp/v && npm init -y && npm i three@0.188.0 esbuild meshoptimizer
//   node <repo>/tools/vendor3d/build.mjs /tmp/v
//
// Three.js now ships only as ES modules, which a page opened from disk (file://) cannot load, so it is wrapped into
// plain scripts here: three.min.js sets window.THREE; the add-ons put themselves on it, as they did in r147.
import { createRequire } from 'node:module';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

const from = resolve(process.argv[2] || '.'), req = createRequire(join(from, 'x.js'));
const { build } = req('esbuild');
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'site', 'vendor');
const V = JSON.parse(readFileSync(join(from, 'node_modules/three/package.json'), 'utf8')).version;
const banner = { js: `/* Three.js r${V.split('.')[1]} (https://threejs.org), Copyright 2010-2026 Three.js Authors, MIT License. Built by tools/vendor3d/build.mjs */` };
const common = { bundle: true, minify: true, format: 'iife', target: 'es2020', legalComments: 'none', banner, absWorkingDir: from, write: true };
const G = 'globalThis.THREE';
// add-ons use the THREE that is already on the page instead of carrying their own copy
const shared = { name: 'three-global', setup(b) {
  b.onResolve({ filter: /^three$/ }, () => ({ path: 'three', namespace: 'g' }));
  b.onLoad({ filter: /.*/, namespace: 'g' }, () => ({ contents: `module.exports = ${G}`, loader: 'js' }));
} };
const stdin = contents => ({ contents, resolveDir: from, loader: 'js' });

// a plain, extensible object (a module namespace is frozen, and the add-ons add to it)
await build({ ...common, stdin: stdin(`import * as T from 'three'; ${G} = Object.assign({}, T);`), outfile: join(OUT, 'three.min.js') });
const addon = (file, names, path) => build({ ...common, plugins: [shared], outfile: join(OUT, file),
  stdin: stdin(`import * as A from 'three/addons/${path}'; ${names}`) });
await addon('GLTFLoader.js', `${G}.GLTFLoader = A.GLTFLoader;`, 'loaders/GLTFLoader.js');
await addon('SkeletonUtils.js', `${G}.SkeletonUtils = Object.assign({}, A);`, 'utils/SkeletonUtils.js');
await addon('RoomEnvironment.js', `${G}.RoomEnvironment = A.RoomEnvironment;`, 'environments/RoomEnvironment.js');
console.log('three', V, '->', OUT);
