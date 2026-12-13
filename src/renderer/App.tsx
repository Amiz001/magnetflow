import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DownloadItem } from '@shared/types';
import { useAppStore } from './store/useAppStore';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { TitleBar } from './components/TitleBar';
import { Sidebar } from './components/Sidebar';
import { Toolbar } from './components/Toolbar';
import { DownloadTable } from './components/DownloadTable';
import { DetailsPanel } from './components/DetailsPanel';
import { StatusBar } from './components/StatusBar';
import { ContextMenu } from './components/ContextMenu';
import { ConfirmDialog } from './components/ConfirmDialog';
import { AddTorrentModal } from './components/AddTorrentModal';
import { SettingsView } from './components/SettingsView';
import { ToastContainer } from './components/ToastContainer';

export const App: React.FC = () => {
  const downloads = useAppStore((s) => s.downloads);
  const activeSection = useAppStore((s) => s.activeSection);
  const searchQuery = useAppStore((s) => s.searchQuery);
  const sortField = useAppStore((s) => s.sortField);
  const sortDirection = useAppStore((s) => s.sortDirection);
  const selectedIds = useAppStore((s) => s.selectedIds);
  const focusedId = useAppStore((s) => s.focusedId);
  const detailsPanelOpen = useAppStore((s) => s.detailsPanelOpen);
  const contextMenu = useAppStore((s) => s.contextMenu);

  const setSnapshot = useAppStore((s) => s.setSnapshot);
  const setSettings = useAppStore((s) => s.setSettings);
  const setDiskSpace = useAppStore((s) => s.setDiskSpace);
  const setAppInfo = useAppStore((s) => s.setAppInfo);
  const setInitialized = useAppStore((s) => s.setInitialized);
  const setInspectingMetadata = useAppStore((s) => s.setInspectingMetadata);
  const setActivePreview = useAppStore((s) => s.setActivePreview);
  const setActiveSection = useAppStore((s) => s.setActiveSection);
  const openContextMenu = useAppStore((s) => s.openContextMenu);
  const openConfirmDialog = useAppStore((s) => s.openConfirmDialog);
  const clearSelection = useAppStore((s) => s.clearSelection);
  const pushToast = useAppStore((s) => s.pushToast);

  const magnetInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [draggingFile, setDraggingFile] = useState(false);

  const handleInspectMagnet = useCallback(
    async (uri: string) => {
      setInspectingMetadata(true, null);
      const res = await window.magnetflow.inspectMagnet(uri);
      if (res.ok && res.data) {
        setInspectingMetadata(false, null);
        setActivePreview(res.data);
      } else {
        setInspectingMetadata(false, res.error ?? 'Failed to retrieve magnet metadata.');
      }
    },
    [setInspectingMetadata, setActivePreview]
  );

  const handleImportTorrent = useCallback(
    async (filePath?: string) => {
      setInspectingMetadata(true, null);
      const res = await window.magnetflow.inspectTorrentFile(filePath);
      if (res.ok) {
        setInspectingMetadata(false, null);
        if (res.data) {
          setActivePreview(res.data);
        }
      } else {
        setInspectingMetadata(false, res.error ?? 'Failed to import .torrent file.');
      }
    },
    [setInspectingMetadata, setActivePreview]
  );

  // Initial bootstrap & IPC subscriptions
  useEffect(() => {
    let mounted = true;

    async function bootstrap() {
      const [dlRes, settingsRes, diskRes, infoRes] = await Promise.all([
        window.magnetflow.getDownloads(),
        window.magnetflow.getSettings(),
        window.magnetflow.getDiskSpace(),
        window.magnetflow.getAppInfo(),
      ]);

      if (!mounted) return;
      if (dlRes.ok && dlRes.data) setSnapshot(dlRes.data.downloads, dlRes.data.stats);
      if (settingsRes.ok && settingsRes.data) setSettings(settingsRes.data);
      if (diskRes.ok && diskRes.data) setDiskSpace(diskRes.data);
      if (infoRes.ok && infoRes.data) setAppInfo(infoRes.data);
      setInitialized(true);
    }

    bootstrap();

    const unsubDownloads = window.magnetflow.onDownloadsUpdated((snapshot) => {
      setSnapshot(snapshot.downloads, snapshot.stats);
    });

    const unsubMagnet = window.magnetflow.onOpenMagnetUri((uri) => {
      setActiveSection('all');
      handleInspectMagnet(uri);
    });

    const diskTimer = setInterval(() => {
      window.magnetflow.getDiskSpace().then((res) => {
        if (res.ok && res.data) setDiskSpace(res.data);
      });
    }, 30_000);

    return () => {
      mounted = false;
      unsubDownloads();
      unsubMagnet();
      clearInterval(diskTimer);
    };
  }, [
    setSnapshot,
    setSettings,
    setDiskSpace,
    setAppInfo,
    setInitialized,
    setActiveSection,
    handleInspectMagnet,
  ]);

  // Filtered and sorted downloads list
  const filteredDownloads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = downloads.filter((item) => {
      if (activeSection === 'downloading') {
        if (item.status !== 'downloading' && item.status !== 'metadata' && item.status !== 'queued') {
          return false;
        }
      } else if (activeSection === 'completed') {
        if (item.status !== 'completed' && item.status !== 'seeding') return false;
      } else if (activeSection === 'paused') {
        if (item.status !== 'paused') return false;
      } else if (activeSection === 'failed') {
        if (item.status !== 'failed' && item.status !== 'cancelled') return false;
      }

      if (q) {
        const matchesName = item.name.toLowerCase().includes(q);
        const matchesHash = item.infoHash.toLowerCase().includes(q);
        const matchesFile = item.files.some((f) => f.name.toLowerCase().includes(q));
        if (!matchesName && !matchesHash && !matchesFile) return false;
      }

      return true;
    });

    const dir = sortDirection === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      switch (sortField) {
        case 'name':
          return a.name.localeCompare(b.name) * dir;
        case 'totalSize':
          return ((a.selectedSize || a.totalSize) - (b.selectedSize || b.totalSize)) * dir;
        case 'progress':
          return (a.progress - b.progress) * dir;
        case 'downloadSpeed':
          return (a.downloadSpeed - b.downloadSpeed) * dir;
        case 'status':
          return a.status.localeCompare(b.status) * dir;
        case 'addedAt':
        default:
          return (a.addedAt - b.addedAt) * dir;
      }
    });
  }, [downloads, activeSection, searchQuery, sortField, sortDirection]);

  // Download actions
  const handlePause = useCallback(
    async (id: string) => {
      const res = await window.magnetflow.pauseDownload(id);
      if (!res.ok) pushToast('error', res.error ?? 'Failed to pause download.');
    },
    [pushToast]
  );

  const handleResume = useCallback(
    async (id: string) => {
      const res = await window.magnetflow.resumeDownload(id);
      if (!res.ok) pushToast('error', res.error ?? 'Failed to resume download.');
    },
    [pushToast]
  );

  const handleRetry = useCallback(
    async (id: string) => {
      const res = await window.magnetflow.retryDownload(id);
      if (!res.ok) pushToast('error', res.error ?? 'Failed to retry download.');
    },
    [pushToast]
  );

  const handleOpenFile = useCallback(
    async (id: string, fileIndex?: number) => {
      const res = await window.magnetflow.openFile(id, fileIndex);
      if (!res.ok) pushToast('error', res.error ?? 'Unable to open file.');
    },
    [pushToast]
  );

  const handleOpenFolder = useCallback(
    async (id: string) => {
      const res = await window.magnetflow.openFolder(id);
      if (!res.ok) pushToast('error', res.error ?? 'Unable to open folder.');
    },
    [pushToast]
  );

  const handleCancelItem = useCallback(
    (item: DownloadItem) => {
      openConfirmDialog({
        title: 'Cancel Download',
        description: `Stop transferring "${item.name}" and mark it as cancelled?`,
        confirmLabel: 'Cancel Download',
        showDeleteFilesCheckbox: true,
        defaultDeleteFiles: false,
        onConfirm: async (deleteFiles) => {
          const res = await window.magnetflow.cancelDownload(item.id, deleteFiles);
          if (!res.ok) pushToast('error', res.error ?? 'Failed to cancel download.');
        },
      });
    },
    [openConfirmDialog, pushToast]
  );

  const handleRemoveItem = useCallback(
    (item: DownloadItem) => {
      openConfirmDialog({
        title: 'Remove Download',
        description: `Remove "${item.name}" from MagnetFlow?`,
        confirmLabel: 'Remove',
        destructive: true,
        showDeleteFilesCheckbox: true,
        defaultDeleteFiles: false,
        onConfirm: async (deleteFiles) => {
          const res = await window.magnetflow.removeDownload(item.id, deleteFiles);
          if (!res.ok) pushToast('error', res.error ?? 'Failed to remove download.');
        },
      });
    },
    [openConfirmDialog, pushToast]
  );

  const handleBulkAction = useCallback(
    async (action: 'pause' | 'resume' | 'cancel' | 'retry' | 'remove') => {
      if (selectedIds.length === 0) return;

      if (action === 'cancel' || action === 'remove') {
        const count = selectedIds.length;
        openConfirmDialog({
          title: action === 'remove' ? `Remove ${count} Downloads` : `Cancel ${count} Downloads`,
          description:
            action === 'remove'
              ? `Remove ${count} selected downloads from MagnetFlow?`
              : `Cancel ${count} selected downloads?`,
          confirmLabel: action === 'remove' ? 'Remove All' : 'Cancel All',
          destructive: action === 'remove',
          showDeleteFilesCheckbox: true,
          defaultDeleteFiles: false,
          onConfirm: async (deleteFiles) => {
            const res = await window.magnetflow.bulkAction(action, selectedIds, deleteFiles);
            if (!res.ok) {
              pushToast('error', res.error ?? `Bulk ${action} failed.`);
            } else if (action === 'remove') {
              clearSelection();
            }
          },
        });
        return;
      }

      const res = await window.magnetflow.bulkAction(action, selectedIds);
      if (!res.ok) pushToast('error', res.error ?? `Bulk ${action} failed.`);
    },
    [selectedIds, openConfirmDialog, clearSelection, pushToast]
  );

  const handleTableAction = useCallback(
    (action: 'pause' | 'resume' | 'retry' | 'openFolder' | 'openFile', item: DownloadItem) => {
      if (action === 'pause') handlePause(item.id);
      else if (action === 'resume') handleResume(item.id);
      else if (action === 'retry') handleRetry(item.id);
      else if (action === 'openFolder') handleOpenFolder(item.id);
      else if (action === 'openFile') handleOpenFile(item.id);
    },
    [handlePause, handleResume, handleRetry, handleOpenFolder, handleOpenFile]
  );

  useKeyboardShortcuts({
    filteredDownloads,
    magnetInputRef,
    searchInputRef,
    onImportTorrent: () => handleImportTorrent(),
    onRequestRemoveSelected: () => handleBulkAction('remove'),
  });

  // Drag-and-drop .torrent file support
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!draggingFile) setDraggingFile(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget === e.target) setDraggingFile(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDraggingFile(false);
    const file = e.dataTransfer.files[0];
    if (!file) return;
    const droppedPath = window.magnetflow.getPathForFile(file);
    if (droppedPath && droppedPath.toLowerCase().endsWith('.torrent')) {
      handleImportTorrent(droppedPath);
    } else {
      pushToast('error', 'Drop a valid .torrent file to import it.');
    }
  };

  const selectedDetailItem = useMemo(
    () => (focusedId ? downloads.find((d) => d.id === focusedId) ?? null : null),
    [downloads, focusedId]
  );

  const contextMenuItem = useMemo(
    () => (contextMenu ? downloads.find((d) => d.id === contextMenu.downloadId) ?? null : null),
    [downloads, contextMenu]
  );

  return (
    <div
      className="flex h-screen w-screen flex-col overflow-hidden bg-bg-main text-ink-primary"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <TitleBar />

      <div className="flex flex-1 min-h-0 overflow-hidden">
        <Sidebar />

        {activeSection === 'settings' ? (
          <SettingsView />
        ) : (
          <div className="flex flex-1 min-w-0 overflow-hidden">
            <main className="flex flex-1 min-w-0 flex-col overflow-hidden bg-bg-main">
              <Toolbar
                magnetInputRef={magnetInputRef}
                searchInputRef={searchInputRef}
                onInspectMagnet={handleInspectMagnet}
                onImportTorrent={() => handleImportTorrent()}
                onBulkAction={handleBulkAction}
                filteredCount={filteredDownloads.length}
              />

              <DownloadTable items={filteredDownloads} onAction={handleTableAction} />
            </main>

            {detailsPanelOpen && selectedDetailItem && (
              <DetailsPanel
                item={selectedDetailItem}
                onPause={handlePause}
                onResume={handleResume}
                onRetry={handleRetry}
                onCancel={handleCancelItem}
                onRemove={handleRemoveItem}
                onOpenFile={handleOpenFile}
                onOpenFolder={handleOpenFolder}
              />
            )}
          </div>
        )}
      </div>

      <StatusBar />

      {/* Drop Overlay */}
      {draggingFile && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-[var(--overlay-backdrop)]">
          <div className="rounded-[8px] border border-brand-bright bg-bg-elevated px-8 py-6 text-[16px] font-medium text-ink-primary">
            Drop .torrent file to inspect and add
          </div>
        </div>
      )}

      {/* Overlays */}
      {contextMenu && contextMenuItem && (
        <ContextMenu
          item={contextMenuItem}
          x={contextMenu.x}
          y={contextMenu.y}
          onClose={() => openContextMenu(null)}
          onPause={handlePause}
          onResume={handleResume}
          onRetry={handleRetry}
          onCancel={handleCancelItem}
          onRemove={handleRemoveItem}
          onOpenFile={(id) => handleOpenFile(id)}
          onOpenFolder={handleOpenFolder}
        />
      )}

      <AddTorrentModal />
      <ConfirmDialog />
      <ToastContainer />
    </div>
  );
};
