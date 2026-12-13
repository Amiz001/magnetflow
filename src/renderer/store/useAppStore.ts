import { create } from 'zustand';
import type {
  AppInfo,
  AppSettings,
  DiskSpaceInfo,
  DownloadItem,
  GlobalStats,
  NavSection,
  SortDirection,
  SortField,
  TorrentPreview,
} from '@shared/types';

export interface ToastMessage {
  id: string;
  kind: 'info' | 'success' | 'error';
  message: string;
}

export interface ConfirmDialogState {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  showDeleteFilesCheckbox?: boolean;
  defaultDeleteFiles?: boolean;
  onConfirm: (deleteFiles: boolean) => Promise<void> | void;
}

export interface ContextMenuState {
  x: number;
  y: number;
  downloadId: string;
}

interface AppState {
  // Core domain data
  downloads: DownloadItem[];
  stats: GlobalStats;
  settings: AppSettings | null;
  diskSpace: DiskSpaceInfo | null;
  appInfo: AppInfo | null;
  initialized: boolean;

  // Navigation & filtering
  activeSection: NavSection;
  sidebarCollapsed: boolean;
  searchQuery: string;
  sortField: SortField;
  sortDirection: SortDirection;

  // Selection & details panel
  selectedIds: string[];
  focusedId: string | null;
  detailsPanelOpen: boolean;
  detailsPanelWidth: number;

  // Add torrent / metadata inspection
  magnetInput: string;
  inspectingMetadata: boolean;
  inspectError: string | null;
  activePreview: TorrentPreview | null;

  // Overlays
  contextMenu: ContextMenuState | null;
  confirmDialog: ConfirmDialogState | null;
  toasts: ToastMessage[];

  // Actions
  setSnapshot: (downloads: DownloadItem[], stats: GlobalStats) => void;
  setSettings: (settings: AppSettings) => void;
  setDiskSpace: (disk: DiskSpaceInfo) => void;
  setAppInfo: (info: AppInfo) => void;
  setInitialized: (value: boolean) => void;

  setActiveSection: (section: NavSection) => void;
  toggleSidebar: () => void;
  setSearchQuery: (query: string) => void;
  setSort: (field: SortField, direction?: SortDirection) => void;

  selectSingle: (id: string, openDetails?: boolean) => void;
  toggleSelect: (id: string) => void;
  selectRange: (orderedIds: string[], targetId: string) => void;
  selectAll: (ids: string[]) => void;
  clearSelection: () => void;
  setDetailsPanelOpen: (open: boolean) => void;
  setDetailsPanelWidth: (width: number) => void;

  setMagnetInput: (value: string) => void;
  setInspectingMetadata: (loading: boolean, error?: string | null) => void;
  setActivePreview: (preview: TorrentPreview | null) => void;

  openContextMenu: (menu: ContextMenuState | null) => void;
  openConfirmDialog: (dialog: ConfirmDialogState | null) => void;
  pushToast: (kind: ToastMessage['kind'], message: string) => void;
  dismissToast: (id: string) => void;
}

const DEFAULT_STATS: GlobalStats = {
  totalDownloadSpeed: 0,
  totalUploadSpeed: 0,
  activeCount: 0,
  downloadingCount: 0,
  seedingCount: 0,
  networkOnline: true,
  httpServerRunning: false,
  httpServerPort: 0,
};

