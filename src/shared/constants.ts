export const IPC_CHANNELS = {
  INSPECT_MAGNET: 'torrent:inspect-magnet',
  INSPECT_TORRENT_FILE: 'torrent:inspect-file',
  CANCEL_PREVIEW: 'torrent:cancel-preview',
  START_DOWNLOAD: 'torrent:start-download',
  GET_DOWNLOADS: 'torrent:get-downloads',
  PAUSE_DOWNLOAD: 'torrent:pause',
  RESUME_DOWNLOAD: 'torrent:resume',
  CANCEL_DOWNLOAD: 'torrent:cancel',
  RETRY_DOWNLOAD: 'torrent:retry',
  REMOVE_DOWNLOAD: 'torrent:remove',
  BULK_ACTION: 'torrent:bulk-action',
  PAUSE_ALL: 'torrent:pause-all',
  RESUME_ALL: 'torrent:resume-all',

  OPEN_FILE: 'fs:open-file',
  OPEN_FOLDER: 'fs:open-folder',
  SELECT_DIRECTORY: 'fs:select-directory',
  GET_DISK_SPACE: 'fs:get-disk-space',
  READ_CLIPBOARD: 'system:read-clipboard',
  COPY_TEXT: 'system:copy-text',

  GET_SETTINGS: 'settings:get',
  UPDATE_SETTINGS: 'settings:update',
  CLEAR_HISTORY: 'settings:clear-history',
  OPEN_APP_DATA_DIR: 'settings:open-app-data',
  GET_APP_INFO: 'app:get-info',

  IS_WINDOW_MAXIMIZED: 'window:is-maximized',

  EVENT_DOWNLOADS_UPDATED: 'event:downloads-updated',
  EVENT_OPEN_MAGNET_URI: 'event:open-magnet-uri',
  EVENT_WINDOW_MAXIMIZED: 'event:window-maximized',
} as const;

export const DEFAULT_WINDOW_WIDTH = 1440;
export const DEFAULT_WINDOW_HEIGHT = 900;
export const MIN_WINDOW_WIDTH = 1000;
export const MIN_WINDOW_HEIGHT = 650;

export const DEFAULT_HTTP_PORT = 45872;
export const DEFAULT_TORRENT_PORT = 6881;
export const METADATA_TIMEOUT_MS = 45_000;

export const TITLE_BAR_HEIGHT = 44;
