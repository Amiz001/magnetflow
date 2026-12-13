import React from 'react';
import {
  ArrowDownUp,
  ClipboardPaste,
  FilePlus2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type { NavSection, SortField } from '@shared/types';
import { useAppStore } from '@renderer/store/useAppStore';

const SECTION_HEADINGS: Record<NavSection, string> = {
  all: 'All Downloads',
  downloading: 'Downloading',
  completed: 'Completed',
  paused: 'Paused',
  failed: 'Failed',
  settings: 'Settings',
};

const SORT_OPTIONS: Array<{ value: SortField; label: string }> = [
  { value: 'addedAt', label: 'Date Added' },
  { value: 'name', label: 'Name' },
  { value: 'totalSize', label: 'Size' },
  { value: 'progress', label: 'Progress' },
  { value: 'downloadSpeed', label: 'Speed' },
  { value: 'status', label: 'Status' },
];

interface ToolbarProps {
  magnetInputRef: React.RefObject<HTMLInputElement | null>;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onInspectMagnet: (uri: string) => void;
  onImportTorrent: () => void;
  onBulkAction: (action: 'pause' | 'resume' | 'cancel' | 'retry' | 'remove') => void;
  filteredCount: number;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  magnetInputRef,
  searchInputRef,
  onInspectMagnet,
  onImportTorrent,
  onBulkAction,
  filteredCount,
}) => {
  const activeSection = useAppStore((s) => s.activeSection);
  const magnetInput = useAppStore((s) => s.magnetInput);
  const setMagnetInput = useAppStore((s) => s.setMagnetInput);
  const inspectingMetadata = useAppStore((s) => s.inspectingMetadata);
  const searchQuery = useAppStore((s) => s.searchQuery);
  const setSearchQuery = useAppStore((s) => s.setSearchQuery);
  const sortField = useAppStore((s) => s.sortField);
  const sortDirection = useAppStore((s) => s.sortDirection);
  const setSort = useAppStore((s) => s.setSort);
  const selectedIds = useAppStore((s) => s.selectedIds);
  const clearSelection = useAppStore((s) => s.clearSelection);
  const downloads = useAppStore((s) => s.downloads);
  const pushToast = useAppStore((s) => s.pushToast);

  const hasActiveDownloads = downloads.some(
    (d) => d.status === 'downloading' || d.status === 'queued' || d.status === 'seeding'
  );
  const hasPausedDownloads = downloads.some((d) => d.status === 'paused');

  const handleSubmitMagnet = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = magnetInput.trim();
    if (!trimmed) {
      magnetInputRef.current?.focus();
      return;
    }
    onInspectMagnet(trimmed);
  };

  const handlePaste = async () => {
    const text = await window.magnetflow.readClipboard();
    if (!text) {
      pushToast('info', 'Clipboard is empty.');
      return;
    }
    setMagnetInput(text);
    magnetInputRef.current?.focus();
  };

  const handlePauseAll = async () => {
    const res = await window.magnetflow.pauseAll();
    if (!res.ok) pushToast('error', res.error ?? 'Failed to pause downloads.');
  };

  const handleResumeAll = async () => {
    const res = await window.magnetflow.resumeAll();
    if (!res.ok) pushToast('error', res.error ?? 'Failed to resume downloads.');
  };

  return (
    <div className="shrink-0 border-b border-line-subtle bg-bg-main px-6 pt-5 pb-4">
      {/* Row 1: Page Heading + Global Controls */}
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-[32px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink-primary">
          {SECTION_HEADINGS[activeSection]}
        </h1>

        <div className="flex items-center gap-2">
          {hasActiveDownloads && (
            <button
              type="button"
              onClick={handlePauseAll}
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-line-default bg-bg-secondary px-3 text-[14px] font-medium text-ink-secondary transition-colors duration-150 hover:bg-bg-hover hover:text-ink-primary"
            >
              <Pause size={15} />
              <span>Pause All</span>
            </button>
          )}

          {hasPausedDownloads && (
            <button
              type="button"
              onClick={handleResumeAll}
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-line-default bg-bg-secondary px-3 text-[14px] font-medium text-ink-secondary transition-colors duration-150 hover:bg-bg-hover hover:text-ink-primary"
            >
              <Play size={15} />
              <span>Resume All</span>
            </button>
          )}

          <button
            type="button"
            onClick={onImportTorrent}
            disabled={inspectingMetadata}
            className="inline-flex h-9 items-center gap-2 rounded-[6px] border border-line-default bg-bg-secondary px-3.5 text-[14px] font-medium text-ink-primary transition-colors duration-150 hover:bg-bg-hover disabled:opacity-50"
          >
            <FilePlus2 size={16} className="text-ink-secondary" />
            <span>Import Torrent</span>
          </button>
        </div>
      </div>

      {/* Row 2: Magnet URL Input Bar */}
      <form onSubmit={handleSubmitMagnet} className="mt-4 flex items-center gap-2">
        <div className="relative flex flex-1 items-center">
          <input
            ref={magnetInputRef}
            type="text"
            value={magnetInput}
            onChange={(e) => setMagnetInput(e.target.value)}
            placeholder="Paste magnet link (magnet:?xt=urn:btih:...) or drop a .torrent file"
            aria-label="Magnet URL"
            className="h-10 w-full rounded-[6px] border border-line-default bg-bg-secondary pl-3.5 pr-[96px] font-mono text-[13.5px] text-ink-primary placeholder:font-sans placeholder:text-ink-muted transition-colors duration-150 focus:border-line-focus focus:outline-none"
          />

          <div className="absolute right-1.5 flex items-center gap-1">
            {magnetInput && (
              <button
                type="button"
                onClick={() => setMagnetInput('')}
                className="flex h-7 w-7 items-center justify-center rounded-[4px] text-ink-muted hover:bg-bg-hover hover:text-ink-primary"
                aria-label="Clear magnet input"
              >
                <X size={14} />
              </button>
            )}
            <button
              type="button"
              onClick={handlePaste}
              className="inline-flex h-7 items-center gap-1.5 rounded-[4px] bg-bg-elevated px-2.5 text-[12.5px] font-medium text-ink-secondary transition-colors hover:bg-bg-hover hover:text-ink-primary"
              title="Paste from clipboard"
            >
              <ClipboardPaste size={13} />
              <span>Paste</span>
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={inspectingMetadata || !magnetInput.trim()}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-[6px] bg-brand-primary px-4 text-[14px] font-medium text-ink-onBrand transition-colors duration-150 hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Plus size={16} />
          <span>{inspectingMetadata ? 'Fetching...' : 'Add Download'}</span>
        </button>
      </form>

      {/* Row 3: Search, Sort & Bulk Actions */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        {selectedIds.length > 1 ? (
          <div className="flex items-center gap-2">
            <span className="font-mono text-[13px] font-medium tabular-nums text-brand-soft">
              {selectedIds.length} selected
            </span>
            <span className="h-3.5 w-[1px] bg-line-default" />
            <button
              type="button"
              onClick={() => onBulkAction('resume')}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-line-default bg-bg-secondary px-2.5 text-[13px] font-medium text-ink-primary hover:bg-bg-hover"
            >
              <Play size={13} />
              <span>Resume</span>
            </button>
            <button
              type="button"
              onClick={() => onBulkAction('pause')}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-line-default bg-bg-secondary px-2.5 text-[13px] font-medium text-ink-primary hover:bg-bg-hover"
            >
              <Pause size={13} />
              <span>Pause</span>
            </button>
            <button
              type="button"
              onClick={() => onBulkAction('retry')}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-line-default bg-bg-secondary px-2.5 text-[13px] font-medium text-ink-primary hover:bg-bg-hover"
            >
              <RotateCcw size={13} />
              <span>Retry</span>
            </button>
            <button
              type="button"
              onClick={() => onBulkAction('cancel')}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-line-default bg-bg-secondary px-2.5 text-[13px] font-medium text-ink-secondary hover:bg-bg-hover hover:text-ink-primary"
            >
              <XCircle size={13} />
              <span>Cancel</span>
            </button>
            <button
              type="button"
              onClick={() => onBulkAction('remove')}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-line-default bg-bg-secondary px-2.5 text-[13px] font-medium text-semantic-error hover:bg-bg-hover"
            >
              <Trash2 size={13} />
              <span>Remove</span>
            </button>
            <button
              type="button"
              onClick={clearSelection}
              className="ml-1 text-[13px] text-ink-muted hover:text-ink-primary"
            >
              Clear
            </button>
          </div>
        ) : (
          <div className="relative w-full max-w-[320px]">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
            />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter downloads (Ctrl+K)"
              aria-label="Filter downloads"
              className="h-8 w-full rounded-[6px] border border-line-subtle bg-bg-secondary pl-8 pr-7 text-[13.5px] text-ink-primary placeholder:text-ink-muted focus:border-line-focus focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-primary"
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>
        )}

        <div className="flex items-center gap-2">
          <span className="text-[12.5px] text-ink-muted font-mono tabular-nums">
            {filteredCount} {filteredCount === 1 ? 'item' : 'items'}
          </span>

          <span className="h-3.5 w-[1px] bg-line-subtle" />

          <label className="sr-only" htmlFor="sort-field-select">
            Sort downloads
          </label>
          <select
            id="sort-field-select"
            value={sortField}
            onChange={(e) => setSort(e.target.value as SortField)}
            className="h-8 rounded-[6px] border border-line-subtle bg-bg-secondary px-2.5 text-[13px] text-ink-secondary focus:border-line-focus focus:outline-none"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                Sort: {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setSort(sortField, sortDirection === 'asc' ? 'desc' : 'asc')}
            className="inline-flex h-8 items-center gap-1 rounded-[6px] border border-line-subtle bg-bg-secondary px-2.5 text-[12.5px] text-ink-secondary hover:bg-bg-hover hover:text-ink-primary"
            title={sortDirection === 'asc' ? 'Ascending' : 'Descending'}
          >
            <ArrowDownUp size={13} />
            <span className="uppercase font-mono">{sortDirection}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
