export type DownloadStatus =
  | 'metadata'
  | 'queued'
  | 'downloading'
  | 'paused'
  | 'seeding'
  | 'completed'
  | 'failed'
  | 'cancelled';

export type NavSection =
  | 'all'
  | 'downloading'
  | 'completed'
  | 'paused'
  | 'failed'
  | 'settings';

export type SortField = 'addedAt' | 'name' | 'totalSize' | 'progress' | 'downloadSpeed' | 'status';
export type SortDirection = 'asc' | 'desc';

export type SeedingBehavior = 'stop' | 'seed_ratio' | 'seed_forever';

export interface DownloadFile {
  index: number;
  name: string;
  path: string;
  length: number;
  downloaded: number;
  progress: number;
  selected: boolean;
  httpUrl?: string;
}

export interface DownloadItem {
  id: string;
  infoHash: string;
  magnetUri: string;
  torrentFileBase64?: string;
  name: string;
  status: DownloadStatus;
  destination: string;
  totalSize: number;
  selectedSize: number;
  downloaded: number;
  uploaded: number;
  progress: number;
  downloadSpeed: number;
  uploadSpeed: number;
  peers: number;
  eta: number | null;
  ratio: number;
  files: DownloadFile[];
  trackers: string[];
  addedAt: number;
  completedAt: number | null;
  error?: string;
  selectedFileIndices: number[];
}

export interface TorrentPreviewFile {
  index: number;
  name: string;
  path: string;
  length: number;
}

export interface TorrentPreview {
  previewId: string;
  infoHash: string;
  name: string;
  totalSize: number;
  magnetUri: string;
  files: TorrentPreviewFile[];
  trackers: string[];
  isDuplicate: boolean;
}

export interface StartDownloadPayload {
  previewId: string;
  destination: string;
  selectedFileIndices: number[];
}

export interface AppSettings {
  defaultDownloadDir: string;
  launchOnStartup: boolean;
  minimizeToTray: boolean;
  closeToTray: boolean;
  desktopNotifications: boolean;
  restoreWindowBounds: boolean;
  maxSimultaneousDownloads: number;
  downloadSpeedLimitKbps: number;
  uploadSpeedLimitKbps: number;
  resumeOnStartup: boolean;
  seedingBehavior: SeedingBehavior;
  seedRatioLimit: number;
  theme: 'dark' | 'light';
  httpServerEnabled: boolean;
  httpServerPort: number;
  listeningPort: number;
}

export interface DiskSpaceInfo {
  path: string;
  freeBytes: number;
  totalBytes: number;
  usedBytes: number;
}

export interface GlobalStats {
  totalDownloadSpeed: number;
  totalUploadSpeed: number;
  activeCount: number;
  downloadingCount: number;
  seedingCount: number;
  networkOnline: boolean;
  httpServerRunning: boolean;
  httpServerPort: number;
}

export interface AppInfo {
  name: string;
  version: string;
  electronVersion: string;
  nodeVersion: string;
  platform: string;
  arch: string;
  userDataPath: string;
}

export interface WindowBounds {
  x?: number;
  y?: number;
  width: number;
  height: number;
  isMaximized?: boolean;
}

export interface DownloadsSnapshot {
  downloads: DownloadItem[];
  stats: GlobalStats;
}

export interface IpcResult<T = void> {
  ok: boolean;
  data?: T;
  error?: string;
}

export interface MagnetFlowAPI {
  // Downloads & metadata
  inspectMagnet: (magnetUri: string) => Promise<IpcResult<TorrentPreview>>;
  inspectTorrentFile: (filePath?: string) => Promise<IpcResult<TorrentPreview>>;
  cancelPreview: (previewId: string) => Promise<IpcResult>;
  startDownload: (payload: StartDownloadPayload) => Promise<IpcResult<DownloadItem>>;
  getDownloads: () => Promise<IpcResult<DownloadsSnapshot>>;
  pauseDownload: (id: string) => Promise<IpcResult>;
  resumeDownload: (id: string) => Promise<IpcResult>;
  cancelDownload: (id: string, deleteFiles: boolean) => Promise<IpcResult>;
  retryDownload: (id: string) => Promise<IpcResult>;
  removeDownload: (id: string, deleteFiles: boolean) => Promise<IpcResult>;
  bulkAction: (
    action: 'pause' | 'resume' | 'cancel' | 'retry' | 'remove',
    ids: string[],
    deleteFiles?: boolean
  ) => Promise<IpcResult>;
  pauseAll: () => Promise<IpcResult>;
  resumeAll: () => Promise<IpcResult>;

  // Files & filesystem
  openFile: (downloadId: string, fileIndex?: number) => Promise<IpcResult>;
  openFolder: (downloadId: string) => Promise<IpcResult>;
  selectDirectory: (defaultPath?: string) => Promise<IpcResult<string | null>>;
  getDiskSpace: (targetPath?: string) => Promise<IpcResult<DiskSpaceInfo>>;
  readClipboard: () => Promise<string>;
  copyText: (text: string) => Promise<IpcResult>;
  getPathForFile: (file: File) => string;

  // Settings & App Data
  getSettings: () => Promise<IpcResult<AppSettings>>;
  updateSettings: (partial: Partial<AppSettings>) => Promise<IpcResult<AppSettings>>;
  clearHistory: (scope: 'completed' | 'failed' | 'all_inactive') => Promise<IpcResult<number>>;
  openAppDataDir: () => Promise<IpcResult>;
  getAppInfo: () => Promise<IpcResult<AppInfo>>;

  // Window state
  isWindowMaximized: () => Promise<boolean>;

  // Subscriptions
  onDownloadsUpdated: (callback: (snapshot: DownloadsSnapshot) => void) => () => void;
  onOpenMagnetUri: (callback: (magnetUri: string) => void) => () => void;
  onWindowMaximizedChanged: (callback: (maximized: boolean) => void) => () => void;
}
