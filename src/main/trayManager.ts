import { Menu, Tray, nativeImage } from 'electron';
import type { GlobalStats } from '@shared/types';
import { formatSpeed } from '@shared/format';
import { getIconIcoPath, getIconPngPath } from './paths';

export interface TrayActions {
  onOpen: () => void;
  onPauseAll: () => void;
  onResumeAll: () => void;
  onQuit: () => void;
}

class TrayManager {
  private tray: Tray | null = null;
  private actions: TrayActions | null = null;
  private lastSpeedLabel = '';

  init(actions: TrayActions): void {
    this.actions = actions;
    if (this.tray) return;

    const iconPath = process.platform === 'win32' ? getIconIcoPath() : getIconPngPath();
    const icon = nativeImage.createFromPath(iconPath);
    this.tray = new Tray(icon);
    this.tray.setToolTip('MagnetFlow — Desktop Download Manager');

    this.tray.on('double-click', () => {
      this.actions?.onOpen();
    });

    this.tray.on('click', () => {
      this.actions?.onOpen();
    });

    this.rebuildMenu({
      totalDownloadSpeed: 0,
      totalUploadSpeed: 0,
      activeCount: 0,
      downloadingCount: 0,
      seedingCount: 0,
      networkOnline: true,
      httpServerRunning: false,
      httpServerPort: 0,
    });
  }

  updateStats(stats: GlobalStats): void {
    if (!this.tray) return;

    const speedLabel = `↓ ${formatSpeed(stats.totalDownloadSpeed)}  ↑ ${formatSpeed(stats.totalUploadSpeed)}`;
    const tooltip =
      stats.activeCount > 0
        ? `MagnetFlow — ${stats.activeCount} active (${speedLabel})`
        : 'MagnetFlow — Idle';

    this.tray.setToolTip(tooltip);

    if (speedLabel !== this.lastSpeedLabel) {
      this.lastSpeedLabel = speedLabel;
      this.rebuildMenu(stats);
    }
  }

  private rebuildMenu(stats: GlobalStats): void {
    if (!this.tray) return;

    const speedLabel = `Transfer: ↓ ${formatSpeed(stats.totalDownloadSpeed)}  ↑ ${formatSpeed(stats.totalUploadSpeed)}`;
    const activeLabel =
      stats.activeCount > 0
        ? `Active downloads: ${stats.activeCount}`
        : 'No active downloads';

    const menu = Menu.buildFromTemplate([
      {
        label: 'Open MagnetFlow',
        click: () => this.actions?.onOpen(),
      },
      { type: 'separator' },
      {
        label: speedLabel,
        enabled: false,
      },
      {
        label: activeLabel,
        enabled: false,
      },
      { type: 'separator' },
      {
        label: 'Pause All Downloads',
        click: () => this.actions?.onPauseAll(),
      },
      {
        label: 'Resume All Downloads',
        click: () => this.actions?.onResumeAll(),
      },
      { type: 'separator' },
      {
        label: 'Quit MagnetFlow',
        click: () => this.actions?.onQuit(),
      },
    ]);

    this.tray.setContextMenu(menu);
  }

  destroy(): void {
    if (this.tray) {
      this.tray.destroy();
      this.tray = null;
    }
  }
}

export const trayManager = new TrayManager();
