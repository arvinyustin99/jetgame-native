// esbuild plugins: the patches, and large data kept as files beside the script instead of inside it.
import path from 'node:path';
import fs from 'node:fs';
import { patchSource, patchedFiles } from './patches/index.mjs';

const DATA_MODULE = /export const (\w+) = ([\s\S]*?);\s*$/;

export const patchPlugin = {
  name: 'patches',
  setup(build) {
    const filter = new RegExp(`/web/src/(${patchedFiles.join('|').replaceAll('.', '\\.')})$`);
    build.onLoad({ filter }, ({ path: file }) => ({
      contents: patchSource(file.split('/web/src/').pop(), fs.readFileSync(file, 'utf8')),
      loader: 'js'
    }));
  }
};

export const assetPlugin = (folder) => ({
  name: 'assets',
  setup(build) {
    build.onLoad({ filter: /\.glb$/ }, ({ path: file }) => {
      const name = path.basename(file);
      fs.copyFileSync(file, path.join(folder, name));
      return { contents: `export default globalThis.__native.asset(${JSON.stringify(name)});`, loader: 'js' };
    });
    const data = /web\/src\/gen\/(dem|landcover|aerodromes|houses|routemap-data)\.js$/;
    build.onLoad({ filter: data }, ({ path: file }) => {
      const [, constant, json] = DATA_MODULE.exec(fs.readFileSync(file, 'utf8'));
      const name = path.basename(file) + 'on';
      JSON.parse(json);
      fs.writeFileSync(path.join(folder, name), json);
      const read = `JSON.parse(globalThis.__native.assetText(${JSON.stringify(name)}))`;
      return { contents: `export const ${constant} = ${read};`, loader: 'js' };
    });
  }
});
