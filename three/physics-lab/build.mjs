import { build } from 'esbuild';
import { readFile, mkdir, writeFile, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { setup } from './scene.js';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const read = name => readFile(name, 'utf8');
const b64 = async name => (await readFile(name)).toString('base64');
const { dependencies } = JSON.parse(await read('package.json'));
const lab = 'node_modules/jolt-physics/dist/';
const mt = 'jolt-physics.multithread.wasm-compat.js';
const reportFile = process.argv.find(s => s.startsWith('--report='))?.slice(9);
const report = reportFile ? JSON.parse(await read(reportFile)) : null;
if (report && (JSON.stringify(report.scene) !== JSON.stringify(setup) ||
    JSON.stringify(report.dependencies) !== JSON.stringify(dependencies))) {
  throw Error('记录与当前场景或引擎版本不符');
}
const result = await build({
  entryPoints: ['main.js'], bundle: true, write: false, format: 'iife',
  target: 'es2022', minify: true, legalComments: 'none',
  define: { __VERSIONS__: JSON.stringify(dependencies) }
});
const licenses = await Promise.all(Object.keys(dependencies).map(async name =>
  name + ' ' + dependencies[name] + '\n' + await read('node_modules/' + name + '/LICENSE')));
const blocks = {
  STYLE: await read('style.css'),
  ST: await b64(lab + 'jolt-physics.wasm-compat.js'),
  RAPIER: await b64('node_modules/@dimforge/rapier3d-compat/dist/rapier.mjs'),
  REPORT: JSON.stringify(report).replaceAll('<', '\\u003c'),
  LICENSE: licenses.join('\n\n').replaceAll('&', '&amp;').replaceAll('<', '&lt;'),
  SCRIPT: result.outputFiles[0].text.replace(/<\/script/ig, '<\\/script')
};
const page = (await read('index.html')).replace(/\{\{(\w+)\}\}/g, (_, key) => blocks[key]);
await mkdir('dist', { recursive: true });
await writeFile('dist/index.html', page);
await copyFile(lab + mt, 'dist/' + mt);
console.log('dist/index.html · ' + (report ? report.trials.length + ' 组已归档' : '待测'));

