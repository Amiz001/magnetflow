import { app, net } from 'electron';
import { IPC_CHANNELS } from '@shared/constants';
import { isValidMagnetUri } from '@shared/format';
import { windowManager } from './windowManager';
import { trayManager } from './trayManager';
import { torrentEngine } from './torrentEngine';
import { httpServer } from './httpServer';
import { storeService } from './storeService';
import { notificationService } from './notificationService';
import { registerIpcHandlers } from './ipcHandlers';

// Ensure proper Windows AppUserModelId for notifications and taskbar grouping
if (process.platform === 'win32') {
  app.setAppUserModelId('com.magnetflow.desktop');
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
}

let pendingMagnetUri: string | null = extractMagnetArg(process.argv);
let isShuttingDown = false;

function extractMagnetArg(argv: string[]): string | null {
  for (const arg of argv) {
    if (isValidMagnetUri(arg)) {
      return arg;
    }
  }
  return null;
}

function dispatchMagnetToRenderer(magnetUri: string): void {
  const win = windowManager.getMainWindow();
  if (win && !win.isDestroyed() && !win.webContents.isLoading()) {
    win.webContents.send(IPC_CHANNELS.EVENT_OPEN_MAGNET_URI, magnetUri);
  } else {
    pendingMagnetUri = magnetUri;
  }
}

app.on('second-instance', (_event, argv) => {
  windowManager.showAndFocus();
  const magnet = extractMagnetArg(argv);
  if (magnet) {
    dispatchMagnetToRenderer(magnet);
  }
});

async function gracefulQuit(): Promise<void> {
  if (isShuttingDown) return;
  isShuttingDown = true;
  windowManager.setQuitting(true);

  try {
    await torrentEngine.shutdown();
  } catch (err) {
    console.error('Error shutting down torrent engine:', err);
  }

  try {
    await httpServer.stop();
  } catch (err) {
    console.error('Error stopping HTTP server:', err);
  }

  trayManager.destroy();
  app.quit();
}

if (gotSingleInstanceLock) {
  app.whenReady().then(async () => {
  const settings = storeService.getSettings();

  // Start local HTTP server if enabled
  if (settings.httpServerEnabled) {
    try {
      await httpServer.start(settings.httpServerPort);
    } catch (err) {
      console.error('Failed to start HTTP server on configured port, trying fallback:', err);
      try {
        await httpServer.start(0);
      } catch (fallbackErr) {
        console.error('Failed to start HTTP server:', fallbackErr);
      }
    }
  }

  notificationService.setFocusHandler(() => {
    windowManager.showAndFocus();
  });

  registerIpcHandlers();
  await torrentEngine.init();

  // Track network online status
  torrentEngine.setNetworkOnline(net.isOnline());
  const netInterval = setInterval(() => {
    torrentEngine.setNetworkOnline(net.isOnline());
  }, 5000);
  app.on('will-quit', () => clearInterval(netInterval));

  // Subscribe renderer & tray to torrent engine updates
  torrentEngine.subscribe((snapshot) => {
    trayManager.updateStats(snapshot.stats);
    const win = windowManager.getMainWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.send(IPC_CHANNELS.EVENT_DOWNLOADS_UPDATED, snapshot);
    }
  });

  trayManager.init({
    onOpen: () => windowManager.showAndFocus(),
    onPauseAll: () => {
      torrentEngine.pauseAll().catch(() => { });
    },
    onResumeAll: () => {
      torrentEngine.resumeAll().catch(() => { });
    },
    onQuit: () => {
      gracefulQuit().catch(() => app.exit(0));
    },
  });

  const win = windowManager.createMainWindow();
  win.webContents.once('did-finish-load', () => {
    if (pendingMagnetUri) {
      win.webContents.send(IPC_CHANNELS.EVENT_OPEN_MAGNET_URI, pendingMagnetUri);
      pendingMagnetUri = null;
    }
  });
  });
}

app.on('before-quit', (event) => {
  if (!isShuttingDown) {
    event.preventDefault();
    gracefulQuit().catch(() => app.exit(0));
  }
});

app.on('window-all-closed', () => {
  const settings = storeService.getSettings();
  if (!settings.closeToTray && !isShuttingDown) {
    gracefulQuit().catch(() => app.exit(0));
  }
});
