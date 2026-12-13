import React, { useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FolderOpen,
  Link2,
  Pause,
  Play,
  RotateCcw,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type { DownloadItem } from '@shared/types';
import {
  formatBytes,
  formatEta,
  formatPercent,
  formatRelativeDate,
  formatSpeed,
} from '@shared/format';
import { useAppStore } from '@renderer/store/useAppStore';
import { FileTypeIcon } from './FileTypeIcon';
import { StatusIndicator } from './StatusIndicator';

interface DetailsPanelProps {
  item: DownloadItem;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onRetry: (id: string) => void;
  onCancel: (item: DownloadItem) => void;
  onRemove: (item: DownloadItem) => void;
  onOpenFile: (downloadId: string, fileIndex?: number) => void;
  onOpenFolder: (downloadId: string) => void;
}

export const DetailsPanel: React.FC<DetailsPanelProps> = ({
  item,
  onPause,
  onResume,
  onRetry,
  onCancel,
  onRemove,
  onOpenFile,
  onOpenFolder,
}) => {
  const width = useAppStore((s) => s.detailsPanelWidth);
  const setWidth = useAppStore((s) => s.setDetailsPanelWidth);
  const setDetailsPanelOpen = useAppStore((s) => s.setDetailsPanelOpen);
  const pushToast = useAppStore((s) => s.pushToast);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const draggingRef = useRef(false);

  const handleCopy = async (text: string, key: string, label: string) => {
    const res = await window.magnetflow.copyText(text);
    if (res.ok) {
      setCopiedKey(key);
      pushToast('success', `${label} copied to clipboard.`);
      setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr));
      }, 1800);
    }
  };

  const handleResizeMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    draggingRef.current = true;
    const startX = e.clientX;
    const startWidth = width;

    const onMove = (moveEvent: MouseEvent) => {
      if (!draggingRef.current) return;
      const delta = startX - moveEvent.clientX;
      setWidth(startWidth + delta);
    };

    const onUp = () => {
      draggingRef.current = false;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const canPause =
    item.status === 'downloading' ||
    item.status === 'queued' ||
    item.status === 'metadata' ||
    item.status === 'seeding';
  const canResume = item.status === 'paused' || item.status === 'cancelled';
  const canRetry = item.status === 'failed';
  const canCancel =
    item.status === 'downloading' ||
    item.status === 'queued' ||
    item.status === 'paused' ||
    item.status === 'seeding';

  const completedHttpFiles = item.files.filter((f) => f.selected && f.httpUrl);

  return (
    <aside
      style={{ width: `${width}px` }}
      className="relative flex h-full shrink-0 flex-col border-l border-line-subtle bg-bg-secondary"
      aria-label="Download details"
    >
      {/* Left Resize Handle */}
      <div
        onMouseDown={handleResizeMouseDown}
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize details panel"
        className="absolute -left-[3px] top-0 bottom-0 z-20 w-[6px] cursor-col-resize transition-colors hover:bg-brand-primary/60"
      />

      {/* Panel Header */}
      <div className="flex items-start justify-between gap-3 border-b border-line-subtle px-5 py-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <StatusIndicator status={item.status} />
            <span className="text-[12px] text-ink-muted">·</span>
            <span className="text-[12px] text-ink-muted">{formatRelativeDate(item.addedAt)}</span>
          </div>
          <h2
            className="mt-1.5 break-words text-[18px] font-semibold leading-snug text-ink-primary"
            title={item.name}
          >
            {item.name}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setDetailsPanelOpen(false)}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-ink-muted transition-colors hover:bg-bg-hover hover:text-ink-primary"
          title="Close details (Esc)"
          aria-label="Close details panel"
        >
          <X size={16} />
        </button>
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
        {/* Error Banner if Failed */}
        {item.status === 'failed' && item.error && (
          <div className="rounded-[6px] border border-semantic-error/40 bg-semantic-error/10 px-3.5 py-2.5 text-[13px] text-semantic-error">
            {item.error}
          </div>
        )}

        {/* Primary Action Strip */}
        <div className="flex flex-wrap items-center gap-2">
          {canPause && (
            <button
              type="button"
              onClick={() => onPause(item.id)}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-line-default bg-bg-elevated px-3 text-[13px] font-medium text-ink-primary hover:bg-bg-hover"
            >
              <Pause size={14} />
              <span>Pause</span>
            </button>
          )}
          {canResume && (
            <button
              type="button"
              onClick={() => onResume(item.id)}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] bg-brand-primary px-3 text-[13px] font-medium text-ink-onBrand hover:bg-brand-hover"
            >
              <Play size={14} />
              <span>Resume</span>
            </button>
          )}
          {canRetry && (
            <button
              type="button"
              onClick={() => onRetry(item.id)}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] bg-brand-primary px-3 text-[13px] font-medium text-ink-onBrand hover:bg-brand-hover"
            >
              <RotateCcw size={14} />
              <span>Retry</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenFolder(item.id)}
            className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-line-default bg-bg-elevated px-3 text-[13px] font-medium text-ink-secondary hover:bg-bg-hover hover:text-ink-primary"
          >
            <FolderOpen size={14} />
            <span>Open Folder</span>
          </button>
          {canCancel && (
            <button
              type="button"
              onClick={() => onCancel(item)}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-line-default bg-bg-elevated px-3 text-[13px] font-medium text-ink-secondary hover:bg-bg-hover hover:text-ink-primary"
            >
              <XCircle size={14} />
              <span>Cancel</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onRemove(item)}
            className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-line-default bg-bg-elevated px-3 text-[13px] font-medium text-semantic-error hover:bg-bg-hover"
          >
            <Trash2 size={14} />
            <span>Remove</span>
          </button>
        </div>

        {/* Transfer Progress & Key Numbers */}
        <section className="space-y-3 border-t border-line-subtle pt-4">
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-[26px] font-semibold leading-none tabular-nums text-ink-primary">
              {formatPercent(item.progress)}
            </span>
            <span className="font-mono text-[13px] tabular-nums text-ink-secondary">
              {formatBytes(item.downloaded)} / {formatBytes(item.selectedSize || item.totalSize)}
            </span>
          </div>

          <div className="h-[6px] w-full overflow-hidden rounded-full bg-bg-elevated">
            <div
              className={`h-full rounded-full ${
                item.status === 'completed'
                  ? 'bg-semantic-success'
                  : item.status === 'failed'
                    ? 'bg-semantic-error'
                    : item.status === 'paused'
                      ? 'bg-semantic-warning'
                      : 'bg-brand-bright'
              }`}
              style={{ width: `${Math.max(0, Math.min(100, item.progress * 100))}%` }}
            />
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2">
            <div>
              <div className="text-[12px] text-ink-muted">Download Speed</div>
              <div className="mt-0.5 font-mono text-[20px] font-medium tabular-nums text-ink-primary">
                {formatSpeed(item.downloadSpeed)}
              </div>
            </div>
            <div>
              <div className="text-[12px] text-ink-muted">Upload Speed</div>
              <div className="mt-0.5 font-mono text-[20px] font-medium tabular-nums text-ink-secondary">
                {formatSpeed(item.uploadSpeed)}
              </div>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-2 text-[13px]">
            <div>
              <dt className="text-[12px] text-ink-muted">Connected Peers</dt>
              <dd className="font-mono tabular-nums text-ink-primary">{item.peers}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-ink-muted">Estimated Time</dt>
              <dd className="font-mono tabular-nums text-ink-primary">
                {item.status === 'downloading' ? formatEta(item.eta) : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-ink-muted">Uploaded</dt>
              <dd className="font-mono tabular-nums text-ink-secondary">
                {formatBytes(item.uploaded)} (ratio {item.ratio.toFixed(2)})
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-ink-muted">Total Torrent Size</dt>
              <dd className="font-mono tabular-nums text-ink-secondary">
                {formatBytes(item.totalSize)}
              </dd>
            </div>
          </dl>
        </section>

        {/* Files Section */}
        <section className="space-y-2.5 border-t border-line-subtle pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-ink-primary">
              Files ({item.files.filter((f) => f.selected).length}/{item.files.length})
            </h3>
          </div>

          <div className="divide-y divide-line-subtle">
            {item.files.map((file) => (
              <div
                key={file.index}
                className={`py-2.5 ${file.selected ? '' : 'opacity-45'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <FileTypeIcon name={file.name} size={15} className="text-ink-muted shrink-0" />
                    <span
                      className="truncate text-[13.5px] font-medium text-ink-primary"
                      title={file.path}
                    >
                      {file.name}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {file.selected && file.progress >= 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() => onOpenFile(item.id, file.index)}
                          className="flex h-6 w-6 items-center justify-center rounded-[4px] text-ink-secondary hover:bg-bg-hover hover:text-ink-primary"
                          title="Open file"
                          aria-label={`Open ${file.name}`}
                        >
                          <ExternalLink size={13} />
                        </button>
                        {file.httpUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(file.httpUrl!, `http-${file.index}`, 'HTTP download link')
                            }
                            className="flex h-6 w-6 items-center justify-center rounded-[4px] text-brand-soft hover:bg-bg-hover hover:text-ink-primary"
                            title="Copy local HTTP download link"
                            aria-label={`Copy HTTP link for ${file.name}`}
                          >
                            {copiedKey === `http-${file.index}` ? (
                              <Check size={13} className="text-semantic-success" />
                            ) : (
                              <Link2 size={13} />
                            )}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className="mt-1.5 flex items-center gap-2">
                  <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-bg-elevated">
                    <div
                      className={`h-full ${
                        file.progress >= 1 ? 'bg-semantic-success' : 'bg-brand-primary'
                      }`}
                      style={{ width: `${Math.round(file.progress * 100)}%` }}
                    />
                  </div>
                  <span className="font-mono text-[12px] tabular-nums text-ink-muted">
                    {file.selected
                      ? `${formatPercent(file.progress)} · ${formatBytes(file.length)}`
                      : `Skipped · ${formatBytes(file.length)}`}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Local HTTP Links Section (for completed files) */}
        {completedHttpFiles.length > 0 && (
          <section className="space-y-2 border-t border-line-subtle pt-4">
            <h3 className="text-[14px] font-semibold text-ink-primary">Local HTTP Download Links</h3>
            <div className="space-y-2">
              {completedHttpFiles.map((file) => (
                <div
                  key={file.index}
                  className="flex items-center gap-2 rounded-[6px] border border-line-subtle bg-bg-main px-2.5 py-1.5"
                >
                  <code className="flex-1 truncate font-mono text-[12px] text-brand-soft select-text">
                    {file.httpUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(file.httpUrl!, `http-box-${file.index}`, 'HTTP download link')
                    }
                    className="inline-flex h-6 shrink-0 items-center gap-1 rounded-[4px] bg-bg-elevated px-2 text-[12px] font-medium text-ink-secondary hover:bg-bg-hover hover:text-ink-primary"
                  >
                    {copiedKey === `http-box-${file.index}` ? (
                      <>
                        <Check size={12} className="text-semantic-success" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy size={12} />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Technical Metadata: Destination, Hash, Trackers */}
        <section className="space-y-3 border-t border-line-subtle pt-4 text-[13px]">
          <h3 className="text-[14px] font-semibold text-ink-primary">Details</h3>

          <div>
            <div className="text-[12px] text-ink-muted">Destination</div>
            <div className="mt-0.5 break-all font-mono text-[12.5px] text-ink-secondary select-text">
              {item.destination}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <span className="text-[12px] text-ink-muted">Info Hash</span>
              <button
                type="button"
                onClick={() => handleCopy(item.infoHash, 'hash', 'Info hash')}
                className="inline-flex items-center gap-1 text-[12px] text-brand-soft hover:text-ink-primary"
              >
                {copiedKey === 'hash' ? <Check size={12} /> : <Copy size={12} />}
                <span>{copiedKey === 'hash' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <div className="mt-0.5 break-all font-mono text-[12.5px] text-ink-secondary select-text">
              {item.infoHash}
            </div>
          </div>

          {item.magnetUri && (
            <div>
              <button
                type="button"
                onClick={() => handleCopy(item.magnetUri, 'magnet', 'Magnet URI')}
                className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-brand-soft hover:text-ink-primary"
              >
                {copiedKey === 'magnet' ? <Check size={13} /> : <Copy size={13} />}
                <span>{copiedKey === 'magnet' ? 'Magnet link copied' : 'Copy magnet URI'}</span>
              </button>
            </div>
          )}

          {item.trackers.length > 0 && (
            <div>
              <div className="text-[12px] text-ink-muted">
                Trackers ({item.trackers.length})
              </div>
              <ul className="mt-1 max-h-[120px] space-y-1 overflow-y-auto font-mono text-[12px] text-ink-muted">
                {item.trackers.map((tracker) => (
                  <li key={tracker} className="truncate select-text" title={tracker}>
                    {tracker}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </aside>
  );
};
