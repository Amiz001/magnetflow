import fs from 'node:fs';
import path from 'node:path';

/**
 * `fs-native-extensions` is an optional native addon pulled in by
 * webtorrent -> fs-chunk-store -> random-access-file. It hard-crashes the
 * Electron main process the moment it is loaded (no JS exception, the process
 * just dies), so the app never opens a window. random-access-file wraps the
 * require() in try/catch and falls back to plain `fs`, so removing the addon
 * is safe and only drops optional file-locking / sparse-file optimisations.
 */
const targets = ['fs-native-extensions'];
const nodeModules = path.resolve('node_modules');

function removeEverywhere(dir, name, depth = 0) {
  if (depth > 6 || !fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
    const full = path.join(dir, entry.name);
    if (entry.name === name) {
      fs.rmSync(full, { recursive: true, force: true });
      console.log(`[postinstall] removed ${path.relative(process.cwd(), full)}`);
      continue;
    }
    if (entry.name.startsWith('@')) {
      removeEverywhere(full, name, depth + 1);
    } else {
      removeEverywhere(path.join(full, 'node_modules'), name, depth + 1);
    }
  }
}

for (const name of targets) removeEverywhere(nodeModules, name);
