import React from 'react';
import { formatBytes, formatSpeed } from '@shared/format';
import { useAppStore } from '@renderer/store/useAppStore';

export const StatusBar: React.FC = () => {
  const stats = useAppStore((s) => s.stats);
  const diskSpace = useAppStore((s) => s.diskSpace);

  return (
    <footer
      className="flex h-[30px] w-full shrink-0 items-center justify-between border-t border-line-subtle bg-bg-sidebar px-3.5 text-[12px] text-ink-secondary"
      role="status"
    >
      {/* Left: Network & Active Count */}
      <div className="flex items-center gap-3">
        <span className="inline-flex items-center gap-1.5">
          <span
            className={`h-[7px] w-[7px] rounded-full ${
              stats.networkOnline ? 'bg-semantic-success' : 'bg-semantic-error'
            }`}
          />
          <span>{stats.networkOnline ? 'Online' : 'Offline'}</span>
        </span>

        <span className="h-3 w-[1px] bg-line-default" />

        <span className="font-mono tabular-nums">
          {stats.activeCount} active
          {stats.seedingCount > 0 ? ` (${stats.seedingCount} seeding)` : ''}
        </span>

        {stats.httpServerRunning && (
          <>
            <span className="h-3 w-[1px] bg-line-default" />
            <span className="font-mono tabular-nums text-ink-muted">
              HTTP 127.0.0.1:{stats.httpServerPort}
            </span>
          </>
        )}
      </div>

      {/* Right: Transfer Speeds & Storage */}
      <div className="flex items-center gap-3 font-mono tabular-nums">
        <span className="text-ink-primary">
          <span className="text-brand-bright mr-1">↓</span>
          {formatSpeed(stats.totalDownloadSpeed)}
        </span>

        <span className="h-3 w-[1px] bg-line-default" />

        <span className="text-ink-secondary">
          <span className="text-brand-cyan mr-1">↑</span>
          {formatSpeed(stats.totalUploadSpeed)}
        </span>

        {diskSpace && (
          <>
            <span className="h-3 w-[1px] bg-line-default" />
            <span className="text-ink-muted">
              Free: <span className="text-ink-secondary">{formatBytes(diskSpace.freeBytes)}</span>
            </span>
          </>
        )}
      </div>
    </footer>
  );
};
