import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { zipSync } from 'fflate';

const manifest = JSON.parse(await readFile('manifest.json', 'utf8'));
const versions = JSON.parse(await readFile('versions.json', 'utf8'));
const pkg = JSON.parse(await readFile('package.json', 'utf8'));
if (manifest.id !== pkg.name || manifest.version !== pkg.version || versions[manifest.version] !== manifest.minAppVersion) {
  throw new Error('Check the plugin id, version and minimum app version in the three JSON files.');
}

await build({
  entryPoints: ['src/main.ts'],
  outfile: 'main.js',
  bundle: true,
  external: ['obsidian'],
  format: 'cjs',
  target: 'es2020',
  charset: 'utf8',
  banner: { js: '// ReviewNotes · generated from src/main.ts by npm run build' }
});

const files = {};
for (const name of ['manifest.json', 'main.js', 'styles.css']) {
  files[manifest.id + '/' + name] = await readFile(name);
}
const output = 'dist/' + manifest.id + '-' + manifest.version + '.zip';
await mkdir('dist', { recursive: true });
await writeFile(output, zipSync(files));
console.log(output);
