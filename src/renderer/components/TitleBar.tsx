import React from 'react';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useAppStore } from '@renderer/store/useAppStore';
import { formatSpeed } from '@shared/format';

export const TitleBar: React.FC = () => {
  const sidebarCollapsed = useAppStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const activeCount = useAppStore((s) => s.stats.activeCount);
  const totalDownloadSpeed = useAppStore((s) => s.stats.totalDownloadSpeed);

  return (
    <header
      className="app-drag flex h-[44px] w-full shrink-0 items-center justify-between border-b border-line-subtle bg-bg-sidebar pl-3 pr-[148px]"
      role="banner"
    >
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={toggleSidebar}
          className="app-no-drag flex h-7 w-7 items-center justify-center rounded-[6px] text-ink-secondary transition-colors duration-150 hover:bg-bg-hover hover:text-ink-primary"
          title={sidebarCollapsed ? 'Expand sidebar (Ctrl+B)' : 'Collapse sidebar (Ctrl+B)'}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
        </button>

        <span className="text-[13px] font-medium tracking-[-0.01em] text-ink-secondary">
          MagnetFlow
        </span>
      </div>

      <div className="flex items-center gap-4 text-[12px] text-ink-muted">
        {activeCount > 0 && (
          <span className="font-mono tabular-nums text-ink-secondary">
            {activeCount} active · ↓ {formatSpeed(totalDownloadSpeed)}
          </span>
        )}
      </div>
    </header>
  );
};
