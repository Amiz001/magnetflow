import fs from 'node:fs';
import path from 'node:path';
import type { DiskSpaceInfo } from '@shared/types';

function findExistingAncestor(targetPath: string): string {
  let current = path.resolve(targetPath);
  while (true) {
    if (fs.existsSync(current)) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current) {
      return current;
    }
    current = parent;
  }
}

export async function getDiskSpace(targetPath: string): Promise<DiskSpaceInfo> {
  const existingPath = findExistingAncestor(targetPath);
  const stats = await fs.promises.statfs(existingPath);
  const blockSize = Number(stats.bsize);
  const totalBytes = Number(stats.blocks) * blockSize;
  const freeBytes = Number(stats.bavail) * blockSize;
  const usedBytes = Math.max(0, totalBytes - freeBytes);

  return {
    path: existingPath,
    freeBytes,
    totalBytes,
    usedBytes,
  };
}
