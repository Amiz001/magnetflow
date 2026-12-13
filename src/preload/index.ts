import { contextBridge, ipcRenderer, webUtils } from 'electron';
import { IPC_CHANNELS } from '@shared/constants';
import type {
  AppSettings,
  DownloadsSnapshot,
  MagnetFlowAPI,
  StartDownloadPayload,
} from '@shared/types';

const api: MagnetFlowAPI = {
  inspectMagnet: (magnetUri: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.INSPECT_MAGNET, magnetUri),

  inspectTorrentFile: (filePath?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.INSPECT_TORRENT_FILE, filePath),

  cancelPreview: (previewId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.CANCEL_PREVIEW, previewId),

  startDownload: (payload: StartDownloadPayload) =>
    ipcRenderer.invoke(IPC_CHANNELS.START_DOWNLOAD, payload),

  getDownloads: () => ipcRenderer.invoke(IPC_CHANNELS.GET_DOWNLOADS),

  pauseDownload: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.PAUSE_DOWNLOAD, id),

  resumeDownload: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.RESUME_DOWNLOAD, id),

  cancelDownload: (id: string, deleteFiles: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.CANCEL_DOWNLOAD, id, deleteFiles),

  retryDownload: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.RETRY_DOWNLOAD, id),

  removeDownload: (id: string, deleteFiles: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.REMOVE_DOWNLOAD, id, deleteFiles),

  bulkAction: (action, ids, deleteFiles) =>
    ipcRenderer.invoke(IPC_CHANNELS.BULK_ACTION, action, ids, deleteFiles),

  pauseAll: () => ipcRenderer.invoke(IPC_CHANNELS.PAUSE_ALL),

  resumeAll: () => ipcRenderer.invoke(IPC_CHANNELS.RESUME_ALL),

  openFile: (downloadId: string, fileIndex?: number) =>
    ipcRenderer.invoke(IPC_CHANNELS.OPEN_FILE, downloadId, fileIndex),

  openFolder: (downloadId: string) => ipcRenderer.invoke(IPC_CHANNELS.OPEN_FOLDER, downloadId),

  selectDirectory: (defaultPath?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.SELECT_DIRECTORY, defaultPath),

  getDiskSpace: (targetPath?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.GET_DISK_SPACE, targetPath),

  readClipboard: () => ipcRenderer.invoke(IPC_CHANNELS.READ_CLIPBOARD),

  copyText: (text: string) => ipcRenderer.invoke(IPC_CHANNELS.COPY_TEXT, text),

  getPathForFile: (file: File) => webUtils.getPathForFile(file),

  getSettings: () => ipcRenderer.invoke(IPC_CHANNELS.GET_SETTINGS),

  updateSettings: (partial: Partial<AppSettings>) =>
    ipcRenderer.invoke(IPC_CHANNELS.UPDATE_SETTINGS, partial),

  clearHistory: (scope) => ipcRenderer.invoke(IPC_CHANNELS.CLEAR_HISTORY, scope),

  openAppDataDir: () => ipcRenderer.invoke(IPC_CHANNELS.OPEN_APP_DATA_DIR),

  getAppInfo: () => ipcRenderer.invoke(IPC_CHANNELS.GET_APP_INFO),

  isWindowMaximized: () => ipcRenderer.invoke(IPC_CHANNELS.IS_WINDOW_MAXIMIZED),

  onDownloadsUpdated: (callback: (snapshot: DownloadsSnapshot) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, snapshot: DownloadsSnapshot) => {
      callback(snapshot);
    };
    ipcRenderer.on(IPC_CHANNELS.EVENT_DOWNLOADS_UPDATED, handler);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.EVENT_DOWNLOADS_UPDATED, handler);
    };
  },

  onOpenMagnetUri: (callback: (magnetUri: string) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, magnetUri: string) => {
      callback(magnetUri);
    };
    ipcRenderer.on(IPC_CHANNELS.EVENT_OPEN_MAGNET_URI, handler);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.EVENT_OPEN_MAGNET_URI, handler);
    };
  },

  onWindowMaximizedChanged: (callback: (maximized: boolean) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, maximized: boolean) => {
      callback(maximized);
    };
    ipcRenderer.on(IPC_CHANNELS.EVENT_WINDOW_MAXIMIZED, handler);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.EVENT_WINDOW_MAXIMIZED, handler);
    };
  },
};

contextBridge.exposeInMainWorld('magnetflow', api);
