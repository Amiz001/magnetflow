import * as esbuild from 'esbuild';
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'dist-electron');

fs.mkdirSync(OUT_DIR, { recursive: true });

export async function buildElectron() {
  await Promise.all([
    esbuild.build({
      entryPoints: [path.join(ROOT, 'src/main/index.ts')],
      bundle: true,
      platform: 'node',
      format: 'esm',
      target: 'node20',
      outfile: path.join(OUT_DIR, 'main.mjs'),
      packages: 'external',
      sourcemap: false,
      alias: {
        '@shared': path.join(ROOT, 'src/shared'),
      },
    }),
    esbuild.build({
      entryPoints: [path.join(ROOT, 'src/preload/index.ts')],
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node20',
      outfile: path.join(OUT_DIR, 'preload.cjs'),
      external: ['electron'],
      sourcemap: false,
      alias: {
        '@shared': path.join(ROOT, 'src/shared'),
      },
    }),
  ]);
  console.log('Built Electron main and preload bundles.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  buildElectron().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
