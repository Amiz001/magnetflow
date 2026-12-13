import { BrowserWindow, screen, shell } from 'electron';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_WINDOW_HEIGHT,
  DEFAULT_WINDOW_WIDTH,
  IPC_CHANNELS,
  MIN_WINDOW_HEIGHT,
  MIN_WINDOW_WIDTH,
  TITLE_BAR_HEIGHT,
} from '@shared/constants';
import type { AppSettings, WindowBounds } from '@shared/types';
import { storeService } from './storeService';
import { getIconIcoPath } from './paths';

const TITLE_BAR_COLORS = {
  dark: {
    background: '#080C18',
    overlayBg: '#0B1020',
    symbolColor: '#A0ACC2',
  },
  light: {
    background: '#F4F6FA',
    overlayBg: '#EAEFF7',
    symbolColor: '#334155',
  },
} as const;

class WindowManager {
  private mainWindow: BrowserWindow | null = null;
  private isQuitting = false;
  private saveBoundsTimer: ReturnType<typeof setTimeout> | null = null;

  getMainWindow(): BrowserWindow | null {
    return this.mainWindow;
  }

  setQuitting(quitting: boolean): void {
    this.isQuitting = quitting;
  }

  createMainWindow(): BrowserWindow {
    const settings = storeService.getSettings();
    const themeColors = TITLE_BAR_COLORS[settings.theme] ?? TITLE_BAR_COLORS.dark;
    const bounds = this.resolveSafeBounds(settings);

    const preloadPath = path.join(__dirname_safe(), 'preload.cjs');

    const win = new BrowserWindow({
      width: bounds.width,
      height: bounds.height,
      x: bounds.x,
      y: bounds.y,
      minWidth: MIN_WINDOW_WIDTH,
      minHeight: MIN_WINDOW_HEIGHT,
      show: false,
      backgroundColor: themeColors.background,
      icon: getIconIcoPath(),
      title: 'MagnetFlow',
      autoHideMenuBar: true,
      titleBarStyle: 'hidden',
      titleBarOverlay: {
        color: themeColors.overlayBg,
        symbolColor: themeColors.symbolColor,
        height: TITLE_BAR_HEIGHT,
      },
      webPreferences: {
        preload: preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        spellcheck: false,
      },
    });

    // Remove default Electron menu completely
    win.setMenu(null);

    // Prevent navigation away from app or opening external windows directly
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (url.startsWith('http://127.0.0.1:')) {
        shell.openExternal(url).catch(() => {});
      }
      return { action: 'deny' };
    });

    win.webContents.on('will-navigate', (event, url) => {
      const devUrl = process.env.VITE_DEV_SERVER_URL;
      if (devUrl && url.startsWith(devUrl)) return;
      event.preventDefault();
    });

    win.once('ready-to-show', () => {
      if (settings.restoreWindowBounds && bounds.isMaximized) {
        win.maximize();
      }
      win.show();
      win.focus();
    });

    win.on('maximize', () => {
      win.webContents.send(IPC_CHANNELS.EVENT_WINDOW_MAXIMIZED, true);
      this.scheduleSaveBounds(win);
    });

    win.on('unmaximize', () => {
      win.webContents.send(IPC_CHANNELS.EVENT_WINDOW_MAXIMIZED, false);
      this.scheduleSaveBounds(win);
    });

    win.on('resize', () => this.scheduleSaveBounds(win));
    win.on('move', () => this.scheduleSaveBounds(win));

    win.on('minimize', () => {
      const currentSettings = storeService.getSettings();
      if (currentSettings.minimizeToTray) {
        win.hide();
      }
    });

    win.on('close', (event) => {
      if (this.isQuitting) {
        this.saveBoundsNow(win);
        return;
      }

      const currentSettings = storeService.getSettings();
      if (currentSettings.closeToTray) {
        event.preventDefault();
        this.saveBoundsNow(win);
        win.hide();
        return;
      }

      this.saveBoundsNow(win);
    });

    win.on('closed', () => {
      this.mainWindow = null;
    });

    const devUrl = process.env.VITE_DEV_SERVER_URL;
    if (devUrl) {
      win.loadURL(devUrl);
    } else {
      win.loadFile(path.join(__dirname_safe(), '..', 'dist', 'index.html'));
    }

    this.mainWindow = win;
    return win;
  }

  showAndFocus(): void {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) {
      this.createMainWindow();
      return;
    }
    if (this.mainWindow.isMinimized()) {
      this.mainWindow.restore();
    }
    if (!this.mainWindow.isVisible()) {
      this.mainWindow.show();
    }
    this.mainWindow.focus();
  }

  applyTheme(theme: AppSettings['theme']): void {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) return;
    const colors = TITLE_BAR_COLORS[theme] ?? TITLE_BAR_COLORS.dark;
    this.mainWindow.setBackgroundColor(colors.background);
    if (typeof this.mainWindow.setTitleBarOverlay === 'function') {
      this.mainWindow.setTitleBarOverlay({
        color: colors.overlayBg,
        symbolColor: colors.symbolColor,
        height: TITLE_BAR_HEIGHT,
      });
    }
  }

  private resolveSafeBounds(settings: AppSettings): WindowBounds {
    if (!settings.restoreWindowBounds) {
      return {
        width: DEFAULT_WINDOW_WIDTH,
        height: DEFAULT_WINDOW_HEIGHT,
        isMaximized: false,
      };
    }

    const saved = storeService.getWindowBounds();
    const width = Math.max(MIN_WINDOW_WIDTH, saved.width || DEFAULT_WINDOW_WIDTH);
    const height = Math.max(MIN_WINDOW_HEIGHT, saved.height || DEFAULT_WINDOW_HEIGHT);

    if (typeof saved.x === 'number' && typeof saved.y === 'number') {
      const displays = screen.getAllDisplays();
      const visible = displays.some((display) => {
        const wa = display.workArea;
        return (
          saved.x! < wa.x + wa.width - 80 &&
          saved.x! + width > wa.x + 80 &&
          saved.y! < wa.y + wa.height - 80 &&
          saved.y! + height > wa.y + 80
        );
      });

      if (visible) {
        return {
          x: saved.x,
          y: saved.y,
          width,
          height,
          isMaximized: Boolean(saved.isMaximized),
        };
      }
    }

    return {
      width,
      height,
      isMaximized: Boolean(saved.isMaximized),
    };
  }

  private scheduleSaveBounds(win: BrowserWindow): void {
    if (this.saveBoundsTimer) clearTimeout(this.saveBoundsTimer);
    this.saveBoundsTimer = setTimeout(() => {
      this.saveBoundsTimer = null;
      this.saveBoundsNow(win);
    }, 400);
  }

  private saveBoundsNow(win: BrowserWindow): void {
    if (win.isDestroyed()) return;
    const isMaximized = win.isMaximized();
    const normalBounds = isMaximized ? win.getNormalBounds() : win.getBounds();
    storeService.saveWindowBounds({
      x: normalBounds.x,
      y: normalBounds.y,
      width: normalBounds.width,
      height: normalBounds.height,
      isMaximized,
    });
  }
}

function __dirname_safe(): string {
  return path.dirname(fileURLToPath(import.meta.url));
}

export const windowManager = new WindowManager();
