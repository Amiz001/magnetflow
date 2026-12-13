import React from 'react';
import {
  FolderOpen,
  MoreHorizontal,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { DownloadItem, SortField } from '@shared/types';
import { formatBytes, formatEta, formatPercent, formatSpeed } from '@shared/format';
import { useAppStore } from '@renderer/store/useAppStore';
import { FileTypeIcon } from './FileTypeIcon';
import { StatusIndicator } from './StatusIndicator';

interface DownloadTableProps {
  items: DownloadItem[];
  onAction: (
    action: 'pause' | 'resume' | 'retry' | 'openFolder' | 'openFile',
    item: DownloadItem
  ) => void;
}

export const DownloadTable: React.FC<DownloadTableProps> = ({ items, onAction }) => {
  const selectedIds = useAppStore((s) => s.selectedIds);
  const focusedId = useAppStore((s) => s.focusedId);
  const sortField = useAppStore((s) => s.sortField);
  const sortDirection = useAppStore((s) => s.sortDirection);
  const setSort = useAppStore((s) => s.setSort);
  const selectSingle = useAppStore((s) => s.selectSingle);
  const toggleSelect = useAppStore((s) => s.toggleSelect);
  const selectRange = useAppStore((s) => s.selectRange);
  const selectAll = useAppStore((s) => s.selectAll);
  const clearSelection = useAppStore((s) => s.clearSelection);
  const openContextMenu = useAppStore((s) => s.openContextMenu);
  const activeSection = useAppStore((s) => s.activeSection);
  const searchQuery = useAppStore((s) => s.searchQuery);

  const orderedIds = items.map((i) => i.id);
  const allSelected = items.length > 0 && items.every((i) => selectedIds.includes(i.id));
  const someSelected = !allSelected && items.some((i) => selectedIds.includes(i.id));

  const handleHeaderCheckbox = () => {
    if (allSelected) {
      clearSelection();
    } else {
      selectAll(orderedIds);
    }
  };

  const handleRowClick = (e: React.MouseEvent, item: DownloadItem) => {
    if (e.shiftKey) {
      selectRange(orderedIds, item.id);
    } else if (e.ctrlKey || e.metaKey) {
      toggleSelect(item.id);
    } else {
      selectSingle(item.id, true);
    }
  };

  const handleRowContextMenu = (e: React.MouseEvent, item: DownloadItem) => {
    e.preventDefault();
    if (!selectedIds.includes(item.id)) {
      selectSingle(item.id, false);
    }
    openContextMenu({
      x: e.clientX,
      y: e.clientY,
      downloadId: item.id,
    });
  };

  const renderSortIndicator = (field: SortField) => {
    if (sortField !== field) return null;
    return <span className="ml-1 text-brand-soft">{sortDirection === 'asc' ? '↑' : '↓'}</span>;
  };

  if (items.length === 0) {
    const emptyMessage = searchQuery
      ? `No downloads match "${searchQuery}".`
      : activeSection === 'all'
        ? 'No downloads yet. Paste a magnet link above or import a .torrent file to begin.'
        : `No ${activeSection} downloads.`;

    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
        <p className="text-[15px] text-ink-secondary">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto">
      <table className="w-full min-w-[780px] border-collapse text-left">
        <thead className="sticky top-0 z-10 border-b border-line-subtle bg-bg-main">
          <tr className="h-[38px] text-[12.5px] font-medium text-ink-muted">
            <th className="w-[42px] pl-5 pr-2">
              <input
                type="checkbox"
                checked={allSelected}
                ref={(el) => {
                  if (el) el.indeterminate = someSelected;
                }}
                onChange={handleHeaderCheckbox}
                aria-label="Select all downloads"
                className="h-3.5 w-3.5 cursor-pointer rounded-[3px] border-line-default bg-bg-secondary accent-brand-primary"
              />
            </th>
            <th className="py-2 pr-4">
              <button
                type="button"
                onClick={() => setSort('name')}
                className="inline-flex items-center hover:text-ink-primary"
              >
                Name{renderSortIndicator('name')}
              </button>
            </th>
            <th className="w-[120px] py-2 pr-4 text-right">
              <button
                type="button"
                onClick={() => setSort('totalSize')}
                className="inline-flex items-center hover:text-ink-primary"
              >
                Size{renderSortIndicator('totalSize')}
              </button>
            </th>
            <th className="w-[170px] py-2 pr-4">
              <button
                type="button"
                onClick={() => setSort('progress')}
                className="inline-flex items-center hover:text-ink-primary"
              >
                Progress{renderSortIndicator('progress')}
              </button>
            </th>
            <th className="w-[130px] py-2 pr-4 text-right">
              <button
                type="button"
                onClick={() => setSort('downloadSpeed')}
                className="inline-flex items-center hover:text-ink-primary"
              >
                Speed{renderSortIndicator('downloadSpeed')}
              </button>
            </th>
            <th className="w-[70px] py-2 pr-4 text-right">Peers</th>
            <th className="w-[82px] py-2 pr-4 text-right">ETA</th>
            <th className="w-[116px] py-2 pr-4">
              <button
                type="button"
                onClick={() => setSort('status')}
                className="inline-flex items-center hover:text-ink-primary"
              >
                Status{renderSortIndicator('status')}
              </button>
            </th>
            <th className="w-[96px] py-2 pl-2 pr-5 text-right">Actions</th>
          </tr>
        </thead>

        <tbody className="divide-y divide-line-subtle">
          {items.map((item) => {
            const isSelected = selectedIds.includes(item.id);
            const isFocused = focusedId === item.id;
            const selectedFilesCount = item.files.filter((f) => f.selected).length;

            const progressBarColor =
              item.status === 'completed'
                ? 'bg-semantic-success'
                : item.status === 'failed'
                  ? 'bg-semantic-error'
                  : item.status === 'paused'
                    ? 'bg-semantic-warning'
                    : item.status === 'seeding'
                      ? 'bg-brand-cyan'
                      : 'bg-brand-bright';

            const canPause =
              item.status === 'downloading' ||
              item.status === 'queued' ||
              item.status === 'metadata' ||
              item.status === 'seeding';
            const canResume = item.status === 'paused' || item.status === 'cancelled';
            const canRetry = item.status === 'failed';
            const isDone = item.status === 'completed' || item.status === 'seeding';

            return (
              <tr
                key={item.id}
                onClick={(e) => handleRowClick(e, item)}
                onDoubleClick={() => {
                  if (isDone) {
                    onAction('openFolder', item);
                  } else {
                    selectSingle(item.id, true);
                  }
                }}
                onContextMenu={(e) => handleRowContextMenu(e, item)}
                data-selected={isSelected}
                className={`group h-[60px] cursor-pointer transition-colors duration-150 ${
                  isSelected
                    ? 'bg-bg-active'
                    : 'bg-bg-main hover:bg-bg-hover'
                } ${isFocused ? 'ring-1 ring-inset ring-brand-primary/40' : ''}`}
              >
                {/* Checkbox */}
                <td
                  className="pl-5 pr-2"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleSelect(item.id);
                  }}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => {}}
                    aria-label={`Select ${item.name}`}
                    className="h-3.5 w-3.5 cursor-pointer rounded-[3px] border-line-default bg-bg-secondary accent-brand-primary"
                  />
                </td>

                {/* Name & File Icon */}
                <td className="max-w-[320px] py-2.5 pr-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <FileTypeIcon
                      name={item.name}
                      fileCount={item.files.length}
                      size={18}
                      className={isSelected ? 'text-brand-soft shrink-0' : 'text-ink-muted shrink-0'}
                    />
                    <div className="min-w-0 flex-1">
                      <div
                        className="truncate text-[15px] font-medium leading-snug text-ink-primary"
                        title={item.name}
                      >
                        {item.name}
                      </div>
                      <div className="truncate text-[12px] text-ink-muted">
                        {item.status === 'failed' && item.error ? (
                          <span className="text-semantic-error">{item.error}</span>
                        ) : (
                          <span>
                            {selectedFilesCount > 1
                              ? `${selectedFilesCount} files`
                              : item.files[0]?.name && item.files[0].name !== item.name
                                ? item.files[0].name
                                : item.destination}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </td>

                {/* Size */}
                <td className="py-2.5 pr-4 text-right font-mono text-[13px] tabular-nums text-ink-secondary whitespace-nowrap">
                  <div>{formatBytes(item.selectedSize || item.totalSize)}</div>
                  {item.downloaded > 0 && item.progress < 1 && (
                    <div className="text-[12px] text-ink-muted">
                      {formatBytes(item.downloaded)}
                    </div>
                  )}
                </td>

                {/* Progress */}
                <td className="py-2.5 pr-4">
                  <div className="flex items-center gap-2.5">
                    <div className="h-[5px] flex-1 overflow-hidden rounded-full bg-bg-elevated">
                      <div
                        className={`h-full rounded-full ${progressBarColor}`}
                        style={{ width: `${Math.max(0, Math.min(100, item.progress * 100))}%` }}
                      />
                    </div>
                    <span className="w-[46px] text-right font-mono text-[12.5px] tabular-nums text-ink-secondary">
                      {formatPercent(item.progress)}
                    </span>
                  </div>
                </td>

                {/* Speed */}
                <td className="py-2.5 pr-4 text-right font-mono text-[13px] tabular-nums whitespace-nowrap">
                  {item.downloadSpeed > 0 ? (
                    <div className="text-ink-primary">↓ {formatSpeed(item.downloadSpeed)}</div>
                  ) : (
                    <div className="text-ink-muted">—</div>
                  )}
                  {item.uploadSpeed > 0 && (
                    <div className="text-[12px] text-brand-cyan">
                      ↑ {formatSpeed(item.uploadSpeed)}
                    </div>
                  )}
                </td>

                {/* Peers */}
                <td className="py-2.5 pr-4 text-right font-mono text-[13px] tabular-nums text-ink-secondary">
                  {item.status === 'downloading' || item.status === 'seeding' ? item.peers : '—'}
                </td>

                {/* ETA */}
                <td className="py-2.5 pr-4 text-right font-mono text-[13px] tabular-nums text-ink-secondary whitespace-nowrap">
                  {item.status === 'downloading' ? formatEta(item.eta) : '—'}
                </td>

                {/* Status */}
                <td className="py-2.5 pr-4 whitespace-nowrap">
                  <StatusIndicator status={item.status} />
                </td>

                {/* Contextual Inline Actions */}
                <td
                  className="py-2.5 pl-2 pr-5 text-right whitespace-nowrap"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="inline-flex items-center justify-end gap-1">
                    {canPause && (
                      <button
                        type="button"
                        onClick={() => onAction('pause', item)}
                        className="flex h-7 w-7 items-center justify-center rounded-[5px] text-ink-secondary transition-colors hover:bg-bg-elevated hover:text-ink-primary"
                        title="Pause"
                        aria-label={`Pause ${item.name}`}
                      >
                        <Pause size={15} />
                      </button>
                    )}

                    {canResume && (
                      <button
                        type="button"
                        onClick={() => onAction('resume', item)}
                        className="flex h-7 w-7 items-center justify-center rounded-[5px] text-brand-soft transition-colors hover:bg-bg-elevated hover:text-ink-primary"
                        title="Resume"
                        aria-label={`Resume ${item.name}`}
                      >
                        <Play size={15} />
                      </button>
                    )}

                    {canRetry && (
                      <button
                        type="button"
                        onClick={() => onAction('retry', item)}
                        className="flex h-7 w-7 items-center justify-center rounded-[5px] text-semantic-warning transition-colors hover:bg-bg-elevated hover:text-ink-primary"
                        title="Retry"
                        aria-label={`Retry ${item.name}`}
                      >
                        <RotateCcw size={15} />
                      </button>
                    )}

                    {isDone && (
                      <button
                        type="button"
                        onClick={() => onAction('openFolder', item)}
                        className="flex h-7 w-7 items-center justify-center rounded-[5px] text-ink-secondary transition-colors hover:bg-bg-elevated hover:text-ink-primary"
                        title="Open containing folder"
                        aria-label={`Open folder for ${item.name}`}
                      >
                        <FolderOpen size={15} />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        openContextMenu({
                          x: rect.right,
                          y: rect.bottom + 4,
                          downloadId: item.id,
                        });
                      }}
                      className="flex h-7 w-7 items-center justify-center rounded-[5px] text-ink-muted transition-colors hover:bg-bg-elevated hover:text-ink-primary"
                      title="More actions"
                      aria-label={`More actions for ${item.name}`}
                    >
                      <MoreHorizontal size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