export const useAppStore = create<AppState>((set, get) => ({
  downloads: [],
  stats: DEFAULT_STATS,
  settings: null,
  diskSpace: null,
  appInfo: null,
  initialized: false,

  activeSection: 'all',
  sidebarCollapsed: false,
  searchQuery: '',
  sortField: 'addedAt',
  sortDirection: 'desc',

  selectedIds: [],
  focusedId: null,
  detailsPanelOpen: false,
  detailsPanelWidth: 400,

  magnetInput: '',
  inspectingMetadata: false,
  inspectError: null,
  activePreview: null,

  contextMenu: null,
  confirmDialog: null,
  toasts: [],

  setSnapshot: (downloads, stats) =>
    set((state) => {
      const existingIds = new Set(downloads.map((d) => d.id));
      const nextSelected = state.selectedIds.filter((id) => existingIds.has(id));
      const nextFocused =
        state.focusedId && existingIds.has(state.focusedId)
          ? state.focusedId
          : (nextSelected[0] ?? null);
      return {
        downloads,
        stats,
        selectedIds: nextSelected,
        focusedId: nextFocused,
        detailsPanelOpen: nextFocused ? state.detailsPanelOpen : false,
      };
    }),

  setSettings: (settings) => {
    document.documentElement.setAttribute('data-theme', settings.theme);
    set({ settings });
  },

  setDiskSpace: (diskSpace) => set({ diskSpace }),
  setAppInfo: (appInfo) => set({ appInfo }),
  setInitialized: (initialized) => set({ initialized }),

  setActiveSection: (activeSection) =>
    set({
      activeSection,
      contextMenu: null,
    }),

  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setSearchQuery: (searchQuery) => set({ searchQuery }),

  setSort: (field, direction) =>
    set((state) => {
      if (direction) {
        return { sortField: field, sortDirection: direction };
      }
      if (state.sortField === field) {
        return { sortDirection: state.sortDirection === 'asc' ? 'desc' : 'asc' };
      }
      return {
        sortField: field,
        sortDirection: field === 'name' ? 'asc' : 'desc',
      };
    }),

  selectSingle: (id, openDetails = true) =>
    set({
      selectedIds: [id],
      focusedId: id,
      detailsPanelOpen: openDetails,
      contextMenu: null,
    }),

  toggleSelect: (id) =>
    set((state) => {
      const exists = state.selectedIds.includes(id);
      const nextSelected = exists
        ? state.selectedIds.filter((item) => item !== id)
        : [...state.selectedIds, id];
      const nextFocused = exists ? (nextSelected[nextSelected.length - 1] ?? null) : id;
      return {
        selectedIds: nextSelected,
        focusedId: nextFocused,
        detailsPanelOpen: nextFocused ? state.detailsPanelOpen : false,
      };
    }),

  selectRange: (orderedIds, targetId) =>
    set((state) => {
      const anchor = state.focusedId ?? state.selectedIds[0];
      if (!anchor) {
        return { selectedIds: [targetId], focusedId: targetId, detailsPanelOpen: true };
      }
      const startIdx = orderedIds.indexOf(anchor);
      const endIdx = orderedIds.indexOf(targetId);
      if (startIdx === -1 || endIdx === -1) {
        return { selectedIds: [targetId], focusedId: targetId };
      }
      const [lo, hi] = startIdx < endIdx ? [startIdx, endIdx] : [endIdx, startIdx];
      return {
        selectedIds: orderedIds.slice(lo, hi + 1),
        focusedId: targetId,
      };
    }),

  selectAll: (ids) =>
    set((state) => ({
      selectedIds: ids,
      focusedId: state.focusedId && ids.includes(state.focusedId) ? state.focusedId : (ids[0] ?? null),
    })),

  clearSelection: () => set({ selectedIds: [], focusedId: null, detailsPanelOpen: false }),
  setDetailsPanelOpen: (detailsPanelOpen) => set({ detailsPanelOpen }),
  setDetailsPanelWidth: (width) =>
    set({ detailsPanelWidth: Math.max(340, Math.min(580, width)) }),

  setMagnetInput: (magnetInput) => set({ magnetInput }),
  setInspectingMetadata: (inspectingMetadata, inspectError = null) =>
    set({ inspectingMetadata, inspectError }),
  setActivePreview: (activePreview) => set({ activePreview }),

  openContextMenu: (contextMenu) => set({ contextMenu }),
  openConfirmDialog: (confirmDialog) => set({ confirmDialog }),

  pushToast: (kind, message) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({
      toasts: [...state.toasts.slice(-3), { id, kind, message }],
    }));
    setTimeout(() => {
      get().dismissToast(id);
    }, 4200);
  },

  dismissToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
}));
