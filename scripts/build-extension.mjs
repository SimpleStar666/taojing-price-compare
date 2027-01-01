import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const shim = path.join(root, 'extension', 'lib', 'mmb-shim.mjs');

await build({
  entryPoints: [path.join(root, 'lib', 'compare.mjs')],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: ['chrome110'],
  outfile: path.join(root, 'extension', 'lib', 'engine.mjs'),
  legalComments: 'none',
  logLevel: 'info',
  plugins: [{
    name: 'mmb-shim',
    setup(b) {
      b.onResolve({ filter: /(^\.\/|\/)mmb\.mjs$/ }, () => ({ path: shim }));
    },
  }],
});

console.log('extension/lib/engine.mjs built');
