import { Notification, nativeImage } from 'electron';
import { getIconPngPath } from './paths';
import { storeService } from './storeService';

class NotificationService {
  private onFocusCallback: (() => void) | null = null;

  setFocusHandler(cb: () => void): void {
    this.onFocusCallback = cb;
  }

  private show(title: string, body: string): void {
    const settings = storeService.getSettings();
    if (!settings.desktopNotifications) return;
    if (!Notification.isSupported()) return;

    const iconPath = getIconPngPath();
    const icon = nativeImage.createFromPath(iconPath);

    const notification = new Notification({
      title,
      body,
      icon: icon.isEmpty() ? undefined : icon,
      silent: false,
    });

    notification.on('click', () => {
      this.onFocusCallback?.();
    });

    notification.show();
  }

  notifyCompleted(name: string): void {
    this.show('Download completed', name);
  }

  notifyFailed(name: string, reason: string): void {
    this.show('Download failed', `${name} — ${reason}`);
  }
}

export const notificationService = new NotificationService();
