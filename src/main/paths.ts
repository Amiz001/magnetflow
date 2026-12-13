import { app } from 'electron';
import path from 'node:path';
import fs from 'node:fs';

export function getResourcePath(...segments: string[]): string {
  if (app.isPackaged) {
    const unpackedPath = path.join(process.resourcesPath, 'app.asar.unpacked', ...segments);
    if (fs.existsSync(unpackedPath)) {
      return unpackedPath;
    }
    return path.join(app.getAppPath(), ...segments);
  }
  return path.join(process.cwd(), ...segments);
}

export function getIconIcoPath(): string {
  return getResourcePath('build', 'icon.ico');
}

export function getIconPngPath(): string {
  const buildPng = getResourcePath('build', 'icon.png');
  if (fs.existsSync(buildPng)) return buildPng;
  const assetIcon = getResourcePath('assets', 'Icon.png');
  if (fs.existsSync(assetIcon)) return assetIcon;
  return getResourcePath('assets', 'icon.png');
}

export function getTorrentsCacheDir(): string {
  const dir = path.join(app.getPath('userData'), 'torrents');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/**
 * Ensures targetPath resolves strictly inside baseDir (preventing directory traversal).
 */
export function isSafeSubPath(baseDir: string, targetPath: string): boolean {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);
  const rel = path.relative(resolvedBase, resolvedTarget);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

export function isSameOrSubPath(baseDir: string, targetPath: string): boolean {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);
  const rel = path.relative(resolvedBase, resolvedTarget);
  return !rel.startsWith('..') && !path.isAbsolute(rel);
}
