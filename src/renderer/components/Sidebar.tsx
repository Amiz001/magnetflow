import React, { useMemo } from 'react';
import {
  AlertCircle,
  ArrowDownCircle,
  CheckCircle2,
  HardDrive,
  Layers,
  PauseCircle,
  Settings,
} from 'lucide-react';
import type { NavSection } from '@shared/types';
import { formatBytes } from '@shared/format';
import { useAppStore } from '@renderer/store/useAppStore';

interface NavItemConfig {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
}

const PRIMARY_NAV: NavItemConfig[] = [
  { id: 'all', label: 'All Downloads', icon: Layers },
  { id: 'downloading', label: 'Downloading', icon: ArrowDownCircle },
  { id: 'completed', label: 'Completed', icon: CheckCircle2 },
  { id: 'paused', label: 'Paused', icon: PauseCircle },
  { id: 'failed', label: 'Failed', icon: AlertCircle },
];

export const Sidebar: React.FC = () => {
  const activeSection = useAppStore((s) => s.activeSection);
  const setActiveSection = useAppStore((s) => s.setActiveSection);
  const collapsed = useAppStore((s) => s.sidebarCollapsed);
  const downloads = useAppStore((s) => s.downloads);
  const diskSpace = useAppStore((s) => s.diskSpace);

  const counts = useMemo(() => {
    let downloading = 0;
    let completed = 0;
    let paused = 0;
    let failed = 0;

    for (const d of downloads) {
      if (d.status === 'downloading' || d.status === 'metadata' || d.status === 'queued') {
        downloading++;
      } else if (d.status === 'completed' || d.status === 'seeding') {
        completed++;
      } else if (d.status === 'paused') {
        paused++;
      } else if (d.status === 'failed' || d.status === 'cancelled') {
        failed++;
      }
    }

    return {
      all: downloads.length,
      downloading,
      completed,
      paused,
      failed,
    };
  }, [downloads]);

  const usedPercent =
    diskSpace && diskSpace.totalBytes > 0
      ? Math.min(100, Math.round((diskSpace.usedBytes / diskSpace.totalBytes) * 100))
      : 0;

  return (
    <aside
      className={`flex h-full shrink-0 flex-col border-r border-line-subtle bg-bg-sidebar transition-[width] duration-150 ${
        collapsed ? 'w-[64px]' : 'w-[232px]'
      }`}
      aria-label="Primary navigation"
    >
      {/* Brand Header — Official Horizontal Logo (no card/container) */}
      <div
        className={`flex items-center border-b border-line-subtle ${
          collapsed ? 'justify-center px-2 py-4' : 'px-4 py-4'
        }`}
      >
        {collapsed ? (
          <span
            className="text-[16px] font-semibold tracking-tight text-brand-bright"
            title="MagnetFlow"
          >
            MF
          </span>
        ) : (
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
              className="h-[34px] w-auto object-contain"
            />
          </div>
        )}
      </div>

      {/* Navigation Items */}
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 py-3">
        {PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          const count = counts[item.id as keyof typeof counts];

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              title={collapsed ? `${item.label} (${count})` : undefined}
              className={`group relative flex w-full items-center rounded-[6px] transition-colors duration-150 ${
                collapsed ? 'justify-center px-0 py-2.5' : 'justify-between px-3 py-2'
              } ${
                isActive
                  ? 'bg-bg-active text-ink-primary'
                  : 'text-ink-secondary hover:bg-bg-hover hover:text-ink-primary'
              }`}
            >
              {isActive && (
                <span className="absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded-r bg-brand-bright" />
              )}
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  size={17}
                  strokeWidth={1.75}
                  className={
                    isActive
                      ? 'text-brand-soft shrink-0'
                      : 'text-ink-muted group-hover:text-ink-secondary shrink-0'
                  }
                />
                {!collapsed && (
                  <span className="truncate text-[14px] font-medium">{item.label}</span>
                )}
              </span>

              {!collapsed && (
                <span
                  className={`font-mono text-[13px] tabular-nums ${
                    isActive ? 'text-brand-soft' : 'text-ink-muted'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}

        <div className="my-3 border-t border-line-subtle" />

        <button
          type="button"
          onClick={() => setActiveSection('settings')}
          title={collapsed ? 'Settings' : undefined}
          className={`group relative flex w-full items-center rounded-[6px] transition-colors duration-150 ${
            collapsed ? 'justify-center px-0 py-2.5' : 'gap-2.5 px-3 py-2'
          } ${
            activeSection === 'settings'
              ? 'bg-bg-active text-ink-primary'
              : 'text-ink-secondary hover:bg-bg-hover hover:text-ink-primary'
          }`}
        >
          {activeSection === 'settings' && (
            <span className="absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded-r bg-brand-bright" />
          )}
          <Settings
            size={17}
            strokeWidth={1.75}
            className={
              activeSection === 'settings'
                ? 'text-brand-soft shrink-0'
                : 'text-ink-muted group-hover:text-ink-secondary shrink-0'
            }
          />
          {!collapsed && <span className="text-[14px] font-medium">Settings</span>}
        </button>
      </nav>

      {/* Minimal Storage Indicator */}
      <div className="border-t border-line-subtle px-3.5 py-3">
        {collapsed ? (
          <div
            className="flex flex-col items-center gap-1.5"
            title={
              diskSpace
                ? `${formatBytes(diskSpace.freeBytes)} free of ${formatBytes(diskSpace.totalBytes)}`
                : 'Storage'
            }
          >
            <HardDrive size={16} className="text-ink-muted" />
            <div className="h-[3px] w-8 overflow-hidden rounded-full bg-bg-elevated">
              <div
                className="h-full bg-brand-primary"
                style={{ width: `${usedPercent}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-ink-muted">Storage</span>
              <span className="font-mono tabular-nums text-ink-secondary">
                {diskSpace ? `${formatBytes(diskSpace.freeBytes)} free` : '—'}
              </span>
            </div>
            <div className="h-[3px] w-full overflow-hidden rounded-full bg-bg-elevated">
              <div
                className="h-full bg-brand-primary"
                style={{ width: `${usedPercent}%` }}
              />
            </div>
            {diskSpace && (
              <div className="flex items-center justify-between text-[12px] text-ink-muted font-mono tabular-nums">
                <span>{usedPercent}% used</span>
                <span>{formatBytes(diskSpace.totalBytes)}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
