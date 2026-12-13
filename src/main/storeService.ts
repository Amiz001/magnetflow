import { app } from 'electron';
import Store from 'electron-store';
import fs from 'node:fs';
import path from 'node:path';
import type { AppSettings, DownloadItem, WindowBounds } from '@shared/types';
import {
  DEFAULT_HTTP_PORT,
  DEFAULT_TORRENT_PORT,
  DEFAULT_WINDOW_HEIGHT,
  DEFAULT_WINDOW_WIDTH,
} from '@shared/constants';
import { getTorrentsCacheDir } from './paths';

interface StoreSchema {
  settings: AppSettings;
  downloads: DownloadItem[];
  windowBounds: WindowBounds;
}

function createDefaultSettings(): AppSettings {
  return {
    defaultDownloadDir: app.getPath('downloads'),
    launchOnStartup: false,
    minimizeToTray: false,
    closeToTray: true,
    desktopNotifications: true,
    restoreWindowBounds: true,
    maxSimultaneousDownloads: 3,
    downloadSpeedLimitKbps: 0,
    uploadSpeedLimitKbps: 0,
    resumeOnStartup: true,
    seedingBehavior: 'stop',
    seedRatioLimit: 1.0,
    theme: 'dark',
    httpServerEnabled: true,
    httpServerPort: DEFAULT_HTTP_PORT,
    listeningPort: DEFAULT_TORRENT_PORT,
  };
}

class StoreService {
  private store: Store<StoreSchema> | null = null;

  private getStore(): Store<StoreSchema> {
    if (!this.store) {
      const defaults: StoreSchema = {
        settings: createDefaultSettings(),
        downloads: [],
        windowBounds: {
          width: DEFAULT_WINDOW_WIDTH,
          height: DEFAULT_WINDOW_HEIGHT,
          isMaximized: false,
        },
      };
      this.store = new Store<StoreSchema>({
        name: 'magnetflow-config',
        defaults,
      });
    }
    return this.store;
  }

  getSettings(): AppSettings {
    const defaults = createDefaultSettings();
    const stored = this.getStore().get('settings');
    return { ...defaults, ...stored };
  }

  updateSettings(partial: Partial<AppSettings>): AppSettings {
    const current = this.getSettings();
    const next: AppSettings = {
      ...current,
      ...partial,
      maxSimultaneousDownloads: clampInt(
        partial.maxSimultaneousDownloads ?? current.maxSimultaneousDownloads,
        1,
        20
      ),
      downloadSpeedLimitKbps: Math.max(
        0,
        Math.floor(partial.downloadSpeedLimitKbps ?? current.downloadSpeedLimitKbps)
      ),
      uploadSpeedLimitKbps: Math.max(
        0,
        Math.floor(partial.uploadSpeedLimitKbps ?? current.uploadSpeedLimitKbps)
      ),
      seedRatioLimit: Math.max(
        0.1,
        Math.min(100, Number(partial.seedRatioLimit ?? current.seedRatioLimit) || 1.0)
      ),
      httpServerPort: clampInt(partial.httpServerPort ?? current.httpServerPort, 1024, 65535),
      listeningPort: clampInt(partial.listeningPort ?? current.listeningPort, 0, 65535),
    };
    this.getStore().set('settings', next);
    return next;
  }

  getDownloads(): DownloadItem[] {
    const list = this.getStore().get('downloads');
    return Array.isArray(list) ? list : [];
  }

  saveDownloads(downloads: DownloadItem[]): void {
    // Strip transient large fields before saving to JSON
    const clean = downloads.map((item) => ({
      ...item,
      torrentFileBase64: undefined,
      downloadSpeed: 0,
      uploadSpeed: 0,
      peers: 0,
      eta: null,
    }));
    this.getStore().set('downloads', clean);
  }

  getWindowBounds(): WindowBounds {
    const stored = this.getStore().get('windowBounds');
    return {
      width: stored?.width || DEFAULT_WINDOW_WIDTH,
      height: stored?.height || DEFAULT_WINDOW_HEIGHT,
      x: typeof stored?.x === 'number' ? stored.x : undefined,
      y: typeof stored?.y === 'number' ? stored.y : undefined,
      isMaximized: Boolean(stored?.isMaximized),
    };
  }

  saveWindowBounds(bounds: WindowBounds): void {
    this.getStore().set('windowBounds', bounds);
  }

  saveTorrentBuffer(infoHash: string, buffer: Buffer): void {
    const sanitized = infoHash.replace(/[^a-fA-F0-9]/g, '').toLowerCase();
    if (!sanitized) return;
    const filePath = path.join(getTorrentsCacheDir(), `${sanitized}.torrent`);
    fs.writeFileSync(filePath, buffer);
  }

  loadTorrentBuffer(infoHash: string): Buffer | null {
    const sanitized = infoHash.replace(/[^a-fA-F0-9]/g, '').toLowerCase();
    if (!sanitized) return null;
    const filePath = path.join(getTorrentsCacheDir(), `${sanitized}.torrent`);
    if (fs.existsSync(filePath)) {
      return fs.readFileSync(filePath);
    }
    return null;
  }

  deleteTorrentBuffer(infoHash: string): void {
    const sanitized = infoHash.replace(/[^a-fA-F0-9]/g, '').toLowerCase();
    if (!sanitized) return;
    const filePath = path.join(getTorrentsCacheDir(), `${sanitized}.torrent`);
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}

function clampInt(val: number, min: number, max: number): number {
  const n = Math.floor(Number(val));
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

export const storeService = new StoreService();
