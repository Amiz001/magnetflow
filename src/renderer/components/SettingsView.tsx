import React, { useState } from 'react';
import { FolderOpen, Trash2 } from 'lucide-react';
import type { AppSettings, SeedingBehavior } from '@shared/types';
import { useAppStore } from '@renderer/store/useAppStore';

type SettingsTab = 'general' | 'downloads' | 'appearance' | 'advanced' | 'about';

const SETTINGS_TABS: Array<{ id: SettingsTab; label: string }> = [
  { id: 'general', label: 'General' },
  { id: 'downloads', label: 'Downloads' },
  { id: 'appearance', label: 'Appearance' },
  { id: 'advanced', label: 'Advanced' },
  { id: 'about', label: 'About' },
];

interface ToggleRowProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({ label, description, checked, onChange }) => (
  <div className="flex items-center justify-between gap-6 py-3.5">
    <div className="min-w-0">
      <div className="text-[14.5px] font-medium text-ink-primary">{label}</div>
      {description && <div className="mt-0.5 text-[13px] text-ink-muted">{description}</div>}
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative h-[22px] w-[40px] shrink-0 rounded-full transition-colors duration-150 ${
        checked ? 'bg-brand-primary' : 'bg-bg-elevated border border-line-default'
      }`}
    >
      <span
        className={`block h-[16px] w-[16px] rounded-full bg-ink-onBrand transition-transform duration-150 ${
          checked ? 'translate-x-[21px]' : 'translate-x-[2px]'
        }`}
      />
    </button>
  </div>
);

export const SettingsView: React.FC = () => {
  const settings = useAppStore((s) => s.settings);
  const setSettings = useAppStore((s) => s.setSettings);
  const setDiskSpace = useAppStore((s) => s.setDiskSpace);
  const appInfo = useAppStore((s) => s.appInfo);
  const pushToast = useAppStore((s) => s.pushToast);
  const openConfirmDialog = useAppStore((s) => s.openConfirmDialog);

  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [saving, setSaving] = useState(false);

  if (!settings) {
    return (
      <div className="flex flex-1 items-center justify-center text-ink-muted">
        Loading settings...
      </div>
    );
  }

  const update = async (partial: Partial<AppSettings>, feedback?: string) => {
    setSaving(true);
    const res = await window.magnetflow.updateSettings(partial);
    setSaving(false);

    if (res.ok && res.data) {
      setSettings(res.data);
      if (partial.defaultDownloadDir) {
        const diskRes = await window.magnetflow.getDiskSpace(res.data.defaultDownloadDir);
        if (diskRes.ok && diskRes.data) setDiskSpace(diskRes.data);
      }
      if (feedback) pushToast('success', feedback);
    } else {
      pushToast('error', res.error ?? 'Failed to save settings.');
    }
  };

  const handleBrowseDefaultDir = async () => {
    const res = await window.magnetflow.selectDirectory(settings.defaultDownloadDir);
    if (res.ok && res.data) {
      await update({ defaultDownloadDir: res.data }, 'Default download location updated.');
    }
  };

  const handleClearHistory = (
    scope: 'completed' | 'failed' | 'all_inactive',
    label: string
  ) => {
    openConfirmDialog({
      title: `Clear ${label}`,
      description:
        'Remove these entries from MagnetFlow history? Files already saved on your disk will not be deleted.',
      confirmLabel: 'Clear History',
      onConfirm: async () => {
        const res = await window.magnetflow.clearHistory(scope);
        if (res.ok) {
          pushToast('success', `Cleared ${res.data ?? 0} item(s) from history.`);
        } else {
          pushToast('error', res.error ?? 'Failed to clear history.');
        }
      },
    });
  };

  const handleOpenAppData = async () => {
    const res = await window.magnetflow.openAppDataDir();
    if (!res.ok) pushToast('error', res.error ?? 'Unable to open application data directory.');
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-bg-main">
      {/* Header + Section Tabs */}
      <div className="shrink-0 border-b border-line-subtle px-8 pt-6">
        <div className="flex items-center justify-between">
          <h1 className="text-[32px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink-primary">
            Settings
          </h1>
          {saving && <span className="text-[12.5px] text-ink-muted">Saving...</span>}
        </div>

        <div className="mt-5 flex items-center gap-6" role="tablist">
          {SETTINGS_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`relative pb-3 text-[14.5px] font-medium transition-colors ${
                  active ? 'text-ink-primary' : 'text-ink-muted hover:text-ink-secondary'
                }`}
              >
                {tab.label}
                {active && (
                  <span className="absolute right-0 bottom-0 left-0 h-[2px] bg-brand-bright" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto px-8 py-6">
        <div className="max-w-[720px]">
          {activeTab === 'general' && (
            <div className="divide-y divide-line-subtle">
              <div className="pb-5">
                <label
                  htmlFor="default-dir-input"
                  className="block text-[14.5px] font-medium text-ink-primary"
                >
                  Default download location
                </label>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    id="default-dir-input"
                    type="text"
                    readOnly
                    value={settings.defaultDownloadDir}
                    className="h-9 flex-1 rounded-[6px] border border-line-default bg-bg-secondary px-3 font-mono text-[13px] text-ink-secondary"
                  />
                  <button
                    type="button"
                    onClick={handleBrowseDefaultDir}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-line-default bg-bg-secondary px-3.5 text-[14px] font-medium text-ink-primary hover:bg-bg-hover"
                  >
                    <FolderOpen size={15} className="text-ink-secondary" />
                    <span>Change</span>
                  </button>
                </div>
              </div>

              <ToggleRow
                label="Launch on Windows startup"
                description="Automatically start MagnetFlow when signing into Windows."
                checked={settings.launchOnStartup}
                onChange={(v) => update({ launchOnStartup: v })}
              />

              <ToggleRow
                label="Minimize to system tray"
                description="Hide the window from the taskbar when minimized."
                checked={settings.minimizeToTray}
                onChange={(v) => update({ minimizeToTray: v })}
              />

              <ToggleRow
                label="Close window to system tray"
                description="Keep MagnetFlow running in the background when clicking the close button."
                checked={settings.closeToTray}
                onChange={(v) => update({ closeToTray: v })}
              />

              <ToggleRow
                label="Desktop notifications"
                description="Show native Windows notifications when downloads finish or fail."
                checked={settings.desktopNotifications}
                onChange={(v) => update({ desktopNotifications: v })}
              />

              <ToggleRow
                label="Restore window size and position"
                description="Remember window dimensions and screen location across restarts."
                checked={settings.restoreWindowBounds}
                onChange={(v) => update({ restoreWindowBounds: v })}
              />
            </div>
          )}

          {activeTab === 'downloads' && (
            <div className="divide-y divide-line-subtle">
              <div className="flex items-center justify-between gap-6 py-4">
                <div>
                  <label
                    htmlFor="max-simultaneous"
                    className="block text-[14.5px] font-medium text-ink-primary"
                  >
                    Maximum simultaneous downloads
                  </label>
                  <div className="mt-0.5 text-[13px] text-ink-muted">
                    Additional downloads wait in the queue until a slot opens.
                  </div>
                </div>
                <input
                  id="max-simultaneous"
                  type="number"
                  min={1}
                  max={20}
                  value={settings.maxSimultaneousDownloads}
                  onChange={(e) =>
                    update({ maxSimultaneousDownloads: Number(e.target.value) || 1 })
                  }
                  className="h-9 w-[96px] rounded-[6px] border border-line-default bg-bg-secondary px-3 text-right font-mono text-[14px] tabular-nums text-ink-primary focus:border-line-focus focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between gap-6 py-4">
                <div>
                  <label
                    htmlFor="dl-limit"
                    className="block text-[14.5px] font-medium text-ink-primary"
                  >
                    Download speed limit (KB/s)
                  </label>
                  <div className="mt-0.5 text-[13px] text-ink-muted">
                    Set to 0 for unlimited download speed.
                  </div>
                </div>
                <input
                  id="dl-limit"
                  type="number"
                  min={0}
                  step={128}
                  value={settings.downloadSpeedLimitKbps}
                  onChange={(e) =>
                    update({ downloadSpeedLimitKbps: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="h-9 w-[128px] rounded-[6px] border border-line-default bg-bg-secondary px-3 text-right font-mono text-[14px] tabular-nums text-ink-primary focus:border-line-focus focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between gap-6 py-4">
                <div>
                  <label
                    htmlFor="ul-limit"
                    className="block text-[14.5px] font-medium text-ink-primary"
                  >
                    Upload speed limit (KB/s)
                  </label>
                  <div className="mt-0.5 text-[13px] text-ink-muted">
                    Set to 0 for unlimited upload speed.
                  </div>
                </div>
                <input
                  id="ul-limit"
                  type="number"
                  min={0}
                  step={64}
                  value={settings.uploadSpeedLimitKbps}
                  onChange={(e) =>
                    update({ uploadSpeedLimitKbps: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="h-9 w-[128px] rounded-[6px] border border-line-default bg-bg-secondary px-3 text-right font-mono text-[14px] tabular-nums text-ink-primary focus:border-line-focus focus:outline-none"
                />
              </div>

              <ToggleRow
                label="Resume unfinished downloads on startup"
                description="Automatically continue incomplete transfers when MagnetFlow launches."
                checked={settings.resumeOnStartup}
                onChange={(v) => update({ resumeOnStartup: v })}
              />

              <div className="py-4 space-y-3">
                <div className="flex items-center justify-between gap-6">
                  <div>
                    <label
                      htmlFor="seeding-behavior"
                      className="block text-[14.5px] font-medium text-ink-primary"
                    >
                      Seeding behavior after completion
                    </label>
                    <div className="mt-0.5 text-[13px] text-ink-muted">
                      Control whether completed torrents continue sharing with peers.
                    </div>
                  </div>
                  <select
                    id="seeding-behavior"
                    value={settings.seedingBehavior}
                    onChange={(e) => update({ seedingBehavior: e.target.value as SeedingBehavior })}
                    className="h-9 rounded-[6px] border border-line-default bg-bg-secondary px-3 text-[14px] text-ink-primary focus:border-line-focus focus:outline-none"
                  >
                    <option value="stop">Stop immediately</option>
                    <option value="seed_ratio">Seed until target ratio</option>
                    <option value="seed_forever">Seed indefinitely</option>
                  </select>
                </div>

                {settings.seedingBehavior === 'seed_ratio' && (
                  <div className="flex items-center justify-between gap-6 pt-1">
                    <label htmlFor="seed-ratio" className="text-[13.5px] text-ink-secondary">
                      Target share ratio
                    </label>
                    <input
                      id="seed-ratio"
                      type="number"
                      min={0.1}
                      max={100}
                      step={0.1}
                      value={settings.seedRatioLimit}
                      onChange={(e) =>
                        update({ seedRatioLimit: Math.max(0.1, Number(e.target.value) || 1.0) })
                      }
                      className="h-9 w-[96px] rounded-[6px] border border-line-default bg-bg-secondary px-3 text-right font-mono text-[14px] tabular-nums text-ink-primary focus:border-line-focus focus:outline-none"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'appearance' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-[18px] font-semibold text-ink-primary">Theme</h2>
                <p className="mt-1 text-[13.5px] text-ink-muted">
                  Choose the window appearance and color surface palette.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => update({ theme: 'dark' })}
                  className={`flex flex-col items-start rounded-[6px] border p-4 text-left transition-colors ${
                    settings.theme === 'dark'
                      ? 'border-brand-bright bg-bg-active'
                      : 'border-line-default bg-bg-secondary hover:bg-bg-hover'
                  }`}
                >
                  <div className="text-[15px] font-medium text-ink-primary">Dark Navy</div>
                  <div className="mt-0.5 text-[13px] text-ink-muted">
                    Default MagnetFlow dark desktop theme.
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => update({ theme: 'light' })}
                  className={`flex flex-col items-start rounded-[6px] border p-4 text-left transition-colors ${
                    settings.theme === 'light'
                      ? 'border-brand-bright bg-bg-active'
                      : 'border-line-default bg-bg-secondary hover:bg-bg-hover'
                  }`}
                >
                  <div className="text-[15px] font-medium text-ink-primary">Light</div>
                  <div className="mt-0.5 text-[13px] text-ink-muted">
                    High-contrast light surface theme.
                  </div>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'advanced' && (
            <div className="divide-y divide-line-subtle">
              <ToggleRow
                label="Enable local HTTP download server"
                description="Serve completed files over localhost (127.0.0.1) with HTTP range request support."
                checked={settings.httpServerEnabled}
                onChange={(v) =>
                  update({ httpServerEnabled: v }, v ? 'Local HTTP server enabled.' : 'Local HTTP server stopped.')
                }
              />

              <div className="flex items-center justify-between gap-6 py-4">
                <div>
                  <label
                    htmlFor="http-port"
                    className="block text-[14.5px] font-medium text-ink-primary"
                  >
                    Local HTTP server port
                  </label>
                  <div className="mt-0.5 text-[13px] text-ink-muted">
                    Bound strictly to 127.0.0.1. Range: 1024–65535.
                  </div>
                </div>
                <input
                  id="http-port"
                  type="number"
                  min={1024}
                  max={65535}
                  disabled={!settings.httpServerEnabled}
                  value={settings.httpServerPort}
                  onChange={(e) =>
                    update({ httpServerPort: Number(e.target.value) || 45872 })
                  }
                  className="h-9 w-[112px] rounded-[6px] border border-line-default bg-bg-secondary px-3 text-right font-mono text-[14px] tabular-nums text-ink-primary focus:border-line-focus focus:outline-none disabled:opacity-45"
                />
              </div>

              <div className="flex items-center justify-between gap-6 py-4">
                <div>
                  <label
                    htmlFor="bt-port"
                    className="block text-[14.5px] font-medium text-ink-primary"
                  >
                    BitTorrent listening port
                  </label>
                  <div className="mt-0.5 text-[13px] text-ink-muted">
                    Set to 0 for automatic port assignment. Applies on next launch.
                  </div>
                </div>
                <input
                  id="bt-port"
                  type="number"
                  min={0}
                  max={65535}
                  value={settings.listeningPort}
                  onChange={(e) => update({ listeningPort: Number(e.target.value) || 0 })}
                  className="h-9 w-[112px] rounded-[6px] border border-line-default bg-bg-secondary px-3 text-right font-mono text-[14px] tabular-nums text-ink-primary focus:border-line-focus focus:outline-none"
                />
              </div>

              <div className="py-4 space-y-3">
                <div>
                  <div className="text-[14.5px] font-medium text-ink-primary">
                    Download history management
                  </div>
                  <div className="mt-0.5 text-[13px] text-ink-muted">
                    Removes list entries without deleting downloaded files on disk.
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleClearHistory('completed', 'Completed Downloads')}
                    className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-line-default bg-bg-secondary px-3 text-[13px] font-medium text-ink-secondary hover:bg-bg-hover hover:text-ink-primary"
                  >
                    <Trash2 size={13} />
                    <span>Clear Completed</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleClearHistory('failed', 'Failed & Cancelled')}
                    className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-line-default bg-bg-secondary px-3 text-[13px] font-medium text-ink-secondary hover:bg-bg-hover hover:text-ink-primary"
                  >
                    <Trash2 size={13} />
                    <span>Clear Failed &amp; Cancelled</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleClearHistory('all_inactive', 'All Inactive History')}
                    className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-line-default bg-bg-secondary px-3 text-[13px] font-medium text-semantic-error hover:bg-bg-hover"
                  >
                    <Trash2 size={13} />
                    <span>Clear All Inactive</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-6 py-4">
                <div className="min-w-0">
                  <div className="text-[14.5px] font-medium text-ink-primary">
                    Application data
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[12.5px] text-ink-muted">
                    {appInfo?.userDataPath ?? '—'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleOpenAppData}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[6px] border border-line-default bg-bg-secondary px-3.5 text-[13.5px] font-medium text-ink-primary hover:bg-bg-hover"
                >
                  <FolderOpen size={14} className="text-ink-secondary" />
                  <span>Open Folder</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'about' && (
            <div className="space-y-6 pt-2">
              {/* Official Horizontal Logo — preserved aspect ratio, no decorative container */}
              <div
                className="inline-flex rounded-[6px]"
                style={{
                  backgroundColor: 'var(--logo-surface)',
                  padding: 'var(--logo-padding)',
                }}
              >
                <img
                  src="./logo.png"
                  alt="MagnetFlow"
                  draggable={false}
                  className="h-[46px] w-auto object-contain"
                />
              </div>

              <div className="space-y-1">
                <h2 className="text-[22px] font-semibold text-ink-primary">
                  {appInfo?.name ?? 'MagnetFlow'}
                </h2>
                <p className="text-[14.5px] text-ink-secondary">
                  Desktop magnet-link and BitTorrent download manager for Windows.
                </p>
              </div>

              <dl className="grid grid-cols-2 gap-x-8 gap-y-3 border-t border-line-subtle pt-5 text-[14px]">
                <div>
                  <dt className="text-[12.5px] text-ink-muted">Version</dt>
                  <dd className="mt-0.5 font-mono text-ink-primary">
                    {appInfo?.version ?? '1.0.0'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12.5px] text-ink-muted">Platform</dt>
                  <dd className="mt-0.5 font-mono text-ink-primary">
                    {appInfo ? `${appInfo.platform} (${appInfo.arch})` : 'win32 (x64)'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12.5px] text-ink-muted">Electron</dt>
                  <dd className="mt-0.5 font-mono text-ink-secondary">
                    {appInfo?.electronVersion ?? '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12.5px] text-ink-muted">Node.js</dt>
                  <dd className="mt-0.5 font-mono text-ink-secondary">
                    {appInfo?.nodeVersion ?? '—'}
                  </dd>
                </div>
              </dl>

              <p className="border-t border-line-subtle pt-5 text-[13px] leading-relaxed text-ink-muted">
                Designed for fast, reliable transfers of open-source software, Linux distributions,
                datasets, and legally distributable media with selective file downloads, queue
                management, and local HTTP range streaming.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
