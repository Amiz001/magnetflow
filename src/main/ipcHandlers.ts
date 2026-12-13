import { app, clipboard, dialog, ipcMain, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { IPC_CHANNELS } from '@shared/constants';
import type { AppInfo, AppSettings, IpcResult, StartDownloadPayload } from '@shared/types';
import { torrentEngine } from './torrentEngine';
import { storeService } from './storeService';
import { getDiskSpace } from './diskService';
import { httpServer } from './httpServer';
import { windowManager } from './windowManager';
import { isSafeSubPath } from './paths';

function ok<T>(data: T): IpcResult<T> {
  return { ok: true, data };
}

function fail<T = void>(error: unknown): IpcResult<T> {
  const message = error instanceof Error ? error.message : String(error);
  return { ok: false, error: message };
}

function assertString(val: unknown, name: string): string {
  if (typeof val !== 'string') {
    throw new Error(`Invalid parameter "${name}": expected string.`);
  }
  return val;
}

export function registerIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.INSPECT_MAGNET, async (_event, magnetUri: unknown) => {
    try {
      const uri = assertString(magnetUri, 'magnetUri');
      const preview = await torrentEngine.inspectMagnet(uri);
      return ok(preview);
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.INSPECT_TORRENT_FILE, async (_event, maybePath?: unknown) => {
    try {
      let targetPath = typeof maybePath === 'string' && maybePath.trim() ? maybePath.trim() : '';

      if (!targetPath) {
        const win = windowManager.getMainWindow();
        const dialogOpts: Electron.OpenDialogOptions = {
          title: 'Import Torrent File',
          properties: ['openFile'],
          filters: [{ name: 'Torrent Files', extensions: ['torrent'] }],
        };
        const result = win
          ? await dialog.showOpenDialog(win, dialogOpts)
          : await dialog.showOpenDialog(dialogOpts);
        if (result.canceled || result.filePaths.length === 0) {
          return ok(undefined);
        }
        targetPath = result.filePaths[0] ?? '';
      }

      if (!targetPath.toLowerCase().endsWith('.torrent')) {
        throw new Error('Selected file must have a .torrent extension.');
      }

      const preview = await torrentEngine.inspectTorrentFile(targetPath);
      return ok(preview);
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.CANCEL_PREVIEW, async (_event, previewId: unknown) => {
    try {
      torrentEngine.cancelPreview(assertString(previewId, 'previewId'));
      return ok(undefined);
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.START_DOWNLOAD, async (_event, rawPayload: unknown) => {
    try {
      if (!rawPayload || typeof rawPayload !== 'object') {
        throw new Error('Invalid download payload.');
      }
      const p = rawPayload as StartDownloadPayload;
      const item = await torrentEngine.startDownload({
        previewId: assertString(p.previewId, 'previewId'),
        destination: assertString(p.destination, 'destination'),
        selectedFileIndices: Array.isArray(p.selectedFileIndices) ? p.selectedFileIndices : [],
      });
      return ok(item);
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.GET_DOWNLOADS, async () => {
    try {
      return ok(torrentEngine.getSnapshot());
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.PAUSE_DOWNLOAD, async (_event, id: unknown) => {
    try {
      await torrentEngine.pauseDownload(assertString(id, 'id'));
      return ok(undefined);
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.RESUME_DOWNLOAD, async (_event, id: unknown) => {
    try {
      await torrentEngine.resumeDownload(assertString(id, 'id'));
      return ok(undefined);
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle(
    IPC_CHANNELS.CANCEL_DOWNLOAD,
    async (_event, id: unknown, deleteFiles: unknown) => {
      try {
        await torrentEngine.cancelDownload(assertString(id, 'id'), Boolean(deleteFiles));
        return ok(undefined);
      } catch (err) {
        return fail(err);
      }
    }
  );

  ipcMain.handle(IPC_CHANNELS.RETRY_DOWNLOAD, async (_event, id: unknown) => {
    try {
      await torrentEngine.retryDownload(assertString(id, 'id'));
      return ok(undefined);
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle(
    IPC_CHANNELS.REMOVE_DOWNLOAD,
    async (_event, id: unknown, deleteFiles: unknown) => {
      try {
        await torrentEngine.removeDownload(assertString(id, 'id'), Boolean(deleteFiles));
        return ok(undefined);
      } catch (err) {
        return fail(err);
      }
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.BULK_ACTION,
    async (_event, action: unknown, ids: unknown, deleteFiles?: unknown) => {
      try {
        const act = assertString(action, 'action');
        if (!Array.isArray(ids)) throw new Error('Invalid ids list.');
        const validIds = ids.filter((x): x is string => typeof x === 'string');

        for (const id of validIds) {
          switch (act) {
            case 'pause':
              await torrentEngine.pauseDownload(id);
              break;
            case 'resume':
              await torrentEngine.resumeDownload(id);
              break;
            case 'cancel':
              await torrentEngine.cancelDownload(id, Boolean(deleteFiles));
              break;
            case 'retry':
              await torrentEngine.retryDownload(id);
              break;
            case 'remove':
              await torrentEngine.removeDownload(id, Boolean(deleteFiles));
              break;
            default:
              throw new Error(`Unsupported bulk action: ${act}`);
          }
        }
        return ok(undefined);
      } catch (err) {
        return fail(err);
      }
    }
  );

  ipcMain.handle(IPC_CHANNELS.PAUSE_ALL, async () => {
    try {
      await torrentEngine.pauseAll();
      return ok(undefined);
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.RESUME_ALL, async () => {
    try {
      await torrentEngine.resumeAll();
      return ok(undefined);
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.OPEN_FILE, async (_event, downloadId: unknown, fileIndex?: unknown) => {
    try {
      const item = torrentEngine.getDownload(assertString(downloadId, 'downloadId'));
      if (!item) throw new Error('Download not found.');

      const targetFile =
        typeof fileIndex === 'number'
          ? item.files.find((f) => f.index === fileIndex)
          : item.files.find((f) => f.selected) ?? item.files[0];

      if (!targetFile) throw new Error('No file available to open.');

      const fullPath = path.resolve(item.destination, targetFile.path);
      if (!isSafeSubPath(item.destination, fullPath)) {
        throw new Error('Blocked unsafe file path.');
      }
      if (!fs.existsSync(fullPath)) {
        throw new Error('File does not exist on disk yet.');
      }

      const openError = await shell.openPath(fullPath);
      if (openError) throw new Error(openError);
      return ok(undefined);
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.OPEN_FOLDER, async (_event, downloadId: unknown) => {
    try {
      const item = torrentEngine.getDownload(assertString(downloadId, 'downloadId'));
      if (!item) throw new Error('Download not found.');

      const firstSelected = item.files.find((f) => f.selected) ?? item.files[0];
      if (firstSelected) {
        const fullPath = path.resolve(item.destination, firstSelected.path);
        if (isSafeSubPath(item.destination, fullPath) && fs.existsSync(fullPath)) {
          shell.showItemInFolder(fullPath);
          return ok(undefined);
        }
      }

      if (fs.existsSync(item.destination)) {
        const err = await shell.openPath(item.destination);
        if (err) throw new Error(err);
        return ok(undefined);
      }

      throw new Error('Destination folder no longer exists.');
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.SELECT_DIRECTORY, async (_event, defaultPath?: unknown) => {
    try {
      const win = windowManager.getMainWindow();
      const dialogOpts: Electron.OpenDialogOptions = {
        title: 'Select Download Directory',
        defaultPath: typeof defaultPath === 'string' && defaultPath ? defaultPath : undefined,
        properties: ['openDirectory', 'createDirectory'],
      };
      const result = win
        ? await dialog.showOpenDialog(win, dialogOpts)
        : await dialog.showOpenDialog(dialogOpts);
      if (result.canceled || result.filePaths.length === 0) {
        return ok(null);
      }
      return ok(result.filePaths[0] ?? null);
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.GET_DISK_SPACE, async (_event, targetPath?: unknown) => {
    try {
      const settings = storeService.getSettings();
      const dir =
        typeof targetPath === 'string' && targetPath.trim()
          ? targetPath.trim()
          : settings.defaultDownloadDir;
      const info = await getDiskSpace(dir);
      return ok(info);
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.READ_CLIPBOARD, async () => {
    return clipboard.readText().trim();
  });

  ipcMain.handle(IPC_CHANNELS.COPY_TEXT, async (_event, text: unknown) => {
    try {
      clipboard.writeText(assertString(text, 'text'));
      return ok(undefined);
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.GET_SETTINGS, async () => {
    try {
      return ok(storeService.getSettings());
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.UPDATE_SETTINGS, async (_event, partial: unknown) => {
    try {
      if (!partial || typeof partial !== 'object') {
        throw new Error('Invalid settings update.');
      }
      const prev = storeService.getSettings();
      const next = storeService.updateSettings(partial as Partial<AppSettings>);

      // Apply launch on startup
      if (prev.launchOnStartup !== next.launchOnStartup && app.isPackaged) {
        app.setLoginItemSettings({
          openAtLogin: next.launchOnStartup,
          path: process.execPath,
        });
      }

      // Apply window theme
      if (prev.theme !== next.theme) {
        windowManager.applyTheme(next.theme);
      }

      // Apply local HTTP server changes
      if (
        prev.httpServerEnabled !== next.httpServerEnabled ||
        prev.httpServerPort !== next.httpServerPort
      ) {
        if (next.httpServerEnabled) {
          await httpServer.start(next.httpServerPort);
        } else {
          await httpServer.stop();
        }
      }

      torrentEngine.applySettings(next);
      return ok(next);
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.CLEAR_HISTORY, async (_event, scope: unknown) => {
    try {
      const validScope = assertString(scope, 'scope');
      if (
        validScope !== 'completed' &&
        validScope !== 'failed' &&
        validScope !== 'all_inactive'
      ) {
        throw new Error('Invalid clear history scope.');
      }
      const removed = torrentEngine.clearHistory(validScope);
      return ok(removed);
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.OPEN_APP_DATA_DIR, async () => {
    try {
      const err = await shell.openPath(app.getPath('userData'));
      if (err) throw new Error(err);
      return ok(undefined);
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.GET_APP_INFO, async () => {
    try {
      const info: AppInfo = {
        name: 'MagnetFlow',
        version: app.getVersion(),
        electronVersion: process.versions.electron,
        nodeVersion: process.versions.node,
        platform: process.platform,
        arch: process.arch,
        userDataPath: app.getPath('userData'),
      };
      return ok(info);
    } catch (err) {
      return fail(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.IS_WINDOW_MAXIMIZED, async () => {
    const win = windowManager.getMainWindow();
    return Boolean(win && !win.isDestroyed() && win.isMaximized());
  });
}
