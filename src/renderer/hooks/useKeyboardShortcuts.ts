import { useEffect } from 'react';
import type { DownloadItem } from '@shared/types';
import { useAppStore } from '@renderer/store/useAppStore';

interface ShortcutOptions {
  filteredDownloads: DownloadItem[];
  magnetInputRef: React.RefObject<HTMLInputElement | null>;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onImportTorrent: () => void;
  onRequestRemoveSelected: () => void;
}

export function useKeyboardShortcuts({
  filteredDownloads,
  magnetInputRef,
  searchInputRef,
  onImportTorrent,
  onRequestRemoveSelected,
}: ShortcutOptions): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const state = useAppStore.getState();

      // Skip global shortcuts while modal dialogs are open
      if (state.confirmDialog || state.activePreview || state.inspectingMetadata) {
        return;
      }

      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      const mod = e.ctrlKey || e.metaKey;

      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (state.activeSection === 'settings') state.setActiveSection('all');
        setTimeout(() => searchInputRef.current?.focus(), 0);
        return;
      }

      if (mod && (e.key.toLowerCase() === 'l' || e.key.toLowerCase() === 'n')) {
        e.preventDefault();
        if (state.activeSection === 'settings') state.setActiveSection('all');
        setTimeout(() => magnetInputRef.current?.focus(), 0);
        return;
      }

      if (mod && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        onImportTorrent();
        return;
      }

      if (mod && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        state.toggleSidebar();
        return;
      }

      if (mod && e.key === ',') {
        e.preventDefault();
        state.setActiveSection('settings');
        return;
      }

      if (isEditing) return;

      if (mod && e.key.toLowerCase() === 'a' && state.activeSection !== 'settings') {
        e.preventDefault();
        state.selectAll(filteredDownloads.map((d) => d.id));
        return;
      }

      if (e.key === 'Escape') {
        if (state.contextMenu) {
          state.openContextMenu(null);
        } else if (state.detailsPanelOpen) {
          state.setDetailsPanelOpen(false);
        } else if (state.selectedIds.length > 0) {
          state.clearSelection();
        }
        return;
      }

      if (
        (e.key === 'ArrowDown' || e.key === 'ArrowUp') &&
        state.activeSection !== 'settings' &&
        filteredDownloads.length > 0
      ) {
        e.preventDefault();
        const ids = filteredDownloads.map((d) => d.id);
        const currentIdx = state.focusedId ? ids.indexOf(state.focusedId) : -1;
        let nextIdx: number;
        if (e.key === 'ArrowDown') {
          nextIdx = currentIdx < ids.length - 1 ? currentIdx + 1 : 0;
        } else {
          nextIdx = currentIdx > 0 ? currentIdx - 1 : ids.length - 1;
        }
        const nextId = ids[nextIdx];
        if (nextId) {
          state.selectSingle(nextId, state.detailsPanelOpen);
        }
        return;
      }

      if (e.key === 'Enter' && state.focusedId && state.activeSection !== 'settings') {
        e.preventDefault();
        state.setDetailsPanelOpen(true);
        return;
      }

      if (e.key === 'Delete' && state.selectedIds.length > 0 && state.activeSection !== 'settings') {
        e.preventDefault();
        onRequestRemoveSelected();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    filteredDownloads,
    magnetInputRef,
    searchInputRef,
    onImportTorrent,
    onRequestRemoveSelected,
  ]);
}
