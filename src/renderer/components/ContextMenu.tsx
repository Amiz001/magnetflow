import React, { useEffect, useRef } from 'react';
import {
  Copy,
  ExternalLink,
  FolderOpen,
  Link2,
  Pause,
  Play,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { DownloadItem } from '@shared/types';
import { useAppStore } from '@renderer/store/useAppStore';

interface ContextMenuProps {
  item: DownloadItem;
  x: number;
  y: number;
  onClose: () => void;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onRetry: (id: string) => void;
  onCancel: (item: DownloadItem) => void;
  onRemove: (item: DownloadItem) => void;
  onOpenFile: (id: string) => void;
  onOpenFolder: (id: string) => void;
}

export const ContextMenu: React.FC<ContextMenuProps> = ({
  item,
  x,
  y,
  onClose,
  onPause,
  onResume,
  onRetry,
  onCancel,
  onRemove,
  onOpenFile,
  onOpenFolder,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const pushToast = useAppStore((s) => s.pushToast);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const menuWidth = 224;
  const menuHeight = 320;
  const clampedX = Math.min(x, window.innerWidth - menuWidth - 12);
  const clampedY = Math.min(y, window.innerHeight - menuHeight - 12);

  const canPause =
    item.status === 'downloading' ||
    item.status === 'queued' ||
    item.status === 'metadata' ||
    item.status === 'seeding';
  const canResume = item.status === 'paused' || item.status === 'cancelled';
  const canRetry = item.status === 'failed';
  const isCompleted = item.status === 'completed' || item.status === 'seeding';
  const firstHttpUrl = item.files.find((f) => f.selected && f.httpUrl)?.httpUrl;

  const copyText = async (text: string, label: string) => {
    const res = await window.magnetflow.copyText(text);
    if (res.ok) pushToast('success', `${label} copied.`);
    onClose();
  };

  return (
    <div
      ref={menuRef}
      style={{ left: Math.max(8, clampedX), top: Math.max(8, clampedY) }}
      role="menu"
      className="floating-surface fixed z-50 w-[224px] rounded-[8px] bg-bg-elevated p-1.5 text-[13.5px] text-ink-primary"
    >
      {canPause && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onPause(item.id);
            onClose();
          }}
          className="flex w-full items-center gap-2.5 rounded-[5px] px-2.5 py-1.5 text-left hover:bg-bg-hover"
        >
          <Pause size={15} className="text-ink-secondary" />
          <span>Pause Download</span>
        </button>
      )}

      {canResume && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onResume(item.id);
            onClose();
          }}
          className="flex w-full items-center gap-2.5 rounded-[5px] px-2.5 py-1.5 text-left hover:bg-bg-hover"
        >
          <Play size={15} className="text-brand-soft" />
          <span>Resume Download</span>
        </button>
      )}

      {canRetry && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onRetry(item.id);
            onClose();
          }}
          className="flex w-full items-center gap-2.5 rounded-[5px] px-2.5 py-1.5 text-left hover:bg-bg-hover"
        >
          <RotateCcw size={15} className="text-semantic-warning" />
          <span>Retry Download</span>
        </button>
      )}

      {isCompleted && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onOpenFile(item.id);
            onClose();
          }}
          className="flex w-full items-center gap-2.5 rounded-[5px] px-2.5 py-1.5 text-left hover:bg-bg-hover"
        >
          <ExternalLink size={15} className="text-ink-secondary" />
          <span>Open File</span>
        </button>
      )}

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onOpenFolder(item.id);
          onClose();
        }}
        className="flex w-full items-center gap-2.5 rounded-[5px] px-2.5 py-1.5 text-left hover:bg-bg-hover"
      >
        <FolderOpen size={15} className="text-ink-secondary" />
        <span>Open Containing Folder</span>
      </button>

      <div className="my-1 border-t border-line-subtle" />

      {firstHttpUrl && (
        <button
          type="button"
          role="menuitem"
          onClick={() => copyText(firstHttpUrl, 'Local HTTP link')}
          className="flex w-full items-center gap-2.5 rounded-[5px] px-2.5 py-1.5 text-left hover:bg-bg-hover"
        >
          <Link2 size={15} className="text-brand-soft" />
          <span>Copy Local HTTP Link</span>
        </button>
      )}

      {item.magnetUri && (
        <button
          type="button"
          role="menuitem"
          onClick={() => copyText(item.magnetUri, 'Magnet URI')}
          className="flex w-full items-center gap-2.5 rounded-[5px] px-2.5 py-1.5 text-left hover:bg-bg-hover"
        >
          <Copy size={15} className="text-ink-secondary" />
          <span>Copy Magnet Link</span>
        </button>
      )}

      <button
        type="button"
        role="menuitem"
        onClick={() => copyText(item.infoHash, 'Info hash')}
        className="flex w-full items-center gap-2.5 rounded-[5px] px-2.5 py-1.5 text-left hover:bg-bg-hover"
      >
        <Copy size={15} className="text-ink-secondary" />
        <span>Copy Info Hash</span>
      </button>

      <div className="my-1 border-t border-line-subtle" />

      {(canPause || item.status === 'paused') && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onCancel(item);
            onClose();
          }}
          className="flex w-full items-center gap-2.5 rounded-[5px] px-2.5 py-1.5 text-left text-ink-secondary hover:bg-bg-hover hover:text-ink-primary"
        >
          <XCircle size={15} />
          <span>Cancel Download</span>
        </button>
      )}

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onRemove(item);
          onClose();
        }}
        className="flex w-full items-center gap-2.5 rounded-[5px] px-2.5 py-1.5 text-left text-semantic-error hover:bg-bg-hover"
      >
        <Trash2 size={15} />
        <span>Remove...</span>
      </button>
    </div>
  );
};
