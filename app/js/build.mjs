// Bundles the web game (web/src) with the native layer into build/game.js, and writes build/assets. OUT: another folder.
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { patchPlugin, assetPlugin } from './bundle-plugins.mjs';
import { writeMenuPage } from './menu-page.mjs';

const here = import.meta.dirname;
const web = path.join(here, '../../web');
const out = process.env.OUT || path.join(here, '../build');
const assets = path.join(out, 'assets');
const esbuild = createRequire(web + '/package.json')('esbuild');

fs.rmSync(assets, { recursive: true, force: true });
fs.mkdirSync(assets, { recursive: true });

await esbuild.build({
  entryPoints: [path.join(here, 'app.js')],
  outfile: path.join(out, 'game.js'),
  bundle: true,
  format: 'iife',
  target: 'es2022',
  loader: { '.glb': 'binary', '.html': 'text' },
  legalComments: 'none',
  plugins: [patchPlugin, assetPlugin(assets)],
  nodePaths: [web + '/node_modules'],
  logLevel: 'error'
});

const bundle = async (entry) => {
  const { outputFiles } = await esbuild.build({ entryPoints: [entry], bundle: true, format: 'iife', write: false });
  return outputFiles[0].text;
};
await writeMenuPage({ web, page: path.join(here, '../page'), folder: assets, bundle });

const megabytes = fs.statSync(path.join(out, 'game.js')).size / 1048576;
console.log(`${path.relative(process.cwd(), path.join(out, 'game.js'))} ${megabytes.toFixed(1)} MB`);
