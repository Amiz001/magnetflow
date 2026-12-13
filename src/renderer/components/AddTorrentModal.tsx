import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, FolderOpen, Loader2, X } from 'lucide-react';
import type { DiskSpaceInfo } from '@shared/types';
import { formatBytes } from '@shared/format';
import { useAppStore } from '@renderer/store/useAppStore';
import { FileTypeIcon } from './FileTypeIcon';

export const AddTorrentModal: React.FC = () => {
  const inspectingMetadata = useAppStore((s) => s.inspectingMetadata);
  const inspectError = useAppStore((s) => s.inspectError);
  const activePreview = useAppStore((s) => s.activePreview);
  const settings = useAppStore((s) => s.settings);
  const setActivePreview = useAppStore((s) => s.setActivePreview);
  const setInspectingMetadata = useAppStore((s) => s.setInspectingMetadata);
  const setMagnetInput = useAppStore((s) => s.setMagnetInput);
  const pushToast = useAppStore((s) => s.pushToast);

  const [destination, setDestination] = useState('');
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(new Set());
  const [destDisk, setDestDisk] = useState<DiskSpaceInfo | null>(null);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  useEffect(() => {
    if (activePreview) {
      setDestination(settings?.defaultDownloadDir ?? '');
      setSelectedIndices(new Set(activePreview.files.map((f) => f.index)));
      setStartError(null);
      setStarting(false);
    }
  }, [activePreview, settings?.defaultDownloadDir]);

  useEffect(() => {
    if (!destination) return;
    let active = true;
    window.magnetflow.getDiskSpace(destination).then((res) => {
      if (active && res.ok && res.data) {
        setDestDisk(res.data);
      }
    });
    return () => {
      active = false;
    };
  }, [destination]);

  const selectedSize = useMemo(() => {
    if (!activePreview) return 0;
    return activePreview.files
      .filter((f) => selectedIndices.has(f.index))
      .reduce((sum, f) => sum + f.length, 0);
  }, [activePreview, selectedIndices]);

  const insufficientSpace = Boolean(destDisk && selectedSize > destDisk.freeBytes);

  const handleClose = useCallback(() => {
    if (activePreview) {
      window.magnetflow.cancelPreview(activePreview.previewId).catch(() => {});
    }
    setActivePreview(null);
    setInspectingMetadata(false, null);
    setStartError(null);
  }, [activePreview, setActivePreview, setInspectingMetadata]);

  useEffect(() => {
    if (!inspectingMetadata && !activePreview && !inspectError) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !starting) {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspectingMetadata, activePreview, inspectError, starting, handleClose]);

  if (!inspectingMetadata && !activePreview && !inspectError) {
    return null;
  }

  const handleBrowse = async () => {
    const res = await window.magnetflow.selectDirectory(destination);
    if (res.ok && res.data) {
      setDestination(res.data);
    }
  };

  const toggleFile = (index: number) => {
    setSelectedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const selectAllFiles = () => {
    if (!activePreview) return;
    setSelectedIndices(new Set(activePreview.files.map((f) => f.index)));
  };

  const deselectAllFiles = () => {
    setSelectedIndices(new Set());
  };

  const handleStart = async () => {
    if (!activePreview) return;
    setStarting(true);
    setStartError(null);

    const res = await window.magnetflow.startDownload({
      previewId: activePreview.previewId,
      destination,
      selectedFileIndices: Array.from(selectedIndices),
    });

    if (res.ok) {
      setActivePreview(null);
      setMagnetInput('');
      pushToast('success', `Added "${activePreview.name}" to downloads.`);
    } else {
      setStartError(res.error ?? 'Failed to start download.');
    }
    setStarting(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay-backdrop)] p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-torrent-title"
    >
      <div className="floating-surface flex max-h-[82vh] w-full max-w-[680px] flex-col rounded-[8px] bg-bg-elevated">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line-subtle px-5 py-4">
          <h2 id="add-torrent-title" className="text-[20px] font-semibold text-ink-primary">
            {inspectingMetadata
              ? 'Retrieving Metadata'
              : inspectError
                ? 'Unable to Load Torrent'
                : 'Add Download'}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            className="flex h-7 w-7 items-center justify-center rounded-[6px] text-ink-muted hover:bg-bg-hover hover:text-ink-primary"
            aria-label="Close modal"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        {inspectingMetadata ? (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
            <Loader2 size={26} className="animate-spin text-brand-bright" />
            <div className="text-[15px] font-medium text-ink-primary">
              Connecting to peers and fetching torrent metadata...
            </div>
            <div className="text-[13px] text-ink-muted">
              Files and sizes will appear once metadata is received.
            </div>
          </div>
        ) : inspectError ? (
          <div className="space-y-4 px-5 py-6">
            <div className="flex items-start gap-3 rounded-[6px] border border-semantic-error/40 bg-semantic-error/10 p-3.5 text-[14px] text-semantic-error">
              <AlertTriangle size={18} className="mt-0.5 shrink-0" />
              <span>{inspectError}</span>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleClose}
                className="h-9 rounded-[6px] border border-line-default bg-bg-secondary px-4 text-[14px] font-medium text-ink-primary hover:bg-bg-hover"
              >
                Close
              </button>
            </div>
          </div>
        ) : activePreview ? (
          <>
            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {/* Torrent Title & Hash */}
              <div>
                <div className="text-[16px] font-semibold text-ink-primary break-words">
                  {activePreview.name}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-3 font-mono text-[12px] text-ink-muted">
                  <span>{activePreview.infoHash}</span>
                  <span>·</span>
                  <span>{activePreview.files.length} files</span>
                  <span>·</span>
                  <span>{formatBytes(activePreview.totalSize)} total</span>
                </div>
              </div>

              {activePreview.isDuplicate && (
                <div className="flex items-start gap-2.5 rounded-[6px] border border-semantic-warning/40 bg-semantic-warning/10 px-3.5 py-2.5 text-[13px] text-semantic-warning">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                  <span>This torrent is already present in your download list.</span>
                </div>
              )}

              {startError && (
                <div className="flex items-start gap-2.5 rounded-[6px] border border-semantic-error/40 bg-semantic-error/10 px-3.5 py-2.5 text-[13px] text-semantic-error">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                  <span>{startError}</span>
                </div>
              )}

              {/* Destination Folder */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[13px]">
                  <label htmlFor="dest-dir-input" className="font-medium text-ink-secondary">
                    Save to
                  </label>
                  {destDisk && (
                    <span
                      className={`font-mono text-[12px] tabular-nums ${
                        insufficientSpace ? 'text-semantic-error' : 'text-ink-muted'
                      }`}
                    >
                      {formatBytes(destDisk.freeBytes)} available
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id="dest-dir-input"
                    type="text"
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    className="h-9 flex-1 rounded-[6px] border border-line-default bg-bg-secondary px-3 font-mono text-[13px] text-ink-primary focus:border-line-focus focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleBrowse}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-line-default bg-bg-secondary px-3 text-[13.5px] font-medium text-ink-primary hover:bg-bg-hover"
                  >
                    <FolderOpen size={15} className="text-ink-secondary" />
                    <span>Browse</span>
                  </button>
                </div>
              </div>

              {/* File Selection Table */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-medium text-ink-secondary">
                    Select Files ({selectedIndices.size} of {activePreview.files.length})
                  </span>
                  <div className="flex items-center gap-3 text-[12.5px]">
                    <button
                      type="button"
                      onClick={selectAllFiles}
                      className="text-brand-soft hover:text-ink-primary"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={deselectAllFiles}
                      className="text-ink-muted hover:text-ink-primary"
                    >
                      Deselect All
                    </button>
                  </div>
                </div>

                <div className="max-h-[260px] overflow-y-auto rounded-[6px] border border-line-default bg-bg-secondary divide-y divide-line-subtle">
                  {activePreview.files.map((file) => {
                    const checked = selectedIndices.has(file.index);
                    return (
                      <label
                        key={file.index}
                        className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-bg-hover"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleFile(file.index)}
                          className="h-3.5 w-3.5 rounded-[3px] accent-brand-primary"
                        />
                        <FileTypeIcon name={file.name} size={15} className="text-ink-muted shrink-0" />
                        <span
                          className="flex-1 truncate text-[13.5px] text-ink-primary"
                          title={file.path}
                        >
                          {file.path}
                        </span>
                        <span className="shrink-0 font-mono text-[12.5px] tabular-nums text-ink-muted">
                          {formatBytes(file.length)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-line-subtle px-5 py-3.5">
              <div className="font-mono text-[13px] tabular-nums text-ink-secondary">
                Selected: <span className="text-ink-primary">{formatBytes(selectedSize)}</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={starting}
                  onClick={handleClose}
                  className="h-9 rounded-[6px] border border-line-default bg-bg-secondary px-4 text-[14px] font-medium text-ink-secondary hover:bg-bg-hover hover:text-ink-primary"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={
                    starting ||
                    selectedIndices.size === 0 ||
                    activePreview.isDuplicate ||
                    insufficientSpace ||
                    !destination.trim()
                  }
                  onClick={handleStart}
                  className="h-9 rounded-[6px] bg-brand-primary px-4 text-[14px] font-medium text-ink-onBrand transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {starting ? 'Starting...' : 'Start Download'}
                </button>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
};
